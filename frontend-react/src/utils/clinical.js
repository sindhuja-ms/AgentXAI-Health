// Uses relative `/api` paths on the same domain when VITE_API_URL is unset (Vercel single-domain deployment)
export const API_BASE = (import.meta.env.VITE_API_URL || '').trim().replace(/\/$/, '');

export const SEX_OPTIONS = [
  { value: 'M', label: 'Male' },
  { value: 'F', label: 'Female' },
];

export const CHEST_PAIN_OPTIONS = [
  { value: 'ASY', label: 'Asymptomatic (Silent / No Chest Pain)' },
  { value: 'ATA', label: 'Atypical Angina' },
  { value: 'NAP', label: 'Non-Anginal Pain' },
  { value: 'TA', label: 'Typical Angina' },
];

export const RESTING_ECG_OPTIONS = [
  { value: 'Normal', label: 'Normal Sinus Rhythm' },
  { value: 'ST', label: 'ST-T Wave Abnormality' },
  { value: 'LVH', label: 'Left Ventricular Hypertrophy (LVH)' },
];

export const ST_SLOPE_OPTIONS = [
  { value: 'Up', label: 'Upsloping (Normal Stress Response)' },
  { value: 'Flat', label: 'Flat (Ischemic Concern)' },
  { value: 'Down', label: 'Downsloping (High Ischemic Concern)' },
];

export const HIGH_RISK_PRESET = {
  Age: 58,
  Sex: 'M',
  ChestPainType: 'ASY',
  RestingBP: 140,
  Cholesterol: 280,
  FastingBS: 1,
  RestingECG: 'Normal',
  MaxHR: 125,
  ExerciseAngina: 'Y',
  Oldpeak: 2.2,
  ST_Slope: 'Flat',
};

export const MODERATE_RISK_PRESET = {
  Age: 52,
  Sex: 'M',
  ChestPainType: 'NAP',
  RestingBP: 132,
  Cholesterol: 235,
  FastingBS: 0,
  RestingECG: 'Normal',
  MaxHR: 142,
  ExerciseAngina: 'N',
  Oldpeak: 1.0,
  ST_Slope: 'Flat',
};

export const LOW_RISK_PRESET = {
  Age: 38,
  Sex: 'F',
  ChestPainType: 'ATA',
  RestingBP: 114,
  Cholesterol: 185,
  FastingBS: 0,
  RestingECG: 'Normal',
  MaxHR: 176,
  ExerciseAngina: 'N',
  Oldpeak: 0.0,
  ST_Slope: 'Up',
};

export const FEATURE_DISPLAY_NAMES = {
  Age: 'Patient Age',
  RestingBP: 'Resting Blood Pressure',
  Cholesterol: 'Serum Cholesterol',
  FastingBS: 'Fasting Blood Sugar (>120 mg/dL)',
  MaxHR: 'Maximum Heart Rate',
  Oldpeak: 'ST Depression (Oldpeak)',
  Sex_M: 'Sex: Male',
  Sex_F: 'Sex: Female',
  ChestPainType_ASY: 'Chest Pain: Asymptomatic',
  ChestPainType_ATA: 'Chest Pain: Atypical Angina',
  ChestPainType_NAP: 'Chest Pain: Non-Anginal',
  ChestPainType_TA: 'Chest Pain: Typical Angina',
  RestingECG_Normal: 'Resting ECG: Normal',
  RestingECG_ST: 'Resting ECG: ST-T Abnormality',
  RestingECG_LVH: 'Resting ECG: LVH',
  ExerciseAngina_Y: 'Exercise Angina: Yes',
  ExerciseAngina_N: 'Exercise Angina: No',
  ST_Slope_Up: 'ST Slope: Upsloping',
  ST_Slope_Flat: 'ST Slope: Flat',
  ST_Slope_Down: 'ST Slope: Downsloping',
};

export const FEATURE_CLINICAL_DESCRIPTIONS = {
  Age: 'Chronological age in years; arterial stiffness and cumulative atherosclerotic risk increase with age.',
  RestingBP: 'Resting systolic blood pressure (mm Hg); values ≥ 130–140 mm Hg elevate myocardial workload.',
  Cholesterol: 'Total serum cholesterol (mg/dL); elevated lipids accelerate coronary plaque accumulation.',
  FastingBS: 'Fasting blood glucose > 120 mg/dL, an indicator of insulin resistance or diabetic vascular risk.',
  MaxHR: 'Peak heart rate achieved during stress testing (bpm); blunted chronotropic response suggests reduced cardiac reserve.',
  Oldpeak: 'ST depression induced by exercise relative to rest (mm); higher values indicate subendocardial myocardial ischemia.',
  Sex_M: 'Biological male sex; epidemiologically associated with earlier onset of obstructive coronary artery disease.',
  Sex_F: 'Biological female sex; carries a lower baseline coronary risk profile prior to menopause.',
  ChestPainType_ASY: 'Asymptomatic chest pain profile—frequently linked to silent myocardial ischemia and delayed diagnosis.',
  ChestPainType_ATA: 'Atypical angina chest discomfort; lower obstructive CAD likelihood than classic or silent ischemic profiles.',
  ChestPainType_NAP: 'Non-anginal chest pain, more often musculoskeletal or gastrointestinal rather than ischemic.',
  ChestPainType_TA: 'Typical exertional angina—substernal chest pain provoked by exertion and relieved by rest.',
  RestingECG_Normal: 'Normal baseline 12-lead resting electrocardiogram without repolarization abnormalities.',
  RestingECG_ST: 'Resting ST-T wave abnormality indicating potential baseline repolarization strain or ischemia.',
  RestingECG_LVH: 'Left ventricular hypertrophy on resting ECG, reflecting chronic pressure overload or hypertension.',
  ExerciseAngina_Y: 'Chest pain triggered during physical exertion—a direct clinical symptom of supply-demand ischemia.',
  ExerciseAngina_N: 'Absence of exercise-provoked angina during stress testing.',
  ST_Slope_Up: 'Upsloping peak exercise ST segment—typically represents a normal physiological stress response.',
  ST_Slope_Flat: 'Flat peak exercise ST segment—strong electrocardiographic marker of coronary artery ischemia.',
  ST_Slope_Down: 'Downsloping peak exercise ST segment—highest-risk ischemic ECG pattern during stress.',
};

export function humanizeFeature(rawName) {
  return FEATURE_DISPLAY_NAMES[rawName] || rawName.replace(/_/g, ' ');
}

export function getFeatureDescription(rawOrRule) {
  if (!rawOrRule) return 'Clinical predictor evaluated by the cardiovascular ensemble model.';
  if (FEATURE_CLINICAL_DESCRIPTIONS[rawOrRule]) {
    return FEATURE_CLINICAL_DESCRIPTIONS[rawOrRule];
  }
  const keys = Object.keys(FEATURE_CLINICAL_DESCRIPTIONS).sort((a, b) => b.length - a.length);
  for (const key of keys) {
    if (rawOrRule.includes(key)) {
      return FEATURE_CLINICAL_DESCRIPTIONS[key];
    }
  }
  return 'Local decision boundary derived from patient clinical measurements.';
}

export function humanizeLimeRule(rule) {
  if (!rule) return '';
  let text = rule.trim();
  const keys = Object.keys(FEATURE_DISPLAY_NAMES).sort((a, b) => b.length - a.length);

  for (const key of keys) {
    if (text.includes(key)) {
      const label = FEATURE_DISPLAY_NAMES[key];
      const isBinary = key.includes('_') || key === 'FastingBS';
      if (isBinary) {
        if (new RegExp(`^${key}\\s*<=\\s*0(\\.0+)?$`).test(text)) {
          return `Absent: ${label}`;
        }
        if (
          new RegExp(
            `^(0(\\.0+)?\\s*<\\s*)?${key}\\s*(>|<=|>=)\\s*(0(\\.0+)?|1(\\.0+)?)$`
          ).test(text)
        ) {
          return text.includes('<= 0') ? `Absent: ${label}` : `Present: ${label}`;
        }
      }
      text = text.replace(key, label);
    }
  }
  return text;
}

export function cleanClinicalMarkdown(text) {
  if (!text) return '';
  return text.replace(/={10,}/g, '\n---\n').trim();
}

export function splitSupervisorReport(supervisorText = '') {
  const marker = 'FINAL MULTI-DISCIPLINARY TEAM';
  const idx = supervisorText.indexOf(marker);
  if (idx !== -1) {
    const audit = supervisorText
      .slice(0, idx)
      .replace(/={10,}\s*$/, '')
      .trim();
    const consensus = supervisorText
      .slice(idx)
      .replace(/^={10,}\s*/, '')
      .replace(/={10,}/g, '\n---\n')
      .trim();
    return {
      auditText: cleanClinicalMarkdown(audit),
      consensusText: consensus,
    };
  }
  const cleaned = cleanClinicalMarkdown(supervisorText);
  return { auditText: cleaned, consensusText: cleaned };
}

export function getRiskTheme(riskCategory) {
  if (riskCategory === 'High Risk') {
    return {
      heroCard:
        'bg-[#fdf0f2]/95 border-[#eccdd3] dark:bg-[#31212a]/90 dark:border-[#5b3946]',
      badge:
        'bg-[#f7d8de] text-[#7a2e3a] border-[#e4b6c0] dark:bg-[#522936] dark:text-[#f6cbd3] dark:border-[#784051]',
      dot: 'bg-[#b85c6b] dark:bg-[#e59aa7]',
      accentStart: '#d97b8a',
      accentEnd: '#b85c6b',
      trackLight: '#f3dce1',
      trackDark: 'rgba(217, 123, 138, 0.22)',
      textAccent: 'text-[#a24655] dark:text-[#eb9eab]',
      subBox:
        'bg-[#f7e5e9]/75 border-[#ebd0d6] dark:bg-[#3d2934]/75 dark:border-[#5c3d4a]',
      label: 'High Risk',
    };
  }
  if (riskCategory === 'Moderate Risk') {
    return {
      heroCard:
        'bg-[#fdf3e7]/95 border-[#ecd5ba] dark:bg-[#31271f]/90 dark:border-[#5b4735]',
      badge:
        'bg-[#fae6cf] text-[#7a4c1d] border-[#e6c49d] dark:bg-[#4d3822] dark:text-[#f5d5b0] dark:border-[#755736]',
      dot: 'bg-[#c48748] dark:bg-[#e7b47c]',
      accentStart: '#d9a066',
      accentEnd: '#bf8349',
      trackLight: '#f4e2cd',
      trackDark: 'rgba(217, 160, 102, 0.22)',
      textAccent: 'text-[#965f26] dark:text-[#ebb986]',
      subBox:
        'bg-[#f7ead9]/75 border-[#ead5bc] dark:bg-[#3c3025]/75 dark:border-[#5a4736]',
      label: 'Moderate Risk',
    };
  }
  return {
    heroCard:
      'bg-[#eaf6f1]/95 border-[#c6e3d7] dark:bg-[#1f2e29]/90 dark:border-[#37554b]',
    badge:
      'bg-[#d8eee5] text-[#245946] border-[#afd7c7] dark:bg-[#234539] dark:text-[#bce3d4] dark:border-[#3a6b5a]',
    dot: 'bg-[#56947e] dark:bg-[#8ec9b4]',
    accentStart: '#6ba892',
    accentEnd: '#528f7a',
    trackLight: '#d5eae1',
    trackDark: 'rgba(107, 168, 146, 0.22)',
    textAccent: 'text-[#2d6e58] dark:text-[#92cdb8]',
    subBox:
      'bg-[#deeee7]/75 border-[#c7e0d5] dark:bg-[#273a33]/75 dark:border-[#3b594f]',
    label: 'Low Risk',
  };
}

export function buildDownloadableReport(patient, assessment) {
  const preds = assessment?.prediction_results || {};
  const xai = assessment?.xai_insights || {};
  const prob = ((preds.risk_probability || 0) * 100).toFixed(1);
  const base = ((preds.base_expected_value || 0.5521) * 100).toFixed(1);
  const llmLabel =
    assessment?.llm_mode === 'live' ? 'Live Gemini (2.5 Flash)' : 'Clinical Fallback Engine';

  const posLines = (xai.top_positive_features || [])
    .map((f) => `- **${humanizeFeature(f.feature)}** (Recorded: ${f.value}) — \`+${Number(f.shap_value).toFixed(4)}\``)
    .join('\n');

  const negLines = (xai.top_negative_features || [])
    .map((f) => `- **${humanizeFeature(f.feature)}** (Recorded: ${f.value}) — \`${Number(f.shap_value).toFixed(4)}\``)
    .join('\n');

  const limeLines = (xai.lime_rules || [])
    .map((r) => {
      const sign = r.weight > 0 ? '+' : '';
      return `- **${humanizeLimeRule(r.rule)}** (\`${sign}${Number(r.weight).toFixed(4)}\`)`;
    })
    .join('\n');

  return [
    '# AgentXAI-Health — Cardiovascular Clinical Consensus Report',
    '',
    `- **Generated:** ${new Date().toLocaleString()}`,
    `- **Predicted Cardiovascular Risk:** **${prob}% (${preds.risk_category || 'Unknown'})**`,
    `- **Population Baseline Risk:** ${base}%`,
    `- **AI Reasoning Mode:** ${llmLabel}`,
    '',
    '---',
    '',
    '## 1. Patient Clinical Profile',
    '',
    '| Parameter | Value |',
    '|---|---|',
    `| Age | ${patient.Age} years |`,
    `| Sex | ${patient.Sex === 'M' ? 'Male' : 'Female'} |`,
    `| Chest Pain Type | ${patient.ChestPainType} |`,
    `| Resting Blood Pressure | ${patient.RestingBP} mm Hg |`,
    `| Serum Cholesterol | ${patient.Cholesterol} mg/dL |`,
    `| Fasting Blood Sugar > 120 mg/dL | ${patient.FastingBS === 1 ? 'Yes' : 'No'} |`,
    `| Resting ECG | ${patient.RestingECG} |`,
    `| Max Heart Rate | ${patient.MaxHR} bpm |`,
    `| Exercise-Induced Angina | ${patient.ExerciseAngina === 'Y' ? 'Yes' : 'No'} |`,
    `| Oldpeak (ST Depression) | ${patient.Oldpeak} mm |`,
    `| ST Slope | ${patient.ST_Slope} |`,
    '',
    '## 2. Local Explainability (SHAP & LIME)',
    '',
    '### Top Risk-Increasing Drivers (TreeSHAP)',
    posLines || '- None identified',
    '',
    '### Top Protective Factors (TreeSHAP)',
    negLines || '- None identified',
    '',
    '### Top Local Surrogate Rules (LIME)',
    limeLines || '- None identified',
    '',
    '---',
    '',
    '## 3. Multi-Disciplinary Team (MDT) Evaluations',
    '',
    '### Cardiologist Specialist Agent',
    assessment?.cardiologist_notes || '',
    '',
    '### Preventive & Lifestyle Advisory Agent',
    assessment?.lifestyle_advisory || '',
    '',
    '### Lead Physician Supervisor Audit & Final Consensus',
    cleanClinicalMarkdown(assessment?.final_consensus_report || ''),
  ].join('\n');
}
