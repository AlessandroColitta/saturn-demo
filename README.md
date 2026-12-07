# Studio SATURN – Demo Raccolta Clinica Locale &amp; QR Paziente

Prototipo funzionante (*Soluzione 1*) per la raccolta **100% anonima e trasversale** dello studio **SATURN** (*Studio sul trATtamento dell’insonnia negli ambUlatoRi di Neurologia*, Commissione SINsonnia), con integrazione della versione italiana dell’**IDSIQ**.

## Architettura
1. **Frontend statico (`index.html`, `app.js`, `nlp-engine.js`, `qrcode.js`, `styles.css`):** ospitabile su **GitHub Pages** (o eseguibile localmente). Il testo del referto resta esclusivamente nella RAM del browser: viene de-identificato localmente (rimozione di CF, date di nascita, email, telefoni e intestazioni nominali) ed estratto in `< 50 ms` tramite dizionario farmacologico **AIFA/ATC**, **NegEx-IT** e parser temporale.
2. **Backend Google Workspace UniPi (`Code.gs`):**
   - `setupSaturnBackend()` crea automaticamente in 1 clic lo Spreadsheet `SATURN_Database_Demo` (`Dati_Clinici`) e il Google Form Paziente completo (consenso anonimo, Codice Studio precompilato, **ISI** 7 item, **VAS 0–100**, **IDSIQ** 14 item), ricavando l’URL base di pre-compilazione `FORM_PREFILL_BASE`.
   - `doPost(e)` riceve la sola riga clinica anonima (associata al token casuale `SAT-XXXXX`) e la salva su `Dati_Clinici`.
3. **Matching deterministico senza email né codici da digitare:** al salvataggio viene mostrato un QR-code dinamico che apre il Google Form Paziente con `SAT-XXXXX` già precompilato.

## Setup rapido su Google Apps Script (Account `@unipi.it`)
1. Apri [https://script.google.com](https://script.google.com) con il tuo account `@unipi.it` → **Nuovo progetto**.
2. Incolla il contenuto di [`Code.gs`](./Code.gs) e salva.
3. Esegui la funzione `setupSaturnBackend` e autorizza i permessi richiesti.
4. Copia `FORM_PREFILL_BASE` dal **Log esecuzione**.
5. Clicca **Esegui il deployment → Nuovo deployment → App web** (`Esegui come: Me`, `Chi ha accesso: Chiunque`) e copia `WEB_APP_URL`.
6. Apri la demo, clicca **Configura URL UniPi** e incolla `WEB_APP_URL` e `FORM_PREFILL_BASE` (oppure inseriscili in `DEFAULT_CONFIG` in `app.js` prima di pubblicare su GitHub Pages).

## Licenze
- `qrcode.js`: `qrcode-generator` (MIT License, Copyright © 2009 Kazuhiko Arase).
