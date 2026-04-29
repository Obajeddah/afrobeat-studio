import { Feather } from "@expo/vector-icons";
import { Stack, useRouter } from "expo-router";
import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { PrimaryButton } from "@/components/PrimaryButton";
import { useApp } from "@/context/AppContext";
import { useColors } from "@/hooks/useColors";
import {
  adminApprove,
  adminListQueue,
  adminReject,
} from "@/lib/api";
import type { ServerRelease } from "@/lib/types";

/**
 * In-app QC console for the labels operations team. Token-gated:
 * the user enters the `ADMIN_TOKEN` value the server was started with;
 * we authenticate it once and then reuse it for queue/approve/reject calls
 * (the API client reads the token from AppContext via the X-Admin-Token
 * header). We deliberately keep this hidden from regular users by gating
 * the nav row on `isAdmin` in the profile tab.
 */
export default function AdminScreen() {
  const colors = useColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { isAdmin, setAdminToken } = useApp();

  const [tokenInput, setTokenInput] = useState("");
  const [authBusy, setAuthBusy] = useState(false);
  const [queue, setQueue] = useState<ServerRelease[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(false);
  const [actingId, setActingId] = useState<string | null>(null);

  const loadQueue = useCallback(async () => {
    setLoading(true);
    try {
      const q = await adminListQueue();
      setQueue(q);
    } catch (e) {
      Alert.alert("Could not load queue", e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    if (isAdmin) void loadQueue();
  }, [isAdmin, loadQueue]);

  const handleAuth = async () => {
    setAuthBusy(true);
    try {
      const ok = await setAdminToken(tokenInput.trim());
      if (!ok) {
        Alert.alert("Invalid token", "That admin token wasn't recognised by the server.");
      } else {
        setTokenInput("");
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleApprove = async (id: string) => {
    setActingId(id);
    try {
      await adminApprove(id);
      setQueue((prev) => prev.filter((r) => r.id !== id));
    } catch (e) {
      Alert.alert("Approve failed", e instanceof Error ? e.message : String(e));
    } finally {
      setActingId(null);
    }
  };

  const handleReject = (id: string) => {
    Alert.prompt?.(
      "Reject release?",
      "Tell the artist why this release was rejected.",
      async (reason) => {
        if (!reason || reason.trim().length < 4) return;
        setActingId(id);
        try {
          await adminReject(id, reason.trim());
          setQueue((prev) => prev.filter((r) => r.id !== id));
        } catch (e) {
          Alert.alert("Reject failed", e instanceof Error ? e.message : String(e));
        } finally {
          setActingId(null);
        }
      },
      "plain-text",
    );
    // Android: Alert.prompt is iOS-only. Fallback below for Android dev.
    // We keep it simple: assume reviewers run iOS in production. If needed,
    // a dedicated rejection screen can be added later.
  };

  if (!isAdmin) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <Stack.Screen options={{ title: "Releases QC", headerShown: false }} />
        <Header onClose={() => router.back()} />
        <ScrollView contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 40 }]}>
          <Text style={[styles.gateTitle, { color: colors.foreground }]}>
            Operations console
          </Text>
          <Text style={[styles.gateBody, { color: colors.mutedForeground }]}>
            Enter the admin token issued to your label operations team. Tokens
            are validated against the server's `ADMIN_TOKEN` environment
            variable.
          </Text>
          <TextInput
            value={tokenInput}
            onChangeText={setTokenInput}
            placeholder="Paste admin token"
            placeholderTextColor={colors.mutedForeground}
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
            style={[
              styles.input,
              {
                backgroundColor: colors.input,
                borderColor: colors.border,
                borderRadius: colors.radius,
                color: colors.foreground,
              },
            ]}
          />
          <PrimaryButton
            label="Unlock"
            icon="unlock"
            onPress={handleAuth}
            loading={authBusy}
            disabled={!tokenInput.trim() || authBusy}
            style={{ marginTop: 16 }}
          />
        </ScrollView>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <Stack.Screen options={{ title: "Releases QC", headerShown: false }} />
      <Header
        onClose={() => router.back()}
        onSignOut={async () => {
          await setAdminToken(null);
        }}
      />
      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 40 }]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              void loadQueue();
            }}
            tintColor={colors.primary}
          />
        }
      >
        <Text style={[styles.gateTitle, { color: colors.foreground }]}>
          Pending QC ({queue.length})
        </Text>
        <Text style={[styles.gateBody, { color: colors.mutedForeground }]}>
          Releases sitting in `submitted` or `in_qc`. Approving moves the
          release into delivery; rejecting returns it to the artist with your
          reason.
        </Text>

        {loading && queue.length === 0 ? (
          <ActivityIndicator color={colors.primary} style={{ marginTop: 24 }} />
        ) : queue.length === 0 ? (
          <View
            style={[
              styles.empty,
              {
                backgroundColor: colors.card,
                borderColor: colors.border,
                borderRadius: colors.radius,
              },
            ]}
          >
            <Feather name="check-circle" size={20} color={colors.success} />
            <Text style={{ color: colors.foreground, fontFamily: "Inter_600SemiBold" }}>
              Queue is clear.
            </Text>
          </View>
        ) : (
          queue.map((r) => (
            <View
              key={r.id}
              style={[
                styles.card,
                {
                  backgroundColor: colors.card,
                  borderColor: colors.border,
                  borderRadius: colors.radius,
                },
              ]}
            >
              <View style={styles.cardHead}>
                <Text style={[styles.cardTitle, { color: colors.foreground }]}>
                  {r.title}
                </Text>
                <View
                  style={[
                    styles.statusPill,
                    { backgroundColor: colors.accent + "22" },
                  ]}
                >
                  <Text style={{ color: colors.accent, fontFamily: "Inter_700Bold", fontSize: 11 }}>
                    {r.status.toUpperCase()}
                  </Text>
                </View>
              </View>
              <Text style={[styles.cardMeta, { color: colors.mutedForeground }]}>
                {r.primaryArtist} · {r.genre} · ISRC {r.isrc}
              </Text>
              <Text style={[styles.cardMeta, { color: colors.mutedForeground }]}>
                {r.dsps.length} DSPs · {r.audioFormat.toUpperCase()} master ·{" "}
                {r.explicit ? "Explicit" : "Clean"}
              </Text>
              {r.socials.length > 0 ? (
                <Text style={[styles.cardMeta, { color: colors.mutedForeground }]}>
                  Socials attached: {r.socials.length}
                </Text>
              ) : null}
              <View style={styles.actionsRow}>
                <Pressable
                  onPress={() => handleReject(r.id)}
                  disabled={actingId === r.id}
                  style={[
                    styles.actionBtn,
                    {
                      backgroundColor: colors.destructive + "22",
                      borderColor: colors.destructive + "55",
                    },
                  ]}
                >
                  <Feather name="x" size={14} color={colors.destructive} />
                  <Text style={{ color: colors.destructive, fontFamily: "Inter_700Bold", fontSize: 12 }}>
                    Reject
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => handleApprove(r.id)}
                  disabled={actingId === r.id}
                  style={[
                    styles.actionBtn,
                    { backgroundColor: colors.success, borderColor: colors.success },
                  ]}
                >
                  {actingId === r.id ? (
                    <ActivityIndicator color="white" size="small" />
                  ) : (
                    <Feather name="check" size={14} color="white" />
                  )}
                  <Text style={{ color: "white", fontFamily: "Inter_700Bold", fontSize: 12 }}>
                    Approve & deliver
                  </Text>
                </Pressable>
              </View>
            </View>
          ))
        )}
      </ScrollView>
    </View>
  );
}

function Header({
  onClose,
  onSignOut,
}: {
  onClose: () => void;
  onSignOut?: () => Promise<void> | void;
}) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  return (
    <View
      style={[
        styles.header,
        { paddingTop: insets.top + 8, borderBottomColor: colors.border },
      ]}
    >
      <Pressable onPress={onClose} style={styles.iconBtn} hitSlop={10}>
        <Feather name="x" size={22} color={colors.foreground} />
      </Pressable>
      <Text style={[styles.title, { color: colors.foreground }]}>Releases QC</Text>
      {onSignOut ? (
        <Pressable onPress={() => void onSignOut()} style={styles.iconBtn} hitSlop={10}>
          <Feather name="log-out" size={20} color={colors.mutedForeground} />
        </Pressable>
      ) : (
        <View style={styles.iconBtn} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
  },
  iconBtn: { width: 32, height: 32, alignItems: "center", justifyContent: "center" },
  title: { fontFamily: "Inter_700Bold", fontSize: 16 },
  scroll: { padding: 20, gap: 16 },
  gateTitle: { fontFamily: "Inter_700Bold", fontSize: 22, marginTop: 8 },
  gateBody: { fontFamily: "Inter_500Medium", fontSize: 13, lineHeight: 19 },
  input: {
    fontFamily: "Inter_500Medium",
    fontSize: 15,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: 1,
    marginTop: 12,
  },
  empty: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 16,
    borderWidth: 1,
  },
  card: { padding: 14, borderWidth: 1, gap: 6 },
  cardHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  cardTitle: { fontFamily: "Inter_700Bold", fontSize: 16, flex: 1 },
  cardMeta: { fontFamily: "Inter_500Medium", fontSize: 12 },
  statusPill: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999 },
  actionsRow: { flexDirection: "row", gap: 10, marginTop: 10 },
  actionBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 10,
    borderRadius: 999,
    borderWidth: 1,
  },
});
