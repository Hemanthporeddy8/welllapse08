export const NATIVE_UA_TAG = "WelllapseNative";
export const NATIVE_STEPS_EVENT = "welllapse:native-steps";

export type NativeStepSnapshot = {
  supported: boolean;
  permitted: boolean;
  running: boolean;
  steps: number;
  startedAtMs: number;
};

type WelllapseAndroidBridge = {
  hasStepSensor?: () => boolean;
  hasPermissions?: () => boolean;
  requestPermissionsAndStart?: () => void;
  startTracking?: () => void;
  pauseTracking?: () => void;
  resetTracking?: () => void;
  getStepSnapshotJson?: () => string;
  openPlayStoreBilling?: (sku: string) => void;
};

function getBridge(): WelllapseAndroidBridge | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { WelllapseAndroid?: WelllapseAndroidBridge };
  return w.WelllapseAndroid ?? null;
}

/**
 * Returns true when running inside the Play Store / native Android WebView wrapper.
 */
export function isNativeApp(): boolean {
  if (typeof navigator === "undefined") return false;
  return navigator.userAgent.includes(NATIVE_UA_TAG) || getBridge() != null;
}

export function hasNativeStepBridge(): boolean {
  const b = getBridge();
  return Boolean(b && typeof b.getStepSnapshotJson === "function");
}

export function getNativeStepSnapshot(): NativeStepSnapshot | null {
  const b = getBridge();
  if (!b?.getStepSnapshotJson) return null;
  try {
    const raw = b.getStepSnapshotJson();
    if (!raw) return null;
    const p = JSON.parse(raw) as Partial<NativeStepSnapshot>;
    return {
      supported: Boolean(p.supported),
      permitted: Boolean(p.permitted),
      running: Boolean(p.running),
      steps: typeof p.steps === "number" ? Math.max(0, Math.floor(p.steps)) : 0,
      startedAtMs: typeof p.startedAtMs === "number" ? p.startedAtMs : 0,
    };
  } catch {
    return null;
  }
}

export function startNativeStepTracking(): boolean {
  const b = getBridge();
  if (!b) return false;
  try {
    if (b.hasPermissions && !b.hasPermissions() && b.requestPermissionsAndStart) {
      b.requestPermissionsAndStart();
    } else if (b.startTracking) {
      b.startTracking();
    } else if (b.requestPermissionsAndStart) {
      b.requestPermissionsAndStart();
    }
    return true;
  } catch {
    return false;
  }
}

export function pauseNativeStepTracking(): void {
  try {
    getBridge()?.pauseTracking?.();
  } catch {
    // ignore bridge call errors
  }
}

export function resetNativeStepTracking(): void {
  try {
    getBridge()?.resetTracking?.();
  } catch {
    // ignore bridge call errors
  }
}

export function triggerNativePlayBilling(sku: string): boolean {
  const b = getBridge();
  if (!b?.openPlayStoreBilling) return false;
  try {
    b.openPlayStoreBilling(sku);
    return true;
  } catch {
    return false;
  }
}
