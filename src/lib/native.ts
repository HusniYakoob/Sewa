/**
 * The Sewa phone apps (capacitor.config.ts) open this website inside the
 * app. These helpers run in the browser and do the right thing in both.
 */

type CapacitorGlobal = { isNativePlatform?: () => boolean; getPlatform?: () => string };

/** True inside the Android or iPhone app. */
export function isNativeApp(): boolean {
  if (typeof window === "undefined") return false;
  const cap = (window as unknown as { Capacitor?: CapacitorGlobal }).Capacitor;
  return Boolean(cap?.isNativePlatform?.());
}

/** "android", "ios" or "web". */
export function appPlatform(): "android" | "ios" | "web" {
  if (!isNativeApp()) return "web";
  const p = (window as unknown as { Capacitor?: CapacitorGlobal }).Capacitor?.getPlatform?.();
  return p === "ios" ? "ios" : "android";
}

type PositionLike = { coords: { latitude: number; longitude: number; accuracy: number } };
type PositionErrorLike = { code: number; message: string; PERMISSION_DENIED: 1; POSITION_UNAVAILABLE: 2; TIMEOUT: 3 };

function positionError(code: 1 | 2 | 3, message: string): PositionErrorLike {
  return { code, message, PERMISSION_DENIED: 1, POSITION_UNAVAILABLE: 2, TIMEOUT: 3 };
}

/**
 * The phone's position, with the same callbacks as
 * navigator.geolocation.getCurrentPosition. In the apps it asks the phone
 * itself (one permission prompt, named for Sewa); on the web it is the
 * browser's own.
 */
export function getCurrentPosition(
  success: (p: PositionLike) => void,
  error?: (e: PositionErrorLike) => void,
  options?: PositionOptions,
): void {
  if (!isNativeApp()) {
    navigator.geolocation.getCurrentPosition(success, error, options);
    return;
  }
  import("@capacitor/geolocation")
    .then(async ({ Geolocation }) => {
      let status = await Geolocation.checkPermissions();
      if (status.location === "prompt" || status.location === "prompt-with-rationale") {
        status = await Geolocation.requestPermissions({ permissions: ["location"] });
      }
      if (status.location === "denied") {
        error?.(positionError(1, "Location permission was denied"));
        return;
      }
      const p = await Geolocation.getCurrentPosition({
        enableHighAccuracy: options?.enableHighAccuracy ?? false,
        timeout: options?.timeout ?? 15_000,
        maximumAge: options?.maximumAge ?? 0,
      });
      success({ coords: { latitude: p.coords.latitude, longitude: p.coords.longitude, accuracy: p.coords.accuracy } });
    })
    .catch((e: unknown) => {
      const message = e instanceof Error ? e.message : String(e);
      const code = /denied|permission/i.test(message) ? 1 : /timeout/i.test(message) ? 3 : 2;
      error?.(positionError(code, message));
    });
}
