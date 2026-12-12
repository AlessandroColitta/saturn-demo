(() => {
  'use strict';

  // Endpoint definitivi preconfigurati (nascosti all'utente clinico)
  const WEB_APP_URL =
    'https://script.google.com/macros/s/AKfycbwPcGcE1vF5kUvGRZwIFKFVDGjrgQ2nS_JkthI86rnJI0p8mNdRC-Bl63dC-qWGhIvdJQ/exec';
  const FORM_PREFILL_BASE =
    'https://docs.google.com/forms/d/e/1FAIpQLScOHLu4K03TB1fsYbaWjZaARTezm4o4eqeG3ns8wweXZqKa6Q/viewform?usp=pp_url&entry.1661882744=';

  const DEFAULT_CENTER = 'AOU Pisana – Neurologia';
  const KEY_ACTIVE_CENTER = 'saturn_active_center_v2';
  const KEY_CODES_CACHE = 'saturn_codes_cache_v2';
  const KEY_LOCAL_NOTES = 'saturn_local_notes_v1';
  const AUTO_SYNC_INTERVAL_MS = 5000;
  const FOCUS_SYNC_COOLDOWN_MS = 2500;

  const SAMPLE_NOTES = {
    ex1:
      'Paziente: Rossi Mario, CF RSSMRA54E14G702X, nato il 14/05/1954, M. Giunge a controllo per Malattia di Parkinson in trattamento con levodopa/carbidopa. Anamnesi patologica remota: ipertensione arteriosa; RBD diagnosticato presso altro centro. In terapia domiciliare: ramipril; apixaban 5 mg x 2/die; CPAP notturna; assume Stilnox 10 mg 1 cp la sera per aumento della latenza di sonno su indicazione del curante.',
    ex2:
      'Sig.ra Verdi Anna, 66 anni, F, tel 3471234567. Ricoverata recentemente nella U.O. Neurologia di questo presidio ospedaliero per ictus ischemico nucleocapsulare destro e stenosi carotidea. Primo controllo in seguito alla dimissione. In APR: pregresso IMA trattato con PTCA; insufficienza renale cronica stadio III;   sindrome delle gambe senza riposo; dislipidemia in terapia con atorvastatina 20 mg; insonnia cronica per cui assume Trittico 50 mg la sera da 12 mesi; inoltre assume Circadin 2 mg la sera da 4 mesi.',
    ex3:
      'Sig.ra Bianchi Elena, 44 anni, F. A controllo per emicrania cronica senza aura in profilassi con topiramato. Familiarità per ipertensione arteriosa (madre); nega ipertensione, diabete, cardiopatia e aritmie. Per insonnia, in passato ha assunto Stilnox, Minias e Trazodone sospesi per inefficacia; attualmente assume Daridorexant 50 mg la sera da 4 mesi con buona tollerabilità.',
    ex4:
      'Sesso: F. Controllo in sclerosi multipla recidivante-remittente (SMRR) in trattamento con ocrelizumab. In terapia: Eutirox 75 mcg/die; lormetazepan gocce la sera da lungo tempo per insonnia iniziale; BMI 32.4.',
    ex5:
      '61 anni, M. In visita per parestesie tipo formicolio degli arti inferiori. In APR: diabete mellito tipo II; BPCO in terapia inalatoria; pregressi episodi di sonnambulismo; insonnia cronica per cui assume Esnoxiben 2 mg la sera da 6 mesi. Per la sintomatologia riferita, iniziata terapia con Pregabalin 75 mg x 2/die su indicazione del curante. '
  };

  const el = {
    headerCenterBar: document.getElementById('headerCenterBar'),
    activeCenterLabel: document.getElementById('activeCenterLabel'),
    changeCenterBtn: document.getElementById('changeCenterBtn'),

    viewCenter: document.getElementById('viewCenter'),
    centerHeading: document.getElementById('centerHeading'),
    centerForm: document.getElementById('centerForm'),
    centerSelect: document.getElementById('centerSelect'),
    newCenterFieldWrap: document.getElementById('newCenterFieldWrap'),
    newCenterInput: document.getElementById('newCenterInput'),
    enterCenterBtn: document.getElementById('enterCenterBtn'),
    centerFeedback: document.getElementById('centerFeedback'),

    viewDashboard: document.getElementById('viewDashboard'),
    dashboardHeading: document.getElementById('dashboardHeading'),
    newCodeBtn: document.getElementById('newCodeBtn'),
    refreshStatusBtn: document.getElementById('refreshStatusBtn'),
    kpiTotal: document.getElementById('kpiTotal'),
    kpiQuest: document.getElementById('kpiQuest'),
    kpiClin: document.getElementById('kpiClin'),
    lastSyncText: document.getElementById('lastSyncText'),
    clearLocalNotesBtn: document.getElementById('clearLocalNotesBtn'),
    codesTableBody: document.getElementById('codesTableBody'),
    loadingCodesState: document.getElementById('loadingCodesState'),
    emptyCodesState: document.getElementById('emptyCodesState'),
    dashboardFeedback: document.getElementById('dashboardFeedback'),

    viewClinical: document.getElementById('viewClinical'),
    clinicalHeading: document.getElementById('clinicalHeading'),
    backToDashboardBtn: document.getElementById('backToDashboardBtn'),
    clinicalStudyId: document.getElementById('clinicalStudyId'),
    clinicalQuestBadge: document.getElementById('clinicalQuestBadge'),
    clinicalQrBtn: document.getElementById('clinicalQrBtn'),
    upsertNoticeBanner: document.getElementById('upsertNoticeBanner'),
    upsertStudyId: document.getElementById('upsertStudyId'),

    visitNoteInput: document.getElementById('visitNoteInput'),
    clearVisitNoteBtn: document.getElementById('clearVisitNoteBtn'),
    nlpDiagnostics: document.getElementById('nlpDiagnostics'),
    piiBadge: document.getElementById('piiBadge'),
    drugBadge: document.getElementById('drugBadge'),
    warningsList: document.getElementById('warningsList'),
    comorbEvidenceList: document.getElementById('comorbEvidenceList'),
    cleanTextPreview: document.getElementById('cleanTextPreview'),

    proxyReviewBanner: document.getElementById('proxyReviewBanner'),
    proxyReviewDetail: document.getElementById('proxyReviewDetail'),

    saturnForm: document.getElementById('saturnForm'),
    etaInput: document.getElementById('etaInput'),
    sessoSelect: document.getElementById('sessoSelect'),
    neuroSelect: document.getElementById('neuroSelect'),
    comorbIpt: document.getElementById('comorbIpt'),
    comorbDisl: document.getElementById('comorbDisl'),
    comorbDiab: document.getElementById('comorbDiab'),
    comorbObes: document.getElementById('comorbObes'),
    comorbRenale: document.getElementById('comorbRenale'),
    comorbTiroide: document.getElementById('comorbTiroide'),
    comorbCad: document.getElementById('comorbCad'),
    comorbHf: document.getElementById('comorbHf'),
    comorbValv: document.getElementById('comorbValv'),
    comorbAritmie: document.getElementById('comorbAritmie'),
    comorbPad: document.getElementById('comorbPad'),
    comorbAltraInput: document.getElementById('comorbAltraInput'),
    comorbAltraPiiMsg: document.getElementById('comorbAltraPiiMsg'),
    sonnoRls: document.getElementById('sonnoRls'),
    sonnoAltroMov: document.getElementById('sonnoAltroMov'),
    sonnoCircadiano: document.getElementById('sonnoCircadiano'),
    sonnoRespiratorio: document.getElementById('sonnoRespiratorio'),
    sonnoIpersonnia: document.getElementById('sonnoIpersonnia'),
    sonnoRbd: document.getElementById('sonnoRbd'),
    sonnoParasonniaRem: document.getElementById('sonnoParasonniaRem'),
    sonnoParasonniaNrem: document.getElementById('sonnoParasonniaNrem'),
    currentMedsList: document.getElementById('currentMedsList'),
    addMedBtn: document.getElementById('addMedBtn'),
    prevCountInput: document.getElementById('prevCountInput'),
    prevMoleculesInput: document.getElementById('prevMoleculesInput'),
    saveClinicalBtn: document.getElementById('saveClinicalBtn'),
    saveAndQrBtn: document.getElementById('saveAndQrBtn'),
    resetClinicalBtn: document.getElementById('resetClinicalBtn'),
    submitFeedback: document.getElementById('submitFeedback'),

    qrDialog: document.getElementById('qrDialog'),
    qrTokenText: document.getElementById('qrTokenText'),
    qrCanvasBox: document.getElementById('qrCanvasBox'),
    qrUrlInput: document.getElementById('qrUrlInput'),
    copyQrUrlBtn: document.getElementById('copyQrUrlBtn'),
    openQrUrlLink: document.getElementById('openQrUrlLink'),
    closeQrFooterBtn: document.getElementById('closeQrFooterBtn'),

    deleteConfirmDialog: document.getElementById('deleteConfirmDialog'),
    deleteTargetCode: document.getElementById('deleteTargetCode'),
    deleteDialogFeedback: document.getElementById('deleteDialogFeedback'),
    cancelDeleteBtn: document.getElementById('cancelDeleteBtn'),
    confirmDeleteBtn: document.getElementById('confirmDeleteBtn')
  };

  const state = {
    view: 'center',
    centers: [DEFAULT_CENTER],
    activeCenter: '',
    filter: 'all',
    codes: [],
    isLoadingCodes: false,
    isSyncing: false,
    lastSyncTimestamp: 0,
    lastRenderedSignature: '',
    autoSyncTimerId: null,
    activeStudyId: '',
    pendingDeleteStudyId: '',
    insertionMode: 'Manuale',
    submitNextAction: 'dashboard',
    noteErrors: {} // { [studyId]: { severity, msg } }
  };

  /* =========================================================================
   * PERSISTENZA LOCALE (Centro, Cache Codici, Note Locali)
   * ======================================================================= */

  function readJsonStorage(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (_) {
      return fallback;
    }
  }

  function writeJsonStorage(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (_) {}
  }

  function normalizeCenterKey(centerName) {
    return String(centerName || '')
      .replace(/[\u2012\u2013\u2014\u2015]/g, '-')
      .replace(/\s*-\s*/g, ' - ')
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase();
  }

  function getCachedCodesForCenter(centerName) {
    const all = readJsonStorage(KEY_CODES_CACHE, {});
    const canonicalKey = normalizeCenterKey(centerName);
    if (Array.isArray(all[canonicalKey])) return all[canonicalKey];
    if (Array.isArray(all[centerName])) return all[centerName];
    for (const [k, v] of Object.entries(all)) {
      if (normalizeCenterKey(k) === canonicalKey && Array.isArray(v)) return v;
    }
    return [];
  }

  function saveCachedCodesForCenter(centerName, list) {
    const all = readJsonStorage(KEY_CODES_CACHE, {});
    const canonicalKey = normalizeCenterKey(centerName);
    all[canonicalKey] = list;
    if (centerName !== canonicalKey && Object.prototype.hasOwnProperty.call(all, centerName)) {
      delete all[centerName];
    }
    writeJsonStorage(KEY_CODES_CACHE, all);
  }

  function getLocalNotesMap() {
    return readJsonStorage(KEY_LOCAL_NOTES, {});
  }

  function setLocalNote(studyId, text) {
    const notes = getLocalNotesMap();
    const cleaned = String(text || '').trim();
    if (!cleaned) {
      delete notes[studyId];
    } else {
      notes[studyId] = cleaned;
    }
    writeJsonStorage(KEY_LOCAL_NOTES, notes);
  }

  function deleteLocalNote(studyId) {
    const notes = getLocalNotesMap();
    if (Object.prototype.hasOwnProperty.call(notes, studyId)) {
      delete notes[studyId];
      writeJsonStorage(KEY_LOCAL_NOTES, notes);
    }
  }

  function pruneCompletedNotes(codesList) {
    const notes = getLocalNotesMap();
    let changed = false;
    codesList.forEach((c) => {
      if (c.has_clinical && c.has_questionnaire && Object.prototype.hasOwnProperty.call(notes, c.study_id)) {
        delete notes[c.study_id];
        delete state.noteErrors[c.study_id];
        changed = true;
      }
    });
    if (changed) {
      writeJsonStorage(KEY_LOCAL_NOTES, notes);
    }
  }

  function clearCenterLocalNotes() {
    const notes = getLocalNotesMap();
    state.codes.forEach((c) => {
      delete notes[c.study_id];
      delete state.noteErrors[c.study_id];
    });
    writeJsonStorage(KEY_LOCAL_NOTES, notes);
  }

  /* =========================================================================
   * MODERN WEB GUIDANCE: ARIA + :user-invalid, Dialog Exit & Light-Dismiss
   * ======================================================================= */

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

  const spokenText = (node) => node.textContent.replace(/\s+/g, ' ').trim();

  const announceError = (field) => {
    const error = document.getElementById(field.dataset.error);
    if (!error) return;
    const label = field.labels?.[0] ? `${spokenText(field.labels[0])}: ` : '';
    clearTimeout(announceTimer);
    announcer.textContent = '';
    announcedField = field;
    announceTimer = setTimeout(() => {
      announcer.textContent = label + spokenText(error);
    }, 450);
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

  // Top-layer dialog exit fallback (Firefox/Safari) + light-dismiss fallback (Safari)
  let supportsDisplayTransition;
  function canTransitionDisplay() {
    if (supportsDisplayTransition !== undefined) return supportsDisplayTransition;
    if (!window.CSS?.supports?.('transition-behavior', 'allow-discrete') || !document.body) {
      return false;
    }
    const probe = document.createElement('div');
    probe.style.cssText = 'transition: display 1s allow-discrete !important; display: block;';
    document.body.appendChild(probe);
    getComputedStyle(probe).display;
    probe.style.display = 'none';
    supportsDisplayTransition = getComputedStyle(probe).display === 'block';
    probe.remove();
    return supportsDisplayTransition;
  }

  function supportsTopLayerExit() {
    return window.CSS?.supports?.('overlay', 'auto') && canTransitionDisplay();
  }

  async function closeDialogSmooth(dlg) {
    if (!dlg || !dlg.open) return;
    if (!supportsTopLayerExit()) {
      dlg.setAttribute('data-closing', '');
      const anims = dlg.getAnimations ? dlg.getAnimations({ subtree: true }) : [];
      if (anims.length > 0) {
        await Promise.race([
          Promise.allSettled(anims.map((a) => a.finished)),
          new Promise((r) => setTimeout(r, 400))
        ]);
      }
      if (!dlg.hasAttribute('data-closing')) return;
      dlg.removeAttribute('data-closing');
    }
    dlg.close();
  }

  const allDialogs = [el.qrDialog, el.deleteConfirmDialog].filter(Boolean);

  if (!('closedBy' in HTMLDialogElement.prototype)) {
    const isOutside = (e, dlg) => {
      const r = dlg.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    allDialogs.forEach((dlg) => {
      let pressedOutside = false;
      dlg.addEventListener('pointerdown', (e) => {
        pressedOutside = isOutside(e, dlg);
      });
      dlg.addEventListener('pointerup', (e) => {
        if (pressedOutside && isOutside(e, dlg)) closeDialogSmooth(dlg);
      });
    });
  }

  allDialogs.forEach((dlg) => {
    dlg.addEventListener('cancel', (e) => {
      if (!supportsTopLayerExit()) {
        e.preventDefault();
        closeDialogSmooth(dlg);
      }
    });
  });

  document.querySelectorAll('[data-close-dialog]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = document.getElementById(btn.dataset.closeDialog);
      if (target) closeDialogSmooth(target);
    });
  });

  el.closeQrFooterBtn.addEventListener('click', () => closeDialogSmooth(el.qrDialog));
  el.cancelDeleteBtn.addEventListener('click', () => closeDialogSmooth(el.deleteConfirmDialog));

  /* =========================================================================
   * API BACKEND GOOGLE APPS SCRIPT
   * ======================================================================= */

  async function apiGet(params) {
    const url = new URL(WEB_APP_URL);
    Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, String(v)));
    url.searchParams.set('_t', String(Date.now()));
    const resp = await fetch(url.toString(), { method: 'GET', cache: 'no-store' });
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const json = await resp.json();
    if (!json.ok) throw new Error(json.error || 'Risposta non valida dal backend');
    return json;
  }

  async function apiPost(payload) {
    const resp = await fetch(WEB_APP_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload)
    });
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const json = await resp.json();
    if (!json.ok) throw new Error(json.error || 'Risposta non valida dal backend');
    return json;
  }

  /* =========================================================================
   * NAVIGAZIONE FRA LE 3 VISTE (View Transitions + Focus Routing)
   * ======================================================================= */

  function clearRamVisitNote() {
    el.visitNoteInput.value = '';
    el.nlpDiagnostics.hidden = true;
    el.warningsList.innerHTML = '';
    el.comorbEvidenceList.innerHTML = '';
    el.cleanTextPreview.textContent = '';
    hideProxyReviewBanner();
  }

  function applyViewDOM(viewName) {
    state.view = viewName;
    el.viewCenter.hidden = viewName !== 'center';
    el.viewDashboard.hidden = viewName !== 'dashboard';
    el.viewClinical.hidden = viewName !== 'clinical';
    el.headerCenterBar.hidden = viewName === 'center' || !state.activeCenter;
    el.activeCenterLabel.textContent = state.activeCenter;

    if (viewName === 'dashboard') {
      startAutoSyncTimer();
    } else {
      stopAutoSyncTimer();
    }

    if (viewName !== 'clinical') {
      clearRamVisitNote();
    }
  }

  function focusViewHeading(viewName) {
    const target =
      viewName === 'center'
        ? el.centerHeading
        : viewName === 'dashboard'
          ? el.dashboardHeading
          : el.clinicalHeading;
    target?.focus();
  }

  function switchView(viewName) {
    if (!document.startViewTransition) {
      applyViewDOM(viewName);
      focusViewHeading(viewName);
      return;
    }
    const transition = document.startViewTransition(() => {
      applyViewDOM(viewName);
    });
    transition.finished.finally(() => {
      focusViewHeading(viewName);
    });
  }

  /* =========================================================================
   * VISTA 0: SELEZIONE CENTRO
   * ======================================================================= */

  function renderCenterOptions(selectedValue) {
    el.centerSelect.innerHTML = '';
    const placeholderOpt = document.createElement('option');
    placeholderOpt.value = '';
    placeholderOpt.textContent = 'Seleziona il centro…';
    el.centerSelect.appendChild(placeholderOpt);

    state.centers.forEach((name) => {
      const opt = document.createElement('option');
      opt.value = name;
      opt.textContent = name;
      el.centerSelect.appendChild(opt);
    });

    const addOpt = document.createElement('option');
    addOpt.value = '__new__';
    addOpt.textContent = '+ Aggiungi nuovo centro…';
    el.centerSelect.appendChild(addOpt);

    if (selectedValue && state.centers.includes(selectedValue)) {
      el.centerSelect.value = selectedValue;
    } else if (state.centers.length === 1) {
      el.centerSelect.value = state.centers[0];
    }
    el.newCenterFieldWrap.hidden = el.centerSelect.value !== '__new__';
  }

  async function loadCentersFromBackend() {
    el.centerFeedback.classList.remove('is-error');
    el.centerFeedback.textContent = 'Caricamento elenco centri…';
    try {
      const data = await apiGet({ action: 'centers' });
      if (Array.isArray(data.centers) && data.centers.length > 0) {
        state.centers = data.centers;
      }
      el.centerFeedback.textContent = '';
    } catch (_) {
      el.centerFeedback.textContent = 'Elenco remoto temporaneamente non raggiungibile; disponibile selezione locale.';
    }
    renderCenterOptions(state.activeCenter);
  }

  el.centerSelect.addEventListener('change', () => {
    const isNew = el.centerSelect.value === '__new__';
    el.newCenterFieldWrap.hidden = !isNew;
    el.newCenterInput.required = isNew;
    if (isNew) el.newCenterInput.focus();
  });

  el.centerForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    el.centerFeedback.classList.remove('is-error');

    const chosen = el.centerSelect.value;
    if (!chosen) {
      el.centerSelect.reportValidity();
      el.centerSelect.focus();
      return;
    }

    let finalCenter = chosen;
    if (chosen === '__new__') {
      const customName = el.newCenterInput.value.replace(/\s+/g, ' ').trim();
      if (customName.length < 2) {
        el.newCenterInput.setCustomValidity('Inserire almeno 2 caratteri.');
        el.newCenterInput.reportValidity();
        el.newCenterInput.focus();
        return;
      }
      el.newCenterInput.setCustomValidity('');
      el.enterCenterBtn.disabled = true;
      el.centerFeedback.textContent = 'Registrazione del centro in corso…';
      try {
        const res = await apiPost({ action: 'add_center', centro_nome: customName });
        finalCenter = res.centro_nome || customName;
        if (Array.isArray(res.centers)) state.centers = res.centers;
      } catch (_) {
        finalCenter = customName;
        if (!state.centers.includes(finalCenter)) {
          state.centers.push(finalCenter);
        }
      } finally {
        el.enterCenterBtn.disabled = false;
      }
    }

    state.activeCenter = finalCenter;
    writeJsonStorage(KEY_ACTIVE_CENTER, finalCenter);
    el.newCenterInput.value = '';
    el.centerFeedback.textContent = '';
    enterDashboardForActiveCenter();
  });

  el.changeCenterBtn.addEventListener('click', () => {
    switchView('center');
    loadCentersFromBackend();
  });

  /* =========================================================================
   * VISTA 1: DASHBOARD CODICI DEL CENTRO
   * ======================================================================= */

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

  function formatCreatedTime(isoStr) {
    if (!isoStr) return '—';
    const d = new Date(isoStr);
    if (Number.isNaN(d.getTime())) return String(isoStr).slice(0, 16);
    const now = new Date();
    const sameDay =
      d.getFullYear() === now.getFullYear() &&
      d.getMonth() === now.getMonth() &&
      d.getDate() === now.getDate();
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    if (sameDay) return `Oggi, ${hh}:${mm}`;
    const dd = String(d.getDate()).padStart(2, '0');
    const mo = String(d.getMonth() + 1).padStart(2, '0');
    return `${dd}/${mo}, ${hh}:${mm}`;
  }

  function formatNowHHMM() {
    const now = new Date();
    return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  }

  function getLocalDateKey(isoStr) {
    const d = new Date(isoStr || Date.now());
    if (Number.isNaN(d.getTime())) return 'unknown';
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function computeDailySequenceMap(codesList) {
    const byDay = new Map();
    codesList.forEach((c) => {
      const dayKey = getLocalDateKey(c.created_at);
      if (!byDay.has(dayKey)) byDay.set(dayKey, []);
      byDay.get(dayKey).push(c);
    });

    const seqMap = new Map();
    byDay.forEach((items) => {
      const sortedAsc = [...items].sort((a, b) => {
        const cmp = String(a.created_at || '').localeCompare(String(b.created_at || ''));
        return cmp !== 0 ? cmp : String(a.study_id || '').localeCompare(String(b.study_id || ''));
      });
      sortedAsc.forEach((item, idx) => {
        seqMap.set(item.study_id, idx + 1);
      });
    });
    return seqMap;
  }

  function computeCodesSignature(codesList) {
    return codesList
      .map(
        (c) =>
          `${c.study_id}|${c.created_at}|${c.has_clinical ? 1 : 0}|${c.has_questionnaire ? 1 : 0}|${c.pendingSync ? 1 : 0}`
      )
      .join('\n');
  }

  function isUserEditingNote() {
    const active = document.activeElement;
    return Boolean(active && active.classList && active.classList.contains('note-input'));
  }

  function isAnyModalOpen() {
    return Boolean(
      (el.qrDialog && el.qrDialog.open) ||
        (el.deleteConfirmDialog && el.deleteConfirmDialog.open)
    );
  }

  function canRunAutoSync() {
    return (
      state.view === 'dashboard' &&
      document.visibilityState === 'visible' &&
      !state.isSyncing &&
      !isUserEditingNote() &&
      !isAnyModalOpen()
    );
  }

  function startAutoSyncTimer() {
    stopAutoSyncTimer();
    state.autoSyncTimerId = setInterval(() => {
      if (!canRunAutoSync()) return;
      syncDashboardStatus({ silent: true });
    }, AUTO_SYNC_INTERVAL_MS);
  }

  function stopAutoSyncTimer() {
    if (state.autoSyncTimerId !== null) {
      clearInterval(state.autoSyncTimerId);
      state.autoSyncTimerId = null;
    }
  }

  function mergeBackendCodes(remoteCodes) {
    const byId = new Map();
    // 1. Inserisci codici remoti come fonte di verità sullo stato server
    remoteCodes.forEach((rc) => {
      byId.set(rc.study_id, {
        study_id: rc.study_id,
        created_at: rc.created_at || '',
        has_clinical: Boolean(rc.has_clinical),
        has_questionnaire: Boolean(rc.has_questionnaire),
        pendingSync: false
      });
    });

    // 2. Preserva solo eventuali codici locali ancora in attesa di sync (non risuscita codici eliminati dal server)
    const localCached = getCachedCodesForCenter(state.activeCenter);
    localCached.forEach((lc) => {
      if (lc.pendingSync && !byId.has(lc.study_id)) {
        byId.set(lc.study_id, {
          study_id: lc.study_id,
          created_at: lc.created_at || '',
          has_clinical: Boolean(lc.has_clinical),
          has_questionnaire: Boolean(lc.has_questionnaire),
          pendingSync: true
        });
      }
    });

    const merged = Array.from(byId.values()).sort((a, b) =>
      String(b.created_at || '').localeCompare(String(a.created_at || ''))
    );

    const prevSig = state.lastRenderedSignature;
    const nextSig = computeCodesSignature(merged);
    state.codes = merged;
    saveCachedCodesForCenter(state.activeCenter, merged);
    pruneCompletedNotes(merged);
    return prevSig !== nextSig;
  }

  async function retryPendingSyncCodes() {
    const pending = state.codes.filter((c) => c.pendingSync);
    for (const item of pending) {
      try {
        await apiPost({
          action: 'register_code',
          study_id: item.study_id,
          centro_nome: state.activeCenter,
          created_at: item.created_at
        });
        item.pendingSync = false;
      } catch (_) {
        // Ritenterà al prossimo aggiornamento
      }
    }
    if (pending.length > 0) {
      saveCachedCodesForCenter(state.activeCenter, state.codes);
    }
  }

  async function syncDashboardStatus(options = {}) {
    const silent = Boolean(options && options.silent);
    if (!state.activeCenter || state.isSyncing) return;

    state.isSyncing = true;
    const requestedCenter = state.activeCenter;
    if (!silent) {
      el.refreshStatusBtn.disabled = true;
      el.dashboardFeedback.classList.remove('is-error');
      el.lastSyncText.textContent = 'Aggiornamento stato in corso…';
    }

    try {
      await retryPendingSyncCodes();
      const data = await apiGet({ action: 'status', centro: requestedCenter });
      if (state.activeCenter !== requestedCenter) return;

      const changed = mergeBackendCodes(Array.isArray(data.codes) ? data.codes : []);
      state.isLoadingCodes = false;
      state.lastSyncTimestamp = Date.now();
      el.lastSyncText.textContent = `Aggiornamento automatico attivo · ${formatNowHHMM()}`;
      if (!silent) el.dashboardFeedback.textContent = '';

      if (!silent || changed || el.loadingCodesState.hidden === false) {
        renderDashboard();
      }
    } catch (err) {
      if (state.activeCenter !== requestedCenter) return;
      state.isLoadingCodes = false;
      if (!silent) {
        el.lastSyncText.textContent = 'Dati locali in cache (sincronizzazione non riuscita)';
        el.dashboardFeedback.classList.add('is-error');
        el.dashboardFeedback.textContent = `Impossibile aggiornare lo stato dal server: ${err.message}.`;
        renderDashboard();
      }
    } finally {
      state.isSyncing = false;
      if (!silent) el.refreshStatusBtn.disabled = false;
    }
  }

  function renderDashboard() {
    el.kpiTotal.textContent = String(state.codes.length);
    el.kpiQuest.textContent = String(state.codes.filter((c) => c.has_questionnaire).length);
    el.kpiClin.textContent = String(state.codes.filter((c) => c.has_clinical).length);

    const filtered = state.codes.filter((c) => {
      if (state.filter === 'pending') return !(c.has_clinical && c.has_questionnaire);
      if (state.filter === 'done') return c.has_clinical && c.has_questionnaire;
      return true;
    });

    const dailySeqMap = computeDailySequenceMap(state.codes);
    const notesMap = getLocalNotesMap();
    el.codesTableBody.innerHTML = '';

    const showLoading = state.isLoadingCodes && state.codes.length === 0;
    el.loadingCodesState.hidden = !showLoading;
    el.emptyCodesState.hidden = showLoading || filtered.length > 0;

    filtered.forEach((item) => {
      const tr = document.createElement('tr');

      // Col 1: Progressivo giornaliero + Codice + orario
      const th = document.createElement('th');
      th.scope = 'row';
      const codeDiv = document.createElement('div');
      codeDiv.className = 'code-id mono tabular-nums';

      const seqNum = dailySeqMap.get(item.study_id);
      if (seqNum) {
        const seqBadge = document.createElement('span');
        seqBadge.className = 'daily-seq tabular-nums';
        seqBadge.title = 'Progressivo giornaliero del centro';
        seqBadge.textContent = String(seqNum);
        codeDiv.appendChild(seqBadge);
      }

      const codeText = document.createElement('span');
      codeText.textContent = item.study_id;
      codeDiv.appendChild(codeText);

      if (item.pendingSync) {
        const syncSpan = document.createElement('span');
        syncSpan.className = 'sync-dot';
        syncSpan.textContent = 'in sincronizzazione';
        codeDiv.appendChild(syncSpan);
      }
      const timeDiv = document.createElement('div');
      timeDiv.className = 'code-time tabular-nums';
      timeDiv.textContent = formatCreatedTime(item.created_at);
      th.append(codeDiv, timeDiv);

      // Col 2: Stato Questionario
      const tdQuest = document.createElement('td');
      const qBadge = document.createElement('span');
      qBadge.className = `status-badge ${item.has_questionnaire ? 'status-done' : 'status-pending'}`;
      qBadge.textContent = item.has_questionnaire ? 'Inviato' : 'Da compilare';
      tdQuest.appendChild(qBadge);

      // Col 3: Stato Scheda Clinica
      const tdClin = document.createElement('td');
      const cBadge = document.createElement('span');
      cBadge.className = `status-badge ${item.has_clinical ? 'status-done' : 'status-pending'}`;
      cBadge.textContent = item.has_clinical ? 'Inviata' : 'Da compilare';
      tdClin.appendChild(cBadge);

      // Col 4: Note locali con guard PII
      const tdNote = document.createElement('td');
      tdNote.className = 'note-cell';
      const noteInput = document.createElement('input');
      noteInput.type = 'text';
      noteInput.className = 'note-input';
      noteInput.maxLength = 80;
      noteInput.dataset.noteStudyId = item.study_id;
      noteInput.setAttribute('aria-label', `Promemoria locale per ${item.study_id}`);
      noteInput.placeholder = 'Es. Slot 1 – 09:30';
      noteInput.value = notesMap[item.study_id] || '';

      const errState = state.noteErrors[item.study_id];
      if (errState?.severity === 'block') noteInput.classList.add('is-block');
      else if (errState?.severity === 'warn') noteInput.classList.add('is-warn');

      tdNote.appendChild(noteInput);
      if (errState?.msg) {
        const fb = document.createElement('div');
        fb.className = `note-feedback ${errState.severity === 'block' ? 'is-block' : 'is-warn'}`;
        fb.textContent = errState.msg;
        tdNote.appendChild(fb);
      }

      // Col 5: Azioni
      const tdAct = document.createElement('td');
      tdAct.className = 'cell-actions';
      const actWrap = document.createElement('div');
      actWrap.className = 'row-actions';

      const qrBtn = document.createElement('button');
      qrBtn.type = 'button';
      qrBtn.className = 'btn btn-secondary btn-sm';
      qrBtn.dataset.openQr = item.study_id;
      qrBtn.textContent = 'Link questionario';

      const clinBtn = document.createElement('button');
      clinBtn.type = 'button';
      clinBtn.className = 'btn btn-secondary btn-sm';
      clinBtn.dataset.openClinical = item.study_id;
      clinBtn.textContent = 'Scheda clinica';

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'btn btn-danger-ghost btn-sm';
      delBtn.dataset.deleteCode = item.study_id;
      delBtn.textContent = 'Elimina paziente';

      actWrap.append(qrBtn, clinBtn, delBtn);
      tdAct.appendChild(actWrap);

      tr.append(th, tdQuest, tdClin, tdNote, tdAct);
      el.codesTableBody.appendChild(tr);
    });

    state.lastRenderedSignature = computeCodesSignature(state.codes);
  }

  function enterDashboardForActiveCenter() {
    state.filter = 'all';
    document.querySelectorAll('.filter-btn').forEach((b) => {
      b.classList.toggle('is-active', b.dataset.filter === 'all');
    });
    state.codes = getCachedCodesForCenter(state.activeCenter);
    state.isLoadingCodes = state.codes.length === 0;
    state.lastRenderedSignature = '';
    pruneCompletedNotes(state.codes);
    renderDashboard();
    switchView('dashboard');
    syncDashboardStatus({ silent: false });
  }

  el.newCodeBtn.addEventListener('click', async () => {
    if (!state.activeCenter) {
      switchView('center');
      loadCentersFromBackend();
      return;
    }
    const studyId = generateStudyToken();
    const createdAt = new Date().toISOString();

    const newItem = {
      study_id: studyId,
      created_at: createdAt,
      has_clinical: false,
      has_questionnaire: false,
      pendingSync: true
    };

    state.codes.unshift(newItem);
    state.isLoadingCodes = false;
    saveCachedCodesForCenter(state.activeCenter, state.codes);
    renderDashboard();

    el.dashboardFeedback.classList.remove('is-error');
    el.dashboardFeedback.textContent = `Codice ${studyId} generato.`;

    try {
      await apiPost({
        action: 'register_code',
        study_id: studyId,
        centro_nome: state.activeCenter,
        created_at: createdAt
      });
      newItem.pendingSync = false;
      saveCachedCodesForCenter(state.activeCenter, state.codes);
      renderDashboard();
    } catch (_) {
      el.dashboardFeedback.textContent = `Codice ${studyId} salvato localmente; verrà sincronizzato al prossimo aggiornamento.`;
    }
  });

  el.refreshStatusBtn.addEventListener('click', () => syncDashboardStatus({ silent: false }));

  // Sincronizzazione immediata al ritorno sulla scheda / finestra (con cooldown 2.5s)
  function triggerFocusSync() {
    if (!canRunAutoSync()) return;
    if (Date.now() - state.lastSyncTimestamp < FOCUS_SYNC_COOLDOWN_MS) return;
    syncDashboardStatus({ silent: true });
  }

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') triggerFocusSync();
  });
  window.addEventListener('focus', triggerFocusSync);

  el.clearLocalNotesBtn.addEventListener('click', () => {
    clearCenterLocalNotes();
    renderDashboard();
    el.dashboardFeedback.classList.remove('is-error');
    el.dashboardFeedback.textContent = 'Note locali rimosse da questo browser.';
  });

  document.querySelectorAll('.filter-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.filter = btn.dataset.filter;
      document.querySelectorAll('.filter-btn').forEach((b) => {
        b.classList.toggle('is-active', b.dataset.filter === state.filter);
      });
      renderDashboard();
    });
  });

  el.codesTableBody.addEventListener('click', (e) => {
    const qrBtn = e.target.closest('[data-open-qr]');
    if (qrBtn) {
      openQrDialog(qrBtn.dataset.openQr);
      return;
    }
    const clinBtn = e.target.closest('[data-open-clinical]');
    if (clinBtn) {
      openClinicalViewForCode(clinBtn.dataset.openClinical);
      return;
    }
    const delBtn = e.target.closest('[data-delete-code]');
    if (delBtn) {
      openDeleteConfirmDialog(delBtn.dataset.deleteCode);
    }
  });

  function openDeleteConfirmDialog(studyId) {
    state.pendingDeleteStudyId = studyId;
    el.deleteTargetCode.textContent = studyId;
    el.deleteDialogFeedback.textContent = '';
    el.confirmDeleteBtn.disabled = false;
    el.deleteConfirmDialog.showModal();
  }

  el.confirmDeleteBtn.addEventListener('click', async () => {
    const studyId = state.pendingDeleteStudyId;
    if (!studyId || !state.activeCenter) return;

    const existing = state.codes.find((c) => c.study_id === studyId);
    const localOnly = Boolean(existing && existing.pendingSync);

    el.confirmDeleteBtn.disabled = true;
    el.deleteDialogFeedback.textContent = '';

    try {
      if (!localOnly) {
        await apiPost({
          action: 'delete_code',
          study_id: studyId,
          centro_nome: state.activeCenter
        });
      }
      state.codes = state.codes.filter((c) => c.study_id !== studyId);
      saveCachedCodesForCenter(state.activeCenter, state.codes);
      deleteLocalNote(studyId);
      delete state.noteErrors[studyId];
      state.pendingDeleteStudyId = '';
      await closeDialogSmooth(el.deleteConfirmDialog);
      renderDashboard();
      el.dashboardFeedback.classList.remove('is-error');
      el.dashboardFeedback.textContent = `Codice ${studyId} eliminato.`;
    } catch (err) {
      el.deleteDialogFeedback.textContent = `Impossibile eliminare il codice: ${err.message}.`;
    } finally {
      el.confirmDeleteBtn.disabled = false;
    }
  });

  el.codesTableBody.addEventListener('change', (e) => {
    const input = e.target.closest('[data-note-study-id]');
    if (!input) return;
    const sid = input.dataset.noteStudyId;
    const val = input.value;
    const pii = window.SaturnNLP.detectPiiInMemo(val);

    if (pii.severity === 'block') {
      state.noteErrors[sid] = {
        severity: 'block',
        msg: `Bloccato: ${pii.reasons.join('; ')}. Non inserire dati identificativi.`
      };
      deleteLocalNote(sid);
    } else if (pii.severity === 'warn') {
      state.noteErrors[sid] = {
        severity: 'warn',
        msg: pii.reasons[0]
      };
      setLocalNote(sid, val);
    } else {
      delete state.noteErrors[sid];
      setLocalNote(sid, val);
    }
    renderDashboard();
  });

  /* =========================================================================
   * VISTA 2: SCHEDA CLINICA & NLP LOCALE
   * ======================================================================= */

  function hideProxyReviewBanner() {
    el.proxyReviewBanner.hidden = true;
    el.proxyReviewDetail.textContent = '';
    document.querySelectorAll('[data-comorb-wrap]').forEach((node) => {
      node.classList.remove('is-proxy-flagged');
    });
  }

  function showProxyReviewBanner(proxyList) {
    hideProxyReviewBanner();
    if (!Array.isArray(proxyList) || proxyList.length === 0) return;

    const itemsText = proxyList.map((p) => `${p.label} (da «${p.matchedTerm}»)`);
    el.proxyReviewDetail.textContent =
      `Le seguenti comorbidità sono state precompilate tramite proxy terapeutico: ${itemsText.join('; ')}. Verificare prima del salvataggio.`;
    el.proxyReviewBanner.hidden = false;

    proxyList.forEach((p) => {
      const wrap = document.querySelector(`[data-comorb-wrap="${p.key}"]`);
      if (wrap) wrap.classList.add('is-proxy-flagged');
    });
  }

  const DRUG_CLASS_OPTIONS = [
    { value: 'Benzodiazepine', label: 'Benzodiazepine' },
    { value: 'Z-drugs', label: 'Z-drugs' },
    { value: 'Antidepressivi sedativi a basso dosaggio', label: 'Antidepressivi sedativi a basso dosaggio' },
    { value: "Antagonisti dei recettori dell'orexina (DORA)", label: "Antagonisti dei recettori dell'orexina (DORA)" },
    { value: 'Melatonina RP', label: 'Melatonina' },
    { value: 'Altri off-label', label: 'Altri off-label' }
  ];

  let medRowSeq = 0;

  function createMedRowElement(index, data = {}) {
    medRowSeq += 1;
    const uid = medRowSeq;
    const card = document.createElement('div');
    card.className = 'med-row-card';
    card.dataset.medRow = '1';

    const head = document.createElement('div');
    head.className = 'med-row-head';

    const titleWrap = document.createElement('div');
    titleWrap.style.display = 'inline-flex';
    titleWrap.style.alignItems = 'center';
    titleWrap.style.gap = '8px';

    const title = document.createElement('span');
    title.className = 'med-row-title';
    title.textContent = `Farmaco ${index + 1}`;
    titleWrap.appendChild(title);

    if (data.ambiguous) {
      const amb = document.createElement('span');
      amb.className = 'med-row-ambiguous';
      amb.textContent = 'Verificare indicazione per insonnia';
      titleWrap.appendChild(amb);
    }

    const removeBtn = document.createElement('button');
    removeBtn.type = 'button';
    removeBtn.className = 'btn btn-danger-ghost btn-sm';
    removeBtn.dataset.removeMedRow = '1';
    removeBtn.textContent = 'Rimuovi';

    head.append(titleWrap, removeBtn);

    const grid = document.createElement('div');
    grid.className = 'form-grid-3';

    // 1. Classe farmaco (obbligatoria)
    const classField = document.createElement('div');
    classField.className = 'field';
    const classId = `medClass_${uid}`;
    const classErrId = `medClassErr_${uid}`;
    const classLabel = document.createElement('label');
    classLabel.htmlFor = classId;
    classLabel.textContent = 'Classe farmaco *';

    const classSelect = document.createElement('select');
    classSelect.id = classId;
    classSelect.required = true;
    classSelect.dataset.medClass = '1';
    classSelect.dataset.error = classErrId;

    const emptyOpt = document.createElement('option');
    emptyOpt.value = '';
    emptyOpt.textContent = 'Seleziona…';
    classSelect.appendChild(emptyOpt);

    DRUG_CLASS_OPTIONS.forEach((opt) => {
      const o = document.createElement('option');
      o.value = opt.value;
      o.textContent = opt.label;
      classSelect.appendChild(o);
    });
    classSelect.value = data.classe_farmaco || '';

    const classErr = document.createElement('div');
    classErr.id = classErrId;
    classErr.className = 'error-msg';
    classErr.textContent = 'Selezionare la classe farmacologica.';
    classField.append(classLabel, classSelect, classErr);

    // 2. Molecola (facoltativa)
    const molField = document.createElement('div');
    molField.className = 'field';
    const molId = `medMol_${uid}`;
    const molLabel = document.createElement('label');
    molLabel.htmlFor = molId;
    molLabel.textContent = 'Molecola / Principio attivo';

    const molInput = document.createElement('input');
    molInput.type = 'text';
    molInput.id = molId;
    molInput.maxLength = 80;
    molInput.placeholder = 'Es. Zolpidem, Daridorexant';
    molInput.dataset.medMolecule = '1';
    molInput.value = data.molecola || '';
    molField.append(molLabel, molInput);

    // 3. Durata terapia in mesi (obbligatoria)
    const durField = document.createElement('div');
    durField.className = 'field';
    if (data.flagDurationConfirm) durField.classList.add('field-confirm');
    const durId = `medDur_${uid}`;
    const durErrId = `medDurErr_${uid}`;
    const durLabel = document.createElement('label');
    durLabel.htmlFor = durId;
    durLabel.textContent = 'Durata terapia (mesi) *';

    const durInput = document.createElement('input');
    durInput.type = 'number';
    durInput.id = durId;
    durInput.min = '0';
    durInput.max = '600';
    durInput.required = true;
    durInput.placeholder = 'Es. 12';
    durInput.dataset.medDuration = '1';
    durInput.dataset.error = durErrId;
    durInput.value = data.durata_mesi !== undefined && data.durata_mesi !== null ? String(data.durata_mesi) : '';

    const durErr = document.createElement('div');
    durErr.id = durErrId;
    durErr.className = 'error-msg';
    durErr.textContent = 'Inserire la durata in mesi (valore ≥ 0).';
    durField.append(durLabel, durInput, durErr);

    grid.append(classField, molField, durField);
    card.append(head, grid);

    syncAria(classSelect);
    syncAria(durInput);
    return card;
  }

  function renumberMedRows() {
    const rows = el.currentMedsList.querySelectorAll('[data-med-row]');
    rows.forEach((row, idx) => {
      const title = row.querySelector('.med-row-title');
      if (title) title.textContent = `Farmaco ${idx + 1}`;
    });
  }

  function renderCurrentMeds(medsArray) {
    el.currentMedsList.innerHTML = '';
    const list = Array.isArray(medsArray) && medsArray.length > 0 ? medsArray : [{}];
    list.forEach((m, idx) => {
      el.currentMedsList.appendChild(createMedRowElement(idx, m));
    });
  }

  function collectCurrentMeds() {
    const rows = el.currentMedsList.querySelectorAll('[data-med-row]');
    const list = [];
    rows.forEach((row) => {
      const cls = row.querySelector('[data-med-class]')?.value || '';
      const molRaw = row.querySelector('[data-med-molecule]')?.value.trim() || '';
      const molClean = molRaw ? window.SaturnNLP.deidentifyText(molRaw).cleanText.slice(0, 80) : '';
      const durVal = row.querySelector('[data-med-duration]')?.value;
      list.push({
        classe_farmaco: cls,
        molecola: molClean,
        durata_mesi: durVal !== '' && durVal !== undefined ? Number(durVal) : null
      });
    });
    return list;
  }

  el.addMedBtn.addEventListener('click', () => {
    const count = el.currentMedsList.querySelectorAll('[data-med-row]').length;
    const row = createMedRowElement(count, {});
    el.currentMedsList.appendChild(row);
    row.querySelector('[data-med-class]')?.focus();
  });

  el.currentMedsList.addEventListener('click', (e) => {
    const rmBtn = e.target.closest('[data-remove-med-row]');
    if (!rmBtn) return;
    const row = rmBtn.closest('[data-med-row]');
    if (!row) return;
    const allRows = el.currentMedsList.querySelectorAll('[data-med-row]');
    if (allRows.length <= 1) {
      // Se resta un solo farmaco, svuota i campi così il clinico può rimuovere un inserimento improprio
      const cls = row.querySelector('[data-med-class]');
      const mol = row.querySelector('[data-med-molecule]');
      const dur = row.querySelector('[data-med-duration]');
      if (cls) cls.value = '';
      if (mol) mol.value = '';
      if (dur) dur.value = '';
      row.querySelector('.med-row-ambiguous')?.remove();
      row.querySelector('.field-confirm')?.classList.remove('field-confirm');
    } else {
      row.remove();
      renumberMedRows();
    }
  });

  function resetClinicalFormFields() {
    el.saturnForm.reset();
    renderCurrentMeds([]);
    el.comorbAltraPiiMsg.hidden = true;
    el.comorbAltraPiiMsg.textContent = '';
    el.submitFeedback.textContent = '';
    el.submitFeedback.classList.remove('is-error');
    hideProxyReviewBanner();
    state.insertionMode = 'Manuale';
  }

  function openClinicalViewForCode(studyId) {
    state.activeStudyId = studyId;
    const rec = state.codes.find((c) => c.study_id === studyId);

    clearRamVisitNote();
    resetClinicalFormFields();

    el.clinicalStudyId.textContent = studyId;
    const questDone = Boolean(rec && rec.has_questionnaire);
    el.clinicalQuestBadge.textContent = questDone ? 'Questionario: Inviato' : 'Questionario: Da compilare';
    el.clinicalQuestBadge.className = `status-badge ${questDone ? 'status-done' : 'status-pending'}`;

    const alreadySubmitted = Boolean(rec && rec.has_clinical);
    el.upsertNoticeBanner.hidden = !alreadySubmitted;
    el.upsertStudyId.textContent = studyId;

    switchView('clinical');
  }

  el.backToDashboardBtn.addEventListener('click', () => {
    switchView('dashboard');
    renderDashboard();
  });

  el.clinicalQrBtn.addEventListener('click', () => {
    if (state.activeStudyId) openQrDialog(state.activeStudyId);
  });

  function runLocalExtraction() {
    const raw = el.visitNoteInput.value;
    const res = window.SaturnNLP.analyzeVisitNote(raw);

    if (!res.cleanText) {
      el.nlpDiagnostics.hidden = true;
      hideProxyReviewBanner();
      return;
    }

    state.insertionMode = 'NLP_Locale';
    el.etaInput.value = res.eta !== null ? String(res.eta) : '';
    el.sessoSelect.value = res.sesso || '';
    el.neuroSelect.value = res.categoria_neurologica || '';

    el.comorbIpt.checked = Boolean(res.comorb_ipertensione);
    el.comorbDisl.checked = Boolean(res.comorb_dislipidemia);
    el.comorbDiab.checked = Boolean(res.comorb_diabete);
    el.comorbObes.checked = Boolean(res.comorb_obesita);
    el.comorbRenale.checked = Boolean(res.comorb_insufficienza_renale);
    el.comorbTiroide.checked = Boolean(res.comorb_tiroide);
    el.comorbCad.checked = Boolean(res.comorb_cardiopatia_ischemica);
    el.comorbHf.checked = Boolean(res.comorb_insufficienza_cardiaca);
    el.comorbValv.checked = Boolean(res.comorb_valvulopatia);
    el.comorbAritmie.checked = Boolean(res.comorb_aritmie);
    el.comorbPad.checked = Boolean(res.comorb_vasculopatia_periferica);

    el.sonnoRls.checked = Boolean(res.sonno_rls);
    el.sonnoAltroMov.checked = Boolean(res.sonno_altro_movimento);
    el.sonnoCircadiano.checked = Boolean(res.sonno_ritmo_circadiano);
    el.sonnoRespiratorio.checked = Boolean(res.sonno_respiratorio);
    el.sonnoIpersonnia.checked = Boolean(res.sonno_ipersonnia_centrale);
    el.sonnoRbd.checked = Boolean(res.sonno_rbd);
    el.sonnoParasonniaRem.checked = Boolean(res.sonno_parasonnia_rem);
    el.sonnoParasonniaNrem.checked = Boolean(res.sonno_parasonnia_nrem);

    const extractedMeds =
      Array.isArray(res.farmaci_insonnia) && res.farmaci_insonnia.length > 0
        ? res.farmaci_insonnia.map((m) => ({
            classe_farmaco: m.classe_farmaco,
            molecola: m.molecola,
            durata_mesi: m.durata_mesi,
            ambiguous: Boolean(m.ambiguous),
            flagDurationConfirm: m.durata_mesi === null
          }))
        : [
            {
              classe_farmaco: res.classe_farmaco || '',
              molecola: res.molecola || '',
              durata_mesi: res.durata_mesi,
              flagDurationConfirm: res.durata_mesi === null
            }
          ];
    renderCurrentMeds(extractedMeds);

    // Trattamenti precedenti per l'insonnia
    const prevClasses = Array.isArray(res.trattamenti_precedenti_classi)
      ? res.trattamenti_precedenti_classi
      : [];
    el.prevCountInput.value = res.trattamenti_precedenti_n > 0 ? String(res.trattamenti_precedenti_n) : '';
    el.prevMoleculesInput.value = res.trattamenti_precedenti_molecole || '';
    document.querySelectorAll('[data-prev-class]').forEach((cb) => {
      cb.checked = prevClasses.includes(cb.dataset.prevClass);
    });

    // Banner dedicato se almeno una comorbidità è dedotta da proxy farmacologico
    showProxyReviewBanner(res.diagnostics.proxyInferred || []);

    el.piiBadge.textContent = `${res.piiStrippedCount} identificativi rimossi`;
    el.drugBadge.textContent = res.molecola
      ? (res.diagnostics.drugMatchType && res.diagnostics.drugMatchType !== 'exact'
        ? `Farmaco: ${res.molecola} (${res.diagnostics.drugMatchType})`
        : `Farmaco: ${res.molecola}`)
      : 'Farmaco: non rilevato';

    el.warningsList.innerHTML = '';
    res.warnings.forEach((w) => {
      const div = document.createElement('div');
      div.textContent = `• ${w}`;
      el.warningsList.appendChild(div);
    });

    el.comorbEvidenceList.innerHTML = '';
    (res.diagnostics.comorbEvidence || []).forEach((ev) => {
      const span = document.createElement('span');
      span.className = 'evidence-tag';
      span.textContent = ev;
      el.comorbEvidenceList.appendChild(span);
    });

    el.cleanTextPreview.textContent = res.cleanText;
    el.nlpDiagnostics.hidden = false;
  }

  let debounceTimer;
  el.visitNoteInput.addEventListener('input', () => {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(runLocalExtraction, 180);
  });

  el.clearVisitNoteBtn.addEventListener('click', () => {
    clearRamVisitNote();
  });

  document.querySelectorAll('[data-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      el.visitNoteInput.value = SAMPLE_NOTES[btn.dataset.preset] || '';
      runLocalExtraction();
    });
  });

  el.resetClinicalBtn.addEventListener('click', () => {
    clearRamVisitNote();
    resetClinicalFormFields();
  });

  // Controllo PII live sul campo "Altra patologia"
  el.comorbAltraInput.addEventListener('change', () => {
    const val = el.comorbAltraInput.value.trim();
    if (!val) {
      el.comorbAltraPiiMsg.hidden = true;
      return;
    }
    const pii = window.SaturnNLP.detectPiiInMemo(val);
    if (pii.severity === 'block') {
      el.comorbAltraPiiMsg.className = 'field-inline-msg is-block';
      el.comorbAltraPiiMsg.textContent = `Attenzione: ${pii.reasons.join('; ')}. Rimuovere i dati identificativi prima dell’invio.`;
      el.comorbAltraPiiMsg.hidden = false;
    } else if (pii.severity === 'warn') {
      el.comorbAltraPiiMsg.className = 'field-inline-msg is-warn';
      el.comorbAltraPiiMsg.textContent = 'Verificare di aver inserito solo denominazioni cliniche senza nomi propri.';
      el.comorbAltraPiiMsg.hidden = false;
    } else {
      el.comorbAltraPiiMsg.hidden = true;
    }
  });

  [el.saveClinicalBtn, el.saveAndQrBtn].forEach((btn) => {
    btn.addEventListener('click', () => {
      state.submitNextAction = btn.dataset.next || 'dashboard';
    });
  });

  el.saturnForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    el.submitFeedback.classList.remove('is-error');

    if (!el.saturnForm.checkValidity()) {
      el.saturnForm.reportValidity();
      const firstInvalid = el.saturnForm.querySelector(':invalid');
      if (firstInvalid) firstInvalid.focus();
      return;
    }

    const altraRaw = el.comorbAltraInput.value.trim();
    const altraPii = window.SaturnNLP.detectPiiInMemo(altraRaw);
    if (altraPii.severity === 'block') {
      el.comorbAltraPiiMsg.className = 'field-inline-msg is-block';
      el.comorbAltraPiiMsg.textContent = `Invio bloccato: ${altraPii.reasons.join('; ')}.`;
      el.comorbAltraPiiMsg.hidden = false;
      el.comorbAltraInput.focus();
      return;
    }
    const altraClean = altraRaw ? window.SaturnNLP.deidentifyText(altraRaw).cleanText.slice(0, 120) : '';

    if (!state.activeCenter) {
      el.submitFeedback.classList.add('is-error');
      el.submitFeedback.textContent = 'Selezionare prima un centro di raccolta.';
      switchView('center');
      loadCentersFromBackend();
      return;
    }

    const prevClassesSelected = Array.from(document.querySelectorAll('[data-prev-class]:checked')).map(
      (cb) => cb.dataset.prevClass
    );
    const prevMolRaw = el.prevMoleculesInput.value.trim();
    const prevMolClean = prevMolRaw ? window.SaturnNLP.deidentifyText(prevMolRaw).cleanText.slice(0, 160) : '';
    const prevCountVal = el.prevCountInput.value !== '' ? Number(el.prevCountInput.value) : 0;

    const currentMeds = collectCurrentMeds();
    const primaryMed = currentMeds[0] || { classe_farmaco: '', molecola: '', durata_mesi: '' };

    const studyId = state.activeStudyId || generateStudyToken();
    const neuroSelected = el.neuroSelect.value;
    const payload = {
      action: 'submit_clinical',
      study_id: studyId,
      centro_nome: state.activeCenter,
      centro_anonimo: state.activeCenter,
      eta: Number(el.etaInput.value),
      sesso: el.sessoSelect.value,
      categoria_neurologica: neuroSelected,
      macro_categoria_neurologica: window.SaturnNLP.getNeuroMacroCategory(neuroSelected),
      comorb_ipertensione: el.comorbIpt.checked,
      comorb_dislipidemia: el.comorbDisl.checked,
      comorb_diabete: el.comorbDiab.checked,
      comorb_obesita: el.comorbObes.checked,
      comorb_insufficienza_renale: el.comorbRenale.checked,
      comorb_tiroide: el.comorbTiroide.checked,
      comorb_cardiopatia_ischemica: el.comorbCad.checked,
      comorb_insufficienza_cardiaca: el.comorbHf.checked,
      comorb_valvulopatia: el.comorbValv.checked,
      comorb_aritmie: el.comorbAritmie.checked,
      comorb_vasculopatia_periferica: el.comorbPad.checked,
      comorb_altra: altraClean,
      sonno_rls: el.sonnoRls.checked,
      sonno_altro_movimento: el.sonnoAltroMov.checked,
      sonno_ritmo_circadiano: el.sonnoCircadiano.checked,
      sonno_respiratorio: el.sonnoRespiratorio.checked,
      sonno_ipersonnia_centrale: el.sonnoIpersonnia.checked,
      sonno_rbd: el.sonnoRbd.checked,
      sonno_parasonnia_rem: el.sonnoParasonniaRem.checked,
      sonno_parasonnia_nrem: el.sonnoParasonniaNrem.checked,
      classe_farmaco: primaryMed.classe_farmaco,
      molecola: primaryMed.molecola,
      durata_mesi: primaryMed.durata_mesi,
      farmaci_insonnia: currentMeds,
      trattamenti_precedenti_n: prevCountVal,
      trattamenti_precedenti_classi: prevClassesSelected.join('; '),
      trattamenti_precedenti_molecole: prevMolClean,
      modalita_inserimento: state.insertionMode
    };

    el.saveClinicalBtn.disabled = true;
    el.saveAndQrBtn.disabled = true;
    el.submitFeedback.textContent = 'Registrazione della scheda anonima in corso…';

    try {
      const res = await apiPost(payload);
      let rec = state.codes.find((c) => c.study_id === studyId);
      if (!rec) {
        rec = {
          study_id: studyId,
          created_at: new Date().toISOString(),
          has_clinical: true,
          has_questionnaire: false,
          pendingSync: false
        };
        state.codes.unshift(rec);
      } else {
        rec.has_clinical = true;
        rec.pendingSync = false;
      }
      saveCachedCodesForCenter(state.activeCenter, state.codes);
      pruneCompletedNotes(state.codes);

      clearRamVisitNote();
      resetClinicalFormFields();

      const nextAction = state.submitNextAction;
      el.dashboardFeedback.classList.remove('is-error');
      el.dashboardFeedback.textContent = res.updated
        ? `Scheda clinica aggiornata per ${studyId}.`
        : `Scheda clinica registrata per ${studyId}.`;

      switchView('dashboard');
      renderDashboard();

      if (nextAction === 'qr') {
        openQrDialog(studyId);
      }
    } catch (err) {
      el.submitFeedback.classList.add('is-error');
      el.submitFeedback.textContent = `Errore durante il salvataggio: ${err.message}. Riprovare.`;
    } finally {
      el.saveClinicalBtn.disabled = false;
      el.saveAndQrBtn.disabled = false;
    }
  });

  /* =========================================================================
   * DIALOG QR PAZIENTE (Offline SVG)
   * ======================================================================= */

  function openQrDialog(studyId) {
    const targetUrl = `${FORM_PREFILL_BASE}${encodeURIComponent(studyId)}`;
    el.qrTokenText.textContent = studyId;
    el.qrUrlInput.value = targetUrl;
    el.openQrUrlLink.href = targetUrl;

    const qr = window.qrcode(0, 'M');
    qr.addData(targetUrl);
    qr.make();
    el.qrCanvasBox.innerHTML = qr.createSvgTag({ cellSize: 5, margin: 2, scalable: false });

    el.qrDialog.showModal();
  }

  el.copyQrUrlBtn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(el.qrUrlInput.value);
      el.copyQrUrlBtn.textContent = 'Copiato';
      setTimeout(() => {
        el.copyQrUrlBtn.textContent = 'Copia link';
      }, 1400);
    } catch (_) {
      el.qrUrlInput.select();
    }
  });

  /* =========================================================================
   * AVVIO APPLICAZIONE
   * ======================================================================= */

  function init() {
    renderCurrentMeds([]);
    document.querySelectorAll('input, select, textarea').forEach((node) => syncAria(node));
    const savedCenter = readJsonStorage(KEY_ACTIVE_CENTER, '');
    if (savedCenter && typeof savedCenter === 'string') {
      state.activeCenter = savedCenter;
      enterDashboardForActiveCenter();
    } else {
      applyViewDOM('center');
      loadCentersFromBackend();
    }
  }

  init();
})();
