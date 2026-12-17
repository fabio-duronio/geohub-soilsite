# GeoHub-SoilSite

Elaborazione di prove penetrometriche dinamiche (DP) e CPT a punta meccanica, direttamente nel browser.

**[Apri l'app](https://fabio-duronio.github.io/geohub-soilsite/)** · versione 1.1.1 · gratuita e open source

## A cosa serve
- Inserisci le letture di una prova DP o CPT meccanica, oppure incollale da Excel o CSV.
- Definisci strati e falda: l'app assegna le letture agli strati e calcola le statistiche per strato.
- Ottieni il profilo con la colonna stratigrafica (retini CARG) e il rapporto di prova A4 da stampare.
- Ottieni R_pd e N_SPT,eq per la DP e i parametri stimati da correlazione, calcolabili con avvertenza: per la DP Dr, φ′, c_u, E′ e M; per la CPT meccanica c_u, Dr, φ′ e M.
- Vedi la sintesi per strato dei parametri e il profilo della grandezza che scegli; il rapporto li include, con l'avvertenza in testa.
- Esporti i risultati per lettura e per strato in CSV (separatore «;», virgola decimale) da aprire in Excel.

## Come si usa
1. Scegli il tipo di prova e compila i dati dello strumento (per la DP puoi applicare i valori nominali della classe).
2. Inserisci o incolla le letture, poi strati e falda.
3. Per i parametri stimati completa i dati per strato (caso di E′, PI, N_k, compressibilità, OCR, α), controlla avvisi e grafici.
4. Salva il file della prova, stampa il rapporto (togli la spunta «Includi i parametri stimati» per escluderli) ed esporta i CSV.

## Da sapere
- Non propone valori caratteristici né di progetto: la scelta resta del progettista (NTC 2018, §6.2.2).
- I valori stimati da correlazione sono calcolabili con avvertenza: vanno verificati dal professionista che usa l'app. β e N_SPT,eq seguono il metodo di Pasqualini (1983) con la SPT di riferimento AGI 1977.
- Se confronti i risultati con un altro programma, leggi le «Differenze attese» in [METODI.md](METODI.md) e in fondo al rapporto.
- Limite di modello (CPT meccanica): uno strato la cui natura contiene limo, argilla o torba, come una «sabbia limosa», segue per M la via dei terreni coesivi (M = α·q_c) e richiede α dichiarato; non è un errore. Dalla 1.1.0 si può dichiarare per strato il comportamento «sabbioso» o «coesivo», con motivazione: in quel caso decide la scelta.
- I dati restano sul tuo dispositivo: nessun server e nessun account. Il file della prova (JSON) contiene solo i dati inseriti.

## Per approfondire
- [METODI.md](METODI.md): cosa calcola l'app, con formule, fonti e limiti.
- [CHANGELOG.md](CHANGELOG.md): novità di ogni versione.

## Sviluppo
Verifiche dalla cartella del repository: `npm install` e `npm test` (test in Node.js, controlli indipendenti in Python e controlli nel browser con Google Chrome, pdftotext e pdfimages); `npm run test:senza-browser` esegue solo Node.js e Python.

## Attribuzioni
- Simbologia / Dati cartografici: ISPRA – Servizio Geologico d'Italia, Progetto CARG (retini tessiturali della colonna stratigrafica: Libreria dei simboli CARG, Quaderno 15, Strato 18), licenza CC BY 4.0. Pagina originale: [Quaderno 15 su isprambiente.gov.it](https://www.isprambiente.gov.it/it/pubblicazioni/periodici-tecnici/i-quaderni-serie-iii-del-sgi/carta-geologica-ditalia-alla-scala-1-50-000-aggiornamento-ed-integrazioni-delle-linee-guida-della-carta-geologica-ditalia-alla-scala-1-50-000-versione-1-0-2022). Retini colorati secondo la genesi indicata per lo strato; in nero se non indicata.
- Chart.js 4.4.4, licenza MIT.

## Licenza
GNU AGPL v3 con termini aggiuntivi (attribuzione e nomi): vedi LICENSE e NOTICE.
