# GeoHub-SoilSite

Prova penetrometrica dinamica (DP): inserimento e importazione delle letture, strati e falda, assegnazione delle letture agli strati, statistiche descrittive per strato, profilo N/profondità e stampa A4 del rapporto di prova.

**Stato: versione 0.1.0** (archivio della prova). Le modifiche sono descritte in CHANGELOG.md. I risultati vanno verificati dal professionista che usa l'app.

## Cosa fa la v0.1
- Archivia il numero di colpi N così come registrato in campo, senza correzioni; preforo, rifiuto e letture mancanti sono segnalati ed esclusi dalle statistiche.
- Assegna ogni lettura a uno strato in base al suo tratto (dalla profondità della riga precedente alla profondità della lettura); le letture a cavallo di un limite restano fuori dalle statistiche finché il geologo non sceglie.
- Calcola per strato n, media, mediana, deviazione standard campionaria, minimo, massimo e istogramma di N.
- Disegna il profilo N/profondità a gradini, senza interpolazione né normalizzazione.
- R_pd (EN ISO 22476-2, Allegato E) è in stato **bozza**: compare solo nell'interfaccia, con avvertenza, ed è esclusa dalla stampa.

## Cosa non fa
Non propone valori caratteristici né di progetto (NTC 2018, §6.2.2; Circolare 7/2019, C6.2.2.3 e C6.2.2.4). Non calcola correlazioni geotecniche, N60, (N1)60 o N_SPT equivalente. Non tratta prove CPT.

## Dati
L'app funziona nel browser, senza server: i dati restano sul dispositivo. Il file salvato (JSON) contiene solo i dati inseriti; i risultati si ricalcolano all'apertura. Il lavoro in corso è conservato anche nella memoria del browser e ripristinato alla riapertura della pagina, con un avviso; questa copia non sostituisce il file JSON, che resta il documento della prova. Chiudendo la pagina con modifiche non salvate su file, il browser chiede conferma.

## Verifiche
Dalla cartella del repository:

```
npm install
npm test
```

Esegue i test in Node.js, i controlli indipendenti in Python e i controlli nel browser (richiedono Google Chrome e, per la stampa, pdftotext e pdfimages). `npm run test:senza-browser` esegue solo Node.js e Python.

## Attribuzioni
- Simbologia / Dati cartografici: ISPRA – Servizio Geologico d'Italia, Progetto CARG (retini tessiturali della colonna stratigrafica: Libreria dei simboli CARG, Quaderno 15, Strato 18), licenza CC BY 4.0. Pagina originale: [Quaderno 15 su isprambiente.gov.it](https://www.isprambiente.gov.it/it/pubblicazioni/periodici-tecnici/i-quaderni-serie-iii-del-sgi/carta-geologica-ditalia-alla-scala-1-50-000-aggiornamento-ed-integrazioni-delle-linee-guida-della-carta-geologica-ditalia-alla-scala-1-50-000-versione-1-0-2022). Retini in nero per scelta di SoilSite.
- Chart.js 4.4.4, licenza MIT.

## Licenza
GNU AGPL v3 con termini aggiuntivi (attribuzione e nomi): vedi LICENSE e NOTICE.
