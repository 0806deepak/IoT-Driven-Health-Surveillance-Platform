import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Bot, CheckCircle2, Menu, ShieldAlert, Wifi, WifiOff, X } from 'lucide-react';
import {
  AlertEvent,
  DiagnosticCheckResult,
  FaceRecognitionLog,
  FeedbackEntry,
  NotificationPreference,
  PatientProfile,
  RiskLevel,
  RobotMotionCommand,
  RobotState,
  VitalSample,
} from './types/health';
import { AnalyticsSummary, classifyFeedbackSentiment, computeAnalyticsSummary } from './lib/analyticsEngine';
import { createInitialRobotState } from './lib/robotEngine';
import { enqueueOfflineAction, flushOfflineQueue, QueuedOfflineAction } from './lib/offlineSync';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineIndicator } from './components/OfflineIndicator';
import { OverviewPanel } from './components/OverviewPanel';
import { AnalyticsPanel } from './components/AnalyticsPanel';
import { RoboticPanel } from './components/RoboticPanel';
import { FeedbackPushPanel } from './components/FeedbackPushPanel';
import { TestingHardwarePanel } from './components/TestingHardwarePanel';

type NavTab = 'overview' | 'analytics' | 'robot' | 'feedback' | 'testing';

const CACHE_KEY = 'medguard_cached_state_v1';
const QUEUE_KEY = 'medguard_offline_queue_v1';

function appendUniqueById<T extends { id: string }>(prev: T[], incoming: T[], maxLen: number): T[] {
  const seen = new Set(prev.map((item) => item.id));
  const merged = [...prev];
  for (const item of incoming) {
    if (!seen.has(item.id)) {
      seen.add(item.id);
      merged.push(item);
    }
  }
  return merged.slice(-maxLen);
}

function prependUniqueById<T extends { id: string }>(prev: T[], incoming: T[], maxLen: number): T[] {
  const incomingIds = new Set(incoming.map((item) => item.id));
  return [...incoming, ...prev.filter((item) => !incomingIds.has(item.id))].slice(0, maxLen);
}

export default function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [patients, setPatients] = useState<PatientProfile[]>([]);
  const [selectedPatientId, setSelectedPatientId] = useState<string>('p-chitra');
  const [patientModes, setPatientModes] = useState<Record<string, 'normal' | 'watch' | 'critical'>>({});
  const [samples, setSamples] = useState<VitalSample[]>([]);
  const [alerts, setAlerts] = useState<AlertEvent[]>([]);
  const [robotState, setRobotState] = useState<RobotState>(createInitialRobotState());
  const [faceLogs, setFaceLogs] = useState<FaceRecognitionLog[]>([]);
  const [feedbacks, setFeedbacks] = useState<FeedbackEntry[]>([]);
  const [preferences, setPreferences] = useState<NotificationPreference[]>([]);
  const [hardwareScripts, setHardwareScripts] = useState<Array<{ filename: string; role: string; code: string }>>([]);
  const [diagnostics, setDiagnostics] = useState<DiagnosticCheckResult[]>([]);
  const [isRunningDiagnostics, setIsRunningDiagnostics] = useState(false);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [sseConnected, setSseConnected] = useState(false);
  const [simulatedOffline, setSimulatedOffline] = useState(false);
  const [offlineQueue, setOfflineQueue] = useState<QueuedOfflineAction[]>(() => {
    try {
      const saved = localStorage.getItem(QUEUE_KEY);
      return saved ? (JSON.parse(saved) as QueuedOfflineAction[]) : [];
    } catch {
      return [];
    }
  });

  const isOnline = useOnlineStatus(simulatedOffline);

  useEffect(() => {
    try {
      localStorage.setItem(QUEUE_KEY, JSON.stringify(offlineQueue));
    } catch {
      // Ignore storage quota errors
    }
  }, [offlineQueue]);

  // Initial fetch with offline cache fallback
  useEffect(() => {
    let cancelled = false;
    async function bootstrap() {
      try {
        const res = await fetch('/api/state');
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        if (cancelled) return;
        setPatients(data.patients || []);
        setSamples(data.samples || []);
        setAlerts(data.alerts || []);
        if (data.robotState) setRobotState(data.robotState);
        setFaceLogs(data.faceLogs || []);
        setFeedbacks(data.feedbacks || []);
        setPreferences(data.preferences || []);
        setHardwareScripts(data.hardwareScripts || []);
        if (data.patients?.length) {
          setSelectedPatientId((prev) => prev || data.patients[0].id);
        }
        try {
          localStorage.setItem(CACHE_KEY, JSON.stringify(data));
        } catch {
          // Ignore quota limits
        }
        setLoading(false);
      } catch {
        try {
          const cached = localStorage.getItem(CACHE_KEY);
          if (cached && !cancelled) {
            const data = JSON.parse(cached);
            setPatients(data.patients || []);
            setSamples(data.samples || []);
            setAlerts(data.alerts || []);
            if (data.robotState) setRobotState(data.robotState);
            setFaceLogs(data.faceLogs || []);
            setFeedbacks(data.feedbacks || []);
            setPreferences(data.preferences || []);
            setHardwareScripts(data.hardwareScripts || []);
            setLoading(false);
            return;
          }
        } catch {
          // Fall through to error
        }
        if (!cancelled) {
          setLoadError('Unable to reach telemetry server and no offline cache was found.');
          setLoading(false);
        }
      }
    }
    bootstrap();
    return () => {
      cancelled = true;
    };
  }, []);

  // SSE live telemetry connection
  useEffect(() => {
    if (!isOnline) {
      setSseConnected(false);
      return;
    }

    const source = new EventSource('/api/telemetry/stream');
    source.addEventListener('connected', () => setSseConnected(true));
    source.addEventListener('telemetry', (evt) => {
      try {
        const payload = JSON.parse((evt as MessageEvent).data) as { samples: VitalSample[] };
        if (payload.samples?.length) {
          setSamples((prev) => appendUniqueById(prev, payload.samples, 240));
        }
      } catch {
        // Ignore parse error
      }
    });
    source.addEventListener('robot', (evt) => {
      try {
        const nextRobot = JSON.parse((evt as MessageEvent).data) as RobotState;
        setRobotState(nextRobot);
      } catch {
        // Ignore parse error
      }
    });
    source.addEventListener('alert', (evt) => {
      try {
        const nextAlert = JSON.parse((evt as MessageEvent).data) as AlertEvent;
        setAlerts((prev) => prependUniqueById(prev, [nextAlert], 40));
      } catch {
        // Ignore parse error
      }
    });
    source.onerror = () => setSseConnected(false);

    return () => {
      source.close();
      setSseConnected(false);
    };
  }, [isOnline]);

  const executeQueuedAction = useCallback(async (action: QueuedOfflineAction): Promise<boolean> => {
    if (action.type === 'SUBMIT_FEEDBACK') {
      const res = await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(action.payload),
      });
      if (res.ok) {
        const data = await res.json();
        setFeedbacks((prev) => [data.entry, ...prev.filter((f) => f.synced)]);
      }
      return res.ok;
    }
    if (action.type === 'ACK_ALERT') {
      const res = await fetch(`/api/alerts/${action.payload.alertId}/ack`, { method: 'POST' });
      return res.ok;
    }
    if (action.type === 'ROBOT_COMMAND') {
      const res = await fetch('/api/robot/command', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(action.payload),
      });
      return res.ok;
    }
    return false;
  }, []);

  const handleFlushQueue = useCallback(async () => {
    if (!isOnline || offlineQueue.length === 0) return;
    const result = await flushOfflineQueue(offlineQueue, executeQueuedAction);
    setOfflineQueue(result.remaining);
  }, [isOnline, offlineQueue, executeQueuedAction]);

  // Auto-flush queue when connectivity returns
  useEffect(() => {
    if (isOnline && offlineQueue.length > 0) {
      handleFlushQueue();
    }
  }, [isOnline, offlineQueue.length, handleFlushQueue]);

  const analytics: AnalyticsSummary = useMemo(
    () => computeAnalyticsSummary(samples, alerts, feedbacks),
    [samples, alerts, feedbacks]
  );

  const selectedPatient = useMemo(
    () => patients.find((p) => p.id === selectedPatientId) || patients[0],
    [patients, selectedPatientId]
  );

  const handleSimulateMode = async (patientId: string, mode: 'normal' | 'watch' | 'critical') => {
    setPatientModes((prev) => ({ ...prev, [patientId]: mode }));
    if (!isOnline) return;
    try {
      const res = await fetch(`/api/patients/${patientId}/simulate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.sample) setSamples((prev) => appendUniqueById(prev, [data.sample], 240));
        if (data.alert) setAlerts((prev) => prependUniqueById(prev, [data.alert], 40));
        if (data.robotState) setRobotState(data.robotState);
      }
    } catch {
      // Handled gracefully
    }
  };

  const handleAckAlert = async (alertId: string) => {
    setAlerts((prev) => prev.map((a) => (a.id === alertId ? { ...a, acknowledged: true } : a)));
    if (!isOnline) {
      setOfflineQueue((q) => enqueueOfflineAction(q, 'ACK_ALERT', { alertId }));
      return;
    }
    await fetch(`/api/alerts/${alertId}/ack`, { method: 'POST' });
  };

  const handleRobotCommand = async (command: RobotMotionCommand, ultrasonicCm?: number) => {
    if (!isOnline) {
      setOfflineQueue((q) => enqueueOfflineAction(q, 'ROBOT_COMMAND', { command, ultrasonicCm }));
      return;
    }
    const res = await fetch('/api/robot/command', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ command, ultrasonicCm }),
    });
    if (res.ok) {
      const data = await res.json();
      setRobotState(data.robotState);
    }
  };

  const handleDispatchPatient = async (patientId: string) => {
    if (!isOnline) return;
    const res = await fetch('/api/robot/dispatch', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ patientId }),
    });
    if (res.ok) {
      const data = await res.json();
      setRobotState(data.robotState);
      if (data.faceLog) setFaceLogs((prev) => prependUniqueById(prev, [data.faceLog], 30));
      setActiveTab('robot');
    }
  };

  const handleFaceScan = async (candidateName: string | null, distance: number) => {
    if (!isOnline) return;
    const res = await fetch('/api/face/scan', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ candidateName, distance }),
    });
    if (res.ok) {
      const data = await res.json();
      if (data.log) setFaceLogs((prev) => prependUniqueById(prev, [data.log], 30));
      if (data.alert) setAlerts((prev) => prependUniqueById(prev, [data.alert], 40));
    }
  };

  const handleSubmitFeedback = async (payload: {
    patientId: string;
    role: FeedbackEntry['role'];
    rating: number;
    category: FeedbackEntry['category'];
    comment: string;
  }) => {
    if (!isOnline) {
      const patient = patients.find((p) => p.id === payload.patientId) || patients[0];
      const localEntry: FeedbackEntry = {
        id: `fb-local-${Date.now()}`,
        patientId: payload.patientId,
        patientName: patient?.name || 'Patient',
        role: payload.role,
        rating: payload.rating,
        category: payload.category,
        comment: payload.comment,
        sentiment: classifyFeedbackSentiment(payload.rating, payload.comment),
        timestamp: new Date().toISOString(),
        synced: false,
      };
      setFeedbacks((prev) => [localEntry, ...prev]);
      setOfflineQueue((q) => enqueueOfflineAction(q, 'SUBMIT_FEEDBACK', payload));
      return { ok: true };
    }

    const res = await fetch('/api/feedback', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      return { ok: false, error: err.error || 'Failed to save feedback.' };
    }
    const data = await res.json();
    setFeedbacks((prev) => [data.entry, ...prev].slice(0, 60));
    return { ok: true };
  };

  const handleSavePreferences = async (pref: NotificationPreference) => {
    setPreferences((prev) => prev.map((p) => (p.patientId === pref.patientId ? pref : p)));
    if (!isOnline) return;
    await fetch('/api/notifications/preferences', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(pref),
    });
  };

  const handleRunDiagnostics = async () => {
    setIsRunningDiagnostics(true);
    try {
      const res = await fetch('/api/diagnostics/run', { method: 'POST' });
      if (res.ok) {
        const data = await res.json();
        setDiagnostics(data.results || []);
      }
    } finally {
      setIsRunningDiagnostics(false);
    }
  };

  const navItems: Array<{ id: NavTab; label: string }> = [
    { id: 'overview', label: 'Overview' },
    { id: 'analytics', label: 'Analytics' },
    { id: 'robot', label: 'Robotic Unit' },
    { id: 'feedback', label: 'Feedback & Push' },
    { id: 'testing', label: 'Testing & Code' },
  ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Top Bar Contract: Zone 1 Wordmark — Zone 2 5 Nav Links — Zone 3 1 Primary Action */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-8 px-4 sm:px-6">
          <a
            href="#overview"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('overview');
            }}
            className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            MedGuard IoT
          </a>

          <nav className="hidden md:flex items-center gap-6" aria-label="Primary sections">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`py-1.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                  activeTab === item.id
                    ? 'border-sky-600 text-slate-900'
                    : 'border-transparent text-slate-600 hover:text-slate-900'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => selectedPatient && handleDispatchPatient(selectedPatient.id)}
              className="hidden sm:inline-flex items-center gap-2 rounded-lg bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Bot className="w-3.5 h-3.5" aria-hidden="true" />
              Dispatch Robot
            </button>
            <button
              type="button"
              aria-label="Toggle navigation menu"
              aria-expanded={mobileMenuOpen}
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="md:hidden rounded-lg border border-slate-200 p-2 text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Nav Drawer */}
        {mobileMenuOpen && (
          <nav className="md:hidden border-t border-slate-200 bg-white px-4 py-3 space-y-1" aria-label="Mobile sections">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`block w-full text-left rounded-lg px-3 py-2.5 text-sm font-medium cursor-pointer ${
                  activeTab === item.id ? 'bg-sky-50 text-sky-800' : 'text-slate-700 hover:bg-slate-50'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>
        )}
      </header>

      {/* Main Workspace */}
      <div className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6">
        {loading ? (
          <div className="rounded-xl border border-slate-200 bg-white p-12 text-center">
            <p className="text-sm font-medium text-slate-600">Connecting to MedGuard IoT telemetry stream...</p>
          </div>
        ) : loadError ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-8 text-center">
            <p className="text-sm font-semibold text-rose-800">{loadError}</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Left Sidebar: Patient Roster + Live Stream State + PWA Install */}
            <aside className="lg:col-span-3 space-y-4">
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Monitored Patients
                  </h2>
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600">
                    {isOnline && sseConnected ? (
                      <>
                        <Wifi className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                        Live
                      </>
                    ) : (
                      <>
                        <WifiOff className="w-3.5 h-3.5 text-amber-600" aria-hidden="true" />
                        Cached
                      </>
                    )}
                  </span>
                </div>

                <div className="mt-3 grid grid-cols-2 gap-2 lg:grid-cols-1 lg:gap-1.5">
                  {patients.map((p) => {
                    const patientLatest = samples.filter((s) => s.patientId === p.id).slice(-1)[0];
                    const isSelected = selectedPatient?.id === p.id;
                    const risk = patientLatest?.riskLevel || RiskLevel.Normal;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setSelectedPatientId(p.id)}
                        className={`w-full rounded-lg border px-3 py-2.5 text-left transition-colors cursor-pointer ${
                          isSelected
                            ? 'border-sky-600 bg-sky-50/70'
                            : 'border-slate-200 bg-white hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-semibold text-slate-900 truncate">{p.name}</span>
                          <span
                            className={`text-xs font-semibold shrink-0 inline-flex items-center gap-1 ${
                              risk === RiskLevel.Critical
                                ? 'text-rose-700'
                                : risk === RiskLevel.Watch
                                  ? 'text-amber-700'
                                  : 'text-emerald-700'
                            }`}
                          >
                            {risk === RiskLevel.Critical ? (
                              <ShieldAlert className="w-3 h-3" aria-hidden="true" />
                            ) : (
                              <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                            )}
                            {risk}
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs text-slate-500 font-mono-tabular">
                          {p.bed} · HR {patientLatest?.heartRate ?? '--'} · SpO₂ {patientLatest?.spo2 ?? '--'}%
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* PWA & Offline Utility Card */}
              <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
                <div>
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Offline & App Access
                  </h2>
                  <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                    Install MedGuard IoT for standalone bedside monitoring and automatic offline queue sync.
                  </p>
                </div>
                <PWAInstallButton />
              </div>
            </aside>

            {/* Main Active View */}
            <main className="lg:col-span-9 min-w-0">
              {activeTab === 'overview' && selectedPatient && (
                <OverviewPanel
                  patient={selectedPatient}
                  samples={samples}
                  alerts={alerts}
                  currentMode={patientModes[selectedPatient.id] || 'normal'}
                  onSimulateMode={handleSimulateMode}
                  onAckAlert={handleAckAlert}
                  onOpenFeedbackForPatient={() => setActiveTab('feedback')}
                />
              )}

              {activeTab === 'analytics' && (
                <AnalyticsPanel analytics={analytics} samples={samples} patients={patients} />
              )}

              {activeTab === 'robot' && (
                <RoboticPanel
                  robotState={robotState}
                  patients={patients}
                  faceLogs={faceLogs}
                  onCommand={handleRobotCommand}
                  onDispatchPatient={handleDispatchPatient}
                  onFaceScan={handleFaceScan}
                />
              )}

              {activeTab === 'feedback' && selectedPatient && (
                <FeedbackPushPanel
                  patients={patients}
                  selectedPatientId={selectedPatient.id}
                  feedbacks={feedbacks}
                  insights={analytics.insights}
                  preferences={preferences}
                  isOnline={isOnline}
                  simulatedOffline={simulatedOffline}
                  onToggleSimulatedOffline={() => setSimulatedOffline((v) => !v)}
                  offlineQueue={offlineQueue}
                  cachedSampleCount={samples.length}
                  onFlushQueue={handleFlushQueue}
                  onSubmitFeedback={handleSubmitFeedback}
                  onSavePreferences={handleSavePreferences}
                />
              )}

              {activeTab === 'testing' && (
                <TestingHardwarePanel
                  hardwareScripts={hardwareScripts}
                  diagnostics={diagnostics}
                  isRunningDiagnostics={isRunningDiagnostics}
                  onRunDiagnostics={handleRunDiagnostics}
                />
              )}
            </main>
          </div>
        )}
      </div>

      <OfflineIndicator
        isOnline={isOnline}
        pendingCount={offlineQueue.length}
        onSyncNow={handleFlushQueue}
      />
    </div>
  );
}
