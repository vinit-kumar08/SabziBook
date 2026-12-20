import { useRef, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { api } from "../../lib/api";
import { colors } from "../../lib/theme";

type Msg = {
  role: "user" | "bot";
  text: string;
  sql?: string;
  error?: boolean;
};

const samples = [
  "Aaj kitna kharcha hua?",
  "Which vegetable sold the most this week?",
  "Kis customer ka sabse zyada baki hai?",
  "How much profit did I make on tomato?",
];

function Bubble({ m }: { m: Msg }) {
  const [showSql, setShowSql] = useState(false);
  const isUser = m.role === "user";

  return (
    <View style={[styles.bubbleRow, { justifyContent: isUser ? "flex-end" : "flex-start" }]}>
      <View
        style={[
          styles.bubble,
          isUser ? styles.userBubble : m.error ? styles.errorBubble : styles.botBubble,
        ]}
      >
        <Text style={isUser ? styles.userText : m.error ? styles.errorText : styles.botText}>
          {m.text}
        </Text>

        {m.sql ? (
          <View style={{ marginTop: 8 }}>
            <Pressable onPress={() => setShowSql(!showSql)}>
              <Text style={styles.sqlToggle}>{showSql ? "Hide SQL" : "View SQL"}</Text>
            </Pressable>
            {showSql ? (
              <View style={styles.sqlBox}>
                <Text style={styles.sqlText}>{m.sql}</Text>
              </View>
            ) : null}
          </View>
        ) : null}
      </View>
    </View>
  );
}

export default function Chat() {
  const [messages, setMessages] = useState<Msg[]>([
    {
      role: "bot",
      text: "Namaste! Ask me anything about your shop: buying, sales, stock or udhaar. You can write in English, Hindi or Hinglish.",
    },
  ]);
  const [question, setQuestion] = useState("");
  const [loading, setLoading] = useState(false);
  const scrollRef = useRef<ScrollView>(null);

  async function ask(text: string) {
    const q = text.trim();
    if (!q || loading) return;

    setMessages((m) => [...m, { role: "user", text: q }]);
    setQuestion("");
    setLoading(true);

    try {
      const res = await api.post("/ai/chat", { question: q });
      setMessages((m) => [...m, { role: "bot", text: res.answer, sql: res.sql }]);
    } catch (e: any) {
      setMessages((m) => [
        ...m,
        { role: "bot", text: `Sorry, something went wrong: ${e.message}`, error: true },
      ]);
    }
    setLoading(false);
  }

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      keyboardVerticalOffset={90}
    >
      <ScrollView
        ref={scrollRef}
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: 16, gap: 10 }}
        keyboardShouldPersistTaps="handled"
        onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: true })}
      >
        {messages.map((m, i) => (
          <Bubble key={i} m={m} />
        ))}
        {loading ? <Text style={styles.muted}>Thinking...</Text> : null}
      </ScrollView>

      {/* Sample questions */}
      <View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 16, gap: 8, paddingVertical: 8 }}
          keyboardShouldPersistTaps="handled"
        >
          {samples.map((s) => (
            <Pressable key={s} onPress={() => ask(s)} style={styles.sampleChip}>
              <Text style={styles.sampleText}>{s}</Text>
            </Pressable>
          ))}
        </ScrollView>
      </View>

      {/* Input */}
      <View style={styles.inputRow}>
        <TextInput
          style={styles.input}
          placeholder="Ask something, e.g. Ramesh ka kitna baki hai?"
          value={question}
          onChangeText={setQuestion}
          onSubmitEditing={() => ask(question)}
          returnKeyType="send"
        />
        <Pressable
          style={[styles.sendBtn, loading && { opacity: 0.6 }]}
          onPress={() => ask(question)}
          disabled={loading}
        >
          <Text style={styles.sendText}>Ask</Text>
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  bubbleRow: { flexDirection: "row" },
  bubble: { maxWidth: "85%", borderRadius: 16, paddingHorizontal: 14, paddingVertical: 10 },
  userBubble: { backgroundColor: colors.green },
  botBubble: { backgroundColor: colors.card },
  errorBubble: { backgroundColor: "#fef2f2" },
  userText: { color: "#fff" },
  botText: { color: colors.text },
  errorText: { color: colors.red },
  sqlToggle: { fontSize: 12, color: colors.muted, textDecorationLine: "underline" },
  sqlBox: { marginTop: 6, backgroundColor: colors.bg, borderRadius: 8, padding: 8 },
  sqlText: { fontSize: 12, color: colors.text },
  muted: { color: colors.muted },
  sampleChip: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: "#d1d5db",
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  sampleText: { fontSize: 12, color: colors.text },
  inputRow: {
    flexDirection: "row",
    gap: 8,
    padding: 12,
    backgroundColor: colors.card,
    borderTopWidth: 1,
    borderTopColor: "#e5e7eb",
  },
  input: {
    flex: 1,
    borderWidth: 1,
    borderColor: "#d1d5db",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 14,
    color: colors.text,
  },
  sendBtn: {
    backgroundColor: colors.green,
    borderRadius: 8,
    paddingHorizontal: 16,
    justifyContent: "center",
  },
  sendText: { color: "#fff", fontWeight: "600" },
});