import React, { useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import {
  ClipboardCheck,
  Cpu,
  HeartPulse,
  Apple,
  ShieldCheck,
  ChevronDown,
  ChevronUp,
  Download,
  FileDown,
  Loader2,
  CheckCircle2,
  FileText,
  ArrowRight,
  MousePointerClick,
} from 'lucide-react';
import {
  cleanClinicalMarkdown,
  splitSupervisorReport,
  buildDownloadableReport,
  humanizeFeature,
  humanizeLimeRule,
} from '../utils/clinical';
import { downloadClinicalPdfReport } from '../utils/pdfReport';

const PIPELINE_STEPS = [
  {
    id: 'intake',
    num: '01',
    name: 'Intake',
    role: 'Vitals validation & 20-feature encoding',
    icon: ClipboardCheck,
    tileFill: 'bg-[#e8f1fa] border-[#c8ddf1] dark:bg-[#212b3a] dark:border-[#374a63]',
    iconPill: 'bg-[#d4e5f7] text-[#355d87] dark:bg-[#2c3f59] dark:text-[#b6d4f2]',
    ring: 'ring-[#7a9fc4] border-[#7a9fc4]',
  },
  {
    id: 'ml_xai',
    num: '02',
    name: 'ML & XAI',
    role: 'Random Forest + TreeSHAP & LIME',
    icon: Cpu,
    tileFill: 'bg-[#f1ecfa] border-[#d9cef2] dark:bg-[#29233b] dark:border-[#443b63]',
    iconPill: 'bg-[#e1d6f5] text-[#56488a] dark:bg-[#3c335c] dark:text-[#d4c9f5]',
    ring: 'ring-[#8b7ec8] border-[#8b7ec8]',
  },
  {
    id: 'cardiologist',
    num: '03',
    name: 'Cardiologist',
    role: 'Pathophysiology & diagnostic roadmap',
    icon: HeartPulse,
    tileFill: 'bg-[#fceef0] border-[#edd0d6] dark:bg-[#332229] dark:border-[#593a47]',
    iconPill: 'bg-[#f5dae0] text-[#873b49] dark:bg-[#4e2d3a] dark:text-[#f2bcc7]',
    ring: 'ring-[#d97b8a] border-[#d97b8a]',
  },
  {
    id: 'lifestyle',
    num: '04',
    name: 'Lifestyle',
    role: 'Diet, sodium & exercise prescription',
    icon: Apple,
    tileFill: 'bg-[#e8f5ee] border-[#c6e4d4] dark:bg-[#20312b] dark:border-[#37594d]',
    iconPill: 'bg-[#d1ecde] text-[#28604c] dark:bg-[#2c4c41] dark:text-[#a8dac8]',
    ring: 'ring-[#6ba892] border-[#6ba892]',
  },
  {
    id: 'supervisor',
    num: '05',
    name: 'Supervisor',
    role: 'XAI audit & clinical consensus',
    icon: ShieldCheck,
    tileFill: 'bg-[#fcf3e6] border-[#ecd7bc] dark:bg-[#33291f] dark:border-[#5c4935]',
    iconPill: 'bg-[#f5e2c6] text-[#845322] dark:bg-[#4d3c28] dark:text-[#f0c99d]',
    ring: 'ring-[#d9a066] border-[#d9a066]',
  },
];

function AgentAccordion({
  cardRef,
  highlighted,
  isOpen,
  onToggle,
  title,
  subtitle,
  icon: Icon,
  cardTheme,
  iconPillClass,
  innerDivider,
  badge,
  children,
}) {
  return (
    <div
      ref={cardRef}
      className={`pastel-surface scroll-mt-24 overflow-hidden rounded-2xl border transition-all duration-200 hover:-translate-y-0.5 hover:shadow-xl ${cardTheme} ${
        highlighted ? 'ring-2 ring-[#8b7ec8] dark:ring-[#a599db]' : ''
      }`}
    >
      <button
        type="button"
        onClick={onToggle}
        className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left transition hover:bg-black/[0.02] dark:hover:bg-white/[0.03]"
      >
        <div className="flex items-center gap-3.5">
          <div
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${iconPillClass}`}
          >
            <Icon className="h-5 w-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-bold text-[#2f2c3f] sm:text-base dark:text-[#f2eefb]">
                {title}
              </h3>
              {badge}
            </div>
            <p className="text-xs text-[#5a566e] dark:text-[#b4aecb]">{subtitle}</p>
          </div>
        </div>
        <div className="rounded-lg p-1.5 text-[#6a6480] dark:text-[#a6a0bd]">
          {isOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </div>
      </button>

      {isOpen && (
        <div className={`border-t px-6 py-4 ${innerDivider}`}>
          {children}
        </div>
      )}
    </div>
  );
}

export default function MdtCommitteeTab({ assessment, assessedPatient }) {
  const [selectedStage, setSelectedStage] = useState('cardiologist');
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [openCards, setOpenCards] = useState({
    intake: false,
    ml_xai: false,
    cardiologist: true,
    lifestyle: true,
    supervisor: true,
  });

  const cardRefs = {
    intake: useRef(null),
    ml_xai: useRef(null),
    cardiologist: useRef(null),
    lifestyle: useRef(null),
    supervisor: useRef(null),
  };

  if (!assessment) {
    return (
      <div className="animate-fade-slide pastel-surface rounded-2xl border border-[#d8cef0] bg-[#f1ecfa]/95 p-10 text-center dark:border-[#41395c] dark:bg-[#262238]/90">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-[#8b7ec8] to-[#6fa3a9] text-[#fcfbff] shadow-md">
          <ShieldCheck className="h-7 w-7" />
        </div>
        <h3 className="mt-4 text-lg font-bold text-[#2f2c3f] dark:text-[#f2eefb]">
          Multi-Disciplinary Team (MDT) Awaiting Patient Profile
        </h3>
        <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-[#5a566e] dark:text-[#b4aecb]">
          Run a risk assessment from the clinical intake panel to inspect the interactive 5-agent
          committee pipeline, specialist notes, supervisor audit, and downloadable consensus report.
        </p>
      </div>
    );
  }

  const preds = assessment.prediction_results || {};
  const xai = assessment.xai_insights || {};
  const supervisorRaw = assessment.supervisor_evaluation || '';
  const { auditText, consensusText } = splitSupervisorReport(supervisorRaw);
  const isApproved = supervisorRaw.toUpperCase().includes('STATUS: APPROVED');

  const handleStageClick = (stageId) => {
    setSelectedStage(stageId);
    setOpenCards((prev) => ({ ...prev, [stageId]: true }));
    setTimeout(() => {
      cardRefs[stageId]?.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      });
    }, 60);
  };

  const toggleCard = (id) => {
    setSelectedStage(id);
    setOpenCards((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleDownloadPdf = async () => {
    setIsExportingPdf(true);
    try {
      await downloadClinicalPdfReport(assessedPatient || {}, assessment);
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handleDownload = () => {
    const markdown = buildDownloadableReport(assessedPatient || {}, assessment);
    const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'AgentXAI_Health_Clinical_Report.md';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const p = assessedPatient || {};

  return (
    <div className="animate-fade-slide space-y-6">
      {/* Interactive 5-Step Horizontal MDT Pipeline (Soft Periwinkle-Lilac #efeaf9) */}
      <div className="pastel-surface rounded-2xl border border-[#d8cff0] bg-[#efeaf9]/95 p-5 dark:border-[#41395c] dark:bg-[#262238]/90">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-[#2f2c3f] dark:text-[#f2eefb]">
              Interactive 5-Stage LangGraph Clinical Committee
            </h3>
            <p className="mt-0.5 flex items-center gap-1 text-[11px] text-[#5a566e] dark:text-[#b4aecb]">
              <MousePointerClick className="h-3.5 w-3.5 text-[#7c6fb9] dark:text-[#b4a9e6]" />
              Click any agent node to highlight, expand, and jump directly to its clinical record
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#b4dac9] bg-[#d8eee5] px-3 py-1 text-[11px] font-bold text-[#245946] dark:border-[#3c6959] dark:bg-[#234338] dark:text-[#b2dfce]">
            <CheckCircle2 className="h-3.5 w-3.5" />
            Consensus Reached
          </span>
        </div>

        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-5">
          {PIPELINE_STEPS.map((step, idx) => {
            const Icon = step.icon;
            const isSelected = selectedStage === step.id;
            return (
              <div key={step.id} className="flex items-stretch">
                <button
                  type="button"
                  onClick={() => handleStageClick(step.id)}
                  className={`group flex w-full flex-col justify-between rounded-xl border p-3.5 text-left transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md ${
                    step.tileFill
                  } ${isSelected ? `ring-2 shadow-sm ${step.ring}` : ''}`}
                >
                  <div className="flex items-center justify-between">
                    <div
                      className={`flex h-8 w-8 items-center justify-center rounded-lg transition-transform duration-200 group-hover:scale-105 ${step.iconPill}`}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    <span className="text-[10px] font-extrabold text-[#76708c] dark:text-[#9c96b5]">
                      {step.num}
                    </span>
                  </div>
                  <div className="mt-2.5">
                    <p className="text-xs font-bold text-[#2f2c3f] dark:text-[#f2eefb]">
                      {step.name}
                    </p>
                    <p className="mt-0.5 text-[11px] leading-snug text-[#5a566e] dark:text-[#b8b2ce]">
                      {step.role}
                    </p>
                  </div>
                </button>

                {idx < PIPELINE_STEPS.length - 1 && (
                  <div className="hidden items-center px-0.5 text-[#aba2cc] md:flex dark:text-[#575078]">
                    <ArrowRight className="h-3.5 w-3.5 animate-pulse" />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* 5 Agent Cards — Each with its own Soft Pastel Fill */}
      <div className="space-y-4">
        {/* 1. Intake = #e8f1fa */}
        <AgentAccordion
          cardRef={cardRefs.intake}
          highlighted={selectedStage === 'intake'}
          isOpen={openCards.intake}
          onToggle={() => toggleCard('intake')}
          title="1. Clinical Intake Agent"
          subtitle="Physiological sanity checks & 20-feature clinical vectorization"
          icon={ClipboardCheck}
          cardTheme="bg-[#e8f1fa]/95 border-[#c9ddf2] dark:bg-[#212b3a]/90 dark:border-[#374a63]"
          iconPillClass="bg-[#d4e5f7] text-[#355d87] dark:bg-[#2c3f59] dark:text-[#b6d4f2]"
          innerDivider="border-[#d3e3f4] bg-[#eef5fc]/60 dark:border-[#32445c] dark:bg-[#1b2431]/50"
          badge={
            <span className="rounded-full border border-[#b9d4ee] bg-[#d8e8f8] px-2.5 py-0.5 text-[11px] font-bold text-[#315880] dark:border-[#3d5678] dark:bg-[#2a3d57] dark:text-[#bed9f5]">
              VALIDATED
            </span>
          }
        >
          <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
            {[
              ['Demographics', `${p.Age ?? '—'} yrs • ${p.Sex === 'M' ? 'Male' : 'Female'}`],
              ['Chest Pain', p.ChestPainType ?? '—'],
              ['Resting BP', `${p.RestingBP ?? '—'} mm Hg`],
              ['Cholesterol', `${p.Cholesterol ?? '—'} mg/dL`],
              ['Fasting BS >120', p.FastingBS === 1 ? 'Yes' : 'No'],
              ['Resting ECG', p.RestingECG ?? '—'],
              ['Max Heart Rate', `${p.MaxHR ?? '—'} bpm`],
              ['Stress ECG', `${p.ST_Slope ?? '—'} • Oldpeak ${p.Oldpeak ?? 0} mm`],
            ].map(([k, v]) => (
              <div
                key={k}
                className="rounded-xl border border-[#cde0f2] bg-[#dfecf8]/70 px-3 py-2 dark:border-[#364963] dark:bg-[#263447]/70"
              >
                <p className="text-[10px] font-bold uppercase tracking-wide text-[#5c728a] dark:text-[#9cb4cf]">
                  {k}
                </p>
                <p className="mt-0.5 font-semibold text-[#2f2c3f] dark:text-[#f0ecfb]">{v}</p>
              </div>
            ))}
          </div>
        </AgentAccordion>

        {/* 2. ML & XAI = #f1ecfa */}
        <AgentAccordion
          cardRef={cardRefs.ml_xai}
          highlighted={selectedStage === 'ml_xai'}
          isOpen={openCards.ml_xai}
          onToggle={() => toggleCard('ml_xai')}
          title="2. ML & XAI Engine Node"
          subtitle="Quantitative Random Forest probability + TreeSHAP & LIME decomposition"
          icon={Cpu}
          cardTheme="bg-[#f1ecfa]/95 border-[#d9cef2] dark:bg-[#29233b]/90 dark:border-[#443b63]"
          iconPillClass="bg-[#e1d6f5] text-[#56488a] dark:bg-[#3c335c] dark:text-[#d4c9f5]"
          innerDivider="border-[#dfd5f4] bg-[#f5f1fc]/60 dark:border-[#3d3559] dark:bg-[#221d32]/50"
          badge={
            <span className="rounded-full border border-[#cfc1ec] bg-[#e5dcf7] px-2.5 py-0.5 text-[11px] font-bold text-[#524385] dark:border-[#4c4273] dark:bg-[#382f57] dark:text-[#d8cef7]">
              {((preds.risk_probability || 0) * 100).toFixed(1)}% • {preds.risk_category}
            </span>
          }
        >
          <div className="grid grid-cols-1 gap-4 text-xs md:grid-cols-2">
            <div className="rounded-xl border border-[#ded4f2] bg-[#eae3f8]/70 p-3.5 dark:border-[#423961] dark:bg-[#302947]/70">
              <p className="font-bold text-[#2f2c3f] dark:text-[#f0ecfb]">Top TreeSHAP Drivers</p>
              <ul className="mt-2 space-y-1.5 text-[#464259] dark:text-[#cfc9e3]">
                {(xai.top_positive_features || []).slice(0, 3).map((item, i) => (
                  <li key={i} className="flex justify-between gap-2">
                    <span>{humanizeFeature(item.feature)}</span>
                    <span className="font-bold text-[#9c4554] tabular-nums dark:text-[#eb9eab]">
                      +{Number(item.shap_value).toFixed(4)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="rounded-xl border border-[#ded4f2] bg-[#eae3f8]/70 p-3.5 dark:border-[#423961] dark:bg-[#302947]/70">
              <p className="font-bold text-[#2f2c3f] dark:text-[#f0ecfb]">
                Top LIME Decision Rules
              </p>
              <ul className="mt-2 space-y-1.5 text-[#464259] dark:text-[#cfc9e3]">
                {(xai.lime_rules || []).slice(0, 3).map((rule, i) => (
                  <li key={i} className="flex justify-between gap-2">
                    <span>{humanizeLimeRule(rule.rule)}</span>
                    <span
                      className={`font-bold tabular-nums ${
                        rule.weight >= 0
                          ? 'text-[#9c4554] dark:text-[#eb9eab]'
                          : 'text-[#2d6e58] dark:text-[#92cdb8]'
                      }`}
                    >
                      {rule.weight >= 0 ? '+' : ''}
                      {Number(rule.weight).toFixed(4)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </AgentAccordion>

        {/* 3. Cardiologist = #fceef0 */}
        <AgentAccordion
          cardRef={cardRefs.cardiologist}
          highlighted={selectedStage === 'cardiologist'}
          isOpen={openCards.cardiologist}
          onToggle={() => toggleCard('cardiologist')}
          title="3. Cardiologist Specialist Agent"
          subtitle="Pathophysiological interpretation of SHAP/LIME risk drivers & tiered diagnostic roadmap"
          icon={HeartPulse}
          cardTheme="bg-[#fceef0]/95 border-[#edd0d6] dark:bg-[#332229]/90 dark:border-[#593a47]"
          iconPillClass="bg-[#f5dae0] text-[#873b49] dark:bg-[#4e2d3a] dark:text-[#f2bcc7]"
          innerDivider="border-[#f0d8dd] bg-[#fdf3f5]/60 dark:border-[#4f333f] dark:bg-[#2a1c22]/50"
        >
          <div className="clinical-markdown">
            <ReactMarkdown>{cleanClinicalMarkdown(assessment.cardiologist_notes)}</ReactMarkdown>
          </div>
        </AgentAccordion>

        {/* 4. Lifestyle = #e8f5ee */}
        <AgentAccordion
          cardRef={cardRefs.lifestyle}
          highlighted={selectedStage === 'lifestyle'}
          isOpen={openCards.lifestyle}
          onToggle={() => toggleCard('lifestyle')}
          title="4. Preventive & Lifestyle Advisory Agent"
          subtitle="Evidence-based ACC/ESC dietary, sodium, hemodynamic & supervised exercise recommendations"
          icon={Apple}
          cardTheme="bg-[#e8f5ee]/95 border-[#c6e4d4] dark:bg-[#20312b]/90 dark:border-[#37594d]"
          iconPillClass="bg-[#d1ecde] text-[#28604c] dark:bg-[#2c4c41] dark:text-[#a8dac8]"
          innerDivider="border-[#d0e9dc] bg-[#eff8f3]/60 dark:border-[#304f44] dark:bg-[#1a2923]/50"
        >
          <div className="clinical-markdown">
            <ReactMarkdown>{cleanClinicalMarkdown(assessment.lifestyle_advisory)}</ReactMarkdown>
          </div>
        </AgentAccordion>

        {/* 5. Supervisor = #fcf3e6 */}
        <AgentAccordion
          cardRef={cardRefs.supervisor}
          highlighted={selectedStage === 'supervisor'}
          isOpen={openCards.supervisor}
          onToggle={() => toggleCard('supervisor')}
          title="5. Lead Physician Supervisor Audit"
          subtitle="Factual grounding verification against quantitative SHAP weights & clinical safety alignment"
          icon={ShieldCheck}
          cardTheme="bg-[#fcf3e6]/95 border-[#ecd7bc] dark:bg-[#33291f]/90 dark:border-[#5c4935]"
          iconPillClass="bg-[#f5e2c6] text-[#845322] dark:bg-[#4d3c28] dark:text-[#f0c99d]"
          innerDivider="border-[#efe0cb] bg-[#fdf7ee]/60 dark:border-[#52402e] dark:bg-[#2a2219]/50"
          badge={
            <span
              className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                isApproved
                  ? 'border-[#b0d8c7] bg-[#d8eee5] text-[#245946] dark:border-[#3c6959] dark:bg-[#234338] dark:text-[#b2dfce]'
                  : 'border-[#e6c49d] bg-[#fae6cf] text-[#7a4c1d] dark:border-[#755736] dark:bg-[#4d3822] dark:text-[#f5d5b0]'
              }`}
            >
              {isApproved ? 'STATUS: APPROVED' : 'REVIEWED'}
            </span>
          }
        >
          <div className="clinical-markdown">
            <ReactMarkdown>{auditText}</ReactMarkdown>
          </div>
        </AgentAccordion>
      </div>

      {/* Final Synthesized Consensus Report Card (Soft Lavender-Cream #f4effa) */}
      <div className="pastel-surface overflow-hidden rounded-2xl border border-[#d6ccf0] bg-[#f4effa]/95 dark:border-[#433b61] dark:bg-[#27223a]/90">
        <div className="flex flex-wrap items-center justify-between gap-3 bg-gradient-to-r from-[#8b7ec8] to-[#6fa3a9] px-6 py-4 text-[#fcfbff]">
          <div className="flex items-center gap-2.5">
            <FileText className="h-5 w-5 text-[#f4effa]" />
            <div>
              <h3 className="text-base font-bold">Final MDT Clinical Consensus Report</h3>
              <p className="text-xs text-[#f2eefb]/90">
                Synthesized &amp; audited multi-agent clinical summary ready for clinician review
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={isExportingPdf}
              className="inline-flex items-center gap-2 rounded-xl border border-[#c6e2d5] bg-[#e6f5ee] px-4 py-2 text-xs font-bold text-[#245946] shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#daf0e6] hover:shadow-md disabled:cursor-not-allowed disabled:opacity-70"
            >
              {isExportingPdf ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Generating PDF...</span>
                </>
              ) : (
                <>
                  <FileDown className="h-4 w-4" />
                  <span>Download Report (.pdf)</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleDownload}
              className="inline-flex items-center gap-2 rounded-xl border border-[#e3dcf5] bg-[#f4effa] px-4 py-2 text-xs font-bold text-[#4a4078] shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#ebe4f7] hover:shadow-md"
            >
              <Download className="h-4 w-4" />
              <span>Download Report (.md)</span>
            </button>
          </div>
        </div>

        <div className="p-6">
          <div className="clinical-markdown">
            <ReactMarkdown>
              {consensusText || cleanClinicalMarkdown(assessment.final_consensus_report)}
            </ReactMarkdown>
          </div>
        </div>
      </div>
    </div>
  );
}
