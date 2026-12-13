# GeoHub-SoilSite

Prova penetrometrica dinamica (DP) e CPT a punta meccanica (CPTM): inserimento e importazione delle letture, strati e falda, assegnazione delle letture agli strati, statistiche descrittive per strato, profilo N/profondità, tensioni verticali per lettura, normalizzazioni del numero di colpi in bozza e stampa A4 del rapporto di prova.

**Stato: versione 0.5.1** (nuova: archivio della CPT a punta meccanica, senza correlazioni; prova DP invariata: normalizzazioni in bozza C_N, N60,E e (N1)60,E; correlazioni in bozza Dr, φ′, c_u ed E′). Le modifiche sono descritte in CHANGELOG.md. I risultati vanno verificati dal professionista che usa l'app.

## Cosa fa la v0.5
**CPT a punta meccanica (CPTM), novità della v0.5.0** (tipo di prova da scegliere nella sezione «Prova»; nessuna correlazione):
- Archivia le letture q_c e f_s così come fornite dall'operatore (unità kPa, MPa o kg/cm² dichiarata, senza correzioni dell'app) con la quota di misura; preforo, rifiuto e letture mancanti sono segnalati.
- Calcola R_f = f_s / q_c × 100 (ASTM D3441, §3.1.7, ed. 2005), etichettato «rapporto di attrito meccanico»; «—» con il motivo se q_c è nulla o f_s manca.
- Dichiarazione obbligatoria, a schermo e in stampa: la f_s della punta meccanica non è confrontabile con quella elettrica (ASTM D3441), la separazione punta/attrito non è completa e nessuna correlazione di SoilSite userà f_s senza conversione dichiarata.
- Campo informativo «q_c già corretta per il peso delle aste interne» (sì, no, non noto): con «no» compare un avviso, mai una correzione automatica. C_t si può dichiarare ma non entra nei calcoli.
- Profilo q_c, f_s e R_f con la colonna stratigrafica, assegnazione agli strati per quota, statistiche per strato, stampa A4 con la dicitura NTC 2018, §6.2.2.
- Colonna stratigrafica (DP e CPTM) con i retini CARG: per ogni strato il retino si sceglie da un menu (16 retini dello Strato 18 o «nessuno») oppure si riconosce in automatico dalla natura del terreno.
- Nessuna correlazione (Dr, φ′, S_u, E′, M) e nessuna tensione verticale per la CPTM. I file DP restano alla versione di schema 1; solo i file CPTM scrivono la versione 2.

**Prova DP** (invariata rispetto alla v0.4.2):
- Archivia il numero di colpi N così come registrato in campo, senza correzioni; preforo, rifiuto e letture mancanti sono segnalati ed esclusi dalle statistiche.
- Assegna ogni lettura a uno strato in base al suo tratto (dalla profondità della riga precedente alla profondità della lettura); le letture a cavallo di un limite restano fuori dalle statistiche finché il geologo non sceglie.
- Calcola per strato n, media, mediana, deviazione standard campionaria, minimo, massimo e istogramma di N.
- Disegna il profilo N/profondità a gradini, senza interpolazione né normalizzazione.
- Calcola per ogni lettura le tensioni verticali σv0, u0 e σ′v0 (kPa) alla profondità della lettura, dai pesi di volume degli strati e dalla falda (idrostatica); con la spunta «falda non rilevata» u0 = 0, con la falda non dichiarata si calcola solo σv0. Compaiono nella tabella delle letture e in stampa.
- β, coefficiente di normalizzazione energetica DP/SPT (EN ISO 22476-2, Allegato E, eq. E.3, con convenzione C1: masse di aste e incudine escluse nella DP e nella SPT; SPT di riferimento AGI 1977, §8.1), è in stato **bozza**: un valore per prova, solo nell'interfaccia, con avvertenza; non è una conversione normativa NDP→NSPT.
- N_SPT,eq = β · N è in stato **bozza**: riferito all'energia teorica di caduta libera, non è N60 (nessun rapporto E_R applicato); calcolato solo se il tratto della lettura coincide con il passo dichiarato. Compare solo nell'interfaccia, con avvertenza e limite d'uso (AGI 1977, §8.2.1), ed è escluso dalla stampa.
- R_pd (EN ISO 22476-2, Allegato E) è in stato **bozza**, in attesa della verifica sul testo integrale dell'Allegato E: compare solo nell'interfaccia, con avvertenza, ed è esclusa dalla stampa.
- C_N = min((100/σ′v0)^0,5; 1,7) (Youd & Idriss 2001, p. 300, eq. 9) in stato **bozza**, con avviso oltre 200 kPa e nessun valore oltre 300 kPa; compare solo nell'interfaccia, è applicato solo a N60,E per (N1)60,E ed è escluso dalla stampa.
- N60,E = N_SPT,eq · E_R / 60 (Skempton 1986, eq. 8) in stato **bozza**, con E_R del penetrometro dichiarato (obbligatorio, senza default, con origine e motivazione, salvato nel file); sola correzione energetica, correzioni per aste, campionatore e foro (Skempton 1986, Tab. 7) non applicate; compare solo nell'interfaccia ed è escluso dalla stampa.
- (N1)60,E = C_N · N60,E (Skempton 1986, eq. 18) in stato **bozza**; non è (N1)60, perché le correzioni C_B, C_S, C_R (Skempton 1986, Tab. 7) non sono applicate; compare solo nell'interfaccia, non alimenta correlazioni salvo Dr ed è escluso dalla stampa.
- Dr = √[(N1)60,E / 60] (Skempton 1986, p. 444 e p. 446; correlazione media per sabbie naturali normalmente consolidate) in stato **bozza**: correlazione SPT estesa alla DP per analogia, con (N1)60,E come ingresso per convenzione di modello; fuori da 0,35–0,85 di Dr e da 49–245 kPa di σ′v0 compare un avviso e il valore resta calcolato; solo nell'interfaccia, escluso dalla stampa.
- φ′ = tan⁻¹[N60,E / (12,2 + 20,3·σ′v0/pa)]^0,34 (Kulhawy & Mayne 1990, EPRI EL-6800, eq. 4-11, p. 4-14; pa = 101,3 kPa, p. 1-7) in stato **bozza**: correlazione SPT estesa alla DP per analogia, N60,E come ingresso per convenzione di modello; avviso non bloccante per z < 2 m e per strati con limo, argilla o torba; solo nell'interfaccia, escluso dalla stampa.
- c_u = 0,06·pa·N60,E (Kulhawy & Mayne 1990, eq. 4-59, p. 4-53) in stato **bozza**: correlazione SPT estesa alla DP per analogia, debole secondo la fonte; avviso non bloccante per strati senza limo, argilla o torba; solo nell'interfaccia, esclusa dalla stampa.
- E′ = k·pa·N60,E con k = 5, 10 o 15 (sabbie con fini, pulite NC, pulite OC; Kulhawy & Mayne 1990, eq. 5-26a–c, pp. 5-17 e 5-18) in stato **bozza**: stima di primo ordine; il caso si sceglie per ogni strato (obbligatorio, senza default, salvato nel file); avviso non bloccante per strati senza sabbia; solo nell'interfaccia, escluso dalla stampa.

## Cosa non fa
Non propone valori caratteristici né di progetto (NTC 2018, §6.2.2; Circolare 7/2019, C6.2.2.3 e C6.2.2.4). Non calcola N60 completo, (N1)60 né il modulo edometrico M (Kulhawy & Mayne 1990, eq. 6-13: richiede l'indice di plasticità, non presente nei dati della prova). Le correzioni della Tab. 7 di Skempton (1986), N60 completo e (N1)60 si valuteranno solo in presenza di dati SPT reali. Non tratta prove CPT.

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
