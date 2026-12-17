# GeoHub-SoilSite – Metodi, formule e fonti

Dettaglio tecnico della versione 1.1.1: cosa calcola l'app, con quali formule e fonti, e in quale stato. Dalla 1.0.4 le voci verificate sono **calcolabili con avvertenza** ed entrano nel rapporto; lo sono anche β e N_SPT,eq, con il metodo di Pasqualini (1983) letto sull'originale (vedi sotto). Le sezioni «Cosa fa la v1.0» e precedenti descrivono le funzioni come introdotte, con lo stato di allora («bozza»). Presentazione generale: [README.md](README.md). Modifiche per versione: [CHANGELOG.md](CHANGELOG.md).

## Novità della v1.1.0 (17/12/2026)
Senza scelte di comportamento i valori sono identici a quelli della 1.0.4. Catalogo 1.1.
- **SPT di riferimento di β.** Confermata l'AGI 1977, §8.1 (63,5 kg; 0,76 m; Ø 51 mm): β è la formula di Pasqualini (1983) con i parametri SPT dell'AGI 1977; nessun selettore. Due piani distinti: la **procedura di esecuzione** della SPT è oggetto della UNI EN ISO 22476-3:2012 (testo non consultato: nessun valore è tratto da essa); i **parametri di calcolo di β** restano quelli dell'AGI 1977. Con la caduta della Tav. 11.2 (0,75 m) e l'area esatta β cresce di 0,76/0,75 (+1,3 %). Gli α della Tav. 11.2 si riproducono dai suoi valori tabellari entro 0,01 per DPB, DPA, ITA.P, ITA.L1, ITA.L2 e SPT; fa eccezione la DPL (2,38 dai dati di riga contro 2,30 stampato).
- **Comportamento sabbioso o coesivo per strato** (convenzione di modello). «Automatico»: limo, argilla o torba nella natura → coesivo, altre componenti riconosciute → sabbioso. La scelta «Sabbioso» o «Coesivo» richiede la motivazione (senza, M è «—») e cambia solo la via di M: CPTM, sabbioso M = α·q_c,E e coesivo M = α·q_c; DP, coesivo M = f(PI)·pa·N60,E e sabbioso M «—» (per le sabbie c'è E′). Dr, φ′, c_u ed E′ restano calcolati; al posto dell'avviso di litologia compare «comportamento dichiarato: …». Restano gli avvisi per torba, strato senza sabbia e natura non riconosciuta. Scelta e motivazione sono tra gli ingressi dichiarati del rapporto.
- **CSV letture**: blocco «Dato; Valore; Unità» con i dati dello strumento; per la DP le colonne β, n aste, m′ ed e.
- **Tabella riassuntiva** qui sotto.

## Tabella riassuntiva
Stato e presenza nel rapporto di ogni voce del catalogo. «No (intermedio)»: passaggio di calcolo visibile a schermo, non stampato. pa = 101,3 kPa; g = 9,81 m/s².

### Prove DP

| Grandezza (voce di catalogo) | Formula | Fonte (equazione e pagina) | Stato | In stampa |
|---|---|---|---|---|
| R_pd (`R_pd`) | m/(m + m′)·m·g·h/(A·e) | EN ISO 22476-2:2005, All. E (informativo), eq. E.1 ed E.3, p. 26 | calcolabile con avvertenza | sì |
| σv0 (`sigma_v0`) | Σ γ·Δz (γ_sat sotto falda) | AGI 1977, p. 93 | documentata | sì |
| u0 (`u0`) | γ_w·(z − z_w), idrostatica | AGI 1977, p. 95 | documentata | sì |
| σ′v0 (`sigma_v0_eff`) | σv0 − u0 | AGI 1977, p. 93 | documentata | sì |
| β (`beta`) | [m·g·h/(A·δ)]_DP / [m·g·h/(A·δ)]_SPT | Pasqualini 1983, Tav. 11.2, nota (\*\*), p. 82; SPT di riferimento AGI 1977, §8.1 | calcolabile con avvertenza | sì |
| N_SPT,eq (`N_SPT_eq`) | β·N | come β; limiti: Pasqualini 1983, pp. 80–81; AGI 1977, §8.2.1 | calcolabile con avvertenza | sì |
| N60,E (`N60_E`) | N_SPT,eq·E_R/60 | Skempton 1986, eq. (8), p. 430 | calcolabile con avvertenza | no (intermedio) |
| C_N (`C_N`) | min[(100/σ′v0)^0,5; 1,7] | Youd, Idriss et al. 2001, eq. 9, p. 820 | calcolabile con avvertenza | no (intermedio) |
| (N1)60,E (`N1_60_E`) | C_N·N60,E | Skempton 1986, eq. (18), p. 443 | calcolabile con avvertenza | no (intermedio) |
| Dr (`I_D`) | √[(N1)60,E/60] | Skempton 1986, pp. 444 e 446 | calcolabile con avvertenza | sì |
| φ′ (`phi`) | tan⁻¹[N60,E/(12,2 + 20,3·σ′v0/pa)]^0,34 | Kulhawy & Mayne 1990, eq. 4-11, p. 4-14 | calcolabile con avvertenza | sì |
| c_u (`S_u`) | 0,06·pa·N60,E | Kulhawy & Mayne 1990, eq. 4-59, p. 4-53 | calcolabile con avvertenza | sì |
| E′ (`E_ds`) | k·pa·N60,E (k = 5, 10, 15) | Kulhawy & Mayne 1990, eq. 5-26a–c, pp. 5-17 e 5-18 | calcolabile con avvertenza | sì |
| M (`moduli`), comportamento coesivo | f·pa·N60,E, f(PI) | Kulhawy & Mayne 1990, eq. 6-13, p. 6-8; Fig. 6-9, p. 6-9 | calcolabile con avvertenza | sì |
| N60 completo (`N60`) | — | — | in verifica, disabilitata | no |
| (N1)60 (`N1_60`) | — | — | in verifica, disabilitata | no |
| Nr (`Nr`) | colpi del rivestimento, dato grezzo senza calcolo | — | in verifica, disabilitata | no |

### Prove CPT a punta meccanica (CPTM)

| Grandezza (voce di catalogo) | Formula | Fonte (equazione e pagina) | Stato | In stampa |
|---|---|---|---|---|
| q_c (`qc`) | dato fornito | — | documentata | sì |
| f_s (`fs`) | dato fornito | — | documentata | sì |
| R_f (`Rf`) | f_s/q_c·100 | ASTM D3441-98, §3.1.7 | documentata | sì |
| σv0 (`sigma_v0`) | Σ γ·Δz (γ_sat sotto falda) | AGI 1977, p. 93 | documentata | sì |
| u0 (`u0`) | γ_w·(z − z_w), idrostatica | AGI 1977, p. 95 | documentata | sì |
| σ′v0 (`sigma_v0_eff`) | σv0 − u0 | AGI 1977, p. 93 | documentata | sì |
| Dr (`Dr_cpt`) | Dr² = (q_c,E/pa)/[305·Q_C·OCR^0,18·(σ′v0/pa)^0,5] | Kulhawy & Mayne 1990, eq. 2-21c, p. 2-33; q_c,E da Fig. B-5, p. B-5 | calcolabile con avvertenza | sì |
| φ′ (`phi_cpt`) | 17,6 + 11,0·log[(q_c,E/pa)/(σ′v0/pa)^0,5] | Kulhawy & Mayne 1990, Fig. 4-17, p. 4-19; Fig. B-5, p. B-5 | calcolabile con avvertenza | sì |
| c_u (`Su_cpt`) | (q_c − σv0)/N_k | Kulhawy & Mayne 1990, eq. 4-61, p. 4-55 | calcolabile con avvertenza | sì |
| M (`M_cpt`), comportamento sabbioso | α·q_c,E, α(Dr, OCR) | Kulhawy & Mayne 1990, eq. 5-29, p. 5-20; Fig. 5-16, p. 5-21 | calcolabile con avvertenza | sì |
| M (`M_cpt`), comportamento coesivo | α·q_c, α dichiarato | Kulhawy & Mayne 1990, eq. 6-14, p. 6-9 | calcolabile con avvertenza | sì |
| E′ (`E_cpt`) | — | — | in verifica, disabilitata | no |

## Novità della v1.0.4 (16/12/2026)
Nessuna formula e nessun valore di calcolo cambiano rispetto alla 1.0.3.
- **Stati del catalogo.** Passano da «bozza» a **calcolabile con avvertenza**, con le stesse avvertenze di validità e gli stessi avvisi non bloccanti: R_pd (EN ISO 22476-2:2005, Allegato E, informativo: m′ è la massa di aste, incudine e guide, punta esclusa; la Figura E.1 è un esempio di dati), C_N, N60,E, (N1)60,E, Dr, φ′, c_u, E′ e M della DP, Dr, φ′, c_u e M della CPTM. E′ da CPTM, N60 completo e (N1)60 restano disabilitati.
- **β e N_SPT,eq: metodo Pasqualini (1983), SPT di riferimento AGI 1977**, calcolabili con avvertenza. Metodo: Pasqualini E. (1983), «Standard Penetration Test», XI Ciclo delle Conferenze di Geotecnica di Torino «Parametri di progetto da prove in situ», Politecnico di Torino, Tav. 11.2, nota (\*\*), p. 82: α = Q₁/Q₂ = m₁·h₁·e₂·A₂ / (m₂·h₂·e₁·A₁), cioè il rapporto delle energie specifiche per colpo Q = m·h/(A·e), senza la massa delle aste (convenzione C1). Nella stessa forma coincide con la EN ISO 22476-2:2005, Allegato E, eq. E.3 con m′ = 0. Direzione: β = Q_DP / Q_SPT e N_SPT,eq = β · N_DP; nella Tav. 11.2 la SPT ha α = 1,50 rispetto alla DPB, cioè N_SPT = 1,5 · N_DPB. Parametri: la SPT di riferimento è quella dell'AGI 1977, §8.1 (63,5 kg; 0,76 m; Ø 51 mm), per cui β = 1,512 per una DPSH-B da 20 cm². **Differenza dichiarata:** la Tav. 11.2 usa per la SPT h = 0,75 m e A = 0,002 m²; con quei valori e l'area esatta β sarebbe 1,532 (+1,3 %); nella 1.1.0 il riferimento AGI 1977 è confermato. **Limite d'uso** (Pasqualini 1983, pp. 80–81): i rapporti N/N_SPT richiedono ulteriori verifiche, non sono estendibili a prove e terreni diversi e il passaggio da N a N_SPT aggiunge un'approssimazione. β non è una conversione normativa NDP→NSPT; N_SPT,eq è un valore normalizzato, non una misura SPT.
- **Rapporto.** R_pd per lettura (colonna della tabella delle letture) e per strato (sezione 5), β nello Strumento e N_SPT,eq nelle letture, con le rispettive dichiarazioni. La sezione dei parametri stimati è inclusa per impostazione, con l'avvertenza in testa; la casella «Includi i parametri stimati» serve solo a escluderla. Tolta la conferma «Ho verificato dati, applicabilità e risultati». Il rapporto riporta sempre versione dell'app e data di stampa. I passaggi intermedi (C_N, N60,E, (N1)60,E, q_c,E) restano fuori dalla stampa.
- **Esportazione CSV** (pulsanti «CSV letture» e «CSV strati»): separatore «;», virgola decimale, UTF-8 con BOM, per Excel in italiano. Prima riga con app, versione, prova e avvertenza, poi una riga vuota e la tabella con le unità nelle intestazioni. Stessi decimali dell'interfaccia; celle vuote al posto dei «—», motivi e avvisi in una colonna. CSV strati: N (o q_c, f_s, R_f), R_pd per la DP e ogni parametro con i due percorsi (correla → aggrega, aggrega → correla) e la differenza.
- **Differenze attese rispetto ad altri programmi**: sezione qui sotto e in fondo al rapporto.

## Differenze attese rispetto ad altri programmi
A parità di dati, un altro programma può dare valori diversi per le convenzioni elencate qui sotto. Le differenze non indicano un errore di calcolo: confrontare sempre convenzione e ingressi prima dei numeri.

**Prova DP**
1. β è calcolato dallo strumento dichiarato (metodo di Pasqualini, 1983, Tav. 11.2, con le masse di aste e incudine escluse nella DP e nella SPT) e dalla SPT di riferimento AGI 1977, §8.1 (63,5 kg; 0,76 m; Ø 51 mm). La Tav. 11.2 usa per la SPT 0,75 m: con quel valore β aumenta dell'1,3 %. Alcuni programmi usano un coefficiente fisso o una SPT di riferimento diversa (es. caduta 0,762 m e Ø 50,8 mm): lo scarto tipico è dell'1 %, maggiore se il coefficiente non è ricalcolato dall'area della punta dichiarata.
2. N_SPT,eq = β · N è riferito all'energia teorica di caduta libera: non è N60. N60,E applica l'E_R dichiarato dall'utente; non si applicano correzioni per aste, campionatore e foro.
3. R_pd: m′ comprende aste intere e incudine e guida, con n = ⌊z/L⌋ + 1 aste, punta esclusa (EN ISO 22476-2:2005, Allegato E). Programmi che contano le aste da una prima giunzione diversa (es. a 0,40 m, poi una ogni metro) danno scarti locali, fino a circa il 10 % nei primi metri, nelle letture in cui il conteggio differisce di un'asta.
4. Nessuna correzione di N in falda (riduzione dei valori alti di N negli strati sotto falda).
5. Nessun coefficiente di riduzione della resistenza dinamica privo di fonte dichiarata.
6. Una sola correlazione per parametro, con autore, equazione e pagina; nessuna tabella con più autori per lo stesso parametro.
7. C_N ≤ 1,7 (Youd, Idriss et al. 2001); alcuni programmi usano limiti diversi (es. 2).
8. Valore per strato con due percorsi, correla → aggrega e aggrega → correla, con la differenza mostrata; alcuni programmi usano la sola media di N dello strato moltiplicata per il coefficiente.
9. Nessuna pressione ammissibile ricavata dalla resistenza dinamica. Nessun valore caratteristico: la scelta resta del progettista (NTC 2018, §6.2.2; Circolare n. 7/2019, C6.2.2.3 e C6.2.2.4).
10. Unità SI (kPa, MPa); i rapporti in kg/cm² arrotondano in modo diverso.

**CPT a punta meccanica**
1. q_c e f_s sono usate come fornite dall'operatore: l'app non corregge q_c per il peso delle aste interne (campo informativo, ASTM D3441-98) e non applica costanti di trasformazione.
2. f_s è attribuita alla stessa quota di q_c (convenzione dell'app); alcuni programmi la spostano di un passo sopra o sotto, con valori di R_f e medie per strato diversi.
3. Una lettura con f_s mancante è esclusa dalle statistiche di f_s, non contata come zero; le righe di preforo non entrano nelle medie.
4. Le letture sul limite tra due strati restano fuori dalle statistiche finché il geologo non sceglie lo strato.
5. Una sola correlazione per parametro, con autore, equazione e pagina; nessuna tabella con più autori per lo stesso parametro. Dr, φ′ e M delle sabbie usano q_c convertita da meccanica a elettrica (Kulhawy & Mayne 1990, Fig. B-5).
6. Nessun valore caratteristico: la scelta resta del progettista (NTC 2018, §6.2.2; Circolare n. 7/2019, C6.2.2.3 e C6.2.2.4).
7. Unità SI (kPa, MPa); i rapporti in kg/cm² arrotondano in modo diverso.

## Novità della v1.0.3 (16/12/2026)
- **Data della prova** (convenzione dell'app, non di una norma): formato dichiarato AAAA-MM-GG, accettato anche GG/MM/AAAA. Il campo resta testo libero; un formato non riconosciuto o una data inesistente dà un avviso a schermo, non bloccante, che non compare nella stampa. Il testo si salva e si stampa come inserito, senza conversioni.
- Nessuna formula e nessun valore di calcolo cambiano. L'attrito sulle aste resta dichiarato come nella 1.0.2.

## Novità della v1.0.2 (correzioni dell'audit del 15/12/2026)
- **N = 0**: N_SPT,eq, N60,E e (N1)60,E valgono 0 e N = 0 resta nelle statistiche di N; Dr, φ′, c_u, E′ e M della DP non sono calcolati («—» con il motivo «N = 0: correlazione non applicabile»), come già R_pd. Nella sintesi per strato queste letture sono contate tra i motivi dei «—» e non entrano in media, s, min e max.
- **Tolleranza unica di 1 mm** (convenzione dell'app) per avviso e calcolo. Passo di calcolo: con una classe EN dichiarata, se il passo dichiarato è entro 1 mm da quello della classe si usa il passo della classe, altrimenti il dichiarato. Per lettura: se il tratto Δ coincide con il passo entro 1 mm, β e N_SPT,eq usano il passo e R_pd usa e = passo/N; oltre la tolleranza compare l'avviso e N_SPT,eq e R_pd non si calcolano. Senza passo dichiarato, R_pd usa e = Δ/N. Nella CPTM la stessa tolleranza vale per le quote sul limite di strato e per il passo nominale.
- **Controlli di classe** (EN ISO 22476-2:2005; avvisi non bloccanti, solo con classe EN e senza preset AGI 1977): passo diverso dall'intervallo di conteggio della classe (0,10 m per DPL, DPM, DPH; 0,10 o 0,20 m per DPSH; §5.3, p. 7); angolo della punta diverso da 90° (Tab. 1, p. 6); letture fuori dal campo normale (§5.3, p. 8: N10 da 3 a 50 per DPL, DPM e DPH contate ogni 0,10 m; N20 da 5 a 100 per DPSH-A e DPSH-B contate ogni 0,20 m), in un solo avviso con conteggio e profondità. Per la DPSH contata ogni 0,10 m non si applica il campo N10 3–50, non previsto dal §5.3; l'Allegato E è informativo.
- **Importazione e coerenza sintattica CPTM**: con unità kPa, un valore scritto come «1.500» è letto con il punto decimale e segnalato come possibile separatore delle migliaia. Nessun controllo di plausibilità geotecnica su q_c e R_f: nelle fonti consultate non c'è una soglia applicabile e l'app non ne introduce. Righe con spazi tra i valori: «Separatore non riconosciuto».
- **Lettura dopo una riga «mancante»**: il tratto parte dalla profondità della riga mancante (stessa regola di preforo e rifiuto).
- **Attrito sulle aste**: non misurato né corretto; le correlazioni DP presuppongono che sia trascurabile (EN ISO 22476-2:2005, §6).
- **Due valori di pa**: 100 kPa in C_N (Youd, Idriss et al. 2001, p. 820) e 101,3 kPa nelle correlazioni di Kulhawy & Mayne (1990, p. 1-7).
- **Citazioni**: si cita l'edizione consultata. EN ISO 22476-2:2005 (Allegato E p. 26, def. 3.11 p. 2, Tab. 1 p. 6, §5.3 pp. 7–8); A1:2011 non consultato; nessun valore di calcolo o riferimento di test della release dipende dall'emendamento. Youd, Idriss et al. (2001), J. Geotech. Geoenviron. Eng. 127(10), 817–833 (contenuto identico a 127(4), 297–313), pp. 820–821. Liao & Whitman (1986): citazione indiretta tramite Youd, Idriss et al. (2001). ASTM D3441-98 (§3.1.7, Nota 1, §1.3, §7.8.2).

## Cosa fa la v1.0
**Novità della v1.0** (Kulhawy & Mayne 1990, EPRI EL-6800, pa = 101,3 kPa, p. 1-7; tutte in **bozza**):
- **CPTM, conversione q_c meccanica → elettrica**: (q_c/pa)_E = 0,47·(q_c/pa)_M^1,19 (App. B, Fig. B-5, p. B-5), usata **solo** per Dr, φ′ e M delle sabbie; c_u e M dei coesivi restano su q_c meccanica. Avviso fuori da q_c,M/pa 5–300, campo dei dati della figura letto a vista.
- **CPTM, Dr** = √{(q_c,E/pa)/[305·Q_C·OCR^0,18·(σ′v0/pa)^0,5]} (eq. 2-21c, p. 2-33), con Q_C (bassa 1,09, media 1,00, alta 0,91) e OCR dichiarati per strato, senza default (pulsante «NC (OCR = 1)»); sabbie non invecchiate; avviso oltre il 100 % e per strati con limo, argilla o torba.
- **CPTM, φ′** = 17,6 + 11,0·log[(q_c,E/pa)/(σ′v0/pa)^0,5] (Fig. 4-17, p. 4-19), angolo da compressione triassiale; avviso fuori da 20–600 dell'ascissa.
- **CPTM, M delle sabbie** = α·q_c,E (eq. 5-29, p. 5-20) con log α = 1,09 − 0,0075·Dr se OCR = 1 e 1,78 − 0,0122·Dr se OCR > 1 (Fig. 5-16, p. 5-21): scelta discreta della curva, con avviso per 1 < OCR ≤ 1,5 che indica il rapporto α_OC/α_NC; con Dr oltre il 100 % M è «—». Ghiaie, blocchi e nature non riconosciute ricevono un avviso; il limite di frantumazione dei granuli (Fig. 2-25 e 2-26) è dichiarato ma non verificato.
- **CPTM, M dei coesivi** = α·q_c (eq. 6-14, p. 6-9) con α dichiarato per strato, origine e motivazione; avviso fuori da 1–3.
- **DP, M** = f·pa·N60,E (eq. 6-13, p. 6-8) per terreni coesivi, f dalla Fig. 6-9 (p. 6-9) in funzione del PI dello strato, valori letti dalla Fig. 6-9, precisione ±0,05 (±0,1 vicino a PI 15), con i punti a PI 30, 40, 45 e 55 interpolati perché i dati coprono la curva; interpolazione lineare solo tra PI 15 e 65, senza estrapolazione e senza curva analitica (il testo di EL-6800 non dà formula né tabella di f); il valore di f mostrato accanto a PI è quello usato nel calcolo. Fuori da 15–65 o senza PI: «—» con il motivo.
- **Sintesi per strato** di ogni parametro: valori validi su letture, media, s, min, max, valore dagli ingressi medi (aggrega → correla), differenza, motivi dei «—» e avvisi delle letture; profilo a scelta con «Scarica PNG»; riquadro delle impostazioni e dei metodi; quadro delle correlazioni.
- **Rapporto**: sezione facoltativa con dichiarazioni, ingressi dichiarati per strato (ed E_R nello Strumento della DP), sintesi per strato, profili dei parametri e quadro delle correlazioni; R_pd e passaggi intermedi esclusi; nessun valore caratteristico.
- **Retini CARG colorati** secondo la genesi dello strato (fluviale-fluvioglaciale, lacustre-palustre, marino, eolico; colori della Libreria dei simboli CARG); nero se non indicata e per le combinazioni non colorate nella libreria, segnalate in legenda; i blocchi sono colorati come nella libreria.

## Cosa faceva la v0.5
**CPT a punta meccanica (CPTM), novità della v0.5.0** (tipo di prova da scegliere nella sezione «Prova»; dalla v0.5.2 una sola correlazione, c_u in bozza):
- Archivia le letture q_c e f_s così come fornite dall'operatore (unità kPa, MPa o kg/cm² dichiarata, senza correzioni dell'app) con la quota di misura; preforo, rifiuto e letture mancanti sono segnalati.
- Calcola R_f = f_s / q_c × 100 (ASTM D3441-98, §3.1.7), etichettato «rapporto di attrito meccanico»; «—» con il motivo se q_c è nulla o f_s manca.
- Dichiarazione obbligatoria, a schermo e in stampa: la f_s della punta meccanica non è confrontabile con quella elettrica (ASTM D3441-98, Nota 1 e §1.3), la separazione punta/attrito non è completa e nessuna correlazione di SoilSite userà f_s senza conversione dichiarata.
- Campo informativo «q_c già corretta per il peso delle aste interne» (sì, no, non noto): con «no» compare un avviso, mai una correzione automatica. C_t si può dichiarare ma non entra nei calcoli.
- Profilo q_c, f_s e R_f con la colonna stratigrafica, assegnazione agli strati per quota, statistiche per strato, stampa A4 con la dicitura NTC 2018, §6.2.2.
- Colonna stratigrafica (DP e CPTM) con i retini CARG: per ogni strato il retino si sceglie da un menu (16 retini dello Strato 18 o «nessuno») oppure si riconosce in automatico dalla natura del terreno.
- Tensioni verticali σv0, u0, σ′v0 per lettura (dalla v0.5.2), con le stesse formule e gli stessi controlli della DP (AGI 1977, pp. 93 e 95); in tabella e in stampa.
- c_u = (q_c − σv0)/N_k (Kulhawy & Mayne 1990, EPRI EL-6800, eq. 4-61, p. 4-55) in stato **bozza**, dalla v0.5.2: N_k si dichiara per strato, senza default, con origine («tarato in sito» o «da letteratura») e motivazione; N_k,max facoltativo dà un intervallo. Avvisi non bloccanti per N_k fuori da 7–18 (campi teorici riportati alle pp. 4-55 e 4-56) e per strati senza limo, argilla o torba. q_c ≤ σv0: «—». Non usa f_s. Dichiarazione: i valori empirici di N_k mescolano coni elettrici e meccanici (p. 4-56); nelle argille la q_c meccanica tende a superare quella elettrica (App. B, p. B-4), quindi con un N_k tarato su cono elettrico c_u può risultare sovrastimata; q_c non è corretta per le pressioni interstiziali. Statistiche per strato, riepilogo in una riga e quarto pannello del profilo; solo nell'interfaccia, esclusa dalla stampa.
- Dalla v1.0 anche Dr, φ′ e M (vedi sopra); E′ da CPTM resta disabilitato. I file DP restano alla versione di schema 1; solo i file CPTM scrivono la versione 2.

**Prova DP**:
- Classe dello strumento (DPL, DPM, DPH, DPSH-A, DPSH-B) con il pulsante «Applica valori nominali della classe», che compila solo massa del maglio, altezza di caduta e area della punta (EN ISO 22476-2:2005, Tab. 1, p. 6; A1:2011 non consultato; nessun valore di calcolo o riferimento di test della release dipende dall'emendamento); incudine e guida, aste per metro mai compilati, con il massimo di classe accanto al campo; avviso non bloccante se maglio o caduta escono dalla tolleranza della classe (interfaccia e stampa). Il preset storico AGI 1977 resta distinto.
- Archivia il numero di colpi N così come registrato in campo, senza correzioni; preforo, rifiuto e letture mancanti sono segnalati ed esclusi dalle statistiche.
- Assegna ogni lettura a uno strato in base al suo tratto (dalla profondità della riga precedente alla profondità della lettura); le letture a cavallo di un limite restano fuori dalle statistiche finché il geologo non sceglie.
- Calcola per strato n, media, mediana, deviazione standard campionaria, minimo, massimo e istogramma di N.
- Disegna il profilo N/profondità a gradini, senza interpolazione né normalizzazione.
- Calcola per ogni lettura le tensioni verticali σv0, u0 e σ′v0 (kPa) alla profondità della lettura, dai pesi di volume degli strati e dalla falda (idrostatica); con la spunta «falda non rilevata» u0 = 0, con la falda non dichiarata si calcola solo σv0. Compaiono nella tabella delle letture e in stampa.
- β, coefficiente di normalizzazione energetica DP/SPT (EN ISO 22476-2:2005, Allegato E, eq. E.3, p. 26, con convenzione C1: masse di aste e incudine escluse nella DP e nella SPT; SPT di riferimento AGI 1977, §8.1), è in stato **bozza**: un valore per prova, solo nell'interfaccia, con avvertenza; non è una conversione normativa NDP→NSPT.
- N_SPT,eq = β · N è in stato **bozza**: riferito all'energia teorica di caduta libera, non è N60 (nessun rapporto E_R applicato); calcolato solo se il tratto della lettura coincide con il passo entro 1 mm (v1.0.2). Compare solo nell'interfaccia, con avvertenza e limite d'uso (AGI 1977, §8.2.1), ed è escluso dalla stampa.
- R_pd (EN ISO 22476-2:2005, Allegato E, eq. E.1 ed E.3, p. 26) è in stato **bozza**: compare solo nell'interfaccia, con avvertenza, ed è esclusa dalla stampa.
- C_N = min((100/σ′v0)^0,5; 1,7) (Youd, Idriss et al. 2001, p. 820, eq. 9) in stato **bozza**, con avviso oltre 200 kPa e nessun valore oltre 300 kPa; compare solo nell'interfaccia, è applicato solo a N60,E per (N1)60,E ed è escluso dalla stampa.
- N60,E = N_SPT,eq · E_R / 60 (Skempton 1986, eq. 8) in stato **bozza**, con E_R del penetrometro dichiarato (obbligatorio, senza default, con origine e motivazione, salvato nel file); sola correzione energetica, correzioni per aste, campionatore e foro (Skempton 1986, Tab. 7) non applicate; compare solo nell'interfaccia ed è escluso dalla stampa.
- (N1)60,E = C_N · N60,E (Skempton 1986, eq. 18) in stato **bozza**; non è (N1)60, perché le correzioni C_B, C_S, C_R (Skempton 1986, Tab. 7) non sono applicate; compare solo nell'interfaccia, non alimenta correlazioni salvo Dr ed è escluso dalla stampa.
- Dr = √[(N1)60,E / 60] (Skempton 1986, p. 444 e p. 446; correlazione media per sabbie naturali normalmente consolidate) in stato **bozza**: correlazione SPT estesa alla DP per analogia, con (N1)60,E come ingresso per convenzione di modello; fuori da 0,35–0,85 di Dr e da 49–245 kPa di σ′v0 compare un avviso e il valore resta calcolato; solo nell'interfaccia, escluso dalla stampa.
- φ′ = tan⁻¹[N60,E / (12,2 + 20,3·σ′v0/pa)]^0,34 (Kulhawy & Mayne 1990, EPRI EL-6800, eq. 4-11, p. 4-14; pa = 101,3 kPa, p. 1-7) in stato **bozza**: correlazione SPT estesa alla DP per analogia, N60,E come ingresso per convenzione di modello; avviso non bloccante per z < 2 m e per strati con limo, argilla o torba; solo nell'interfaccia, escluso dalla stampa.
- c_u = 0,06·pa·N60,E (Kulhawy & Mayne 1990, eq. 4-59, p. 4-53) in stato **bozza**: correlazione SPT estesa alla DP per analogia, debole secondo la fonte; avviso non bloccante per strati senza limo, argilla o torba; solo nell'interfaccia, esclusa dalla stampa.
- E′ = k·pa·N60,E con k = 5, 10 o 15 (sabbie con fini, pulite NC, pulite OC; Kulhawy & Mayne 1990, eq. 5-26a–c, pp. 5-17 e 5-18) in stato **bozza**: stima di primo ordine; il caso si sceglie per ogni strato (obbligatorio, senza default, salvato nel file); avviso non bloccante per strati senza sabbia; solo nell'interfaccia, escluso dalla stampa.

## Cosa non fa
Non propone valori caratteristici né di progetto (NTC 2018, §6.2.2; Circolare 7/2019, C6.2.2.3 e C6.2.2.4) né pressioni ammissibili. Non calcola N60 completo né (N1)60; le correzioni della Tab. 7 di Skempton (1986) si valuteranno solo in presenza di dati SPT reali. Per la CPT a punta meccanica non calcola E′. Non applica correzioni di N in falda né coefficienti di riduzione senza fonte; una sola correlazione per parametro.

## Dati
L'app funziona nel browser, senza server: i dati restano sul dispositivo. Il file salvato (JSON) contiene solo i dati inseriti; i risultati si ricalcolano all'apertura. Il lavoro in corso è conservato anche nella memoria del browser e ripristinato alla riapertura della pagina, con un avviso; questa copia non sostituisce il file JSON, che resta il documento della prova. Chiudendo la pagina con modifiche non salvate su file, il browser chiede conferma.
