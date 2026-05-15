import type { Genre, Mood, SongLyrics, SubscriptionTier } from "./types";
import { getDeviceToken, getDeviceTokenSync } from "./device";

// Token getter is injected from the React tree (see AppContext) where Clerk's
// useAuth() hook is available. The server is the source of truth for "who
// you are" — we send the Clerk session token as a bearer on every call.
type TokenGetter = () => Promise<string | null>;
let tokenGetter: TokenGetter | null = null;
export function setAuthTokenGetter(fn: TokenGetter | null): void {
  tokenGetter = fn;
}

// Wrapper around fetch that injects the Clerk Bearer token + a stable
// device fingerprint. The device token is kept as a secondary identifier
// for the few unauthenticated endpoints (e.g. /api/songs streaming) so they
// can rate-limit by device.
export async function apiFetch(input: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers ?? {});
  const deviceToken = getDeviceTokenSync() ?? (await getDeviceToken());
  if (!headers.has("X-Device-Token")) headers.set("X-Device-Token", deviceToken);
  if (!headers.has("Authorization") && tokenGetter) {
    try {
      const t = await tokenGetter();
      if (t) headers.set("Authorization", `Bearer ${t}`);
    } catch {
      // Clerk not ready yet — request goes out unauthenticated and the
      // server will return 401 for protected routes.
    }
  }
  return fetch(input, { ...init, headers });
}

// Warm the device token early so subsequent calls can use the sync getter.
void getDeviceToken();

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
  masterObjectKey?: string;
  format?: "mp3" | "wav16" | "wav24" | "aiff";
  formatExtension?: string;
  contentType?: string;
  sizeBytes: number;
  durationMs: number;
  quota: { used: number; limit: number; tier: SubscriptionTier };
  previewMp3Url?: string;
  transcodeFailed?: boolean;
  message?: string;
  requestedFormat?: string;
}

export class FormatLockedError extends Error {
  requestedFormat: string;
  allowedFormats: string[];
  constructor(message: string, requestedFormat: string, allowedFormats: string[]) {
    super(message);
    this.name = "FormatLockedError";
    this.requestedFormat = requestedFormat;
    this.allowedFormats = allowedFormats;
  }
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

export interface InitiatePaystackResponse {
  provider: "paystack";
  reference: string;
  tier: SubscriptionTier;
  amount: number;
  currency: string;
  checkoutUrl: string;
}

export interface VerifyPaystackResponse {
  provider: "paystack";
  verified: boolean;
  tier?: SubscriptionTier;
  amount?: number | null;
  currency?: string;
  reference?: string;
  customerEmail?: string;
}

export interface TierPriceDTO {
  tier: SubscriptionTier;
  usd: number;
  amount: number;
  currency: string;
  symbol: string;
  display: string;
}

export interface PricingResponse {
  currency: string;
  symbol: string;
  tiers: TierPriceDTO[];
  supported: { code: string; symbol: string }[];
}

export type PaymentProvider = "paystack" | "flutterwave";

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

export function getApiBaseUrl(): string {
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
  const res = await apiFetch(`${getApiBaseUrl()}/api/songwriter`, {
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
  format?: "mp3" | "wav16" | "wav24" | "aiff";
  voiceId?: string;
  voiceLabel?: string;
  sampleHint?: string;
}): Promise<ComposeMusicResponse> {
  const res = await apiFetch(`${getApiBaseUrl()}/api/compose-music`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Subscription-Tier": input.subscriptionTier ?? "Free",
    },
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

  if (res.status === 403) {
    const { body, message } = await parseError(res, "Format not available on your plan");
    const detail = body as { error?: string; requestedFormat?: string; allowedFormats?: string[] };
    if (detail.error === "format_locked") {
      throw new FormatLockedError(
        message,
        detail.requestedFormat ?? input.format ?? "mp3",
        detail.allowedFormats ?? ["mp3"],
      );
    }
  }

  if (!res.ok) {
    const { message } = await parseError(res, `Music generation failed (${res.status})`);
    throw new Error(message);
  }

  return (await res.json()) as ComposeMusicResponse;
}

export async function getUsage(): Promise<UsageResponse> {
  const res = await apiFetch(`${getApiBaseUrl()}/api/usage`);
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
  const res = await apiFetch(`${getApiBaseUrl()}/api/payments/initiate`, {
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
  const res = await apiFetch(`${getApiBaseUrl()}/api/payments/verify`, {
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

export async function initiatePaystack(input: {
  tier: SubscriptionTier;
  email: string;
  fullName?: string;
  phone?: string;
  currency?: string;
  redirectUrl: string;
}): Promise<InitiatePaystackResponse> {
  const res = await apiFetch(`${getApiBaseUrl()}/api/payments/paystack/initiate`, {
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
  return (await res.json()) as InitiatePaystackResponse;
}

export async function verifyPaystack(reference: string): Promise<VerifyPaystackResponse> {
  const res = await apiFetch(`${getApiBaseUrl()}/api/payments/paystack/verify`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ reference }),
  });
  if (!res.ok) {
    const { message } = await parseError(res, `Payment verification failed (${res.status})`);
    throw new Error(message);
  }
  return (await res.json()) as VerifyPaystackResponse;
}

// Best-effort country / currency detection that works on web + Hermes RN.
function detectLocale(): { country?: string; currency?: string } {
  try {
    const fmt = new Intl.NumberFormat();
    const opts = fmt.resolvedOptions();
    const locale = opts.locale; // e.g. "en-NG"
    const parts = locale.split("-");
    const country = parts.length > 1 ? parts[1].toUpperCase() : undefined;
    return { country };
  } catch {
    return {};
  }
}

export async function getPricing(opts?: { currency?: string }): Promise<PricingResponse> {
  const detected = detectLocale();
  const params = new URLSearchParams();
  if (opts?.currency) params.set("currency", opts.currency);
  else if (detected.country) params.set("country", detected.country);
  const url = `${getApiBaseUrl()}/api/pricing${params.toString() ? "?" + params.toString() : ""}`;
  const res = await fetch(url);
  if (!res.ok) {
    const { message } = await parseError(res, `Pricing fetch failed (${res.status})`);
    throw new Error(message);
  }
  return (await res.json()) as PricingResponse;
}

// ----------------------- Withdraw / payouts ---------------------------------
export interface Bank { code: string; name: string }
export async function listBanks(): Promise<Bank[]> {
  const res = await apiFetch(`${getApiBaseUrl()}/api/payouts/banks`);
  if (!res.ok) throw new Error("Could not load banks");
  const j = (await res.json()) as { banks: Bank[] };
  return j.banks;
}
export async function resolveAccount(input: { accountNumber: string; bankCode: string }): Promise<{ accountName: string; accountNumber: string }> {
  const res = await apiFetch(`${getApiBaseUrl()}/api/payouts/resolve-account`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    const { message } = await parseError(res, "Could not verify account");
    throw new Error(message);
  }
  return (await res.json()) as { accountName: string; accountNumber: string };
}
export interface InitiateTransferResponse {
  reference: string; status: string; message: string; transferId?: number;
}
// New shape: the server picks the bank account from the user's saved list
// (default first). The mobile client never passes account number / bank code
// at withdraw time anymore — that detail lives on the user's profile.
export async function initiateTransfer(input: {
  amountNgn: number; bankAccountId?: string; narration?: string;
}): Promise<InitiateTransferResponse> {
  const res = await apiFetch(`${getApiBaseUrl()}/api/payouts/initiate-transfer`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    const { message } = await parseError(res, "Withdrawal failed");
    throw new Error(message);
  }
  return (await res.json()) as InitiateTransferResponse;
}

// ----------------------- KYC -----------------------------------------------
export type KycStatus = "not_started" | "pending_review" | "verified" | "rejected";
export type GovIdType = "NIN" | "DriversLicense" | "VotersCard" | "Passport";
export interface KycStatusResponse {
  status: KycStatus;
  fullName?: string;
  bvnLast4?: string;
  tin?: string;
  govidType?: GovIdType;
  govidObjectKey?: string;
  submittedAt?: number;
  verifiedAt?: number;
  rejectionReason?: string;
}
export async function getKycStatus(): Promise<KycStatusResponse> {
  const res = await apiFetch(`${getApiBaseUrl()}/api/kyc/status`);
  if (!res.ok) throw new Error("Could not load KYC status");
  return (await res.json()) as KycStatusResponse;
}
// Get a signed PUT URL to upload the gov-ID image straight to private object
// storage. The returned `objectPath` is what we pass back in /kyc/submit.
export async function getKycUploadUrl(): Promise<string> {
  const res = await apiFetch(`${getApiBaseUrl()}/api/kyc/upload-url`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "{}",
  });
  if (!res.ok) {
    const { message } = await parseError(res, "Could not start ID upload");
    throw new Error(message);
  }
  const j = (await res.json()) as { uploadUrl: string };
  return j.uploadUrl;
}
export async function uploadKycImage(uploadUrl: string, blob: Blob): Promise<void> {
  const res = await fetch(uploadUrl, {
    method: "PUT",
    headers: { "Content-Type": blob.type || "image/jpeg" },
    body: blob,
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`ID upload failed (${res.status}): ${text.slice(0, 200)}`);
  }
}
export async function submitKyc(input: {
  fullName: string;
  dob: string;
  address: string;
  phone?: string;
  bvn: string;
  tin: string;
  govidType: GovIdType;
  govidObjectPath: string;
}): Promise<{ status: KycStatus; message: string }> {
  const res = await apiFetch(`${getApiBaseUrl()}/api/kyc/submit`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    const { message } = await parseError(res, "Could not submit KYC");
    throw new Error(message);
  }
  return (await res.json()) as { status: KycStatus; message: string };
}

// ----------------------- Sync briefs ---------------------------------------
export interface SyncBrief {
  id: string; client: string; title: string; category: string;
  budgetUsd: [number, number]; budgetLabel: string; daysLeft: number;
  description: string; vibes: string[]; exclusivity: string; deadline: number; region: string;
}
export async function listSyncBriefs(): Promise<SyncBrief[]> {
  const res = await apiFetch(`${getApiBaseUrl()}/api/sync/briefs`);
  if (!res.ok) throw new Error("Could not load briefs");
  const j = (await res.json()) as { briefs: SyncBrief[] };
  return j.briefs;
}
export interface SyncSubmission {
  id: string; briefId: string; trackId: string; trackTitle: string; artist: string;
  pitchNote?: string; submittedAt: number; status: "received" | "shortlisted" | "passed" | "won";
}
export async function listSyncSubmissions(): Promise<SyncSubmission[]> {
  const res = await apiFetch(`${getApiBaseUrl()}/api/sync/submissions`);
  if (!res.ok) throw new Error("Could not load submissions");
  const j = (await res.json()) as { submissions: SyncSubmission[] };
  return j.submissions;
}
// `subscriptionTier` is forwarded as `X-Subscription-Tier`; the server enforces
// Mogul-only on this endpoint so the client gating cannot be bypassed via
// direct API calls from outside the app.
export async function submitToSyncBrief(input: {
  briefId: string; trackId: string; trackTitle: string; artist: string; pitchNote?: string;
  subscriptionTier: SubscriptionTier;
}): Promise<{ submission: SyncSubmission; message: string }> {
  const { subscriptionTier, ...body } = input;
  const res = await apiFetch(`${getApiBaseUrl()}/api/sync/submit`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Subscription-Tier": subscriptionTier,
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const { message } = await parseError(res, "Submission failed");
    throw new Error(message);
  }
  return (await res.json()) as { submission: SyncSubmission; message: string };
}

// ----------------------- Support chat --------------------------------------
export interface ChatMessage { role: "user" | "assistant"; content: string }
export interface ChatResponse { reply: string; handoff: boolean; humanQueueEta: string | null }
export async function sendChat(messages: ChatMessage[]): Promise<ChatResponse> {
  const res = await apiFetch(`${getApiBaseUrl()}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ messages }),
  });
  if (!res.ok) {
    const { message } = await parseError(res, "Chat failed");
    throw new Error(message);
  }
  return (await res.json()) as ChatResponse;
}

// ----------------------- Country-tailored terms ----------------------------
export interface CountryPolicy {
  country: string; countryCode: string; flag: string; jurisdiction: string;
  governingLaw: string; consumerRights: string; refundWindow: string;
  dataProtection: string; royaltyTaxNote: string; disputeForum: string; body: string;
}
export interface PolicyResponse {
  detectedCountryCode: string; policy: CountryPolicy; availableCountries: string[];
}
export async function getTerms(countryCode?: string): Promise<PolicyResponse> {
  const url = countryCode
    ? `${getApiBaseUrl()}/api/policies/terms/${encodeURIComponent(countryCode)}`
    : `${getApiBaseUrl()}/api/policies/terms`;
  const res = await apiFetch(url);
  if (!res.ok) throw new Error("Could not load terms");
  return (await res.json()) as PolicyResponse;
}

// ----------------------- Profile socials -----------------------------------
import type {
  AudioFormat,
  DspName,
  ServerRelease,
  SocialLink,
  Voiceprint,
  VoiceLibraryItem,
  VoiceSample,
  SampleKind,
} from "./types";

export async function getSocials(): Promise<SocialLink[]> {
  const res = await apiFetch(`${getApiBaseUrl()}/api/profile/socials`);
  if (!res.ok) throw new Error("Could not load socials");
  const j = (await res.json()) as { socials: SocialLink[] };
  return j.socials;
}
export async function putSocials(socials: SocialLink[]): Promise<SocialLink[]> {
  const res = await apiFetch(`${getApiBaseUrl()}/api/profile/socials`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ socials }),
  });
  if (!res.ok) {
    const { message } = await parseError(res, "Could not save socials");
    throw new Error(message);
  }
  const j = (await res.json()) as { socials: SocialLink[] };
  return j.socials;
}

// ----------------------- Voice library / clone / samples -------------------
export async function getVoiceLibrary(): Promise<VoiceLibraryItem[]> {
  const res = await apiFetch(`${getApiBaseUrl()}/api/voice/library`);
  if (!res.ok) throw new Error("Could not load voice library");
  const j = (await res.json()) as { voices: VoiceLibraryItem[] };
  return j.voices;
}
export async function getMyVoiceprint(): Promise<Voiceprint | null> {
  const res = await apiFetch(`${getApiBaseUrl()}/api/voice/me`);
  if (!res.ok) throw new Error("Could not load voiceprint");
  const j = (await res.json()) as { voiceprint: Voiceprint | null };
  return j.voiceprint;
}
export async function cloneVoice(input: {
  voiceName: string;
  consentText: string;
  audioBase64: string;
  mimeType?: "audio/wav" | "audio/mpeg" | "audio/m4a" | "audio/x-m4a" | "audio/mp4";
  subscriptionTier: SubscriptionTier;
}): Promise<Voiceprint> {
  const { subscriptionTier, ...body } = input;
  const res = await apiFetch(`${getApiBaseUrl()}/api/voice/clone`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Subscription-Tier": subscriptionTier,
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const { message } = await parseError(res, "Voice clone failed");
    throw new Error(message);
  }
  const j = (await res.json()) as { voiceprint: Voiceprint };
  return j.voiceprint;
}
export async function deleteMyVoiceprint(): Promise<void> {
  const res = await apiFetch(`${getApiBaseUrl()}/api/voice/clone`, { method: "DELETE" });
  if (!res.ok) throw new Error("Could not delete voiceprint");
}
export async function listSamples(): Promise<VoiceSample[]> {
  const res = await apiFetch(`${getApiBaseUrl()}/api/voice/samples`);
  if (!res.ok) throw new Error("Could not load samples");
  const j = (await res.json()) as { samples: VoiceSample[] };
  return j.samples;
}
export async function uploadSample(input: {
  name: string;
  kind: SampleKind;
  durationSec: number;
  format: "wav" | "mp3" | "m4a";
  audioBase64: string;
  subscriptionTier: SubscriptionTier;
}): Promise<VoiceSample> {
  const { subscriptionTier, ...body } = input;
  const res = await apiFetch(`${getApiBaseUrl()}/api/voice/samples`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Subscription-Tier": subscriptionTier,
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const { message } = await parseError(res, "Could not save sample");
    throw new Error(message);
  }
  const j = (await res.json()) as { sample: VoiceSample };
  return j.sample;
}
export async function deleteSample(id: string): Promise<void> {
  const res = await apiFetch(
    `${getApiBaseUrl()}/api/voice/samples/${encodeURIComponent(id)}`,
    { method: "DELETE" },
  );
  if (!res.ok) throw new Error("Could not delete sample");
}
export function getSampleStreamUrl(id: string): string {
  return `${getApiBaseUrl()}/api/voice/samples/${encodeURIComponent(id)}/audio`;
}

// ----------------------- Releases ------------------------------------------
export async function getCoverUploadUrl(): Promise<string> {
  const res = await apiFetch(`${getApiBaseUrl()}/api/releases/cover-upload-url`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "{}",
  });
  if (!res.ok) {
    const { message } = await parseError(res, "Cover upload URL failed");
    throw new Error(message);
  }
  const j = (await res.json()) as { uploadUrl: string };
  return j.uploadUrl;
}

export async function uploadCoverArt(uploadUrl: string, blob: Blob): Promise<void> {
  const res = await fetch(uploadUrl, {
    method: "PUT",
    headers: { "Content-Type": blob.type || "image/jpeg" },
    body: blob,
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Cover upload failed (${res.status}): ${text.slice(0, 200)}`);
  }
}

export async function submitRelease(input: {
  trackId: string;
  title: string;
  primaryArtist: string;
  featuredArtists?: string[];
  genre: string;
  secondaryGenre?: string;
  language: string;
  mood: string;
  explicit?: boolean;
  releaseDate: number;
  labelName: string;
  copyright: string;
  coverObjectPath: string; // /objects/<entityId>
  audioObjectKey: string;
  audioFormat: AudioFormat;
  dsps: DspName[];
  socialsOverride?: { label: string; url: string }[];
  subscriptionTier: SubscriptionTier;
}): Promise<ServerRelease> {
  const { subscriptionTier, ...body } = input;
  const res = await apiFetch(`${getApiBaseUrl()}/api/releases/submit`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Subscription-Tier": subscriptionTier,
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const { message, body: detail } = await parseError(res, "Release submit failed");
    const code = (detail as { error?: string } | null)?.error;
    if (code === "kyc_required") {
      const e = new Error(message);
      e.name = "KycRequiredError";
      throw e;
    }
    if (code === "format_too_low" || code === "format_locked") {
      const e = new Error(message);
      e.name = "FormatRequiredError";
      throw e;
    }
    throw new Error(message);
  }
  const j = (await res.json()) as { release: ServerRelease };
  return j.release;
}

export async function listMyReleases(): Promise<ServerRelease[]> {
  const res = await apiFetch(`${getApiBaseUrl()}/api/releases`);
  if (!res.ok) throw new Error("Could not load releases");
  const j = (await res.json()) as { releases: ServerRelease[] };
  return j.releases;
}

export async function getReleaseById(id: string): Promise<ServerRelease> {
  const res = await apiFetch(`${getApiBaseUrl()}/api/releases/${encodeURIComponent(id)}`);
  if (!res.ok) throw new Error("Could not load release");
  const j = (await res.json()) as { release: ServerRelease };
  return j.release;
}

// ----------------------- Admin --------------------------------------------
// Admin status follows the signed-in Clerk user — see
// `routes/releases.ts#requireAdmin` on the server. The client simply asks
// "am I an admin?" and shows/hides the QC entry point accordingly.
export async function getAdminMe(): Promise<boolean> {
  const res = await apiFetch(`${getApiBaseUrl()}/api/releases/admin/me`);
  if (!res.ok) return false;
  const j = (await res.json()) as { isAdmin: boolean };
  return Boolean(j.isAdmin);
}
export async function adminListQueue(): Promise<ServerRelease[]> {
  const res = await apiFetch(`${getApiBaseUrl()}/api/releases/admin/queue`);
  if (!res.ok) throw new Error("Admin access required");
  const j = (await res.json()) as { queue: ServerRelease[] };
  return j.queue;
}
export async function adminApprove(id: string, note?: string): Promise<ServerRelease> {
  const res = await apiFetch(
    `${getApiBaseUrl()}/api/releases/admin/${encodeURIComponent(id)}/approve`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ note }),
    },
  );
  if (!res.ok) {
    const { message } = await parseError(res, "Approve failed");
    throw new Error(message);
  }
  const j = (await res.json()) as { release: ServerRelease };
  return j.release;
}
export async function adminReject(id: string, reason: string): Promise<ServerRelease> {
  const res = await apiFetch(
    `${getApiBaseUrl()}/api/releases/admin/${encodeURIComponent(id)}/reject`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reason }),
    },
  );
  if (!res.ok) {
    const { message } = await parseError(res, "Reject failed");
    throw new Error(message);
  }
  const j = (await res.json()) as { release: ServerRelease };
  return j.release;
}

// ----------------------- My tracks -----------------------------------------
export interface ServerTrack {
  id: string;
  title: string;
  artistName: string;
  genre: string;
  mood: string;
  bpm: number;
  durationSec: number;
  coverIndex: number;
  lyricsHook: string;
  status: "draft" | "ready" | "live" | "distributing";
  plays: number;
  earningsNgn: number;
  audioObjectKey?: string | null;
  audioFormat?: string | null;
  previewMp3Url?: string | null;
  createdAt: number;
}
export async function listMyTracks(): Promise<ServerTrack[]> {
  const res = await apiFetch(`${getApiBaseUrl()}/api/tracks`);
  if (!res.ok) {
    const { message } = await parseError(res, "Could not load your tracks");
    throw new Error(message);
  }
  const j = (await res.json()) as { tracks: ServerTrack[] };
  return j.tracks;
}
export async function deleteMyTrack(id: string): Promise<void> {
  const res = await apiFetch(
    `${getApiBaseUrl()}/api/tracks/${encodeURIComponent(id)}`,
    { method: "DELETE" },
  );
  if (!res.ok) {
    const { message } = await parseError(res, "Could not delete track");
    throw new Error(message);
  }
}

// ----------------------- Earnings ------------------------------------------
export interface EarningsResponse {
  totalNgn: number;
  availableNgn: number;
  withdrawnNgn: number;
  totalPlays: number;
}
export async function getEarnings(): Promise<EarningsResponse> {
  const res = await apiFetch(`${getApiBaseUrl()}/api/earnings`);
  if (!res.ok) {
    const { message } = await parseError(res, "Could not load earnings");
    throw new Error(message);
  }
  return (await res.json()) as EarningsResponse;
}

// ----------------------- Bank accounts (saved on profile) -----------------
export interface SavedBankAccount {
  id: string;
  bankCode: string;
  bankName: string;
  accountNumber: string;
  accountName: string;
  isDefault: boolean;
  createdAt: number;
}
export async function listBankAccounts(): Promise<SavedBankAccount[]> {
  const res = await apiFetch(`${getApiBaseUrl()}/api/bank-accounts`);
  if (!res.ok) {
    const { message } = await parseError(res, "Could not load bank accounts");
    throw new Error(message);
  }
  const j = (await res.json()) as { accounts: SavedBankAccount[] };
  return j.accounts;
}
export async function addBankAccount(input: {
  bankCode: string;
  bankName: string;
  accountNumber: string;
  isDefault?: boolean;
}): Promise<SavedBankAccount> {
  const res = await apiFetch(`${getApiBaseUrl()}/api/bank-accounts`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    const { message } = await parseError(res, "Could not save bank account");
    throw new Error(message);
  }
  const j = (await res.json()) as { account: SavedBankAccount };
  return j.account;
}
export async function deleteBankAccount(id: string): Promise<void> {
  const res = await apiFetch(
    `${getApiBaseUrl()}/api/bank-accounts/${encodeURIComponent(id)}`,
    { method: "DELETE" },
  );
  if (!res.ok) {
    const { message } = await parseError(res, "Could not delete bank account");
    throw new Error(message);
  }
}
export async function setDefaultBankAccount(id: string): Promise<void> {
  const res = await apiFetch(
    `${getApiBaseUrl()}/api/bank-accounts/${encodeURIComponent(id)}/default`,
    { method: "PATCH" },
  );
  if (!res.ok) {
    const { message } = await parseError(res, "Could not set default account");
    throw new Error(message);
  }
}

// ----------------------- PR Manager (Mogul only) ---------------------------

export interface PrCreditsResponse {
  usageCredits: number;
  adCredits: number;
}

export interface PrCampaignItem {
  id: string;
  trackId: string;
  step: "analysis" | "visualizer" | "ad_boost";
  status: "pending" | "running" | "done" | "failed" | "refunded";
  retryCount: number;
  sonicDna: {
    vibeProfile: string;
    audienceClusters: string[];
    contentSchedule: Array<{
      day: number;
      tweet: string;
      reelIdea: string;
      tiktokScript: string;
    }>;
  } | null;
  visualizerUrl: string | null;
  adPlatform: string | null;
  adSpendUsd: number | null;
  creditsDeducted: number;
  errorMessage: string | null;
  createdAt: string;
}

export interface PrDashboardResponse {
  usageCredits: number;
  adCredits: number;
  campaignReach: number;
  campaigns: PrCampaignItem[];
}

export async function getPrCredits(): Promise<PrCreditsResponse> {
  const res = await apiFetch(`${getApiBaseUrl()}/api/pr/credits`);
  if (!res.ok) {
    const { message } = await parseError(res, "Could not load PR credits");
    throw new Error(message);
  }
  return (await res.json()) as PrCreditsResponse;
}

export async function getPrDashboard(): Promise<PrDashboardResponse> {
  const res = await apiFetch(`${getApiBaseUrl()}/api/pr/dashboard`);
  if (!res.ok) {
    const { message } = await parseError(res, "Could not load PR dashboard");
    throw new Error(message);
  }
  return (await res.json()) as PrDashboardResponse;
}

export interface PrAnalyzeResponse {
  campaignId: string;
  sonicDna: PrCampaignItem["sonicDna"];
  creditsDeducted: number;
  usageCreditsRemaining: number;
  refunded?: number;
}

export async function runPrAnalysis(input: {
  trackId: string;
  genre: string;
  mood: string;
  bpm: number;
}): Promise<PrAnalyzeResponse> {
  const res = await apiFetch(`${getApiBaseUrl()}/api/pr/analyze`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    const { message } = await parseError(res, "PR Brain analysis failed");
    throw new Error(message);
  }
  return (await res.json()) as PrAnalyzeResponse;
}

export interface PrVisualizerResponse {
  campaignId: string;
  visualizerUrl: string;
  hookText: string | null;
  captionsEnabled: boolean;
  creditsDeducted: number;
  adCreditsRemaining: number;
  refunded?: number;
}

export async function renderVisualizer(input: {
  trackId: string;
  bpm: number;
  vibeProfile: string;
  hookText?: string;
  captionsEnabled?: boolean;
}): Promise<PrVisualizerResponse> {
  const res = await apiFetch(`${getApiBaseUrl()}/api/pr/visualizer`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    const { message } = await parseError(res, "Visualizer render failed");
    throw new Error(message);
  }
  return (await res.json()) as PrVisualizerResponse;
}

export interface PrAdBoostResponse {
  campaignId: string;
  platform: string;
  spendUsd: number;
  creditsDeducted: number;
  adCreditsRemaining: number;
  estimatedReach: number;
  message: string;
  refunded?: number;
  rejectionReason?: string;
  retriesAttempted?: number;
}

export async function launchAdBoost(input: {
  trackId: string;
  platform: "tiktok" | "google";
  spendUsd: number;
  campaignId?: string;
}): Promise<PrAdBoostResponse> {
  const res = await apiFetch(`${getApiBaseUrl()}/api/pr/ad-boost`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  const json = (await res.json()) as PrAdBoostResponse & { message?: string; error?: string };
  if (res.status === 422 && json.error === "ad_flagged") {
    const err = new Error(json.message ?? "Ad flagged");
    (err as Error & { refunded?: number; retriesAttempted?: number }).refunded = json.refunded;
    throw err;
  }
  if (!res.ok) {
    throw new Error(json.message ?? `Ad boost failed (${res.status})`);
  }
  return json;
}

// ---------------------------------------------------------------------------
// Push Notifications
// ---------------------------------------------------------------------------
export async function registerPushToken(token: string): Promise<void> {
  try {
    await apiFetch(`${getApiBaseUrl()}/api/notifications/push-token`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
    });
  } catch {
    // Best-effort — don't surface push registration errors to the user
  }
}

// ---------------------------------------------------------------------------
// PR Teaser Analysis (Free users)
// ---------------------------------------------------------------------------
export interface PrTeaserResponse {
  viralPotentialScore: number;
  scoreLabel: string;
  vibePreview: string;
  locked: true;
  lockedFields: {
    fullStrategy: string;
    hashtags: string[];
    audienceClusters: string[];
    contentSchedule: string;
  };
  upgradeMessage: string;
}

// ---------------------------------------------------------------------------
// Me — server-authoritative user profile including tier
// ---------------------------------------------------------------------------
export interface MeResponse {
  userId: string;
  tier: string;
  isAdmin: boolean;
  stageName: string | null;
  email: string | null;
}

export async function getMe(): Promise<MeResponse> {
  const res = await apiFetch(`${getApiBaseUrl()}/api/me`);
  if (!res.ok) throw new Error("Failed to fetch me");
  return (await res.json()) as MeResponse;
}

export async function updateProfile(input: {
  stageName?: string;
  city?: string;
  bio?: string;
}): Promise<MeResponse> {
  const res = await apiFetch(`${getApiBaseUrl()}/api/me`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    const { message } = await parseError(res, "Failed to update profile");
    throw new Error(message);
  }
  return (await res.json()) as MeResponse;
}

export async function setMyTier(tier: string): Promise<void> {
  const res = await apiFetch(`${getApiBaseUrl()}/api/me/set-tier`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ tier }),
  });
  if (!res.ok) throw new Error("Failed to set tier");
}

export async function getPrTeaser(input: {
  trackId: string;
  genre: string;
  mood: string;
  bpm: number;
}): Promise<PrTeaserResponse> {
  const res = await apiFetch(`${getApiBaseUrl()}/api/pr/teaser`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    const { message } = await parseError(res, "Teaser analysis failed");
    throw new Error(message);
  }
  return (await res.json()) as PrTeaserResponse;
}

// ---------------------------------------------------------------------------
// File upload — upload an audio file from device storage to the API server
// ---------------------------------------------------------------------------
export interface UploadAudioResponse {
  objectPath: string;
  filename: string;
  fileSize: number;
  contentType: string;
}

/**
 * Upload a local audio file URI to /api/storage/uploads.
 * Returns the objectPath the server stored it under.
 */
export async function uploadAudioFile(
  uri: string,
  name: string,
  mimeType: string,
  onProgress?: (pct: number) => void,
): Promise<UploadAudioResponse> {
  const formData = new FormData();
  // React Native accepts { uri, name, type } in FormData entries.
  formData.append("file", { uri, name, type: mimeType } as unknown as Blob);

  // apiFetch injects auth + device headers; we must NOT set Content-Type
  // ourselves — the runtime adds it with the correct multipart boundary.
  const res = await apiFetch(`${getApiBaseUrl()}/api/storage/uploads`, {
    method: "POST",
    body: formData,
  });
  if (!res.ok) {
    const { message } = await parseError(res, "Upload failed");
    throw new Error(message);
  }
  onProgress?.(100);
  return (await res.json()) as UploadAudioResponse;
}

/**
 * Create a track record on the server for a manually uploaded file.
 * The previewMp3Url is derived from the objectPath returned by uploadAudioFile.
 */
export async function updateMyTrack(
  id: string,
  patch: {
    title?: string;
    artistName?: string;
    genre?: string;
    mood?: string;
    bpm?: number;
    coverIndex?: number;
    lyricsHook?: string;
    status?: "draft" | "ready" | "live" | "distributing";
    previewMp3Url?: string;
  },
): Promise<ServerTrack> {
  const res = await apiFetch(`${getApiBaseUrl()}/api/tracks/${encodeURIComponent(id)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(patch),
  });
  if (!res.ok) {
    const { message } = await parseError(res, "Could not update track");
    throw new Error(message);
  }
  const j = (await res.json()) as { track: ServerTrack };
  return j.track;
}

export async function createMyTrack(input: {
  title: string;
  artistName: string;
  genre: string;
  mood: string;
  bpm: number;
  durationSec: number;
  coverIndex: number;
  previewMp3Url: string;
  status?: string;
}): Promise<ServerTrack> {
  const res = await apiFetch(`${getApiBaseUrl()}/api/tracks`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...input, status: input.status ?? "ready" }),
  });
  if (!res.ok) {
    const { message } = await parseError(res, "Could not save track");
    throw new Error(message);
  }
  const j = (await res.json()) as { track: ServerTrack };
  return j.track;
}
