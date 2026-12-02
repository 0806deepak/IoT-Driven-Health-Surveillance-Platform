import React, { useState } from 'react';
import { Bell, MessageSquarePlus, RefreshCw, Send, Star, WifiOff } from 'lucide-react';
import {
  FeedbackEntry,
  NotificationPreference,
  OptimizationInsight,
  PatientProfile,
} from '../types/health';
import { QueuedOfflineAction } from '../lib/offlineSync';

interface FeedbackPushPanelProps {
  patients: PatientProfile[];
  selectedPatientId: string;
  feedbacks: FeedbackEntry[];
  insights: OptimizationInsight[];
  preferences: NotificationPreference[];
  isOnline: boolean;
  simulatedOffline: boolean;
  onToggleSimulatedOffline: () => void;
  offlineQueue: QueuedOfflineAction[];
  cachedSampleCount: number;
  onFlushQueue: () => void;
  onSubmitFeedback: (payload: {
    patientId: string;
    role: FeedbackEntry['role'];
    rating: number;
    category: FeedbackEntry['category'];
    comment: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  onSavePreferences: (pref: NotificationPreference) => void;
}

export const FeedbackPushPanel: React.FC<FeedbackPushPanelProps> = ({
  patients,
  selectedPatientId,
  feedbacks,
  insights,
  preferences,
  isOnline,
  simulatedOffline,
  onToggleSimulatedOffline,
  offlineQueue,
  cachedSampleCount,
  onFlushQueue,
  onSubmitFeedback,
  onSavePreferences,
}) => {
  const [patientId, setPatientId] = useState(selectedPatientId);
  const [role, setRole] = useState<FeedbackEntry['role']>('Patient');
  const [category, setCategory] = useState<FeedbackEntry['category']>('Robotic Delivery');
  const [rating, setRating] = useState<number>(5);
  const [comment, setComment] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [formStatus, setFormStatus] = useState<string | null>(null);

  const [pushPermission, setPushPermission] = useState<NotificationPermission | 'unsupported'>(
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unsupported'
  );
  const [pushPreview, setPushPreview] = useState<string | null>(null);

  const activePref =
    preferences.find((p) => p.patientId === patientId) ||
    preferences[0] || {
      patientId,
      pushEnabled: true,
      voiceAlertsEnabled: true,
      telegramEscalation: true,
      quietHoursStart: '22:00',
      quietHoursEnd: '06:30',
      hrMaxThreshold: 100,
      tempMaxThreshold: 37.8,
      spo2MinThreshold: 92,
      ecgMaxThreshold: 65,
      digestFrequency: 'Immediate' as const,
    };

  const handleFeedbackSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFormStatus(null);

    if (comment.trim().length < 4) {
      setFormError('Please enter at least 4 characters describing your care or system experience.');
      return;
    }

    const res = await onSubmitFeedback({
      patientId,
      role,
      rating,
      category,
      comment: comment.trim(),
    });

    if (!res.ok) {
      setFormError(res.error || 'Could not submit feedback.');
      return;
    }

    setComment('');
    setFormStatus(
      isOnline
        ? 'Feedback recorded and integrated into live optimization metrics.'
        : 'Offline Mode: Feedback queued locally and will sync automatically when reconnected.'
    );
  };

  const handleEnablePush = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setPushPermission('unsupported');
      return;
    }
    const perm = await Notification.requestPermission();
    setPushPermission(perm);
  };

  const handleTestPush = () => {
    const targetPatient = patients.find((p) => p.id === activePref.patientId);
    const title = `MedGuard Personalized Alert · ${targetPatient?.name || 'Patient'}`;
    const body = `Rule active: Notify if HR > ${activePref.hrMaxThreshold} BPM or SpO₂ < ${activePref.spo2MinThreshold}% (${activePref.digestFrequency}).`;

    if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
      new Notification(title, { body, icon: '/pwa-192x192.png' });
    }
    setPushPreview(`${title} — ${body}`);
  };

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <h1 className="text-xl font-bold tracking-tight text-slate-900">
          Automated Feedback Loop, Personalized Push & Offline Sync
        </h1>
        <p className="mt-1 text-xs text-slate-500">
          Continuous caregiver & patient feedback analysis, personalized threshold push alerts, and resilient offline queueing
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Feedback Form */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 xl:col-span-5">
          <div className="flex items-center gap-2">
            <MessageSquarePlus className="w-4 h-4 text-sky-600" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-slate-900">Submit Post-Care / Clinician Feedback</h2>
          </div>

          <form onSubmit={handleFeedbackSubmit} className="mt-4 space-y-4" noValidate>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="fb-patient" className="block text-xs font-medium text-slate-700">
                  Patient Context
                </label>
                <select
                  id="fb-patient"
                  value={patientId}
                  onChange={(e) => setPatientId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
                >
                  {patients.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.bed})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="fb-role" className="block text-xs font-medium text-slate-700">
                  Responder Role
                </label>
                <select
                  id="fb-role"
                  value={role}
                  onChange={(e) => setRole(e.target.value as FeedbackEntry['role'])}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
                >
                  <option value="Patient">Patient</option>
                  <option value="Clinician">Clinician</option>
                  <option value="Caregiver">Caregiver</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="fb-category" className="block text-xs font-medium text-slate-700">
                  Experience Area
                </label>
                <select
                  id="fb-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as FeedbackEntry['category'])}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
                >
                  <option value="Robotic Delivery">Robotic Delivery</option>
                  <option value="Alert Timeliness">Alert Timeliness</option>
                  <option value="Voice Guidance">Voice Guidance</option>
                  <option value="Dashboard Usability">Dashboard Usability</option>
                </select>
              </div>

              <div>
                <span className="block text-xs font-medium text-slate-700">Satisfaction Rating</span>
                <div className="mt-1.5 flex items-center gap-1" role="group" aria-label="Rating out of 5">
                  {[1, 2, 3, 4, 5].map((num) => (
                    <button
                      key={num}
                      type="button"
                      aria-label={`Rate ${num} stars`}
                      onClick={() => setRating(num)}
                      className={`p-1.5 rounded border cursor-pointer ${
                        num <= rating
                          ? 'border-amber-300 bg-amber-50 text-amber-600'
                          : 'border-slate-200 bg-white text-slate-300'
                      }`}
                    >
                      <Star className="w-4 h-4 fill-current" aria-hidden="true" />
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div>
              <label htmlFor="fb-comment" className="block text-xs font-medium text-slate-700">
                Feedback Notes
              </label>
              <textarea
                id="fb-comment"
                rows={3}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Describe robotic response speed, voice clarity, or alert accuracy..."
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>

            {formError && (
              <p role="alert" className="text-xs font-medium text-rose-700">
                {formError}
              </p>
            )}
            {formStatus && (
              <p role="status" className="text-xs font-medium text-emerald-700">
                {formStatus}
              </p>
            )}

            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-lg bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-700 transition-colors cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" aria-hidden="true" />
              Submit Feedback
            </button>
          </form>
        </div>

        {/* Feedback Stream & Automated Sentiment */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 xl:col-span-7">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-900">Automated Sentiment & Engagement Stream</h2>
            <span className="font-mono-tabular text-xs text-slate-500">{feedbacks.length} total entries</span>
          </div>

          <div className="mt-4 divide-y divide-slate-100 max-h-72 overflow-y-auto pr-1">
            {feedbacks.map((fb) => (
              <div key={fb.id} className="py-3 first:pt-0">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-slate-900">{fb.patientName}</span>
                    <span className="text-slate-400">·</span>
                    <span className="text-slate-600">{fb.role}</span>
                    <span className="text-slate-400">·</span>
                    <span className="text-slate-600">{fb.category}</span>
                    <span className="text-slate-400">·</span>
                    <span className="font-mono-tabular font-semibold text-slate-800">{fb.rating}/5</span>
                  </div>
                  <span
                    className={`font-semibold ${
                      fb.sentiment === 'Positive'
                        ? 'text-emerald-700'
                        : fb.sentiment === 'Needs Attention'
                          ? 'text-rose-700'
                          : 'text-slate-600'
                    }`}
                  >
                    {fb.sentiment} {!fb.synced ? '· Queued Offline' : ''}
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-700">{fb.comment}</p>
              </div>
            ))}
          </div>

          <div className="mt-4 border-t border-slate-100 pt-3">
            <p className="text-xs font-semibold text-slate-700">Live Feedback-Driven Rule Updates</p>
            <ul className="mt-1.5 space-y-1 text-xs text-slate-600">
              {insights.slice(0, 2).map((ins) => (
                <li key={ins.id}>
                  <strong className="text-slate-800">{ins.title}:</strong> {ins.recommendation}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {/* Personalized Push Notifications & Offline Access Grid */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Push Preferences */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 xl:col-span-7 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Bell className="w-4 h-4 text-sky-600" aria-hidden="true" />
              <h2 className="text-sm font-semibold text-slate-900">Personalized Push Notification Rules</h2>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleEnablePush}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Permission: {pushPermission}
              </button>
              <button
                type="button"
                onClick={handleTestPush}
                className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
              >
                Send Test Push
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <label className="flex items-center gap-2 text-xs font-medium text-slate-800 cursor-pointer">
              <input
                type="checkbox"
                checked={activePref.pushEnabled}
                onChange={(e) => onSavePreferences({ ...activePref, pushEnabled: e.target.checked })}
                className="rounded border-slate-300 text-sky-600"
              />
              Browser Push Alerts
            </label>
            <label className="flex items-center gap-2 text-xs font-medium text-slate-800 cursor-pointer">
              <input
                type="checkbox"
                checked={activePref.voiceAlertsEnabled}
                onChange={(e) => onSavePreferences({ ...activePref, voiceAlertsEnabled: e.target.checked })}
                className="rounded border-slate-300 text-sky-600"
              />
              Bedside TTS Voice Output
            </label>
            <label className="flex items-center gap-2 text-xs font-medium text-slate-800 cursor-pointer">
              <input
                type="checkbox"
                checked={activePref.telegramEscalation}
                onChange={(e) => onSavePreferences({ ...activePref, telegramEscalation: e.target.checked })}
                className="rounded border-slate-300 text-sky-600"
              />
              Telegram Bot Escalation
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div>
              <label htmlFor="pref-hr" className="block text-xs text-slate-600">HR Max (BPM)</label>
              <input
                id="pref-hr"
                type="number"
                value={activePref.hrMaxThreshold}
                onChange={(e) => onSavePreferences({ ...activePref, hrMaxThreshold: Number(e.target.value) })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono-tabular text-xs"
              />
            </div>
            <div>
              <label htmlFor="pref-spo2" className="block text-xs text-slate-600">SpO₂ Min (%)</label>
              <input
                id="pref-spo2"
                type="number"
                value={activePref.spo2MinThreshold}
                onChange={(e) => onSavePreferences({ ...activePref, spo2MinThreshold: Number(e.target.value) })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono-tabular text-xs"
              />
            </div>
            <div>
              <label htmlFor="pref-temp" className="block text-xs text-slate-600">Temp Max (°C)</label>
              <input
                id="pref-temp"
                type="number"
                step="0.1"
                value={activePref.tempMaxThreshold}
                onChange={(e) => onSavePreferences({ ...activePref, tempMaxThreshold: Number(e.target.value) })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono-tabular text-xs"
              />
            </div>
            <div>
              <label htmlFor="pref-digest" className="block text-xs text-slate-600">Cadence</label>
              <select
                id="pref-digest"
                value={activePref.digestFrequency}
                onChange={(e) =>
                  onSavePreferences({
                    ...activePref,
                    digestFrequency: e.target.value as NotificationPreference['digestFrequency'],
                  })
                }
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
              >
                <option value="Immediate">Immediate</option>
                <option value="Hourly">Hourly</option>
                <option value="Shift Summary">Shift Summary</option>
              </select>
            </div>
          </div>

          {pushPreview && (
            <div role="status" className="rounded-lg border border-sky-200 bg-sky-50 px-3.5 py-2.5 text-xs text-sky-900">
              <strong>Push Dispatched:</strong> {pushPreview}
            </div>
          )}
        </div>

        {/* Offline Access & Resilience */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 xl:col-span-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <WifiOff className="w-4 h-4 text-sky-600" aria-hidden="true" />
              <h2 className="text-sm font-semibold text-slate-900">Offline Access & Local Queue</h2>
            </div>
            <button
              type="button"
              onClick={onToggleSimulatedOffline}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                simulatedOffline
                  ? 'bg-amber-600 text-white hover:bg-amber-700'
                  : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {simulatedOffline ? 'Go Back Online' : 'Simulate Offline Mode'}
            </button>
          </div>

          <div className="grid grid-cols-3 gap-3 text-xs">
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <span className="text-slate-500">Connectivity</span>
              <p className={`mt-1 font-semibold ${isOnline ? 'text-emerald-700' : 'text-amber-700'}`}>
                {isOnline ? 'Online' : 'Offline Cache'}
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <span className="text-slate-500">Cached Samples</span>
              <p className="mt-1 font-mono-tabular font-semibold text-slate-900">{cachedSampleCount}</p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <span className="text-slate-500">Sync Queue</span>
              <p className="mt-1 font-mono-tabular font-semibold text-slate-900" data-testid="offline-queue-count">
                {offlineQueue.length} pending
              </p>
            </div>
          </div>

          <p className="text-xs text-slate-600">
            Matches Table 6.2 Step 5: When Wi-Fi drops, telemetry stays viewable from local PWA cache and user actions queue safely until reconnection.
          </p>

          {offlineQueue.length > 0 && (
            <button
              type="button"
              disabled={!isOnline}
              onClick={onFlushQueue}
              className="inline-flex items-center gap-2 rounded-lg bg-sky-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-sky-700 disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              Sync {offlineQueue.length} Queued Item(s)
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
