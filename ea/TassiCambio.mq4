#property copyright "FX Swap Cycles"
#property version   "1.00"
#property strict

// Scrive Ask e Bid delle coppie in input.
// Il file è in MQL4/Files del terminale e si carica nella sezione 4 della web app.
// Riga: Cambio SIMBOLO | bid NUMERO | ask NUMERO
// In Simboli metti le coppie che legano la valuta di deposito a quelle dei cicli,
// per esempio EURUSD,EURJPY,EURNOK,EURSEK. Un incrocio va bene: EURUSD insieme a USDJPY.

input string Simboli       = "EURUSD,EURGBP,EURJPY,EURCHF,EURAUD,EURCAD,EURNZD,EURNOK,EURSEK";
input string NomeFile      = "TassiCambio.log";
input int    AttesaMs      = 1000;

int OnInit()
{
   ScriviTassi();
   return(INIT_SUCCEEDED);
}

void OnDeinit(const int reason)
{
}

int DividiSimboli(string testo, string &parti[])
{
   string pulito = testo;
   StringReplace(pulito, ";", ",");
   StringReplace(pulito, " ", ",");
   StringReplace(pulito, "\t", ",");
   int n = 0;
   ArrayResize(parti, 0);

   while(StringLen(pulito) > 0)
   {
      int pos = StringFind(pulito, ",");
      string pezzo;
      if(pos < 0)
      {
         pezzo = pulito;
         pulito = "";
      }
      else
      {
         pezzo = StringSubstr(pulito, 0, pos);
         pulito = StringSubstr(pulito, pos + 1);
      }
      StringTrimLeft(pezzo);
      StringTrimRight(pezzo);
      if(StringLen(pezzo) == 0)
         continue;
      n++;
      ArrayResize(parti, n);
      parti[n - 1] = pezzo;
   }
   return(n);
}

void ScriviTassi()
{
   string simboli[];
   int totale = DividiSimboli(Simboli, simboli);
   if(totale == 0)
   {
      Print("TassiCambio: nessun simbolo in input.");
      return;
   }

   for(int i = 0; i < totale; i++)
      SymbolSelect(simboli[i], true);

   int attesa = AttesaMs;
   if(attesa < 0)
      attesa = 0;
   if(attesa > 10000)
      attesa = 10000;
   if(attesa > 0)
      Sleep(attesa);
   RefreshRates();

   int handle = FileOpen(NomeFile, FILE_WRITE | FILE_TXT | FILE_ANSI);
   if(handle == INVALID_HANDLE)
   {
      Print("TassiCambio: impossibile aprire ", NomeFile, " errore ", GetLastError());
      return;
   }

   int scritti = 0;
   for(int s = 0; s < totale; s++)
   {
      string sym = simboli[s];
      double bid = MarketInfo(sym, MODE_BID);
      double ask = MarketInfo(sym, MODE_ASK);
      int digits = (int)MarketInfo(sym, MODE_DIGITS);
      if(digits < 0)
         digits = 0;
      if(digits > 8)
         digits = 8;
      if(bid <= 0.0 || ask <= 0.0)
      {
         Print("TassiCambio: prezzi non disponibili per ", sym);
         continue;
      }

      string riga = TimeToString(TimeCurrent(), TIME_DATE | TIME_SECONDS)
                    + "\tCambio " + sym
                    + " | bid " + DoubleToString(bid, digits)
                    + " | ask " + DoubleToString(ask, digits);
      FileWriteString(handle, riga + "\r\n");
      Print(riga);
      scritti++;
   }

   FileClose(handle);
   Print("TassiCambio: ", scritti, " coppie in MQL4/Files/", NomeFile);
}
