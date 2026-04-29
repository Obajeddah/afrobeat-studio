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
  loadAdminToken,
  loadProfile,
  loadReleases,
  loadSubscription,
  loadTracks,
  saveAdminToken,
  saveProfile,
  saveReleases,
  saveSubscription,
  saveTracks,
} from "@/lib/storage";
import type {
  Platform,
  Release,
  SocialLink,
  Subscription,
  SubscriptionTier,
  Track,
  TrackStatus,
} from "@/lib/types";
import { SUB_TIERS } from "@/lib/seed";
import { adminAuth, getSocials, putSocials } from "@/lib/api";

interface AppContextValue {
  ready: boolean;
  tracks: Track[];
  releases: Release[];
  subscription: Subscription;
  profile: ArtistProfile;
  socials: SocialLink[];
  adminToken: string | null;
  isAdmin: boolean;

  addTrack: (t: Omit<Track, "id" | "createdAt" | "plays" | "earningsNgn" | "status">) => Track;
  updateTrackStatus: (id: string, status: TrackStatus) => void;
  deleteTrack: (id: string) => void;

  releaseTrack: (trackId: string, platforms: Platform[], releaseDate: number) => Release;
  registerServerRelease: (input: {
    trackId: string;
    releaseDate: number;
    platforms: Platform[];
    isrc: string;
  }) => void;

  setSubscriptionTier: (tier: SubscriptionTier) => void;
  linkFlutterwave: () => void;

  updateProfile: (p: Partial<ArtistProfile>) => void;
  refreshSocials: () => Promise<void>;
  saveSocialsRemote: (socials: SocialLink[]) => Promise<void>;

  setAdminToken: (token: string | null) => Promise<boolean>;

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
  const [socials, setSocialsState] = useState<SocialLink[]>([]);
  const [adminToken, setAdminTokenState] = useState<string | null>(null);
  const [isAdmin, setIsAdmin] = useState<boolean>(false);

  useEffect(() => {
    (async () => {
      const [t, r, s, p, at] = await Promise.all([
        loadTracks(),
        loadReleases(),
        loadSubscription(),
        loadProfile(),
        loadAdminToken(),
      ]);
      setTracks(t);
      setReleases(r);
      setSubscription(s);
      setProfile(p);
      setSocialsState(p.socials ?? []);
      setAdminTokenState(at);
      setReady(true);

      // Background hydrate from server (don't block UI on these calls).
      void (async () => {
        try {
          const remoteSocials = await getSocials();
          setSocialsState(remoteSocials);
          setProfile((prev) => {
            const next = { ...prev, socials: remoteSocials };
            void saveProfile(next);
            return next;
          });
        } catch {
          // Offline / first-run with no server socials yet — keep cache.
        }
        if (at) {
          // Re-validate admin token after process restart so the QC nav row
          // only appears when the token is still recognised by the server.
          try {
            const ok = await adminAuth(at);
            setIsAdmin(ok);
            if (!ok) {
              setAdminTokenState(null);
              await saveAdminToken(null);
            }
          } catch {
            setIsAdmin(false);
          }
        }
      })();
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

  // Mirrors a server release into the local cache so other screens (Releases
  // tab, Track row badges) stay in sync without re-fetching. The
  // `ServerRelease` shape is the source of truth — this is just a UI cache.
  const registerServerRelease = useCallback<AppContextValue["registerServerRelease"]>(
    ({ trackId, releaseDate, platforms, isrc }) => {
      const r: Release = {
        id: generateId(),
        trackId,
        platforms,
        releaseDate,
        isrc,
        status: "in_review",
      };
      setReleases((prev) => {
        const next = [r, ...prev];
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

  const refreshSocials = useCallback(async () => {
    try {
      const remote = await getSocials();
      setSocialsState(remote);
      setProfile((prev) => {
        const next = { ...prev, socials: remote };
        void saveProfile(next);
        return next;
      });
    } catch {
      /* swallow — keep current cache */
    }
  }, []);

  const saveSocialsRemote = useCallback(async (next: SocialLink[]) => {
    const remote = await putSocials(next);
    setSocialsState(remote);
    setProfile((prev) => {
      const merged = { ...prev, socials: remote };
      void saveProfile(merged);
      return merged;
    });
  }, []);

  const setAdminToken = useCallback(async (token: string | null): Promise<boolean> => {
    if (!token) {
      setAdminTokenState(null);
      setIsAdmin(false);
      await saveAdminToken(null);
      return false;
    }
    const ok = await adminAuth(token);
    if (ok) {
      setAdminTokenState(token);
      setIsAdmin(true);
      await saveAdminToken(token);
    }
    return ok;
  }, []);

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
    socials,
    adminToken,
    isAdmin,
    addTrack,
    updateTrackStatus,
    deleteTrack,
    releaseTrack,
    registerServerRelease,
    setSubscriptionTier,
    linkFlutterwave,
    updateProfile,
    refreshSocials,
    saveSocialsRemote,
    setAdminToken,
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
