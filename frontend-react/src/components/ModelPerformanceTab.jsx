import React from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import {
  Award,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  Database,
} from 'lucide-react';

function MetricsTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-2xl border border-[#d4cde9] bg-[#f5f1fc]/95 px-3.5 py-2.5 text-xs shadow-lg backdrop-blur-md dark:border-[#443e61] dark:bg-[#27233a]/95">
      <p className="mb-1.5 font-bold text-[#2f2c3f] dark:text-[#f0ecfb]">{label}</p>
      <div className="space-y-1">
        {payload.map((entry) => (
          <div key={entry.dataKey} className="flex items-center justify-between gap-4">
            <span className="inline-flex items-center gap-1.5 text-[#5a566e] dark:text-[#c4bed9]">
              <span
                className="h-2.5 w-2.5 rounded-xs"
                style={{ backgroundColor: entry.color }}
              />
              {entry.name}
            </span>
            <span className="font-bold text-[#2f2c3f] tabular-nums dark:text-[#f2eefb]">
              {Number(entry.value).toFixed(2)}%
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function ModelPerformanceTab({ metricsData, loading, error, onRetry, isDark }) {
  if (loading) {
    return (
      <div className="animate-fade-slide space-y-5">
        <div className="grid grid-cols-2 gap-4 md:grid-cols-5">
          {[...Array(5)].map((_, i) => (
            <div
              key={i}
              className="pastel-surface h-28 animate-pulse rounded-2xl border border-[#d8cef0] bg-[#efeaf9] p-4 dark:border-[#3e3859] dark:bg-[#262238]"
            />
          ))}
        </div>
        <div className="pastel-surface h-80 animate-pulse rounded-2xl border border-[#cde0f3] bg-[#ebf3fb] p-6 dark:border-[#354861] dark:bg-[#202a38]" />
      </div>
    );
  }

  if (error || !metricsData) {
    return (
      <div className="animate-fade-slide pastel-surface rounded-2xl border border-[#ecd5ba] bg-[#fdf3e7]/95 p-8 text-center dark:border-[#5b4735] dark:bg-[#31271f]/90">
        <AlertCircle className="mx-auto h-9 w-9 text-[#c48748]" />
        <h3 className="mt-3 text-sm font-bold text-[#2f2c3f] dark:text-[#f2eefb]">
          Unable to load model telemetry from FastAPI
        </h3>
        <p className="mx-auto mt-1 max-w-md text-xs text-[#5a566e] dark:text-[#c4bed9]">
          {error || 'Make sure the FastAPI backend is running on http://localhost:8000.'}
        </p>
        <button
          type="button"
          onClick={onRetry}
          className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#8b7ec8] to-[#6fa3a9] px-4 py-2 text-xs font-bold text-[#fcfbff] shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          <span>Retry Fetch</span>
        </button>
      </div>
    );
  }

  const bestModel = metricsData.best_model || 'Random Forest';
  const criterion = metricsData.selection_criterion || 'Highest Recall / Sensitivity';
  const metrics = metricsData.metrics || {};
  const allModels = metricsData.all_models || {};

  const kpis = [
    {
      label: 'Accuracy',
      value: metrics.accuracy,
      sub: 'Overall correctness',
      highlight: false,
      cardClass: 'bg-[#eeeaf9]/95 border-[#d8cef0] dark:bg-[#28233a]/90 dark:border-[#423a5e]',
      accentBar: 'bg-[#8b7ec8]',
    },
    {
      label: 'Precision',
      value: metrics.precision,
      sub: 'Positive predictive value',
      highlight: false,
      cardClass: 'bg-[#e8f1fa]/95 border-[#c9ddf2] dark:bg-[#212b3a]/90 dark:border-[#374a63]',
      accentBar: 'bg-[#7a9fc4]',
    },
    {
      label: 'Recall (Sensitivity)',
      value: metrics.recall,
      sub: 'Primary safety metric',
      highlight: true,
      cardClass:
        'bg-[#e3f4ec]/95 border-[#a8d4c1] ring-2 ring-[#95cbb4]/60 dark:bg-[#1f322c]/90 dark:border-[#42705f] dark:ring-[#528c76]/40',
      accentBar: 'bg-[#6ba892]',
    },
    {
      label: 'F1-Score',
      value: metrics.f1,
      sub: 'Precision–Recall balance',
      highlight: false,
      cardClass: 'bg-[#fcf2e6]/95 border-[#ecd6bb] dark:bg-[#32281f]/90 dark:border-[#594735]',
      accentBar: 'bg-[#d9a066]',
    },
    {
      label: 'ROC-AUC',
      value: metrics.roc_auc,
      sub: 'Class separation',
      highlight: false,
      cardClass: 'bg-[#faeef1]/95 border-[#ecd0d7] dark:bg-[#33222a]/90 dark:border-[#593a47]',
      accentBar: 'bg-[#d97b8a]',
    },
  ];

  const chartData = Object.entries(allModels).map(([modelName, m]) => ({
    name: modelName.replace(' Classifier', '').replace(' Ensemble', ''),
    fullName: modelName,
    Accuracy: Number(((m.accuracy || 0) * 100).toFixed(2)),
    Precision: Number(((m.precision || 0) * 100).toFixed(2)),
    Recall: Number(((m.recall || 0) * 100).toFixed(2)),
    'F1-Score': Number(((m.f1 || 0) * 100).toFixed(2)),
    'ROC-AUC': Number(((m.roc_auc || 0) * 100).toFixed(2)),
  }));

  const axisTickColor = isDark ? '#b4aecb' : '#5a566e';
  const xAxisColor = isDark ? '#e6e2f5' : '#3e3a4f';
  const gridStroke = isDark ? 'rgba(180, 174, 203, 0.14)' : '#d4e4f3';

  return (
    <div className="animate-fade-slide space-y-6">
      {/* Header Banner — Soft Periwinkle (#ede9f8) */}
      <div className="pastel-surface flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#d6cef0] bg-[#ede9f8]/95 px-6 py-4 dark:border-[#40385c] dark:bg-[#262238]/90">
        <div className="flex items-center gap-3.5">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#d6ece2] text-[#28604c] dark:bg-[#2b4c41] dark:text-[#a8dac8]">
            <Award className="h-5 w-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-bold text-[#2f2c3f] dark:text-[#f2eefb]">
                Production Classifier: {bestModel}
              </h2>
              <span className="inline-flex items-center gap-1 rounded-full border border-[#b0d8c7] bg-[#d8eee5] px-2.5 py-0.5 text-[11px] font-bold text-[#245946] dark:border-[#3c6959] dark:bg-[#234338] dark:text-[#b2dfce]">
                <CheckCircle2 className="h-3 w-3" />
                Active Model
              </span>
            </div>
            <p className="text-xs text-[#5a566e] dark:text-[#b4aecb]">
              Selection Criterion: {criterion}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs text-[#5a566e] dark:text-[#c4bed9]">
          <span className="inline-flex items-center gap-1.5 rounded-xl border border-[#d3cde9] bg-[#e4dff4] px-3.5 py-1.5 font-medium dark:border-[#443d61] dark:bg-[#302b47]">
            <Database className="h-3.5 w-3.5 text-[#7c6fb9] dark:text-[#b4a9e6]" />
            Train: <strong className="text-[#2f2c3f] dark:text-[#f2eefb]">{metricsData.n_train}</strong>{' '}
            • Held-Out Test:{' '}
            <strong className="text-[#2f2c3f] dark:text-[#f2eefb]">{metricsData.n_test}</strong>
          </span>
        </div>
      </div>

      {/* 5 Soft Pastel KPI Cards */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-5">
        {kpis.map((kpi) => (
          <div
            key={kpi.label}
            className={`pastel-surface relative overflow-hidden rounded-2xl border p-4 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-xl ${kpi.cardClass}`}
          >
            <div className={`absolute inset-x-0 top-0 h-1 ${kpi.accentBar}`} />
            <div className="flex items-center justify-between gap-1 pt-1">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#5a566e] dark:text-[#b4aecb]">
                {kpi.label}
              </p>
              {kpi.highlight && (
                <span className="rounded-md bg-[#6ba892] px-1.5 py-0.5 text-[9px] font-bold uppercase text-[#f7fcf9]">
                  Safety
                </span>
              )}
            </div>
            <p
              className={`mt-2 text-2xl font-extrabold tabular-nums ${
                kpi.highlight
                  ? 'text-[#245946] dark:text-[#9bd4c0]'
                  : 'text-[#2f2c3f] dark:text-[#f2eefb]'
              }`}
            >
              {((kpi.value || 0) * 100).toFixed(1)}%
            </p>
            <p className="mt-1 text-[11px] text-[#5a566e] dark:text-[#b0aac7]">{kpi.sub}</p>
          </div>
        ))}
      </div>

      {/* Classifier Comparison Bar Chart — Soft Powder-Sky (#ebf3fb) */}
      <div className="pastel-surface rounded-2xl border border-[#cde0f3] bg-[#ebf3fb]/95 p-6 transition-all duration-200 hover:shadow-xl dark:border-[#354861] dark:bg-[#202a38]/90">
        <div className="mb-4">
          <h3 className="text-base font-bold text-[#2f2c3f] dark:text-[#f2eefb]">
            Trained Classifier Benchmark Comparison
          </h3>
          <p className="text-xs text-[#5a566e] dark:text-[#b4aecb]">
            Side-by-side held-out test set evaluation (N = {metricsData.n_test}) across all 4
            trained ensemble classifiers
          </p>
        </div>

        <div className="h-80 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 10, right: 20, left: 0, bottom: 8 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={gridStroke} />
              <XAxis dataKey="name" tick={{ fontSize: 12, fill: xAxisColor, fontWeight: 600 }} />
              <YAxis
                domain={[84, 96]}
                tick={{ fontSize: 11, fill: axisTickColor }}
                tickFormatter={(v) => `${v}%`}
              />
              <Tooltip
                content={<MetricsTooltip />}
                cursor={{ fill: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(139, 126, 200, 0.08)' }}
              />
              <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px', color: xAxisColor }} />
              <Bar dataKey="Accuracy" fill="#8b7ec8" radius={[5, 5, 0, 0]} maxBarSize={26} />
              <Bar dataKey="Precision" fill="#7a9fc4" radius={[5, 5, 0, 0]} maxBarSize={26} />
              <Bar dataKey="Recall" fill="#6ba892" radius={[5, 5, 0, 0]} maxBarSize={26} />
              <Bar dataKey="F1-Score" fill="#d9a066" radius={[5, 5, 0, 0]} maxBarSize={26} />
              <Bar dataKey="ROC-AUC" fill="#d97b8a" radius={[5, 5, 0, 0]} maxBarSize={26} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Benchmark Table — Soft Lilac-Cream (#f2eef9) */}
      <div className="pastel-surface overflow-hidden rounded-2xl border border-[#dad2ee] bg-[#f2eef9]/95 dark:border-[#3e3857] dark:bg-[#262236]/90">
        <div className="border-b border-[#dfd8f2] px-6 py-3.5 dark:border-[#38334f]">
          <h3 className="text-sm font-bold text-[#2f2c3f] dark:text-[#f2eefb]">
            Detailed Evaluation Table
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#e6e0f5] text-[11px] font-bold uppercase tracking-wider text-[#5a566e] dark:bg-[#302b47] dark:text-[#b4aecb]">
              <tr>
                <th className="px-6 py-3">Classifier</th>
                <th className="px-4 py-3 text-right">Accuracy</th>
                <th className="px-4 py-3 text-right">Precision</th>
                <th className="px-4 py-3 text-right text-[#27604c] dark:text-[#9bd4c0]">
                  Recall (Sensitivity)
                </th>
                <th className="px-4 py-3 text-right">F1-Score</th>
                <th className="px-6 py-3 text-right">ROC-AUC</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#dfd8f2] dark:divide-[#38334f]">
              {chartData.map((row) => {
                const isWinner = row.fullName === bestModel;
                return (
                  <tr
                    key={row.fullName}
                    className={
                      isWinner
                        ? 'bg-[#e4f3ec] font-semibold dark:bg-[#22362f]'
                        : 'hover:bg-[#ebe5f7]/60 dark:hover:bg-[#2f2a44]/60'
                    }
                  >
                    <td className="px-6 py-3.5 text-[#2f2c3f] dark:text-[#f2eefb]">
                      <div className="flex items-center gap-2">
                        <span>{row.fullName}</span>
                        {isWinner && (
                          <span className="rounded-full bg-[#6ba892] px-2 py-0.5 text-[10px] font-bold text-[#f7fcf9]">
                            Deployed
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-right tabular-nums text-[#464259] dark:text-[#cfc9e3]">
                      {row.Accuracy.toFixed(2)}%
                    </td>
                    <td className="px-4 py-3.5 text-right tabular-nums text-[#464259] dark:text-[#cfc9e3]">
                      {row.Precision.toFixed(2)}%
                    </td>
                    <td className="px-4 py-3.5 text-right font-bold tabular-nums text-[#245946] dark:text-[#9bd4c0]">
                      {row.Recall.toFixed(2)}%
                    </td>
                    <td className="px-4 py-3.5 text-right tabular-nums text-[#464259] dark:text-[#cfc9e3]">
                      {row['F1-Score'].toFixed(2)}%
                    </td>
                    <td className="px-6 py-3.5 text-right tabular-nums text-[#464259] dark:text-[#cfc9e3]">
                      {row['ROC-AUC'].toFixed(2)}%
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
