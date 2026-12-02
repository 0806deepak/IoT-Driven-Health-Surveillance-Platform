import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyMovingAverageFilter,
  celsiusToFahrenheit,
  evaluateVitals,
  formatThingSpeakPayload,
  generateEcgWaveform,
} from './vitalsEngine';
import { RiskLevel, VitalSample } from '../types/health';

test('applyMovingAverageFilter smooths noisy signal deterministically', () => {
  const smoothed = applyMovingAverageFilter([10, 20, 30, 40], 3);
  assert.deepEqual(smoothed, [10, 15, 20, 30]);
  assert.deepEqual(applyMovingAverageFilter([], 3), []);
});

test('celsiusToFahrenheit converts temperatures accurately', () => {
  assert.equal(celsiusToFahrenheit(37), 98.6);
  assert.equal(celsiusToFahrenheit(28.75), 83.75);
});

test('evaluateVitals returns Normal for healthy baseline', () => {
  const res = evaluateVitals({
    tempC: 36.8,
    heartRate: 74,
    spo2: 98,
    bpSystolic: 118,
    bpDiastolic: 76,
    ecgReading: 42,
  });
  assert.equal(res.riskLevel, RiskLevel.Normal);
  assert.equal(res.shouldOpenTray, false);
  assert.equal(res.anomalyReasons.length, 0);
});

test('evaluateVitals detects Critical breach and opens medication tray', () => {
  const res = evaluateVitals({
    tempC: 38.6,
    heartRate: 118,
    spo2: 89,
    bpSystolic: 152,
    bpDiastolic: 94,
    ecgReading: 72,
  });
  assert.equal(res.riskLevel, RiskLevel.Critical);
  assert.equal(res.shouldOpenTray, true);
  assert.ok(res.anomalyReasons.length >= 3);
  assert.ok(res.mlModelScores.ann > 0.7);
});

test('generateEcgWaveform produces 72 finite points', () => {
  const wave = generateEcgWaveform(75, 50);
  assert.equal(wave.length, 72);
  assert.ok(wave.every((v) => Number.isFinite(v)));
});

test('formatThingSpeakPayload populates fields 1 through 5', () => {
  const sample: VitalSample = {
    id: 's1',
    patientId: 'p1',
    timestamp: '2026-12-02T10:00:00.000Z',
    tempC: 36.9,
    tempF: 98.42,
    heartRate: 76,
    spo2: 98,
    bpSystolic: 120,
    bpDiastolic: 80,
    ecgReading: 48.5,
    ecgRawWaveform: [0],
    riskLevel: RiskLevel.Normal,
    mlModelScores: { svm: 0.1, randomForest: 0.1, ann: 0.1, ensembleConfidence: 0.9 },
    anomalyReasons: [],
  };
  const payload = formatThingSpeakPayload(sample);
  assert.equal(payload.field1TempC, 36.9);
  assert.equal(payload.field2HeartRate, 76);
  assert.equal(payload.field3Ecg, 48.5);
  assert.equal(payload.field4Bp, 120);
  assert.equal(payload.field5Spo2, 98);
  assert.ok(payload.urlPreview.includes('field1=36.9'));
});
