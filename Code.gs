/**
 * Studio SATURN - Backend Google Apps Script & Generatore Automatico Form/Sheet
 *
 * ISTRUZIONI RAPIDE:
 * 1. Apri https://script.google.com con l'account istituzionale (@unipi.it) -> Nuovo progetto.
 * 2. Incolla questo file in Code.gs e salva.
 * 3. Seleziona la funzione `setupSaturnBackend` in alto e clicca "Esegui".
 *    (Autorizza i permessi richiesti per Google Sheets e Google Forms).
 * 4. Apri "Log esecuzione" e copia:
 *      - FORM_PREFILL_BASE
 * 5. Clicca "Esegui il deployment -> Nuovo deployment -> App web":
 *      - Esegui come: Me
 *      - Chi ha accesso: Chiunque
 *    Copia l'URL della Web App (WEB_APP_URL) e incolla entrambi gli URL nelle
 *    Impostazioni della pagina demo SATURN (o in app.js).
 */

const CLINIC_HEADERS = [
  'Timestamp_UTC',
  'Study_ID',
  'Centro_Anonimo',
  'Eta',
  'Sesso',
  'Categoria_Neurologica',
  'Comorb_Ipertensione',
  'Comorb_Dislipidemia',
  'Comorb_Diabete',
  'Comorb_Obesita',
  'Classe_Farmaco',
  'Molecola',
  'Durata_Mesi',
  'Modalita_Inserimento'
];

/**
 * Crea automaticamente Google Sheet + Google Form (ISI, VAS, IDSIQ)
 * collegati tra loro e salva gli ID in ScriptProperties.
 */
function setupSaturnBackend() {
  const props = PropertiesService.getScriptProperties();

  // 1. Crea lo Spreadsheet di destinazione
  const ss = SpreadsheetApp.create('SATURN_Database_Demo');
  const sheet = ss.getSheets()[0];
  sheet.setName('Dati_Clinici');
  sheet.appendRow(CLINIC_HEADERS);
  sheet.setFrozenRows(1);
  sheet.getRange(1, 1, 1, CLINIC_HEADERS.length).setFontWeight('bold');

  // 2. Crea il Google Form Paziente e collegalo allo stesso Spreadsheet
  const form = FormApp.create('Studio SATURN – Questionari Paziente (Demo)');
  form.setTitle('Studio SATURN – Questionari Paziente');
  form.setDescription(
    'Studio osservazionale multicentrico sul trattamento dell’insonnia negli ambulatori di Neurologia (Commissione SINsonnia).\n\n' +
    'INFORMATIVA ANONIMA (Considerando 26 GDPR): i dati sono raccolti in forma interamente anonima mediante codice casuale monouso, senza nome, cognome, codice fiscale, data di nascita, numero di telefono o indirizzo email. I risultati saranno analizzati esclusivamente in forma aggregata.'
  );
  form.setCollectEmail(false);
  form.setAllowResponseEdits(false);
  form.setShowLinkToRespondAgain(false);
  form.setConfirmationMessage(
    'Grazie! Le sue risposte anonime sono state registrate correttamente per lo Studio SATURN.'
  );
  form.setDestination(FormApp.DestinationType.SPREADSHEET, ss.getId());

  // 3. Campo Codice Studio (precompilato via URL)
  const codeItem = form.addTextItem();
  codeItem
    .setTitle('Codice Studio (precompilato automaticamente – non modificare)')
    .setHelpText('Identificativo anonimo generato al termine della visita ambulatoriale.')
    .setRequired(true);

  // 4. Consenso anonimo alla partecipazione
  const consentItem = form.addMultipleChoiceItem();
  consentItem
    .setTitle('Consenso anonimo alla partecipazione')
    .setHelpText(
      'Dichiaro di aver ricevuto informazioni chiare sullo studio e acconsento a compilare i questionari in forma anonima.'
    )
    .setChoiceValues(['Sì, acconsento'])
    .setRequired(true);

  // 5. Sezione ISI (Insomnia Severity Index - Sinossi SATURN p. 6)
  form.addPageBreakItem()
    .setTitle('Insomnia Severity Index (ISI)')
    .setHelpText('Valuti la gravità attuale (nell’ultimo mese) dei suoi problemi d’insonnia.');

  const isiSeverityChoices = [
    '0 - Nessuna',
    '1 - Lieve',
    '2 - Media',
    '3 - Grave',
    '4 - Molto grave'
  ];

  [
    '1a. Difficoltà ad addormentarsi',
    '1b. Difficoltà a restare addormentato',
    '1c. Risveglio troppo precoce'
  ].forEach(function (label) {
    const item = form.addMultipleChoiceItem();
    item.setTitle(label).setChoiceValues(isiSeverityChoices).setRequired(true);
  });

  const isi2 = form.addMultipleChoiceItem();
  isi2
    .setTitle('2. Quanto si sente soddisfatto/insoddisfatto del suo sonno attuale?')
    .setChoiceValues([
      '0 - Molto soddisfatto',
      '1 - Soddisfatto',
      '2 - Neutro',
      '3 - Non molto soddisfatto',
      '4 - Molto insoddisfatto'
    ])
    .setRequired(true);

  const isiImpactChoices = [
    '0 - Per nulla',
    '1 - Un po’',
    '2 - Abbastanza',
    '3 - Molto',
    '4 - Moltissimo'
  ];

  [
    '3. In quale misura ritiene che il problema di insonnia interferisca con la sua efficienza diurna (per es., affaticamento diurno, capacità di svolgere lavori/faccende di casa, concentrazione, memoria, umore, ecc.)?',
    '4. Quanto pensa che il suo problema di insonnia sia evidente agli altri, in termini di peggioramento della qualità della sua vita?',
    '5. Quanto si sente preoccupato/stressato a causa del suo attuale problema di insonnia?'
  ].forEach(function (label) {
    const item = form.addMultipleChoiceItem();
    item.setTitle(label).setChoiceValues(isiImpactChoices).setRequired(true);
  });

  // 6. Sezione VAS Qualità della Vita (0-100)
  form.addPageBreakItem()
    .setTitle('Scala Visuo-Analogica (VAS) per la Qualità della Vita')
    .setHelpText('Indichi un numero intero da 0 a 100 relativo alla qualità di vita percepita al momento della valutazione.');

  const vasValidation = FormApp.createTextValidation()
    .requireNumberBetween(0, 100)
    .setHelpText('Inserisca un valore numerico compreso tra 0 e 100.')
    .build();

  const vasItem = form.addTextItem();
  vasItem
    .setTitle('Qualità della vita attuale (0 = peggiore qualità di vita immaginabile; 100 = migliore qualità di vita immaginabile)')
    .setValidation(vasValidation)
    .setRequired(true);

  // 7. Sezione IDSIQ - Versione Italiana (14 item, scala 0-10)
  form.addPageBreakItem()
    .setTitle('Insomnia Daytime Symptoms and Impacts Questionnaire (IDSIQ – Versione Italiana)')
    .setHelpText(
      'Per favore selezioni il numero che meglio descrive come si è sentito/a in media durante la giornata di oggi. I numeri variano da 0 a 10 per ogni domanda, dove 0 indica “Per niente” e 10 “Molto”.'
    );

  const idsiqItems = [
    'Item 1. Quanto si è sentito/a lucido/a oggi?',
    'Item 2. Quanto è riuscito/a a concentrarsi oggi?',
    'Item 3. Quanto si è sentito/a smemorato/a oggi?',
    'Item 4. Quanto si è sentito/a preoccupato/a oggi?',
    'Item 5. Quanto si è sentito/a frustrato/a oggi dalla mancanza di sonno?',
    'Item 6. Quanto si è sentito/a irritabile oggi?',
    'Item 7. Quanto si è sentito/a stressato/a oggi?',
    'Item 8. Quanto si è sentito/a energico/a oggi?',
    'Item 9. Quanto sforzo Le ha richiesto eseguire le attività quotidiane oggi (ad esempio leggere, fare le pulizie, lavorare, seguire le lezioni scolastiche)?',
    'Item 10. Quanto si è sentito/a riposato/a oggi?',
    'Item 11. Quanto si è sentito/a stanco/a mentalmente oggi?',
    'Item 12. Quanto si è sentito/a stanco/a fisicamente oggi?',
    'Item 13. Quanto si è sentito/a assonnato/a oggi?',
    'Item 14. Quanto si è sentito/a sveglio/a oggi?'
  ];

  idsiqItems.forEach(function (qText) {
    const scaleItem = form.addScaleItem();
    scaleItem
      .setTitle(qText)
      .setBounds(0, 10)
      .setLabels('Per niente', 'Molto')
      .setRequired(true);
  });

  // 8. Ricava programmaticamente l'URL base di pre-compilazione (?usp=pp_url&entry.XXXX=)
  const sampleResp = form
    .createResponse()
    .withItemResponse(codeItem.createResponse('SAT_TOKEN'));
  const prefilledUrl = sampleResp.toPrefilledUrl();
  const formPrefillBase = prefilledUrl.replace(/SAT_TOKEN$/, '');

  // 9. Salva configurazione in ScriptProperties
  props.setProperties({
    SHEET_ID: ss.getId(),
    FORM_ID: form.getId(),
    FORM_PREFILL_BASE: formPrefillBase
  });

  Logger.log('=== SETUP SATURN COMPLETATO ===');
  Logger.log('Google Sheet URL: ' + ss.getUrl());
  Logger.log('Google Form Edit URL: ' + form.getEditUrl());
  Logger.log('Google Form Published URL: ' + form.getPublishedUrl());
  Logger.log('FORM_PREFILL_BASE (copia questo nella Demo): ' + formPrefillBase);
}

/**
 * Endpoint GET di verifica stato configurazione (test in incognito).
 */
function doGet() {
  const props = PropertiesService.getScriptProperties();
  const sheetId = props.getProperty('SHEET_ID');
  const prefillBase = props.getProperty('FORM_PREFILL_BASE');
  return ContentService.createTextOutput(
    JSON.stringify({
      ok: true,
      service: 'SATURN Clinical Collector',
      configured: Boolean(sheetId),
      has_prefill_base: Boolean(prefillBase)
    })
  ).setMimeType(ContentService.MimeType.JSON);
}

/**
 * Endpoint POST per ricevere i dati clinici anonimizzati dal client (Content-Type: text/plain).
 * Evita preflight CORS ed esegue append su `Dati_Clinici`.
 */
function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);

    const rawBody = e && e.postData && e.postData.contents ? e.postData.contents : '';
    if (!rawBody) {
      return _jsonOut({ ok: false, error: 'Empty request body' });
    }

    const payload = JSON.parse(rawBody);
    const studyId = String(payload.study_id || '').trim();
    if (!/^SAT-[A-Z0-9]{4,10}$/.test(studyId)) {
      return _jsonOut({ ok: false, error: 'Invalid or missing study_id' });
    }

    const props = PropertiesService.getScriptProperties();
    const sheetId = props.getProperty('SHEET_ID');
    if (!sheetId) {
      return _jsonOut({
        ok: false,
        error: 'Backend not initialized. Run setupSaturnBackend() first.'
      });
    }

    const ss = SpreadsheetApp.openById(sheetId);
    const sheet = ss.getSheetByName('Dati_Clinici') || ss.getSheets()[0];

    const row = [
      new Date().toISOString(),
      studyId,
      String(payload.centro_anonimo || '').slice(0, 40),
      payload.eta !== undefined && payload.eta !== null && payload.eta !== '' ? Number(payload.eta) : '',
      String(payload.sesso || ''),
      String(payload.categoria_neurologica || ''),
      Boolean(payload.comorb_ipertensione) ? 'Sì' : 'No',
      Boolean(payload.comorb_dislipidemia) ? 'Sì' : 'No',
      Boolean(payload.comorb_diabete) ? 'Sì' : 'No',
      Boolean(payload.comorb_obesita) ? 'Sì' : 'No',
      String(payload.classe_farmaco || ''),
      String(payload.molecola || '').slice(0, 80),
      payload.durata_mesi !== undefined && payload.durata_mesi !== null && payload.durata_mesi !== ''
        ? Number(payload.durata_mesi)
        : '',
      String(payload.modalita_inserimento || 'NLP_Locale')
    ];

    sheet.appendRow(row);

    return _jsonOut({
      ok: true,
      study_id: studyId,
      form_prefill_base: props.getProperty('FORM_PREFILL_BASE') || ''
    });
  } catch (err) {
    return _jsonOut({
      ok: false,
      error: err && err.message ? err.message : String(err)
    });
  } finally {
    try {
      lock.releaseLock();
    } catch (_) {}
  }
}

function _jsonOut(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON
  );
}
