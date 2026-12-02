import {
  DeliveryStage,
  FaceRecognitionLog,
  GpioPinState,
  PatientProfile,
  RobotMotionCommand,
  RobotState,
} from '../types/health';

export const OBSTACLE_THRESHOLD_CM = 25;
export const FACE_DISTANCE_THRESHOLD = 1.0;

export function createInitialRobotState(): RobotState {
  return {
    command: RobotMotionCommand.Stop,
    stage: DeliveryStage.Idle,
    x: 16,
    y: 50,
    headingDeg: 0,
    ultrasonicCm: 120,
    obstacleDetected: false,
    trayOpen: false,
    batteryPct: 92,
    targetPatientId: null,
    targetBed: null,
    lastVoicePrompt: null,
    gpio: {
      IN1: false,
      IN2: false,
      RELAY1: false,
      RELAY2: false,
      RELAY3: false,
      RELAY4: false,
    },
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Maps robot command to exact Raspberry Pi GPIO pin states matching robot.py.
 */
export function resolveGpioForCommand(command: RobotMotionCommand): {
  gpio: GpioPinState;
  trayOpen?: boolean;
} {
  switch (command) {
    case RobotMotionCommand.Forward:
    case RobotMotionCommand.Path1:
      return {
        gpio: { IN1: false, IN2: false, RELAY1: false, RELAY2: true, RELAY3: false, RELAY4: true },
      };
    case RobotMotionCommand.Backward:
      return {
        gpio: { IN1: false, IN2: false, RELAY1: true, RELAY2: false, RELAY3: true, RELAY4: false },
      };
    case RobotMotionCommand.Left:
      return {
        gpio: { IN1: false, IN2: false, RELAY1: false, RELAY2: true, RELAY3: true, RELAY4: false },
      };
    case RobotMotionCommand.Right:
      return {
        gpio: { IN1: false, IN2: false, RELAY1: true, RELAY2: false, RELAY3: false, RELAY4: true },
      };
    case RobotMotionCommand.TrayOpen:
      return {
        gpio: { IN1: false, IN2: true, RELAY1: false, RELAY2: false, RELAY3: false, RELAY4: false },
        trayOpen: true,
      };
    case RobotMotionCommand.TrayClose:
      return {
        gpio: { IN1: true, IN2: false, RELAY1: false, RELAY2: false, RELAY3: false, RELAY4: false },
        trayOpen: false,
      };
    case RobotMotionCommand.Stop:
    default:
      return {
        gpio: { IN1: false, IN2: false, RELAY1: false, RELAY2: false, RELAY3: false, RELAY4: false },
      };
  }
}

/**
 * Algorithm 6: Applies motion command and ultrasonic obstacle detection safety interlock.
 */
export function applyRobotCommand(
  current: RobotState,
  command: RobotMotionCommand,
  ultrasonicCm: number = current.ultrasonicCm
): RobotState {
  const obstacleDetected = ultrasonicCm < OBSTACLE_THRESHOLD_CM;

  // Safety interlock: if moving forward and obstacle detected, stop and pivot right
  if (
    obstacleDetected &&
    (command === RobotMotionCommand.Forward || command === RobotMotionCommand.Path1)
  ) {
    const turnGpio = resolveGpioForCommand(RobotMotionCommand.Right);
    return {
      ...current,
      command: RobotMotionCommand.Right,
      ultrasonicCm,
      obstacleDetected: true,
      headingDeg: (current.headingDeg + 45) % 360,
      gpio: turnGpio.gpio,
      lastVoicePrompt: 'Obstacle detected. Rerouting safely.',
      updatedAt: new Date().toISOString(),
    };
  }

  const resolved = resolveGpioForCommand(command);
  let nextX = current.x;
  let nextY = current.y;
  let nextHeading = current.headingDeg;
  let nextStage = current.stage;
  let nextVoice = current.lastVoicePrompt;

  const step = 8;
  const rad = (current.headingDeg * Math.PI) / 180;

  if (command === RobotMotionCommand.Forward || command === RobotMotionCommand.Path1) {
    nextX = Math.max(8, Math.min(92, Number((current.x + Math.cos(rad) * step).toFixed(1))));
    nextY = Math.max(12, Math.min(88, Number((current.y + Math.sin(rad) * step).toFixed(1))));
    nextStage = DeliveryStage.Navigating;
  } else if (command === RobotMotionCommand.Backward) {
    nextX = Math.max(8, Math.min(92, Number((current.x - Math.cos(rad) * step).toFixed(1))));
    nextY = Math.max(12, Math.min(88, Number((current.y - Math.sin(rad) * step).toFixed(1))));
    nextStage = DeliveryStage.Navigating;
  } else if (command === RobotMotionCommand.Left) {
    nextHeading = (current.headingDeg + 330) % 360;
  } else if (command === RobotMotionCommand.Right) {
    nextHeading = (current.headingDeg + 30) % 360;
  } else if (command === RobotMotionCommand.TrayOpen) {
    nextStage = DeliveryStage.TrayOpen;
    nextVoice = 'Take Medicine';
  } else if (command === RobotMotionCommand.TrayClose) {
    nextStage = DeliveryStage.TrayClosing;
    nextVoice = 'Thank you';
  } else if (command === RobotMotionCommand.Stop) {
    if (current.stage === DeliveryStage.Navigating) {
      nextStage = DeliveryStage.Idle;
    }
  }

  return {
    ...current,
    command,
    stage: nextStage,
    x: nextX,
    y: nextY,
    headingDeg: nextHeading,
    ultrasonicCm,
    obstacleDetected,
    trayOpen: resolved.trayOpen !== undefined ? resolved.trayOpen : current.trayOpen,
    lastVoicePrompt: nextVoice,
    gpio: resolved.gpio,
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Algorithm 4: Evaluates facial recognition embedding distance against known patient anchor.
 */
export function evaluateFaceRecognition(
  candidateName: string | null,
  distance: number,
  patients: PatientProfile[],
  threshold: number = FACE_DISTANCE_THRESHOLD
): FaceRecognitionLog {
  const matched =
    candidateName !== null
      ? patients.find((p) => p.name.toLowerCase() === candidateName.toLowerCase()) ?? null
      : null;
  const authorized = matched !== null && distance < threshold;

  return {
    id: `face-${Date.now()}-${Math.round(distance * 1000)}`,
    timestamp: new Date().toISOString(),
    matchedPatientId: authorized && matched ? matched.id : null,
    matchedName: authorized && matched ? matched.name : 'Unknown',
    distance: Number(distance.toFixed(4)),
    threshold,
    authorized,
    actionTaken: authorized
      ? `Verified ${matched!.name} — proceeding with vital check & medicine tray`
      : 'Invalid Patient flagged — photo alert dispatched to clinician',
  };
}
