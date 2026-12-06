// Domain types shared by the pure core, the background task and the UI.
// See docs/glossary.md for the vocabulary.

export type LatLng = { lat: number; lng: number };

/** Day of week as returned by Date#getDay(): 0 = Sunday … 6 = Saturday. */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export type OfficeHours = {
  enabled: boolean;
  /** Minutes since local midnight, e.g. 8:00 → 480. */
  startMin: number;
  /** Minutes since local midnight, must be > startMin (no overnight shifts). */
  endMin: number;
  days: Weekday[];
};

/** How the app tells you are back at the office (ADR 0012). */
export type DetectionMethod = 'wifi' | 'gps';

export type Settings = {
  detection: DetectionMethod;
  /** Office Wi-Fi names (SSIDs), used when detection is 'wifi'. */
  officeWifi: string[];
  office: LatLng | null;
  radiusM: number;
  reminderDelayMin: number;
  breakMessage: string;
  reminderTitle: string;
  reminderBody: string;
  /** Empty string = no portal; the "Open portal" action is hidden. */
  portalUrl: string;
  maxBreakMin: number;
  officeHours: OfficeHours;
};

/** Settings copied at break start; a running break never sees later edits (ADR 0006). */
export type BreakSnapshot = {
  detection: DetectionMethod;
  /** Set when detection is 'gps'. */
  office: LatLng | null;
  radiusM: number;
  officeWifi: string[];
  reminderDelayMin: number;
  breakMessage: string;
  reminderTitle: string;
  reminderBody: string;
  portalUrl: string;
};

export type BreakOutcome = 'returned' | 'cancelled' | 'timeout';

export type IdleState = {
  status: 'IDLE';
  /** How the previous break ended, for the Home screen notice. */
  last?: { outcome: BreakOutcome; at: number };
};

export type TrackingState = {
  status: 'WAITING_EXIT' | 'OUTSIDE';
  startedAt: number;
  deadlineAt: number;
  snapshot: BreakSnapshot;
  /** Consecutive qualifying readings pointing towards the next state. */
  streak: number;
};

export type ReminderState = {
  status: 'REMINDER_SCHEDULED';
  startedAt: number;
  returnedAt: number;
  reminderAt: number;
  snapshot: BreakSnapshot;
};

export type BreakState = IdleState | TrackingState | ReminderState;
export type BreakStatus = BreakState['status'];

export type LocationReading = {
  lat: number;
  lng: number;
  /** Horizontal accuracy radius in metres; null when the OS didn't report one. */
  accuracyM: number | null;
};

export type BreakEvent =
  | { type: 'START_BREAK'; settings: Settings }
  | { type: 'LOCATION'; reading: LocationReading }
  /** Current Wi-Fi name, or null when not connected to any Wi-Fi. */
  | { type: 'WIFI'; ssid: string | null }
  | { type: 'TIMEOUT' }
  | { type: 'CANCEL_BREAK' }
  | { type: 'REMINDER_DONE' }
  | { type: 'REMINDER_FIRED' };

export type Effect =
  /** Starts the foreground service; `detection` picks GPS accuracy (Wi-Fi only needs a heartbeat). */
  | {
      type: 'START_TRACKING';
      breakMessage: string;
      detection: DetectionMethod;
      /**
       * Set after you're back: the service keeps running (no checks) only so the
       * alert can start at this time (ADR 0013).
       */
      waitingUntil?: number;
    }
  | { type: 'STOP_TRACKING' }
  | {
      type: 'SCHEDULE_REMINDER';
      at: number;
      title: string;
      body: string;
      portalUrl: string;
    }
  /** Cancels a scheduled reminder and dismisses it if already shown. */
  | { type: 'CANCEL_REMINDER' }
  | { type: 'SCHEDULE_SAFETY_STOP'; at: number }
  | { type: 'CANCEL_SAFETY_STOP' }
  /** Shows "Break tracking stopped" now (replaces the scheduled one if it already fired). */
  | { type: 'NOTIFY_SAFETY_STOP' }
  /** Stops a ringing alert (vibration and flashlight). */
  | { type: 'STOP_ALERT' };

export type Transition = { state: BreakState; effects: Effect[] };
