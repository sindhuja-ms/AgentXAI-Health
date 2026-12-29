import React, { useEffect, useState } from 'react';
import {
  ClipboardCheck,
  Cpu,
  HeartPulse,
  Apple,
  ShieldCheck,
  Check,
  Loader2,
} from 'lucide-react';

const STAGES = [
  {
    id: 'intake',
    title: 'Intake',
    subtitle: 'Validating vitals & 20 features',
    icon: ClipboardCheck,
    pastel: 'bg-[#e8f1fa] border-[#c8ddf1] dark:bg-[#212b3a] dark:border-[#374a63]',
    activePill: 'bg-[#7a9fc4]',
  },
  {
    id: 'ml_xai',
    title: 'ML & XAI',
    subtitle: 'Random Forest + TreeSHAP & LIME',
    icon: Cpu,
    pastel: 'bg-[#f1ecfa] border-[#d9cef2] dark:bg-[#29233b] dark:border-[#443b63]',
    activePill: 'bg-[#8b7ec8]',
  },
  {
    id: 'cardiologist',
    title: 'Cardiologist',
    subtitle: 'Ischemic risk & diagnostic roadmap',
    icon: HeartPulse,
    pastel: 'bg-[#fceef0] border-[#edd0d6] dark:bg-[#332229] dark:border-[#593a47]',
    activePill: 'bg-[#d97b8a]',
  },
  {
    id: 'lifestyle',
    title: 'Lifestyle',
    subtitle: 'ACC/ESC preventive care plan',
    icon: Apple,
    pastel: 'bg-[#e8f5ee] border-[#c6e4d4] dark:bg-[#20312b] dark:border-[#37594d]',
    activePill: 'bg-[#6ba892]',
  },
  {
    id: 'supervisor',
    title: 'Supervisor',
    subtitle: 'XAI faithfulness audit & consensus',
    icon: ShieldCheck,
    pastel: 'bg-[#fcf3e6] border-[#ecd7bc] dark:bg-[#33291f] dark:border-[#5c4935]',
    activePill: 'bg-[#d9a066]',
  },
];

export default function LoadingStepper() {
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev < STAGES.length - 1 ? prev + 1 : prev));
    }, 1400);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="animate-fade-slide space-y-6">
      <div className="pastel-surface rounded-2xl border border-[#d8cef0] bg-[#f0ebf9]/95 p-6 dark:border-[#41395c] dark:bg-[#262238]/90">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-[#2f2c3f] dark:text-[#f2eefb]">
              Executing Multi-Disciplinary Clinical Workflow
            </h3>
            <p className="mt-0.5 text-xs text-[#5a566e] dark:text-[#b4aecb]">
              LangGraph agents are collaborating over real-time TreeSHAP and LIME attributions...
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#8b7ec8] to-[#6fa3a9] px-3.5 py-1 text-xs font-bold text-[#fcfbff] shadow-xs">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            Stage {activeIndex + 1} of {STAGES.length}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-5">
          {STAGES.map((stage, idx) => {
            const Icon = stage.icon;
            const completed = idx < activeIndex;
            const active = idx === activeIndex;

            return (
              <div
                key={stage.id}
                className={`rounded-xl border p-3.5 transition-all duration-300 ${stage.pastel} ${
                  active
                    ? 'scale-[1.02] shadow-md ring-2 ring-[#8b7ec8]'
                    : completed
                    ? 'opacity-100'
                    : 'opacity-60'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div
                    className={`flex h-8 w-8 items-center justify-center rounded-lg text-[#fcfbff] shadow-xs ${
                      completed
                        ? 'bg-[#6ba892]'
                        : active
                        ? stage.activePill
                        : 'bg-[#b9b2cf] text-[#f5f3fa] dark:bg-[#494266]'
                    }`}
                  >
                    {completed ? (
                      <Check className="h-4 w-4" />
                    ) : active ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Icon className="h-4 w-4" />
                    )}
                  </div>
                  <span className="text-[11px] font-bold text-[#76708c]">0{idx + 1}</span>
                </div>
                <p className="mt-2.5 text-xs font-bold text-[#2f2c3f] dark:text-[#f2eefb]">
                  {stage.title}
                </p>
                <p className="mt-0.5 text-[11px] leading-snug text-[#5a566e] dark:text-[#b4aecb]">
                  {stage.subtitle}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="pastel-surface h-72 animate-pulse rounded-2xl border border-[#cde0f3] bg-[#ebf3fb]/90 p-6 dark:border-[#354861] dark:bg-[#202a38]/90">
          <div className="h-4 w-44 rounded bg-[#d3e4f5] dark:bg-[#33455e]" />
          <div className="mt-6 space-y-3">
            <div className="h-6 w-11/12 rounded-lg bg-[#ddeaf7] dark:bg-[#2a394e]" />
            <div className="h-6 w-9/12 rounded-lg bg-[#ddeaf7] dark:bg-[#2a394e]" />
            <div className="h-6 w-8/12 rounded-lg bg-[#ddeaf7] dark:bg-[#2a394e]" />
            <div className="h-6 w-6/12 rounded-lg bg-[#ddeaf7] dark:bg-[#2a394e]" />
          </div>
        </div>
        <div className="pastel-surface h-72 animate-pulse rounded-2xl border border-[#cbe4da] bg-[#ebf5f1]/90 p-6 dark:border-[#345247] dark:bg-[#1f2d28]/90">
          <div className="h-4 w-48 rounded bg-[#d1e9df] dark:bg-[#2d483e]" />
          <div className="mt-6 space-y-3">
            <div className="h-6 w-10/12 rounded-lg bg-[#dceee6] dark:bg-[#273e36]" />
            <div className="h-6 w-8/12 rounded-lg bg-[#dceee6] dark:bg-[#273e36]" />
            <div className="h-6 w-7/12 rounded-lg bg-[#dceee6] dark:bg-[#273e36]" />
            <div className="h-6 w-5/12 rounded-lg bg-[#dceee6] dark:bg-[#273e36]" />
          </div>
        </div>
      </div>
    </div>
  );
}
