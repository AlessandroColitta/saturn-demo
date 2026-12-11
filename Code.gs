/**
 * Studio SATURN (v2.1) - Backend Google Apps Script, Multi-Device & Export per Centro
 *
 * AGGIORNAMENTO SENZA CAMBIARE WEB_APP_URL:
 * 1. Apri il progetto Apps Script esistente su https://script.google.com (@unipi.it).
 * 2. Sostituisci il contenuto di Code.gs con questo file e salva (Ctrl+S).
 * 3. Seleziona `migrateSaturnBackend` in alto e clicca "Esegui" (non distrugge dati ne' Form;
 *    installa il trigger onFormSubmit per la colonna Centro_Raccolta e aggiorna le risposte).
 * 4. Clicca "Esegui il deployment -> Gestisci deployment -> icona matita (Modifica)":
 *      - Versione: Nuova versione
 *      - Clicca "Esegui il deployment" (mantiene lo stesso identico WEB_APP_URL).
 *
 * ESPORTAZIONE SEPARATA PER CENTRO:
 * - Seleziona `exportDataByCenter` e clicca "Esegui": crea su Google Drive la cartella
 *   `SATURN_Export_Per_Centro_YYYY-MM-DD` con un file per ciascun centro (Dati_Clinici,
 *   Questionari_Paziente, Dataset_Unito con date troncate a YYYY-MM).
 */

const SHEET_CLINICAL = 'Dati_Clinici';
const SHEET_CENTERS = 'Centri';
const SHEET_REGISTRY = 'Registro_Codici';
const DEFAULT_CENTER = 'AOU Pisana – Neurologia';

const CLINIC_HEADERS = [
  // Colonne 1-14 (v1, ordine invariato per piena retrocompatibilita')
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
  'Modalita_Inserimento',
  // Colonne 15-23 (v2, aggiunte in coda)
  'Comorb_Ictus_Ischemico',
  'Comorb_Ictus_Emorragico',
  'Comorb_TIA',
  'Comorb_Cardiopatia_Ischemica',
  'Comorb_Insufficienza_Cardiaca',
  'Comorb_Valvulopatia',
  'Comorb_Aritmie',
  'Comorb_Vasculopatia_Periferica',
  'Comorb_Altra',
  // Colonne 24-25 (v2.4, aggiunte in coda per retrocompatibilita')
  'Comorb_Insufficienza_Renale',
  'Comorb_Patologia_Tiroidea',
  // Colonne 26-28 (v2.5, trattamenti precedenti per l'insonnia)
  'Trattamenti_Precedenti_N',
  'Trattamenti_Precedenti_Classi',
  'Trattamenti_Precedenti_Molecole',
  // Colonne 29-36 (v2.7, macro-categoria neurologica e disturbi del sonno comorbidi)
  'Macro_Categoria_Neurologica',
  'Sonno_RLS',
  'Sonno_Altro_Movimento',
  'Sonno_Ritmo_Circadiano',
  'Sonno_Respiratorio',
  'Sonno_Ipersonnia_Centrale',
  'Sonno_Parasonnia_REM',
  'Sonno_Parasonnia_NREM',
  // Colonne 37-40 (v2.8, politerapia attuale per insonnia: Farmaco 1..N)
  'Farmaci_Attuali_N',
  'Farmaci_Attuali_Classi',
  'Farmaci_Attuali_Molecole',
  'Farmaci_Attuali_Durate_Mesi',
  // Colonna 41 (v2.9, RBD separato da Altra parasonnia REM)
  'Sonno_RBD'
];

const CENTERS_HEADERS = ['Centro_Nome', 'Creato_UTC'];
const REGISTRY_HEADERS = ['Study_ID', 'Centro_Nome', 'Creato_UTC'];

/**
 * Nuova installazione da zero: crea Google Sheet (Dati_Clinici, Centri, Registro_Codici)
 * e Google Form anonimo (ISI, VAS, IDSIQ), salvando gli ID in ScriptProperties.
 */
function setupSaturnBackend() {
  const props = PropertiesService.getScriptProperties();

  // 1. Crea Spreadsheet e fogli strutturati
  const ss = SpreadsheetApp.create('SATURN_Database_Demo');
  const clinicSheet = ss.getSheets()[0];
  clinicSheet.setName(SHEET_CLINICAL);
  clinicSheet.appendRow(CLINIC_HEADERS);
  clinicSheet.setFrozenRows(1);
  clinicSheet.getRange(1, 1, 1, CLINIC_HEADERS.length).setFontWeight('bold');

  _ensureSheet(ss, SHEET_CENTERS, CENTERS_HEADERS);
  _ensureSheet(ss, SHEET_REGISTRY, REGISTRY_HEADERS);
  _ensureCenter(ss, DEFAULT_CENTER);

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
  _tryOpenFormPublicAccess(form);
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

  // 5. Sezione ISI (Insomnia Severity Index)
  form
    .addPageBreakItem()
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

  // 6. Sezione VAS Qualita' della Vita (0-100)
  form
    .addPageBreakItem()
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
  form
    .addPageBreakItem()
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

  // 8. Ricava programmaticamente l'URL base di pre-compilazione
  const sampleResp = form
    .createResponse()
    .withItemResponse(codeItem.createResponse('SAT_TOKEN'));
  const prefilledUrl = sampleResp.toPrefilledUrl();
  const formPrefillBase = prefilledUrl.replace(/SAT_TOKEN$/, '');

  // 9. Salva configurazione in ScriptProperties e attiva trigger attribuzione centro su Form
  props.setProperties({
    SHEET_ID: ss.getId(),
    FORM_ID: form.getId(),
    FORM_PREFILL_BASE: formPrefillBase
  });
  _ensureFormSubmitTrigger(ss);

  Logger.log('=== SETUP SATURN v2.1 COMPLETATO ===');
  Logger.log('Google Sheet URL: ' + ss.getUrl());
  Logger.log('Google Form Edit URL: ' + form.getEditUrl());
  Logger.log('Google Form Published URL: ' + form.getPublishedUrl());
  Logger.log('FORM_PREFILL_BASE: ' + formPrefillBase);
}

/**
 * Migrazione non distruttiva da v1 a v2 sullo Spreadsheet e Form esistenti.
 * Non ricrea il Form e non modifica righe gia' registrate.
 */
function migrateSaturnBackend() {
  const props = PropertiesService.getScriptProperties();
  const sheetId = props.getProperty('SHEET_ID');
  const formId = props.getProperty('FORM_ID');

  if (!sheetId) {
    throw new Error('SHEET_ID non trovato in ScriptProperties. Eseguire prima setupSaturnBackend().');
  }

  const ss = SpreadsheetApp.openById(sheetId);
  const clinicSheet = ss.getSheetByName(SHEET_CLINICAL) || ss.getSheets()[0];

  // 1. Aggiunge in coda solo le colonne mancanti su Dati_Clinici
  const lastCol = Math.max(clinicSheet.getLastColumn(), 1);
  const currentHeaders = clinicSheet
    .getRange(1, 1, 1, lastCol)
    .getValues()[0]
    .map(function (h) {
      return String(h || '').trim();
    });

  let addedCols = 0;
  CLINIC_HEADERS.forEach(function (colName) {
    if (currentHeaders.indexOf(colName) === -1) {
      const nextCol = clinicSheet.getLastColumn() + 1;
      clinicSheet.getRange(1, nextCol).setValue(colName).setFontWeight('bold');
      currentHeaders.push(colName);
      addedCols += 1;
    }
  });
  clinicSheet.setFrozenRows(1);

  // 2. Crea Centri e Registro_Codici se assenti e pre-popola centro predefinito
  _ensureSheet(ss, SHEET_CENTERS, CENTERS_HEADERS);
  _ensureSheet(ss, SHEET_REGISTRY, REGISTRY_HEADERS);
  _ensureCenter(ss, DEFAULT_CENTER);

  // 3. Importa eventuali centri e Study_ID gia' presenti in Dati_Clinici
  let importedCodes = 0;
  const lastRow = clinicSheet.getLastRow();
  if (lastRow >= 2) {
    const data = clinicSheet.getRange(2, 1, lastRow - 1, Math.min(3, clinicSheet.getLastColumn())).getValues();
    data.forEach(function (r) {
      const ts = String(r[0] || new Date().toISOString()).trim();
      const sid = String(r[1] || '').trim().toUpperCase();
      const centerRaw = String(r[2] || '').trim() || DEFAULT_CENTER;
      if (/^SAT-[A-Z0-9]{4,10}$/.test(sid)) {
        const canonicalCenter = _ensureCenter(ss, centerRaw);
        const reg = _ensureRegistryCode(ss, sid, canonicalCenter, ts);
        if (reg.inserted) importedCodes += 1;
      }
    });
  }

  // 4. Assicura accesso aperto sul Google Form esistente senza ricrearlo
  if (formId) {
    try {
      const form = FormApp.openById(formId);
      _tryOpenFormPublicAccess(form);
    } catch (err) {
      Logger.log('Avviso apertura Form esistente: ' + (err && err.message ? err.message : String(err)));
    }
  }

  // 5. Installa trigger onFormSubmit e aggiorna colonna Centro_Raccolta sulle risposte esistenti
  _ensureFormSubmitTrigger(ss);
  const backfilled = _backfillQuestionnaireCentersForSpreadsheet(ss);

  Logger.log('=== MIGRAZIONE SATURN v2.1 COMPLETATA ===');
  Logger.log('Colonne aggiunte a Dati_Clinici: ' + addedCols);
  Logger.log('Codici importati in Registro_Codici: ' + importedCodes);
  Logger.log('Risposte questionario attribuite a centro: ' + backfilled);
  Logger.log('Centri disponibili: ' + _listCenters(ss).join(', '));
}

/**
 * Aggiorna retroattivamente la colonna `Centro_Raccolta` nel foglio risposte del Google Form
 * incrociando ogni `Study_ID` con `Registro_Codici` e `Dati_Clinici`.
 */
function backfillQuestionnaireCenters() {
  const sheetId = PropertiesService.getScriptProperties().getProperty('SHEET_ID');
  if (!sheetId) {
    throw new Error('SHEET_ID non trovato in ScriptProperties.');
  }
  const ss = SpreadsheetApp.openById(sheetId);
  const count = _backfillQuestionnaireCentersForSpreadsheet(ss);
  Logger.log('backfillQuestionnaireCenters completato: ' + count + ' righe aggiornate.');
  return count;
}

/**
 * Trigger installabile onFormSubmit: attribuisce in tempo reale `Centro_Raccolta`
 * ad ogni nuova risposta del Google Form paziente tramite lookup su `Study_ID`.
 */
function onSaturnFormSubmit(e) {
  try {
    const sheetId = PropertiesService.getScriptProperties().getProperty('SHEET_ID');
    if (!sheetId) return;
    const ss = SpreadsheetApp.openById(sheetId);
    const respSheet = (e && e.range && e.range.getSheet()) || _findFormResponseSheet(ss);
    if (!respSheet) return;

    const rowIdx = e && e.range ? e.range.getRow() : respSheet.getLastRow();
    if (rowIdx < 2) return;

    const codeCol = _findStudyIdColumnIndex(respSheet);
    const centerCol = _ensureFormCenterColumn(respSheet);
    const studyId = String(respSheet.getRange(rowIdx, codeCol).getValue() || '').trim().toUpperCase();
    if (!/^SAT-[A-Z0-9]{4,10}$/.test(studyId)) return;

    const map = _buildStudyIdToCenterMap(ss);
    const centerName = map[studyId] || 'Centro_Non_Associato';
    respSheet.getRange(rowIdx, centerCol).setValue(centerName);
  } catch (err) {
    Logger.log('Errore onSaturnFormSubmit: ' + (err && err.message ? err.message : String(err)));
  }
}

/**
 * Esporta su Google Drive una cartella datata `SATURN_Export_Per_Centro_YYYY-MM-DD`
 * con uno Spreadsheet separato per ciascun centro partecipante (3 fogli:
 * `Dati_Clinici`, `Questionari_Paziente`, `Dataset_Unito`), con date troncate a YYYY-MM.
 */
function exportDataByCenter() {
  const sheetId = PropertiesService.getScriptProperties().getProperty('SHEET_ID');
  if (!sheetId) {
    throw new Error('SHEET_ID non trovato in ScriptProperties.');
  }

  const ss = SpreadsheetApp.openById(sheetId);
  _backfillQuestionnaireCentersForSpreadsheet(ss);

  const today = Utilities.formatDate(new Date(), 'UTC', 'yyyy-MM-dd');
  const folderName = 'SATURN_Export_Per_Centro_' + today;
  const folder = DriveApp.createFolder(folderName);

  const clinicSheet = ss.getSheetByName(SHEET_CLINICAL);
  const clinicValues =
    clinicSheet && clinicSheet.getLastRow() >= 1 ? clinicSheet.getDataRange().getValues() : [CLINIC_HEADERS];
  const clinicHeaders = clinicValues[0].map(function (h) {
    return String(h || '').trim();
  });
  const clinicRows = clinicValues.slice(1);

  const respSheet = _findFormResponseSheet(ss);
  const respValues =
    respSheet && respSheet.getLastRow() >= 1 ? respSheet.getDataRange().getValues() : [];
  const respHeaders = respValues.length > 0 ? respValues[0].map(function (h) { return String(h || '').trim(); }) : [];
  const respRows = respValues.length > 1 ? respValues.slice(1) : [];
  const respCodeIdx = respSheet ? _findStudyIdColumnIndex(respSheet) - 1 : 1;
  const respCenterIdx = respHeaders.indexOf('Centro_Raccolta');

  const idToCenter = _buildStudyIdToCenterMap(ss);
  const centers = _listCenters(ss);

  Logger.log('=== AVVIO EXPORT PER CENTRO ===');
  Logger.log('Cartella Drive: ' + folder.getUrl());

  let filesCreated = 0;

  centers.forEach(function (centerName) {
    const targetKey = _centerMatchKey(centerName);

    const centerClinicRows = clinicRows
      .filter(function (r) {
        return _centerMatchKey(r[2]) === targetKey;
      })
      .map(function (r) {
        const copy = r.slice();
        copy[0] = _truncateToYearMonth(copy[0]);
        return copy;
      });

    const centerRespRows = respRows
      .filter(function (r) {
        const sid = String(r[respCodeIdx] || '').trim().toUpperCase();
        const rowCenter = respCenterIdx >= 0 ? String(r[respCenterIdx] || '').trim() : '';
        const resolved = rowCenter || idToCenter[sid] || '';
        return _centerMatchKey(resolved) === targetKey;
      })
      .map(function (r) {
        const copy = r.slice();
        copy[0] = _truncateToYearMonth(copy[0]);
        return copy;
      });

    if (centerClinicRows.length === 0 && centerRespRows.length === 0) {
      return;
    }

    const safeCenter = centerName.replace(/[^A-Za-z0-9À-ÿ_-]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 45);
    const exportSs = SpreadsheetApp.create('SATURN_' + safeCenter + '_' + today);
    DriveApp.getFileById(exportSs.getId()).moveTo(folder);

    // Foglio 1: Dati_Clinici
    const sClin = exportSs.getSheets()[0];
    sClin.setName('Dati_Clinici');
    sClin.getRange(1, 1, 1, clinicHeaders.length).setValues([clinicHeaders]).setFontWeight('bold');
    sClin.setFrozenRows(1);
    if (centerClinicRows.length > 0) {
      sClin.getRange(2, 1, centerClinicRows.length, clinicHeaders.length).setValues(centerClinicRows);
    }

    // Foglio 2: Questionari_Paziente
    const sQuest = exportSs.insertSheet('Questionari_Paziente');
    if (respHeaders.length > 0) {
      sQuest.getRange(1, 1, 1, respHeaders.length).setValues([respHeaders]).setFontWeight('bold');
      sQuest.setFrozenRows(1);
      if (centerRespRows.length > 0) {
        sQuest.getRange(2, 1, centerRespRows.length, respHeaders.length).setValues(centerRespRows);
      }
    }

    // Foglio 3: Dataset_Unito (join 1:1 su Study_ID)
    const sMerged = exportSs.insertSheet('Dataset_Unito');
    const questColIndices = [];
    const questColHeaders = [];
    respHeaders.forEach(function (h, idx) {
      if (idx === respCodeIdx || h === 'Centro_Raccolta') return;
      questColIndices.push(idx);
      questColHeaders.push('Q_' + h);
    });

    const mergedHeaders = ['Stato_Matching'].concat(clinicHeaders, questColHeaders);
    sMerged.getRange(1, 1, 1, mergedHeaders.length).setValues([mergedHeaders]).setFontWeight('bold');
    sMerged.setFrozenRows(1);

    const clinicById = {};
    centerClinicRows.forEach(function (r) {
      const sid = String(r[1] || '').trim().toUpperCase();
      if (sid) clinicById[sid] = r;
    });

    const respById = {};
    centerRespRows.forEach(function (r) {
      const sid = String(r[respCodeIdx] || '').trim().toUpperCase();
      if (sid && !respById[sid]) respById[sid] = r;
    });

    const allIds = {};
    Object.keys(clinicById).forEach(function (k) { allIds[k] = true; });
    Object.keys(respById).forEach(function (k) { allIds[k] = true; });

    const mergedRows = Object.keys(allIds)
      .sort()
      .map(function (sid) {
        const cRow = clinicById[sid];
        const qRow = respById[sid];
        const status = cRow && qRow ? 'Completo' : cRow ? 'Solo_Clinica' : 'Solo_Questionario';

        const cPart = cRow
          ? cRow
          : clinicHeaders.map(function (_, idx) {
              if (idx === 1) return sid;
              if (idx === 2) return centerName;
              return '';
            });
        const qPart = qRow
          ? questColIndices.map(function (i) { return qRow[i]; })
          : questColIndices.map(function () { return ''; });

        return [status].concat(cPart, qPart);
      });

    if (mergedRows.length > 0) {
      sMerged.getRange(2, 1, mergedRows.length, mergedHeaders.length).setValues(mergedRows);
    }

    filesCreated += 1;
    Logger.log(
      'Centro "' +
        centerName +
        '": ' +
        centerClinicRows.length +
        ' schede, ' +
        centerRespRows.length +
        ' questionari -> ' +
        exportSs.getUrl()
    );
  });

  Logger.log('=== EXPORT COMPLETATO: ' + filesCreated + ' file generati ===');
  return { folderUrl: folder.getUrl(), filesCreated: filesCreated };
}

/**
 * Endpoint GET (minima esposizione GDPR):
 * - ?action=centers -> elenco nomi centri
 * - ?action=status&centro=... -> solo { study_id, created_at, has_clinical, has_questionnaire }
 * - senza parametri -> healthcheck
 * NON restituisce mai dati clinici ne' risposte del questionario.
 */
function doGet(e) {
  try {
    const props = PropertiesService.getScriptProperties();
    const sheetId = props.getProperty('SHEET_ID');
    const prefillBase = props.getProperty('FORM_PREFILL_BASE');
    const params = e && e.parameter ? e.parameter : {};
    const action = String(params.action || '').trim().toLowerCase();

    if (!sheetId) {
      return _jsonOut({
        ok: false,
        error: 'Backend non inizializzato. Eseguire setupSaturnBackend() o migrateSaturnBackend().'
      });
    }

    const ss = SpreadsheetApp.openById(sheetId);

    if (action === 'centers') {
      return _jsonOut({
        ok: true,
        centers: _listCenters(ss)
      });
    }

    if (action === 'status') {
      const requestedCenter = _normalizeCenterName(params.centro || '');
      if (!requestedCenter) {
        return _jsonOut({ ok: false, error: 'Parametro centro mancante.' });
      }
      const codes = _getCenterStatusMetadata(ss, requestedCenter);
      return _jsonOut({
        ok: true,
        centro: requestedCenter,
        server_time_utc: new Date().toISOString(),
        codes: codes
      });
    }

    return _jsonOut({
      ok: true,
      service: 'SATURN Clinical Collector',
      version: '2.1',
      configured: true,
      has_prefill_base: Boolean(prefillBase),
      centers_count: _listCenters(ss).length
    });
  } catch (err) {
    return _jsonOut({
      ok: false,
      error: err && err.message ? err.message : String(err)
    });
  }
}

/**
 * Endpoint POST (Content-Type: text/plain per evitare preflight CORS).
 * Azioni supportate:
 * - action: 'add_center'
 * - action: 'register_code'
 * - action: 'submit_clinical' (oppure action omessa per retrocompatibilita' v1)
 */
function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);

    const rawBody = e && e.postData && e.postData.contents ? e.postData.contents : '';
    if (!rawBody) {
      return _jsonOut({ ok: false, error: 'Corpo della richiesta vuoto.' });
    }

    const payload = JSON.parse(rawBody);
    const action = String(payload.action || 'submit_clinical').trim().toLowerCase();

    const props = PropertiesService.getScriptProperties();
    const sheetId = props.getProperty('SHEET_ID');
    if (!sheetId) {
      return _jsonOut({
        ok: false,
        error: 'Backend non inizializzato. Eseguire setupSaturnBackend().'
      });
    }

    const ss = SpreadsheetApp.openById(sheetId);

    // 1. Aggiunta centro
    if (action === 'add_center') {
      const name = _normalizeCenterName(payload.centro_nome || '');
      if (name.length < 2 || name.length > 60) {
        return _jsonOut({ ok: false, error: 'Nome centro non valido (2–60 caratteri).' });
      }
      const canonical = _ensureCenter(ss, name);
      return _jsonOut({
        ok: true,
        centro_nome: canonical,
        centers: _listCenters(ss)
      });
    }

    // 2. Registrazione codice anonimo (prima o indipendentemente dalla scheda clinica)
    if (action === 'register_code') {
      const studyId = String(payload.study_id || '').trim().toUpperCase();
      if (!/^SAT-[A-Z0-9]{4,10}$/.test(studyId)) {
        return _jsonOut({ ok: false, error: 'Codice study_id non valido.' });
      }
      const centerName = _normalizeCenterName(payload.centro_nome || payload.centro_anonimo || '');
      if (centerName.length < 2) {
        return _jsonOut({ ok: false, error: 'Centro non specificato.' });
      }
      const canonicalCenter = _ensureCenter(ss, centerName);
      const createdAt = payload.created_at ? String(payload.created_at).trim() : new Date().toISOString();
      const reg = _ensureRegistryCode(ss, studyId, canonicalCenter, createdAt);
      return _jsonOut({
        ok: true,
        study_id: reg.study_id,
        centro_nome: reg.centro_nome,
        created_at: reg.created_at,
        already_existed: !reg.inserted
      });
    }

    // 3. Invio / aggiornamento (upsert) scheda clinica anonima
    if (action === 'submit_clinical') {
      const studyId = String(payload.study_id || '').trim().toUpperCase();
      if (!/^SAT-[A-Z0-9]{4,10}$/.test(studyId)) {
        return _jsonOut({ ok: false, error: 'Codice study_id mancante o non valido.' });
      }

      const centerInput = _normalizeCenterName(payload.centro_anonimo || payload.centro_nome || '');
      if (centerInput.length < 2) {
        return _jsonOut({ ok: false, error: 'Centro di raccolta obbligatorio.' });
      }
      const canonicalCenter = _ensureCenter(ss, centerInput);
      const nowIso = new Date().toISOString();
      _ensureRegistryCode(ss, studyId, canonicalCenter, nowIso);

      const clinicSheet = ss.getSheetByName(SHEET_CLINICAL) || ss.getSheets()[0];
      _ensureClinicalHeaders(clinicSheet);

      const medsList = Array.isArray(payload.farmaci_insonnia) && payload.farmaci_insonnia.length > 0
        ? payload.farmaci_insonnia
        : [
            {
              classe_farmaco: payload.classe_farmaco || '',
              molecola: payload.molecola || '',
              durata_mesi: payload.durata_mesi
            }
          ];
      const primaryMed = medsList[0] || { classe_farmaco: '', molecola: '', durata_mesi: '' };
      const medsClassesJoined = medsList
        .map(function (m) { return String(m.classe_farmaco || '').trim(); })
        .filter(Boolean)
        .join('; ')
        .slice(0, 240);
      const medsMolsJoined = medsList
        .map(function (m) { return String(m.molecola || '').replace(/[\r\n\t]+/g, ' ').trim(); })
        .join('; ')
        .slice(0, 240);
      const medsDursJoined = medsList
        .map(function (m) {
          return m.durata_mesi !== undefined && m.durata_mesi !== null && m.durata_mesi !== ''
            ? String(Number(m.durata_mesi))
            : '';
        })
        .join('; ')
        .slice(0, 120);

      const row = [
        nowIso,
        studyId,
        canonicalCenter,
        payload.eta !== undefined && payload.eta !== null && payload.eta !== '' ? Number(payload.eta) : '',
        String(payload.sesso || '').slice(0, 40),
        String(payload.categoria_neurologica || '').slice(0, 100),
        _boolIt(payload.comorb_ipertensione),
        _boolIt(payload.comorb_dislipidemia),
        _boolIt(payload.comorb_diabete),
        _boolIt(payload.comorb_obesita),
        String(primaryMed.classe_farmaco || '').slice(0, 80),
        String(primaryMed.molecola || '').slice(0, 80),
        primaryMed.durata_mesi !== undefined && primaryMed.durata_mesi !== null && primaryMed.durata_mesi !== ''
          ? Number(primaryMed.durata_mesi)
          : '',
        String(payload.modalita_inserimento || 'NLP_Locale').slice(0, 30),
        payload.comorb_ictus_ischemico !== undefined ? _boolIt(payload.comorb_ictus_ischemico) : '',
        payload.comorb_ictus_emorragico !== undefined ? _boolIt(payload.comorb_ictus_emorragico) : '',
        payload.comorb_tia !== undefined ? _boolIt(payload.comorb_tia) : '',
        _boolIt(payload.comorb_cardiopatia_ischemica),
        _boolIt(payload.comorb_insufficienza_cardiaca),
        _boolIt(payload.comorb_valvulopatia),
        _boolIt(payload.comorb_aritmie),
        _boolIt(payload.comorb_vasculopatia_periferica),
        String(payload.comorb_altra || '').replace(/[\r\n\t]+/g, ' ').trim().slice(0, 120),
        _boolIt(payload.comorb_insufficienza_renale),
        _boolIt(payload.comorb_tiroide),
        payload.trattamenti_precedenti_n !== undefined &&
          payload.trattamenti_precedenti_n !== null &&
          payload.trattamenti_precedenti_n !== ''
          ? Number(payload.trattamenti_precedenti_n)
          : 0,
        String(payload.trattamenti_precedenti_classi || '').replace(/[\r\n\t]+/g, ' ').trim().slice(0, 180),
        String(payload.trattamenti_precedenti_molecole || '').replace(/[\r\n\t]+/g, ' ').trim().slice(0, 160),
        String(payload.macro_categoria_neurologica || '').slice(0, 80),
        _boolIt(payload.sonno_rls),
        _boolIt(payload.sonno_altro_movimento),
        _boolIt(payload.sonno_ritmo_circadiano),
        _boolIt(payload.sonno_respiratorio),
        _boolIt(payload.sonno_ipersonnia_centrale),
        _boolIt(payload.sonno_parasonnia_rem),
        _boolIt(payload.sonno_parasonnia_nrem),
        medsList.length,
        medsClassesJoined,
        medsMolsJoined,
        medsDursJoined,
        _boolIt(payload.sonno_rbd)
      ];

      // Upsert su Study_ID (colonna B, indice 1)
      const existingRowIndex = _findClinicalRowByStudyId(clinicSheet, studyId);
      let updated = false;
      if (existingRowIndex > 0) {
        clinicSheet.getRange(existingRowIndex, 1, 1, row.length).setValues([row]);
        updated = true;
      } else {
        clinicSheet.appendRow(row);
      }

      return _jsonOut({
        ok: true,
        study_id: studyId,
        centro_nome: canonicalCenter,
        updated: updated,
        form_prefill_base: props.getProperty('FORM_PREFILL_BASE') || ''
      });
    }

    // 4. Eliminazione completa di un codice paziente inserito per errore (scoping per centro)
    if (action === 'delete_code') {
      const studyId = String(payload.study_id || '').trim().toUpperCase();
      if (!/^SAT-[A-Z0-9]{4,10}$/.test(studyId)) {
        return _jsonOut({ ok: false, error: 'Codice study_id non valido.' });
      }
      const centerInput = _normalizeCenterName(payload.centro_nome || payload.centro_anonimo || '');
      if (centerInput.length < 2) {
        return _jsonOut({ ok: false, error: 'Centro di raccolta obbligatorio.' });
      }
      const targetKey = _centerMatchKey(centerInput);

      // Verifica appartenenza al centro prima di eliminare
      const idToCenter = _buildStudyIdToCenterMap(ss);
      if (idToCenter[studyId] && _centerMatchKey(idToCenter[studyId]) !== targetKey) {
        return _jsonOut({ ok: false, error: 'Il codice appartiene a un altro centro.' });
      }

      const deletedReg = _deleteRowsByStudyId(ss.getSheetByName(SHEET_REGISTRY), 1, studyId);
      const deletedClin = _deleteRowsByStudyId(ss.getSheetByName(SHEET_CLINICAL), 2, studyId);
      const respSheet = _findFormResponseSheet(ss);
      const deletedQuest = respSheet
        ? _deleteRowsByStudyId(respSheet, _findStudyIdColumnIndex(respSheet), studyId)
        : 0;

      return _jsonOut({
        ok: true,
        study_id: studyId,
        deleted: {
          registry: deletedReg,
          clinical: deletedClin,
          questionnaire: deletedQuest
        }
      });
    }

    return _jsonOut({ ok: false, error: 'Azione non supportata: ' + action });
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

/* ============================================================================
 * HELPER INTERNI
 * ========================================================================== */

function _tryOpenFormPublicAccess(form) {
  try {
    form.setRequireLogin(false);
  } catch (err) {
    Logger.log('setRequireLogin(false) non applicabile via API: ' + err.message);
  }
  try {
    form.setLimitOneResponsePerUser(false);
  } catch (err) {
    Logger.log('setLimitOneResponsePerUser(false) non applicabile via API: ' + err.message);
  }
}

function _boolIt(v) {
  return Boolean(v) ? 'Sì' : 'No';
}

function _normalizeCenterName(raw) {
  return String(raw || '')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 60);
}

function _centerMatchKey(raw) {
  return _normalizeCenterName(raw)
    .replace(/[\u2012\u2013\u2014\u2015]/g, '-')
    .replace(/\s*-\s*/g, ' - ')
    .toLowerCase();
}

function _truncateToYearMonth(val) {
  if (!val) return '';
  if (val instanceof Date && !isNaN(val.getTime())) {
    return Utilities.formatDate(val, 'UTC', 'yyyy-MM');
  }
  const str = String(val).trim();
  const isoMatch = str.match(/^(\d{4})[-/](\d{1,2})/);
  if (isoMatch) {
    return isoMatch[1] + '-' + ('0' + isoMatch[2]).slice(-2);
  }
  const itMatch = str.match(/^(\d{1,2})[/. -](\d{1,2})[/. -](\d{4})/);
  if (itMatch) {
    return itMatch[3] + '-' + ('0' + itMatch[2]).slice(-2);
  }
  return str.slice(0, 7);
}

function _ensureSheet(ss, name, headers) {
  let sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
    sheet.appendRow(headers);
    sheet.setFrozenRows(1);
    sheet.getRange(1, 1, 1, headers.length).setFontWeight('bold');
  }
  return sheet;
}

function _ensureClinicalHeaders(clinicSheet) {
  const lastCol = Math.max(clinicSheet.getLastColumn(), 1);
  const current = clinicSheet
    .getRange(1, 1, 1, lastCol)
    .getValues()[0]
    .map(function (h) {
      return String(h || '').trim();
    });

  CLINIC_HEADERS.forEach(function (colName) {
    if (current.indexOf(colName) === -1) {
      const nextCol = clinicSheet.getLastColumn() + 1;
      clinicSheet.getRange(1, nextCol).setValue(colName).setFontWeight('bold');
      current.push(colName);
    }
  });
}

function _listCenters(ss) {
  const sheet = _ensureSheet(ss, SHEET_CENTERS, CENTERS_HEADERS);
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) {
    _ensureCenter(ss, DEFAULT_CENTER);
    return [DEFAULT_CENTER];
  }
  const vals = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
  const seen = {};
  const list = [];
  vals.forEach(function (r) {
    const name = _normalizeCenterName(r[0]);
    if (!name) return;
    const key = _centerMatchKey(name);
    if (!seen[key]) {
      seen[key] = true;
      list.push(name);
    }
  });
  list.sort(function (a, b) {
    return a.localeCompare(b, 'it', { sensitivity: 'base' });
  });
  return list;
}

function _ensureCenter(ss, rawName) {
  const name = _normalizeCenterName(rawName);
  if (!name) return DEFAULT_CENTER;
  const targetKey = _centerMatchKey(name);
  const sheet = _ensureSheet(ss, SHEET_CENTERS, CENTERS_HEADERS);
  const lastRow = sheet.getLastRow();
  if (lastRow >= 2) {
    const existing = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
    for (let i = 0; i < existing.length; i += 1) {
      const cur = _normalizeCenterName(existing[i][0]);
      if (cur && _centerMatchKey(cur) === targetKey) {
        return cur;
      }
    }
  }
  sheet.appendRow([name, new Date().toISOString()]);
  return name;
}

function _ensureRegistryCode(ss, studyId, centerName, createdAt) {
  const sheet = _ensureSheet(ss, SHEET_REGISTRY, REGISTRY_HEADERS);
  const lastRow = sheet.getLastRow();
  if (lastRow >= 2) {
    const rows = sheet.getRange(2, 1, lastRow - 1, 3).getValues();
    for (let i = 0; i < rows.length; i += 1) {
      const sid = String(rows[i][0] || '').trim().toUpperCase();
      if (sid === studyId) {
        return {
          study_id: sid,
          centro_nome: _normalizeCenterName(rows[i][1]) || centerName,
          created_at: String(rows[i][2] || createdAt),
          inserted: false
        };
      }
    }
  }
  const ts = createdAt || new Date().toISOString();
  sheet.appendRow([studyId, centerName, ts]);
  return {
    study_id: studyId,
    centro_nome: centerName,
    created_at: ts,
    inserted: true
  };
}

function _findClinicalRowByStudyId(clinicSheet, studyId) {
  const lastRow = clinicSheet.getLastRow();
  if (lastRow < 2) return -1;
  const ids = clinicSheet.getRange(2, 2, lastRow - 1, 1).getValues();
  for (let i = ids.length - 1; i >= 0; i -= 1) {
    if (String(ids[i][0] || '').trim().toUpperCase() === studyId) {
      return i + 2;
    }
  }
  return -1;
}

function _getClinicalStudyIdSet(ss) {
  const set = {};
  const sheet = ss.getSheetByName(SHEET_CLINICAL);
  if (!sheet || sheet.getLastRow() < 2) return set;
  const ids = sheet.getRange(2, 2, sheet.getLastRow() - 1, 1).getValues();
  ids.forEach(function (r) {
    const sid = String(r[0] || '').trim().toUpperCase();
    if (sid) set[sid] = true;
  });
  return set;
}

function _findFormResponseSheet(ss) {
  const sheets = ss.getSheets();
  // 1. Metodo nativo: foglio collegato direttamente a un Google Form
  for (let i = 0; i < sheets.length; i += 1) {
    try {
      if (sheets[i].getFormUrl()) return sheets[i];
    } catch (_) {}
  }
  // 2. Fallback: foglio diverso da quelli clinici che contiene colonna "Codice Studio"
  const reserved = {};
  reserved[SHEET_CLINICAL] = true;
  reserved[SHEET_CENTERS] = true;
  reserved[SHEET_REGISTRY] = true;

  for (let i = 0; i < sheets.length; i += 1) {
    const s = sheets[i];
    if (reserved[s.getName()]) continue;
    if (s.getLastRow() < 1 || s.getLastColumn() < 2) continue;
    const headers = s.getRange(1, 1, 1, s.getLastColumn()).getValues()[0];
    for (let c = 0; c < headers.length; c += 1) {
      if (String(headers[c] || '').toLowerCase().indexOf('codice studio') !== -1) {
        return s;
      }
    }
  }
  return null;
}

function _findStudyIdColumnIndex(respSheet) {
  const headers = respSheet.getRange(1, 1, 1, Math.max(respSheet.getLastColumn(), 1)).getValues()[0];
  for (let c = 0; c < headers.length; c += 1) {
    if (String(headers[c] || '').toLowerCase().indexOf('codice studio') !== -1) {
      return c + 1;
    }
  }
  return 2;
}

function _ensureFormCenterColumn(respSheet) {
  const lastCol = Math.max(respSheet.getLastColumn(), 1);
  const headers = respSheet.getRange(1, 1, 1, lastCol).getValues()[0].map(function (h) {
    return String(h || '').trim();
  });
  const existingIdx = headers.indexOf('Centro_Raccolta');
  if (existingIdx !== -1) return existingIdx + 1;

  const newCol = lastCol + 1;
  respSheet.getRange(1, newCol).setValue('Centro_Raccolta').setFontWeight('bold');
  return newCol;
}

function _buildStudyIdToCenterMap(ss) {
  const map = {};
  const regSheet = ss.getSheetByName(SHEET_REGISTRY);
  if (regSheet && regSheet.getLastRow() >= 2) {
    const rows = regSheet.getRange(2, 1, regSheet.getLastRow() - 1, 2).getValues();
    rows.forEach(function (r) {
      const sid = String(r[0] || '').trim().toUpperCase();
      const center = _normalizeCenterName(r[1]);
      if (sid && center) map[sid] = center;
    });
  }
  const clinicSheet = ss.getSheetByName(SHEET_CLINICAL);
  if (clinicSheet && clinicSheet.getLastRow() >= 2) {
    const rows = clinicSheet.getRange(2, 2, clinicSheet.getLastRow() - 1, 2).getValues();
    rows.forEach(function (r) {
      const sid = String(r[0] || '').trim().toUpperCase();
      const center = _normalizeCenterName(r[1]);
      if (sid && center && !map[sid]) map[sid] = center;
    });
  }
  return map;
}

function _backfillQuestionnaireCentersForSpreadsheet(ss) {
  const respSheet = _findFormResponseSheet(ss);
  if (!respSheet || respSheet.getLastRow() < 2) return 0;

  const codeCol = _findStudyIdColumnIndex(respSheet);
  const centerCol = _ensureFormCenterColumn(respSheet);
  const map = _buildStudyIdToCenterMap(ss);

  const numRows = respSheet.getLastRow() - 1;
  const codeVals = respSheet.getRange(2, codeCol, numRows, 1).getValues();
  const centerVals = respSheet.getRange(2, centerCol, numRows, 1).getValues();

  let updated = 0;
  for (let i = 0; i < numRows; i += 1) {
    const sid = String(codeVals[i][0] || '').trim().toUpperCase();
    const expected = map[sid] || '';
    if (expected && String(centerVals[i][0] || '').trim() !== expected) {
      centerVals[i][0] = expected;
      updated += 1;
    }
  }
  if (updated > 0) {
    respSheet.getRange(2, centerCol, numRows, 1).setValues(centerVals);
  }
  return updated;
}

function _ensureFormSubmitTrigger(ss) {
  try {
    const triggers = ScriptApp.getProjectTriggers();
    const exists = triggers.some(function (t) {
      return t.getHandlerFunction() === 'onSaturnFormSubmit';
    });
    if (!exists) {
      ScriptApp.newTrigger('onSaturnFormSubmit').forSpreadsheet(ss).onFormSubmit().create();
    }
  } catch (err) {
    Logger.log('Avviso installazione trigger onSaturnFormSubmit: ' + (err && err.message ? err.message : String(err)));
  }
}

function _getQuestionnaireStudyIdSet(ss) {
  const set = {};
  const respSheet = _findFormResponseSheet(ss);
  if (!respSheet || respSheet.getLastRow() < 2) return set;

  const codeCol = _findStudyIdColumnIndex(respSheet);
  const values = respSheet.getRange(2, codeCol, respSheet.getLastRow() - 1, 1).getValues();
  values.forEach(function (r) {
    const sid = String(r[0] || '').trim().toUpperCase();
    if (/^SAT-[A-Z0-9]{4,10}$/.test(sid)) {
      set[sid] = true;
    }
  });
  return set;
}

function _getCenterStatusMetadata(ss, requestedCenter) {
  const targetKey = _centerMatchKey(requestedCenter);
  const clinicalSet = _getClinicalStudyIdSet(ss);
  const questSet = _getQuestionnaireStudyIdSet(ss);

  const byId = {};
  const regSheet = _ensureSheet(ss, SHEET_REGISTRY, REGISTRY_HEADERS);
  if (regSheet.getLastRow() >= 2) {
    const rows = regSheet.getRange(2, 1, regSheet.getLastRow() - 1, 3).getValues();
    rows.forEach(function (r) {
      const sid = String(r[0] || '').trim().toUpperCase();
      const center = _normalizeCenterName(r[1]);
      const createdAt = r[2] instanceof Date ? r[2].toISOString() : String(r[2] || '').trim();
      if (!sid || _centerMatchKey(center) !== targetKey) return;
      byId[sid] = {
        study_id: sid,
        created_at: createdAt,
        has_clinical: Boolean(clinicalSet[sid]),
        has_questionnaire: Boolean(questSet[sid])
      };
    });
  }

  // Fallback per eventuali record legacy presenti in Dati_Clinici ma non ancora in Registro_Codici
  const clinicSheet = ss.getSheetByName(SHEET_CLINICAL);
  if (clinicSheet && clinicSheet.getLastRow() >= 2) {
    const rows = clinicSheet.getRange(2, 1, clinicSheet.getLastRow() - 1, 3).getValues();
    rows.forEach(function (r) {
      const ts = r[0] instanceof Date ? r[0].toISOString() : String(r[0] || '').trim();
      const sid = String(r[1] || '').trim().toUpperCase();
      const center = _normalizeCenterName(r[2]);
      if (!sid || _centerMatchKey(center) !== targetKey) return;
      if (!byId[sid]) {
        byId[sid] = {
          study_id: sid,
          created_at: ts,
          has_clinical: true,
          has_questionnaire: Boolean(questSet[sid])
        };
      }
    });
  }

  const list = Object.keys(byId).map(function (k) {
    return byId[k];
  });
  list.sort(function (a, b) {
    return String(b.created_at || '').localeCompare(String(a.created_at || ''));
  });
  return list;
}

function _deleteRowsByStudyId(sheet, colIndex1Based, studyId) {
  if (!sheet || sheet.getLastRow() < 2) return 0;
  const lastRow = sheet.getLastRow();
  const vals = sheet.getRange(2, colIndex1Based, lastRow - 1, 1).getValues();
  let deleted = 0;
  for (let i = vals.length - 1; i >= 0; i -= 1) {
    if (String(vals[i][0] || '').trim().toUpperCase() === studyId) {
      sheet.deleteRow(i + 2);
      deleted += 1;
    }
  }
  return deleted;
}

function _jsonOut(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON
  );
}
