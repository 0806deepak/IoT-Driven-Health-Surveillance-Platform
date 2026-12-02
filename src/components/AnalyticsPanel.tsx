import React, { useMemo } from 'react';
import { BarChart3, Download, TrendingUp } from 'lucide-react';
import { AnalyticsSummary } from '../lib/analyticsEngine';
import { formatThingSpeakPayload } from '../lib/vitalsEngine';
import { PatientProfile, RiskLevel, VitalSample } from '../types/health';

interface AnalyticsPanelProps {
  analytics: AnalyticsSummary;
  samples: VitalSample[];
  patients: PatientProfile[];
}

export const AnalyticsPanel: React.FC<AnalyticsPanelProps> = ({
  analytics,
  samples,
  patients,
}) => {
  const recentPayloads = useMemo(() => {
    return samples
      .slice(-8)
      .reverse()
      .map((s) => ({
        sample: s,
        patientName: patients.find((p) => p.id === s.patientId)?.name || s.patientId,
        ts: formatThingSpeakPayload(s),
      }));
  }, [samples, patients]);

  const totalDist = Math.max(
    1,
    analytics.riskDistribution[RiskLevel.Normal] +
      analytics.riskDistribution[RiskLevel.Watch] +
      analytics.riskDistribution[RiskLevel.Critical]
  );

  const handleExportCsv = () => {
    const header = 'timestamp,patient,temp_c,heart_rate,ecg_mv,bp_systolic,spo2,risk_level\n';
    const rows = samples
      .slice(-60)
      .map((s) => {
        const name = patients.find((p) => p.id === s.patientId)?.name || s.patientId;
        return `${s.timestamp},"${name}",${s.tempC},${s.heartRate},${s.ecgReading},${s.bpSystolic},${s.spo2},${s.riskLevel}`;
      })
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `medguard-thingspeak-export-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">Real-Time Cloud Analytics & ThingSpeak Sync</h1>
          <p className="mt-1 text-xs text-slate-500">
            Channel ID 3088761 · Continuous multi-patient surveillance metrics & automated optimization recommendations
          </p>
        </div>
        <button
          type="button"
          onClick={handleExportCsv}
          className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Download className="w-3.5 h-3.5" aria-hidden="true" />
          Export Clinical CSV
        </button>
      </div>

      {/* 4-Column Analytics KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <span className="text-xs font-medium text-slate-500">Processed Telemetry Frames</span>
          <div className="mt-2 font-mono-tabular text-3xl font-bold text-slate-900">{analytics.totalReadings}</div>
          <p className="mt-1.5 text-xs text-slate-500">Avg HR {analytics.avgHeartRate} BPM · Avg SpO₂ {analytics.avgSpo2}%</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <span className="text-xs font-medium text-slate-500">Anomaly Detection Rate</span>
          <div className="mt-2 font-mono-tabular text-3xl font-bold text-slate-900">{analytics.anomalyRatePct}%</div>
          <p className="mt-1.5 text-xs text-slate-500">{analytics.anomalyCount} Watch/Critical flags detected</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <span className="text-xs font-medium text-slate-500">Alert Acknowledgment Rate</span>
          <div className="mt-2 font-mono-tabular text-3xl font-bold text-slate-900">{analytics.acknowledgedRatePct}%</div>
          <p className="mt-1.5 text-xs text-slate-500">{analytics.criticalAlertsCount} critical escalations logged</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <span className="text-xs font-medium text-slate-500">Caregiver & Patient CSAT</span>
          <div className="mt-2 font-mono-tabular text-3xl font-bold text-slate-900">
            {analytics.csatScore.toFixed(2)} <span className="text-sm font-normal text-slate-400">/ 5.0</span>
          </div>
          <p className="mt-1.5 text-xs text-slate-500">{analytics.positiveFeedbackPct}% positive across {analytics.feedbackCount} reviews</p>
        </div>
      </div>

      {/* Distribution & Data-Driven Optimization */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="rounded-xl border border-slate-200 bg-white p-5 xl:col-span-5">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-sky-600" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-slate-900">Cohort Risk Classification Breakdown</h2>
          </div>
          <p className="mt-1 text-xs text-slate-500">Live SVM + Random Forest + ANN ensemble output distribution</p>

          <div className="mt-5 space-y-4">
            {[
              { label: 'Nominal Baseline', count: analytics.riskDistribution[RiskLevel.Normal], barClass: 'bg-emerald-600' },
              { label: 'Watch Observation', count: analytics.riskDistribution[RiskLevel.Watch], barClass: 'bg-amber-500' },
              { label: 'Critical Breach', count: analytics.riskDistribution[RiskLevel.Critical], barClass: 'bg-rose-600' },
            ].map((row) => {
              const pct = Math.round((row.count / totalDist) * 100);
              return (
                <div key={row.label}>
                  <div className="flex items-center justify-between text-xs font-medium text-slate-700">
                    <span>{row.label}</span>
                    <span className="font-mono-tabular text-slate-900">{row.count} ({pct}%)</span>
                  </div>
                  <div className="mt-1.5 h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div className={`h-full ${row.barClass}`} style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 xl:col-span-7">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-sky-600" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-slate-900">Data-Driven Optimization Recommendations</h2>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Automatically synthesized from live sensor anomaly rates and post-care user feedback
          </p>

          <div className="mt-4 divide-y divide-slate-100">
            {analytics.insights.map((insight) => (
              <div key={insight.id} className="py-3 first:pt-0 last:pb-0">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-slate-900">{insight.title}</span>
                  <span className="font-mono-tabular text-xs font-semibold text-sky-700">
                    {insight.category} · {insight.impactScore}
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-600">{insight.evidence}</p>
                <p className="mt-1 text-xs font-medium text-slate-800">Action: {insight.recommendation}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ThingSpeak Field Table */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 overflow-x-auto">
        <h2 className="text-sm font-semibold text-slate-900">ThingSpeak Cloud Field Stream (field1–field5)</h2>
        <p className="mt-0.5 text-xs text-slate-500 font-mono-tabular">
          Endpoint: {recentPayloads[0]?.ts.urlPreview || 'https://api.thingspeak.com/update'}
        </p>

        <table className="mt-4 w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-slate-200 text-slate-500">
              <th className="py-2 pr-4 font-semibold">Timestamp</th>
              <th className="py-2 pr-4 font-semibold">Patient</th>
              <th className="py-2 pr-4 font-semibold text-right">Field 1 (Temp °C)</th>
              <th className="py-2 pr-4 font-semibold text-right">Field 2 (HR BPM)</th>
              <th className="py-2 pr-4 font-semibold text-right">Field 3 (ECG)</th>
              <th className="py-2 pr-4 font-semibold text-right">Field 4 (BP)</th>
              <th className="py-2 font-semibold text-right">Field 5 (SpO₂ %)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 font-mono-tabular">
            {recentPayloads.map(({ sample, patientName, ts }) => (
              <tr key={sample.id} className="hover:bg-slate-50">
                <td className="py-2.5 pr-4 text-slate-500">{new Date(sample.timestamp).toLocaleTimeString()}</td>
                <td className="py-2.5 pr-4 font-sans font-medium text-slate-900">{patientName}</td>
                <td className="py-2.5 pr-4 text-right text-slate-800">{ts.field1TempC.toFixed(2)}</td>
                <td className="py-2.5 pr-4 text-right text-slate-800">{ts.field2HeartRate}</td>
                <td className="py-2.5 pr-4 text-right text-slate-800">{ts.field3Ecg.toFixed(2)}</td>
                <td className="py-2.5 pr-4 text-right text-slate-800">{ts.field4Bp}</td>
                <td className="py-2.5 text-right text-slate-800">{ts.field5Spo2}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
