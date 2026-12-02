export enum RiskLevel {
  Normal = 'Normal',
  Watch = 'Watch',
  Critical = 'Critical',
}

export enum RobotMotionCommand {
  Forward = 'FORWARD',
  Backward = 'BACKWARD',
  Left = 'LEFT',
  Right = 'RIGHT',
  Stop = 'STOP',
  TrayOpen = 'TRAY_OPEN',
  TrayClose = 'TRAY_CLOSE',
  Path1 = 'PATH1',
}

export enum DeliveryStage {
  Idle = 'Idle',
  Dispatched = 'Dispatched',
  Navigating = 'Navigating',
  FaceVerification = 'Face Verification',
  TrayOpen = 'Tray Open',
  VoicePrompt = 'Voice Prompt',
  TrayClosing = 'Tray Closing',
  Returning = 'Returning',
}

export interface VitalSample {
  id: string;
  patientId: string;
  timestamp: string;
  tempC: number;
  tempF: number;
  heartRate: number;
  spo2: number;
  bpSystolic: number;
  bpDiastolic: number;
  ecgReading: number;
  ecgRawWaveform: number[];
  riskLevel: RiskLevel;
  mlModelScores: {
    svm: number;
    randomForest: number;
    ann: number;
    ensembleConfidence: number;
  };
  anomalyReasons: string[];
}

export interface PatientProfile {
  id: string;
  name: string;
  ward: string;
  bed: string;
  age: number;
  condition: string;
  medicationSchedule: string;
  faceEmbeddingSeed: number;
  baseline: {
    tempC: number;
    heartRate: number;
    spo2: number;
    bpSystolic: number;
    bpDiastolic: number;
    ecgReading: number;
  };
}

export interface AlertEvent {
  id: string;
  patientId: string;
  patientName: string;
  severity: RiskLevel;
  title: string;
  message: string;
  timestamp: string;
  acknowledged: boolean;
  triggeredTray: boolean;
  channel: 'Dashboard' | 'Push' | 'Telegram' | 'Voice';
}

export interface GpioPinState {
  IN1: boolean;
  IN2: boolean;
  RELAY1: boolean;
  RELAY2: boolean;
  RELAY3: boolean;
  RELAY4: boolean;
}

export interface RobotState {
  command: RobotMotionCommand;
  stage: DeliveryStage;
  x: number;
  y: number;
  headingDeg: number;
  ultrasonicCm: number;
  obstacleDetected: boolean;
  trayOpen: boolean;
  batteryPct: number;
  targetPatientId: string | null;
  targetBed: string | null;
  lastVoicePrompt: string | null;
  gpio: GpioPinState;
  updatedAt: string;
}

export interface FaceRecognitionLog {
  id: string;
  timestamp: string;
  matchedPatientId: string | null;
  matchedName: string;
  distance: number;
  threshold: number;
  authorized: boolean;
  actionTaken: string;
}

export interface FeedbackEntry {
  id: string;
  patientId: string;
  patientName: string;
  role: 'Patient' | 'Clinician' | 'Caregiver';
  rating: number;
  category: 'Alert Timeliness' | 'Robotic Delivery' | 'Dashboard Usability' | 'Voice Guidance';
  comment: string;
  sentiment: 'Positive' | 'Neutral' | 'Needs Attention';
  timestamp: string;
  synced: boolean;
}

export interface NotificationPreference {
  patientId: string;
  pushEnabled: boolean;
  voiceAlertsEnabled: boolean;
  telegramEscalation: boolean;
  quietHoursStart: string;
  quietHoursEnd: string;
  hrMaxThreshold: number;
  tempMaxThreshold: number;
  spo2MinThreshold: number;
  ecgMaxThreshold: number;
  digestFrequency: 'Immediate' | 'Hourly' | 'Shift Summary';
}

export interface OptimizationInsight {
  id: string;
  title: string;
  evidence: string;
  recommendation: string;
  impactScore: string;
  category: 'Threshold Tuning' | 'Robotic Routing' | 'Engagement' | 'Alert Fatigue';
}

export interface ThingSpeakPayload {
  channelId: string;
  apiKeyMasked: string;
  field1TempC: number;
  field2HeartRate: number;
  field3Ecg: number;
  field4Bp: number;
  field5Spo2: number;
  urlPreview: string;
  timestamp: string;
}

export interface DiagnosticCheckResult {
  id: string;
  module: 'Sensor Acquisition' | 'Cloud & Offline Sync' | 'Robotic & Face Auth' | 'ML Anomaly Engine';
  name: string;
  expected: string;
  observed: string;
  latencyMs: number;
  passed: boolean;
}
