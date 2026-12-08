# Changelog

## App 0.1.0 — 2026-12-08

Prima versione: archivio della prova penetrometrica dinamica (DP). Catalogo dei metodi 0.1. Nessun valore caratteristico né di progetto (NTC 2018 §6.2.2; Circolare 7/2019, C6.2.2.3–C6.2.2.4).

- **Prova e strumento**: identificazione della prova; dati dello strumento (classe, maglio, caduta, punta, passo, aste, incudine e guida, rivestimento con caduta H′); preset storico AGI 1977 con avviso obbligatorio, che riporta la classe a «non indicata».
- **Letture**: N grezzo per tratto, stati valida, preforo, rifiuto, mancante; Np e Nr separati solo con rivestimento dichiarato. Importazione da Excel/CSV con anteprima ed errori per riga, che sostituisce le letture presenti dopo conferma.
- **Dati da inserire**: un dato grezzo non inserito resta vuoto, mai 0, ed è segnalato come «da inserire» (N, Nr); statistiche, profilo e stampa restano sospesi finché non è compilato. Cambiando lo stato di una lettura o la spunta del rivestimento, i valori inseriti si ritrovano tornando indietro nella stessa sessione.
- **Strati e falda**: assegnazione delle letture per tratto [z della riga precedente; z]; letture a cavallo di un limite assegnate dal geologo (sopra, sotto, esclusa).
- **Statistiche per strato** su N grezzo: n, media, mediana, s (n − 1), minimo, massimo, istogramma; soglie di rappresentatività modificabili e salvate nel file.
- **Profilo N/profondità** a gradini con colonna stratigrafica (retini ISPRA CARG, CC BY 4.0) e falda.
- **R_pd** (EN ISO 22476-2, Allegato E) in stato bozza: solo nell'interfaccia, con avvertenza; esclusa dalla stampa.
- **Stampa A4** del rapporto di prova.
- **File e lavoro in corso**: file JSON con i soli dati inseriti, risultati ricalcolati all'apertura; copia del lavoro in corso nella memoria del browser, ripristinata alla riapertura con avviso e pulsante «Scarta»; conferma del browser all'uscita con modifiche non salvate su file.
- **Pubblicazione**: Pages solo al tag v*, solo i file dell'app, azioni fissate per SHA.
- **Verifiche**: 15 test in Node.js, 2 controlli indipendenti in Python, 9 controlli nel browser.
