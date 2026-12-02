import React, { useState } from 'react';
import { CheckCircle2, Code2, Play, ShieldCheck, XCircle } from 'lucide-react';
import { DiagnosticCheckResult } from '../types/health';

interface TestingHardwarePanelProps {
  hardwareScripts: Array<{ filename: string; role: string; code: string }>;
  diagnostics: DiagnosticCheckResult[];
  isRunningDiagnostics: boolean;
  onRunDiagnostics: () => void;
}

export const TestingHardwarePanel: React.FC<TestingHardwarePanelProps> = ({
  hardwareScripts,
  diagnostics,
  isRunningDiagnostics,
  onRunDiagnostics,
}) => {
  const [selectedFile, setSelectedFile] = useState(hardwareScripts[0]?.filename || 'recognition.py');
  const activeScript =
    hardwareScripts.find((s) => s.filename === selectedFile) || hardwareScripts[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Testing Protocols & Raspberry Pi Hardware Source
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Automated runtime diagnostics (Chapter 6 validation) and embedded Python sensor/robot modules
          </p>
        </div>
        <button
          type="button"
          onClick={onRunDiagnostics}
          disabled={isRunningDiagnostics}
          className="inline-flex items-center gap-2 rounded-lg bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-700 disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Play className="w-3.5 h-3.5" aria-hidden="true" />
          {isRunningDiagnostics ? 'Running Diagnostics...' : 'Run Verification Suite'}
        </button>
      </div>

      {/* Live Diagnostic Results */}
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-sky-600" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-slate-900">Live System Verification Protocol</h2>
        </div>

        {diagnostics.length === 0 ? (
          <div className="mt-4 rounded-lg border border-dashed border-slate-300 bg-slate-50 p-6 text-center">
            <p className="text-xs text-slate-600">
              Click "Run Verification Suite" to execute live checks across sensor filtering, ML anomaly detection, ThingSpeak formatting, and robotic obstacle safety.
            </p>
          </div>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-4 font-semibold">Module</th>
                  <th className="py-2 pr-4 font-semibold">Verification Check</th>
                  <th className="py-2 pr-4 font-semibold">Observed Result</th>
                  <th className="py-2 pr-4 font-semibold text-right">Latency</th>
                  <th className="py-2 font-semibold text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {diagnostics.map((d) => (
                  <tr key={d.id}>
                    <td className="py-2.5 pr-4 font-medium text-slate-900">{d.module}</td>
                    <td className="py-2.5 pr-4 text-slate-700">{d.name}</td>
                    <td className="py-2.5 pr-4 font-mono-tabular text-slate-600">{d.observed}</td>
                    <td className="py-2.5 pr-4 font-mono-tabular text-right text-slate-600">{d.latencyMs} ms</td>
                    <td className="py-2.5 text-right">
                      {d.passed ? (
                        <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                          Pass
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 font-semibold text-rose-700">
                          <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                          Fail
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Hardware Source Explorer */}
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <Code2 className="w-4 h-4 text-sky-600" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-slate-900">Attached Raspberry Pi Firmware & ML Scripts</h2>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {hardwareScripts.map((script) => (
              <button
                key={script.filename}
                type="button"
                onClick={() => setSelectedFile(script.filename)}
                className={`rounded-md px-2.5 py-1 text-xs font-mono-tabular font-medium cursor-pointer transition-colors ${
                  activeScript?.filename === script.filename
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {script.filename}
              </button>
            ))}
          </div>
        </div>

        {activeScript ? (
          <div className="mt-4">
            <p className="text-xs text-slate-600 mb-2">{activeScript.role}</p>
            <pre className="max-h-96 overflow-auto rounded-lg border border-slate-200 bg-slate-950 p-4 font-mono-tabular text-xs text-slate-200 leading-relaxed">
              <code>{activeScript.code}</code>
            </pre>
          </div>
        ) : (
          <p className="mt-4 text-xs text-slate-500">No firmware scripts loaded.</p>
        )}
      </div>
    </div>
  );
};
