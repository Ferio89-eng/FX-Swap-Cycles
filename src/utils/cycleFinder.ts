import { CycleEdge, CycleSearchResult, NormalizedPair, SwapCycle } from '../types/swap';
import { quoteUnitsPerLot } from './swapValue';

const DEFAULT_TIME_LIMIT_MS = 1950;
const DEFAULT_MAX_LENGTH = 6;
export const DEFAULT_TOP_K = 500;

export interface CycleSearchParams {
  pairs: NormalizedPair[];
  threshold?: number;
  timeLimitMs?: number;
  maxLength?: number;
  topK?: number;
  depositCurrency: string;
  conversionRates: Record<string, number>;
}

function roundWeight(w: number): number {
  return Math.round(w * 1e10) / 1e10;
}

export function createEmptyCycleSearchResult(
  patch: Partial<CycleSearchResult> = {}
): CycleSearchResult {
  return {
    cycles: [],
    isPartial: false,
    partialReason: null,
    elapsedMs: 0,
    totalFound: 0,
    truncatedToTopK: false,
    topK: 0,
    maxLengthApplied: 0,
    highestCompleteLength: 0,
    excludedQuotes: [],
    includedPairCount: 0,
    excludedPairCount: 0,
    depositCurrency: '',
    ...patch,
  };
}

export function compareCycles(a: SwapCycle, b: SwapCycle): number {
  if (b.totalWeight !== a.totalWeight) {
    return b.totalWeight - a.totalWeight;
  }
  if (a.length !== b.length) {
    return a.length - b.length;
  }
  return a.currencies.join(',').localeCompare(b.currencies.join(','));
}

export function findPositiveCycles(params: CycleSearchParams): CycleSearchResult {
  const startTime = performance.now();
  const thresholdInput = params.threshold ?? 0;
  const effectiveThreshold = Math.max(0, Number.isFinite(thresholdInput) ? thresholdInput : 0);
  const timeLimitMs =
    Number.isFinite(params.timeLimitMs) && (params.timeLimitMs as number) > 0
      ? (params.timeLimitMs as number)
      : DEFAULT_TIME_LIMIT_MS;
  const topK =
    Number.isFinite(params.topK) && (params.topK as number) > 0
      ? Math.floor(params.topK as number)
      : DEFAULT_TOP_K;
  const depositCurrency = params.depositCurrency.trim().toUpperCase();

  const empty = (patch: Partial<CycleSearchResult> = {}) =>
    createEmptyCycleSearchResult({
      topK,
      depositCurrency,
      elapsedMs: Math.round(performance.now() - startTime),
      ...patch,
    });

  if (params.pairs.length === 0) {
    return empty();
  }

  const usable = params.pairs;
  const excludedQuotes: string[] = [];

  const currencySet = new Set<string>();
  for (const p of usable) {
    currencySet.add(p.base);
    currencySet.add(p.quote);
  }
  const nodes = Array.from(currencySet).sort((a, b) => a.localeCompare(b));
  const N = nodes.length;
  const requestedLength = Number.isFinite(params.maxLength) ? Math.floor(params.maxLength as number) : DEFAULT_MAX_LENGTH;
  const maxLength = Math.max(2, Math.min(N, requestedLength));
  const nodeIndex = new Map<string, number>();
  nodes.forEach((c, idx) => nodeIndex.set(c, idx));

  interface IndexedEdge {
    to: number;
    edge: CycleEdge;
  }

  const adj: IndexedEdge[][] = Array.from({ length: N }, () => []);
  const revAdj: number[][] = Array.from({ length: N }, () => []);

  for (const p of usable) {
    const baseIdx = nodeIndex.get(p.base)!;
    const quoteIdx = nodeIndex.get(p.quote)!;

    const pushEdge = (
      fromIdx: number,
      toIdx: number,
      direction: 'long' | 'short',
      points: number
    ) => {
      const weightQuote = quoteUnitsPerLot(points, p.digits, p.contractSize);
      const edge: CycleEdge = {
        pairId: p.id,
        pairSymbol: p.symbol,
        base: p.base,
        quote: p.quote,
        from: direction === 'long' ? p.base : p.quote,
        to: direction === 'long' ? p.quote : p.base,
        direction,
        weightPoints: points,
        weightQuote,
        weight: points,
      };
      adj[fromIdx].push({ to: toIdx, edge });
      revAdj[toIdx].push(fromIdx);
    };

    pushEdge(baseIdx, quoteIdx, 'long', p.swapLong);
    pushEdge(quoteIdx, baseIdx, 'short', p.swapShort);
  }

  for (let u = 0; u < N; u++) {
    adj[u].sort((a, b) => b.edge.weight - a.edge.weight);
  }

  const stored: SwapCycle[] = [];
  let isPartial = false;
  let totalFound = 0;
  let truncatedToTopK = false;
  let highestCompleteLength = 0;
  let opsCount = 0;
  let worstWeight = Infinity;
  let pruneFloor = effectiveThreshold;

  const timedOut = () => performance.now() - startTime >= timeLimitMs;

  function noteStoredBounds() {
    if (stored.length < topK) {
      pruneFloor = effectiveThreshold;
      worstWeight = Infinity;
      return;
    }
    let worst = stored[0].totalWeight;
    for (let i = 1; i < stored.length; i++) {
      if (stored[i].totalWeight < worst) worst = stored[i].totalWeight;
    }
    worstWeight = worst;
    pruneFloor = Math.max(effectiveThreshold, worst);
  }

  function remember(cycle: SwapCycle) {
    if (stored.length < topK) {
      stored.push(cycle);
      noteStoredBounds();
      return;
    }
    if (cycle.totalWeight <= worstWeight) {
      truncatedToTopK = true;
      return;
    }
    let worstIdx = 0;
    for (let i = 1; i < stored.length; i++) {
      if (stored[i].totalWeight < stored[worstIdx].totalWeight) worstIdx = i;
    }
    stored[worstIdx] = cycle;
    truncatedToTopK = true;
    noteStoredBounds();
  }

  const canReachFromStart = new Uint8Array(N);
  const canReachStart = new Uint8Array(N);
  const visited = new Uint8Array(N);
  const pathNodes = new Int32Array(N + 1);
  const pathEdges: CycleEdge[] = new Array(N);
  const bfsQueue = new Int32Array(N);

  interface StartSubgraph {
    startIdx: number;
    validCount: number;
    distToStart: Int32Array;
    bestOut: Float64Array;
    totalBestOut: number;
    filteredAdj: IndexedEdge[][];
  }

  const subgraphs: Array<StartSubgraph | null> = new Array(N).fill(null);

  for (let startIdx = 0; startIdx < N; startIdx++) {
    if ((startIdx & 7) === 0 && timedOut()) {
      isPartial = true;
      break;
    }

    canReachFromStart.fill(0);
    canReachStart.fill(0);
    const distToStart = new Int32Array(N);
    distToStart.fill(-1);

    let qHead = 0;
    let qTail = 0;
    canReachFromStart[startIdx] = 1;
    bfsQueue[qTail++] = startIdx;
    while (qHead < qTail) {
      const u = bfsQueue[qHead++];
      const edges = adj[u];
      for (let i = 0; i < edges.length; i++) {
        const v = edges[i].to;
        if (v >= startIdx && !canReachFromStart[v]) {
          canReachFromStart[v] = 1;
          bfsQueue[qTail++] = v;
        }
      }
    }

    qHead = 0;
    qTail = 0;
    canReachStart[startIdx] = 1;
    distToStart[startIdx] = 0;
    bfsQueue[qTail++] = startIdx;
    while (qHead < qTail) {
      const u = bfsQueue[qHead++];
      const d = distToStart[u];
      const prevs = revAdj[u];
      for (let i = 0; i < prevs.length; i++) {
        const p = prevs[i];
        if (p >= startIdx && canReachFromStart[p] && !canReachStart[p]) {
          canReachStart[p] = 1;
          distToStart[p] = d + 1;
          bfsQueue[qTail++] = p;
        }
      }
    }

    const validMask = new Uint8Array(N);
    let validCount = 0;
    for (let u = startIdx; u < N; u++) {
      if (canReachFromStart[u] && canReachStart[u]) {
        validMask[u] = 1;
        validCount++;
      }
    }
    if (validCount < 2) {
      subgraphs[startIdx] = null;
      continue;
    }

    const filteredAdj: IndexedEdge[][] = Array.from({ length: N }, () => []);
    const subBestOut = new Float64Array(N);
    let totalBestOut = 0;
    for (let u = startIdx; u < N; u++) {
      if (!validMask[u]) continue;
      let maxW = Number.NEGATIVE_INFINITY;
      const edges = adj[u];
      for (let i = 0; i < edges.length; i++) {
        const ie = edges[i];
        if (validMask[ie.to]) {
          filteredAdj[u].push(ie);
          if (ie.edge.weight > maxW) maxW = ie.edge.weight;
        }
      }
      if (maxW === Number.NEGATIVE_INFINITY) continue;
      const upper = Math.max(0, maxW);
      subBestOut[u] = upper;
      totalBestOut += upper;
    }

    if (!(totalBestOut > effectiveThreshold)) {
      subgraphs[startIdx] = null;
      continue;
    }

    subgraphs[startIdx] = {
      startIdx,
      validCount,
      distToStart,
      bestOut: subBestOut,
      totalBestOut,
      filteredAdj,
    };
  }

  function recordCycle(length: number, rawWeight: number, rawPoints: number) {
    const totalWeight = roundWeight(rawWeight);
    if (!(totalWeight > effectiveThreshold)) return;
    totalFound += 1;
    if (stored.length >= topK && totalWeight <= worstWeight) {
      truncatedToTopK = true;
      return;
    }

    const currencies = new Array<string>(length);
    const edges = new Array<CycleEdge>(length);
    for (let i = 0; i < length; i++) {
      currencies[i] = nodes[pathNodes[i]];
      edges[i] = pathEdges[i];
    }
    const id = edges.map((e) => `${e.pairSymbol}:${e.direction[0]}`).join('>');
    remember({
      id,
      currencies,
      edges,
      totalWeight,
      totalWeightPoints: roundWeight(rawPoints),
      length,
      depositCurrency,
    });
  }

  if (!isPartial) {
    for (let targetLen = 2; targetLen <= maxLength; targetLen++) {
      if (isPartial) break;

      for (let startIdx = N - 1; startIdx >= 0; startIdx--) {
        const sg = subgraphs[startIdx];
        if (!sg || sg.validCount < targetLen) continue;
        if (isPartial) break;

        const sgDist = sg.distToStart;
        const sgBestOut = sg.bestOut;
        const sgAdj = sg.filteredAdj;

        visited[startIdx] = 1;
        pathNodes[0] = startIdx;

        const dfs = (curr: number, depth: number, accWeight: number, accPoints: number, remBestOut: number) => {
          if (isPartial) return;
          opsCount++;
          if ((opsCount & 1023) === 0 && timedOut()) {
            isPartial = true;
            return;
          }

          const edges = sgAdj[curr];
          const nextDepth = depth + 1;
          const newRemBest = remBestOut - sgBestOut[curr];

          if (nextDepth === targetLen) {
            for (let i = 0; i < edges.length; i++) {
              const ie = edges[i];
              if (ie.to !== startIdx) continue;
              const totalW = accWeight + ie.edge.weight;
              if (totalW > pruneFloor) {
                pathEdges[depth] = ie.edge;
                recordCycle(targetLen, totalW, accPoints + ie.edge.weightPoints);
              } else if (totalW > effectiveThreshold) {
                truncatedToTopK = true;
              }
            }
            return;
          }

          const remainingSteps = targetLen - nextDepth;
          for (let i = 0; i < edges.length; i++) {
            const ie = edges[i];
            const next = ie.to;
            if (next === startIdx || visited[next]) continue;
            if (sgDist[next] > remainingSteps) continue;

            const nextWeight = accWeight + ie.edge.weight;
            if (nextWeight + newRemBest <= pruneFloor) continue;

            visited[next] = 1;
            pathNodes[nextDepth] = next;
            pathEdges[depth] = ie.edge;
            dfs(next, nextDepth, nextWeight, accPoints + ie.edge.weightPoints, newRemBest);
            visited[next] = 0;
            if (isPartial) return;
          }
        };

        dfs(startIdx, 0, 0, 0, sg.totalBestOut);
        visited[startIdx] = 0;
      }

      if (!isPartial) highestCompleteLength = targetLen;
    }
  }

  stored.sort(compareCycles);

  return {
    cycles: stored,
    isPartial,
    partialReason: isPartial ? 'timeout' : null,
    elapsedMs: Math.round(performance.now() - startTime),
    totalFound,
    truncatedToTopK,
    topK,
    maxLengthApplied: maxLength,
    highestCompleteLength,
    excludedQuotes,
    includedPairCount: usable.length,
    excludedPairCount: params.pairs.length - usable.length,
    depositCurrency,
  };
}
