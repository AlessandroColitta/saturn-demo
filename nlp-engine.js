/**
 * SATURN Browser-Local Clinical NLP Engine (Soluzione 1)
 * - 100% client-side deterministic extraction (0 server calls, < 50 ms)
 * - Italian De-identifier (CF, DOB -> Age, email, phone, Sig./Sig.ra headers)
 * - Italian AIFA/ATC Insomnia Drug Dictionary + Levenshtein Fuzzy Matching
 * - Italian NegEx (~60 pre/post negation & family-history triggers)
 * - 4 Cardio-metabolic Comorbidities + Therapeutic Proxies
 * - Neurological Macro-Category Classifier + Temporal Duration Parser
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.SaturnNLP = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const SATURN_DRUG_CLASSES = {
    BZD: 'Benzodiazepine',
    ZD: 'Z-drugs',
    AD: 'Antidepressivi sedativi a basso dosaggio',
    DORA: "Antagonisti dei recettori dell'orexina (DORA)",
    MEL: 'Melatonina RP',
    OFF: 'Antipsicotici / altri off-label'
  };

  // Dizionario compatto AIFA/ATC (principi attivi + principali nomi commerciali italiani)
  const DRUG_DICTIONARY = [
    // --- DORA (N05CM / N05CH) ---
    { term: 'daridorexant', molecule: 'Daridorexant', cls: SATURN_DRUG_CLASSES.DORA, atc: 'N05CM' },
    { term: 'quviviq', molecule: 'Daridorexant', cls: SATURN_DRUG_CLASSES.DORA, atc: 'N05CM' },
    { term: 'lemborexant', molecule: 'Lemborexant', cls: SATURN_DRUG_CLASSES.DORA, atc: 'N05CM' },
    { term: 'dayvigo', molecule: 'Lemborexant', cls: SATURN_DRUG_CLASSES.DORA, atc: 'N05CM' },
    { term: 'suvorexant', molecule: 'Suvorexant', cls: SATURN_DRUG_CLASSES.DORA, atc: 'N05CM' },

    // --- Z-DRUGS (N05CF) ---
    { term: 'zolpidem', molecule: 'Zolpidem', cls: SATURN_DRUG_CLASSES.ZD, atc: 'N05CF02' },
    { term: 'stilnox', molecule: 'Zolpidem', cls: SATURN_DRUG_CLASSES.ZD, atc: 'N05CF02' },
    { term: 'zolpeduar', molecule: 'Zolpidem', cls: SATURN_DRUG_CLASSES.ZD, atc: 'N05CF02' },
    { term: 'edluar', molecule: 'Zolpidem', cls: SATURN_DRUG_CLASSES.ZD, atc: 'N05CF02' },
    { term: 'sonirem', molecule: 'Zolpidem', cls: SATURN_DRUG_CLASSES.ZD, atc: 'N05CF02' },
    { term: 'niotal', molecule: 'Zolpidem', cls: SATURN_DRUG_CLASSES.ZD, atc: 'N05CF02' },
    { term: 'nottem', molecule: 'Zolpidem', cls: SATURN_DRUG_CLASSES.ZD, atc: 'N05CF02' },
    { term: 'zolnox', molecule: 'Zolpidem', cls: SATURN_DRUG_CLASSES.ZD, atc: 'N05CF02' },
    { term: 'zopiclone', molecule: 'Zopiclone', cls: SATURN_DRUG_CLASSES.ZD, atc: 'N05CF01' },
    { term: 'imovane', molecule: 'Zopiclone', cls: SATURN_DRUG_CLASSES.ZD, atc: 'N05CF01' },
    { term: 'eszopiclone', molecule: 'Eszopiclone', cls: SATURN_DRUG_CLASSES.ZD, atc: 'N05CF04' },
    { term: 'esnoxiben', molecule: 'Eszopiclone', cls: SATURN_DRUG_CLASSES.ZD, atc: 'N05CF04' },
    { term: 'lunesta', molecule: 'Eszopiclone', cls: SATURN_DRUG_CLASSES.ZD, atc: 'N05CF04' },
    { term: 'zaleplon', molecule: 'Zaleplon', cls: SATURN_DRUG_CLASSES.ZD, atc: 'N05CF03' },
    { term: 'sonata', molecule: 'Zaleplon', cls: SATURN_DRUG_CLASSES.ZD, atc: 'N05CF03' },

    // --- BENZODIAZEPINE (N05CD / N05BA) ---
    { term: 'lormetazepam', molecule: 'Lormetazepam', cls: SATURN_DRUG_CLASSES.BZD, atc: 'N05CD06' },
    { term: 'minias', molecule: 'Lormetazepam', cls: SATURN_DRUG_CLASSES.BZD, atc: 'N05CD06' },
    { term: 'noctamid', molecule: 'Lormetazepam', cls: SATURN_DRUG_CLASSES.BZD, atc: 'N05CD06' },
    { term: 'luzul', molecule: 'Lormetazepam', cls: SATURN_DRUG_CLASSES.BZD, atc: 'N05CD06' },
    { term: 'axilium', molecule: 'Lormetazepam', cls: SATURN_DRUG_CLASSES.BZD, atc: 'N05CD06' },
    { term: 'ipnolor', molecule: 'Lormetazepam', cls: SATURN_DRUG_CLASSES.BZD, atc: 'N05CD06' },
    { term: 'mexylor', molecule: 'Lormetazepam', cls: SATURN_DRUG_CLASSES.BZD, atc: 'N05CD06' },
    { term: 'brotizolam', molecule: 'Brotizolam', cls: SATURN_DRUG_CLASSES.BZD, atc: 'N05CD09' },
    { term: 'lendormin', molecule: 'Brotizolam', cls: SATURN_DRUG_CLASSES.BZD, atc: 'N05CD09' },
    { term: 'triazolam', molecule: 'Triazolam', cls: SATURN_DRUG_CLASSES.BZD, atc: 'N05CD05' },
    { term: 'halcion', molecule: 'Triazolam', cls: SATURN_DRUG_CLASSES.BZD, atc: 'N05CD05' },
    { term: 'songar', molecule: 'Triazolam', cls: SATURN_DRUG_CLASSES.BZD, atc: 'N05CD05' },
    { term: 'flurazepam', molecule: 'Flurazepam', cls: SATURN_DRUG_CLASSES.BZD, atc: 'N05CD01' },
    { term: 'dalmadorm', molecule: 'Flurazepam', cls: SATURN_DRUG_CLASSES.BZD, atc: 'N05CD01' },
    { term: 'felison', molecule: 'Flurazepam', cls: SATURN_DRUG_CLASSES.BZD, atc: 'N05CD01' },
    { term: 'valdorm', molecule: 'Flurazepam', cls: SATURN_DRUG_CLASSES.BZD, atc: 'N05CD01' },
    { term: 'flunox', molecule: 'Flurazepam', cls: SATURN_DRUG_CLASSES.BZD, atc: 'N05CD01' },
    { term: 'remdue', molecule: 'Flurazepam', cls: SATURN_DRUG_CLASSES.BZD, atc: 'N05CD01' },
    { term: 'estazolam', molecule: 'Estazolam', cls: SATURN_DRUG_CLASSES.BZD, atc: 'N05CD04' },
    { term: 'esilgan', molecule: 'Estazolam', cls: SATURN_DRUG_CLASSES.BZD, atc: 'N05CD04' },
    { term: 'temazepam', molecule: 'Temazepam', cls: SATURN_DRUG_CLASSES.BZD, atc: 'N05CD07' },
    { term: 'normison', molecule: 'Temazepam', cls: SATURN_DRUG_CLASSES.BZD, atc: 'N05CD07' },
    { term: 'nitrazepam', molecule: 'Nitrazepam', cls: SATURN_DRUG_CLASSES.BZD, atc: 'N05CD02' },
    { term: 'mogadon', molecule: 'Nitrazepam', cls: SATURN_DRUG_CLASSES.BZD, atc: 'N05CD02' },
    { term: 'flunitrazepam', molecule: 'Flunitrazepam', cls: SATURN_DRUG_CLASSES.BZD, atc: 'N05CD03' },
    { term: 'roipnol', molecule: 'Flunitrazepam', cls: SATURN_DRUG_CLASSES.BZD, atc: 'N05CD03' },
    { term: 'lorazepam', molecule: 'Lorazepam', cls: SATURN_DRUG_CLASSES.BZD, atc: 'N05BA06' },
    { term: 'tavor', molecule: 'Lorazepam', cls: SATURN_DRUG_CLASSES.BZD, atc: 'N05BA06' },
    { term: 'control', molecule: 'Lorazepam', cls: SATURN_DRUG_CLASSES.BZD, atc: 'N05BA06' },
    { term: 'lorans', molecule: 'Lorazepam', cls: SATURN_DRUG_CLASSES.BZD, atc: 'N05BA06' },
    { term: 'ziloram', molecule: 'Lorazepam', cls: SATURN_DRUG_CLASSES.BZD, atc: 'N05BA06' },
    { term: 'delorazepam', molecule: 'Delorazepam', cls: SATURN_DRUG_CLASSES.BZD, atc: 'N05BA21' },
    { term: 'en', molecule: 'Delorazepam', cls: SATURN_DRUG_CLASSES.BZD, atc: 'N05BA21', exactOnly: true },
    { term: 'dadumir', molecule: 'Delorazepam', cls: SATURN_DRUG_CLASSES.BZD, atc: 'N05BA21' },
    { term: 'alprazolam', molecule: 'Alprazolam', cls: SATURN_DRUG_CLASSES.BZD, atc: 'N05BA12' },
    { term: 'xanax', molecule: 'Alprazolam', cls: SATURN_DRUG_CLASSES.BZD, atc: 'N05BA12' },
    { term: 'frontal', molecule: 'Alprazolam', cls: SATURN_DRUG_CLASSES.BZD, atc: 'N05BA12' },
    { term: 'valeans', molecule: 'Alprazolam', cls: SATURN_DRUG_CLASSES.BZD, atc: 'N05BA12' },
    { term: 'valium', molecule: 'Diazepam', cls: SATURN_DRUG_CLASSES.BZD, atc: 'N05BA01' },
    { term: 'diazepam', molecule: 'Diazepam', cls: SATURN_DRUG_CLASSES.BZD, atc: 'N05BA01' },
    { term: 'tranquirit', molecule: 'Diazepam', cls: SATURN_DRUG_CLASSES.BZD, atc: 'N05BA01' },
    { term: 'noan', molecule: 'Diazepam', cls: SATURN_DRUG_CLASSES.BZD, atc: 'N05BA01' },
    { term: 'ansiolin', molecule: 'Diazepam', cls: SATURN_DRUG_CLASSES.BZD, atc: 'N05BA01' },
    { term: 'vatran', molecule: 'Diazepam', cls: SATURN_DRUG_CLASSES.BZD, atc: 'N05BA01' },
    { term: 'bromazepam', molecule: 'Bromazepam', cls: SATURN_DRUG_CLASSES.BZD, atc: 'N05BA08' },
    { term: 'lexotan', molecule: 'Bromazepam', cls: SATURN_DRUG_CLASSES.BZD, atc: 'N05BA08' },
    { term: 'compendium', molecule: 'Bromazepam', cls: SATURN_DRUG_CLASSES.BZD, atc: 'N05BA08' },
    { term: 'clonazepam', molecule: 'Clonazepam', cls: SATURN_DRUG_CLASSES.BZD, atc: 'N03AE01', ambiguous: true },
    { term: 'rivotril', molecule: 'Clonazepam', cls: SATURN_DRUG_CLASSES.BZD, atc: 'N03AE01', ambiguous: true },
    { term: 'etizolam', molecule: 'Etizolam', cls: SATURN_DRUG_CLASSES.BZD, atc: 'N05BA19' },
    { term: 'depas', molecule: 'Etizolam', cls: SATURN_DRUG_CLASSES.BZD, atc: 'N05BA19' },
    { term: 'pasaden', molecule: 'Etizolam', cls: SATURN_DRUG_CLASSES.BZD, atc: 'N05BA19' },
    { term: 'clotiazepam', molecule: 'Clotiazepam', cls: SATURN_DRUG_CLASSES.BZD, atc: 'N05BA21' },
    { term: 'tienor', molecule: 'Clotiazepam', cls: SATURN_DRUG_CLASSES.BZD, atc: 'N05BA21' },
    { term: 'rizen', molecule: 'Clotiazepam', cls: SATURN_DRUG_CLASSES.BZD, atc: 'N05BA21' },
    { term: 'ketazolam', molecule: 'Ketazolam', cls: SATURN_DRUG_CLASSES.BZD, atc: 'N05BA10' },
    { term: 'anxon', molecule: 'Ketazolam', cls: SATURN_DRUG_CLASSES.BZD, atc: 'N05BA10' },
    { term: 'oxazepam', molecule: 'Oxazepam', cls: SATURN_DRUG_CLASSES.BZD, atc: 'N05BA04' },
    { term: 'limbial', molecule: 'Oxazepam', cls: SATURN_DRUG_CLASSES.BZD, atc: 'N05BA04' },
    { term: 'prazepam', molecule: 'Prazepam', cls: SATURN_DRUG_CLASSES.BZD, atc: 'N05BA11' },
    { term: 'trepidan', molecule: 'Prazepam', cls: SATURN_DRUG_CLASSES.BZD, atc: 'N05BA11' },
    { term: 'clordiazepossido', molecule: 'Clordiazepossido', cls: SATURN_DRUG_CLASSES.BZD, atc: 'N05BA02' },
    { term: 'librium', molecule: 'Clordiazepossido', cls: SATURN_DRUG_CLASSES.BZD, atc: 'N05BA02' },

    // --- ANTIDEPRESSIVI SEDATIVI A BASSO DOSAGGIO (N06A) ---
    { term: 'trazodone', molecule: 'Trazodone', cls: SATURN_DRUG_CLASSES.AD, atc: 'N06AX05' },
    { term: 'trittico', molecule: 'Trazodone', cls: SATURN_DRUG_CLASSES.AD, atc: 'N06AX05' },
    { term: 'mirtazapina', molecule: 'Mirtazapina', cls: SATURN_DRUG_CLASSES.AD, atc: 'N06AX11' },
    { term: 'remeron', molecule: 'Mirtazapina', cls: SATURN_DRUG_CLASSES.AD, atc: 'N06AX11' },
    { term: 'amitriptilina', molecule: 'Amitriptilina', cls: SATURN_DRUG_CLASSES.AD, atc: 'N06AA09', ambiguous: true },
    { term: 'laroxyl', molecule: 'Amitriptilina', cls: SATURN_DRUG_CLASSES.AD, atc: 'N06AA09', ambiguous: true },
    { term: 'adepril', molecule: 'Amitriptilina', cls: SATURN_DRUG_CLASSES.AD, atc: 'N06AA09', ambiguous: true },
    { term: 'triptizol', molecule: 'Amitriptilina', cls: SATURN_DRUG_CLASSES.AD, atc: 'N06AA09', ambiguous: true },
    { term: 'trimipramina', molecule: 'Trimipramina', cls: SATURN_DRUG_CLASSES.AD, atc: 'N06AA06' },
    { term: 'surmontil', molecule: 'Trimipramina', cls: SATURN_DRUG_CLASSES.AD, atc: 'N06AA06' },
    { term: 'doxepina', molecule: 'Doxepina', cls: SATURN_DRUG_CLASSES.AD, atc: 'N06AA12' },
    { term: 'mianserina', molecule: 'Mianserina', cls: SATURN_DRUG_CLASSES.AD, atc: 'N06AX03' },
    { term: 'lantanon', molecule: 'Mianserina', cls: SATURN_DRUG_CLASSES.AD, atc: 'N06AX03' },
    { term: 'agomelatina', molecule: 'Agomelatina', cls: SATURN_DRUG_CLASSES.AD, atc: 'N06AX22' },
    { term: 'valdoxan', molecule: 'Agomelatina', cls: SATURN_DRUG_CLASSES.AD, atc: 'N06AX22' },
    { term: 'thymanax', molecule: 'Agomelatina', cls: SATURN_DRUG_CLASSES.AD, atc: 'N06AX22' },

    // --- MELATONINA RP (N05CH) ---
    { term: 'circadin', molecule: 'Melatonina RP', cls: SATURN_DRUG_CLASSES.MEL, atc: 'N05CH01' },
    { term: 'melatonina', molecule: 'Melatonina', cls: SATURN_DRUG_CLASSES.MEL, atc: 'N05CH01' },
    { term: 'slenyto', molecule: 'Melatonina RP', cls: SATURN_DRUG_CLASSES.MEL, atc: 'N05CH01' },

    // --- ANTIPSICOTICI / ALTRI OFF-LABEL ---
    { term: 'quetiapina', molecule: 'Quetiapina', cls: SATURN_DRUG_CLASSES.OFF, atc: 'N05AH04' },
    { term: 'seroquel', molecule: 'Quetiapina', cls: SATURN_DRUG_CLASSES.OFF, atc: 'N05AH04' },
    { term: 'quepin', molecule: 'Quetiapina', cls: SATURN_DRUG_CLASSES.OFF, atc: 'N05AH04' },
    { term: 'olanzapina', molecule: 'Olanzapina', cls: SATURN_DRUG_CLASSES.OFF, atc: 'N05AH03' },
    { term: 'zyprexa', molecule: 'Olanzapina', cls: SATURN_DRUG_CLASSES.OFF, atc: 'N05AH03' },
    { term: 'clotiapina', molecule: 'Clotiapina', cls: SATURN_DRUG_CLASSES.OFF, atc: 'N05AH06' },
    { term: 'entumin', molecule: 'Clotiapina', cls: SATURN_DRUG_CLASSES.OFF, atc: 'N05AH06' },
    { term: 'promazina', molecule: 'Promazina', cls: SATURN_DRUG_CLASSES.OFF, atc: 'N05AA03' },
    { term: 'talofen', molecule: 'Promazina', cls: SATURN_DRUG_CLASSES.OFF, atc: 'N05AA03' },
    { term: 'clorpromazina', molecule: 'Clorpromazina', cls: SATURN_DRUG_CLASSES.OFF, atc: 'N05AA01' },
    { term: 'largactil', molecule: 'Clorpromazina', cls: SATURN_DRUG_CLASSES.OFF, atc: 'N05AA01' },
    { term: 'levomepromazina', molecule: 'Levomepromazina', cls: SATURN_DRUG_CLASSES.OFF, atc: 'N05AA02' },
    { term: 'nozinan', molecule: 'Levomepromazina', cls: SATURN_DRUG_CLASSES.OFF, atc: 'N05AA02' },
    { term: 'idrossizina', molecule: 'Idrossizina', cls: SATURN_DRUG_CLASSES.OFF, atc: 'N05BB01' },
    { term: 'atarax', molecule: 'Idrossizina', cls: SATURN_DRUG_CLASSES.OFF, atc: 'N05BB01' },
    { term: 'niaprazina', molecule: 'Niaprazina', cls: SATURN_DRUG_CLASSES.OFF, atc: 'N05CM16' },
    { term: 'nopron', molecule: 'Niaprazina', cls: SATURN_DRUG_CLASSES.OFF, atc: 'N05CM16' },
    { term: 'pregabalin', molecule: 'Pregabalin', cls: SATURN_DRUG_CLASSES.OFF, atc: 'N02BF02', ambiguous: true },
    { term: 'lyrica', molecule: 'Pregabalin', cls: SATURN_DRUG_CLASSES.OFF, atc: 'N02BF02', ambiguous: true },
    { term: 'gabapentin', molecule: 'Gabapentin', cls: SATURN_DRUG_CLASSES.OFF, atc: 'N02BF01', ambiguous: true },
    { term: 'neurontin', molecule: 'Gabapentin', cls: SATURN_DRUG_CLASSES.OFF, atc: 'N02BF01', ambiguous: true },
    { term: 'doxilamina', molecule: 'Doxilamina', cls: SATURN_DRUG_CLASSES.OFF, atc: 'R06AA09' },
    { term: 'difenidramina', molecule: 'Difenidramina', cls: SATURN_DRUG_CLASSES.OFF, atc: 'R06AA02' },
    { term: 'valeriana', molecule: 'Fitoterapico / Valeriana', cls: SATURN_DRUG_CLASSES.OFF, atc: 'N05CM09' },
    { term: 'dormiplant', molecule: 'Fitoterapico / Valeriana', cls: SATURN_DRUG_CLASSES.OFF, atc: 'N05CM09' }
  ];

  // Trigger NegEx adattati all'italiano clinico (~70 espressioni)
  const PRE_NEGATION_TRIGGERS = [
    'nega', 'negano', 'negato', 'negata', 'negativo per', 'negativa per', 'negativi per',
    'non presenta', 'non riferisce', 'non assume', 'non soffre di', 'non affetto da', 'non affetta da',
    'non evidenza di', 'non segni di', 'non storia di', 'non noto', 'non nota', 'non iperteso', 'non ipertesa',
    'non diabetico', 'non diabetica', 'non obeso', 'non obesa', 'non dislipidemico', 'non dislipidemica',
    'non cardiopatico', 'non cardiopatica', 'non aritmico', 'non aritmica', 'mai ictus', 'mai avuto',
    'non nefropatico', 'non nefropatica', 'non distiroideo', 'non distiroidea',
    'funzione renale nella norma', 'funzione tiroidea nella norma',
    'nessun evento', 'nessuna storia di', 'non riferisce episodi',
    'assenza di', 'in assenza di', 'privo di', 'priva di', 'esente da', 'libero da', 'libera da',
    'esclude', 'escluso', 'esclusa', 'esclusi', 'si esclude', 'senza', 'sospeso', 'sospesa', 'interrotto', 'interrotta',
    'no ', 'non '
  ];

  const POST_NEGATION_TRIGGERS = [
    'escluso', 'esclusa', 'assente', 'assenti', 'negativo', 'negativa', 'negativi',
    'non confermato', 'non confermata', 'sospeso', 'sospesa', ': no', ': assente', ': negativo', '(-)'];

  const FAMILY_HISTORY_TRIGGERS = [
    'familiarità', 'familiarita', 'anamnesi familiare', 'storia familiare',
    'madre', 'padre', 'genitori', 'genitore', 'fratello', 'sorella', 'nonno', 'nonna', 'zio', 'zia', 'figlio', 'figlia'
  ];

  const PRIOR_TREATMENT_TRIGGERS = [
    'in passato', 'precedentemente', 'in precedenza', 'pregressa terapia', 'pregresso trattamento',
    'pregresse terapie', 'precedenti terapie', 'terapie precedenti', 'già trattat', 'gia trattat',
    'aveva assunto', 'assumeva', 'ha assunto', 'ha provato', 'provato', 'provata', 'provati',
    'fallimento', 'fallita', 'inefficace', 'inefficacia', 'scarsa risposta', 'non tollerat', 'intolleranza',
    'sospeso', 'sospesa', 'sospesi', 'sospese', 'interrotto', 'interrotta', 'interrotti', 'interrotte',
    'switch da', 'passato da', 'passata da', 'sostituito', 'sostituita', 'prima assumeva', 'precedente terapia'
  ];

  const TRUE_NEVER_USED_TRIGGERS = [
    'nega', 'negano', 'negato', 'negata', 'mai assunto', 'mai assunta', 'mai provato', 'mai provata',
    'non ha mai', 'nessuna terapia precedente', 'nessun trattamento precedente', 'naive'
  ];

  const NEURO_CATEGORIES = [
    // --- 1. Cefalee ---
    {
      label: 'Emicrania',
      macro: 'Cefalee',
      specificity: 2,
      patterns: [
        /\bemicrania\b(?!\s+parossistica)/i, /\bcefalea\s+emicranica\b/i
      ],
      proxyPatterns: [
        /\berenumab\b/i, /\bfremanezumab\b/i, /\bgalcanezumab\b/i, /\beptinezumab\b/i,
        /\bsumatriptan\b/i, /\brizatriptan\b/i, /\bzolmitriptan\b/i, /\beletriptan\b/i, /\brimegepant\b/i, /\batogepant\b/i
      ]
    },
    {
      label: 'Cefalea muscolo-tensiva',
      macro: 'Cefalee',
      specificity: 2,
      patterns: [
        /\bcefalea\s+(?:di\s+tipo\s+)?tensiv[ao]\b/i, /\bcefalea\s+muscolo[\s-]*tensiv[ao]\b/i, /\bcefalea\s+miogens?\b/i
      ]
    },
    {
      label: 'Cefalea autonomico-trigeminale',
      macro: 'Cefalee',
      specificity: 2,
      patterns: [
        /\bcefalea\s+autonomico[\s-]*trigeminale\b/i, /\bcefalea\s+a\s+grappolo\b/i, /\bcluster\s+headache\b/i,
        /\bemicrania\s+parossistica\b/i, /\bsunct\b/i, /\bsuna\b/i, /\bhemicrania\s+continua\b/i, /\btacs?\b/
      ]
    },
    {
      label: 'Cefalea secondaria',
      macro: 'Cefalee',
      specificity: 2,
      patterns: [
        /\bcefalea\s+secondaria\b/i, /\bcefalea\s+da\s+abuso\b/i, /\bmoh\b/i, /\bcefalea\s+post[\s-]*traumatica\b/i,
        /\bcefalea\s+cervicogenica\b/i
      ]
    },
    {
      label: 'Cefalea non altrimenti specificata',
      macro: 'Cefalee',
      specificity: 1,
      patterns: [
        /\bcefalea\b/i, /\bmal\s+di\s+testa\b/i, /\bnevralgia\s+del\s+trigemino\b/i
      ]
    },

    // --- 2. Demenze e disturbi neurocognitivi ---
    {
      label: 'Malattia di Alzheimer',
      macro: 'Demenze e disturbi neurocognitivi',
      specificity: 2,
      patterns: [
        /\bmalattia\s+di\s+alzheimer\b/i, /\bmorbo\s+di\s+alzheimer\b/i, /\balzheimer\b/i, /\bdemenza\s+di\s+alzheimer\b/i, /\bm\.?\s*a\.?\s*d\.?\b/i
      ]
    },
    {
      label: 'Demenza a Corpi di Lewy',
      macro: 'Demenze e disturbi neurocognitivi',
      specificity: 2,
      patterns: [
        /\bdemenza\s+a\s+corpi\s+di\s+lewy\b/i, /\bcorpi\s+di\s+lewy\b/i, /\bdlb\b/i, /\blbd\b/i
      ]
    },
    {
      label: 'Demenza vascolare',
      macro: 'Demenze e disturbi neurocognitivi',
      specificity: 2,
      patterns: [
        /\bdemenza\s+vascolare\b/i, /\bdecadimento\s+cognitivo\s+vascolare\b/i, /\bdeclino\s+cognitivo\s+vascolare\b/i, /\bvad\b/i
      ]
    },
    {
      label: 'Altra demenza',
      macro: 'Demenze e disturbi neurocognitivi',
      specificity: 2,
      patterns: [
        /\bdemenza\s+frontotemporale\b/i, /\bfrontotemporale\b/i, /\bftd\b/i, /\bdemenza\s+mista\b/i,
        /\bdemenza\s+associata\s+a\s+parkinson\b/i, /\bpdd\b/i, /\bmalattia\s+di\s+pick\b/i
      ]
    },
    {
      label: 'Demenza non altrimenti specificata',
      macro: 'Demenze e disturbi neurocognitivi',
      specificity: 1,
      patterns: [
        /\bdemenza\b/i, /\bdeclino\s+cognitivo\b/i, /\bdecadimento\s+cognitivo\b/i, /\bdeterioramento\s+cognitivo\b/i,
        /\bmci\b/i, /\bmild\s+cognitive\s+impairment\b/i
      ],
      proxyPatterns: [
        /\bdonepezil\b/i, /\bmemantina\b/i, /\brivastigmina\b/i, /\bgalantamina\b/i
      ]
    },

    // --- 3. Disturbi del movimento ---
    {
      label: 'Malattia di Parkinson',
      macro: 'Disturbi del movimento',
      specificity: 2,
      patterns: [
        /\bmalattia\s+di\s+parkinson\b/i, /\bmorbo\s+di\s+parkinson\b/i, /\bparkinson\b(?!ismo)/i, /\bm\.?\s*p\.?\b/i
      ]
    },
    {
      label: 'Parkinsonismo atipico',
      macro: 'Disturbi del movimento',
      specificity: 2,
      patterns: [
        /\bparkinsonismo\s+atipico\b/i, /\batrofia\s+multisistemica\b/i, /\bmsa\b/i,
        /\bparalisi\s+sopranucleare\s+progressiva\b/i, /\bpsp\b/i,
        /\bdegenerazione\s+corticobasale\b/i, /\bcbd\b/i, /\bsindrome\s+corticobasale\b/i, /\bcbs\b/i
      ]
    },
    {
      label: 'Altro disturbo del movimento',
      macro: 'Disturbi del movimento',
      specificity: 2,
      patterns: [
        /\btremore\s+essenziale\b/i, /\bdistonia\b/i, /\bcorea\b/i, /\bhuntington\b/i, /\batassia\b/i,
        /\bparkinsonismo\s+vascolare\b/i, /\bparkinsonismo\s+secondario\b/i, /\bparkinsonismo\s+iatrogeno\b/i,
        /\bmioclono\b/i, /\btic\b/i, /\btourette\b/i
      ]
    },
    {
      label: 'Disturbo del movimento non altrimenti specificato',
      macro: 'Disturbi del movimento',
      specificity: 1,
      patterns: [
        /\bparkinsonismo\b/i, /\bdisturbo\s+del\s+movimento\b/i, /\bsindrome\s+extrapiramidale\b/i
      ],
      proxyPatterns: [
        /\blevodopa\b/i, /\bmadopar\b/i, /\bsinemet\b/i, /\bstalevo\b/i, /\bpramipexol/i, /\bropinirol/i, /\brasagilin/i, /\brotigotina\b/i
      ]
    },

    // --- 4. Malattie demielinizzanti del SNC ---
    {
      label: 'Sclerosi multipla',
      macro: 'Malattie demielinizzanti del SNC',
      specificity: 2,
      patterns: [
        /\bsclerosi\s+multipla\b/i, /\bsm\b/i, /\bsmrr\b/i, /\bsmsp\b/i, /\bsmpp\b/i
      ],
      proxyPatterns: [
        /\bocrelizumab\b/i, /\bnatalizumab\b/i, /\bfingolimod\b/i, /\bdimetilfumarato\b/i, /\bofatumumab\b/i, /\bcladribina\b/i, /\bteriflunomide\b/i
      ]
    },
    {
      label: 'Disturbi dello spettro della neuromielite ottica (NMOSD)',
      macro: 'Malattie demielinizzanti del SNC',
      specificity: 2,
      patterns: [
        /\bnmosd\b/i, /\bneuromielite\s+ottica\b/i, /\bmalattia\s+di\s+devic\b/i, /\bdevic\b/i, /\baqp4\b/i
      ],
      proxyPatterns: [
        /\bsatralizumab\b/i, /\binebilizumab\b/i, /\beculizumab\b/i, /\bravulizumab\b/i
      ]
    },
    {
      label: 'Malattia associata ad anticorpi anti-MOG (MOGAD)',
      macro: 'Malattie demielinizzanti del SNC',
      specificity: 2,
      patterns: [
        /\bmogad\b/i, /\banti[\s-]*mog\b/i
      ]
    },
    {
      label: 'Altra malattia demielinizzante',
      macro: 'Malattie demielinizzanti del SNC',
      specificity: 2,
      patterns: [
        /\badem\b/i, /\bencefalomielite\s+acuta\s+disseminata\b/i, /\bsindrome\s+clinicamente\s+isolata\b/i,
        /\bmielite\s+trasversa\b/i, /\bneurite\s+ottica\b/i, /\bmielite\b/i
      ]
    },
    {
      label: 'Malattia demielinizzante non altrimenti specificata',
      macro: 'Malattie demielinizzanti del SNC',
      specificity: 1,
      patterns: [
        /\bmalattia\s+demielinizzante\b/i, /\bpatologia\s+demielinizzante\b/i, /\bdemielinizzant[ei]\b/i
      ]
    },

    // --- 5. Malattie neuromuscolari ---
    {
      label: 'Neuropatia',
      macro: 'Malattie neuromuscolari',
      specificity: 2,
      patterns: [
        /\bpolineuropatia\b/i, /\bneuropatia\b/i, /\bpnp\b/i, /\bcidp\b/i, /\bguillain[\s-]*barr/i,
        /\bcharcot[\s-]*marie[\s-]*tooth\b/i, /\bcmt\b/i, /\bradicolopatia\b/i, /\btunnel\s+carpale\b/i
      ]
    },
    {
      label: 'Miopatia',
      macro: 'Malattie neuromuscolari',
      specificity: 2,
      patterns: [
        /\bmiopatia\b/i, /\bdistrofia\s+muscolare\b/i, /\bdistrofia\s+miotonica\b/i, /\bsteinert\b/i,
        /\bpolimiosite\b/i, /\bdermatomiosite\b/i, /\bmiosite\b/i
      ]
    },
    {
      label: 'Malattie della giunzione neuromuscolare',
      macro: 'Malattie neuromuscolari',
      specificity: 2,
      patterns: [
        /\bmiastenia\b/i, /\bmyasthenia\b/i, /\bgiunzione\s+neuromuscolare\b/i, /\blambert[\s-]*eaton\b/i, /\blems\b/i
      ],
      proxyPatterns: [
        /\bpiridostigmina\b/i, /\bmestinon\b/i
      ]
    },
    {
      label: 'Malattia del motoneurone',
      macro: 'Malattie neuromuscolari',
      specificity: 2,
      patterns: [
        /\bmalattia\s+del\s+motoneurone\b/i, /\bsclerosi\s+laterale\s+amiotrofica\b/i, /\bsla\b/i,
        /\batrofia\s+muscolare\s+spinale\b/i, /\bsclerosi\s+laterale\s+primaria\b/i, /\bkennedy\b/i
      ],
      proxyPatterns: [
        /\briluzolo\b/i, /\brilutek\b/i
      ]
    },
    {
      label: 'Altra malattia neuromuscolare',
      macro: 'Malattie neuromuscolari',
      specificity: 2,
      patterns: [
        /\bcanalopatia\s+muscolare\b/i, /\bmiotonia\b/i, /\bplessopatia\b/i
      ]
    },
    {
      label: 'Malattia neuromuscolare non altrimenti specificata',
      macro: 'Malattie neuromuscolari',
      specificity: 1,
      patterns: [
        /\bmalattia\s+neuromuscolare\b/i, /\bpatologia\s+neuromuscolare\b/i
      ]
    },

    // --- 6. Epilessia ---
    {
      label: 'Epilessia',
      macro: 'Epilessia',
      specificity: 2,
      patterns: [
        /\bepilessia\b/i, /\bcrisi\s+epilettich/i, /\bcrisi\s+comizial/i, /\bcomizialit/i
      ],
      proxyPatterns: [
        /\blevetiracetam\b/i, /\bkeppra\b/i, /\bacido\s+valproico\b/i, /\bvalproato\b/i, /\bdepakin\b/i,
        /\blacosamide\b/i, /\bvimpat\b/i, /\blamotrigina\b/i, /\blamictal\b/i, /\bcarbamazepina\b/i, /\btegretol\b/i,
        /\bperampanel\b/i, /\bfycompa\b/i, /\bbrivaracetam\b/i, /\bcenobamato\b/i
      ]
    },

    // --- 7. Malattie cerebrovascolari ---
    {
      label: 'Ictus ischemico',
      macro: 'Malattie cerebrovascolari',
      specificity: 2,
      patterns: [
        /\bictus\s+ischemico\b/i, /\bstroke\s+ischemico\b/i, /\bischemia\s+cerebrale\b/i,
        /\binfarto\s+cerebrale\b/i, /\blesione\s+ischemica\s+cerebrale\b/i, /\blacun[ae]\s+ischemiche?\b/i,
        /\bictus\b(?!\s+emorragic)/i
      ]
    },
    {
      label: 'Ictus emorragico',
      macro: 'Malattie cerebrovascolari',
      specificity: 2,
      patterns: [
        /\bictus\s+emorragico\b/i, /\bstroke\s+emorragico\b/i, /\bemorragia\s+cerebrale\b/i,
        /\bemorragia\s+intraparenchimale\b/i, /\bemorragia\s+intracerebrale\b/i,
        /\bematoma\s+intraparenchimale\b/i, /\bemorragia\s+subaracnoidea\b/i, /\bpregressa\s+esa\b/i
      ]
    },
    {
      label: 'Altra malattia cerebrovascolare',
      macro: 'Malattie cerebrovascolari',
      specificity: 2,
      patterns: [
        /\btia\b/i, /\battacc[oi]\s+ischemic[oi]\s+transitori[oi]\b/i,
        /\bvasculopatia\s+cerebrale\b/i, /\bencefalopatia\s+vascolare\b/i,
        /\btrombosi\s+venosa\s+cerebrale\b/i, /\bmalformazione\s+artero[\s-]*venosa\b/i, /\bcavernoma\b/i
      ]
    }
  ];

  function getNeuroMacroCategory(subcategoryLabel) {
    const found = NEURO_CATEGORIES.find((c) => c.label === subcategoryLabel);
    return found ? found.macro : 'Altro';
  }

  const COMORBIDITY_LABELS = {
    dislipidemia: 'Dislipidemia',
    diabete: 'Diabete mellito',
    obesita: 'Obesità (BMI ≥ 30)',
    insufficienza_renale: 'Insufficienza renale',
    tiroide: 'Patologia tiroidea',
    ipertensione: 'Ipertensione arteriosa',
    cardiopatia_ischemica: 'Cardiopatia ischemica',
    insufficienza_cardiaca: 'Insufficienza cardiaca',
    valvulopatia: 'Patologia cardiaca valvolare',
    aritmie: 'Aritmie cardiache (es. FA)',
    vasculopatia_periferica: 'Vasculopatia periferica, inclusa ateromasia carotidea'
  };

  const SLEEP_DISORDER_LABELS = {
    rls: 'Sindrome delle gambe senza riposo',
    altro_movimento_sonno: 'Altro disturbo del movimento in sonno',
    ritmo_circadiano: 'Disturbo del ritmo circadiano',
    respiratorio_sonno: 'Disturbo respiratorio in sonno (es. OSAS)',
    ipersonnia_centrale: 'Ipersonnia centrale',
    rbd: 'Disturbo comportamentale in sonno REM (RBD)',
    parasonnia_rem: 'Altra parasonnia REM',
    parasonnia_nrem: 'Parasonnia NREM'
  };

  const SLEEP_DISORDER_RULES = {
    rls: {
      direct: [
        /\bsindrome\s+delle\s+gambe\s+senza\s+riposo\b/i, /\bgambe\s+senza\s+riposo\b/i,
        /\brestless\s+legs\b/i, /\brls\b/i, /\bwillis[\s-]*ekbom\b/i
      ],
      proxies: []
    },
    altro_movimento_sonno: {
      direct: [
        /\bplmd\b/i, /\bplms\b/i, /\bmovimenti\s+periodici\s+degli\s+arti\b/i,
        /\bmioclono\s+notturno\b/i, /\bbruxismo(?:\s+notturno)?\b/i, /\bcrampi\s+notturni\b/i,
        /\bdisturbo\s+del\s+movimento\s+in\s+sonno\b/i
      ],
      proxies: []
    },
    ritmo_circadiano: {
      direct: [
        /\bdisturbo\s+del\s+ritmo\s+circadiano\b/i, /\bdisturbo\s+circadiano\b/i,
        /\bfase\s+di\s+sonno\s+ritardata\b/i, /\bfase\s+di\s+sonno\s+anticipata\b/i,
        /\bdsps\b/i, /\bdswpd\b/i, /\basps\b/i, /\bnon[\s-]*24\b/i, /\britmo\s+sonno[\s-]*veglia\s+irregolare\b/i
      ],
      proxies: []
    },
    respiratorio_sonno: {
      direct: [
        /\bdisturbo\s+respiratorio\s+in\s+sonno\b/i, /\bdisturbi\s+respiratori\s+in\s+sonno\b/i,
        /\bosas\b/i, /\bosa\b/i, /\bsindrome\s+delle\s+apnee\b/i,
        /\bapnee\s+ostruttive\b/i, /\bapnee\s+centrali\b/i, /\bapnee\s+notturne\b/i, /\bapnee\s+nel\s+sonno\b/i,
        /\bipoventilazione\s+notturna\b/i, /\brussamento\s+patologico\b/i
      ],
      proxies: [
        /\bcpap\b/i, /\bbipap\b/i, /\bapap\b/i, /\bventilazione\s+notturna\b/i
      ]
    },
    ipersonnia_centrale: {
      direct: [
        /\bipersonnia\s+centrale\b/i, /\bipersonnia\s+idiopatica\b/i,
        /\bnarcolessia\b/i, /\bcataplessia\b/i, /\bkleine[\s-]*levin\b/i
      ],
      proxies: [
        /\bmodafinil\b/i, /\bprovigil\b/i, /\bpitolisant\b/i, /\bwakix\b/i,
        /\bsolriamfetol\b/i, /\bsunosi\b/i, /\bsodio\s+oxibato\b/i, /\bxyrem\b/i
      ]
    },
    rbd: {
      direct: [
        /\brbd\b/i, /\brem\s+sleep\s+behavior\b/i,
        /\bdisturbo\s+(?:del\s+)?comportament[oa](?:le)?\s+in\s+sonno\s+rem\b/i
      ],
      proxies: []
    },
    parasonnia_rem: {
      direct: [
        /\bparasonnia\s+rem\b/i, /\bparalisi\s+del\s+sonno\b/i,
        /\bincubi\s+ricorrenti\b/i, /\bdisturbo\s+da\s+incubi\b/i
      ],
      proxies: []
    },
    parasonnia_nrem: {
      direct: [
        /\bparasonnia\s+nrem\b/i, /\bsonnambulismo\b/i, /\bpavor\s+nocturnus\b/i,
        /\bterrori\s+notturni\b/i, /\brisvegli\s+confusionali\b/i, /\bsleep[\s-]*related\s+eating\b/i, /\bsexomnia\b/i
      ],
      proxies: []
    }
  };

  const COMORBIDITY_RULES = {
    // --- Gruppo 1: Fattori cardio-metabolici ---
    ipertensione: {
      direct: [
        /\bipertensione\b/i, /\biperteso\b/i, /\bipertesa\b/i, /\bipertensiv[oa]\b/i,
        /\bipa\b/i, /\bi\.?\s*p\.?\s*a\.?\b/i, /\bpressione alta\b/i
      ],
      proxies: [
        /\bramipril\b/i, /\benalapril\b/i, /\bperindopril\b/i, /\blisinopril\b/i, /\bzofenopril\b/i,
        /\bvalsartan\b/i, /\blosartan\b/i, /\bolmesartan\b/i, /\bcandesartan\b/i, /\btelmisartan\b/i, /\birbesartan\b/i,
        /\bamlodipina\b/i, /\blercanidipina\b/i, /\bnifedipina\b/i,
        /\bbisoprololo\b/i, /\bnebivololo\b/i, /\batenololo\b/i, /\bmetoprololo\b/i,
        /\bidroclorotiazide\b/i, /\bdoxazosina\b/i, /\btriatec\b/i, /\bcardicor\b/i, /\bcongescor\b/i, /\bnorvasc\b/i
      ]
    },
    dislipidemia: {
      direct: [
        /\bdislipidemia\b/i, /\bdislipidemico\b/i, /\bdislipidemica\b/i,
        /\bipercolesterolemia\b/i, /\bipertrigliceridemia\b/i, /\bcolesterolo alto\b/i
      ],
      proxies: [
        /\batorvastatina\b/i, /\brosuvastatina\b/i, /\bsimvastatina\b/i, /\bpravastatina\b/i, /\bfluvastatina\b/i,
        /\bezetimibe\b/i, /\btorvast\b/i, /\bcrestor\b/i, /\btotalip\b/i, /\batozet\b/i, /\bfenofibrato\b/i, /\bstatina\b/i
      ]
    },
    diabete: {
      direct: [
        /\bdiabete\b/i, /\bdiabetico\b/i, /\bdiabetica\b/i, /\bdm2\b/i, /\bdm1\b/i, /\bdm\b/i, /\bdiabete mellito\b/i
      ],
      proxies: [
        /\bmetformina\b/i, /\bglucophage\b/i, /\binsulina\b/i, /\blantus\b/i, /\btoujeo\b/i,
        /\bempagliflozin\b/i, /\bdapagliflozin\b/i, /\bjardiance\b/i, /\bforxiga\b/i,
        /\bsemaglutide\b/i, /\bdulaglutide\b/i, /\bliraglutide\b/i, /\bozempic\b/i, /\btrulicity\b/i,
        /\bsitagliptin\b/i, /\bgliclazide\b/i
      ]
    },
    obesita: {
      direct: [
        /\bobesit[aà]\b/i, /\bobeso\b/i, /\bobesa\b/i, /\bsovrappeso marcato\b/i
      ],
      proxies: []
    },
    insufficienza_renale: {
      direct: [
        /\binsufficienza\s+renale(?:\s+(?:cronica|lieve|moderata|severa|terminale))?\b/i,
        /\bmalattia\s+renale\s+cronica\b/i, /\birc\b/i, /\bckd\b/i, /\bmrc\b/i,
        /\bnefropatia\b/i, /\bdialisi\b/i, /\bemodialisi\b/i, /\btrapianto\s+renale\b/i,
        /\bridott[oa]\s+filtrato\s+glomerulare\b/i
      ],
      proxies: [
        /\beritropoietina\b/i, /\bepoetina\b/i, /\bdarbepoetina\b/i, /\bsevelamer\b/i, /\bcalcitriolo\b/i
      ]
    },
    tiroide: {
      direct: [
        /\bpatologia\s+tiroidea\b/i, /\btireopatia\b/i, /\btiroidopatia\b/i, /\bdistiroidismo\b/i,
        /\bipotiroidismo(?:\s+subclinico)?\b/i, /\bipertiroidismo(?:\s+subclinico)?\b/i,
        /\btiroidite(?:\s+di\s+hashimoto|\s+autoimmune)?\b/i, /\bhashimoto\b/i,
        /\bbasedow\b/i, /\bgraves\b/i, /\bgozzo\b/i, /\bnodul[oi]\s+tiroide[oi]\b/i,
        /\btiroidectomia\b/i, /\bemitiroidectomia\b/i
      ],
      proxies: [
        /\blevotiroxina\b/i, /\beutirox\b/i, /\btirosint\b/i, /\bsyntroxine\b/i, /\btiche\b/i,
        /\bmetimazolo\b/i, /\btapazole\b/i, /\bpropiltiouracile\b/i, /\bliotironina\b/i
      ]
    },

    // --- Gruppo 2: Patologie cardiovascolari (TIA e ictus sono ora gestiti come patologie neurologiche) ---
    cardiopatia_ischemica: {
      direct: [
        /\bcardiopatia\s+ischemica\b/i, /\bcoronaropatia\b/i, /\bcad\b/i,
        /\bima\b/i, /\binfarto\s+miocardico\b/i, /\binfarto\s+del\s+miocardio\b/i, /\bpregresso\s+infarto\b/i,
        /\bsindrome\s+coronarica\s+acuta\b/i, /\bsca\b/i, /\bstemi\b/i, /\bnstemi\b/i,
        /\bangina\s+pectoris\b/i, /\bangina\s+stabile\b/i, /\bangina\s+instabile\b/i,
        /\bangioplastica\s+coronarica\b/i, /\bptca\b/i, /\bpci\b/i, /\bstent\s+coronaric[oi]\b/i,
        /\bbypass\s+aorto[\s-]*coronarico\b/i, /\bcabg\b/i, /\brivascolarizzazione\s+miocardica\b/i
      ],
      proxies: [
        /\bnitroglicerina\b/i, /\bisosorbide\b/i, /\branolazina\b/i, /\branexa\b/i,
        /\bticagrelor\b/i, /\bbrilique\b/i, /\bprasugrel\b/i, /\befient\b/i, /\bivabradina\b/i
      ]
    },
    insufficienza_cardiaca: {
      direct: [
        /\binsufficienza\s+cardiaca\b/i, /\bscompenso\s+cardiaco\b/i, /\bscompenso\s+congestizio\b/i,
        /\bscc\b/i, /\bhfref\b/i, /\bhfpef\b/i, /\bcardiomiopatia\s+dilatativa\b/i,
        /\bdisfunzione\s+ventricolare\s+sinistra\b/i, /\bridotta\s+frazione\s+di\s+eiezione\b/i,
        /\bclasse\s+nyha\b/i
      ],
      proxies: [
        /\bsacubitril\b/i, /\bentresto\b/i
      ]
    },
    valvulopatia: {
      direct: [
        /\bvalvulopatia\b/i, /\bvalvulopatie\b/i, /\bpatologia\s+(?:cardiaca\s+)?valvolare\b/i,
        /\bstenosi\s+aortica\b/i, /\binsufficienza\s+aortica\b/i,
        /\bstenosi\s+mitralica\b/i, /\binsufficienza\s+mitralica\b/i, /\brigurgito\s+mitralico\b/i,
        /\binsufficienza\s+tricuspidalica\b/i, /\bprolasso\s+mitralico\b/i,
        /\bprotesi\s+valvolare\b/i, /\bvalvola\s+(?:meccanica|biologica)\b/i,
        /\btavi\b/i, /\bmitraclip\b/i, /\bsostituzione\s+valvolare\b/i, /\bplastica\s+valvolare\b/i
      ],
      proxies: []
    },
    aritmie: {
      direct: [
        /\baritmi[ae]\b/i, /\bfibrillazione\s+atriale\b/i,
        /\bF\.?A\.?\b/, // case-sensitive: evita falsi positivi sul verbo italiano "fa"
        /\bfa\s+(?:parossistica|persistente|permanente|cronica|non\s+valvolare)\b/i,
        /\bfanv\b/i, /\bflutter\s+atriale\b/i, /\btachicardia\s+sopraventricolare\b/i,
        /\btpsv\b/i, /\btachicardia\s+ventricolare\b/i, /\bbradicardia\s+sintomatica\b/i,
        /\bblocco\s+atrioventricolare\b/i, /\bbav\b/i, /\bmalattia\s+del\s+nodo\s+del\s+seno\b/i,
        /\bpacemaker\b/i, /\bpmk\b/i, /\bdefibrillatore\s+impiantabile\b/i, /\bicd\b/i
      ],
      proxies: [
        /\bamiodarone\b/i, /\bcordarone\b/i, /\bflecainide\b/i, /\balmarytm\b/i,
        /\bpropafenone\b/i, /\brytmonorm\b/i, /\bsotalolo\b/i, /\bdronedarone\b/i,
        /\bdigossina\b/i, /\blanoxin\b/i,
        /\bapixaban\b/i, /\beliquis\b/i, /\brivaroxaban\b/i, /\bxarelto\b/i,
        /\bdabigatran\b/i, /\bpradaxa\b/i, /\bedoxaban\b/i, /\blixiana\b/i,
        /\bwarfarin\b/i, /\bcoumadin\b/i, /\bacenocumarolo\b/i, /\bsintrom\b/i
      ]
    },
    vasculopatia_periferica: {
      direct: [
        /\bvasculopatia\s+periferica\b/i, /\barteriopatia\s+periferica\b/i, /\barteriopatia\s+obliterante\b/i,
        /\baocp\b/i, /\bpad\b/i, /\bclaudicatio(?:\s+intermittens)?\b/i,
        /\bstenosi\s+carotidea\b/i, /\bateromasia\s+carotidea\b/i, /\bplacca\s+carotidea\b/i,
        /\bendoarteriectomia\s+carotidea\b/i, /\btea\s+carotidea\b/i, /\bstenting\s+carotideo\b/i,
        /\baneurisma\s+(?:aortico|dell['’]aorta)\b/i, /\brivascolarizzazione\s+periferica\b/i
      ],
      proxies: []
    }
  };

  function normalizeText(str) {
    return String(str || '')
      .replace(/[\u2018\u2019]/g, "'")
      .replace(/[\u201C\u201D]/g, '"')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function levenshtein(a, b) {
    const m = a.length;
    const n = b.length;
    if (m === 0) return n;
    if (n === 0) return m;
    const dp = new Array(n + 1);
    for (let j = 0; j <= n; j++) dp[j] = j;
    for (let i = 1; i <= m; i++) {
      let prev = dp[0];
      dp[0] = i;
      for (let j = 1; j <= n; j++) {
        const tmp = dp[j];
        if (a[i - 1] === b[j - 1]) {
          dp[j] = prev;
        } else {
          dp[j] = 1 + Math.min(prev, dp[j], dp[j - 1]);
        }
        prev = tmp;
      }
    }
    return dp[n];
  }

  /**
   * Estrae l'età da data di nascita PRIMA di rimuovere la data di nascita dal testo.
   */
  function extractAgeAndSex(rawText) {
    let eta = null;
    let sesso = '';

    // Età esplicita: "68 anni", "anni 68", "età: 68", "pz di 68 aa"
    const agePatterns = [
      /\b(?:et[aà]\s*[:=]?\s*|di\s+)(\d{2,3})\s*(?:anni|aa)\b/i,
      /\b(\d{2,3})\s*(?:anni|aa)\b/i,
      /\b(?:anni|et[aà])\s*[:=]?\s*(\d{2,3})\b/i
    ];
    for (const rx of agePatterns) {
      const m = rawText.match(rx);
      if (m) {
        const val = parseInt(m[1], 10);
        if (val >= 18 && val <= 110) {
          eta = val;
          break;
        }
      }
    }

    // Fallback da Data di Nascita ("nato il 14/05/1958", "DOB: 1958-05-14")
    if (eta === null) {
      const dobMatch = rawText.match(
        /\b(?:nat[oa]\s*(?:il)?|d\.?\s*n\.?|data di nascita|dob)\s*[:=]?\s*(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4})\b/i
      );
      const dobIso = rawText.match(
        /\b(?:nat[oa]\s*(?:il)?|d\.?\s*n\.?|data di nascita|dob)\s*[:=]?\s*(\d{4})[\/.\-](\d{1,2})[\/.\-](\d{1,2})\b/i
      );
      const now = new Date();
      if (dobMatch) {
        const day = parseInt(dobMatch[1], 10);
        const month = parseInt(dobMatch[2], 10);
        const year = parseInt(dobMatch[3], 10);
        if (year >= 1915 && year <= now.getFullYear() - 18) {
          let calc = now.getFullYear() - year;
          if (now.getMonth() + 1 < month || (now.getMonth() + 1 === month && now.getDate() < day)) {
            calc -= 1;
          }
          if (calc >= 18 && calc <= 110) eta = calc;
        }
      } else if (dobIso) {
        const year = parseInt(dobIso[1], 10);
        const month = parseInt(dobIso[2], 10);
        const day = parseInt(dobIso[3], 10);
        if (year >= 1915 && year <= now.getFullYear() - 18) {
          let calc = now.getFullYear() - year;
          if (now.getMonth() + 1 < month || (now.getMonth() + 1 === month && now.getDate() < day)) {
            calc -= 1;
          }
          if (calc >= 18 && calc <= 110) eta = calc;
        }
      }
    }

    // Sesso
    if (
      /\b(?:sesso\s*[:=]?\s*(?:f|femmina|femminile|donna)|paziente\s+di\s+sesso\s+femminile|sig\.?\s*ra|signora|affetta\s+da|ipertesa|diabetica|nata\s+il)\b/i.test(
        rawText
      ) ||
      /(?:,\s*|\(\s*)F(?:\s*\)|[.,;:\s]|$)/.test(rawText)
    ) {
      sesso = 'Femmina';
    } else if (
      /\b(?:sesso\s*[:=]?\s*(?:m|maschio|maschile|uomo)|paziente\s+di\s+sesso\s+maschile|sig\.?\s*(?!ra)|signor|affetto\s+da|iperteso|diabetico|nato\s+il)\b/i.test(
        rawText
      ) ||
      /(?:,\s*|\(\s*)M(?:\s*\)|[.,;:\s]|$)/.test(rawText)
    ) {
      sesso = 'Maschio';
    }

    return { eta, sesso };
  }

  /**
   * Rimuove dati identificativi italiani direttamente in memoria locale.
   */
  function deidentifyText(rawText) {
    let text = String(rawText || '');
    let piiStrippedCount = 0;

    const stripAndCount = (regex, replacement) => {
      text = text.replace(regex, function () {
        piiStrippedCount += 1;
        return replacement;
      });
    };

    // Codice Fiscale italiano (16 caratteri)
    stripAndCount(/\b[A-Z]{6}\d{2}[A-Z]\d{2}[A-Z]\d{3}[A-Z]\b/gi, '[CF_RIMOSSO]');

    // Email
    stripAndCount(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, '[EMAIL_RIMOSSA]');

    // Telefono italiano / cellulare
    stripAndCount(/(?:\+39\s*)?(?:0\d{1,3}[\s.-]?\d{5,8}|3\d{2}[\s.-]?\d{6,7})\b/g, '[TEL_RIMOSSO]');

    // Intestazioni nominali: "Paziente: Mario Rossi", "Sig. Mario Rossi", "Sig.ra Bianchi Anna", "Nome e Cognome: ..."
    stripAndCount(
      /\b(?:[Pp]aziente|[Nn]ome\s*(?:e\s*[Cc]ognome)?|[Cc]ognome|[Ss]ig\.?\s*[Rr]a|[Ss]ig\.?|[Ss]ignor[ae]?)\s*[:.]?\s*[A-ZÀ-Ý][A-ZÀ-Ýa-zà-ý']+(?:\s+[A-ZÀ-Ý][A-ZÀ-Ýa-zà-ý']+){0,2}/g,
      '[PAZIENTE_ANONIMO]'
    );

    // Date di nascita esplicite
    stripAndCount(
      /\b(?:nat[oa]\s*(?:il)?|d\.?\s*n\.?|data di nascita|dob)\s*[:=]?\s*(?:\d{1,2}[\/.\-]\d{1,2}[\/.\-]\d{2,4}|\d{4}[\/.\-]\d{1,2}[\/.\-]\d{1,2})\b/gi,
      '[DOB_RIMOSSA]'
    );

    return { cleanText: text, piiStrippedCount };
  }

  /**
   * Suddivide il testo in clausole per scoping NegEx.
   */
  function splitClauses(text) {
    return text
      .split(/(?<=[.;!\n])|(?:\s*[,]\s*|\s+e\s+(?=nega\b)|\s+(?:ma|mentre|tuttavia|inoltre|poi|successivamente|attualmente)\s+)/i)
      .map((c) => c.trim())
      .filter(Boolean);
  }

  function isPriorTreatmentClause(clause) {
    const low = clause.toLowerCase();
    return PRIOR_TREATMENT_TRIGGERS.some((t) => low.includes(t));
  }

  function isNeverUsedOrFamilyClause(clause) {
    const low = clause.toLowerCase();
    if (FAMILY_HISTORY_TRIGGERS.some((f) => low.includes(f))) return true;
    return TRUE_NEVER_USED_TRIGGERS.some((t) => low.includes(t));
  }

  /**
   * Verifica se un match all'interno di una clausola è negato o riferito ad anamnesi familiare.
   */
  function isNegatedOrFamily(clause, matchIndex, matchLength) {
    const low = clause.toLowerCase();
    for (const fam of FAMILY_HISTORY_TRIGGERS) {
      if (low.includes(fam)) return 'family';
    }

    const before = low.slice(Math.max(0, matchIndex - 50), matchIndex);
    const after = low.slice(matchIndex + matchLength, Math.min(low.length, matchIndex + matchLength + 30));

    for (const trig of PRE_NEGATION_TRIGGERS) {
      if (before.includes(trig)) return 'negated';
    }
    for (const trig of POST_NEGATION_TRIGGERS) {
      if (after.includes(trig)) return 'negated';
    }
    return false;
  }

  /**
   * Controllo PII per promemoria locali (Dashboard) e campo "Altra patologia".
   * - 'block': CF, email, telefono, data completa (dd/mm/yyyy o yyyy-mm-dd), prefissi nominali
   * - 'warn': possibili coppie Nome Cognome capitalizzate (escluse parole operative di ambulatorio)
   */
  function detectPiiInMemo(rawText) {
    const text = String(rawText || '').trim();
    if (!text) {
      return { severity: 'ok', reasons: [], sanitized: '' };
    }

    const blockReasons = [];
    if (/\b[A-Z]{6}\d{2}[A-Z]\d{2}[A-Z]\d{3}[A-Z]\b/i.test(text)) {
      blockReasons.push('Codice Fiscale rilevato');
    }
    if (/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i.test(text)) {
      blockReasons.push('Indirizzo email rilevato');
    }
    if (/(?:\+39\s*)?(?:0\d{1,3}[\s.-]?\d{5,8}|3\d{2}[\s.-]?\d{6,7})\b/.test(text)) {
      blockReasons.push('Numero di telefono rilevato');
    }
    if (/\b(?:\d{1,2}[\/.\-]\d{1,2}[\/.\-]\d{2,4}|\d{4}[\/.\-]\d{1,2}[\/.\-]\d{1,2})\b/.test(text)) {
      blockReasons.push('Data completa rilevata (non inserire date di nascita)');
    }
    if (/\b(?:[Ss]ig\.?\s*[Rr]a|[Ss]ig\.?|[Ss]ignor[ae]?|[Pp]aziente\s*:)\s*[A-ZÀ-Ý]/.test(text)) {
      blockReasons.push('Intestazione nominale rilevata');
    }

    const sanitized = deidentifyText(text).cleanText;

    if (blockReasons.length > 0) {
      return { severity: 'block', reasons: blockReasons, sanitized };
    }

    const safeOperationalWords = new Set([
      'slot', 'visita', 'sala', 'ambulatorio', 'mattina', 'pomeriggio', 'turno', 'controllo',
      'prima', 'seconda', 'terza', 'paziente', 'stanza', 'box', 'piano', 'giorno', 'oggi',
      'domani', 'lunedi', 'lunedì', 'martedi', 'martedì', 'mercoledi', 'mercoledì', 'giovedi',
      'giovedì', 'venerdi', 'venerdì', 'sabato', 'domenica', 'followup', 'follow', 'neurologia',
      'sonno', 'insonnia', 'parkinson', 'emicrania', 'epilessia', 'sclerosi', 'multipla',
      'bpco', 'irc', 'osasa', 'osas', 'tiroidite', 'artrite', 'reflusso'
    ]);

    const capPairRx = /\b([A-ZÀ-Ý][a-zà-ý']{2,})\s+([A-ZÀ-Ý][a-zà-ý']{2,})\b/g;
    let m;
    let suspectName = false;
    while ((m = capPairRx.exec(text)) !== null) {
      const w1 = m[1].toLowerCase();
      const w2 = m[2].toLowerCase();
      if (!safeOperationalWords.has(w1) && !safeOperationalWords.has(w2)) {
        suspectName = true;
        break;
      }
    }

    if (suspectName) {
      return {
        severity: 'warn',
        reasons: ['Possibile nome e cognome rilevato: utilizzare un riferimento operativo non identificativo (es. «Slot 2 – 09:30»).'],
        sanitized
      };
    }

    return { severity: 'ok', reasons: [], sanitized };
  }

  /**
   * Estrae le 11 comorbidità SATURN (5 metaboliche + 6 cardiovascolari)
   * con gestione NegEx-IT, BMI >= 30 e distinzione tra diagnosi esplicita e proxy farmacologico.
   */
  function extractComorbidities(cleanText) {
    const clauses = splitClauses(cleanText);
    const result = {
      ipertensione: false,
      dislipidemia: false,
      diabete: false,
      obesita: false,
      insufficienza_renale: false,
      tiroide: false,
      cardiopatia_ischemica: false,
      insufficienza_cardiaca: false,
      valvulopatia: false,
      aritmie: false,
      vasculopatia_periferica: false,
      evidence: [],
      proxyInferred: [],
      negatedOrFamilyNotes: []
    };

    // Controllo BMI numerico per obesità (BMI >= 30)
    const bmiMatch = cleanText.match(/\bbmi\s*[:=]?\s*(\d{2}(?:[.,]\d)?)\b/i);
    if (bmiMatch) {
      const bmiVal = parseFloat(bmiMatch[1].replace(',', '.'));
      if (!Number.isNaN(bmiVal) && bmiVal >= 30) {
        result.obesita = true;
        result.evidence.push(`Obesità (BMI ${bmiVal})`);
      }
    }

    for (const [key, rules] of Object.entries(COMORBIDITY_RULES)) {
      const label = COMORBIDITY_LABELS[key] || key;
      let directHit = null;
      let proxyHit = null;

      // 1. Cerca prima diagnosi esplicite (direct)
      for (const clause of clauses) {
        if (rules.excludeClauseIf && rules.excludeClauseIf.test(clause)) continue;
        for (const rx of rules.direct) {
          const m = clause.match(rx);
          if (!m) continue;
          const status = isNegatedOrFamily(clause, m.index, m[0].length);
          if (status === 'negated') {
            result.negatedOrFamilyNotes.push(`${label} negata ("${m[0]}")`);
          } else if (status === 'family') {
            result.negatedOrFamilyNotes.push(`${label} in anamnesi familiare ("${m[0]}")`);
          } else {
            directHit = m[0];
            break;
          }
        }
        if (directHit) break;
      }

      if (directHit) {
        result[key] = true;
        result.evidence.push(`${label}: "${directHit}"`);
        continue;
      }

      // 2. Se nessuna diagnosi esplicita, cerca proxy farmacologici
      if (rules.proxies && rules.proxies.length > 0) {
        for (const clause of clauses) {
          for (const rx of rules.proxies) {
            const m = clause.match(rx);
            if (!m) continue;
            const status = isNegatedOrFamily(clause, m.index, m[0].length);
            if (status === 'negated') {
              result.negatedOrFamilyNotes.push(`${label} (proxy "${m[0]}" negato/sospeso)`);
            } else if (status === 'family') {
              result.negatedOrFamilyNotes.push(`${label} (proxy "${m[0]}" familiare)`);
            } else {
              proxyHit = m[0];
              break;
            }
          }
          if (proxyHit) break;
        }
      }

      if (proxyHit) {
        result[key] = true;
        result.evidence.push(`${label} rilevata da proxy: ${proxyHit}`);
        result.proxyInferred.push({
          key,
          label,
          matchedTerm: proxyHit
        });
      }
    }

    return result;
  }

  /**
   * Estrae i 7 disturbi del sonno comorbidi (ICSD-3-TR) con scoping NegEx-IT e proxy.
   */
  function extractComorbidSleepDisorders(cleanText) {
    const clauses = splitClauses(cleanText);
    const result = {
      rls: false,
      altro_movimento_sonno: false,
      ritmo_circadiano: false,
      respiratorio_sonno: false,
      ipersonnia_centrale: false,
      rbd: false,
      parasonnia_rem: false,
      parasonnia_nrem: false,
      evidence: [],
      proxyInferred: [],
      negatedOrFamilyNotes: []
    };

    for (const [key, rules] of Object.entries(SLEEP_DISORDER_RULES)) {
      const label = SLEEP_DISORDER_LABELS[key] || key;
      let directHit = null;
      let proxyHit = null;

      for (const clause of clauses) {
        for (const rx of rules.direct) {
          const m = clause.match(rx);
          if (!m) continue;
          const status = isNegatedOrFamily(clause, m.index, m[0].length);
          if (status === 'negated') {
            result.negatedOrFamilyNotes.push(`${label} negato ("${m[0]}")`);
          } else if (status === 'family') {
            result.negatedOrFamilyNotes.push(`${label} in anamnesi familiare ("${m[0]}")`);
          } else {
            directHit = m[0];
            break;
          }
        }
        if (directHit) break;
      }

      if (directHit) {
        result[key] = true;
        result.evidence.push(`${label}: "${directHit}"`);
        continue;
      }

      if (rules.proxies && rules.proxies.length > 0) {
        for (const clause of clauses) {
          for (const rx of rules.proxies) {
            const m = clause.match(rx);
            if (!m) continue;
            const status = isNegatedOrFamily(clause, m.index, m[0].length);
            if (status === 'negated') {
              result.negatedOrFamilyNotes.push(`${label} (proxy "${m[0]}" negato)`);
            } else if (status === 'family') {
              result.negatedOrFamilyNotes.push(`${label} (proxy "${m[0]}" familiare)`);
            } else {
              proxyHit = m[0];
              break;
            }
          }
          if (proxyHit) break;
        }
      }

      if (proxyHit) {
        result[key] = true;
        result.evidence.push(`${label} rilevato da proxy: ${proxyHit}`);
        result.proxyInferred.push({
          key,
          label,
          matchedTerm: proxyHit,
          domain: 'sleep'
        });
      }
    }

    return result;
  }

  /**
   * Estrae la patologia neurologica principale con gerarchia di specificità:
   * sottocategorie specifiche battono le voci NAS; i proxy farmacologici (es. levodopa -> Disturbo del movimento NAS)
   * intervengono solo in assenza di diagnosi esplicita nella stessa macro-area.
   */
  function extractNeurologicalCategory(cleanText) {
    const clauses = splitClauses(cleanText);
    const stats = new Map();

    for (const cat of NEURO_CATEGORIES) {
      stats.set(cat.label, {
        cat,
        directScore: 0,
        proxyScore: 0
      });
    }

    clauses.forEach((clause, idx) => {
      const low = clause.toLowerCase();
      if (FAMILY_HISTORY_TRIGGERS.some((f) => low.includes(f))) return;
      const posWeight = idx <= 2 ? 3 : 1.5;

      for (const cat of NEURO_CATEGORIES) {
        const st = stats.get(cat.label);
        for (const rx of cat.patterns || []) {
          const m = clause.match(rx);
          if (!m) continue;
          if (isNegatedOrFamily(clause, m.index, m[0].length)) continue;
          st.directScore += posWeight * (cat.specificity === 2 ? 2.5 : 1);
          break;
        }
        for (const rx of cat.proxyPatterns || []) {
          const m = clause.match(rx);
          if (!m) continue;
          if (isNegatedOrFamily(clause, m.index, m[0].length)) continue;
          st.proxyScore += posWeight * 0.5;
          break;
        }
      }
    });

    // Se in una macro-area esiste una diagnosi diretta specifica (specificity === 2),
    // sopprime le voci NAS (specificity === 1) della stessa macro-area per evitare pareggi/duplicazioni.
    const macrosWithSpecificDirect = new Set();
    for (const st of stats.values()) {
      if (st.cat.specificity === 2 && st.directScore > 0) {
        macrosWithSpecificDirect.add(st.cat.macro);
      }
    }

    let bestLabel = '';
    let bestMacro = 'Altro';
    let bestScore = 0;
    let bestWasProxyOnly = false;
    const matchedCategories = [];

    for (const st of stats.values()) {
      if (st.cat.specificity === 1 && macrosWithSpecificDirect.has(st.cat.macro)) {
        continue;
      }
      const total = st.directScore > 0 ? st.directScore + st.proxyScore * 0.2 : st.proxyScore;
      if (total <= 0) continue;

      if (st.directScore > 0 || !macrosWithSpecificDirect.has(st.cat.macro)) {
        matchedCategories.push(st.cat.label);
      }
      if (total > bestScore) {
        bestScore = total;
        bestLabel = st.cat.label;
        bestMacro = st.cat.macro;
        bestWasProxyOnly = st.directScore === 0 && st.proxyScore > 0;
      }
    }

    return {
      category: bestLabel || 'Altra patologia neurologica / Non specificata',
      macroCategory: bestLabel ? bestMacro : 'Altro',
      multipleFound: matchedCategories.length > 1,
      inferredByProxyOnly: bestWasProxyOnly,
      matchedCategories
    };
  }

  /**
   * Estrae il farmaco per l'insonnia tramite dizionario AIFA/ATC + fuzzy matching Levenshtein.
   */
  function extractSleepMedication(cleanText) {
    const clauses = splitClauses(cleanText);
    const matches = [];
    const seenMolecules = new Set();

    // 1. Ricerca esatta per parola intera nelle clausole non negate e non riferite a terapie passate/sospese
    for (const clause of clauses) {
      if (isPriorTreatmentClause(clause)) continue;
      for (const entry of DRUG_DICTIONARY) {
        const escaped = entry.term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const rx = new RegExp(`\\b${escaped}\\b`, 'i');
        const m = clause.match(rx);
        if (!m) continue;
        const neg = isNegatedOrFamily(clause, m.index, m[0].length);
        if (neg) continue;
        if (!seenMolecules.has(entry.molecule)) {
          seenMolecules.add(entry.molecule);
          matches.push({
            ...entry,
            matchedText: m[0],
            matchType: 'exact',
            clause
          });
        }
      }
    }

    // 2. Fallback Fuzzy Matching (Levenshtein) su token >= 6 caratteri se nessun match esatto
    if (matches.length === 0) {
      const stopWords = new Set([
        'terapia', 'paziente', 'insonnia', 'disturbo', 'notturno', 'sonno', 'compresse',
        'gocce', 'mattino', 'sera', 'giorno', 'settimana', 'cronica', 'cronico',
        'neurologica', 'neurologico', 'ambulatorio', 'controllo', 'anamnesi', 'diabete',
        'ipertensione', 'dislipidemia', 'obesita', 'cefalea', 'emicrania', 'epilessia',
        'parkinson', 'sclerosi', 'multipla', 'assume', 'assunzione', 'riferisce'
      ]);

      for (const clause of clauses) {
        if (isPriorTreatmentClause(clause)) continue;
        const tokens = clause.toLowerCase().match(/[a-zà-ý]{6,}/g) || [];
        for (const tok of tokens) {
          if (stopWords.has(tok)) continue;
          let bestEntry = null;
          let bestDist = Infinity;
          const maxDist = tok.length >= 9 ? 2 : 1;

          for (const entry of DRUG_DICTIONARY) {
            if (entry.exactOnly || entry.term.length < 6) continue;
            if (Math.abs(entry.term.length - tok.length) > maxDist) continue;
            const d = levenshtein(tok, entry.term);
            if (d <= maxDist && d < bestDist) {
              bestDist = d;
              bestEntry = entry;
            }
          }

          if (bestEntry) {
            const idx = clause.toLowerCase().indexOf(tok);
            if (!isNegatedOrFamily(clause, idx, tok.length)) {
              if (!seenMolecules.has(bestEntry.molecule)) {
                seenMolecules.add(bestEntry.molecule);
                matches.push({
                  ...bestEntry,
                  matchedText: tok,
                  matchType: `fuzzy (dist=${bestDist})`,
                  clause
                });
              }
            }
          }
        }
      }
    }

    if (matches.length === 0) {
      return {
        classe_farmaco: '',
        molecola: '',
        matchType: 'none',
        ambiguous: true,
        clause: '',
        medications: []
      };
    }

    // Priorità a farmaci non ambigui rispetto ad antiepilettici/analgesici a doppia indicazione
    matches.sort((a, b) => Number(Boolean(a.ambiguous)) - Number(Boolean(b.ambiguous)));
    const primary = matches[0];
    return {
      classe_farmaco: primary.cls,
      molecola: matches.map((m) => m.molecule).join(' + '),
      matchType: primary.matchType,
      ambiguous: Boolean(primary.ambiguous) || matches.length > 1,
      clause: primary.clause,
      medications: matches.map((m) => ({
        classe_farmaco: m.cls,
        molecola: m.molecule,
        matchType: m.matchType,
        ambiguous: Boolean(m.ambiguous),
        clause: m.clause
      }))
    };
  }

  /**
   * Estrae numero, classi e molecole dei trattamenti precedentemente utilizzati per l'insonnia
   * (farmaci in clausole con trigger temporali/sospensione/inefficacia, esclusi mai assunti).
   */
  function extractPriorSleepMedications(cleanText) {
    const clauses = splitClauses(cleanText);
    const matches = [];
    const seenMolecules = new Set();

    for (const clause of clauses) {
      if (!isPriorTreatmentClause(clause)) continue;
      if (isNeverUsedOrFamilyClause(clause)) continue;

      for (const entry of DRUG_DICTIONARY) {
        const escaped = entry.term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const rx = new RegExp(`\\b${escaped}\\b`, 'i');
        const m = clause.match(rx);
        if (!m) continue;
        if (!seenMolecules.has(entry.molecule)) {
          seenMolecules.add(entry.molecule);
          matches.push({
            molecule: entry.molecule,
            cls: entry.cls,
            matchedText: m[0]
          });
        }
      }
    }

    const uniqueClasses = [];
    matches.forEach((m) => {
      if (!uniqueClasses.includes(m.cls)) uniqueClasses.push(m.cls);
    });

    return {
      count: matches.length,
      classes: uniqueClasses,
      molecules: matches.map((m) => m.molecule).join(', '),
      evidence: matches.map((m) => `${m.molecule} (${m.cls})`)
    };
  }

  /**
   * Estrae la durata della terapia in mesi, privilegiando la clausola del farmaco per l'insonnia.
   */
  function extractDurationMonths(cleanText, drugClause) {
    const currentYear = new Date().getFullYear();

    const parseFromSegment = (seg) => {
      if (!seg) return null;

      // "da circa 18 mesi", "da 6 mesi", "per 3 mesi"
      const mMonths = seg.match(/\b(?:da|per)\s+(?:circa\s+)?(\d{1,3})\s*mes[ei]\b/i);
      if (mMonths) {
        return { months: parseInt(mMonths[1], 10), exact: true, raw: mMonths[0] };
      }

      // "da 2 anni", "da circa 5 anni"
      const mYears = seg.match(/\b(?:da|per)\s+(?:circa\s+)?(\d{1,2})\s*ann[io]\b/i);
      if (mYears) {
        return { months: parseInt(mYears[1], 10) * 12, exact: true, raw: mYears[0] };
      }

      // "da 3 settimane"
      const mWeeks = seg.match(/\b(?:da|per)\s+(?:circa\s+)?(\d{1,2})\s*settiman[ea]\b/i);
      if (mWeeks) {
        const w = parseInt(mWeeks[1], 10);
        return { months: Math.max(1, Math.round(w / 4)), exact: true, raw: mWeeks[0] };
      }

      // "dal 2022"
      const mSinceYear = seg.match(/\bdal\s+(20\d{2}|19\d{2})\b/i);
      if (mSinceYear) {
        const yr = parseInt(mSinceYear[1], 10);
        if (yr <= currentYear) {
          return { months: Math.max(1, (currentYear - yr) * 12), exact: true, raw: mSinceYear[0] };
        }
      }

      // Espressioni vaghe ("da anni", "da lungo tempo", "cronica", "da molto tempo")
      const mVague = seg.match(/\b(?:da\s+(?:diversi\s+|molti\s+|alcuni\s+)?anni|da\s+(?:lungo\s+)?tempo|cronic[oa]|inveterat[oa])\b/i);
      if (mVague) {
        return { months: null, exact: false, vague: true, raw: mVague[0] };
      }

      return null;
    };

    // 1. Prima cerca nella clausola del farmaco per il sonno (o in clausole con parole chiave sonno)
    const fromDrug = parseFromSegment(drugClause);
    if (fromDrug) return fromDrug;

    const clauses = splitClauses(cleanText);
    for (const c of clauses) {
      if (/\b(?:insonn|sonno|ipnotic|dor|sleep|notturn)/i.test(c)) {
        const res = parseFromSegment(c);
        if (res) return res;
      }
    }

    // 2. Fallback su espressioni esplicite (escluse diagnosi neurologiche se c'è solo una durata)
    const nonNeuroClauses = clauses.filter(
      (c) => !/\b(?:diagnosi|esordio|malattia di|affett[oa] da)\b/i.test(c)
    );
    for (const c of nonNeuroClauses) {
      const res = parseFromSegment(c);
      if (res) return res;
    }

    return { months: null, exact: false, vague: false, raw: '' };
  }

  /**
   * Pipeline completa di estrazione locale per SATURN.
   */
  function analyzeVisitNote(rawText) {
    const normalized = normalizeText(rawText);
    if (!normalized) {
      return {
        cleanText: '',
        piiStrippedCount: 0,
        eta: null,
        sesso: '',
        categoria_neurologica: '',
        macro_categoria_neurologica: '',
        comorb_ipertensione: false,
        comorb_dislipidemia: false,
        comorb_diabete: false,
        comorb_obesita: false,
        comorb_insufficienza_renale: false,
        comorb_tiroide: false,
        comorb_cardiopatia_ischemica: false,
        comorb_insufficienza_cardiaca: false,
        comorb_valvulopatia: false,
        comorb_aritmie: false,
        comorb_vasculopatia_periferica: false,
        sonno_rls: false,
        sonno_altro_movimento: false,
        sonno_ritmo_circadiano: false,
        sonno_respiratorio: false,
        sonno_ipersonnia_centrale: false,
        sonno_rbd: false,
        sonno_parasonnia_rem: false,
        sonno_parasonnia_nrem: false,
        classe_farmaco: '',
        molecola: '',
        durata_mesi: null,
        farmaci_insonnia: [],
        trattamenti_precedenti_n: 0,
        trattamenti_precedenti_classi: [],
        trattamenti_precedenti_molecole: '',
        warnings: ['Inserire o incollare il testo della visita per avviare l’estrazione.'],
        diagnostics: { proxyInferred: [], priorMedEvidence: [], sleepEvidence: [] }
      };
    }

    const { eta, sesso } = extractAgeAndSex(normalized);
    const { cleanText, piiStrippedCount } = deidentifyText(normalized);
    const comorb = extractComorbidities(cleanText);
    const sleep = extractComorbidSleepDisorders(cleanText);
    const neuro = extractNeurologicalCategory(cleanText);
    const med = extractSleepMedication(cleanText);
    const priorMed = extractPriorSleepMedications(cleanText);
    const dur = extractDurationMonths(cleanText, med.clause);

    const farmaciInsonnia = (med.medications || []).map((m, idx) => {
      const clauseDur = extractDurationMonths(m.clause, m.clause);
      const resolvedDur =
        clauseDur && (clauseDur.months !== null || clauseDur.vague)
          ? clauseDur
          : idx === 0
            ? dur
            : { months: null, exact: false, vague: false, raw: '' };
      return {
        classe_farmaco: m.classe_farmaco,
        molecola: m.molecola,
        durata_mesi: resolvedDur.months,
        matchType: m.matchType,
        ambiguous: m.ambiguous,
        durationRaw: resolvedDur.raw,
        durationVague: Boolean(resolvedDur.vague)
      };
    });

    const warnings = [];
    if (eta === null) warnings.push('Età non rilevata');
    if (!sesso) warnings.push('Sesso non rilevato');
    if (neuro.category === 'Altra patologia neurologica / Non specificata') {
      warnings.push('Patologia neurologica da verificare');
    } else if (neuro.inferredByProxyOnly) {
      warnings.push(`Patologia neurologica inferita solo da terapia (${neuro.category}): confermare la diagnosi`);
    }
    if (neuro.multipleFound) warnings.push('Più patologie neurologiche rilevate: confermare la principale');
    if (!med.classe_farmaco) warnings.push('Farmaco per insonnia non rilevato');
    else if (med.ambiguous) warnings.push('Farmaco con possibile doppia indicazione o politerapia: verificare');
    if (dur.months === null) {
      warnings.push(
        dur.vague
          ? `Durata espressa in forma vaga ("${dur.raw}"): quantificare in mesi`
          : 'Durata della terapia (mesi) non rilevata'
      );
    }

    const combinedProxyInferred = [...comorb.proxyInferred, ...sleep.proxyInferred];

    return {
      cleanText,
      piiStrippedCount,
      eta,
      sesso,
      categoria_neurologica: neuro.category,
      macro_categoria_neurologica: neuro.macroCategory,
      comorb_ipertensione: comorb.ipertensione,
      comorb_dislipidemia: comorb.dislipidemia,
      comorb_diabete: comorb.diabete,
      comorb_obesita: comorb.obesita,
      comorb_insufficienza_renale: comorb.insufficienza_renale,
      comorb_tiroide: comorb.tiroide,
      comorb_cardiopatia_ischemica: comorb.cardiopatia_ischemica,
      comorb_insufficienza_cardiaca: comorb.insufficienza_cardiaca,
      comorb_valvulopatia: comorb.valvulopatia,
      comorb_aritmie: comorb.aritmie,
      comorb_vasculopatia_periferica: comorb.vasculopatia_periferica,
      sonno_rls: sleep.rls,
      sonno_altro_movimento: sleep.altro_movimento_sonno,
      sonno_ritmo_circadiano: sleep.ritmo_circadiano,
      sonno_respiratorio: sleep.respiratorio_sonno,
      sonno_ipersonnia_centrale: sleep.ipersonnia_centrale,
      sonno_rbd: sleep.rbd,
      sonno_parasonnia_rem: sleep.parasonnia_rem,
      sonno_parasonnia_nrem: sleep.parasonnia_nrem,
      classe_farmaco: med.classe_farmaco,
      molecola: med.molecola,
      durata_mesi: dur.months,
      farmaci_insonnia: farmaciInsonnia,
      trattamenti_precedenti_n: priorMed.count,
      trattamenti_precedenti_classi: priorMed.classes,
      trattamenti_precedenti_molecole: priorMed.molecules,
      warnings,
      diagnostics: {
        drugMatchType: med.matchType,
        comorbEvidence: [...comorb.evidence, ...sleep.evidence],
        sleepEvidence: sleep.evidence,
        proxyInferred: combinedProxyInferred,
        priorMedEvidence: priorMed.evidence,
        negatedOrFamilyNotes: [...comorb.negatedOrFamilyNotes, ...sleep.negatedOrFamilyNotes],
        durationRaw: dur.raw,
        matchedNeuroCategories: neuro.matchedCategories
      }
    };
  }

  return {
    SATURN_DRUG_CLASSES,
    DRUG_DICTIONARY,
    NEURO_CATEGORIES,
    COMORBIDITY_LABELS,
    SLEEP_DISORDER_LABELS,
    getNeuroMacroCategory,
    deidentifyText,
    detectPiiInMemo,
    analyzeVisitNote
  };
});
