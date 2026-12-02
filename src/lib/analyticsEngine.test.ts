import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyFeedbackSentiment, computeAnalyticsSummary } from './analyticsEngine';
import { AlertEvent, FeedbackEntry, RiskLevel, VitalSample } from '../types/health';

test('classifyFeedbackSentiment categorizes ratings and keywords accurately', () => {
  assert.equal(classifyFeedbackSentiment(5, 'Fast robotic response and clear voice'), 'Positive');
  assert.equal(classifyFeedbackSentiment(2, 'Alert arrived late and voice was loud'), 'Needs Attention');
  assert.equal(classifyFeedbackSentiment(3, 'Standard checkup experience'), 'Neutral');
});

test('computeAnalyticsSummary aggregates risk distribution, CSAT, and optimization insights', () => {
  const samples: VitalSample[] = [
    {
      id: '1',
      patientId: 'p1',
      timestamp: '2026-12-02T10:00:00Z',
      tempC: 36.8,
      tempF: 98.24,
      heartRate: 72,
      spo2: 98,
      bpSystolic: 118,
      bpDiastolic: 76,
      ecgReading: 45,
      ecgRawWaveform: [0],
      riskLevel: RiskLevel.Normal,
      mlModelScores: { svm: 0.1, randomForest: 0.1, ann: 0.1, ensembleConfidence: 0.9 },
      anomalyReasons: [],
    },
    {
      id: '2',
      patientId: 'p1',
      timestamp: '2026-12-02T10:01:00Z',
      tempC: 38.4,
      tempF: 101.12,
      heartRate: 114,
      spo2: 90,
      bpSystolic: 148,
      bpDiastolic: 92,
      ecgReading: 72,
      ecgRawWaveform: [0],
      riskLevel: RiskLevel.Critical,
      mlModelScores: { svm: 0.9, randomForest: 0.92, ann: 0.94, ensembleConfidence: 0.92 },
      anomalyReasons: ['Tachycardia'],
    },
  ];

  const alerts: AlertEvent[] = [
    {
      id: 'a1',
      patientId: 'p1',
      patientName: 'Chitra',
      severity: RiskLevel.Critical,
      title: 'Critical Tachycardia',
      message: 'HR 114 BPM',
      timestamp: '2026-12-02T10:01:00Z',
      acknowledged: false,
      triggeredTray: true,
      channel: 'Push',
    },
  ];

  const feedbacks: FeedbackEntry[] = [
    {
      id: 'f1',
      patientId: 'p1',
      patientName: 'Chitra',
      role: 'Patient',
      rating: 3,
      category: 'Voice Guidance',
      comment: 'Voice alert was slightly loud at night',
      sentiment: 'Needs Attention',
      timestamp: '2026-12-02T10:02:00Z',
      synced: true,
    },
  ];

  const summary = computeAnalyticsSummary(samples, alerts, feedbacks);
  assert.equal(summary.totalReadings, 2);
  assert.equal(summary.anomalyCount, 1);
  assert.equal(summary.anomalyRatePct, 50);
  assert.equal(summary.criticalAlertsCount, 1);
  assert.equal(summary.acknowledgedRatePct, 0);
  assert.equal(summary.csatScore, 3);
  assert.ok(summary.insights.some((i) => i.id === 'opt-voice'));
});
