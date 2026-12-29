import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  Users,
  BarChart3,
  ShieldAlert,
} from 'lucide-react';
import Navbar from './components/Navbar';
import IntakePanel from './components/IntakePanel';
import LoadingStepper from './components/LoadingStepper';
import RiskXaiTab from './components/RiskXaiTab';
import MdtCommitteeTab from './components/MdtCommitteeTab';
import ModelPerformanceTab from './components/ModelPerformanceTab';
import { API_BASE, HIGH_RISK_PRESET } from './utils/clinical';

const TABS = [
  { id: 'risk', label: 'Risk & XAI Explanation', icon: Activity },
  { id: 'mdt', label: 'Multi-Agent Committee (MDT)', icon: Users },
  { id: 'metrics', label: 'Model Performance', icon: BarChart3 },
];

export default function App() {
  const [patient, setPatient] = useState(HIGH_RISK_PRESET);
  const [activePreset, setActivePreset] = useState('high');
  const [activeTab, setActiveTab] = useState('risk');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [isDark, setIsDark] = useState(false);

  const [apiHealth, setApiHealth] = useState({ status: 'checking', modelName: '' });
  const [metricsData, setMetricsData] = useState(null);
  const [metricsLoading, setMetricsLoading] = useState(true);
  const [metricsError, setMetricsError] = useState('');

  const [assessment, setAssessment] = useState(null);
  const [assessedPatient, setAssessedPatient] = useState(null);
  const [isAssessing, setIsAssessing] = useState(false);
  const [isSimulating, setIsSimulating] = useState(false);
  const [assessError, setAssessError] = useState('');

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
  }, [isDark]);

  const fetchHealth = useCallback(async () => {
    setApiHealth((prev) => ({ ...prev, status: 'checking' }));
    try {
      const res = await fetch(`${API_BASE}/api/v1/health`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setApiHealth({
        status: 'online',
        modelName: data.model_name || 'Random Forest',
      });
    } catch {
      setApiHealth({ status: 'offline', modelName: '' });
    }
  }, []);

  const fetchMetrics = useCallback(async () => {
    setMetricsLoading(true);
    setMetricsError('');
    try {
      const res = await fetch(`${API_BASE}/api/v1/model-metrics`);
      if (!res.ok) throw new Error(`Failed with HTTP ${res.status}`);
      const data = await res.json();
      setMetricsData(data);
    } catch (err) {
      setMetricsError(err.message || 'Could not reach /api/v1/model-metrics');
    } finally {
      setMetricsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchHealth();
    fetchMetrics();
  }, [fetchHealth, fetchMetrics]);

  const handleFieldChange = (field, value) => {
    setPatient((prev) => ({ ...prev, [field]: value }));
    setActivePreset(null);
  };

  const handleApplyPreset = (presetValues, presetKey) => {
    setPatient({ ...presetValues });
    setActivePreset(presetKey);
  };

  const executeAssessment = async (payload, { inlineSimulation = false } = {}) => {
    if (inlineSimulation) {
      setIsSimulating(true);
    } else {
      setIsAssessing(true);
      if (activeTab === 'metrics') {
        setActiveTab('risk');
      }
    }
    setAssessError('');

    try {
      const res = await fetch(`${API_BASE}/api/v1/assess`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        let detail = `Backend returned HTTP ${res.status}`;
        try {
          const errJson = await res.json();
          if (typeof errJson.detail === 'string') {
            detail = errJson.detail;
          } else if (Array.isArray(errJson.detail)) {
            detail = errJson.detail.map((d) => `${d.loc?.slice(-1)}: ${d.msg}`).join('; ');
          }
        } catch {
          // ignore JSON parse error
        }
        throw new Error(detail);
      }
      const data = await res.json();
      setAssessment(data);
      setAssessedPatient({ ...payload });
      setApiHealth((prev) => ({ ...prev, status: 'online' }));
    } catch (err) {
      setAssessError(
        err.message === 'Failed to fetch'
          ? 'Cannot connect to the API backend (/api/v1/assess). Verify the backend service is running and try again.'
          : err.message
      );
    } finally {
      setIsAssessing(false);
      setIsSimulating(false);
    }
  };

  const handleRunAssessment = () => executeAssessment(patient, { inlineSimulation: false });

  const handleSimulateTweak = (updatedPatient) => {
    setPatient(updatedPatient);
    setActivePreset(null);
    executeAssessment(updatedPatient, { inlineSimulation: true });
  };

  return (
    <div className="clinical-mesh-bg flex min-h-screen flex-col text-[#2f2c3f] dark:text-[#e7e4f3]">
      <Navbar
        apiHealth={apiHealth}
        onRefreshHealth={() => {
          fetchHealth();
          fetchMetrics();
        }}
        llmMode={assessment?.llm_mode || 'deterministic_fallback'}
        sidebarOpen={sidebarOpen}
        onToggleSidebar={() => setSidebarOpen((prev) => !prev)}
        isDark={isDark}
        onToggleTheme={() => setIsDark((prev) => !prev)}
      />

      <div className="mx-auto flex w-full max-w-[1600px] flex-1">
        {/* Desktop Collapsible Left Intake Panel (#e9e6f6) */}
        {sidebarOpen && (
          <aside className="hidden w-80 shrink-0 border-r border-[#d3cde9] lg:block xl:w-[340px] dark:border-[#38334f]">
            <div className="sticky top-16 h-[calc(100vh-4rem)]">
              <IntakePanel
                patient={patient}
                onChangeField={handleFieldChange}
                onApplyPreset={handleApplyPreset}
                activePreset={activePreset}
                onSubmit={handleRunAssessment}
                isLoading={isAssessing || isSimulating}
              />
            </div>
          </aside>
        )}

        {/* Mobile Drawer Overlay */}
        {sidebarOpen && (
          <div className="fixed inset-0 z-40 flex lg:hidden">
            <div
              className="fixed inset-0 bg-[#242038]/40 backdrop-blur-xs"
              onClick={() => setSidebarOpen(false)}
            />
            <div className="relative z-10 h-full w-80 max-w-[85vw] shadow-2xl">
              <IntakePanel
                patient={patient}
                onChangeField={handleFieldChange}
                onApplyPreset={handleApplyPreset}
                activePreset={activePreset}
                onSubmit={() => {
                  setSidebarOpen(false);
                  handleRunAssessment();
                }}
                isLoading={isAssessing || isSimulating}
                onCloseMobile={() => setSidebarOpen(false)}
              />
            </div>
          </div>
        )}

        {/* Main Workspace Area */}
        <main className="flex min-w-0 flex-1 flex-col">
          <div className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
            {/* Soft Pastel Tab Strip */}
            <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
              <nav
                className="pastel-surface inline-flex flex-wrap gap-1.5 rounded-2xl border border-[#d3cde9] bg-[#e6e1f5]/90 p-1.5 dark:border-[#3e3857] dark:bg-[#262238]/90"
                aria-label="Dashboard sections"
              >
                {TABS.map((tab) => {
                  const Icon = tab.icon;
                  const active = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveTab(tab.id)}
                      className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-all duration-200 sm:text-sm ${
                        active
                          ? 'bg-gradient-to-r from-[#8b7ec8] to-[#6fa3a9] text-[#fcfbff] shadow-sm shadow-[#7c71a8]/25'
                          : 'text-[#5a566e] hover:bg-[#f2eefb]/80 hover:text-[#2f2c3f] dark:text-[#b4aecb] dark:hover:bg-[#312c49]/80 dark:hover:text-[#f2eefb]'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                      <span>{tab.label}</span>
                    </button>
                  );
                })}
              </nav>
            </div>

            {/* Assessment Error Alert */}
            {assessError && (
              <div className="animate-fade-slide mb-6 flex items-start gap-3 rounded-2xl border border-[#e6b9c2] bg-[#fae5e9] px-4 py-3 text-xs text-[#7a2e3a] shadow-xs dark:border-[#6e3d4c] dark:bg-[#3b222b] dark:text-[#f2c2cb]">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#b85c6b] dark:text-[#e59aa7]" />
                <div>
                  <p className="font-bold">Assessment Request Failed</p>
                  <p className="mt-0.5">{assessError}</p>
                </div>
              </div>
            )}

            {/* Tab Content or Loading Stepper */}
            {isAssessing && activeTab !== 'metrics' ? (
              <LoadingStepper />
            ) : (
              <div key={activeTab}>
                {activeTab === 'risk' && (
                  <RiskXaiTab
                    assessment={assessment}
                    assessedPatient={assessedPatient}
                    currentPatient={patient}
                    onQuickRun={handleRunAssessment}
                    onSimulateTweak={handleSimulateTweak}
                    isSimulating={isSimulating}
                    isLoading={isAssessing}
                    isDark={isDark}
                  />
                )}
                {activeTab === 'mdt' && (
                  <MdtCommitteeTab
                    assessment={assessment}
                    assessedPatient={assessedPatient}
                  />
                )}
                {activeTab === 'metrics' && (
                  <ModelPerformanceTab
                    metricsData={metricsData}
                    loading={metricsLoading}
                    error={metricsError}
                    onRetry={fetchMetrics}
                    isDark={isDark}
                  />
                )}
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
