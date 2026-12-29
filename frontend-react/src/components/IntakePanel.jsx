import React from 'react';
import {
  Stethoscope,
  Activity,
  Flame,
  Gauge,
  ShieldCheck,
  Sparkles,
  Loader2,
  X,
} from 'lucide-react';
import {
  SEX_OPTIONS,
  CHEST_PAIN_OPTIONS,
  RESTING_ECG_OPTIONS,
  ST_SLOPE_OPTIONS,
  HIGH_RISK_PRESET,
  MODERATE_RISK_PRESET,
  LOW_RISK_PRESET,
} from '../utils/clinical';

function SliderField({ label, value, unit, min, max, step = 1, onChange }) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs">
        <label className="font-medium text-[#3f3a54] dark:text-[#d5d0e8]">{label}</label>
        <span className="rounded-lg border border-[#cfc7e8] bg-[#f4f1fb] px-2.5 py-0.5 font-bold text-[#3f3668] tabular-nums dark:border-[#453f63] dark:bg-[#2f2b47] dark:text-[#d6cef5]">
          {step < 1 ? Number(value).toFixed(1) : value}
          {unit ? ` ${unit}` : ''}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) =>
          onChange(step < 1 ? parseFloat(e.target.value) : parseInt(e.target.value, 10))
        }
        className="clinical-slider"
      />
      <div className="flex justify-between text-[10px] text-[#76708c] tabular-nums dark:text-[#8f89a8]">
        <span>{min}</span>
        <span>{max}</span>
      </div>
    </div>
  );
}

function SegmentedToggle({ label, options, value, onChange }) {
  return (
    <div className="space-y-1.5">
      <label className="block text-xs font-medium text-[#3f3a54] dark:text-[#d5d0e8]">
        {label}
      </label>
      <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-[#d4cee8] bg-[#dfd9f1] p-1 dark:border-[#3e3957] dark:bg-[#262238]">
        {options.map((opt) => {
          const active = value === opt.value;
          return (
            <button
              key={String(opt.value)}
              type="button"
              onClick={() => onChange(opt.value)}
              className={`rounded-lg py-1.5 text-xs font-semibold transition-all duration-150 ${
                active
                  ? 'bg-gradient-to-r from-[#8f82c4] to-[#7a9fc4] text-[#fcfbff] shadow-xs'
                  : 'text-[#5a566e] hover:text-[#2f2c3f] dark:text-[#aba5c4] dark:hover:text-[#f0ecfb]'
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function SelectField({ label, options, value, onChange }) {
  return (
    <div className="space-y-1.5">
      <label className="block text-xs font-medium text-[#3f3a54] dark:text-[#d5d0e8]">
        {label}
      </label>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-xl border border-[#cfc8e6] bg-[#f4f1fb] px-3 py-2 text-xs font-medium text-[#2f2c3f] transition focus:border-[#8f82c4] focus:outline-none focus:ring-2 focus:ring-[#8f82c4]/25 dark:border-[#423d5e] dark:bg-[#2b2740] dark:text-[#ebe7f7] dark:focus:border-[#7a9fc4]"
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
    </div>
  );
}

const PRESET_CARDS = [
  {
    key: 'high',
    title: 'High-Risk Profile',
    meta: '58y M • ASY • Flat ST',
    preset: HIGH_RISK_PRESET,
    icon: Flame,
    cardFill: 'bg-[#fae3e6] border-[#e7bec6] dark:bg-[#3a252d] dark:border-[#633c4b]',
    activeRing: 'ring-2 ring-[#d97b8a] shadow-sm',
    iconPill: 'bg-[#f2cdd4] text-[#8d3c4b] dark:bg-[#522e3c] dark:text-[#f0b4bf]',
  },
  {
    key: 'moderate',
    title: 'Borderline / Moderate',
    meta: '52y M • NAP • Flat ST',
    preset: MODERATE_RISK_PRESET,
    icon: Gauge,
    cardFill: 'bg-[#fcede0] border-[#e7cba9] dark:bg-[#382d23] dark:border-[#614d38]',
    activeRing: 'ring-2 ring-[#d9a066] shadow-sm',
    iconPill: 'bg-[#f5dac0] text-[#875421] dark:bg-[#4f3c28] dark:text-[#f0c79c]',
  },
  {
    key: 'low',
    title: 'Low-Risk Profile',
    meta: '38y F • ATA • Up ST',
    preset: LOW_RISK_PRESET,
    icon: ShieldCheck,
    cardFill: 'bg-[#e1f3eb] border-[#badcce] dark:bg-[#22352f] dark:border-[#3b5e52]',
    activeRing: 'ring-2 ring-[#6ba892] shadow-sm',
    iconPill: 'bg-[#cbe7db] text-[#28604c] dark:bg-[#2d4c41] dark:text-[#a8dac8]',
  },
];

export default function IntakePanel({
  patient,
  onChangeField,
  onApplyPreset,
  activePreset,
  onSubmit,
  isLoading,
  onCloseMobile,
}) {
  return (
    <div className="flex h-full flex-col bg-[#e9e6f6]/95 backdrop-blur-xl dark:bg-[#221f33]/95">
      {/* Panel Header + 3 Soft Pastel Preset Cards */}
      <div className="border-b border-[#d3cde9] px-5 py-4 dark:border-[#38334f]">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-[#8b7ec8] to-[#6fa3a9] text-[#fcfbff] shadow-xs">
              <Stethoscope className="h-3.5 w-3.5" />
            </div>
            <h2 className="text-sm font-bold text-[#2f2c3f] dark:text-[#f0ecfb]">
              Patient Clinical Intake
            </h2>
          </div>
          {onCloseMobile && (
            <button
              type="button"
              onClick={onCloseMobile}
              className="rounded-lg p-1 text-[#68627f] hover:bg-[#ddd7f0] hover:text-[#2f2c3f] lg:hidden dark:hover:bg-[#312c49]"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
        <p className="mt-1 text-xs text-[#5a566e] dark:text-[#b2acc9]">
          Pick a demo patient preset or tune the 11 clinical vitals.
        </p>

        {/* 3 Soft Pastel Preset Cards */}
        <div className="mt-3 space-y-2">
          {PRESET_CARDS.map((card) => {
            const Icon = card.icon;
            const isActive = activePreset === card.key;
            return (
              <button
                key={card.key}
                type="button"
                onClick={() => onApplyPreset(card.preset, card.key)}
                className={`flex w-full items-center gap-3 rounded-xl border px-3 py-2 text-left transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md ${
                  card.cardFill
                } ${isActive ? card.activeRing : 'opacity-90 hover:opacity-100'}`}
              >
                <div
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${card.iconPill}`}
                >
                  <Icon className="h-4 w-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-bold text-[#2f2c3f] dark:text-[#f2eefb]">
                    {card.title}
                  </p>
                  <p className="truncate text-[11px] text-[#5a566e] dark:text-[#b9b3cf]">
                    {card.meta}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Scrollable Clinical Parameters */}
      <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
        <section className="space-y-3.5">
          <div className="text-[11px] font-bold uppercase tracking-wider text-[#665b94] dark:text-[#a99fd9]">
            Demographics &amp; Presentation
          </div>
          <SliderField
            label="Age"
            unit="yrs"
            min={20}
            max={100}
            value={patient.Age}
            onChange={(v) => onChangeField('Age', v)}
          />
          <SegmentedToggle
            label="Biological Sex"
            options={SEX_OPTIONS}
            value={patient.Sex}
            onChange={(v) => onChangeField('Sex', v)}
          />
          <SelectField
            label="Chest Pain Type"
            options={CHEST_PAIN_OPTIONS}
            value={patient.ChestPainType}
            onChange={(v) => onChangeField('ChestPainType', v)}
          />
        </section>

        <hr className="border-[#d6d0ea] dark:border-[#37324e]" />

        <section className="space-y-3.5">
          <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#665b94] dark:text-[#a99fd9]">
            <Activity className="h-3 w-3" />
            <span>Vitals &amp; Metabolic Labs</span>
          </div>
          <SliderField
            label="Resting Blood Pressure"
            unit="mm Hg"
            min={80}
            max={220}
            value={patient.RestingBP}
            onChange={(v) => onChangeField('RestingBP', v)}
          />
          <SliderField
            label="Serum Cholesterol"
            unit="mg/dL"
            min={100}
            max={600}
            value={patient.Cholesterol}
            onChange={(v) => onChangeField('Cholesterol', v)}
          />
          <SegmentedToggle
            label="Fasting Blood Sugar > 120 mg/dL"
            options={[
              { value: 0, label: 'No (≤ 120)' },
              { value: 1, label: 'Yes (> 120)' },
            ]}
            value={patient.FastingBS}
            onChange={(v) => onChangeField('FastingBS', v)}
          />
        </section>

        <hr className="border-[#d6d0ea] dark:border-[#37324e]" />

        <section className="space-y-3.5 pb-2">
          <div className="text-[11px] font-bold uppercase tracking-wider text-[#665b94] dark:text-[#a99fd9]">
            ECG &amp; Exercise Stress Test
          </div>
          <SelectField
            label="Resting ECG"
            options={RESTING_ECG_OPTIONS}
            value={patient.RestingECG}
            onChange={(v) => onChangeField('RestingECG', v)}
          />
          <SliderField
            label="Max Heart Rate Achieved"
            unit="bpm"
            min={60}
            max={220}
            value={patient.MaxHR}
            onChange={(v) => onChangeField('MaxHR', v)}
          />
          <SegmentedToggle
            label="Exercise-Induced Angina"
            options={[
              { value: 'N', label: 'No' },
              { value: 'Y', label: 'Yes' },
            ]}
            value={patient.ExerciseAngina}
            onChange={(v) => onChangeField('ExerciseAngina', v)}
          />
          <SliderField
            label="Oldpeak (ST Depression)"
            unit="mm"
            min={0.0}
            max={6.0}
            step={0.1}
            value={patient.Oldpeak}
            onChange={(v) => onChangeField('Oldpeak', v)}
          />
          <SelectField
            label="Peak Exercise ST Slope"
            options={ST_SLOPE_OPTIONS}
            value={patient.ST_Slope}
            onChange={(v) => onChangeField('ST_Slope', v)}
          />
        </section>
      </div>

      {/* Sticky Dusty-Lavender -> Muted Sage-Blue Primary CTA */}
      <div className="border-t border-[#d3cde9] bg-[#e3def3]/90 p-4 backdrop-blur-md dark:border-[#38334f] dark:bg-[#1f1c2f]/90">
        <button
          type="button"
          onClick={onSubmit}
          disabled={isLoading}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#8b7ec8] to-[#6fa3a9] px-4 py-3 text-sm font-bold text-[#fcfbff] shadow-md shadow-[#7c71a8]/25 transition-all duration-200 hover:-translate-y-0.5 hover:from-[#7d6fbb] hover:to-[#61949a] hover:shadow-lg disabled:cursor-not-allowed disabled:opacity-65"
        >
          {isLoading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Running MDT Assessment...</span>
            </>
          ) : (
            <>
              <Sparkles className="h-4 w-4" />
              <span>Run Multi-Agent Assessment</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}
