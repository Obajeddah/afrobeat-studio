import { Feather } from "@expo/vector-icons";
import { Stack, useRouter } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useColors } from "@/hooks/useColors";
import { ChatMessage, sendChat } from "@/lib/api";

export default function SupportScreen() {
  const colors = useColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const scrollRef = useRef<ScrollView>(null);

  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: "assistant",
      content:
        "Hey, I'm Sade — Afrobeat Studio's support concierge. Ask me anything about generating tracks, distribution, withdrawals, KYC or your subscription. I can also queue a human if you'd rather.",
    },
  ]);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [handoffQueued, setHandoffQueued] = useState(false);

  useEffect(() => {
    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 50);
  }, [messages]);

  const onSend = async () => {
    const text = draft.trim();
    if (!text || sending) return;
    const next: ChatMessage[] = [...messages, { role: "user", content: text }];
    setMessages(next);
    setDraft("");
    setSending(true);
    try {
      const r = await sendChat(next);
      setMessages([
        ...next,
        { role: "assistant", content: r.reply || "(no reply)" },
      ]);
      if (r.handoff) {
        setHandoffQueued(true);
      }
    } catch (err) {
      setMessages([
        ...next,
        {
          role: "assistant",
          content:
            "I had trouble reaching the support brain just now. You can also email support@afrobeatstudio.app or tap 'Talk to a human' below.",
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  const onAskForHuman = async () => {
    const next: ChatMessage[] = [
      ...messages,
      { role: "user", content: "I'd like to talk to a human, please." },
    ];
    setMessages(next);
    setSending(true);
    try {
      const r = await sendChat(next);
      setMessages([
        ...next,
        { role: "assistant", content: r.reply || "I've queued a teammate for you." },
      ]);
      setHandoffQueued(true);
    } catch {
      setMessages([
        ...next,
        {
          role: "assistant",
          content:
            "Couldn't reach our queue right now. Email support@afrobeatstudio.app and we'll respond within 4 hours.",
        },
      ]);
    } finally {
      setSending(false);
    }
  };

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
        <View style={{ alignItems: "center" }}>
          <Text style={[styles.title, { color: colors.foreground }]}>Support</Text>
          <View style={styles.titleRow}>
            <View style={[styles.dot, { backgroundColor: colors.success }]} />
            <Text style={[styles.subTitle, { color: colors.mutedForeground }]}>
              Sade · AI assistant
            </Text>
          </View>
        </View>
        <Pressable
          onPress={onAskForHuman}
          hitSlop={10}
          style={styles.iconBtn}
        >
          <Feather name="user" size={20} color={colors.primary} />
        </Pressable>
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{ flex: 1 }}
        keyboardVerticalOffset={insets.top + 60}
      >
        <ScrollView
          ref={scrollRef}
          contentContainerStyle={[styles.scroll, { paddingBottom: 16 }]}
          keyboardShouldPersistTaps="handled"
        >
          {messages.map((m, i) => (
            <View
              key={i}
              style={[
                styles.bubbleRow,
                m.role === "user" ? styles.bubbleRowUser : styles.bubbleRowAssistant,
              ]}
            >
              <View
                style={[
                  styles.bubble,
                  {
                    backgroundColor:
                      m.role === "user" ? colors.primary : colors.card,
                    borderColor: colors.border,
                    borderRadius: 16,
                    borderTopRightRadius: m.role === "user" ? 4 : 16,
                    borderTopLeftRadius: m.role === "user" ? 16 : 4,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.bubbleText,
                    { color: m.role === "user" ? "white" : colors.foreground },
                  ]}
                >
                  {m.content}
                </Text>
              </View>
            </View>
          ))}
          {sending ? (
            <View style={[styles.bubbleRow, styles.bubbleRowAssistant]}>
              <View
                style={[
                  styles.bubble,
                  {
                    backgroundColor: colors.card,
                    borderColor: colors.border,
                    borderRadius: 16,
                    borderTopLeftRadius: 4,
                  },
                ]}
              >
                <ActivityIndicator size="small" color={colors.mutedForeground} />
              </View>
            </View>
          ) : null}
          {handoffQueued ? (
            <View
              style={[
                styles.handoff,
                { backgroundColor: colors.success + "18", borderColor: colors.success, borderRadius: 12 },
              ]}
            >
              <Feather name="check-circle" size={16} color={colors.success} />
              <Text style={[styles.handoffText, { color: colors.foreground }]}>
                Human teammate queued. We'll reach out within 4 hours (Mon–Sat,
                Lagos time). Want to email instead?
              </Text>
              <Pressable
                onPress={() =>
                  void Linking.openURL("mailto:support@afrobeatstudio.app")
                }
              >
                <Text style={[styles.handoffLink, { color: colors.primary }]}>
                  Email support →
                </Text>
              </Pressable>
            </View>
          ) : null}
        </ScrollView>

        <View
          style={[
            styles.inputBar,
            { borderTopColor: colors.border, paddingBottom: 12 + insets.bottom },
          ]}
        >
          <View
            style={[
              styles.inputWrap,
              {
                backgroundColor: colors.card,
                borderColor: colors.border,
                borderRadius: 24,
              },
            ]}
          >
            <TextInput
              value={draft}
              onChangeText={setDraft}
              placeholder="Ask Sade anything…"
              placeholderTextColor={colors.mutedForeground}
              multiline
              style={[styles.input, { color: colors.foreground }]}
              onSubmitEditing={onSend}
              blurOnSubmit
            />
            <Pressable
              onPress={onSend}
              disabled={!draft.trim() || sending}
              style={[
                styles.sendBtn,
                {
                  backgroundColor: draft.trim() ? colors.primary : colors.input,
                  opacity: sending ? 0.6 : 1,
                },
              ]}
              hitSlop={6}
            >
              <Feather
                name="arrow-up"
                size={18}
                color={draft.trim() ? "white" : colors.mutedForeground}
              />
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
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
  iconBtn: { width: 36, height: 36, alignItems: "center", justifyContent: "center" },
  title: { fontFamily: "Inter_700Bold", fontSize: 16 },
  titleRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 2 },
  dot: { width: 6, height: 6, borderRadius: 3 },
  subTitle: { fontFamily: "Inter_500Medium", fontSize: 11 },
  scroll: { padding: 16, gap: 8 },
  bubbleRow: { flexDirection: "row", marginBottom: 4 },
  bubbleRowUser: { justifyContent: "flex-end" },
  bubbleRowAssistant: { justifyContent: "flex-start" },
  bubble: {
    maxWidth: "82%",
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 1,
  },
  bubbleText: { fontFamily: "Inter_500Medium", fontSize: 14, lineHeight: 20 },
  handoff: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    padding: 12,
    borderWidth: 1,
    marginTop: 10,
    flexWrap: "wrap",
  },
  handoffText: { flex: 1, fontFamily: "Inter_500Medium", fontSize: 12, lineHeight: 17 },
  handoffLink: { fontFamily: "Inter_700Bold", fontSize: 12 },
  inputBar: {
    paddingHorizontal: 12,
    paddingTop: 10,
    borderTopWidth: 1,
  },
  inputWrap: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderWidth: 1,
  },
  input: {
    flex: 1,
    fontFamily: "Inter_500Medium",
    fontSize: 15,
    maxHeight: 120,
    paddingVertical: 4,
  },
  sendBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
});
