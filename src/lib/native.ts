export const NATIVE_UA_TAG = "WelllapseNative";

/**
 * Returns true when running inside the Play Store native Android WebView wrapper.
 */
export function isNativeApp(): boolean {
  if (typeof navigator === "undefined") return false;
  return navigator.userAgent.includes(NATIVE_UA_TAG);
}
