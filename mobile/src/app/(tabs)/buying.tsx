import { useCallback, useState } from "react";
import {
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useFocusEffect } from "expo-router";
import { api } from "../../lib/api";
import { colors, inr } from "../../lib/theme";

export default function Buying() {
  const [vegetables, setVegetables] = useState<any[]>([]);
  const [today, setToday] = useState<any>({ items: [], total_spent: 0 });
  const [suggestions, setSuggestions] = useState<any>(null);
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);

  // Add purchase form
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [quantity, setQuantity] = useState("");
  const [rate, setRate] = useState("");

  // Add vegetable form
  const [vegName, setVegName] = useState("");
  const [profit, setProfit] = useState("20");
  const [wastage, setWastage] = useState("5");

  async function load() {
    try {
      setError("");
      const [v, t, s] = await Promise.all([
        api.get("/vegetables/"),
        api.get("/purchases/today"),
        api.get("/suggestions/buying"),
      ]);
      setVegetables(v);
      setToday(t);
      setSuggestions(s);
    } catch (e: any) {
      setError(e.message);
    }
  }

  // Reload every time this tab comes into view
  useFocusEffect(
    useCallback(() => {
      load();
    }, [])
  );

  async function onRefresh() {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }

  async function addPurchase() {
    setError("");
    if (selectedId === null) {
      setError("Please select a vegetable.");
      return;
    }
    if (!(Number(quantity) > 0) || !(Number(rate) > 0)) {
      setError("Enter quantity and rate (more than 0).");
      return;
    }
    setSaving(true);
    try {
      await api.post("/purchases/", {
        vegetable_id: selectedId,
        quantity: Number(quantity),
        rate: Number(rate),
      });
      setQuantity("");
      setRate("");
      await load();
    } catch (e: any) {
      setError(e.message);
    }
    setSaving(false);
  }

  async function addVegetable() {
    setError("");
    if (!vegName.trim()) {
      setError("Enter the vegetable name.");
      return;
    }
    setSaving(true);
    try {
      await api.post("/vegetables/", {
        name: vegName.trim(),
        profit_percent: Number(profit),
        wastage_percent: Number(wastage),
      });
      setVegName("");
      await load();
    } catch (e: any) {
      setError(e.message);
    }
    setSaving(false);
  }

  function confirmDelete(p: any) {
    Alert.alert("Delete purchase", `Delete ${p.vegetable.name} (${p.quantity} kg)?`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          try {
            await api.del(`/purchases/${p.id}`);
            await load();
          } catch (e: any) {
            setError(e.message);
          }
        },
      },
    ]);
  }

  const liveTotal = Number(quantity) * Number(rate);

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={{ padding: 16, gap: 12 }}
      keyboardShouldPersistTaps="handled"
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
    >
      {error ? <Text style={styles.error}>{error}</Text> : null}

      {/* AI suggestion */}
      {suggestions && (
        <View style={styles.aiBox}>
          <Text style={styles.panelTitle}>🤖 AI suggestion for tomorrow</Text>
          {suggestions.message ? <Text style={styles.muted}>{suggestions.message}</Text> : null}
          {suggestions.suggestions.length === 0 ? (
            <Text style={styles.muted}>
              No suggestions yet. Add a few days of buying and sales first.
            </Text>
          ) : (
            suggestions.suggestions.map((s: any) => (
              <View key={s.vegetable_id} style={styles.suggestItem}>
                <View style={styles.listRow}>
                  <Text style={styles.itemName}>{s.vegetable}</Text>
                  <Text style={styles.bold}>{s.suggested_quantity} kg</Text>
                </View>
                <Text style={styles.small}>
                  {s.reason} · confidence: {s.confidence}
                </Text>
                {s.rate_note ? <Text style={styles.rateNote}>{s.rate_note}</Text> : null}
              </View>
            ))
          )}
        </View>
      )}

      {/* Add purchase */}
      <View style={styles.panel}>
        <Text style={styles.panelTitle}>Add purchase</Text>

        <View style={styles.chips}>
          {vegetables.map((v) => (
            <Pressable
              key={v.id}
              onPress={() => setSelectedId(v.id)}
              style={[styles.chip, selectedId === v.id && styles.chipActive]}
            >
              <Text style={[styles.chipText, selectedId === v.id && styles.chipTextActive]}>
                {v.name}
              </Text>
            </Pressable>
          ))}
        </View>

        <View style={styles.row2}>
          <TextInput
            style={[styles.input, { flex: 1 }]}
            placeholder="Quantity (kg)"
            keyboardType="decimal-pad"
            value={quantity}
            onChangeText={setQuantity}
          />
          <TextInput
            style={[styles.input, { flex: 1 }]}
            placeholder="Rate per kg (₹)"
            keyboardType="decimal-pad"
            value={rate}
            onChangeText={setRate}
          />
        </View>

        {liveTotal > 0 ? <Text style={styles.muted}>Total: {inr(liveTotal)}</Text> : null}

        <Pressable style={[styles.button, saving && { opacity: 0.6 }]} onPress={addPurchase} disabled={saving}>
          <Text style={styles.buttonText}>Add to list</Text>
        </Pressable>
      </View>

      {/* Today's purchases */}
      <View style={styles.panel}>
        <View style={styles.listRow}>
          <Text style={styles.panelTitle}>Today's purchases</Text>
          <Text style={styles.bold}>{inr(today.total_spent)}</Text>
        </View>
        {today.items.length === 0 ? (
          <Text style={styles.muted}>Nothing bought today yet.</Text>
        ) : (
          today.items.map((p: any) => (
            <View key={p.id} style={styles.purchaseRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.itemName}>{p.vegetable.name}</Text>
                <Text style={styles.small}>
                  {p.quantity} kg × {inr(p.rate)} = {inr(p.total)}
                </Text>
              </View>
              <Pressable onPress={() => confirmDelete(p)}>
                <Text style={styles.delete}>Delete</Text>
              </Pressable>
            </View>
          ))
        )}
      </View>

      {/* Add vegetable */}
      <View style={styles.panel}>
        <Text style={styles.panelTitle}>Add new vegetable</Text>
        <TextInput
          style={styles.input}
          placeholder="Name (e.g. tomato)"
          value={vegName}
          onChangeText={setVegName}
        />
        <View style={styles.row2}>
          <View style={{ flex: 1 }}>
            <Text style={styles.small}>Profit %</Text>
            <TextInput
              style={styles.input}
              keyboardType="decimal-pad"
              value={profit}
              onChangeText={setProfit}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.small}>Wastage %</Text>
            <TextInput
              style={styles.input}
              keyboardType="decimal-pad"
              value={wastage}
              onChangeText={setWastage}
            />
          </View>
        </View>
        <Pressable style={[styles.button, saving && { opacity: 0.6 }]} onPress={addVegetable} disabled={saving}>
          <Text style={styles.buttonText}>Add vegetable</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  panel: { backgroundColor: colors.card, borderRadius: 12, padding: 14, gap: 10 },
  panelTitle: { fontSize: 16, fontWeight: "600", color: colors.text },
  aiBox: {
    backgroundColor: "#f0fdf4",
    borderColor: "#bbf7d0",
    borderWidth: 1,
    borderRadius: 12,
    padding: 14,
    gap: 8,
  },
  suggestItem: { backgroundColor: colors.card, borderRadius: 8, padding: 10, gap: 2 },
  listRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  purchaseRow: {
    flexDirection: "row",
    alignItems: "center",
    borderTopWidth: 1,
    borderTopColor: "#f3f4f6",
    paddingTop: 8,
  },
  itemName: { textTransform: "capitalize", fontWeight: "600", color: colors.text },
  bold: { fontWeight: "700", color: colors.text },
  small: { fontSize: 12, color: colors.muted },
  muted: { color: colors.muted },
  rateNote: { fontSize: 12, color: colors.orange, marginTop: 2 },
  delete: { color: colors.red, fontSize: 13, fontWeight: "600" },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    borderWidth: 1,
    borderColor: "#d1d5db",
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  chipActive: { backgroundColor: colors.green, borderColor: colors.green },
  chipText: { color: colors.text, textTransform: "capitalize" },
  chipTextActive: { color: "#fff", fontWeight: "600" },
  row2: { flexDirection: "row", gap: 10 },
  input: {
    borderWidth: 1,
    borderColor: "#d1d5db",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 14,
    color: colors.text,
  },
  button: {
    backgroundColor: colors.green,
    borderRadius: 8,
    paddingVertical: 10,
    alignItems: "center",
  },
  buttonText: { color: "#fff", fontWeight: "600" },
  error: {
    backgroundColor: "#fef2f2",
    color: colors.red,
    padding: 10,
    borderRadius: 8,
    overflow: "hidden",
  },
});