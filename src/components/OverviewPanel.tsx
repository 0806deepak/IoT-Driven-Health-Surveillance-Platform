import React, { useMemo, useState } from 'react';
import { Activity, AlertTriangle, CheckCircle2, HeartPulse, ShieldAlert, Thermometer, Waves } from 'lucide-react';
import { AlertEvent, PatientProfile, RiskLevel, VitalSample } from '../types/health';
import { applyMovingAverageFilter } from '../lib/vitalsEngine';

interface OverviewPanelProps {
  patient: PatientProfile;
  samples: VitalSample[];
  alerts: AlertEvent[];
  currentMode: 'normal' | 'watch' | 'critical';
  onSimulateMode: (patientId: string, mode: 'normal' | 'watch' | 'critical') => void;
  onAckAlert: (alertId: string) => void;
  onOpenFeedbackForPatient: (patientId: string) => void;
}

function StatusLabel({ risk }: { risk: RiskLevel }) {
  if (risk === RiskLevel.Critical) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-700">
        <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
        Critical
      </span>
    );
  }
  if (risk === RiskLevel.Watch) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700">
        <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
        Watch
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
      Nominal
    </span>
  );
}

export const OverviewPanel: React.FC<OverviewPanelProps> = ({
  patient,
  samples,
  alerts,
  currentMode,
  onSimulateMode,
  onAckAlert,
  onOpenFeedbackForPatient,
}) => {
  const [useFilteredEcg, setUseFilteredEcg] = useState(true);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const patientSamples = useMemo(
    () => samples.filter((s) => s.patientId === patient.id).slice(-24),
    [samples, patient.id]
  );

  const latest = patientSamples[patientSamples.length - 1];

  const ecgPoints = useMemo(() => {
    if (!latest) return [];
    return useFilteredEcg
      ? applyMovingAverageFilter(latest.ecgRawWaveform, 3)
      : latest.ecgRawWaveform;
  }, [latest, useFilteredEcg]);

  const ecgSvgPath = useMemo(() => {
    if (ecgPoints.length === 0) return '';
    const w = 520;
    const h = 130;
    const min = -0.8;
    const max = 1.6;
    return ecgPoints
      .map((val, i) => {
        const x = (i / Math.max(1, ecgPoints.length - 1)) * w;
        const clamped = Math.max(min, Math.min(max, val));
        const y = h - ((clamped - min) / (max - min)) * (h - 20) - 10;
        return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
      })
      .join(' ');
  }, [ecgPoints]);

  const hrPath = useMemo(() => {
    if (patientSamples.length < 2) return '';
    const w = 520;
    const h = 130;
    return patientSamples
      .map((s, i) => {
        const x = (i / (patientSamples.length - 1)) * w;
        const y = h - ((Math.min(140, Math.max(40, s.heartRate)) - 40) / 100) * (h - 24) - 12;
        return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
      })
      .join(' ');
  }, [patientSamples]);

  const spo2Path = useMemo(() => {
    if (patientSamples.length < 2) return '';
    const w = 520;
    const h = 130;
    return patientSamples
      .map((s, i) => {
        const x = (i / (patientSamples.length - 1)) * w;
        const y = h - ((Math.min(100, Math.max(80, s.spo2)) - 80) / 20) * (h - 24) - 12;
        return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
      })
      .join(' ');
  }, [patientSamples]);

  const patientAlerts = useMemo(
    () => alerts.filter((a) => a.patientId === patient.id || a.patientId === 'unknown').slice(0, 6),
    [alerts, patient.id]
  );

  if (!latest) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
        <p className="text-sm font-medium text-slate-700">Awaiting initial IoT telemetry frame...</p>
      </div>
    );
  }

  const hoveredSample = hoverIdx !== null ? patientSamples[hoverIdx] : null;

  return (
    <div className="space-y-6">
      {/* Patient Context Header & Simulation Controls */}
      <div className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-5 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-xl font-bold tracking-tight text-slate-900">{patient.name}</h1>
            <StatusLabel risk={latest.riskLevel} />
          </div>
          <p className="mt-1 text-xs text-slate-500">
            <span>{patient.ward}</span>
            <span className="mx-1.5" aria-hidden="true">·</span>
            <span>{patient.bed}</span>
            <span className="mx-1.5" aria-hidden="true">·</span>
            <span>{patient.age} yrs</span>
            <span className="mx-1.5" aria-hidden="true">·</span>
            <span>{patient.condition}</span>
            <span className="mx-1.5" aria-hidden="true">·</span>
            <span>{patient.medicationSchedule}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-slate-500 mr-1">Telemetry State:</span>
          <div className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-100 p-1" role="group" aria-label="Simulate patient telemetry state">
            {(['normal', 'watch', 'critical'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => onSimulateMode(patient.id, mode)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  currentMode === mode
                    ? mode === 'critical'
                      ? 'bg-rose-600 text-white'
                      : mode === 'watch'
                        ? 'bg-amber-600 text-white'
                        : 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {mode === 'normal' ? 'Baseline' : mode === 'watch' ? 'Watch State' : 'Critical Anomaly'}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 4-Column Vital Telemetry Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Heart Rate (GPIO-12)</span>
            <HeartPulse className="w-4 h-4 text-sky-600" aria-hidden="true" />
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="font-mono-tabular text-3xl font-bold text-slate-900" data-testid="vital-hr">
              {latest.heartRate}
            </span>
            <span className="font-mono-tabular text-xs font-medium text-slate-500">BPM</span>
          </div>
          <p className="mt-2 text-xs text-slate-500">
            {latest.heartRate > 100 || latest.heartRate < 50
              ? 'Threshold breach (<50 or >100 BPM)'
              : 'Normal sinus range (50–100 BPM)'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Oxygen Saturation (MAX30100)</span>
            <Activity className="w-4 h-4 text-sky-600" aria-hidden="true" />
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="font-mono-tabular text-3xl font-bold text-slate-900" data-testid="vital-spo2">
              {latest.spo2}
            </span>
            <span className="font-mono-tabular text-xs font-medium text-slate-500">% SpO₂</span>
          </div>
          <p className="mt-2 text-xs text-slate-500">
            {latest.spo2 < 92 ? 'Critical hypoxia risk (<92%)' : 'Target saturation ≥ 95%'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Core Temperature (DS18B20)</span>
            <Thermometer className="w-4 h-4 text-sky-600" aria-hidden="true" />
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="font-mono-tabular text-3xl font-bold text-slate-900" data-testid="vital-temp">
              {latest.tempC.toFixed(1)}
            </span>
            <span className="font-mono-tabular text-xs font-medium text-slate-500">°C</span>
            <span className="font-mono-tabular text-xs text-slate-400 ml-1">({latest.tempF.toFixed(1)} °F)</span>
          </div>
          <p className="mt-2 text-xs text-slate-500">
            {latest.tempC >= 37.8 ? 'Febrile threshold exceeded' : 'Normothermic 36.1–37.2 °C'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>ECG & Blood Pressure</span>
            <Waves className="w-4 h-4 text-sky-600" aria-hidden="true" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono-tabular text-3xl font-bold text-slate-900" data-testid="vital-ecg">
              {latest.ecgReading.toFixed(1)}
            </span>
            <span className="font-mono-tabular text-xs font-medium text-slate-500">mV idx</span>
          </div>
          <p className="mt-2 font-mono-tabular text-xs text-slate-600">
            BP {latest.bpSystolic}/{latest.bpDiastolic} mmHg
          </p>
        </div>
      </div>

      {/* Charts & ML Risk Split */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Live ECG Waveform */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 xl:col-span-6">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Real-Time ECG Lead Waveform (MCP3008 SPI)</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Algorithm 1 signal preprocessing · {useFilteredEcg ? 'Moving Average Filter (w=3)' : 'Unfiltered Raw ADC'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setUseFilteredEcg((v) => !v)}
              className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {useFilteredEcg ? 'Show Raw Signal' : 'Enable Smoothing'}
            </button>
          </div>

          <div className="mt-4 rounded-lg border border-slate-200 bg-slate-950 p-3">
            <svg viewBox="0 0 520 130" className="w-full h-36" role="img" aria-label="Live ECG waveform trace">
              <defs>
                <pattern id="ecg-grid" width="26" height="26" patternUnits="userSpaceOnUse">
                  <path d="M 26 0 L 0 0 0 26" fill="none" stroke="rgba(148,163,184,0.14)" strokeWidth="1" />
                </pattern>
              </defs>
              <rect width="520" height="130" fill="url(#ecg-grid)" />
              <path
                d={ecgSvgPath}
                fill="none"
                stroke={latest.riskLevel === RiskLevel.Critical ? '#fb7185' : '#38bdf8'}
                strokeWidth="2.2"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            </svg>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
            <span className="font-mono-tabular">
              Sample Timestamp: {new Date(latest.timestamp).toLocaleTimeString()}
            </span>
            <span className="font-mono-tabular">
              SVM {(latest.mlModelScores.svm * 100).toFixed(0)}% · RF {(latest.mlModelScores.randomForest * 100).toFixed(0)}% · ANN {(latest.mlModelScores.ann * 100).toFixed(0)}%
            </span>
          </div>
        </div>

        {/* Time-Series HR & SpO2 Trend */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 xl:col-span-6">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Heart Rate & SpO₂ Telemetry History</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Hover points to inspect exact sensor readings · Last {patientSamples.length} intervals
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs shrink-0">
              <span className="inline-flex items-center gap-1.5 text-slate-700 font-medium whitespace-nowrap shrink-0">
                <span className="w-3 h-0.5 bg-sky-600 inline-block" aria-hidden="true" />
                HR (BPM)
              </span>
              <span className="inline-flex items-center gap-1.5 text-slate-700 font-medium whitespace-nowrap shrink-0">
                <span className="w-3 h-0.5 bg-emerald-600 inline-block" aria-hidden="true" />
                SpO₂ (%)
              </span>
            </div>
          </div>

          <div className="mt-4 relative rounded-lg border border-slate-200 bg-slate-50 p-3">
            <svg
              viewBox="0 0 520 130"
              className="w-full h-36 cursor-crosshair"
              role="img"
              aria-label="Heart rate and oxygen saturation time series chart"
              onMouseLeave={() => setHoverIdx(null)}
            >
              <line x1="0" y1="32" x2="520" y2="32" stroke="#e2e8f0" strokeDasharray="3 3" />
              <line x1="0" y1="65" x2="520" y2="65" stroke="#e2e8f0" strokeDasharray="3 3" />
              <line x1="0" y1="98" x2="520" y2="98" stroke="#e2e8f0" strokeDasharray="3 3" />
              <path d={hrPath} fill="none" stroke="#0284c7" strokeWidth="2.2" />
              <path d={spo2Path} fill="none" stroke="#16a34a" strokeWidth="2" strokeDasharray="4 3" />
              {patientSamples.map((s, idx) => {
                const x = (idx / Math.max(1, patientSamples.length - 1)) * 520;
                return (
                  <rect
                    key={s.id}
                    x={Math.max(0, x - 10)}
                    y={0}
                    width={20}
                    height={130}
                    fill="transparent"
                    onMouseEnter={() => setHoverIdx(idx)}
                  />
                );
              })}
              {hoverIdx !== null && patientSamples.length > 1 && (
                <line
                  x1={(hoverIdx / (patientSamples.length - 1)) * 520}
                  y1={0}
                  x2={(hoverIdx / (patientSamples.length - 1)) * 520}
                  y2={130}
                  stroke="#0f172a"
                  strokeWidth="1"
                  strokeOpacity="0.35"
                />
              )}
            </svg>
          </div>

          <div className="mt-3 flex items-center justify-between text-xs text-slate-600 font-mono-tabular">
            {hoveredSample ? (
              <span>
                {new Date(hoveredSample.timestamp).toLocaleTimeString()} · HR {hoveredSample.heartRate} BPM · SpO₂ {hoveredSample.spo2}% · Temp {hoveredSample.tempC}°C
              </span>
            ) : (
              <span>
                Active Anomaly Reasons: {latest.anomalyReasons.length > 0 ? latest.anomalyReasons.join(' · ') : 'None (All vitals nominal)'}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Live Alerts & Automated Follow-up Loop */}
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Clinical Alert Log & Automated Medication Actions</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Threshold breaches automatically dispatch the robotic tray and trigger multi-channel alerts.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onOpenFeedbackForPatient(patient.id)}
            className="rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Log Care Feedback
          </button>
        </div>

        {patientAlerts.length === 0 ? (
          <p className="mt-4 text-sm text-slate-500">No alerts recorded for this patient.</p>
        ) : (
          <div className="mt-4 divide-y divide-slate-100">
            {patientAlerts.map((alert) => (
              <div key={alert.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusLabel risk={alert.severity} />
                    <span className="text-sm font-semibold text-slate-900">{alert.title}</span>
                    <span className="text-xs text-slate-400 font-mono-tabular">
                      {new Date(alert.timestamp).toLocaleTimeString()} · {alert.channel}
                      {alert.triggeredTray ? ' · Tray Opened' : ''}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-600">{alert.message}</p>
                </div>
                <div className="shrink-0">
                  {alert.acknowledged ? (
                    <span className="text-xs font-medium text-slate-500">Acknowledged</span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onAckAlert(alert.id)}
                      className="rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-700 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      Acknowledge
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
