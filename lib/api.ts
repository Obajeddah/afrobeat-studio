import type { Genre, Mood, SongLyrics, SubscriptionTier } from "./types";

export interface SongwriterPayload {
  title: string;
  bpm: number;
  durationSec: number;
  arrangement: string;
  instrumentation: string[];
  lyrics: SongLyrics;
  marketingBlurb: string;
}

export interface ComposeMusicResponse {
  songId: string;
  audioUrl: string;
  sizeBytes: number;
  durationMs: number;
  quota: { used: number; limit: number; tier: SubscriptionTier };
}

export interface UsageResponse {
  tier: string;
  charactersUsed: number;
  charactersLimit: number;
  charactersRemaining: number;
  percentUsed: number;
  songsRemainingApprox: number;
  resetsAt: number;
}

export interface InitiatePaymentResponse {
  txRef: string;
  tier: SubscriptionTier;
  amount: number;
  currency: string;
  checkoutUrl: string;
}

export interface VerifyPaymentResponse {
  verified: boolean;
  tier?: SubscriptionTier;
  amount?: number;
  currency?: string;
  txRef?: string;
  customerEmail?: string;
}

export class QuotaExceededError extends Error {
  tier: string;
  used: number;
  limit: number;
  constructor(message: string, tier: string, used: number, limit: number) {
    super(message);
    this.name = "QuotaExceededError";
    this.tier = tier;
    this.used = used;
    this.limit = limit;
  }
}

export class PaymentNotConfiguredError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PaymentNotConfiguredError";
  }
}

function getApiBaseUrl(): string {
  const domain = process.env.EXPO_PUBLIC_DOMAIN;
  if (domain) return `https://${domain}`;
  if (typeof window !== "undefined" && window.location) {
    return window.location.origin;
  }
  throw new Error("EXPO_PUBLIC_DOMAIN is not defined");
}

export function getAbsoluteAudioUrl(audioUrl: string): string {
  if (audioUrl.startsWith("http")) return audioUrl;
  return `${getApiBaseUrl()}${audioUrl}`;
}

async function parseError(res: Response, fallback: string): Promise<{ message: string; body: unknown }> {
  try {
    const body = (await res.json()) as { error?: string; message?: string };
    return { message: body.message || body.error || fallback, body };
  } catch {
    return { message: fallback, body: null };
  }
}

export async function generateSongwriterPayload(input: {
  prompt: string;
  genre: Genre;
  mood: Mood;
  hook?: string;
  artistName?: string;
}): Promise<SongwriterPayload> {
  const res = await fetch(`${getApiBaseUrl()}/api/songwriter`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    const { message } = await parseError(res, `Songwriter request failed (${res.status})`);
    throw new Error(message);
  }
  return (await res.json()) as SongwriterPayload;
}

export async function composeMusic(input: {
  prompt: string;
  genre: Genre;
  mood: Mood;
  bpm?: number;
  arrangement?: string;
  instrumentation?: string[];
  lyrics?: SongLyrics;
  durationMs?: number;
  subscriptionTier?: SubscriptionTier;
}): Promise<ComposeMusicResponse> {
  const res = await fetch(`${getApiBaseUrl()}/api/compose-music`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });

  if (res.status === 402) {
    const { body } = await parseError(res, "Quota exceeded");
    const detail = body as { tier?: string; used?: number; limit?: number; message?: string };
    throw new QuotaExceededError(
      detail.message || "Quota exceeded",
      detail.tier ?? input.subscriptionTier ?? "Free",
      detail.used ?? 0,
      detail.limit ?? 0,
    );
  }

  if (!res.ok) {
    const { message } = await parseError(res, `Music generation failed (${res.status})`);
    throw new Error(message);
  }

  return (await res.json()) as ComposeMusicResponse;
}

export async function getUsage(): Promise<UsageResponse> {
  const res = await fetch(`${getApiBaseUrl()}/api/usage`);
  if (!res.ok) {
    const { message } = await parseError(res, `Usage fetch failed (${res.status})`);
    throw new Error(message);
  }
  return (await res.json()) as UsageResponse;
}

export async function initiatePayment(input: {
  tier: SubscriptionTier;
  email: string;
  fullName: string;
  phone?: string;
  redirectUrl: string;
}): Promise<InitiatePaymentResponse> {
  const res = await fetch(`${getApiBaseUrl()}/api/payments/initiate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  if (res.status === 503) {
    const { body, message } = await parseError(res, "Payment not configured");
    const errCode = (body as { error?: string } | null)?.error;
    if (errCode === "payment_not_configured") {
      throw new PaymentNotConfiguredError(message);
    }
  }
  if (!res.ok) {
    const { message } = await parseError(res, `Payment initiation failed (${res.status})`);
    throw new Error(message);
  }
  return (await res.json()) as InitiatePaymentResponse;
}

export async function verifyPayment(transactionId: string): Promise<VerifyPaymentResponse> {
  const res = await fetch(`${getApiBaseUrl()}/api/payments/verify`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ transactionId }),
  });
  if (!res.ok) {
    const { message } = await parseError(res, `Payment verification failed (${res.status})`);
    throw new Error(message);
  }
  return (await res.json()) as VerifyPaymentResponse;
}
