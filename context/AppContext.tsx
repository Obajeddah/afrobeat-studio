import { useAuth } from "@clerk/expo";
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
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
  Genre,
  Mood,
  Platform,
  Release,
  SocialLink,
  Subscription,
  SubscriptionTier,
  Track,
  TrackStatus,
} from "@/lib/types";
import { SUB_TIERS } from "@/lib/seed";
import {
  adminAuth,
  deleteMyTrack,
  getEarnings,
  getSocials,
  listBankAccounts,
  listMyTracks,
  putSocials,
  setAuthTokenGetter,
  type SavedBankAccount,
  type ServerTrack,
} from "@/lib/api";

interface AppContextValue {
  ready: boolean;
  tracks: Track[];
  releases: Release[];
  subscription: Subscription;
  profile: ArtistProfile;
  socials: SocialLink[];
  bankAccounts: SavedBankAccount[];
  adminToken: string | null;
  isAdmin: boolean;

  addTrack: (t: Omit<Track, "id" | "createdAt" | "plays" | "earningsNgn" | "status">) => Track;
  updateTrackStatus: (id: string, status: TrackStatus) => void;
  deleteTrack: (id: string) => Promise<void>;
  refreshTracks: () => Promise<void>;
  refreshEarnings: () => Promise<void>;
  refreshBankAccounts: () => Promise<void>;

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

// Map a server track shape into the existing client Track type. The
// client uses a slightly narrower set of fields and stricter genre/mood
// enums; we cast the strings since the server is the source of truth and
// will only return values it knows the mobile app can render.
function fromServerTrack(t: ServerTrack): Track {
  return {
    id: t.id,
    title: t.title,
    artistName: t.artistName,
    genre: t.genre as Genre,
    mood: t.mood as Mood,
    bpm: t.bpm,
    durationSec: t.durationSec,
    coverIndex: t.coverIndex,
    lyricsHook: t.lyricsHook || undefined,
    audioUrl: t.previewMp3Url ?? undefined,
    status: t.status as TrackStatus,
    createdAt: t.createdAt,
    plays: t.plays,
    earningsNgn: t.earningsNgn,
  };
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const { isLoaded, isSignedIn, getToken, userId } = useAuth();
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
  const [bankAccounts, setBankAccounts] = useState<SavedBankAccount[]>([]);
  const [serverEarnings, setServerEarnings] = useState<{
    totalNgn: number;
    availableNgn: number;
    withdrawnNgn: number;
    totalPlays: number;
  } | null>(null);
  const [adminToken, setAdminTokenState] = useState<string | null>(null);
  const [isAdmin, setIsAdmin] = useState<boolean>(false);

  // Wire Clerk's getToken into the api fetch wrapper so every call carries
  // a bearer token. Using a ref keeps the wrapper stable across renders.
  const getTokenRef = useRef(getToken);
  getTokenRef.current = getToken;
  useEffect(() => {
    setAuthTokenGetter(async () => {
      try {
        return (await getTokenRef.current()) ?? null;
      } catch {
        return null;
      }
    });
    return () => setAuthTokenGetter(null);
  }, []);

  // Load local-cached state on mount so the UI has something to render
  // immediately. The server-backed refresh below replaces it once Clerk is
  // loaded and the user is signed in.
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
    })();
  }, []);

  // Generation counter that bumps every time the Clerk user changes. Each
  // async refresh captures the value at start and only commits its result
  // if the gen hasn't changed — otherwise the response belonged to the
  // previous user and writing it would leak their data into the new user's
  // screens.
  const userGenRef = useRef(0);

  const refreshTracks = useCallback(async () => {
    const gen = userGenRef.current;
    try {
      const remote = await listMyTracks();
      if (gen !== userGenRef.current) return; // user switched mid-flight
      const next = remote.map(fromServerTrack);
      setTracks(next);
      void saveTracks(next);
    } catch {
      // Network/auth hiccup — keep the local cache so screens still render.
    }
  }, []);

  const refreshEarnings = useCallback(async () => {
    const gen = userGenRef.current;
    try {
      const e = await getEarnings();
      if (gen !== userGenRef.current) return;
      setServerEarnings(e);
      setSubscription((prev) => {
        const next: Subscription = { ...prev, withdrawnNgn: e.withdrawnNgn };
        void saveSubscription(next);
        return next;
      });
    } catch {
      // Earnings stay at last-known values.
    }
  }, []);

  const refreshBankAccounts = useCallback(async () => {
    const gen = userGenRef.current;
    try {
      const accts = await listBankAccounts();
      if (gen !== userGenRef.current) return;
      setBankAccounts(accts);
    } catch {
      // Likely 401 or 403 (KYC not verified) — leave the list empty.
    }
  }, []);

  // Reset all per-user state when the signed-in Clerk user changes (sign-in
  // after a sign-out, or device hand-off / multi-account). Without this the
  // previous user's tracks/earnings/bank-accounts would briefly leak onto
  // the new user's screens until the server refresh below replaced them.
  // We also clear the on-disk cache (`saveTracks([])`) so a hard quit before
  // the server roundtrip doesn't restore the old data on next launch.
  // Bumping `userGenRef` invalidates any in-flight refresh() responses
  // belonging to the previous user.
  const lastUserIdRef = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    if (!isLoaded) return;
    if (lastUserIdRef.current === userId) return;
    lastUserIdRef.current = userId;
    userGenRef.current += 1;
    setTracks([]);
    setBankAccounts([]);
    setServerEarnings(null);
    setSocialsState([]);
    void saveTracks([]);
  }, [isLoaded, userId]);

  // After Clerk reports the user is signed in, hydrate everything from the
  // server. This is what makes "log in on a second device, see your tracks"
  // work — the local cache is just a perf shortcut.
  useEffect(() => {
    if (!isLoaded || !isSignedIn) return;
    void (async () => {
      // Run reads in parallel; each call swallows its own error so one
      // failure doesn't block the others (e.g. earnings can return even if
      // bank-accounts 403s).
      await Promise.all([
        refreshTracks(),
        refreshEarnings(),
        refreshBankAccounts(),
        (async () => {
          const gen = userGenRef.current;
          try {
            const remoteSocials = await getSocials();
            if (gen !== userGenRef.current) return; // user switched mid-flight
            setSocialsState(remoteSocials);
            setProfile((prev) => {
              const next = { ...prev, socials: remoteSocials };
              void saveProfile(next);
              return next;
            });
          } catch {
            /* keep local cache */
          }
        })(),
      ]);
      // Re-validate admin token so the QC nav row only shows if still valid.
      if (adminToken) {
        try {
          const ok = await adminAuth(adminToken);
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
  }, [isLoaded, isSignedIn, refreshTracks, refreshEarnings, refreshBankAccounts, adminToken]);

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
      // Optimistic local insert; the server-side row is created by the
      // /api/compose-music handler when the audio finishes generating, and
      // the next refreshTracks() will reconcile.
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
      // Schedule a server reconcile so the local id gets replaced by the
      // server's canonical id on next render.
      void refreshTracks();
      return newTrack;
    },
    [refreshTracks],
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

  const deleteTrack = useCallback(async (id: string) => {
    // Optimistic remove; if the server delete fails the next refresh will
    // bring the track back so the user knows it's still there.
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
    try {
      await deleteMyTrack(id);
    } catch {
      // Roll back by re-fetching authoritative state from the server.
      void refreshTracks();
    }
  }, [refreshTracks]);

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
    const gen = userGenRef.current;
    try {
      const remote = await getSocials();
      if (gen !== userGenRef.current) return; // user switched mid-flight
      setSocialsState(remote);
      setProfile((prev) => {
        const next = { ...prev, socials: remote };
        void saveProfile(next);
        return next;
      });
    } catch {
      /* keep cache */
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
      // Optimistic update; the next refreshEarnings() reconciles with the
      // payouts ledger on the server.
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
      void refreshEarnings();
    },
    [refreshEarnings],
  );

  // Earnings + plays come from the server when we have them, fall back to
  // a local sum (mostly zero on a fresh account) when offline.
  const totalEarningsNgn = useMemo(
    () => serverEarnings?.totalNgn ?? tracks.reduce((s, t) => s + t.earningsNgn, 0),
    [serverEarnings, tracks],
  );
  const availableBalanceNgn = useMemo(
    () =>
      serverEarnings?.availableNgn ??
      Math.max(0, totalEarningsNgn - (subscription.withdrawnNgn ?? 0)),
    [serverEarnings, totalEarningsNgn, subscription.withdrawnNgn],
  );
  const totalPlays = useMemo(
    () => serverEarnings?.totalPlays ?? tracks.reduce((s, t) => s + t.plays, 0),
    [serverEarnings, tracks],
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
    bankAccounts,
    adminToken,
    isAdmin,
    addTrack,
    updateTrackStatus,
    deleteTrack,
    refreshTracks,
    refreshEarnings,
    refreshBankAccounts,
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
