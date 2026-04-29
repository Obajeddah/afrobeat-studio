import type { Genre, Mood, SongLyrics } from "./types";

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

export async function generateSongwriterPayload(input: {
  prompt: string;
  genre: Genre;
  mood: Mood;
  hook?: string;
  artistName?: string;
}): Promise<SongwriterPayload> {
  const url = `${getApiBaseUrl()}/api/songwriter`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });

  if (!res.ok) {
    let message = `Songwriter request failed (${res.status})`;
    try {
      const body = (await res.json()) as { error?: string; message?: string };
      message = body.message || body.error || message;
    } catch {
      // ignore body parse errors
    }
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
}): Promise<ComposeMusicResponse> {
  const url = `${getApiBaseUrl()}/api/compose-music`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });

  if (!res.ok) {
    let message = `Music generation failed (${res.status})`;
    try {
      const body = (await res.json()) as { error?: string; message?: string };
      message = body.message || body.error || message;
    } catch {
      // ignore body parse errors
    }
    throw new Error(message);
  }

  return (await res.json()) as ComposeMusicResponse;
}
