import AsyncStorage from "@react-native-async-storage/async-storage";

const DEVICE_TOKEN_KEY = "afrobeat.device_token.v1";

let cached: string | null = null;
let inflight: Promise<string> | null = null;

function randomToken(): string {
  // Hermes-safe: avoid crypto.randomUUID. 128 bits of entropy via two hex
  // halves is more than enough for a fingerprint, not a credential.
  const a = Math.floor(Math.random() * 0xffffffff)
    .toString(16)
    .padStart(8, "0");
  const b = Math.floor(Math.random() * 0xffffffff)
    .toString(16)
    .padStart(8, "0");
  const c = Math.floor(Math.random() * 0xffffffff)
    .toString(16)
    .padStart(8, "0");
  const d = Math.floor(Math.random() * 0xffffffff)
    .toString(16)
    .padStart(8, "0");
  return `dev_${a}${b}${c}${d}`;
}

export async function getDeviceToken(): Promise<string> {
  if (cached) return cached;
  if (inflight) return inflight;
  inflight = (async () => {
    try {
      const existing = await AsyncStorage.getItem(DEVICE_TOKEN_KEY);
      if (existing && existing.length >= 8) {
        cached = existing;
        return existing;
      }
    } catch {
      // Storage unavailable — fall through to generate a per-session token.
    }
    const fresh = randomToken();
    try {
      await AsyncStorage.setItem(DEVICE_TOKEN_KEY, fresh);
    } catch {
      // Best-effort persist; still return the in-memory token.
    }
    cached = fresh;
    return fresh;
  })();
  try {
    return await inflight;
  } finally {
    inflight = null;
  }
}

// Synchronous accessor for fast paths once the token has been warmed.
export function getDeviceTokenSync(): string | null {
  return cached;
}
