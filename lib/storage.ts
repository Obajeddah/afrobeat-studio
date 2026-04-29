import AsyncStorage from "@react-native-async-storage/async-storage";

import type { Release, SocialLink, Subscription, Track } from "./types";

const KEYS = {
  TRACKS: "afrobeat.tracks.v1",
  RELEASES: "afrobeat.releases.v1",
  SUBSCRIPTION: "afrobeat.subscription.v1",
  ARTIST_PROFILE: "afrobeat.profile.v1",
  ADMIN_TOKEN: "afrobeat.admin.token.v1",
  SOCIALS_CACHE: "afrobeat.socials.cache.v1",
};

export interface ArtistProfile {
  stageName: string;
  city: string;
  bio: string;
  email?: string;
  // Local cache of socials. Server is the source of truth, but we cache so
  // the profile screen has data the moment it mounts (offline-friendly).
  socials?: SocialLink[];
  // Per-track default audio format. Persisted so the user doesn't have to
  // re-pick on every Studio session.
  preferredFormat?: "mp3" | "wav16" | "wav24" | "aiff";
}

const DEFAULT_PROFILE: ArtistProfile = {
  stageName: "Your Stage Name",
  city: "Lagos",
  bio: "Independent artist creating the sound of new Africa.",
  socials: [],
  preferredFormat: "mp3",
};

const DEFAULT_SUBSCRIPTION: Subscription = {
  tier: "Free",
  renewsAt: null,
  flutterwaveLinked: false,
  monthlyTracksUsed: 1,
};

// Local cache only — the server is the source of truth. The cache is so
// the home/library screens have something to render the moment they mount,
// even before the network call completes. A brand-new account has nothing
// here; we no longer seed dummy tracks at first launch.
export async function loadTracks(): Promise<Track[]> {
  try {
    const raw = await AsyncStorage.getItem(KEYS.TRACKS);
    return raw ? (JSON.parse(raw) as Track[]) : [];
  } catch {
    return [];
  }
}

export async function saveTracks(tracks: Track[]): Promise<void> {
  await AsyncStorage.setItem(KEYS.TRACKS, JSON.stringify(tracks));
}

export async function loadReleases(): Promise<Release[]> {
  try {
    const raw = await AsyncStorage.getItem(KEYS.RELEASES);
    return raw ? (JSON.parse(raw) as Release[]) : [];
  } catch {
    return [];
  }
}

export async function saveReleases(releases: Release[]): Promise<void> {
  await AsyncStorage.setItem(KEYS.RELEASES, JSON.stringify(releases));
}

export async function loadSubscription(): Promise<Subscription> {
  try {
    const raw = await AsyncStorage.getItem(KEYS.SUBSCRIPTION);
    return raw ? (JSON.parse(raw) as Subscription) : DEFAULT_SUBSCRIPTION;
  } catch {
    return DEFAULT_SUBSCRIPTION;
  }
}

export async function saveSubscription(s: Subscription): Promise<void> {
  await AsyncStorage.setItem(KEYS.SUBSCRIPTION, JSON.stringify(s));
}

export async function loadProfile(): Promise<ArtistProfile> {
  try {
    const raw = await AsyncStorage.getItem(KEYS.ARTIST_PROFILE);
    return raw ? (JSON.parse(raw) as ArtistProfile) : DEFAULT_PROFILE;
  } catch {
    return DEFAULT_PROFILE;
  }
}

export async function saveProfile(p: ArtistProfile): Promise<void> {
  await AsyncStorage.setItem(KEYS.ARTIST_PROFILE, JSON.stringify(p));
}

export async function loadAdminToken(): Promise<string | null> {
  try {
    return (await AsyncStorage.getItem(KEYS.ADMIN_TOKEN)) ?? null;
  } catch {
    return null;
  }
}

export async function saveAdminToken(token: string | null): Promise<void> {
  if (token == null) {
    await AsyncStorage.removeItem(KEYS.ADMIN_TOKEN);
    return;
  }
  await AsyncStorage.setItem(KEYS.ADMIN_TOKEN, token);
}

export async function clearAll(): Promise<void> {
  await Promise.all(
    Object.values(KEYS).map((k) => AsyncStorage.removeItem(k)),
  );
}
