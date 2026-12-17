# Changelog

## App 1.1.1 — 2026-12-17

Solo impaginazione: nessun valore di calcolo cambia rispetto alla 1.1.0. Tabella di sintesi a tutta larghezza; caselle di Strumento, falda e soglie allineate; riquadri dei parametri di pari altezza; niente scorrimento orizzontale dell'intestazione su telefono.

## App 1.1.0 — 2026-12-17

Scheda 1.1 approvata il 17/12/2026. Senza scelte di comportamento nessun valore di calcolo cambia rispetto alla 1.0.4. Catalogo 1.1: cambia solo il numero di versione, allineato all'app. I file della 1.0.4 restano validi.

- **Comportamento sabbioso o coesivo per strato**, con motivazione obbligatoria (campi facoltativi `comportamento` e `comportamento_motivazione`): decide la via di M; scelta e motivazione nel rapporto.
- **CSV letture**: blocco con i dati dello strumento e, per la DP, β, n aste, m′ ed e per lettura. La tabella non inizia più alla terza riga.
- **SPT di riferimento di β**: confermata AGI 1977 (β invariato), con test di confronto con la Tav. 11.2.
- **METODI.md**: tabella riassuntiva di formule, fonti, stato e stampa.

## App 1.0.4 — 2026-12-16

Versione stabile e confrontabile (scheda 1.0.4 approvata il 16/12/2026). Nessuna formula e nessun valore di calcolo cambiano rispetto alla 1.0.3; la versione del catalogo resta 1.0. I file della 1.0.3 restano validi.

- **Stati**: R_pd, C_N, N60,E, (N1)60,E, Dr, φ′, c_u, E′ e M della DP, Dr, φ′, c_u e M della CPTM passano da «bozza» a «calcolabile con avvertenza», con le stesse avvertenze di validità. Anche β e N_SPT,eq sono calcolabili con avvertenza: metodo di Pasqualini (1983), Tav. 11.2, nota (**), p. 82, letto sull'originale, con la SPT di riferimento AGI 1977 (β = 1,512 per la DPSH-B da 20 cm², invariato); dichiarati la differenza con la SPT della Tav. 11.2 (0,75 m: +1,3 % su β) e il limite d'uso di pp. 80–81. Tolta la parola «bozza» da intestazioni, titoli e nomi dei file PNG.
- **Rapporto**: R_pd per lettura e per strato, β nello Strumento, N_SPT,eq nelle letture, con le dichiarazioni; parametri stimati inclusi per impostazione con l'avvertenza in testa (la casella serve a escluderli); tolta la conferma di stampa; nuova sezione «Differenze attese rispetto ad altri programmi».
- **CSV**: pulsanti «CSV letture» e «CSV strati» (separatore «;», virgola decimale, UTF-8 con BOM).
- **METODI.md**: nota sulla fonte e sulla direzione di β; sezione «Differenze attese rispetto ad altri programmi».
- **Correzioni dell'audit indipendente** (prima del rilascio): CSV strati della CPTM in kPa con R_f a 2 decimali, come interfaccia e rapporto (con MPa f_s risultava «0,0»); colonne numeriche «Validi» e «Letture» al posto di «3/5», che Excel legge come data; nel CSV letture il motivo di ogni cella vuota; Np e Nr con rivestimento; testi che iniziano con =, +, - o @ protetti dall'interpretazione come formule; etichetta del metodo di β uniformata anche nelle differenze attese; nel rapporto tolta la nota sul test numerico interno di R_pd.
- **Test**: catalogo e stati, rapporto (R_pd, β, N_SPT,eq, differenze), CSV con controllo indipendente in Python e nel browser, convenzioni di confronto su dati sintetici (β con altra SPT di riferimento, R_pd con altro conteggio delle aste, media di N per strato × coefficiente).

## App 1.0.3 — 2026-12-16

Voce M5 dell'audit del 15/12/2026 e correzione di un commento. Nessuna formula e nessun valore di calcolo cambiano.

- **Data della prova** (M5): formato dichiarato AAAA-MM-GG, accettato anche GG/MM/AAAA; avviso non bloccante a schermo per formato non riconosciuto o data inesistente. Il testo resta libero e si salva e si stampa come inserito. L'avviso è annunciato dai lettori di schermo (`role="status"`, `aria-live="polite"`).
- Commento di `moduli/nspteq.js` allineato al passo di calcolo introdotto nella 1.0.2.
- Rinviate: M9 (traslazione di f_s nella CPTM), campo coppia sulle aste, comportamento sabbioso o coesivo per strato, soglia di frantumazione dei granuli.

## App 1.0.2 — 2026-12-15

Correzioni dell'audit tecnico-scientifico del 15/12/2026 (scheda 1.0.2 approvata il 15/12/2026). Formule invariate; i valori cambiano dove prima comparivano zeri con N = 0 e, per la tolleranza unica, dove passo o quote differiscono dal nominale di non più di 1 mm (β, N_SPT,eq e derivati, R_pd, assegnazione CPTM). La versione del catalogo resta 1.0; cambiano le stringhe di fonte di C_N, (N1)60,E e R_f. I file della 1.0.1 restano validi.

- **N = 0** (D1): Dr, φ′, c_u, E′ e M della DP non sono più calcolati come 0 ma mostrano «—» con il motivo «N = 0: correlazione non applicabile», come già R_pd. Nella sintesi per strato queste letture sono contate tra i motivi e non entrano in media, s, min e max. N_SPT,eq, N60,E e (N1)60,E valgono 0 e N = 0 resta nelle statistiche di N.
- **Tolleranza unica di 1 mm** (D2) per avviso e calcolo, prima 1 µm per l'avviso e 1 mm per il calcolo. Passo di calcolo: con classe EN, il passo della classe se il dichiarato è entro 1 mm, altrimenti il dichiarato. Per lettura, con Δ entro 1 mm dal passo, β e N_SPT,eq usano il passo e R_pd usa e = passo/N; oltre, avviso e nessun valore. CPTM: la stessa tolleranza per le quote sul limite di strato (prima uguaglianza esatta) e per il passo nominale.
- **Controlli di classe** (D4, M8; EN ISO 22476-2:2005, §5.3, pp. 7–8 e Tab. 1, p. 6): avvisi non bloccanti per passo diverso dall'intervallo di conteggio della classe (p. 7), angolo della punta diverso da 90° e letture fuori dal campo normale (p. 8: N10 3–50 per DPL, DPM e DPH; N20 5–100 per la DPSH contata ogni 0,20 m), solo con classe EN dichiarata e senza preset AGI 1977. Per la DPSH contata ogni 0,10 m nessun controllo del campo: il §5.3 non lo prevede e l'Allegato E è informativo. Il consiglio di usare il preset AGI 1977 compare solo con passo di 0,30 m (entro 1 mm).
- **Importazione e coerenza sintattica CPTM** (D3): con unità kPa, «1.500» è letto con il punto decimale e segnalato come possibile separatore delle migliaia. Nessun controllo di plausibilità geotecnica: nelle fonti consultate non c'è una soglia applicabile. Righe separate da spazi: «Separatore non riconosciuto» (M4).
- **Citazioni** (N1–N3), con l'edizione consultata:
  - EN ISO 22476-2:2005: Allegato E a p. 26 (prima «p. 29»), def. 3.11 a p. 2 (prima «p. 5»), Tab. 1 a p. 6. A1:2011 non consultato; nessun valore di calcolo o riferimento di test della release dipende dall'emendamento. Il test di coerenza delle classi usa ora il lavoro specifico per colpo della Tab. 1 del 2005 (50, 100, 167, 194, 238 kJ/m², tolleranza ±3 %) al posto dei valori attribuiti all'A1 (49, 98, 164, 195, 234).
  - Youd, Idriss et al. (2001), J. Geotech. Geoenviron. Eng. 127(10), 817–833, edizione consultata, con nota di equivalenza con 127(4), 297–313: C_N a p. 820, soglie di 200 e 300 kPa a pp. 820–821 (prima «p. 300»).
  - Liao & Whitman (1986): citazione indiretta dichiarata, tramite Youd, Idriss et al. (2001).
  - ASTM D3441-98: §3.1.7 (R_f), Nota 1 e §1.3 (f_s meccanica), §7.8.2 per il peso delle aste interne (prima «§5.11», ed. 2005 non consultata).
- **Dichiarazioni e metodi** (M2, M3, M6): attrito sulle aste non considerato (EN ISO 22476-2:2005, §6); due valori di pa (100 kPa in C_N, 101,3 kPa in Kulhawy & Mayne) nel riquadro «Impostazioni e metodi»; tolleranza, N = 0 e ripresa del tratto dopo una lettura mancante in METODI.md.
- **Testi** (audit del 15/12/2026, revisione finale): etichetta «N = 0» al posto di «φ′: manca σ′v0» con N = 0; avviso sugli strati coesivi con citazione indiretta «Youd, Idriss et al. 2001, da Liao & Whitman 1986», anche in stampa; motivo «diverso dal passo di calcolo»; «1 lettura» al singolare; l'avviso sul separatore delle migliaia non scatta con parte intera 0 («0.500»).
- **Test**: nuova suite di riferimento con tolleranze numeriche esplicite (β con passo 0,30 m, Dr e φ′ della DP, R_pd con la massa delle aste, CPTM in kg/cm², caso completo P2 con stato della fixture dichiarato) e casi limite di D1–D4.

## App 1.0.1 — 2026-12-15

Solo impaginazione: nessuna formula, nessun valore e nessun testo delle dichiarazioni cambiato. Catalogo 1.0 invariato.

- **Pagina più larga**: il contenuto usa fino a 1800 pixel (prima 1240).
- **Parametri stimati per strato**: in alto «Impostazioni e metodi», «Profilo a scelta» e «Quadro delle correlazioni» affiancati; sotto la sintesi a tutta larghezza, a 8 colonne e raggruppata per strato. Motivi dei «—» e avvisi in una nota sotto il parametro, aperta con un clic sul segnale «⚠ n · — n».
- **Letture**: righe su una sola linea (Δ e m′ di R_pd nel suggerimento della cella), riquadro con scorrimento e intestazioni fisse, colonna degli avvisi più larga, campi più stretti.
- **Strati**: menu a larghezza piena, campione del colore della genesi accanto al menu.
- **Stampa**: la sezione dei parametri stimati inizia su una pagina nuova; la sintesi è a 8 colonne, con una riga di titolo per strato e motivi e avvisi in una riga di nota sotto ogni parametro.

## App 1.0.0 — 2026-12-15

SoilSite 1.0: funzioni complete; tutte le correlazioni restano in **bozza** (la 1.0 non promuove metodi). Fonte delle novità: Kulhawy & Mayne (1990), EPRI EL-6800, pa = 101,3 kPa. Catalogo dei metodi 1.0. Nessun valore caratteristico né di progetto (NTC 2018 §6.2.2).

- **CPTM, Dr, φ′ e M delle sabbie** con la conversione q_c meccanica → elettrica (q_c/pa)_E = 0,47·(q_c/pa)_M^1,19 (App. B, Fig. B-5, p. B-5), usata solo per queste tre grandezze: Dr da eq. 2-21c (p. 2-33) con Q_C e OCR per strato; φ′ dalla Fig. 4-17 (p. 4-19); M = α·q_c,E (eq. 5-29) con α dalla Fig. 5-16 (p. 5-21), curva NC se OCR = 1 e OC se OCR > 1 (scelta discreta, avviso per 1 < OCR ≤ 1,5).
- **Scelta discreta NC/OC (A4)**: la curva della Fig. 5-16 dipende solo da OCR (NC se OCR = 1, OC se OCR > 1); l'avviso per 1 < OCR ≤ 1,5 segnala la discontinuità di α tra le due curve.
- **CPTM, M dei coesivi** = α·q_c meccanica (eq. 6-14, p. 6-9), α per strato con origine e motivazione. c_u resta su q_c meccanica.
- **Limite di modello (A5)**: uno strato la cui natura contiene limo, argilla o torba (per esempio «sabbia limosa») segue per M la via dei coesivi e richiede α; senza α, M è «—» con il motivo. Non è un errore; una scelta esplicita «comportamento sabbioso / coesivo» per strato, con motivazione, è da valutare per la 1.1.
- **DP, M** = f·pa·N60,E (eq. 6-13, p. 6-8) con f dalla Fig. 6-9 in funzione del PI dello strato, interpolato solo tra 15 e 65; il valore di f usato compare accanto al campo PI.
- **Retini CARG colorati** con il nuovo campo «genesi» dello strato (DP e CPTM); nero se non indicata e per le combinazioni non colorate nella libreria; i retini con blocchi (B, AB/BA, BG/GB) sono colorati come nella libreria.
- **Parametri stimati per strato**: sintesi (valori validi su letture, media, s, min, max, aggrega → correla, differenza, motivi dei «—»), profilo a scelta con «Scarica PNG», riquadro impostazioni e metodi, quadro delle correlazioni; tabelle delle letture con intestazioni per categoria (Tensioni, Resistenza, Deformabilità, Avvisi).
- **Rapporto completo**: casella «Includi i parametri stimati (bozza)», spenta di default, e conferma «Ho verificato dati, applicabilità e risultati»; la sezione aggiunge dichiarazioni, sintesi per strato, profili e quadro delle correlazioni. R_pd e passaggi intermedi esclusi.
- **File**: nuovi campi facoltativi dello strato `genesi`, `PI` (DP), `compressibilita`, `OCR`, `alfa_M`, `alfa_M_origine`, `alfa_M_motivazione` (CPTM), scritti solo se inseriti; i file della 0.5.2 restano validi e invariati.
- **Audit indipendente pre-rilascio (15/12/2026) recepito**: avvisi delle letture nella sintesi per strato, a schermo e in stampa; tabella «Ingressi dichiarati per strato» (Q_C, OCR, curva NC/OC, α con origine e motivazione, N_k, PI con f usato, caso di E′, genesi) e E_R nella sezione Strumento della DP; f(PI) della Fig. 6-9 digitalizzata di nuovo a 600 dpi (valori letti dalla figura, precisione ±0,05, ±0,1 vicino a PI 15; punti a PI 30, 40, 45 e 55 interpolati; campo 15–65 senza estrapolazione): rispetto alla tabella della prima stesura della 1.0 (M della DP non esisteva nella 0.5.x) gli strati con PI < 30 danno M più alti, fino a circa il 4,6 % a PI 17,5 e il 3,8 % a PI 15, il caso di controllo con PI 30 passa da 4,66 a 4,74 MPa; avviso della conversione della Fig. B-5 sul campo dei dati, 5–300 di q_c,M/pa (prima 2–600, estensione della retta); avviso per ghiaie, blocchi e nature non riconosciute sulle correlazioni delle sabbie; M delle sabbie «—» con Dr oltre il 100 % (α non estrapolato fuori dalla Fig. 5-16); avviso NC/OC con il rapporto α_OC/α_NC; dichiarazione delle correlazioni in catena (Dr stimato in ingresso alla Fig. 5-16) e del limite di frantumazione dei granuli (Fig. 2-25 e 2-26, non verificato dall'app, soglia rinviata alla 1.1); motivo specifico con σ′v0 = 0; blocchi (B, AB/BA, BG/GB) colorati per genesi come nella libreria; profili interrotti dove manca il valore; NOTICE aggiornato. Secondo audit (15/12/2026) recepito: avvisi numerici della sintesi raggruppati per tipo con conteggio e campo dei valori (totale invariato); tabella degli ingressi con «— (via coesivi)» negli strati coesivi e Q_C con due decimali; sintesi in stampa a larghezza piena con colonne fisse; profili dei parametri in righe di al massimo 4 pannelli con la colonna stratigrafica ripetuta, nella stessa pagina; Liao & Whitman (1986) in NOTICE; avviso della Fig. B-5 con gli autori. Nessun valore numerico cambiato.
- **Catalogo 1.0**: moduli (M DP), Dr_cpt, phi_cpt, M_cpt in bozza; E_cpt disabilitato; le voci in bozza dichiarano l'inclusione facoltativa nel rapporto.

## App 0.5.2 — 2026-12-14

Prima correlazione della CPT a punta meccanica: c_u in stato bozza; tensioni verticali anche per la CPTM. Specifica `soilsite-v052-cu-cptm-specifica.md`. Catalogo dei metodi 0.5. Nessun valore caratteristico né di progetto (NTC 2018 §6.2.2).

- **Tensioni (CPTM)**: σv0, u0, σ′v0 per lettura con le formule e i controlli della DP (AGI 1977, pp. 93 e 95); colonne σv0 e σ′v0 nella tabella delle letture, tutte e tre nella stampa con la dichiarazione della convenzione.
- **c_u (bozza)** = (q_c − σv0)/N_k (Kulhawy & Mayne 1990, EPRI EL-6800, eq. 4-61, p. 4-55). Relazione prescritta dalla fonte per la CPT senza distinzione di cono, applicata alla punta meccanica con N_k dichiarato. Non usa f_s. Colonne «c_u (kPa, bozza)» e «Avviso c_u»; «—» con il motivo (N_k mancante, origine o motivazione mancanti, q_c ≤ σv0, lettura non assegnata). Mai salvata, mai stampata.
- **N_k per strato** (tabella degli strati, solo CPTM): N_k, N_k,max facoltativo (≥ N_k, mostra c_u come intervallo), origine («tarato in sito» o «da letteratura») e motivazione, obbligatorie perché c_u sia calcolata; nessun default. Avviso non bloccante fuori da 7–18 (campi teorici riportati alle pp. 4-55 e 4-56) e per strati senza limo, argilla o torba. Pulsante «Copia N_k» sugli strati con lo stesso retino CARG.
- **Dichiarazione** sotto la tabella: N_k scelto dall'utente; valori empirici di N_k da coni elettrici e meccanici mescolati (p. 4-56); q_c meccanica nelle argille tendenzialmente maggiore di quella elettrica (App. B, p. B-4), quindi possibile sovrastima con N_k tarato su cono elettrico; nessuna correzione per le pressioni interstiziali.
- **Statistiche di c_u per strato** (n, media, mediana, s, min, max), c_u dalle mediane di q_c e σv0, media con N_k,max e riepilogo in una riga; nota: per la media i percorsi «correla → aggrega» e «aggrega → correla» coincidono (relazione lineare).
- **Profilo**: quarto pannello «c_u (kPa, bozza)», con la serie tratteggiata per N_k,max. Gli strati coesivi senza N_k sono segnalati in testa alla tabella delle letture, con il collegamento al campo.
- **File**: campi facoltativi dello strato CPTM `N_k`, `N_k_max`, `N_k_origine`, `N_k_motivazione`, scritti solo se inseriti; i file della 0.5.1 restano validi e invariati.
- **Catalogo**: voce Su_cpt in bozza; Dr, φ′, E′ e M da CPT restano disabilitati.

## App 0.5.1 — 2026-12-13

Scelta esplicita del retino CARG per ogni strato, accanto alla natura del terreno (DP e CPTM); valori nominali delle classi DP applicabili con un pulsante. Nessuna formula cambia.

- **Menu «Retino CARG (colonna)»** nella tabella degli strati: «Automatico (dalla natura)» (predefinito), i 16 retini dello Strato 18 della Libreria dei simboli CARG (sigla e nome, es. «LA/AL – limo e argilla»), «Nessuno (fascia bianca)». Motivo: la natura è una descrizione libera (es. «Coltre eluvio-colluviale») e spesso non contiene le parole della tessitura; il riconoscimento automatico resta, ma il retino si può ora scegliere.
- **Precedenza**: il retino scelto prevale sulla natura; con «Automatico» sotto il menu compare il retino riconosciuto o «non riconosciuto». L'avviso «natura non associata a un retino CARG» compare solo in automatico e ora indica che il retino si può scegliere; «Nessuno» lascia la fascia bianca senza avviso e in legenda compare «nessun retino (scelta)».
- **File**: nuovo campo facoltativo dello strato `retino_carg` (sigla del retino o `nessuno`), scritto solo se scelto; in automatico il campo è assente, quindi i file della 0.5.0 restano validi e invariati. Valori non previsti sono errori di validazione (DP e CPTM).
- **Dichiarazione dei retini** (schermo e stampa): «Retino scelto per lo strato o riconosciuto in automatico dalla natura: convenzione di visualizzazione, non classificazione geologica».
- **Invariato**: gli avvisi di φ′, c_u, E′ e Dr sugli strati coesivi o senza sabbia continuano a leggere la sola natura; la scelta del retino è solo grafica.
- **Valori nominali di classe** (DP; supera la decisione del 30/11 «classe = etichetta»): pulsante «Applica valori nominali della classe» che compila solo massa del maglio, altezza di caduta e area della punta da EN ISO 22476-2:2005+A1:2011, Tab. 1 (DPL 10 kg, 0,50 m, 0,0010 m²; DPM 30 kg, 0,50 m, 0,0015 m²; DPH 50 kg, 0,50 m, 0,0015 m²; DPSH-A 63,5 kg, 0,50 m, 0,0016 m²; DPSH-B 63,5 kg, 0,75 m, 0,0020 m²). Il cambio di classe da solo non modifica i campi; il preset AGI 1977 resta distinto e la sua etichetta si azzera applicando la classe. Incudine e guida, aste per metro: mai compilati, con il massimo di classe accanto al campo. Angolo della punta, lunghezza delle aste e passo esclusi.
- **Avviso di tolleranza** (non bloccante, interfaccia e sezione 7 della stampa): massa del maglio o altezza di caduta fuori dalla tolleranza della classe (limiti compresi); nessun avviso con il preset AGI 1977.
- **CPTM**: l'avviso su q_c non corretta per il peso delle aste interne cita ASTM D3441, §5.11.
- **README** riscritto come presentazione breve (a cosa serve, come si usa, da sapere, collegamento all'app); il dettaglio tecnico di formule, fonti e stati è in **METODI.md**, con le correzioni «Prova DP» (classi) e CPTM (prima indicata come «non trattata»).

## App 0.5.0 — 2026-12-12

Archivio della CPT a punta meccanica (CPTM), senza correlazioni; specifica `soilsite-v050-cpt-specifica.md` (decisioni D1–D3). Catalogo dei metodi 0.5. Nessun valore caratteristico né di progetto (NTC 2018 §6.2.2).

- **CPTM**: nuovo tipo di prova, scelto nella sezione «Prova». Letture z, q_c, f_s (unità kPa, MPa o kg/cm² dichiarata; 1 kg/cm² = 98,0665 kPa; calcolo in kPa), stato (valida, preforo, rifiuto, mancante), importazione da Excel/CSV, strati e falda come nella DP, assegnazione per quota (limite comune = a cavallo, con scelta), statistiche per strato su q_c, f_s e R_f, profilo con la colonna stratigrafica, stampa A4.
- **R_f** = f_s / q_c × 100 (ASTM D3441, §3.1.7, ed. 2005), «rapporto di attrito meccanico»; solo con q_c > 0 e f_s presente, altrimenti «—» con il motivo. Mai salvato. La media di R_f per strato è la media dei valori di riga.
- **Dichiarazione obbligatoria** a schermo e in stampa: f_s meccanica non confrontabile con quella elettrica (ASTM D3441), separazione punta/attrito non completa, nessuna correlazione useranno f_s senza conversione dichiarata; la coincidenza di quota tra q_c e f_s è una convenzione di modello (f_s è misurata dietro la punta).
- **D1**: campo informativo «q_c già corretta per il peso delle aste interne» (sì, no, non noto; predefinito non noto); con «no» avviso non bloccante, nessuna correzione automatica. Riferimento della norma ricevuto dall'autore, da verificare sul testo prima del rilascio.
- **D2**: C_t dichiarabile ma non usato; q_c e f_s sono quelle già ridotte dall'operatore. **D3**: la stessa riga ha la stessa quota, nessuno spostamento di f_s.
- **File**: le prove CPTM hanno `tipo_prova: "CPTM"` e `versione_schema` 2; i file DP restano alla versione di schema 1 e invariati.
- **Catalogo 0.5**: voci q_c, f_s e R_f calcolabili; Dr, φ′, S_u, E′ e M da CPT disabilitati.
- **Rinviato**: modulo edometrico M alla v0.4.3 o successiva (DP: Kulhawy & Mayne 1990, eq. 6-13, con PI facoltativo per strato). Per la CPT meccanica la via sarà Kulhawy & Mayne eq. 6-14 ed eq. 5-29 con α dichiarato.

## App 0.4.2 — 2026-12-10

Tre correlazioni della prova DP da Kulhawy & Mayne (1990), EPRI EL-6800, in stato bozza, con pa = 101,3 kPa (p. 1-7). Catalogo dei metodi 0.4. Nessun valore caratteristico né di progetto (NTC 2018 §6.2.2; Circolare 7/2019, C6.2.2.3–C6.2.2.4). Correlazioni SPT estese alla DP per analogia; avvisi non bloccanti, valore sempre calcolato; solo interfaccia, mai salvate né stampate.

- **φ′** (stato bozza): φ′ = tan⁻¹[N60,E / (12,2 + 20,3·σ′v0/pa)]^0,34 (eq. 4-11, p. 4-14). N60,E come ingresso è una convenzione di modello (la fonte usa N). Avviso non bloccante per z < 2 m e per strati con limo, argilla o torba. Colonna «φ′ (°, bozza)», un decimale.
- **c_u** (stato bozza): c_u = 0,06·pa·N60,E (eq. 4-59, p. 4-53). N60,E come ingresso è una convenzione di modello (la fonte usa N). Avviso non bloccante per strati senza limo, argilla o torba. Colonna «c_u (kPa, bozza)», un decimale.
- **E′** (stato bozza): E′ = k·pa·N60,E con k = 5 per sabbie con fini, 10 per sabbie pulite NC, 15 per sabbie pulite OC (eq. 5-26a–c, pp. 5-17 e 5-18), ingresso N60,E come prescritto dalla fonte (N60). Il caso si sceglie per ogni strato nella tabella degli strati, senza default; senza scelta la cella mostra «—» con il motivo. Avviso non bloccante per strati senza sabbia. Colonna «E′ (MPa, bozza)», un decimale.
- **File**: nuovo campo facoltativo dello strato `caso_E` (vuoto, `con_fini`, `pulite_NC`, `pulite_OC`); i file della 0.4.1 restano validi.
- **Dichiarazione unica** sotto la tabella: nomina φ′, c_u ed E′, con formule, pagine e limiti.
- **Rinviato**: modulo edometrico M (eq. 6-13, p. 6-8): il coefficiente f dipende dall'indice di plasticità (Fig. 6-9), non presente nei dati della prova.
- **Tabella delle letture**: colonna Avviso compatta, con il numero di avvisi ed etichette brevi; il testo completo compare nel suggerimento e in un elenco che si apre cliccando o con la tastiera. Intestazioni numeriche su due righe (nome; unità e «bozza») e scorrimento orizzontale della tabella; il motivo di R_pd non calcolata resta nella cella su una riga, intero nel suggerimento.
- **Verifiche**: 27 test in Node.js, 10 controlli indipendenti in Python, 17 controlli nel browser.

## App 0.4.1 — 2026-12-10

Correzioni della 0.4.0. Nessuna formula cambia, nessun valore calcolato cambia. Catalogo dei metodi 0.4. Nessun formato di file cambia: i file della 0.4.0 restano validi.

- **Avvisi di Dr** (non bloccanti, valore sempre calcolato): Dr > 100 % segnalato come «oltre il limite fisico» al posto dell'avviso generico 0,35–0,85; N = 0 segnalato come «avanzamento senza colpi» (stesso testo di R_pd); strato con limo, argilla o torba (natura riconosciuta come per i retini, strato assegnato o scelto) segnalato perché C_N, (N1)60,E e Dr valgono solo per sabbie.
- **Testi**: la sezione Controlli descrive ciò che la versione calcola (passo dichiarato in β e controllo del tratto entro 1 mm; falda e pesi di volume per σv0, u0, σ′v0, quindi C_N, (N1)60,E e Dr); la dichiarazione delle bozze nomina Dr nella prima frase.
- **Apertura dei file**: un file JSON con tipi errati (per esempio letture non in elenco) dà un errore leggibile invece di un'eccezione.
- **Interfaccia e stampa**: gli avvisi di un'azione (eliminazione di uno strato) si azzerano all'azione successiva; in stampa la colonna Nr è allineata a destra con il rivestimento; il grafico del profilo e quello della stampa non condividono più lo stato.
- **Rinviati alla v0.4.2**: angolo di attrito, resistenza non drenata e moduli.
- **Verifiche**: 25 test in Node.js, 9 controlli indipendenti in Python, 16 controlli nel browser.

## App 0.4.0 — 2026-12-10

Prima correlazione della prova DP, in stato bozza. Catalogo dei metodi 0.4. Nessun valore caratteristico né di progetto (NTC 2018 §6.2.2; Circolare 7/2019, C6.2.2.3–C6.2.2.4). Nessun formato di file cambia: i file della 0.3 restano validi.

- **Dr** (stato bozza): Dr = √[(N1)60,E / 60] (Skempton 1986, p. 444 e p. 446: (N1)60/Dr² ≈ 60, correlazione media per sabbie naturali normalmente consolidate). Correlazione SPT estesa alla DP per analogia; (N1)60,E come ingresso è una convenzione di modello. A = 60 fisso. Avviso non bloccante fuori da 0,35–0,85 di Dr e da 49–245 kPa di σ′v0: il valore resta calcolato. Colonna «Dr (%, bozza)», un decimale; solo interfaccia, mai salvato né stampato.
- **Vista delle bozze**: tabella principale con σ′v0, (N1)60,E, Dr e Avviso; C_N, N_SPT,eq e N60,E nel dettaglio della cella di (N1)60,E; una sola dichiarazione sotto la tabella al posto di quelle separate.
- **Rinviati alla v0.4.1**: angolo di attrito, resistenza non drenata e moduli. Le correzioni della Tab. 7 di Skempton (1986), N60 completo e (N1)60 si valuteranno solo in presenza di dati SPT reali.
- **R_pd** (EN ISO 22476-2, Allegato E): invariata, resta in stato bozza; solo interfaccia, esclusa dalla stampa. **β**, **N_SPT,eq**, **C_N**, **N60,E** e **(N1)60,E**: invariati, in bozza.
- **Verifiche**: 25 test in Node.js, 9 controlli indipendenti in Python, 16 controlli nel browser.

## App 0.3.0 — 2026-12-09

Normalizzazioni del numero di colpi della prova DP, in stato bozza. Catalogo dei metodi 0.3. Nessun valore caratteristico né di progetto (NTC 2018 §6.2.2; Circolare 7/2019, C6.2.2.3–C6.2.2.4). I file della 0.2 restano validi: l'unico dato nuovo, E_R, è facoltativo nel file.

- **C_N** (stato bozza): C_N = min((100/σ′v0)^0,5; 1,7) (Youd & Idriss 2001, p. 300, eq. 9, da Liao & Whitman 1986a); avviso per 200 < σ′v0 ≤ 300 kPa, nessun valore oltre 300 kPa; σ′v0 con la falda al momento della prova. Applicato solo a N60,E per (N1)60,E. Colonna «C_N (bozza)», tre decimali; solo interfaccia, mai salvato né stampato.
- **N60,E** (stato bozza): N60,E = N_SPT,eq · E_R / 60 (Skempton 1986, p. 430, eq. 8), sola correzione energetica; le correzioni per lunghezza delle aste, campionatore e foro (Skempton 1986, Tab. 7) non sono applicate. E_R del penetrometro DP: dato della prova obbligatorio, senza valore predefinito, 0 < E_R ≤ 100 %, con origine («misurato» o «dichiarato») e motivazione; salvato nel file. Applicarlo a N_SPT,eq è un'ipotesi di progetto dichiarata. Colonna «N60,E (bozza)», un decimale; solo interfaccia, mai salvato né stampato.
- **(N1)60,E** (stato bozza): (N1)60,E = C_N · N60,E (Skempton 1986, p. 443, eq. 18). Non è (N1)60: contiene solo la correzione energetica e la normalizzazione a 100 kPa, senza C_B, C_S, C_R. Colonna «(N1)60,E (bozza)», un decimale, con l'avviso di C_N; solo interfaccia, mai salvato né stampato; non alimenta correlazioni.
- **Senza valore**: «—» con il motivo, mai 0 (anche il motivo ereditato dalla grandezza da cui deriva).
- **R_pd** (EN ISO 22476-2, Allegato E): invariata, resta in stato bozza; solo interfaccia, esclusa dalla stampa. **β** (convenzione C1) e **N_SPT,eq** (energia teorica): invariati, in bozza.
- **Rinviati alla v0.4**: densità relativa, angolo di attrito, resistenza non drenata e moduli. Le correzioni della Tab. 7 di Skempton (1986), N60 completo e (N1)60 si valuteranno solo in presenza di dati SPT reali.
- **Verifiche**: 23 test in Node.js, 8 controlli indipendenti in Python, 15 controlli nel browser; controllo unico delle intestazioni N60/(N1)60 nei test del browser.

## App 0.2.0 — 2026-12-09

Base geotecnica della prova DP. Catalogo dei metodi 0.2. Nessun valore caratteristico né di progetto (NTC 2018 §6.2.2; Circolare 7/2019, C6.2.2.3–C6.2.2.4). Nessun formato di file cambia: i file della 0.1 restano validi.

- **Tensioni verticali per lettura**: σv0, u0 e σ′v0 (kPa) alla profondità z registrata, per tutte le righe; σv0 = Σ γ·Δz con γ sopra la falda e γsat sotto, u0 idrostatica con γw = 9,81 kN/m³, σ′v0 = σv0 − u0 (AGI 1977, Simboli e definizioni, pp. 93 e 95). Nella tabella delle letture e in stampa, con la convenzione dichiarata; mai salvate nel file.
- **Falda non rilevata**: nuova spunta facoltativa (u0 = 0 su tutta la verticale); i file della 0.1 restano validi. Con la falda non dichiarata si calcola solo σv0.
- **Coefficiente β di normalizzazione energetica DP/SPT** (stato bozza): β = [m·g·h/(A·δ)]_DP / [m·g·h/(A·δ)]_SPT (EN ISO 22476-2, Allegato E, eq. E.3, con m′ = 0 nella DP e nella SPT; SPT di riferimento AGI 1977, §8.1). Un valore per prova nella sezione Strumento, con dicitura; solo interfaccia, mai salvato né stampato.
- **N_SPT,eq dichiarato da β** (stato bozza): N_SPT,eq = β · N per le letture valide con N inserito (EN ISO 22476-2, Allegato E, eq. E.3, con m′ = 0 nella DP e nella SPT; SPT di riferimento AGI 1977, §8.1). Riferito all'energia teorica di caduta libera: non è N60, nessun rapporto E_R applicato. Valore solo se il tratto Δ della lettura coincide con il passo dichiarato entro 1 mm, come per R_pd; nessun riscalamento di N. Colonna «N_SPT,eq (energia teorica, bozza)» nella tabella delle letture, un decimale, con dicitura e limite d'uso (AGI 1977, §8.2.1); solo interfaccia, mai salvato né stampato. N60, (N1)60 e correlazioni restano disabilitate.
- **Controlli**: γsat ≤ γw o γsat < γ bloccano il calcolo delle tensioni; lacune negli strati, pesi di volume mancanti e profondità oltre l'ultimo strato lasciano vuote le righe interessate, con avviso; avviso di unità per γ fuori da 11–27 kN/m³ (soglia operativa, non normativa).
- **R_pd** (EN ISO 22476-2, Allegato E): invariata, resta in stato bozza; solo interfaccia, esclusa dalla stampa.
- **Verifiche**: 19 test in Node.js, 5 controlli indipendenti in Python, 12 controlli nel browser.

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
