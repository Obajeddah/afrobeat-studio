export type Genre =
  | "Afrobeats"
  | "Amapiano"
  | "Afro-Fusion"
  | "Highlife"
  | "Afro-Pop"
  | "Alte"
  | "Afro-House"
  | "Afro-Trap"
  | "Gospel";

export type Mood =
  | "Vibey"
  | "Romantic"
  | "Hype"
  | "Chilled"
  | "Spiritual"
  | "Melancholy"
  | "Triumphant";

export type TrackStatus = "draft" | "ready" | "distributing" | "live";

export interface SongLyrics {
  verse1: string;
  chorus: string;
  verse2: string;
  bridge: string;
}

export interface Track {
  id: string;
  title: string;
  artistName: string;
  genre: Genre;
  mood: Mood;
  bpm: number;
  durationSec: number;
  coverIndex: number;
  lyricsHook?: string;
  lyrics?: SongLyrics;
  arrangement?: string;
  instrumentation?: string[];
  marketingBlurb?: string;
  audioUrl?: string;
  status: TrackStatus;
  createdAt: number;
  plays: number;
  earningsNgn: number;
}

export type Platform =
  | "Spotify"
  | "Apple Music"
  | "Audiomack"
  | "Boomplay"
  | "YouTube Music"
  | "Tidal"
  | "Deezer"
  | "Amazon Music";

// Lightweight client-side mirror of the server Release record. Only used by
// older screens that still consume the local-first shape; new screens read
// `ServerRelease` from the API directly.
export interface Release {
  id: string;
  trackId: string;
  releaseDate: number;
  platforms: Platform[];
  isrc: string;
  status: "scheduled" | "in_review" | "live";
}

// Audio export format. Tier-gated via the server. Mirrored on the client
// purely for picker UI; the server is authoritative.
export type AudioFormat = "mp3" | "wav16" | "wav24" | "aiff";

export const FORMAT_LABELS: Record<AudioFormat, string> = {
  mp3: "MP3 320 kbps",
  wav16: "WAV 16-bit / 44.1 kHz",
  wav24: "WAV 24-bit / 96 kHz",
  aiff: "AIFF 24-bit / 96 kHz",
};

export const FORMATS_BY_TIER: Record<SubscriptionTier, AudioFormat[]> = {
  Free: ["mp3"],
  Riser: ["mp3", "wav16"],
  Pro: ["mp3", "wav16", "wav24"],
  Mogul: ["mp3", "wav16", "wav24", "aiff"],
};

// DSPs require WAV/AIFF masters. The distribute screen warns + blocks if the
// master is MP3 only.
export const DSP_MIN_FORMATS: AudioFormat[] = ["wav16", "wav24", "aiff"];

// ----- Profile socials --------------------------------------------------
export type SocialPlatform =
  | "instagram"
  | "x"
  | "tiktok"
  | "youtube"
  | "soundcloud"
  | "spotify_artist"
  | "custom";

export interface SocialLink {
  id: string;
  platform: SocialPlatform;
  label: string;
  url: string;
}

export const SOCIAL_PLATFORM_META: Record<
  SocialPlatform,
  { label: string; icon: string; placeholder: string }
> = {
  instagram: { label: "Instagram", icon: "instagram", placeholder: "https://instagram.com/yourhandle" },
  x: { label: "X / Twitter", icon: "twitter", placeholder: "https://x.com/yourhandle" },
  tiktok: { label: "TikTok", icon: "music", placeholder: "https://tiktok.com/@yourhandle" },
  youtube: { label: "YouTube", icon: "youtube", placeholder: "https://youtube.com/@yourchannel" },
  soundcloud: { label: "SoundCloud", icon: "headphones", placeholder: "https://soundcloud.com/youraccount" },
  spotify_artist: { label: "Spotify for Artists", icon: "music", placeholder: "https://open.spotify.com/artist/..." },
  custom: { label: "Other", icon: "link", placeholder: "https://yourwebsite.com" },
};

// ----- Voiceprint + voice library --------------------------------------
export interface Voiceprint {
  voiceId: string;
  voiceName: string;
  createdAt: number;
  consentRecordedAt: number;
  previewUrl?: string;
}

export interface VoiceLibraryItem {
  id: string; // ElevenLabs voice id
  name: string;
  description: string;
  kind: "male" | "female";
  language: string;
  minTier?: "Free" | "Riser" | "Pro" | "Mogul";
  locked?: boolean; // true when user's tier is below minTier
}

// ----- Reusable beat / voice samples -----------------------------------
export type SampleKind = "beat" | "voice";

export interface VoiceSample {
  id: string;
  name: string;
  kind: SampleKind;
  durationSec: number;
  format: "wav" | "mp3" | "m4a";
  objectKey: string; // server-side path; client streams via /voice/samples/:id/audio
  createdAt: number;
}

// ----- Server release / earnings shapes --------------------------------
export type DspName = Platform;
export type DspStatus = "pending" | "delivered" | "live" | "rejected";
export type ReleaseStatus =
  | "submitted"
  | "in_qc"
  | "rejected"
  | "delivering"
  | "live"
  | "takedown";

export interface ReleaseDsp {
  dsp: DspName;
  status: DspStatus;
  liveAt?: number;
  rejectionReason?: string;
}

export interface ReleaseTimelineEntry {
  at: number;
  label: string;
  status: string;
  note?: string;
}

export interface ReleaseEarningsMonth {
  month: string;
  byDsp: Record<string, { streams: number; netNgn: number }>;
  totalStreams: number;
  totalNgn: number;
}

export interface ServerRelease {
  id: string;
  trackId: string;
  isrc: string;
  upc?: string;
  title: string;
  primaryArtist: string;
  featuredArtists: string[];
  genre: string;
  secondaryGenre?: string;
  language: string;
  mood: string;
  explicit: boolean;
  releaseDate: number;
  labelName: string;
  copyright: string;
  coverObjectKey: string;
  audioObjectKey: string;
  audioFormat: AudioFormat;
  dsps: ReleaseDsp[];
  socials: { label: string; url: string }[];
  status: ReleaseStatus;
  rejectionReason?: string;
  timeline: ReleaseTimelineEntry[];
  earningsByMonth: ReleaseEarningsMonth[];
  createdAt: number;
  externalReleaseId?: string;
  providerName?: string;
}

export type SubscriptionTier = "Free" | "Riser" | "Pro" | "Mogul";

export interface Subscription {
  tier: SubscriptionTier;
  renewsAt: number | null;
  flutterwaveLinked: boolean;
  monthlyTracksUsed: number;
  // Cumulative NGN withdrawn over the lifetime of the account. Used to derive
  // `availableBalanceNgn = totalEarningsNgn - withdrawnNgn` for the Withdraw screen.
  withdrawnNgn?: number;
  // Persisted bank destination so the Withdraw screen can prefill on next visit.
  payoutBank?: { code: string; name: string; accountNumber: string; accountName: string } | null;
}

export interface DiscoverArtist {
  id: string;
  name: string;
  city: string;
  country: string;
  genre: Genre;
  monthlyListeners: number;
  coverIndex: number;
}
