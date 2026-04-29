import { Feather } from "@expo/vector-icons";
import * as Localization from "expo-localization";
import { Stack, useRouter } from "expo-router";
import React, { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useColors } from "@/hooks/useColors";
import { CountryPolicy, getTerms, PolicyResponse } from "@/lib/api";

const COUNTRY_LABELS: Record<string, string> = {
  NG: "Nigeria",
  GH: "Ghana",
  KE: "Kenya",
  ZA: "South Africa",
  GB: "United Kingdom",
  US: "United States",
  EU: "European Union",
};

export default function TermsScreen() {
  const colors = useColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [data, setData] = useState<PolicyResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [override, setOverride] = useState<string | null>(null);

  // Best-effort country detection from device locale, used only as a hint to
  // the server (server still does its own detection from request headers).
  const deviceCountry = useMemo<string | undefined>(() => {
    try {
      const locales = Localization.getLocales?.() ?? [];
      const code = locales[0]?.regionCode;
      return code ?? undefined;
    } catch {
      return undefined;
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const r = await getTerms(override ?? deviceCountry);
        if (!cancelled) setData(r);
      } catch {
        /* ignore */
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [override, deviceCountry]);

  const policy = data?.policy;

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <Stack.Screen options={{ headerShown: false }} />
      <View
        style={[
          styles.header,
          { paddingTop: insets.top + 8, borderBottomColor: colors.border },
        ]}
      >
        <Pressable onPress={() => router.back()} hitSlop={10} style={styles.iconBtn}>
          <Feather name="x" size={22} color={colors.foreground} />
        </Pressable>
        <Text style={[styles.title, { color: colors.foreground }]}>
          Terms & royalty policy
        </Text>
        <View style={styles.iconBtn} />
      </View>

      {loading || !policy ? (
        <ActivityIndicator color={colors.primary} style={{ marginTop: 60 }} />
      ) : (
        <ScrollView
          contentContainerStyle={[
            styles.scroll,
            { paddingBottom: 60 + insets.bottom },
          ]}
        >
          <Pressable
            onPress={() => setPickerOpen(true)}
            style={[
              styles.countryBar,
              { backgroundColor: colors.card, borderColor: colors.border, borderRadius: colors.radius },
            ]}
          >
            <Text style={styles.flag}>{policy.flag}</Text>
            <View style={{ flex: 1 }}>
              <Text style={[styles.countryName, { color: colors.foreground }]}>
                {policy.country}
              </Text>
              <Text style={[styles.countrySub, { color: colors.mutedForeground }]}>
                Showing the policy for your location · tap to change
              </Text>
            </View>
            <Feather name="chevron-down" size={18} color={colors.mutedForeground} />
          </Pressable>

          <Section title="Governing law" body={policy.governingLaw} colors={colors} />
          <Section title="Your consumer rights" body={policy.consumerRights} colors={colors} />
          <Section title="Refund window" body={policy.refundWindow} colors={colors} />
          <Section title="Data protection" body={policy.dataProtection} colors={colors} />
          <Section title="Royalty & tax" body={policy.royaltyTaxNote} colors={colors} />
          <Section title="Dispute resolution" body={policy.disputeForum} colors={colors} />

          <View
            style={[
              styles.bodyCard,
              { backgroundColor: colors.card, borderColor: colors.border, borderRadius: colors.radius },
            ]}
          >
            <Text style={[styles.bodyTitle, { color: colors.foreground }]}>
              Full terms — {policy.country}
            </Text>
            <Text style={[styles.bodyText, { color: colors.foreground }]}>
              {policy.body}
            </Text>
          </View>

          <Text style={[styles.footer, { color: colors.mutedForeground }]}>
            Detected country: {data?.detectedCountryCode ?? "??"} · last updated April 2026
          </Text>
        </ScrollView>
      )}

      <Modal
        visible={pickerOpen}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setPickerOpen(false)}
      >
        <View style={[styles.container, { backgroundColor: colors.background }]}>
          <View
            style={[
              styles.header,
              { paddingTop: 16, borderBottomColor: colors.border },
            ]}
          >
            <Pressable onPress={() => setPickerOpen(false)} hitSlop={10} style={styles.iconBtn}>
              <Feather name="x" size={22} color={colors.foreground} />
            </Pressable>
            <Text style={[styles.title, { color: colors.foreground }]}>
              Choose country
            </Text>
            <View style={styles.iconBtn} />
          </View>
          <ScrollView contentContainerStyle={{ padding: 16 }}>
            {(data?.availableCountries ?? Object.keys(COUNTRY_LABELS)).map((code) => (
              <Pressable
                key={code}
                onPress={() => {
                  setOverride(code);
                  setPickerOpen(false);
                }}
                style={[
                  styles.countryRow,
                  { borderBottomColor: colors.border },
                ]}
              >
                <Text style={[styles.countryRowName, { color: colors.foreground }]}>
                  {COUNTRY_LABELS[code] ?? code}
                </Text>
                {policy?.countryCode === code ? (
                  <Feather name="check" size={18} color={colors.primary} />
                ) : null}
              </Pressable>
            ))}
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
}

function Section({
  title,
  body,
  colors,
}: {
  title: string;
  body: string;
  colors: ReturnType<typeof useColors>;
}) {
  return (
    <View
      style={[
        styles.section,
        { backgroundColor: colors.card, borderColor: colors.border, borderRadius: colors.radius },
      ]}
    >
      <Text style={[styles.sectionTitle, { color: colors.primary }]}>{title}</Text>
      <Text style={[styles.sectionBody, { color: colors.foreground }]}>{body}</Text>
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
  scroll: { padding: 16, gap: 12 },
  countryBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    borderWidth: 1,
  },
  flag: { fontSize: 30 },
  countryName: { fontFamily: "Inter_700Bold", fontSize: 16 },
  countrySub: { fontFamily: "Inter_500Medium", fontSize: 11, marginTop: 2 },
  section: {
    padding: 14,
    borderWidth: 1,
  },
  sectionTitle: {
    fontFamily: "Inter_700Bold",
    fontSize: 11,
    letterSpacing: 0.6,
    textTransform: "uppercase",
    marginBottom: 6,
  },
  sectionBody: { fontFamily: "Inter_500Medium", fontSize: 13, lineHeight: 19 },
  bodyCard: {
    padding: 16,
    borderWidth: 1,
  },
  bodyTitle: { fontFamily: "Inter_700Bold", fontSize: 14, marginBottom: 8 },
  bodyText: { fontFamily: "Inter_500Medium", fontSize: 13, lineHeight: 20 },
  footer: {
    fontFamily: "Inter_500Medium",
    fontSize: 11,
    textAlign: "center",
    marginTop: 8,
  },
  countryRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  countryRowName: { fontFamily: "Inter_600SemiBold", fontSize: 15 },
});
