import React from 'react';
import {
  HeartPulse,
  Sparkles,
  ShieldCheck,
  RefreshCw,
  PanelLeftOpen,
  PanelLeftClose,
  Sun,
  Moon,
} from 'lucide-react';

export default function Navbar({
  apiHealth,
  onRefreshHealth,
  llmMode,
  sidebarOpen,
  onToggleSidebar,
  isDark,
  onToggleTheme,
}) {
  const isOnline = apiHealth.status === 'online';
  const isChecking = apiHealth.status === 'checking';

  return (
    <header className="sticky top-0 z-30 border-b border-[#d6cef0] bg-[#ede9f8]/90 backdrop-blur-xl shadow-xs shadow-[#7c71a8]/10 dark:border-[#37334c] dark:bg-[#221f32]/90 dark:shadow-black/30">
      <div className="mx-auto flex h-16 max-w-[1600px] items-center justify-between px-4 sm:px-6">
        {/* Left: Sidebar toggle + Pastel Brand */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onToggleSidebar}
            title={sidebarOpen ? 'Collapse intake panel' : 'Open intake panel'}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#d3cde9] bg-[#e5e0f4] text-[#4b4566] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#ddd6f1] hover:text-[#2f2c3f] dark:border-[#403b59] dark:bg-[#2d2942] dark:text-[#cfc9e8] dark:hover:bg-[#383352]"
          >
            {sidebarOpen ? (
              <PanelLeftClose className="h-4 w-4" />
            ) : (
              <PanelLeftOpen className="h-4 w-4" />
            )}
          </button>

          <div className="flex items-center gap-3">
            <div className="animate-soft-glow flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#8b7ec8] to-[#6fa3a9] text-[#fcfbff] shadow-sm shadow-[#7c71a8]/25">
              <HeartPulse className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="bg-gradient-to-r from-[#524682] to-[#477c82] bg-clip-text text-base font-extrabold tracking-tight text-transparent sm:text-lg dark:from-[#d4ccf5] dark:to-[#a7d4d9]">
                  AgentXAI-Health
                </span>
                <span className="hidden rounded-full border border-[#d3cde9] bg-[#e3def4] px-2.5 py-0.5 text-[11px] font-bold text-[#52487d] sm:inline-block dark:border-[#474166] dark:bg-[#312c49] dark:text-[#cec6ee]">
                  Cardiac AI Suite
                </span>
              </div>
              <p className="hidden text-xs text-[#5a566e] md:block dark:text-[#b4aecb]">
                Explainable ML (TreeSHAP &amp; LIME) + LangGraph Multi-Agent MDT
              </p>
            </div>
          </div>
        </div>

        {/* Right: AI Mode Pill + Live API Status + Dark/Light Toggle */}
        <div className="flex items-center gap-2 sm:gap-2.5">
          {/* AI Mode Pill */}
          {llmMode === 'live' ? (
            <div className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#8b7ec8] to-[#6fa3a9] px-3 py-1.5 text-xs font-semibold text-[#fcfbff] shadow-xs">
              <Sparkles className="h-3.5 w-3.5" />
              <span>Live Gemini</span>
            </div>
          ) : (
            <div className="inline-flex items-center gap-1.5 rounded-full border border-[#c3dfd4] bg-[#e2f2eb] px-3 py-1.5 text-xs font-semibold text-[#2d624f] dark:border-[#3c6154] dark:bg-[#233b33] dark:text-[#b5dfd0]">
              <ShieldCheck className="h-3.5 w-3.5 text-[#5a9681] dark:text-[#8ec9b4]" />
              <span>Clinical Fallback</span>
            </div>
          )}

          {/* Live API Health Dot */}
          <div className="inline-flex items-center gap-2 rounded-full border border-[#d3cde9] bg-[#e6e1f5]/90 px-3 py-1.5 text-xs font-semibold text-[#3f3a54] dark:border-[#403b59] dark:bg-[#2c2840] dark:text-[#dcd7ee]">
            <span className="relative flex h-2.5 w-2.5">
              {isOnline && (
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#7dbba4] opacity-75" />
              )}
              <span
                className={`relative inline-flex h-2.5 w-2.5 rounded-full ${
                  isOnline
                    ? 'bg-[#63a38c]'
                    : isChecking
                    ? 'bg-[#d9a066]'
                    : 'bg-[#d97b8a]'
                }`}
              />
            </span>
            <span className="hidden sm:inline">
              {isOnline
                ? `API Online${apiHealth.modelName ? ` • ${apiHealth.modelName}` : ''}`
                : isChecking
                ? 'Connecting...'
                : 'API Offline'}
            </span>
            {!isOnline && !isChecking && (
              <button
                type="button"
                onClick={onRefreshHealth}
                title="Retry API connection"
                className="ml-0.5 text-[#6b6582] transition hover:text-[#2f2c3f] dark:hover:text-[#efeaf9]"
              >
                <RefreshCw className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Dark / Light Theme Toggle */}
          <button
            type="button"
            onClick={onToggleTheme}
            title={isDark ? 'Switch to soft pastel light mode' : 'Switch to muted dark mode'}
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#d3cde9] bg-[#e6e1f5] text-[#554e75] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#ddd6f1] hover:text-[#2f2c3f] dark:border-[#403b59] dark:bg-[#2d2942] dark:text-[#e6c297] dark:hover:bg-[#383352]"
          >
            {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>
      </div>
    </header>
  );
}
