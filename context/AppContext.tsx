import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

import { generateId, generateIsrc } from "@/lib/format";
import {
  ArtistProfile,
  loadProfile,
  loadReleases,
  loadSubscription,
  loadTracks,
  saveProfile,
  saveReleases,
  saveSubscription,
  saveTracks,
} from "@/lib/storage";
import type {
  Platform,
  Release,
  Subscription,
  SubscriptionTier,
  Track,
  TrackStatus,
} from "@/lib/types";
import { SUB_TIERS } from "@/lib/seed";

interface AppContextValue {
  ready: boolean;
  tracks: Track[];
  releases: Release[];
  subscription: Subscription;
  profile: ArtistProfile;

  addTrack: (t: Omit<Track, "id" | "createdAt" | "plays" | "earningsNgn" | "status">) => Track;
  updateTrackStatus: (id: string, status: TrackStatus) => void;
  deleteTrack: (id: string) => void;

  releaseTrack: (trackId: string, platforms: Platform[], releaseDate: number) => Release;

  setSubscriptionTier: (tier: SubscriptionTier) => void;
  linkFlutterwave: () => void;

  updateProfile: (p: Partial<ArtistProfile>) => void;

  recordWithdrawal: (
    amountNgn: number,
    bank: { code: string; name: string; accountNumber: string; accountName: string },
  ) => void;

  totalEarningsNgn: number;
  availableBalanceNgn: number;
  totalPlays: number;
  liveTracksCount: number;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [tracks, setTracks] = useState<Track[]>([]);
  const [releases, setReleases] = useState<Release[]>([]);
  const [subscription, setSubscription] = useState<Subscription>({
    tier: "Free",
    renewsAt: null,
    flutterwaveLinked: false,
    monthlyTracksUsed: 0,
    withdrawnNgn: 0,
    payoutBank: null,
  });
  const [profile, setProfile] = useState<ArtistProfile>({
    stageName: "Your Stage Name",
    city: "Lagos",
    bio: "Independent artist creating the sound of new Africa.",
  });

  useEffect(() => {
    (async () => {
      const [t, r, s, p] = await Promise.all([
        loadTracks(),
        loadReleases(),
        loadSubscription(),
        loadProfile(),
      ]);
      setTracks(t);
      setReleases(r);
      setSubscription(s);
      setProfile(p);
      setReady(true);
    })();
  }, []);

  const addTrack = useCallback<AppContextValue["addTrack"]>(
    (input) => {
      const newTrack: Track = {
        ...input,
        id: generateId(),
        createdAt: Date.now(),
        plays: 0,
        earningsNgn: 0,
        status: "ready",
      };
      setTracks((prev) => {
        const next = [newTrack, ...prev];
        void saveTracks(next);
        return next;
      });
      setSubscription((prev) => {
        const next: Subscription = {
          ...prev,
          monthlyTracksUsed: prev.monthlyTracksUsed + 1,
        };
        void saveSubscription(next);
        return next;
      });
      return newTrack;
    },
    [],
  );

  const updateTrackStatus = useCallback(
    (id: string, status: TrackStatus) => {
      setTracks((prev) => {
        const next = prev.map((t) => (t.id === id ? { ...t, status } : t));
        void saveTracks(next);
        return next;
      });
    },
    [],
  );

  const deleteTrack = useCallback((id: string) => {
    setTracks((prev) => {
      const next = prev.filter((t) => t.id !== id);
      void saveTracks(next);
      return next;
    });
    setReleases((prev) => {
      const next = prev.filter((r) => r.trackId !== id);
      void saveReleases(next);
      return next;
    });
  }, []);

  const releaseTrack = useCallback<AppContextValue["releaseTrack"]>(
    (trackId, platforms, releaseDate) => {
      const newRelease: Release = {
        id: generateId(),
        trackId,
        platforms,
        releaseDate,
        isrc: generateIsrc(),
        status: "in_review",
      };
      setReleases((prev) => {
        const next = [newRelease, ...prev];
        void saveReleases(next);
        return next;
      });
      setTracks((prev) => {
        const next = prev.map((t) =>
          t.id === trackId ? { ...t, status: "distributing" as const } : t,
        );
        void saveTracks(next);
        return next;
      });
      return newRelease;
    },
    [],
  );

  const setSubscriptionTier = useCallback((tier: SubscriptionTier) => {
    setSubscription((prev) => {
      const next: Subscription = {
        ...prev,
        tier,
        renewsAt:
          tier === "Free" ? null : Date.now() + 1000 * 60 * 60 * 24 * 30,
      };
      void saveSubscription(next);
      return next;
    });
  }, []);

  const linkFlutterwave = useCallback(() => {
    setSubscription((prev) => {
      const next: Subscription = { ...prev, flutterwaveLinked: true };
      void saveSubscription(next);
      return next;
    });
  }, []);

  const updateProfile = useCallback(
    (p: Partial<ArtistProfile>) => {
      setProfile((prev) => {
        const next = { ...prev, ...p };
        void saveProfile(next);
        return next;
      });
    },
    [],
  );

  const recordWithdrawal = useCallback<AppContextValue["recordWithdrawal"]>(
    (amountNgn, bank) => {
      setSubscription((prev) => {
        const next: Subscription = {
          ...prev,
          flutterwaveLinked: true,
          withdrawnNgn: (prev.withdrawnNgn ?? 0) + amountNgn,
          payoutBank: bank,
        };
        void saveSubscription(next);
        return next;
      });
    },
    [],
  );

  const totalEarningsNgn = useMemo(
    () => tracks.reduce((s, t) => s + t.earningsNgn, 0),
    [tracks],
  );
  const availableBalanceNgn = useMemo(
    () => Math.max(0, totalEarningsNgn - (subscription.withdrawnNgn ?? 0)),
    [totalEarningsNgn, subscription.withdrawnNgn],
  );
  const totalPlays = useMemo(
    () => tracks.reduce((s, t) => s + t.plays, 0),
    [tracks],
  );
  const liveTracksCount = useMemo(
    () => tracks.filter((t) => t.status === "live").length,
    [tracks],
  );

  const value: AppContextValue = {
    ready,
    tracks,
    releases,
    subscription,
    profile,
    addTrack,
    updateTrackStatus,
    deleteTrack,
    releaseTrack,
    setSubscriptionTier,
    linkFlutterwave,
    updateProfile,
    recordWithdrawal,
    totalEarningsNgn,
    availableBalanceNgn,
    totalPlays,
    liveTracksCount,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used within AppProvider");
  return ctx;
}

export function useTierLimits() {
  const { subscription } = useApp();
  const tier = SUB_TIERS.find((t) => t.tier === subscription.tier) ?? SUB_TIERS[0]!;
  return tier;
}
