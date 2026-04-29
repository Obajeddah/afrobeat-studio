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

export interface Release {
  id: string;
  trackId: string;
  releaseDate: number;
  platforms: Platform[];
  isrc: string;
  status: "scheduled" | "in_review" | "live";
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
