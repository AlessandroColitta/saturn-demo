# Studio SATURN (v2.1) — Applicazione Clinica Anonima

Applicazione web statica per la raccolta trasversale e anonima dei dati clinici e dei questionari paziente (**ISI, VAS, IDSIQ**) nello studio multicentrico **SATURN** (*Commissione SINsonnia*), progettata secondo il principio di anonimato effettivo (**Considerando 26 GDPR**).

## Architettura (3 Viste)

1. **Vista 0 — Selezione Centro**: elenco dei centri registrati sul backend Google Sheets (`Centri`) con possibilità di aggiungere un nuovo centro; la scelta viene memorizzata localmente nel browser (`Cambia centro` sempre disponibile nell'header).
2. **Vista 1 — Dashboard Codici del Centro (Multi-Device)**:
   - Generazione rapida di codici casuali `SAT-XXXXX` (`crypto.getRandomValues`) con **progressivo giornaliero automatico (`#1`, `#2`, `#3`…)** condiviso fra tutti i dispositivi del centro, salvati su `Registro_Codici` e in cache locale anti-perdita dati.
   - **Sincronizzazione automatica multi-device** ogni 15 secondi (solo a scheda visibile e senza interrompere la digitazione delle note) + aggiornamento immediato al ritorno sulla finestra, con esposizione ristretta ai soli metadati (`study_id`, `created_at`, `has_clinical`, `has_questionnaire`).
   - Campo **Note locali** (solo `localStorage`, mai trasmesso): protetto da filtro PII client-side, rimosso automaticamente al completamento di entrambi (scheda clinica + questionario) e azzerabile con il pulsante manuale **Svuota note**.
   - Azioni rapide **`Link questionario`** (QR-code precompilato offline in SVG) e **`Scheda clinica`** utilizzabili in qualsiasi ordine o da operatori diversi in parallelo.
3. **Vista 2 — Scheda Clinica & NLP Locale**:
   - Elaborazione 100% locale nella RAM del browser (`nlp-engine.js`): de-identificazione italiana, dizionario AIFA/ATC + fuzzy matching Levenshtein, NegEx-IT e anamnesi familiare.
   - **12 comorbidità strutturate** in 2 gruppi (*Fattori cardio-metabolici* [4] e *Patologie cardio-cerebrovascolari* [8] + campo breve *Altra* de-identificato localmente).
   - Banner dedicato di **revisione clinica obbligatoria** ogniqualvolta una o più comorbidità vengono precompilate tramite proxy farmacologico (inclusi DOAC/AVK per Aritmie).

## Aggiornamento Backend Apps Script (da v1 a v2 senza cambiare `WEB_APP_URL`)

1. Aprire il progetto Apps Script esistente su [script.google.com](https://script.google.com) con l'account istituzionale `@unipi.it`.
2. Sostituire il contenuto di `Code.gs` con quello presente in questo repository e salvare (`Ctrl+S`).
3. Selezionare la funzione **`migrateSaturnBackend`** nel menu in alto e cliccare **Esegui**:
   - aggiunge in coda le 9 nuove colonne comorbidità a `Dati_Clinici` senza toccare le righe esistenti;
   - crea i fogli `Centri` (pre-popolato con `AOU Pisana – Neurologia`) e `Registro_Codici` importando eventuali codici preesistenti;
   - installa il trigger `onSaturnFormSubmit` e compila retroattivamente la colonna `Centro_Raccolta` sul foglio risposte del Google Form tramite lookup su `Study_ID`;
   - applica `setRequireLogin(false)` e `setLimitOneResponsePerUser(false)` sul Google Form esistente senza ricrearlo.
4. Cliccare **Esegui il deployment → Gestisci deployment → Modifica (icona matita)**:
   - impostare **Versione: Nuova versione**;
   - cliccare **Esegui il deployment** (mantiene invariato `WEB_APP_URL`).

## Esportazione Automatica per Centro (`exportDataByCenter()`)

Al termine della raccolta (o per report intermedi), selezionare **`exportDataByCenter`** in Apps Script e cliccare **Esegui**: lo script genera su Google Drive la cartella `SATURN_Export_Per_Centro_YYYY-MM-DD` con uno Spreadsheet separato per ciascun centro partecipante, strutturato in 3 fogli (`Dati_Clinici`, `Questionari_Paziente`, `Dataset_Unito` 1:1 su `Study_ID`) con date troncate a `YYYY-MM` per minimizzazione GDPR.

## Struttura del Repository

- `index.html`, `styles.css`, `app.js`: interfaccia clinica minimalista a 3 viste (zero dipendenze esterne, zero build).
- `nlp-engine.js`: motore NLP deterministico client-side e controllo PII per note locali.
- `qrcode.js`: libreria `qrcode-generator` (MIT) per generazione QR SVG 100% offline.
- `Code.gs`: backend Google Apps Script con `setupSaturnBackend()` e `migrateSaturnBackend()`.
