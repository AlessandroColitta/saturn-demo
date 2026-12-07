(() => {
  'use strict';

  // Costanti opzionali pre-compilabili prima del deploy su GitHub Pages
  const DEFAULT_CONFIG = {
    WEB_APP_URL: '',
    FORM_PREFILL_BASE: ''
  };
  const STORAGE_KEY = 'saturn_demo_config_v1';

  const SAMPLE_NOTES = {
    parkinson:
      'Paziente: Rossi Mario, CF RSSMRA58E14G702X, nato il 14/05/1958, M. Giunge a controllo per Malattia di Parkinson in trattamento con levodopa/carbidopa. Anamnesi: ipertensione arteriosa in terapia con ramipril; nega diabete mellito e dislipidemia. Riferisce insonnia di mantenimento da circa 2 anni, attualmente assume Stilnox 10 mg 1 cp la sera.',
    emicrania:
      'Sig.ra Bianchi Elena, 44 anni, F, tel 3471234567. Emicrania cronica senza aura in profilassi con erenumab. Familiarità per ipertensione arteriosa (madre); paziente non ipertesa, nega diabete e obesità. Insonnia cronica: avviato Daridorexant 50 mg la sera da 4 mesi con buona tollerabilità.',
    sm:
      'Sesso: F, anni 51. Sclerosi multipla recidivante-remittente (SMRR) in trattamento con ocrelizumab. Dislipidemia in terapia con atorvastatina 20 mg; BMI 32.4. Insonnia iniziale: assume lormetazepan gocce la sera da lungo tempo.'
  };

  const el = {
    visitNoteInput: document.getElementById('visitNoteInput'),
    extractBtn: document.getElementById('extractBtn'),
    clearNoteBtn: document.getElementById('clearNoteBtn'),
    nlpDiagnostics: document.getElementById('nlpDiagnostics'),
    piiBadge: document.getElementById('piiBadge'),
    drugBadge: document.getElementById('drugBadge'),
    warningsList: document.getElementById('warningsList'),
    cleanTextPreview: document.getElementById('cleanTextPreview'),

    saturnForm: document.getElementById('saturnForm'),
    etaInput: document.getElementById('etaInput'),
    sessoSelect: document.getElementById('sessoSelect'),
    neuroSelect: document.getElementById('neuroSelect'),
    comorbIpt: document.getElementById('comorbIpt'),
    comorbDisl: document.getElementById('comorbDisl'),
    comorbDiab: document.getElementById('comorbDiab'),
    comorbObes: document.getElementById('comorbObes'),
    classeFarmacoSelect: document.getElementById('classeFarmacoSelect'),
    molecolaInput: document.getElementById('molecolaInput'),
    durataInput: document.getElementById('durataInput'),
    durataFieldWrap: document.getElementById('durataFieldWrap'),
    centroInput: document.getElementById('centroInput'),
    submitBtn: document.getElementById('submitBtn'),
    resetFormBtn: document.getElementById('resetFormBtn'),
    submitFeedback: document.getElementById('submitFeedback'),

    backendStatusPill: document.getElementById('backendStatusPill'),
    openSettingsBtn: document.getElementById('openSettingsBtn'),
    settingsDialog: document.getElementById('settingsDialog'),
    settingsForm: document.getElementById('settingsForm'),
    webAppUrlInput: document.getElementById('webAppUrlInput'),
    formPrefillInput: document.getElementById('formPrefillInput'),
    resetSettingsBtn: document.getElementById('resetSettingsBtn'),

    qrDialog: document.getElementById('qrDialog'),
    qrTokenText: document.getElementById('qrTokenText'),
    qrCanvasBox: document.getElementById('qrCanvasBox'),
    qrModeNote: document.getElementById('qrModeNote'),
    qrUrlInput: document.getElementById('qrUrlInput'),
    copyQrUrlBtn: document.getElementById('copyQrUrlBtn'),
    openQrUrlLink: document.getElementById('openQrUrlLink'),
    nextPatientBtn: document.getElementById('nextPatientBtn')
  };

  let insertionMode = 'Manuale';

  // --- Gestione configurazione (localStorage + DEFAULT_CONFIG) ---
  function loadConfig() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          WEB_APP_URL: parsed.WEB_APP_URL || DEFAULT_CONFIG.WEB_APP_URL,
          FORM_PREFILL_BASE: parsed.FORM_PREFILL_BASE || DEFAULT_CONFIG.FORM_PREFILL_BASE
        };
      }
    } catch (_) {}
    return { ...DEFAULT_CONFIG };
  }

  function saveConfig(cfg) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg));
    } catch (_) {}
    refreshBackendBadge();
  }

  function refreshBackendBadge() {
    const cfg = loadConfig();
    const isLive = Boolean(cfg.WEB_APP_URL && cfg.FORM_PREFILL_BASE);
    el.backendStatusPill.textContent = isLive ? 'Collegato a Google UniPi' : 'Modalità Demo Locale';
    el.backendStatusPill.classList.toggle('status-live', isLive);
    el.backendStatusPill.classList.toggle('status-demo', !isLive);
  }

  // --- Modern Web Guidance: ARIA + :user-invalid sync & fallback ---
  const linkError = (node, shown) => {
    const errorId = node.dataset?.error;
    if (!errorId) return;
    const ids = (node.getAttribute('aria-describedby') || '')
      .split(/\s+/)
      .filter((id) => id && id !== errorId);
    if (shown) ids.push(errorId);
    if (ids.length) node.setAttribute('aria-describedby', ids.join(' '));
    else node.removeAttribute('aria-describedby');
  };

  const announcer = document.createElement('div');
  announcer.setAttribute('aria-live', 'polite');
  announcer.classList.add('visually-hidden');
  document.body.append(announcer);
  let announceTimer;
  let announcedField;

  const spokenText = (node) => {
    const copy = node.cloneNode(true);
    copy.querySelectorAll('[aria-hidden="true"]').forEach((n) => n.remove());
    copy.querySelectorAll('[role="img"][aria-label]').forEach((n) =>
      n.replaceWith(`${n.getAttribute('aria-label')}: `)
    );
    return copy.textContent.replace(/\s+/g, ' ').trim();
  };

  const announceError = (field) => {
    const error = document.getElementById(field.dataset.error);
    if (!error) return;
    const label = field.labels?.[0] ? `${spokenText(field.labels[0])}: ` : '';
    clearTimeout(announceTimer);
    announcer.textContent = '';
    announcedField = field;
    announceTimer = setTimeout(() => {
      announcer.textContent = label + spokenText(error);
    }, 500);
  };

  const supportsUserInvalid = CSS.supports('selector(:user-invalid)');
  const dirtyState = new WeakMap();
  const flagged = new WeakSet();
  const announced = new WeakSet();

  const syncAria = (field, shouldAnnounce = false) => {
    if (!field?.matches?.('input, select, textarea')) return;
    const invalid = supportsUserInvalid
      ? field.matches(':user-invalid')
      : field.classList.contains('user-invalid-fallback');

    if (invalid) {
      if (shouldAnnounce && !announced.has(field)) {
        announceError(field);
        announced.add(field);
      }
      field.setAttribute('aria-invalid', 'true');
      linkError(field, true);
      flagged.add(field);
    } else if (flagged.has(field) || field.getAttribute('aria-invalid') !== 'true') {
      field.setAttribute('aria-invalid', 'false');
      linkError(field, false);
      flagged.delete(field);
      announced.delete(field);
      if (announcedField === field) {
        clearTimeout(announceTimer);
        announcer.textContent = '';
      }
    }
  };

  const updateFallback = (field) => {
    if (supportsUserInvalid || !field.checkValidity) return;
    const ok = field.validity.valid;
    field.classList.toggle('user-invalid-fallback', !ok);
    field.classList.toggle('user-valid-fallback', ok);
    syncAria(field, !ok);
  };

  document.querySelectorAll('input, select, textarea').forEach((node) => syncAria(node));

  document.addEventListener(
    'blur',
    (e) => {
      const t = e.target;
      if (!supportsUserInvalid && t.checkValidity) {
        const st = dirtyState.get(t) || { hasInteracted: false, hasBlurred: false };
        st.hasBlurred = true;
        dirtyState.set(t, st);
        if (st.hasInteracted) updateFallback(t);
      } else {
        syncAria(t, true);
      }
    },
    true
  );

  document.addEventListener('input', (e) => {
    const t = e.target;
    if (!supportsUserInvalid && t.checkValidity) {
      const st = dirtyState.get(t) || { hasInteracted: false, hasBlurred: false };
      st.hasInteracted = true;
      dirtyState.set(t, st);
      if (st.hasBlurred) updateFallback(t);
    } else if (t.hasAttribute('aria-invalid')) {
      syncAria(t);
    }
  });

  document.addEventListener(
    'change',
    (e) => {
      const t = e.target;
      if (!supportsUserInvalid && t.checkValidity) {
        dirtyState.set(t, { hasInteracted: true, hasBlurred: true });
        updateFallback(t);
      } else {
        syncAria(t, true);
      }
    },
    true
  );

  document.addEventListener(
    'invalid',
    (e) => {
      const t = e.target;
      announced.add(t);
      if (!supportsUserInvalid) {
        dirtyState.set(t, { hasInteracted: true, hasBlurred: true });
        updateFallback(t);
      } else {
        syncAria(t);
      }
    },
    true
  );

  document.addEventListener(
    'reset',
    (e) => {
      setTimeout(() => {
        [...e.target.elements].forEach((ctrl) => {
          dirtyState.delete(ctrl);
          ctrl.classList.remove('user-invalid-fallback', 'user-valid-fallback');
          syncAria(ctrl);
        });
      });
    },
    true
  );

  // --- Modern Web Guidance: Dialog light-dismiss fallback for Safari ---
  document.querySelectorAll('dialog').forEach((dlg) => {
    if (!('closedBy' in HTMLDialogElement.prototype)) {
      dlg.addEventListener('click', (event) => {
        if (event.target !== dlg) return;
        const rect = dlg.getBoundingClientRect();
        const inside =
          rect.top <= event.clientY &&
          event.clientY <= rect.top + rect.height &&
          rect.left <= event.clientX &&
          event.clientX <= rect.left + rect.width;
        if (!inside) dlg.close();
      });
    }
  });

  document.querySelectorAll('[data-close-dialog]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = document.getElementById(btn.dataset.closeDialog);
      if (target) target.close();
    });
  });

  // --- Estrazione NLP locale ---
  function runLocalExtraction() {
    const raw = el.visitNoteInput.value;
    const res = window.SaturnNLP.analyzeVisitNote(raw);

    if (!res.cleanText) {
      el.nlpDiagnostics.hidden = true;
      return;
    }

    insertionMode = 'NLP_Locale';
    el.etaInput.value = res.eta !== null ? String(res.eta) : '';
    el.sessoSelect.value = res.sesso || '';
    el.neuroSelect.value = res.categoria_neurologica || '';
    el.comorbIpt.checked = Boolean(res.comorb_ipertensione);
    el.comorbDisl.checked = Boolean(res.comorb_dislipidemia);
    el.comorbDiab.checked = Boolean(res.comorb_diabete);
    el.comorbObes.checked = Boolean(res.comorb_obesita);
    el.classeFarmacoSelect.value = res.classe_farmaco || '';
    el.molecolaInput.value = res.molecola || '';
    el.durataInput.value = res.durata_mesi !== null ? String(res.durata_mesi) : '';

    // Evidenzia in giallo se la durata non è stata quantificata
    el.durataFieldWrap.classList.toggle('field-confirm', res.durata_mesi === null);

    el.piiBadge.textContent = `${res.piiStrippedCount} PII rimossi localmente`;
    el.drugBadge.textContent = res.molecola
      ? `Farmaco: ${res.molecola} (${res.diagnostics.drugMatchType})`
      : 'Farmaco: non rilevato';

    el.warningsList.innerHTML = '';
    res.warnings.forEach((w) => {
      const div = document.createElement('div');
      div.textContent = `⚠ ${w}`;
      el.warningsList.appendChild(div);
    });

    el.cleanTextPreview.textContent = res.cleanText;
    el.nlpDiagnostics.hidden = false;
  }

  let debounceTimer;
  el.visitNoteInput.addEventListener('input', () => {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(runLocalExtraction, 180);
  });
  el.extractBtn.addEventListener('click', runLocalExtraction);

  document.querySelectorAll('[data-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.dataset.preset;
      el.visitNoteInput.value = SAMPLE_NOTES[key] || '';
      runLocalExtraction();
    });
  });

  function resetAll() {
    el.visitNoteInput.value = '';
    el.nlpDiagnostics.hidden = true;
    el.durataFieldWrap.classList.remove('field-confirm');
    el.saturnForm.reset();
    el.submitFeedback.textContent = '';
    insertionMode = 'Manuale';
  }

  el.clearNoteBtn.addEventListener('click', () => {
    el.visitNoteInput.value = '';
    el.nlpDiagnostics.hidden = true;
  });
  el.resetFormBtn.addEventListener('click', resetAll);

  // --- Generazione Token anonimo SAT-XXXXX con crypto.getRandomValues ---
  function generateStudyToken() {
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    const bytes = new Uint8Array(5);
    crypto.getRandomValues(bytes);
    let code = '';
    for (let i = 0; i < bytes.length; i += 1) {
      code += alphabet[bytes[i] % alphabet.length];
    }
    return `SAT-${code}`;
  }

  // --- Rendering QR offline (qrcode-generator) ---
  function renderQrAndOpenDialog(studyId, formPrefillBase, isDemoMode) {
    const targetUrl = formPrefillBase
      ? `${formPrefillBase}${encodeURIComponent(studyId)}`
      : `https://docs.google.com/forms/d/e/DEMO-SATURN-FORM/viewform?usp=pp_url&entry.000000=${encodeURIComponent(studyId)}`;

    el.qrTokenText.textContent = studyId;
    el.qrUrlInput.value = targetUrl;
    el.openQrUrlLink.href = targetUrl;
    el.qrModeNote.textContent = isDemoMode
      ? 'Modalità Demo Locale attiva: configura WEB_APP_URL e FORM_PREFILL_BASE per puntare al Google Form reale UniPi.'
      : 'Riga clinica anonima salvata su Google Sheets UniPi. Il link apre il Google Form con Codice Studio precompilato.';

    const qr = window.qrcode(0, 'M');
    qr.addData(targetUrl);
    qr.make();
    el.qrCanvasBox.innerHTML = qr.createSvgTag({ cellSize: 5, margin: 2, scalable: false });

    el.qrDialog.showModal();
  }

  // --- Invio scheda anonima ---
  el.saturnForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!el.saturnForm.checkValidity()) {
      el.saturnForm.reportValidity();
      const firstInvalid = el.saturnForm.querySelector(':invalid');
      if (firstInvalid) firstInvalid.focus();
      return;
    }

    const studyId = generateStudyToken();
    const cfg = loadConfig();
    const isLive = Boolean(cfg.WEB_APP_URL && cfg.FORM_PREFILL_BASE);

    const payload = {
      study_id: studyId,
      centro_anonimo: el.centroInput.value.trim(),
      eta: Number(el.etaInput.value),
      sesso: el.sessoSelect.value,
      categoria_neurologica: el.neuroSelect.value,
      comorb_ipertensione: el.comorbIpt.checked,
      comorb_dislipidemia: el.comorbDisl.checked,
      comorb_diabete: el.comorbDiab.checked,
      comorb_obesita: el.comorbObes.checked,
      classe_farmaco: el.classeFarmacoSelect.value,
      molecola: el.molecolaInput.value.trim(),
      durata_mesi: Number(el.durataInput.value),
      modalita_inserimento: insertionMode
    };

    if (!isLive) {
      el.submitFeedback.textContent = `Demo locale completata (${studyId}): nessun invio di rete eseguito.`;
      renderQrAndOpenDialog(studyId, '', true);
      return;
    }

    el.submitBtn.disabled = true;
    el.submitFeedback.textContent = 'Invio riga anonima al database UniPi in corso…';

    try {
      const resp = await fetch(cfg.WEB_APP_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(payload)
      });
      const json = await resp.json();
      if (!json.ok) {
        throw new Error(json.error || 'Errore sconosciuto dal backend Apps Script');
      }
      el.submitFeedback.textContent = `Salvato sul database UniPi (${studyId}).`;
      renderQrAndOpenDialog(studyId, cfg.FORM_PREFILL_BASE || json.form_prefill_base, false);
    } catch (err) {
      el.submitFeedback.textContent = `Errore invio: ${err.message}. Verifica WEB_APP_URL nelle Impostazioni.`;
    } finally {
      el.submitBtn.disabled = false;
    }
  });

  el.copyQrUrlBtn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(el.qrUrlInput.value);
      el.copyQrUrlBtn.textContent = 'Copiato!';
      setTimeout(() => {
        el.copyQrUrlBtn.textContent = 'Copia link';
      }, 1500);
    } catch (_) {
      el.qrUrlInput.select();
    }
  });

  el.nextPatientBtn.addEventListener('click', () => {
    el.qrDialog.close();
    resetAll();
  });

  // --- Impostazioni ---
  el.openSettingsBtn.addEventListener('click', () => {
    const cfg = loadConfig();
    el.webAppUrlInput.value = cfg.WEB_APP_URL;
    el.formPrefillInput.value = cfg.FORM_PREFILL_BASE;
    el.settingsDialog.showModal();
  });

  el.settingsForm.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!el.settingsForm.checkValidity()) {
      el.settingsForm.reportValidity();
      return;
    }
    saveConfig({
      WEB_APP_URL: el.webAppUrlInput.value.trim(),
      FORM_PREFILL_BASE: el.formPrefillInput.value.trim()
    });
    el.settingsDialog.close();
  });

  el.resetSettingsBtn.addEventListener('click', () => {
    saveConfig({ WEB_APP_URL: '', FORM_PREFILL_BASE: '' });
    el.webAppUrlInput.value = '';
    el.formPrefillInput.value = '';
    el.settingsDialog.close();
  });

  refreshBackendBadge();
})();
