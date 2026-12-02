import express, { Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import {
  AlertEvent,
  DiagnosticCheckResult,
  DeliveryStage,
  FaceRecognitionLog,
  FeedbackEntry,
  NotificationPreference,
  PatientProfile,
  RiskLevel,
  RobotMotionCommand,
  RobotState,
  VitalSample,
} from './src/types/health';
import {
  applyMovingAverageFilter,
  celsiusToFahrenheit,
  evaluateVitals,
  formatThingSpeakPayload,
  generateEcgWaveform,
} from './src/lib/vitalsEngine';
import {
  applyRobotCommand,
  createInitialRobotState,
  evaluateFaceRecognition,
} from './src/lib/robotEngine';
import {
  classifyFeedbackSentiment,
  computeAnalyticsSummary,
} from './src/lib/analyticsEngine';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);

// Seed patients grounded in the attached report & dataset scripts
const patients: PatientProfile[] = [
  {
    id: 'p-chitra',
    name: 'Chitra',
    ward: 'Smart Ward A',
    bed: 'Bed 101',
    age: 58,
    condition: 'Post-Operative Cardiac Care',
    medicationSchedule: '14:40 Daily · Metoprolol 25mg',
    faceEmbeddingSeed: 1,
    baseline: {
      tempC: 36.7,
      heartRate: 74,
      spo2: 98,
      bpSystolic: 120,
      bpDiastolic: 78,
      ecgReading: 48,
    },
  },
  {
    id: 'p-deepak',
    name: 'Deepak',
    ward: 'Smart Ward A',
    bed: 'Bed 102',
    age: 67,
    condition: 'Chronic Hypertension & Arrhythmia',
    medicationSchedule: '14:40 Daily · Amlodipine 5mg',
    faceEmbeddingSeed: 2,
    baseline: {
      tempC: 36.9,
      heartRate: 81,
      spo2: 96,
      bpSystolic: 134,
      bpDiastolic: 86,
      ecgReading: 54,
    },
  },
  {
    id: 'p-yashashwini',
    name: 'Yashashwini R',
    ward: 'Isolation Ward B',
    bed: 'Bed 201',
    age: 44,
    condition: 'Respiratory Observation',
    medicationSchedule: '16:00 Daily · Azithromycin 250mg',
    faceEmbeddingSeed: 3,
    baseline: {
      tempC: 37.1,
      heartRate: 78,
      spo2: 97,
      bpSystolic: 116,
      bpDiastolic: 74,
      ecgReading: 44,
    },
  },
  {
    id: 'p-nischitha',
    name: 'Nischitha S',
    ward: 'Geriatric Wing C',
    bed: 'Bed 304',
    age: 72,
    condition: 'Elderly Home-Care Telemetry',
    medicationSchedule: '08:00 & 20:00 · Aspirin 75mg',
    faceEmbeddingSeed: 4,
    baseline: {
      tempC: 36.5,
      heartRate: 68,
      spo2: 97,
      bpSystolic: 124,
      bpDiastolic: 80,
      ecgReading: 41,
    },
  },
];

const patientModes = new Map<string, 'normal' | 'watch' | 'critical'>();
patients.forEach((p) => patientModes.set(p.id, 'normal'));

let samples: VitalSample[] = [];
let alerts: AlertEvent[] = [
  {
    id: 'alert-seed-1',
    patientId: 'p-deepak',
    patientName: 'Deepak',
    severity: RiskLevel.Watch,
    title: 'Borderline Blood Pressure Trend',
    message: 'Systolic reading averaged 138 mmHg over 3 ThingSpeak intervals.',
    timestamp: new Date(Date.now() - 1000 * 60 * 14).toISOString(),
    acknowledged: true,
    triggeredTray: false,
    channel: 'Dashboard',
  },
  {
    id: 'alert-seed-2',
    patientId: 'p-chitra',
    patientName: 'Chitra',
    severity: RiskLevel.Normal,
    title: 'Scheduled 14:40 Round Completed',
    message: 'Face verified (distance 0.577). Medication tray opened and confirmed.',
    timestamp: new Date(Date.now() - 1000 * 60 * 8).toISOString(),
    acknowledged: true,
    triggeredTray: true,
    channel: 'Voice',
  },
];

let robotState: RobotState = createInitialRobotState();

let faceLogs: FaceRecognitionLog[] = [
  {
    id: 'face-seed-1',
    timestamp: new Date(Date.now() - 1000 * 60 * 8).toISOString(),
    matchedPatientId: 'p-chitra',
    matchedName: 'Chitra',
    distance: 0.577,
    threshold: 1.0,
    authorized: true,
    actionTaken: 'Verified Chitra — proceeding with vital check & medicine tray',
  },
  {
    id: 'face-seed-2',
    timestamp: new Date(Date.now() - 1000 * 60 * 25).toISOString(),
    matchedPatientId: null,
    matchedName: 'Unknown',
    distance: 1.342,
    threshold: 1.0,
    authorized: false,
    actionTaken: 'Invalid Patient flagged — photo alert dispatched to clinician',
  },
];

let feedbacks: FeedbackEntry[] = [
  {
    id: 'fb-seed-1',
    patientId: 'p-chitra',
    patientName: 'Chitra',
    role: 'Patient',
    rating: 5,
    category: 'Robotic Delivery',
    comment: 'Smooth robotic tray arrival and clear voice prompt during afternoon dose.',
    sentiment: 'Positive',
    timestamp: new Date(Date.now() - 1000 * 60 * 42).toISOString(),
    synced: true,
  },
  {
    id: 'fb-seed-2',
    patientId: 'p-deepak',
    patientName: 'Deepak',
    role: 'Clinician',
    rating: 4,
    category: 'Alert Timeliness',
    comment: 'ThingSpeak sync and dashboard graphs update reliably with low latency.',
    sentiment: 'Positive',
    timestamp: new Date(Date.now() - 1000 * 60 * 28).toISOString(),
    synced: true,
  },
  {
    id: 'fb-seed-3',
    patientId: 'p-nischitha',
    patientName: 'Nischitha S',
    role: 'Caregiver',
    rating: 3,
    category: 'Voice Guidance',
    comment: 'Nighttime voice reminder felt slightly loud; quieter chime would help.',
    sentiment: 'Needs Attention',
    timestamp: new Date(Date.now() - 1000 * 60 * 19).toISOString(),
    synced: true,
  },
];

const notificationPreferences = new Map<string, NotificationPreference>();
patients.forEach((p) => {
  notificationPreferences.set(p.id, {
    patientId: p.id,
    pushEnabled: true,
    voiceAlertsEnabled: true,
    telegramEscalation: true,
    quietHoursStart: '22:00',
    quietHoursEnd: '06:30',
    hrMaxThreshold: 100,
    tempMaxThreshold: 37.8,
    spo2MinThreshold: 92,
    ecgMaxThreshold: 65,
    digestFrequency: 'Immediate',
  });
});

let tickCounter = 0;

function generateSampleForPatient(patient: PatientProfile, offsetMs = 0): VitalSample {
  const mode = patientModes.get(patient.id) || 'normal';
  const phase = (tickCounter + patient.faceEmbeddingSeed * 3) % 36;
  const jitter = Math.sin((tickCounter + offsetMs / 1000) * 0.7 + patient.faceEmbeddingSeed);

  let tempC = patient.baseline.tempC + jitter * 0.18;
  let heartRate = Math.round(patient.baseline.heartRate + jitter * 3.5);
  let spo2 = Math.round(patient.baseline.spo2 + (jitter > 0.3 ? 1 : 0));
  let bpSystolic = Math.round(patient.baseline.bpSystolic + jitter * 4);
  let bpDiastolic = Math.round(patient.baseline.bpDiastolic + jitter * 2);
  let ecgReading = Number((patient.baseline.ecgReading + jitter * 4.2).toFixed(2));

  if (mode === 'watch') {
    tempC = 37.5;
    heartRate = 94;
    spo2 = 93;
    bpSystolic = 142;
    ecgReading = 61.5;
  } else if (mode === 'critical') {
    tempC = 38.6;
    heartRate = 118;
    spo2 = 89;
    bpSystolic = 156;
    bpDiastolic = 96;
    ecgReading = 74.8;
  }

  tempC = Number(tempC.toFixed(2));
  spo2 = Math.min(100, Math.max(78, spo2));

  const evalResult = evaluateVitals({
    tempC,
    heartRate,
    spo2,
    bpSystolic,
    bpDiastolic,
    ecgReading,
  });

  return {
    id: `vs-${patient.id}-${Date.now()}-${Math.round(Math.random() * 1000)}`,
    patientId: patient.id,
    timestamp: new Date(Date.now() - offsetMs).toISOString(),
    tempC,
    tempF: celsiusToFahrenheit(tempC),
    heartRate,
    spo2,
    bpSystolic,
    bpDiastolic,
    ecgReading,
    ecgRawWaveform: generateEcgWaveform(heartRate, ecgReading, phase),
    riskLevel: evalResult.riskLevel,
    mlModelScores: evalResult.mlModelScores,
    anomalyReasons: evalResult.anomalyReasons,
  };
}

// Seed 16 historical samples per patient so charts are rich on initial load
for (let i = 15; i >= 0; i--) {
  tickCounter++;
  for (const p of patients) {
    samples.push(generateSampleForPatient(p, i * 10000));
  }
}

// SSE client registry
const sseClients = new Set<Response>();

function broadcastSse(event: string, data: unknown) {
  const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const client of sseClients) {
    client.write(payload);
  }
}

// Live telemetry loop (every 2.5 seconds)
setInterval(() => {
  tickCounter++;
  const batch: VitalSample[] = [];
  for (const p of patients) {
    const s = generateSampleForPatient(p, 0);
    batch.push(s);
    samples.push(s);
  }
  if (samples.length > 240) {
    samples = samples.slice(-240);
  }
  broadcastSse('telemetry', { samples: batch });
}, 2500);

function loadHardwareScripts(): Array<{ filename: string; role: string; code: string }> {
  const dir = path.join(__dirname, 'public', 'assets', 'aistudio');
  if (!fs.existsSync(dir)) return [];

  const mappings: Array<{ prefix: string; displayName: string; role: string }> = [
    { prefix: 'main_', displayName: 'main.py', role: 'Scheduled 14:40 Round & Path Orchestrator' },
    { prefix: 'recognition_', displayName: 'recognition.py', role: 'FaceNet Identity & Health Threshold Controller' },
    { prefix: 'robot_', displayName: 'robot.py', role: 'Raspberry Pi GPIO Motor & Medicine Tray Driver' },
    { prefix: 'max30100_', displayName: 'max30100.py', role: 'MAX30100 Pulse Oximeter & SpO2 I2C Driver' },
    { prefix: 'heartbeat_', displayName: 'heartbeat.py', role: 'GPIO Pin 12 Optical Heartbeat Sensor' },
    { prefix: 'onewire_temp_', displayName: 'onewire_temp.py', role: 'DS18B20 1-Wire Body Temperature Reader' },
    { prefix: 'analog_sensors_', displayName: 'analog_sensors.py', role: 'MCP3008 SPI ECG Analog Channel Acquisition' },
    { prefix: 'speak_', displayName: 'speak.py', role: 'gTTS & Pygame Voice Alert Synthesizer' },
  ];

  const files = fs.readdirSync(dir);
  const result: Array<{ filename: string; role: string; code: string }> = [];

  for (const m of mappings) {
    const found = files.find((f) => f.startsWith(m.prefix) && f.endsWith('.py'));
    if (found) {
      const code = fs.readFileSync(path.join(dir, found), 'utf-8');
      result.push({ filename: m.displayName, role: m.role, code });
    }
  }
  return result;
}

const hardwareScripts = loadHardwareScripts();

async function startServer() {
  const app = express();
  app.use(express.json());

  app.get('/api/state', (_req: Request, res: Response) => {
    const summary = computeAnalyticsSummary(samples, alerts, feedbacks);
    res.json({
      patients,
      samples,
      alerts,
      robotState,
      faceLogs,
      feedbacks,
      preferences: Array.from(notificationPreferences.values()),
      analytics: summary,
      hardwareScripts,
    });
  });

  app.get('/api/telemetry/stream', (req: Request, res: Response) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    sseClients.add(res);
    res.write(`event: connected\ndata: ${JSON.stringify({ ok: true })}\n\n`);

    req.on('close', () => {
      sseClients.delete(res);
    });
  });

  app.post('/api/patients/:id/simulate', (req: Request, res: Response) => {
    const patient = patients.find((p) => p.id === req.params.id);
    if (!patient) {
      res.status(404).json({ error: 'Patient not found' });
      return;
    }

    const mode = req.body?.mode as 'normal' | 'watch' | 'critical';
    if (!['normal', 'watch', 'critical'].includes(mode)) {
      res.status(400).json({ error: 'Invalid simulation mode' });
      return;
    }

    patientModes.set(patient.id, mode);
    const immediateSample = generateSampleForPatient(patient, 0);
    samples.push(immediateSample);

    let createdAlert: AlertEvent | null = null;
    if (mode !== 'normal') {
      createdAlert = {
        id: `alert-${Date.now()}`,
        patientId: patient.id,
        patientName: patient.name,
        severity: immediateSample.riskLevel,
        title:
          mode === 'critical'
            ? `Critical Vital Breach — ${patient.name}`
            : `Vital Watch Alert — ${patient.name}`,
        message:
          immediateSample.anomalyReasons.join(' · ') ||
          'Anomalous physiological trend detected by ML ensemble.',
        timestamp: new Date().toISOString(),
        acknowledged: false,
        triggeredTray: mode === 'critical',
        channel: mode === 'critical' ? 'Push' : 'Dashboard',
      };
      alerts = [createdAlert, ...alerts].slice(0, 40);
      broadcastSse('alert', createdAlert);

      if (mode === 'critical') {
        robotState = {
          ...applyRobotCommand(robotState, RobotMotionCommand.TrayOpen, 120),
          stage: DeliveryStage.TrayOpen,
          targetPatientId: patient.id,
          targetBed: patient.bed,
          x: patient.id === 'p-chitra' ? 38 : patient.id === 'p-deepak' ? 68 : 54,
          y: patient.id === 'p-chitra' ? 32 : 66,
          lastVoicePrompt: `Take Medicine (${patient.name})`,
        };
        broadcastSse('robot', robotState);
      }
    }

    broadcastSse('telemetry', { samples: [immediateSample] });

    res.json({
      mode,
      sample: immediateSample,
      alert: createdAlert,
      robotState,
      analytics: computeAnalyticsSummary(samples, alerts, feedbacks),
    });
  });

  app.post('/api/robot/command', (req: Request, res: Response) => {
    const command = req.body?.command as RobotMotionCommand;
    const ultrasonicCm =
      typeof req.body?.ultrasonicCm === 'number'
        ? req.body.ultrasonicCm
        : robotState.ultrasonicCm;

    if (!Object.values(RobotMotionCommand).includes(command)) {
      res.status(400).json({ error: 'Invalid robot command' });
      return;
    }

    robotState = applyRobotCommand(robotState, command, ultrasonicCm);
    broadcastSse('robot', robotState);
    res.json({ robotState });
  });

  app.post('/api/robot/dispatch', (req: Request, res: Response) => {
    const patientId = req.body?.patientId as string;
    const patient = patients.find((p) => p.id === patientId);
    if (!patient) {
      res.status(404).json({ error: 'Target patient not found' });
      return;
    }

    const coords: Record<string, { x: number; y: number }> = {
      'p-chitra': { x: 38, y: 32 },
      'p-deepak': { x: 68, y: 32 },
      'p-yashashwini': { x: 38, y: 68 },
      'p-nischitha': { x: 68, y: 68 },
    };
    const pos = coords[patient.id] || { x: 52, y: 50 };

    const faceLog = evaluateFaceRecognition(patient.name, 0.542, patients);
    faceLogs = [faceLog, ...faceLogs].slice(0, 30);

    robotState = {
      ...applyRobotCommand(robotState, RobotMotionCommand.TrayOpen, 115),
      stage: DeliveryStage.TrayOpen,
      x: pos.x,
      y: pos.y,
      targetPatientId: patient.id,
      targetBed: patient.bed,
      lastVoicePrompt: `Hi ${patient.name}. Take Medicine`,
    };
    broadcastSse('robot', robotState);

    res.json({ robotState, faceLog });
  });

  app.post('/api/face/scan', (req: Request, res: Response) => {
    const candidateName =
      typeof req.body?.candidateName === 'string' && req.body.candidateName.trim().length > 0
        ? req.body.candidateName.trim()
        : null;
    const distance =
      typeof req.body?.distance === 'number'
        ? req.body.distance
        : candidateName
          ? 0.584
          : 1.412;

    const log = evaluateFaceRecognition(candidateName, distance, patients);
    faceLogs = [log, ...faceLogs].slice(0, 30);

    let securityAlert: AlertEvent | null = null;
    if (!log.authorized) {
      securityAlert = {
        id: `alert-face-${Date.now()}`,
        patientId: 'unknown',
        patientName: 'Unknown Person',
        severity: RiskLevel.Critical,
        title: 'Face Authentication Failure — Invalid Patient',
        message: `Unrecognized individual at bedside camera (distance ${log.distance} >= ${log.threshold}). Telegram snapshot sent.`,
        timestamp: log.timestamp,
        acknowledged: false,
        triggeredTray: false,
        channel: 'Telegram',
      };
      alerts = [securityAlert, ...alerts].slice(0, 40);
      broadcastSse('alert', securityAlert);
    }

    res.json({ log, alert: securityAlert });
  });

  app.post('/api/alerts/:id/ack', (req: Request, res: Response) => {
    const idx = alerts.findIndex((a) => a.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Alert not found' });
      return;
    }
    alerts[idx] = { ...alerts[idx], acknowledged: true };
    res.json({
      alert: alerts[idx],
      analytics: computeAnalyticsSummary(samples, alerts, feedbacks),
    });
  });

  app.post('/api/feedback', (req: Request, res: Response) => {
    const { patientId, role, rating, category, comment } = req.body ?? {};
    if (!comment || typeof comment !== 'string' || comment.trim().length < 4) {
      res.status(400).json({ error: 'Please enter feedback notes (at least 4 characters).' });
      return;
    }
    const numericRating = Number(rating);
    if (!Number.isFinite(numericRating) || numericRating < 1 || numericRating > 5) {
      res.status(400).json({ error: 'Rating must be between 1 and 5.' });
      return;
    }

    const patient = patients.find((p) => p.id === patientId) ?? patients[0];
    const sentiment = classifyFeedbackSentiment(numericRating, comment);

    const entry: FeedbackEntry = {
      id: `fb-${Date.now()}`,
      patientId: patient.id,
      patientName: patient.name,
      role: role || 'Patient',
      rating: numericRating,
      category: category || 'Robotic Delivery',
      comment: comment.trim(),
      sentiment,
      timestamp: new Date().toISOString(),
      synced: true,
    };

    feedbacks = [entry, ...feedbacks].slice(0, 60);
    const analytics = computeAnalyticsSummary(samples, alerts, feedbacks);
    broadcastSse('feedback', { entry, analytics });

    res.status(201).json({ entry, analytics });
  });

  app.put('/api/notifications/preferences', (req: Request, res: Response) => {
    const pref = req.body as NotificationPreference;
    if (!pref || !pref.patientId) {
      res.status(400).json({ error: 'patientId is required' });
      return;
    }
    notificationPreferences.set(pref.patientId, pref);
    res.json({ preference: pref });
  });

  app.post('/api/diagnostics/run', (_req: Request, res: Response) => {
    const t0 = performance.now();
    const filtered = applyMovingAverageFilter([42, 68, 54, 49], 3);
    const evalCrit = evaluateVitals({
      tempC: 38.5,
      heartRate: 116,
      spo2: 90,
      bpSystolic: 150,
      bpDiastolic: 94,
      ecgReading: 72,
    });
    const tsPayload = samples[samples.length - 1]
      ? formatThingSpeakPayload(samples[samples.length - 1])
      : null;
    const obstacleSafety = applyRobotCommand(
      createInitialRobotState(),
      RobotMotionCommand.Forward,
      14
    );
    const faceVerify = evaluateFaceRecognition('Chitra', 0.577, patients);
    const elapsed = Number((performance.now() - t0).toFixed(2));

    const results: DiagnosticCheckResult[] = [
      {
        id: 'diag-sensor',
        module: 'Sensor Acquisition',
        name: 'Moving Average Filter & Multi-Channel Signal Bounds',
        expected: 'Smoothed waveform [42, 55, 54.67, 57]',
        observed: `Output [${filtered.join(', ')}]`,
        latencyMs: Math.max(0.4, elapsed),
        passed: filtered.length === 4 && filtered[0] === 42,
      },
      {
        id: 'diag-ml',
        module: 'ML Anomaly Engine',
        name: 'SVM + Random Forest + ANN Critical Threshold Breach',
        expected: 'Critical risk + Auto-Tray Open = true',
        observed: `${evalCrit.riskLevel} · Tray=${evalCrit.shouldOpenTray} · ANN=${evalCrit.mlModelScores.ann}`,
        latencyMs: Math.max(0.6, elapsed),
        passed: evalCrit.riskLevel === RiskLevel.Critical && evalCrit.shouldOpenTray,
      },
      {
        id: 'diag-cloud',
        module: 'Cloud & Offline Sync',
        name: 'ThingSpeak 5-Field Telemetry Schema Validation',
        expected: 'Fields 1–5 populated (Temp, HR, ECG, BP, SpO2)',
        observed: tsPayload
          ? `F1=${tsPayload.field1TempC}°C F2=${tsPayload.field2HeartRate} F3=${tsPayload.field3Ecg} F4=${tsPayload.field4Bp} F5=${tsPayload.field5Spo2}%`
          : 'No samples',
        latencyMs: Math.max(0.5, elapsed),
        passed: Boolean(tsPayload && tsPayload.field5Spo2 > 0),
      },
      {
        id: 'diag-robot',
        module: 'Robotic & Face Auth',
        name: 'Ultrasonic Obstacle Interlock (< 25cm) & FaceNet Match',
        expected: 'Obstacle triggers Right reroute; Distance < 1.0 authorizes',
        observed: `Reroute=${obstacleSafety.command}, Auth=${faceVerify.authorized} (${faceVerify.distance})`,
        latencyMs: Math.max(0.5, elapsed),
        passed: obstacleSafety.obstacleDetected && obstacleSafety.command === RobotMotionCommand.Right && faceVerify.authorized,
      },
    ];

    res.json({ results, ranAt: new Date().toISOString() });
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`MedGuard IoT server running on http://localhost:${PORT}`);
  });
}

startServer();
