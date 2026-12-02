import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyRobotCommand,
  createInitialRobotState,
  evaluateFaceRecognition,
  resolveGpioForCommand,
} from './robotEngine';
import { DeliveryStage, PatientProfile, RobotMotionCommand } from '../types/health';

const samplePatients: PatientProfile[] = [
  {
    id: 'p-chitra',
    name: 'Chitra',
    ward: 'Ward A',
    bed: 'Bed 101',
    age: 62,
    condition: 'Cardiac Observation',
    medicationSchedule: '14:40 Daily',
    faceEmbeddingSeed: 1,
    baseline: {
      tempC: 36.7,
      heartRate: 74,
      spo2: 98,
      bpSystolic: 122,
      bpDiastolic: 78,
      ecgReading: 44,
    },
  },
];

test('resolveGpioForCommand maps L298N and relay pins accurately', () => {
  const fwd = resolveGpioForCommand(RobotMotionCommand.Forward);
  assert.deepEqual(fwd.gpio, {
    IN1: false,
    IN2: false,
    RELAY1: false,
    RELAY2: true,
    RELAY3: false,
    RELAY4: true,
  });

  const trayOpen = resolveGpioForCommand(RobotMotionCommand.TrayOpen);
  assert.equal(trayOpen.trayOpen, true);
  assert.equal(trayOpen.gpio.IN2, true);
});

test('applyRobotCommand enforces ultrasonic obstacle safety interlock', () => {
  const initial = createInitialRobotState();
  const next = applyRobotCommand(initial, RobotMotionCommand.Forward, 15);
  assert.equal(next.obstacleDetected, true);
  assert.equal(next.command, RobotMotionCommand.Right);
  assert.equal(next.x, initial.x);
});

test('applyRobotCommand opens medication tray and sets voice prompt', () => {
  const initial = createInitialRobotState();
  const opened = applyRobotCommand(initial, RobotMotionCommand.TrayOpen, 120);
  assert.equal(opened.trayOpen, true);
  assert.equal(opened.stage, DeliveryStage.TrayOpen);
  assert.equal(opened.lastVoicePrompt, 'Take Medicine');
});

test('evaluateFaceRecognition accepts known patient below threshold and flags unknown', () => {
  const valid = evaluateFaceRecognition('Chitra', 0.577, samplePatients);
  assert.equal(valid.authorized, true);
  assert.equal(valid.matchedName, 'Chitra');

  const invalid = evaluateFaceRecognition(null, 1.32, samplePatients);
  assert.equal(invalid.authorized, false);
  assert.equal(invalid.matchedName, 'Unknown');
});
