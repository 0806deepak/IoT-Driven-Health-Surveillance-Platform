# MedGuard IoT — Health Surveillance Platform with Cloud Analytics & Robotic Support

An integrated IoT-driven clinical monitoring, cloud analytics, and autonomous robotic patient-care platform built with React, TypeScript, Tailwind CSS, Express, and Progressive Web App (PWA) offline capabilities.

---

## Core Capabilities

- **Real-Time Vital Surveillance (`Overview`)**
  - Live Server-Sent Events (SSE) telemetry stream monitoring **Heart Rate** (GPIO-12), **SpO₂** (MAX30100), **Core Temperature** (DS18B20 in °C/°F), **ECG** (MCP3008 SPI), and **Blood Pressure** across monitored patients (`Chitra`, `Deepak`, `Yashashwini R`, `Nischitha S`).
  - Moving Average signal smoothing (Algorithm 1) toggle and dual-channel HR/SpO₂ interactive history chart.
  - Multi-model anomaly scoring (**SVM**, **Random Forest**, **ANN**) and threshold-based automated alerting (`Baseline`, `Watch State`, `Critical Anomaly` simulation modes).

- **Cloud Analytics & ThingSpeak Telemetry (`Analytics`)**
  - Cohort risk distribution, alert acknowledgment metrics, and patient/clinician CSAT tracking.
  - Live **ThingSpeak Channel 3088761** field inspector (`field1`–`field5`: Temp, HR, ECG, BP, SpO₂) with one-click **CSV export**.
  - Data-driven optimization recommendations derived from live sensor anomaly rates and user feedback.

- **Autonomous Robotic Care & Authentication (`Robotic Unit`)**
  - Interactive 2D hospital ward map with live coordinates, heading, and **HC-SR04 ultrasonic obstacle detection** (`< 25 cm` auto-reroute safety interlock).
  - Manual and scheduled (`Path 1` 14:40 round) controls mapped to Raspberry Pi BCM GPIO pins (`IN1=21`, `IN2=20`, `RELAY1=19`, `RELAY2=26`, `RELAY3=13`, `RELAY4=6`) and automated medicine tray open/close.
  - **MTCNN + FaceNet** patient authentication simulator (`distance < 1.0` authorization gate, flagging unknown individuals as `Invalid Patient`) and voice output playback (`Take Medicine`, `Thank you`, and recorded `voice.mp3` audio).

- **Automated User Feedback, Personalized Push & Offline PWA (`Feedback & Push`)**
  - Validated post-care feedback form with automated sentiment classification (`Positive`, `Neutral`, `Needs Attention`) that updates optimization rules in real time.
  - Personalized push notification configuration per patient (browser `Notification` API integration, custom vital thresholds, quiet hours, digest cadence, Voice/Telegram toggles).
  - Installable **Progressive Web App (PWA)** via `vite-plugin-pwa` with service worker caching, local `localStorage` telemetry fallback, offline simulation toggle, and automatic queue flushing when connectivity returns.

- **Verification Diagnostics & Embedded Firmware (`Testing & Code`)**
  - Live runtime verification protocol validating sensor filtering, ML critical thresholds, ThingSpeak payload formatting, and robotic obstacle/face safety interlocks.
  - Built-in source viewer for the Raspberry Pi Python modules (`main.py`, `recognition.py`, `robot.py`, `max30100.py`, `heartbeat.py`, `onewire_temp.py`, `analog_sensors.py`, `speak.py`) located in `public/assets/aistudio/`.

---

## Project Structure

```text
├── server.ts                          # Express server, SSE telemetry stream, REST APIs, Vite middleware
├── vite.config.ts                     # Vite + Tailwind CSS + VitePWA manifest & Workbox caching
├── public/
│   ├── icon.svg                       # Vector brand icon
│   ├── pwa-192x192.png                # Standard PWA icon (192x192)
│   ├── pwa-512x512.png                # Standard PWA icon (512x512)
│   ├── pwa-maskable-512x512.png       # Safe-zone padded maskable icon
│   ├── apple-touch-icon.png           # iOS home screen icon (180x180)
│   └── assets/aistudio/               # Raspberry Pi Python scripts, voice audio & project report
└── src/
    ├── App.tsx                        # Main workspace shell, SSE subscriber, offline queue manager
    ├── main.tsx                       # App entry & PWA service worker registration
    ├── types/health.ts                # Shared TypeScript interfaces & enums
    ├── hooks/
    │   ├── useOnlineStatus.ts         # Browser + simulated offline connectivity state
    │   └── usePWAInstall.ts           # Chromium beforeinstallprompt & iOS install detection
    ├── lib/
    │   ├── vitalsEngine.ts            # Signal smoothing, threshold/ML evaluation, ThingSpeak formatter
    │   ├── robotEngine.ts             # GPIO mapping, ultrasonic safety interlock, FaceNet check
    │   ├── analyticsEngine.ts         # Cohort KPIs, sentiment classification, optimization insights
    │   ├── offlineSync.ts             # Offline action queue & reconnection flush logic
    │   └── *.test.ts                  # Deterministic node:test unit test suites
    └── components/
        ├── OverviewPanel.tsx          # Live vitals, ECG oscilloscope, HR/SpO2 trends, alert log
        ├── AnalyticsPanel.tsx         # KPIs, cohort risk bars, optimization rules, ThingSpeak CSV
        ├── RoboticPanel.tsx           # Ward map, GPIO state, ultrasonic slider, face auth, voice
        ├── FeedbackPushPanel.tsx      # Feedback form, sentiment stream, push rules, offline sync UI
        ├── TestingHardwarePanel.tsx   # Live diagnostic suite & Python hardware code viewer
        ├── PWAInstallButton.tsx       # In-app PWA install trigger & iOS guide modal
        └── OfflineIndicator.tsx       # Offline mode & pending sync banner
```

---

## Getting Started

### Prerequisites
- Node.js 20+
- npm

### Install & Run
```bash
npm install
npm run dev
```
The Express + Vite server starts on `http://localhost:3000`.

### Production Build & Start
```bash
npm run build
npm start
```

---

## Testing & Verification

### Unit Tests (`node:test`)
Run all pure-logic unit tests (vitals evaluation, robotic GPIO/obstacle interlocks, analytics/sentiment classification, and offline queue sync):
```bash
npx --yes tsx --test src/lib/vitalsEngine.test.ts src/lib/robotEngine.test.ts src/lib/analyticsEngine.test.ts src/lib/offlineSync.test.ts
```

### Type Checking & Build
```bash
npm run lint
npm run build
```

---

## API Endpoints

| Method | Endpoint | Purpose |
| :--- | :--- | :--- |
| `GET` | `/api/state` | Initial patients, telemetry history, alerts, robot state, feedback & scripts |
| `GET` | `/api/telemetry/stream` | Server-Sent Events (SSE) live stream (`telemetry`, `robot`, `alert`, `feedback`) |
| `POST` | `/api/patients/:id/simulate` | Switch patient simulation state (`normal`, `watch`, `critical`) |
| `POST` | `/api/robot/command` | Execute motor/tray GPIO command with ultrasonic distance check |
| `POST` | `/api/robot/dispatch` | Autonomous bedside dispatch with face verification & tray activation |
| `POST` | `/api/face/scan` | Simulate FaceNet camera check (`authorized` vs `Invalid Patient`) |
| `POST` | `/api/alerts/:id/ack` | Acknowledge an active clinical or security alert |
| `POST` | `/api/feedback` | Submit validated feedback and recompute optimization insights |
| `PUT` | `/api/notifications/preferences` | Save per-patient personalized push & threshold rules |
| `POST` | `/api/diagnostics/run` | Execute live system verification diagnostics |
