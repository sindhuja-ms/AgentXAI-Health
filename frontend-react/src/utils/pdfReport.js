import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  humanizeFeature,
  humanizeLimeRule,
  splitSupervisorReport,
  cleanClinicalMarkdown,
} from './clinical';

const PAGE_MARGIN = 14;
const CONTENT_WIDTH = 210 - PAGE_MARGIN * 2; // 182mm on A4 portrait
const PAGE_HEIGHT = 297;
const BOTTOM_LIMIT = PAGE_HEIGHT - 18;

const COLORS = {
  charcoal: [47, 44, 63],       // #2f2c3f
  slate: [90, 86, 110],         // #5a566e
  muted: [118, 112, 140],       // #76708c
  lavenderBg: [237, 233, 248],  // #ede9f8
  lavenderBorder: [214, 206, 240], // #d6cef0
  lavenderAccent: [139, 126, 200], // #8b7ec8
  sageBlueAccent: [111, 163, 169], // #6fa3a9
  skyBg: [235, 243, 251],       // #ebf3fb
  skyBorder: [205, 224, 243],   // #cde0f3
  mintBg: [235, 245, 241],      // #ebf5f1
  mintBorder: [203, 228, 218],  // #cbe4da
  blushBg: [252, 238, 240],     // #fceef0
  blushBorder: [237, 208, 214], // #edd0d6
  peachBg: [252, 243, 230],     // #fcf3e6
  peachBorder: [236, 215, 188], // #ecd7bc
  lilacBg: [241, 236, 250],     // #f1ecfa
  lilacBorder: [217, 206, 242], // #d9cef2
  roseText: [133, 54, 68],      // #853644
  roseBadge: [247, 216, 222],   // #f7d8de
  amberText: [122, 76, 29],     // #7a4c1d
  amberBadge: [250, 230, 207],  // #fae6cf
  sageText: [36, 89, 70],       // #245946
  sageBadge: [216, 238, 229],   // #d8eee5
};

const CHEST_PAIN_MAP = {
  ASY: 'Asymptomatic (ASY)',
  ATA: 'Atypical Angina (ATA)',
  NAP: 'Non-Anginal Pain (NAP)',
  TA: 'Typical Angina (TA)',
};

const RESTING_ECG_MAP = {
  Normal: 'Normal Sinus Rhythm',
  ST: 'ST-T Abnormality',
  LVH: 'Left Ventricular Hypertrophy',
};

function getRiskPalette(riskCategory) {
  if (riskCategory === 'High Risk') {
    return {
      bg: COLORS.blushBg,
      border: COLORS.blushBorder,
      badgeBg: COLORS.roseBadge,
      text: COLORS.roseText,
      accent: [217, 123, 138],
    };
  }
  if (riskCategory === 'Moderate Risk') {
    return {
      bg: COLORS.peachBg,
      border: COLORS.peachBorder,
      badgeBg: COLORS.amberBadge,
      text: COLORS.amberText,
      accent: [217, 160, 102],
    };
  }
  return {
    bg: COLORS.mintBg,
    border: COLORS.mintBorder,
    badgeBg: COLORS.sageBadge,
    text: COLORS.sageText,
    accent: [107, 168, 146],
  };
}

function ensureSpace(doc, y, neededMm) {
  if (y + neededMm > BOTTOM_LIMIT) {
    doc.addPage();
    return PAGE_MARGIN + 4;
  }
  return y;
}

function sanitizeInlineMarkdown(line) {
  return line
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/__(.*?)__/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/^\s*#{1,6}\s*/, '')
    .replace(/[•▪]/g, '-')
    .trim();
}

function drawSectionHeader(doc, y, title, subtitle, bgRgb, borderRgb, accentRgb, badgeText = '') {
  y = ensureSpace(doc, y, 22);

  doc.setFillColor(...bgRgb);
  doc.setDrawColor(...borderRgb);
  doc.setLineWidth(0.35);
  doc.roundedRect(PAGE_MARGIN, y, CONTENT_WIDTH, 13.5, 2.5, 2.5, 'FD');

  // Soft pastel accent bar on left edge
  doc.setFillColor(...accentRgb);
  doc.roundedRect(PAGE_MARGIN, y, 2.4, 13.5, 1.2, 1.2, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(...COLORS.charcoal);
  doc.text(title, PAGE_MARGIN + 5.5, y + 5.6);

  if (subtitle) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.8);
    doc.setTextColor(...COLORS.slate);
    doc.text(subtitle, PAGE_MARGIN + 5.5, y + 10.6);
  }

  if (badgeText) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    const badgeW = doc.getTextWidth(badgeText) + 6;
    const badgeX = PAGE_MARGIN + CONTENT_WIDTH - badgeW - 3.5;
    doc.setFillColor(...COLORS.sageBadge);
    doc.setDrawColor(...COLORS.mintBorder);
    doc.roundedRect(badgeX, y + 3.4, badgeW, 6.2, 2.5, 2.5, 'FD');
    doc.setTextColor(...COLORS.sageText);
    doc.text(badgeText, badgeX + 3, y + 7.6);
  }

  return y + 17;
}

function renderMarkdownSectionBody(doc, rawText, startY, accentRgb) {
  let y = startY;
  const cleaned = cleanClinicalMarkdown(rawText || '');
  const lines = cleaned.split(/\r?\n/);

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      y += 2;
      continue;
    }
    if (/^-{3,}$/.test(trimmed)) {
      y = ensureSpace(doc, y, 4);
      doc.setDrawColor(...COLORS.lavenderBorder);
      doc.setLineWidth(0.25);
      doc.line(PAGE_MARGIN + 3, y, PAGE_MARGIN + CONTENT_WIDTH - 3, y);
      y += 3.5;
      continue;
    }

    const isHeading = /^#{1,6}\s+/.test(trimmed) || /^[A-Z0-9\s()\-/]+:$/.test(trimmed);
    const isBullet = /^[-*]\s+/.test(trimmed);
    const isNumbered = /^\d+\.\s+/.test(trimmed);

    const text = sanitizeInlineMarkdown(
      isBullet ? trimmed.replace(/^[-*]\s+/, '') : trimmed
    );
    if (!text) continue;

    if (isHeading) {
      y = ensureSpace(doc, y, 9);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.2);
      doc.setTextColor(...COLORS.charcoal);
      const wrapped = doc.splitTextToSize(text, CONTENT_WIDTH - 6);
      doc.text(wrapped, PAGE_MARGIN + 3, y);
      y += wrapped.length * 4.4 + 1.5;
      continue;
    }

    const indent = isBullet ? 7 : isNumbered ? 4.5 : 3;
    const maxW = CONTENT_WIDTH - indent - 2;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.6);
    doc.setTextColor(...COLORS.charcoal);

    const wrapped = doc.splitTextToSize(text, maxW);
    const blockHeight = wrapped.length * 4.1 + 1.4;
    y = ensureSpace(doc, y, blockHeight);

    if (isBullet) {
      doc.setFillColor(...accentRgb);
      doc.circle(PAGE_MARGIN + 4.3, y - 1.1, 0.8, 'F');
    }

    doc.text(wrapped, PAGE_MARGIN + indent, y);
    y += blockHeight;
  }

  return y + 4;
}

export function buildPdfFileName(patient, assessment) {
  const age = patient?.Age ? `${patient.Age}y` : 'Patient';
  const rawCat = assessment?.prediction_results?.risk_category || 'Assessment';
  const cleanCat = rawCat.replace(/[^a-zA-Z0-9]+/g, '');
  return `AgentXAI-Health_Report_${age}_${cleanCat}.pdf`;
}

export async function downloadClinicalPdfReport(patient = {}, assessment = {}) {
  // Yield a frame so the calling button can render its "Generating PDF..." spinner immediately
  await new Promise((resolve) => setTimeout(resolve, 60));

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const preds = assessment.prediction_results || {};
  const xai = assessment.xai_insights || {};
  const riskProb = Number(preds.risk_probability || 0);
  const riskPct = (riskProb * 100).toFixed(1);
  const baseProb = Number(preds.base_expected_value ?? 0.5521);
  const basePct = (baseProb * 100).toFixed(1);
  const deltaPp = (riskProb * 100 - baseProb * 100).toFixed(1);
  const riskCat = preds.risk_category || 'Moderate Risk';
  const predClassLabel = preds.predicted_class_label || 'Evaluated';
  const llmLabel =
    assessment.llm_mode === 'live' ? 'Live Gemini (2.5 Flash)' : 'Clinical Fallback Engine';
  const timestamp = new Date().toLocaleString();

  let y = PAGE_MARGIN;

  // -----------------------------------------------------------------------
  // 1. Soft Pastel Header Banner
  // -----------------------------------------------------------------------
  doc.setFillColor(...COLORS.lavenderBg);
  doc.setDrawColor(...COLORS.lavenderBorder);
  doc.setLineWidth(0.4);
  doc.roundedRect(PAGE_MARGIN, y, CONTENT_WIDTH, 24, 3, 3, 'FD');

  doc.setFillColor(...COLORS.lavenderAccent);
  doc.roundedRect(PAGE_MARGIN, y, 3.2, 24, 1.5, 1.5, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13.5);
  doc.setTextColor(...COLORS.charcoal);
  doc.text('AgentXAI-Health', PAGE_MARGIN + 7, y + 8.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(...COLORS.slate);
  doc.text('Cardiac Risk & Multi-Agent Assessment Report', PAGE_MARGIN + 7, y + 14.2);

  doc.setFontSize(7.8);
  doc.setTextColor(...COLORS.muted);
  doc.text(
    'Explainable ML (Random Forest + TreeSHAP & LIME)  |  5-Node LangGraph MDT',
    PAGE_MARGIN + 7,
    y + 19.8
  );

  // Right-side timestamp & mode pill
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.6);
  doc.setTextColor(...COLORS.slate);
  doc.text(`Generated: ${timestamp}`, PAGE_MARGIN + CONTENT_WIDTH - 4, y + 8.5, {
    align: 'right',
  });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  const modePillW = doc.getTextWidth(llmLabel) + 7;
  const modePillX = PAGE_MARGIN + CONTENT_WIDTH - modePillW - 4;
  doc.setFillColor(...COLORS.mintBg);
  doc.setDrawColor(...COLORS.mintBorder);
  doc.roundedRect(modePillX, y + 12.2, modePillW, 6.4, 2.5, 2.5, 'FD');
  doc.setTextColor(...COLORS.sageText);
  doc.text(llmLabel, modePillX + 3.5, y + 16.5);

  y += 29;

  // -----------------------------------------------------------------------
  // 2. Risk Score Summary Card
  // -----------------------------------------------------------------------
  const riskPalette = getRiskPalette(riskCat);
  doc.setFillColor(...riskPalette.bg);
  doc.setDrawColor(...riskPalette.border);
  doc.setLineWidth(0.4);
  doc.roundedRect(PAGE_MARGIN, y, CONTENT_WIDTH, 26, 3, 3, 'FD');

  doc.setFillColor(...riskPalette.accent);
  doc.roundedRect(PAGE_MARGIN, y, 3, 26, 1.5, 1.5, 'F');

  // Probability readout
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(22);
  doc.setTextColor(...riskPalette.text);
  doc.text(`${riskPct}%`, PAGE_MARGIN + 8, y + 13.5);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(...COLORS.slate);
  doc.text('PREDICTED CARDIAC RISK', PAGE_MARGIN + 8, y + 19.5);

  // Risk badge & stats columns
  const badgeX = PAGE_MARGIN + 47;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  const catW = doc.getTextWidth(riskCat) + 9;
  doc.setFillColor(...riskPalette.badgeBg);
  doc.setDrawColor(...riskPalette.border);
  doc.roundedRect(badgeX, y + 5.2, catW, 7.6, 3, 3, 'FD');
  doc.setTextColor(...riskPalette.text);
  doc.text(riskCat, badgeX + 4.5, y + 10.2);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(...COLORS.charcoal);
  doc.text(`Model Classification: ${predClassLabel}`, badgeX, y + 18.8);

  const rightMetaX = PAGE_MARGIN + 115;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  doc.setTextColor(...COLORS.slate);
  doc.text(`Baseline Cohort Mean E[f(X)]:`, rightMetaX, y + 8.6);
  doc.text(`Delta vs Baseline:`, rightMetaX, y + 14.4);
  doc.text(`AI Reasoning Mode:`, rightMetaX, y + 20.2);

  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...COLORS.charcoal);
  doc.text(`${basePct}%`, PAGE_MARGIN + CONTENT_WIDTH - 4.5, y + 8.6, { align: 'right' });
  doc.setTextColor(...riskPalette.text);
  doc.text(
    `${Number(deltaPp) >= 0 ? '+' : ''}${deltaPp} pp`,
    PAGE_MARGIN + CONTENT_WIDTH - 4.5,
    y + 14.4,
    { align: 'right' }
  );
  doc.setTextColor(...COLORS.charcoal);
  doc.text(
    assessment.llm_mode === 'live' ? 'Live Gemini' : 'Clinical Fallback',
    PAGE_MARGIN + CONTENT_WIDTH - 4.5,
    y + 20.2,
    { align: 'right' }
  );

  y += 31.5;

  // -----------------------------------------------------------------------
  // 3. Patient Clinical Profile Summary Table
  // -----------------------------------------------------------------------
  y = drawSectionHeader(
    doc,
    y,
    '1. Patient Clinical Profile',
    '11 recorded demographic, hemodynamic, metabolic, and exercise-ECG parameters',
    COLORS.skyBg,
    COLORS.skyBorder,
    [122, 159, 196]
  );

  autoTable(doc, {
    startY: y,
    margin: { left: PAGE_MARGIN, right: PAGE_MARGIN },
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 8.3,
      cellPadding: 2.5,
      textColor: COLORS.charcoal,
      lineColor: COLORS.skyBorder,
      lineWidth: 0.25,
      fillColor: [246, 249, 253],
    },
    columnStyles: {
      0: { fontStyle: 'bold', fillColor: COLORS.skyBg, cellWidth: 42 },
      1: { cellWidth: 49 },
      2: { fontStyle: 'bold', fillColor: COLORS.skyBg, cellWidth: 44 },
      3: { cellWidth: 47 },
    },
    body: [
      [
        'Age',
        `${patient.Age ?? '—'} years`,
        'Biological Sex',
        patient.Sex === 'M' ? 'Male (M)' : patient.Sex === 'F' ? 'Female (F)' : '—',
      ],
      [
        'Resting BP',
        `${patient.RestingBP ?? '—'} mm Hg`,
        'Serum Cholesterol',
        `${patient.Cholesterol ?? '—'} mg/dL`,
      ],
      [
        'Chest Pain Type',
        CHEST_PAIN_MAP[patient.ChestPainType] || patient.ChestPainType || '—',
        'Fasting BS > 120',
        patient.FastingBS === 1 ? 'Yes (1)' : patient.FastingBS === 0 ? 'No (0)' : '—',
      ],
      [
        'Resting ECG',
        RESTING_ECG_MAP[patient.RestingECG] || patient.RestingECG || '—',
        'Max Heart Rate',
        `${patient.MaxHR ?? '—'} bpm`,
      ],
      [
        'Exercise Angina',
        patient.ExerciseAngina === 'Y' ? 'Yes (Y)' : patient.ExerciseAngina === 'N' ? 'No (N)' : '—',
        'Oldpeak (ST Depr.)',
        `${patient.Oldpeak ?? '—'} mm`,
      ],
      ['Peak Exercise ST Slope', `${patient.ST_Slope ?? '—'}`, 'Feature Count', '20 encoded features'],
    ],
    rowPageBreak: 'avoid',
  });

  y = doc.lastAutoTable.finalY + 7;

  // -----------------------------------------------------------------------
  // 4. Explainable AI (TreeSHAP & LIME) Attribution Tables
  // -----------------------------------------------------------------------
  y = drawSectionHeader(
    doc,
    y,
    '2. Local Explainable AI (TreeSHAP & LIME) Attributions',
    'Quantitative feature drivers pushing predicted risk upward or acting protectively',
    COLORS.lilacBg,
    COLORS.lilacBorder,
    COLORS.lavenderAccent
  );

  const shapRows = [
    ...(xai.top_positive_features || []).map((f) => [
      humanizeFeature(f.feature),
      String(f.value),
      `+${Number(f.shap_value).toFixed(4)}`,
      'Increases Risk',
    ]),
    ...(xai.top_negative_features || []).map((f) => [
      humanizeFeature(f.feature),
      String(f.value),
      Number(f.shap_value).toFixed(4),
      'Protective',
    ]),
  ];

  autoTable(doc, {
    startY: y,
    margin: { left: PAGE_MARGIN, right: PAGE_MARGIN },
    theme: 'grid',
    showHead: 'everyPage',
    rowPageBreak: 'avoid',
    head: [['TreeSHAP Clinical Feature', 'Recorded Value', 'SHAP Contribution', 'Risk Direction']],
    body: shapRows.length ? shapRows : [['No SHAP attributions available', '—', '—', '—']],
    headStyles: {
      fillColor: COLORS.skyBg,
      textColor: COLORS.charcoal,
      fontStyle: 'bold',
      fontSize: 8.3,
      lineColor: COLORS.skyBorder,
      lineWidth: 0.25,
    },
    styles: {
      font: 'helvetica',
      fontSize: 8.2,
      cellPadding: 2.4,
      textColor: COLORS.charcoal,
      lineColor: COLORS.skyBorder,
      lineWidth: 0.2,
      fillColor: [247, 250, 254],
    },
    alternateRowStyles: {
      fillColor: [240, 246, 252],
    },
    columnStyles: {
      1: { halign: 'center', cellWidth: 28 },
      2: { halign: 'right', fontStyle: 'bold', cellWidth: 32 },
      3: { halign: 'center', fontStyle: 'bold', cellWidth: 32 },
    },
    didParseCell(hookData) {
      if (hookData.section === 'body' && (hookData.column.index === 2 || hookData.column.index === 3)) {
        const direction = hookData.row.raw[3];
        if (direction === 'Increases Risk') {
          hookData.cell.styles.textColor = COLORS.roseText;
        } else if (direction === 'Protective') {
          hookData.cell.styles.textColor = COLORS.sageText;
        }
      }
    },
  });

  y = doc.lastAutoTable.finalY + 5.5;

  const limeRows = (xai.lime_rules || []).slice(0, 5).map((r) => {
    const w = Number(r.weight);
    return [
      humanizeLimeRule(r.rule),
      r.rule,
      `${w >= 0 ? '+' : ''}${w.toFixed(4)}`,
      w >= 0 ? 'Increases Risk' : 'Protective',
    ];
  });

  autoTable(doc, {
    startY: y,
    margin: { left: PAGE_MARGIN, right: PAGE_MARGIN },
    theme: 'grid',
    showHead: 'everyPage',
    rowPageBreak: 'avoid',
    head: [['Top-5 LIME Decision Rule (Plain English)', 'Model Condition', 'Weight', 'Direction']],
    body: limeRows.length ? limeRows : [['No LIME rules available', '—', '—', '—']],
    headStyles: {
      fillColor: COLORS.mintBg,
      textColor: COLORS.charcoal,
      fontStyle: 'bold',
      fontSize: 8.3,
      lineColor: COLORS.mintBorder,
      lineWidth: 0.25,
    },
    styles: {
      font: 'helvetica',
      fontSize: 8.1,
      cellPadding: 2.4,
      textColor: COLORS.charcoal,
      lineColor: COLORS.mintBorder,
      lineWidth: 0.2,
      fillColor: [246, 251, 249],
    },
    alternateRowStyles: {
      fillColor: [238, 247, 243],
    },
    columnStyles: {
      1: { cellWidth: 46, textColor: COLORS.slate },
      2: { halign: 'right', fontStyle: 'bold', cellWidth: 24 },
      3: { halign: 'center', fontStyle: 'bold', cellWidth: 30 },
    },
    didParseCell(hookData) {
      if (hookData.section === 'body' && (hookData.column.index === 2 || hookData.column.index === 3)) {
        const direction = hookData.row.raw[3];
        if (direction === 'Increases Risk') {
          hookData.cell.styles.textColor = COLORS.roseText;
        } else if (direction === 'Protective') {
          hookData.cell.styles.textColor = COLORS.sageText;
        }
      }
    },
  });

  y = doc.lastAutoTable.finalY + 8;

  // -----------------------------------------------------------------------
  // 5. Multi-Disciplinary Team (MDT) Specialist Evaluations
  // -----------------------------------------------------------------------
  const supervisorRaw = assessment.supervisor_evaluation || '';
  const { auditText, consensusText } = splitSupervisorReport(supervisorRaw);
  const isApproved = supervisorRaw.toUpperCase().includes('STATUS: APPROVED');

  // 5a. Cardiologist Specialist
  y = drawSectionHeader(
    doc,
    y,
    '3. Cardiologist Specialist Agent',
    'Pathophysiological risk interpretation & prioritized diagnostic roadmap',
    COLORS.blushBg,
    COLORS.blushBorder,
    [217, 123, 138]
  );
  y = renderMarkdownSectionBody(doc, assessment.cardiologist_notes, y, [217, 123, 138]);

  // 5b. Preventive & Lifestyle Advisory
  y = drawSectionHeader(
    doc,
    y,
    '4. Preventive & Lifestyle Advisory Agent',
    'Evidence-based ACC/ESC nutritional, sodium, hemodynamic & exercise care plan',
    COLORS.mintBg,
    COLORS.mintBorder,
    [107, 168, 146]
  );
  y = renderMarkdownSectionBody(doc, assessment.lifestyle_advisory, y, [107, 168, 146]);

  // 5c. Supervisor Audit
  y = drawSectionHeader(
    doc,
    y,
    '5. Lead Physician Supervisor Audit',
    'Factual grounding verification against SHAP/LIME weights & clinical safety check',
    COLORS.peachBg,
    COLORS.peachBorder,
    [217, 160, 102],
    isApproved ? 'STATUS: APPROVED' : 'REVIEWED'
  );
  y = renderMarkdownSectionBody(doc, auditText, y, [217, 160, 102]);

  // 5d. Final Consensus Report
  y = drawSectionHeader(
    doc,
    y,
    '6. Final Multi-Disciplinary Team (MDT) Consensus Report',
    'Unified clinical synthesis approved for clinician review',
    COLORS.lavenderBg,
    COLORS.lavenderBorder,
    COLORS.lavenderAccent
  );
  renderMarkdownSectionBody(
    doc,
    consensusText || assessment.final_consensus_report,
    y,
    COLORS.lavenderAccent
  );

  // -----------------------------------------------------------------------
  // 6. Subtle Pastel Page Footers (Page X of Y)
  // -----------------------------------------------------------------------
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p += 1) {
    doc.setPage(p);
    doc.setDrawColor(...COLORS.lavenderBorder);
    doc.setLineWidth(0.25);
    doc.line(PAGE_MARGIN, PAGE_HEIGHT - 12, PAGE_MARGIN + CONTENT_WIDTH, PAGE_HEIGHT - 12);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(...COLORS.muted);
    doc.text(
      'AgentXAI-Health • Cardiac Risk & Multi-Agent Assessment Report',
      PAGE_MARGIN,
      PAGE_HEIGHT - 7.5
    );
    doc.text(`Page ${p} of ${totalPages}`, PAGE_MARGIN + CONTENT_WIDTH, PAGE_HEIGHT - 7.5, {
      align: 'right',
    });
  }

  doc.save(buildPdfFileName(patient, assessment));
}

