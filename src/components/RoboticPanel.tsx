import React, { useRef, useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Bot, Camera, Square, Volume2 } from 'lucide-react';
import { FaceRecognitionLog, PatientProfile, RobotMotionCommand, RobotState } from '../types/health';

interface RoboticPanelProps {
  robotState: RobotState;
  patients: PatientProfile[];
  faceLogs: FaceRecognitionLog[];
  onCommand: (cmd: RobotMotionCommand, ultrasonicCm?: number) => void;
  onDispatchPatient: (patientId: string) => void;
  onFaceScan: (candidateName: string | null, distance: number) => void;
}

export const RoboticPanel: React.FC<RoboticPanelProps> = ({
  robotState,
  patients,
  faceLogs,
  onCommand,
  onDispatchPatient,
  onFaceScan,
}) => {
  const [ultrasonicInput, setUltrasonicInput] = useState<number>(robotState.ultrasonicCm);
  const [voicePlaying, setVoicePlaying] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const playVoiceSample = (phrase: string, useAudioAsset = false) => {
    setVoicePlaying(phrase);
    if (useAudioAsset && audioRef.current) {
      audioRef.current.currentTime = 0;
      audioRef.current.play().catch(() => {
        // Fallback to Web Speech if autoplay is restricted
        if ('speechSynthesis' in window) {
          window.speechSynthesis.speak(new SpeechSynthesisUtterance(phrase));
        }
      });
      setTimeout(() => setVoicePlaying(null), 2200);
      return;
    }

    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(phrase);
      utter.rate = 0.95;
      utter.onend = () => setVoicePlaying(null);
      window.speechSynthesis.speak(utter);
      setTimeout(() => setVoicePlaying(null), 2500);
    } else {
      setTimeout(() => setVoicePlaying(null), 1500);
    }
  };

  const bedPositions = [
    { id: 'p-chitra', label: 'Bed 101 · Chitra', x: 38, y: 30 },
    { id: 'p-deepak', label: 'Bed 102 · Deepak', x: 68, y: 30 },
    { id: 'p-yashashwini', label: 'Bed 201 · Yashashwini R', x: 38, y: 70 },
    { id: 'p-nischitha', label: 'Bed 304 · Nischitha S', x: 68, y: 70 },
  ];

  return (
    <div className="space-y-6">
      <audio ref={audioRef} src="/assets/aistudio/voice.mp3_870d971c.mpeg" preload="none" />

      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">Autonomous Robotic Care & Navigation</h1>
          <p className="mt-1 text-xs text-slate-500">
            L298N Relay Matrix · Ultrasonic HC-SR04 Obstacle Interlock · FaceNet Identity Gate · gTTS Voice Alert
          </p>
        </div>
        <div className="font-mono-tabular text-xs text-slate-700">
          Stage: <strong className="text-slate-900">{robotState.stage}</strong> · Tray:{' '}
          <strong className={robotState.trayOpen ? 'text-amber-700' : 'text-emerald-700'}>
            {robotState.trayOpen ? 'OPEN' : 'CLOSED'}
          </strong>{' '}
          · Battery: <strong className="text-slate-900">{robotState.batteryPct}%</strong>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Ward Map & Ultrasonic Simulation */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 xl:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-900">Hospital Ward Telemetry Map</h2>
            <span className="font-mono-tabular text-xs text-slate-500">
              Coordinates ({robotState.x.toFixed(1)}, {robotState.y.toFixed(1)}) · Heading {robotState.headingDeg}°
            </span>
          </div>

          <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-3">
            <svg viewBox="0 0 100 100" className="w-full h-64" role="img" aria-label="Ward robot position map">
              {/* Corridor & walls */}
              <rect x="4" y="6" width="92" height="88" rx="3" fill="#ffffff" stroke="#cbd5e1" strokeWidth="0.6" />
              <line x1="22" y1="6" x2="22" y2="94" stroke="#e2e8f0" strokeDasharray="2 2" strokeWidth="0.5" />
              <line x1="4" y1="50" x2="96" y2="50" stroke="#e2e8f0" strokeDasharray="2 2" strokeWidth="0.5" />

              {/* Docking Station */}
              <rect x="7" y="42" width="12" height="16" rx="1.5" fill="#f1f5f9" stroke="#94a3b8" strokeWidth="0.5" />
              <text x="13" y="51" fontSize="2.8" textAnchor="middle" fill="#475569" fontWeight="600">DOCK</text>

              {/* Patient Beds */}
              {bedPositions.map((bed) => {
                const isTarget = robotState.targetPatientId === bed.id;
                return (
                  <g key={bed.id}>
                    <rect
                      x={bed.x - 10}
                      y={bed.y - 9}
                      width="20"
                      height="18"
                      rx="2"
                      fill={isTarget ? '#e0f2fe' : '#f8fafc'}
                      stroke={isTarget ? '#0284c7' : '#cbd5e1'}
                      strokeWidth={isTarget ? '0.9' : '0.6'}
                    />
                    <text x={bed.x} y={bed.y - 1} fontSize="2.7" textAnchor="middle" fill="#0f172a" fontWeight="600">
                      {bed.label.split(' · ')[0]}
                    </text>
                    <text x={bed.x} y={bed.y + 4} fontSize="2.5" textAnchor="middle" fill="#475569">
                      {bed.label.split(' · ')[1]}
                    </text>
                  </g>
                );
              })}

              {/* Ultrasonic Obstacle Indicator */}
              {robotState.obstacleDetected && (
                <circle cx={robotState.x + 7} cy={robotState.y} r="3" fill="#dc2626" fillOpacity="0.8" />
              )}

              {/* Robot Marker */}
              <g transform={`translate(${robotState.x}, ${robotState.y}) rotate(${robotState.headingDeg})`}>
                <circle r="4.2" fill="#0284c7" stroke="#0f172a" strokeWidth="0.7" />
                <polygon points="5.5,0 1.5,-2.2 1.5,2.2" fill="#0f172a" />
              </g>
            </svg>
          </div>

          {/* Ultrasonic Distance Slider */}
          <div className="mt-4 flex flex-col gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 sm:flex-row sm:items-center sm:justify-between">
            <label htmlFor="ultrasonic-range" className="text-xs font-medium text-slate-700">
              HC-SR04 Ultrasonic Clearance: <span className="font-mono-tabular font-semibold">{ultrasonicInput} cm</span>
              {ultrasonicInput < 25 && (
                <span className="ml-2 font-semibold text-rose-700">Obstacle &lt; 25cm (Auto-Reroute Armed)</span>
              )}
            </label>
            <input
              id="ultrasonic-range"
              type="range"
              min={8}
              max={150}
              value={ultrasonicInput}
              onChange={(e) => setUltrasonicInput(Number(e.target.value))}
              className="w-full sm:w-48 accent-sky-600 cursor-pointer"
            />
          </div>
        </div>

        {/* Manual Controls & GPIO Pinout */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 xl:col-span-5 space-y-5">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Motor & Medicine Tray Controls</h2>
            <p className="text-xs text-slate-500 mt-0.5">Matches robot.py BCM pins (IN1=21, IN2=20, Relays 19/26/13/6)</p>

            <div className="mt-4 grid grid-cols-3 gap-2 max-w-xs mx-auto">
              <div />
              <button
                type="button"
                aria-label="Move robot forward"
                onClick={() => onCommand(RobotMotionCommand.Forward, ultrasonicInput)}
                className="flex items-center justify-center gap-1 rounded-lg border border-slate-200 bg-slate-50 py-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-100 cursor-pointer"
              >
                <ArrowUp className="w-4 h-4" aria-hidden="true" />
                Forward
              </button>
              <div />

              <button
                type="button"
                aria-label="Turn robot left"
                onClick={() => onCommand(RobotMotionCommand.Left, ultrasonicInput)}
                className="flex items-center justify-center gap-1 rounded-lg border border-slate-200 bg-slate-50 py-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-100 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                Left
              </button>
              <button
                type="button"
                aria-label="Stop robot motors"
                onClick={() => onCommand(RobotMotionCommand.Stop, ultrasonicInput)}
                className="flex items-center justify-center gap-1 rounded-lg bg-rose-600 py-2.5 text-xs font-semibold text-white hover:bg-rose-700 cursor-pointer"
              >
                <Square className="w-3.5 h-3.5" aria-hidden="true" />
                Stop
              </button>
              <button
                type="button"
                aria-label="Turn robot right"
                onClick={() => onCommand(RobotMotionCommand.Right, ultrasonicInput)}
                className="flex items-center justify-center gap-1 rounded-lg border border-slate-200 bg-slate-50 py-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-100 cursor-pointer"
              >
                Right
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>

              <div />
              <button
                type="button"
                aria-label="Move robot backward"
                onClick={() => onCommand(RobotMotionCommand.Backward, ultrasonicInput)}
                className="flex items-center justify-center gap-1 rounded-lg border border-slate-200 bg-slate-50 py-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-100 cursor-pointer"
              >
                <ArrowDown className="w-4 h-4" aria-hidden="true" />
                Back
              </button>
              <div />
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => onCommand(RobotMotionCommand.TrayOpen, ultrasonicInput)}
                className="flex-1 rounded-lg bg-sky-600 px-3 py-2 text-xs font-semibold text-white hover:bg-sky-700 cursor-pointer whitespace-nowrap"
              >
                Open Medicine Tray
              </button>
              <button
                type="button"
                onClick={() => onCommand(RobotMotionCommand.TrayClose, ultrasonicInput)}
                className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
              >
                Close Tray
              </button>
              <button
                type="button"
                onClick={() => onCommand(RobotMotionCommand.Path1, ultrasonicInput)}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                Execute Scheduled Path 1 (14:40 Round)
              </button>
            </div>
          </div>

          {/* Live GPIO Matrix */}
          <div className="border-t border-slate-100 pt-4">
            <h3 className="text-xs font-semibold text-slate-700">Live Raspberry Pi BCM Pin State</h3>
            <div className="mt-2 grid grid-cols-3 gap-2 font-mono-tabular text-xs">
              {(Object.entries(robotState.gpio) as Array<[string, boolean]>).map(([pin, high]) => (
                <div
                  key={pin}
                  className={`rounded border px-2.5 py-1.5 flex items-center justify-between ${
                    high ? 'border-sky-300 bg-sky-50 text-sky-900' : 'border-slate-200 bg-slate-50 text-slate-500'
                  }`}
                >
                  <span>{pin}</span>
                  <span className="font-semibold">{high ? 'HIGH' : 'LOW'}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Face Recognition Gate & Voice Alert Module */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="rounded-xl border border-slate-200 bg-white p-5 xl:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Camera className="w-4 h-4 text-sky-600" aria-hidden="true" />
              <h2 className="text-sm font-semibold text-slate-900">MTCNN + FaceNet Patient Authentication</h2>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => onFaceScan(patients[0]?.name || 'Chitra', 0.564)}
                className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 cursor-pointer whitespace-nowrap"
              >
                Scan Known Patient
              </button>
              <button
                type="button"
                onClick={() => {
                  onFaceScan(null, 1.418);
                  playVoiceSample('Invalid Patient', true);
                }}
                className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 cursor-pointer whitespace-nowrap"
              >
                Test Unknown Face
              </button>
            </div>
          </div>

          <div className="mt-4 divide-y divide-slate-100 text-xs">
            {faceLogs.slice(0, 5).map((log) => (
              <div key={log.id} className="py-2.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                <div>
                  <span className={`font-semibold ${log.authorized ? 'text-emerald-700' : 'text-rose-700'}`}>
                    {log.authorized ? `Verified: ${log.matchedName}` : 'Authentication Failure: Invalid Patient'}
                  </span>
                  <p className="text-slate-600 mt-0.5">{log.actionTaken}</p>
                </div>
                <div className="font-mono-tabular text-slate-500 shrink-0">
                  dist={log.distance.toFixed(3)} (&lt;{log.threshold}) · {new Date(log.timestamp).toLocaleTimeString()}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 xl:col-span-5 space-y-4">
          <div className="flex items-center gap-2">
            <Volume2 className="w-4 h-4 text-sky-600" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-slate-900">Voice Output & Bedside Dispatch</h2>
          </div>
          <p className="text-xs text-slate-500">
            Last spoken prompt: <span className="font-medium text-slate-800">{robotState.lastVoicePrompt || 'None yet'}</span>
            {voicePlaying && <span className="ml-2 text-sky-700 font-semibold">Playing "{voicePlaying}"...</span>}
          </p>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => playVoiceSample('Take Medicine', false)}
              className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100 cursor-pointer"
            >
              Play "Take Medicine"
            </button>
            <button
              type="button"
              onClick={() => playVoiceSample('Invalid Patient', true)}
              className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100 cursor-pointer"
            >
              Play Recorded voice.mp3
            </button>
            <button
              type="button"
              onClick={() => playVoiceSample('Thank you', false)}
              className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100 cursor-pointer"
            >
              Play "Thank you"
            </button>
          </div>

          <div className="border-t border-slate-100 pt-3">
            <p className="text-xs font-semibold text-slate-700 mb-2">Quick Autonomous Bedside Dispatch</p>
            <div className="grid grid-cols-2 gap-2">
              {patients.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onDispatchPatient(p.id)}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-sky-50 hover:border-sky-300 cursor-pointer"
                >
                  <Bot className="w-3.5 h-3.5 text-sky-600" aria-hidden="true" />
                  {p.name}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
