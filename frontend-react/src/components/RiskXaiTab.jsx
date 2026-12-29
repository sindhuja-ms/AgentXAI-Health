import React, { useEffect, useRef, useState } from 'react';
import {
  ResponsiveContainer,
  RadialBarChart,
  RadialBar,
  PolarAngleAxis,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  Cell,
} from 'recharts';
import {
  TrendingUp,
  TrendingDown,
  Info,
  HeartPulse,
  Sparkles,
  Play,
  SlidersHorizontal,
  Wand2,
  Loader2,
  ArrowDownRight,
  ArrowUpRight,
  RotateCcw,
  FileDown,
} from 'lucide-react';
import {
  getRiskTheme,
  humanizeFeature,
  humanizeLimeRule,
  getFeatureDescription,
  HIGH_RISK_PRESET,
} from '../utils/clinical';
import { downloadClinicalPdfReport } from '../utils/pdfReport';

function useAnimatedNumber(target, duration = 750) {
  const [display, setDisplay] = useState(target);
  const previousRef = useRef(target);

  useEffect(() => {
    const startVal = previousRef.current;
    const endVal = target;
    if (startVal === endVal) {
      setDisplay(endVal);
      return;
    }

    let rafId;
    const startTime = performance.now();

    const step = (now) => {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = startVal + (endVal - startVal) * eased;
      setDisplay(current);
      if (progress < 1) {
        rafId = requestAnimationFrame(step);
      } else {
        previousRef.current = endVal;
      }
    };

    rafId = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(rafId);
      previousRef.current = endVal;
    };
  }, [target, duration]);

  return display;
}

function ShapTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const item = payload[0].payload;
  const isPos = item.shap_value > 0;
  return (
    <div className="max-w-xs rounded-2xl border border-[#d4cde9] bg-[#f5f1fc]/95 p-3.5 text-xs shadow-lg backdrop-blur-md dark:border-[#443e61] dark:bg-[#27233a]/95">
      <div className="flex items-center justify-between gap-3">
        <p className="font-bold text-[#2f2c3f] dark:text-[#f0ecfb]">{item.label}</p>
        <span
          className={`rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums ${
            isPos
              ? 'bg-[#f7dce1] text-[#853644] dark:bg-[#4e2a36] dark:text-[#f2bac4]'
              : 'bg-[#d9efe6] text-[#265d49] dark:bg-[#234338] dark:text-[#a8dac8]'
          }`}
        >
          {isPos ? '+' : ''}
          {item.shap_value.toFixed(4)}
        </span>
      </div>
      <p className="mt-1.5 text-[11px] leading-relaxed text-[#5a566e] dark:text-[#c4bed9]">
        {item.description}
      </p>
      <div className="mt-2 flex items-center justify-between border-t border-[#e1daf2] pt-2 text-[11px] dark:border-[#3c3654]">
        <span className="text-[#5a566e] dark:text-[#ada7c4]">
          Recorded: <strong className="text-[#2f2c3f] dark:text-[#f0ecfb]">{item.value}</strong>
        </span>
        <span
          className={`font-semibold ${
            isPos
              ? 'text-[#a24b5a] dark:text-[#eb9eab]'
              : 'text-[#31725c] dark:text-[#92cdb8]'
          }`}
        >
          {isPos ? '↑ Raises Risk' : '↓ Protective'}
        </span>
      </div>
    </div>
  );
}

function LimeTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const item = payload[0].payload;
  const isPos = item.weight > 0;
  return (
    <div className="max-w-xs rounded-2xl border border-[#cde3da] bg-[#eff8f4]/95 p-3.5 text-xs shadow-lg backdrop-blur-md dark:border-[#3b574d] dark:bg-[#20302b]/95">
      <div className="flex items-center justify-between gap-3">
        <p className="font-bold text-[#2f2c3f] dark:text-[#f0ecfb]">{item.label}</p>
        <span
          className={`rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums ${
            isPos
              ? 'bg-[#f7dce1] text-[#853644] dark:bg-[#4e2a36] dark:text-[#f2bac4]'
              : 'bg-[#d9efe6] text-[#265d49] dark:bg-[#234338] dark:text-[#a8dac8]'
          }`}
        >
          {isPos ? '+' : ''}
          {item.weight.toFixed(4)}
        </span>
      </div>
      <p className="mt-1.5 text-[11px] leading-relaxed text-[#5a566e] dark:text-[#c4bed9]">
        {item.description}
      </p>
      <p className="mt-2 border-t border-[#d8eae2] pt-1.5 font-mono text-[10px] text-[#76708c] dark:border-[#344e45] dark:text-[#98b4a9]">
        Threshold: {item.rawRule}
      </p>
    </div>
  );
}

export default function RiskXaiTab({
  assessment,
  assessedPatient,
  currentPatient,
  onQuickRun,
  onSimulateTweak,
  isSimulating,
  isLoading,
  isDark,
}) {
  const preds = assessment?.prediction_results || {};
  const xai = assessment?.xai_insights || {};
  const riskProb = Number(preds.risk_probability || 0);
  const targetPct = Number((riskProb * 100).toFixed(1));
  const animatedPct = useAnimatedNumber(targetPct, 750);
  const [isExportingPdf, setIsExportingPdf] = useState(false);

  const handleExportPdf = async () => {
    setIsExportingPdf(true);
    try {
      await downloadClinicalPdfReport(assessedPatient || currentPatient || {}, assessment);
    } finally {
      setIsExportingPdf(false);
    }
  };

  if (!assessment) {
    return (
      <div className="animate-fade-slide space-y-6">
        <div className="pastel-surface relative overflow-hidden rounded-2xl border border-[#d6cef0] bg-gradient-to-br from-[#eee9fa]/95 via-[#e9f2fa]/95 to-[#f9ecea]/95 p-8 dark:border-[#3d3757] dark:from-[#262238]/95 dark:via-[#232b3b]/95 dark:to-[#30232b]/95">
          <div className="relative flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
            <div className="max-w-2xl">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#8b7ec8] to-[#6fa3a9] px-3.5 py-1 text-xs font-bold text-[#fcfbff] shadow-xs">
                <Sparkles className="h-3.5 w-3.5" />
                Ready for Live Clinical Evaluation
              </span>
              <h2 className="mt-3 text-2xl font-extrabold tracking-tight text-[#2f2c3f] sm:text-3xl dark:text-[#f0ecfb]">
                Explainable Cardiovascular Risk &amp; Multi-Agent MDT
              </h2>
              <p className="mt-2.5 text-sm leading-relaxed text-[#5a566e] dark:text-[#c2bcd8]">
                Choose from 3 calibrated demo presets (High-Risk, Moderate, or Low-Risk) or adjust
                any of the 11 clinical vitals in the sidebar to inspect animated risk scores,
                interactive TreeSHAP &amp; LIME explanations, and live What-If lifestyle simulations.
              </p>
            </div>
            <div className="flex shrink-0 flex-col gap-2.5 sm:flex-row lg:flex-col">
              <button
                type="button"
                onClick={onQuickRun}
                disabled={isLoading}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#8b7ec8] to-[#6fa3a9] px-6 py-3.5 text-sm font-bold text-[#fcfbff] shadow-md shadow-[#7c71a8]/25 transition-all duration-200 hover:-translate-y-0.5 hover:from-[#7d6fbb] hover:to-[#61949a] hover:shadow-lg"
              >
                <Play className="h-4 w-4 fill-current" />
                <span>Run Assessment Now</span>
              </button>
              <div className="inline-flex items-center justify-center gap-1.5 text-xs text-[#5a566e] dark:text-[#aba5c4]">
                <SlidersHorizontal className="h-3.5 w-3.5" />
                <span>Interactive 11-parameter intake ready</span>
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {[
            {
              step: '01 • Predictive Engine',
              title: 'High-Sensitivity Random Forest',
              desc: 'Trained across 20 encoded clinical markers and selected for 91.2% Recall to minimize missed heart disease cases.',
              cardClass: 'bg-[#e8f1fa]/95 border-[#cbe0f2] dark:bg-[#212b3a]/90 dark:border-[#374a63]',
              badgeClass: 'bg-[#d4e5f7] text-[#355d87] dark:bg-[#2d4059] dark:text-[#b6d4f2]',
            },
            {
              step: '02 • Dual Local XAI',
              title: 'Interactive TreeSHAP + LIME',
              desc: 'Hover over any attribution bar for plain-English clinical definitions and simulate What-If lifestyle changes live.',
              cardClass: 'bg-[#f1ecfa]/95 border-[#d8cef0] dark:bg-[#29233b]/90 dark:border-[#433a61]',
              badgeClass: 'bg-[#e2d8f6] text-[#56488a] dark:bg-[#3d345c] dark:text-[#d5cbf5]',
            },
            {
              step: '03 • Supervised MDT',
              title: '5-Node LangGraph Committee',
              desc: 'Cardiologist, Lifestyle Specialist, and Lead Physician Supervisor collaborate and audit claims against XAI weights.',
              cardClass: 'bg-[#fceef0]/95 border-[#ecd0d6] dark:bg-[#332229]/90 dark:border-[#593a47]',
              badgeClass: 'bg-[#f5dae0] text-[#873b49] dark:bg-[#4e2d3a] dark:text-[#f2bcc7]',
            },
          ].map((card) => (
            <div
              key={card.step}
              className={`pastel-surface rounded-2xl border p-5 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-xl ${card.cardClass}`}
            >
              <span
                className={`inline-block rounded-lg px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide ${card.badgeClass}`}
              >
                {card.step}
              </span>
              <h3 className="mt-3 text-base font-bold text-[#2f2c3f] dark:text-[#f0ecfb]">
                {card.title}
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-[#5a566e] dark:text-[#c2bcd8]">
                {card.desc}
              </p>
            </div>
          ))}
        </div>
      </div>
    );
  }

  const baseProb = Number(preds.base_expected_value ?? 0.5521);
  const basePct = Number((baseProb * 100).toFixed(1));
  const deltaPct = Number((targetPct - basePct).toFixed(1));
  const riskCat = preds.risk_category || 'Moderate Risk';
  const theme = getRiskTheme(riskCat);

  const gaugeGradientId = `riskGaugeGrad-${riskCat.replace(/\s+/g, '')}`;
  const gaugeData = [{ name: 'Risk', value: targetPct, fill: `url(#${gaugeGradientId})` }];

  const topPos = xai.top_positive_features || [];
  const topNeg = xai.top_negative_features || [];

  const shapChartData = [
    ...topPos.map((f) => ({
      rawFeature: f.feature,
      label: humanizeFeature(f.feature),
      description: getFeatureDescription(f.feature),
      shap_value: Number(f.shap_value),
      value: f.value,
    })),
    ...topNeg.map((f) => ({
      rawFeature: f.feature,
      label: humanizeFeature(f.feature),
      description: getFeatureDescription(f.feature),
      shap_value: Number(f.shap_value),
      value: f.value,
    })),
  ].sort((a, b) => Math.abs(b.shap_value) - Math.abs(a.shap_value));

  const limeChartData = (xai.lime_rules || [])
    .slice(0, 5)
    .map((r) => ({
      label: humanizeLimeRule(r.rule),
      description: getFeatureDescription(r.rule),
      rawRule: r.rule,
      weight: Number(r.weight),
    }))
    .sort((a, b) => Math.abs(b.weight) - Math.abs(a.weight));

  const activePatient = currentPatient || assessedPatient || HIGH_RISK_PRESET;

  const whatIfActions = [
    {
      id: 'chol',
      label: 'Lower Cholesterol -40 mg/dL',
      icon: ArrowDownRight,
      disabled: activePatient.Cholesterol <= 100,
      accent:
        'border-[#c7dfef] bg-[#e6f0fa] text-[#2f4d6b] hover:bg-[#dae9f7] dark:border-[#39506b] dark:bg-[#233245] dark:text-[#bfd9f2]',
      apply: () => ({
        ...activePatient,
        Cholesterol: Math.max(100, Math.round(activePatient.Cholesterol - 40)),
      }),
    },
    {
      id: 'bp',
      label: 'Lower Resting BP -15 mmHg',
      icon: ArrowDownRight,
      disabled: activePatient.RestingBP <= 80,
      accent:
        'border-[#c1e1d3] bg-[#e7f5ef] text-[#285c49] hover:bg-[#daefe6] dark:border-[#365c4e] dark:bg-[#213830] dark:text-[#b2dfce]',
      apply: () => ({
        ...activePatient,
        RestingBP: Math.max(80, Math.round(activePatient.RestingBP - 15)),
      }),
    },
    {
      id: 'slope',
      label: 'Switch to Up ST Slope',
      icon: ArrowUpRight,
      disabled: activePatient.ST_Slope === 'Up',
      accent:
        'border-[#e8cbd1] bg-[#fcedee] text-[#7c3543] hover:bg-[#f8e1e4] dark:border-[#5e3b46] dark:bg-[#38232b] dark:text-[#f0bcc6]',
      apply: () => ({
        ...activePatient,
        ST_Slope: 'Up',
      }),
    },
    {
      id: 'angina',
      label: 'Resolve Exercise Angina',
      icon: ArrowDownRight,
      disabled: activePatient.ExerciseAngina === 'N',
      accent:
        'border-[#dacff0] bg-[#f5edfb] text-[#554482] hover:bg-[#ece0f7] dark:border-[#4b3e6b] dark:bg-[#2e2644] dark:text-[#d7cbf7]',
      apply: () => ({
        ...activePatient,
        ExerciseAngina: 'N',
      }),
    },
    {
      id: 'oldpeak',
      label: 'Reduce Oldpeak to 0.0 mm',
      icon: ArrowDownRight,
      disabled: Number(activePatient.Oldpeak) === 0,
      accent:
        'border-[#ead4b9] bg-[#f8efe2] text-[#7a4e21] hover:bg-[#f3e5d2] dark:border-[#5c4833] dark:bg-[#362b21] dark:text-[#eed0ac]',
      apply: () => ({
        ...activePatient,
        Oldpeak: 0.0,
      }),
    },
  ];

  const axisTickColor = isDark ? '#b4aecb' : '#5a566e';
  const yAxisTickColor = isDark ? '#e6e2f5' : '#3e3a4f';
  const shapGridStroke = isDark ? 'rgba(180, 174, 203, 0.14)' : '#d4e4f3';
  const limeGridStroke = isDark ? 'rgba(180, 174, 203, 0.14)' : '#d1e7de';

  return (
    <div className="animate-fade-slide space-y-6">
      {/* Live "What-If" Risk Simulator Bar (Soft Lilac Tint #f1ecfa) */}
      <div className="pastel-surface rounded-2xl border border-[#dad0f0] bg-[#f1ecfa]/95 p-4 dark:border-[#433b61] dark:bg-[#27223a]/90">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-[#8b7ec8] to-[#6fa3a9] text-[#fcfbff] shadow-xs">
              <Wand2 className="h-3.5 w-3.5" />
            </div>
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#524682] dark:text-[#cec6ee]">
                Live &ldquo;What-If&rdquo; Lifestyle &amp; Clinical Simulator
              </h3>
              <p className="text-[11px] text-[#5a566e] dark:text-[#b2acc9]">
                Click any intervention below to immediately re-score and watch the risk gauge &amp;
                SHAP drivers respond in real time
              </p>
            </div>
          </div>

          {isSimulating && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#8b7ec8] to-[#6fa3a9] px-3 py-1 text-xs font-semibold text-[#fcfbff] shadow-xs">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Recalculating...
            </span>
          )}
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          {whatIfActions.map((act) => {
            const Icon = act.icon;
            return (
              <button
                key={act.id}
                type="button"
                disabled={isSimulating || act.disabled}
                onClick={() => onSimulateTweak(act.apply())}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:translate-y-0 ${act.accent}`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{act.label}</span>
              </button>
            );
          })}

          <button
            type="button"
            disabled={isSimulating}
            onClick={() => onSimulateTweak(HIGH_RISK_PRESET)}
            title="Reset to High-Risk baseline patient"
            className="ml-auto inline-flex items-center gap-1 rounded-xl border border-[#d4cde9] bg-[#e8e3f6] px-2.5 py-1.5 text-xs font-semibold text-[#4b4466] transition hover:bg-[#ded7f2] hover:text-[#2f2c3f] disabled:opacity-50 dark:border-[#443e61] dark:bg-[#312c49] dark:text-[#d1cbe8]"
          >
            <RotateCcw className="h-3 w-3" />
            <span>Reset Demo</span>
          </button>
        </div>
      </div>

      {/* Risk Hero Summary Card (Blush-Cream / Butter-Peach / Mint-Sage) */}
      <div
        className={`pastel-surface relative overflow-hidden rounded-2xl border p-6 transition-all duration-200 hover:shadow-xl ${theme.heroCard}`}
      >
        <div className="relative grid grid-cols-1 items-center gap-6 lg:grid-cols-12">
          {/* Left: Risk Badge, Headline & Key Stats */}
          <div className="space-y-4 lg:col-span-8">
            <div className="flex flex-wrap items-center gap-2.5">
              <span
                className={`inline-flex items-center gap-2 rounded-full border px-4 py-1.5 text-sm font-bold ${theme.badge}`}
              >
                <span className={`h-2.5 w-2.5 rounded-full ${theme.dot}`} />
                {theme.label}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#dbd4ec] bg-[#f4effa]/80 px-3 py-1 text-xs font-semibold text-[#46405e] dark:border-[#453f61] dark:bg-[#2d2942]/80 dark:text-[#d7d2ec]">
                <HeartPulse className="h-3.5 w-3.5 text-[#8b7ec8] dark:text-[#b4a9e6]" />
                Model Prediction: {preds.predicted_class_label || 'Evaluated'}
              </span>
              <button
                type="button"
                onClick={handleExportPdf}
                disabled={isExportingPdf}
                className="ml-auto inline-flex items-center gap-1.5 rounded-xl border border-[#c6e2d5] bg-[#e6f5ee] px-3 py-1.5 text-xs font-bold text-[#245946] shadow-2xs transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#daf0e6] hover:shadow-md disabled:cursor-not-allowed disabled:opacity-70 dark:border-[#3b5e52] dark:bg-[#22352f] dark:text-[#a8dac8] dark:hover:bg-[#2a423a]"
              >
                {isExportingPdf ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>Generating PDF...</span>
                  </>
                ) : (
                  <>
                    <FileDown className="h-3.5 w-3.5" />
                    <span>Download Report (.pdf)</span>
                  </>
                )}
              </button>
            </div>

            <div>
              <h2 className="text-xl font-extrabold tracking-tight text-[#2f2c3f] sm:text-2xl dark:text-[#f2eefb]">
                <span className={`tabular-nums ${theme.textAccent}`}>
                  {animatedPct.toFixed(1)}%
                </span>{' '}
                Estimated Cardiovascular Disease Probability
              </h2>
              <p className="mt-1.5 text-sm text-[#5a566e] dark:text-[#c4bed9]">
                {deltaPct >= 0 ? (
                  <>
                    <span className="font-bold text-[#a24655] dark:text-[#eb9eab]">
                      +{deltaPct} percentage points above
                    </span>{' '}
                    the cohort baseline ({basePct}%), led by{' '}
                    <span className="font-semibold text-[#2f2c3f] dark:text-[#f2eefb]">
                      {topPos[0] ? humanizeFeature(topPos[0].feature) : 'key ischemic markers'}
                    </span>
                    .
                  </>
                ) : (
                  <>
                    <span className="font-bold text-[#2d6e58] dark:text-[#92cdb8]">
                      {Math.abs(deltaPct)} percentage points below
                    </span>{' '}
                    the cohort baseline ({basePct}%), supported by protective physiological
                    indicators.
                  </>
                )}
              </p>
            </div>

            {/* 4 Soft Tinted Inner Sub-Boxes (Zero solid white) */}
            <div className="grid grid-cols-2 gap-3 pt-1 sm:grid-cols-4">
              {[
                {
                  label: 'Patient',
                  val: `${assessedPatient?.Age}y • ${assessedPatient?.Sex === 'M' ? 'Male' : 'Female'}`,
                },
                { label: 'Baseline E[f(X)]', val: `${basePct}%` },
                {
                  label: 'BP / Chol',
                  val: `${assessedPatient?.RestingBP} / ${assessedPatient?.Cholesterol}`,
                },
                {
                  label: 'ST-Slope / Oldpeak',
                  val: `${assessedPatient?.ST_Slope} (${assessedPatient?.Oldpeak} mm)`,
                },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className={`rounded-xl border px-3.5 py-2.5 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md ${theme.subBox}`}
                >
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#6e6885] dark:text-[#a8a2bf]">
                    {stat.label}
                  </p>
                  <p className="mt-0.5 text-sm font-bold text-[#2f2c3f] tabular-nums dark:text-[#f2eefb]">
                    {stat.val}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Right: Animated Muted-Pastel Radial Gauge + Live Counter */}
          <div className="flex flex-col items-center justify-center lg:col-span-4">
            <div className="relative h-52 w-52">
              <ResponsiveContainer width="100%" height="100%">
                <RadialBarChart
                  cx="50%"
                  cy="50%"
                  innerRadius="72%"
                  outerRadius="98%"
                  barSize={18}
                  data={gaugeData}
                  startAngle={225}
                  endAngle={-45}
                >
                  <defs>
                    <linearGradient id={gaugeGradientId} x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0%" stopColor={theme.accentStart} />
                      <stop offset="100%" stopColor={theme.accentEnd} />
                    </linearGradient>
                  </defs>
                  <PolarAngleAxis type="number" domain={[0, 100]} angleAxisId={0} tick={false} />
                  <RadialBar
                    background={{ fill: isDark ? theme.trackDark : theme.trackLight }}
                    clockWise
                    dataKey="value"
                    cornerRadius={14}
                    animationDuration={850}
                  />
                </RadialBarChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-4xl font-extrabold tracking-tight text-[#2f2c3f] tabular-nums dark:text-[#f2eefb]">
                  {animatedPct.toFixed(1)}%
                </span>
                <span className="mt-1 text-[11px] font-bold uppercase tracking-wider text-[#6a6480] dark:text-[#aba5c4]">
                  Risk Score
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Side-by-Side Interactive Recharts XAI Charts */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        {/* SHAP Chart Card — Soft Powder-Sky (#ebf3fb) */}
        <div className="pastel-surface rounded-2xl border border-[#cde0f3] bg-[#ebf3fb]/95 p-5 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-xl dark:border-[#354861] dark:bg-[#202a38]/90">
          <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
            <div>
              <h3 className="text-base font-bold text-[#2f2c3f] dark:text-[#f0ecfb]">
                SHAP Feature Impact (TreeSHAP)
              </h3>
              <p className="text-xs text-[#5a566e] dark:text-[#b4aecb]">
                Hover any bar to view its plain-English clinical meaning &amp; attribution
              </p>
            </div>
            <div className="flex items-center gap-3 text-[11px] font-semibold">
              <span className="inline-flex items-center gap-1 text-[#994655] dark:text-[#eb9eab]">
                <span className="h-2.5 w-2.5 rounded-xs bg-[#de8392]" />
                Raises Risk
              </span>
              <span className="inline-flex items-center gap-1 text-[#2f6e59] dark:text-[#92cdb8]">
                <span className="h-2.5 w-2.5 rounded-xs bg-[#72b09e]" />
                Protective
              </span>
            </div>
          </div>

          <div className="h-80 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={shapChartData}
                layout="vertical"
                margin={{ top: 6, right: 24, left: 10, bottom: 6 }}
              >
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke={shapGridStroke} />
                <XAxis
                  type="number"
                  tick={{ fontSize: 11, fill: axisTickColor }}
                  tickFormatter={(v) => (v > 0 ? `+${v.toFixed(2)}` : v.toFixed(2))}
                />
                <YAxis
                  type="category"
                  dataKey="label"
                  width={158}
                  tick={{ fontSize: 11, fill: yAxisTickColor, fontWeight: 500 }}
                />
                <Tooltip
                  content={<ShapTooltip />}
                  cursor={{ fill: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(122, 159, 196, 0.12)' }}
                />
                <ReferenceLine x={0} stroke={axisTickColor} strokeWidth={1.5} />
                <Bar dataKey="shap_value" radius={[6, 6, 6, 6]} barSize={19} animationDuration={650}>
                  {shapChartData.map((entry, idx) => (
                    <Cell
                      key={`shap-${idx}`}
                      fill={entry.shap_value >= 0 ? '#de8392' : '#72b09e'}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* LIME Chart Card — Soft Sage-Mint (#ebf5f1) */}
        <div className="pastel-surface rounded-2xl border border-[#cbe4da] bg-[#ebf5f1]/95 p-5 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-xl dark:border-[#345247] dark:bg-[#1f2d28]/90">
          <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
            <div>
              <h3 className="text-base font-bold text-[#2f2c3f] dark:text-[#f0ecfb]">
                LIME Local Decision Rules (Top 5)
              </h3>
              <p className="text-xs text-[#5a566e] dark:text-[#b4aecb]">
                Hover any rule to inspect clinical context &amp; local threshold weight
              </p>
            </div>
            <div className="flex items-center gap-3 text-[11px] font-semibold">
              <span className="inline-flex items-center gap-1 text-[#994655] dark:text-[#eb9eab]">
                <span className="h-2.5 w-2.5 rounded-xs bg-[#de8392]" />
                Risk Rule
              </span>
              <span className="inline-flex items-center gap-1 text-[#2f6e59] dark:text-[#92cdb8]">
                <span className="h-2.5 w-2.5 rounded-xs bg-[#72b09e]" />
                Protective
              </span>
            </div>
          </div>

          <div className="h-80 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={limeChartData}
                layout="vertical"
                margin={{ top: 6, right: 24, left: 10, bottom: 6 }}
              >
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke={limeGridStroke} />
                <XAxis
                  type="number"
                  tick={{ fontSize: 11, fill: axisTickColor }}
                  tickFormatter={(v) => (v > 0 ? `+${v.toFixed(2)}` : v.toFixed(2))}
                />
                <YAxis
                  type="category"
                  dataKey="label"
                  width={172}
                  tick={{ fontSize: 11, fill: yAxisTickColor, fontWeight: 500 }}
                />
                <Tooltip
                  content={<LimeTooltip />}
                  cursor={{ fill: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(114, 176, 158, 0.12)' }}
                />
                <ReferenceLine x={0} stroke={axisTickColor} strokeWidth={1.5} />
                <Bar dataKey="weight" radius={[6, 6, 6, 6]} barSize={22} animationDuration={650}>
                  {limeChartData.map((entry, idx) => (
                    <Cell
                      key={`lime-${idx}`}
                      fill={entry.weight >= 0 ? '#de8392' : '#72b09e'}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Plain-English Clinical Explanation Summary (Soft Lavender-Cream #f2eef9) */}
      <div className="pastel-surface rounded-2xl border border-[#dbd3ee] bg-[#f2eef9]/95 p-5 dark:border-[#3e3857] dark:bg-[#262236]/90">
        <div className="flex items-center gap-2 text-sm font-bold text-[#2f2c3f] dark:text-[#f0ecfb]">
          <Info className="h-4 w-4 text-[#7c6fb9] dark:text-[#b4a9e6]" />
          <span>Plain-English Clinical Explanation</span>
        </div>
        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-[#ecd0d6] bg-[#faeef0] p-4 dark:border-[#593a47] dark:bg-[#322229]">
            <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[#853644] dark:text-[#f0b4bf]">
              <TrendingUp className="h-4 w-4" />
              <span>Primary Risk-Elevating Drivers</span>
            </div>
            <ul className="mt-2.5 space-y-2 text-xs text-[#464259] dark:text-[#cfc9e3]">
              {topPos.length > 0 ? (
                topPos.slice(0, 4).map((f, i) => (
                  <li key={i} className="flex items-center justify-between gap-2">
                    <span>
                      <strong className="text-[#2f2c3f] dark:text-[#f2eefb]">
                        {humanizeFeature(f.feature)}
                      </strong>{' '}
                      <span className="text-[#6a6480] dark:text-[#a6a0bd]">(Value: {f.value})</span>
                    </span>
                    <span className="rounded-md bg-[#f4d4db] px-1.5 py-0.5 font-bold text-[#853644] tabular-nums dark:bg-[#522e3c] dark:text-[#f4bec8]">
                      +{Number(f.shap_value).toFixed(3)}
                    </span>
                  </li>
                ))
              ) : (
                <li className="text-[#6a6480] dark:text-[#a6a0bd]">
                  No major risk-elevating drivers detected.
                </li>
              )}
            </ul>
          </div>

          <div className="rounded-xl border border-[#c5e2d5] bg-[#e6f4ee] p-4 dark:border-[#37584c] dark:bg-[#20322c]">
            <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[#265d49] dark:text-[#a8dac8]">
              <TrendingDown className="h-4 w-4" />
              <span>Protective / Mitigating Factors</span>
            </div>
            <ul className="mt-2.5 space-y-2 text-xs text-[#464259] dark:text-[#cfc9e3]">
              {topNeg.length > 0 ? (
                topNeg.slice(0, 4).map((f, i) => (
                  <li key={i} className="flex items-center justify-between gap-2">
                    <span>
                      <strong className="text-[#2f2c3f] dark:text-[#f2eefb]">
                        {humanizeFeature(f.feature)}
                      </strong>{' '}
                      <span className="text-[#6a6480] dark:text-[#a6a0bd]">(Value: {f.value})</span>
                    </span>
                    <span className="rounded-md bg-[#cfe8dd] px-1.5 py-0.5 font-bold text-[#265d49] tabular-nums dark:bg-[#2b4d41] dark:text-[#b2e0cf]">
                      {Number(f.shap_value).toFixed(3)}
                    </span>
                  </li>
                ))
              ) : (
                <li className="text-[#6a6480] dark:text-[#a6a0bd]">
                  No major protective factors offsetting risk.
                </li>
              )}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
