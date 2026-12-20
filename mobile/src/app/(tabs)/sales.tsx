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

// Local date as YYYY-MM-DD (works on every phone, no locale needed)
function todayStr() {
  const d = new Date();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${mm}-${dd}`;
}

type Payment = "cash" | "upi" | "udhaar";

const paymentButtons: { id: Payment; label: string; color: string }[] = [
  { id: "cash", label: "Cash", color: colors.green },
  { id: "upi", label: "UPI", color: colors.blue },
  { id: "udhaar", label: "Udhaar", color: colors.orange },
];

export default function Sales() {
  const [stock, setStock] = useState<any[]>([]);
  const [prices, setPrices] = useState<Record<string, number>>({});
  const [customers, setCustomers] = useState<any[]>([]);
  const [sales, setSales] = useState<any[]>([]);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);

  // Sale form
  const [vegId, setVegId] = useState<number | null>(null);
  const [quantity, setQuantity] = useState("");
  const [price, setPrice] = useState("");
  const [payment, setPayment] = useState<Payment>("cash");
  const [customerId, setCustomerId] = useState<number | null>(null);

  // New customer form
  const [showNew, setShowNew] = useState(false);
  const [newName, setNewName] = useState("");
  const [newPhone, setNewPhone] = useState("");

  async function load() {
    try {
      setError("");
      const [st, pr, cu, sa] = await Promise.all([
        api.get("/stock/"),
        api.get("/pricing/suggest-today"),
        api.get("/customers/"),
        api.get(`/sales/?date=${todayStr()}`),
      ]);
      setStock(st.stock);
      setPrices(Object.fromEntries(pr.map((p: any) => [p.vegetable, Math.round(p.selling_price)])));
      setCustomers(cu);
      setSales(sa);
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

  const sellable = stock.filter((s) => s.remaining > 0);
  const selected = stock.find((s) => s.vegetable_id === vegId);
  const total = Number(quantity) * Number(price);
  const customerName: Record<number, string> = Object.fromEntries(
    customers.map((c) => [c.id, c.name])
  );

  function pickVegetable(id: number) {
    setVegId(id);
    const item = stock.find((s) => s.vegetable_id === id);
    setPrice(item && prices[item.name] ? String(prices[item.name]) : "");
  }

  async function addCustomer() {
    setError("");
    if (!newName.trim()) {
      setError("Enter the customer name.");
      return;
    }
    setSaving(true);
    try {
      const created = await api.post("/customers/", {
        name: newName.trim(),
        phone: newPhone.trim() || null,
      });
      setNewName("");
      setNewPhone("");
      setShowNew(false);
      await load();
      setCustomerId(created.id);
    } catch (e: any) {
      setError(e.message);
    }
    setSaving(false);
  }

  async function addSale() {
    setError("");
    setMessage("");

    if (vegId === null) {
      setError("Please select a vegetable.");
      return;
    }
    if (!(Number(quantity) > 0) || !(Number(price) > 0)) {
      setError("Enter quantity and price (more than 0).");
      return;
    }
    if (selected && Number(quantity) > selected.remaining) {
      setError(`Only ${selected.remaining} kg left in stock.`);
      return;
    }
    if (payment === "udhaar" && customerId === null) {
      setError("Choose a customer for udhaar sale.");
      return;
    }

    const body: any = {
      vegetable_id: vegId,
      quantity: Number(quantity),
      price: Number(price),
      payment_method: payment,
    };
    if (payment === "udhaar") {
      body.customer_id = customerId;
    }

    setSaving(true);
    try {
      await api.post("/sales/", body);
      const label = { cash: "(cash)", upi: "(UPI)", udhaar: "(on udhaar)" }[payment];
      setMessage(`Sale added: ${inr(total)} ${label}`);
      setQuantity("");
      setPrice("");
      setVegId(null);
      await load();
    } catch (e: any) {
      setError(e.message);
    }
    setSaving(false);
  }

  function confirmDelete(s: any) {
    Alert.alert("Delete sale", `Delete ${s.vegetable.name} (${s.quantity} kg)?`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          try {
            await api.del(`/sales/${s.id}`);
            await load();
          } catch (e: any) {
            setError(e.message);
          }
        },
      },
    ]);
  }

  const salesTotal = sales.reduce((sum, s) => sum + s.quantity * s.price, 0);

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={{ padding: 16, gap: 12 }}
      keyboardShouldPersistTaps="handled"
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
    >
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {message ? <Text style={styles.success}>{message}</Text> : null}

      {/* Stock + suggested price */}
      <View style={styles.panel}>
        <Text style={styles.panelTitle}>Today's stock</Text>
        {stock.length === 0 ? (
          <Text style={styles.muted}>
            No stock yet. Add today's purchases on the Buying tab first.
          </Text>
        ) : (
          stock.map((s) => {
            const low = s.remaining > 0 && s.remaining <= s.bought * 0.2;
            const soldOut = s.remaining <= 0;
            return (
              <View key={s.vegetable_id} style={styles.stockRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.itemName}>{s.name}</Text>
                  <Text style={styles.small}>
                    Bought {s.bought} kg · Sold {s.sold} kg
                  </Text>
                  <Text style={styles.small}>
                    Suggested price: {prices[s.name] ? `${inr(prices[s.name])}/kg` : "-"}
                  </Text>
                </View>
                <View style={{ alignItems: "flex-end" }}>
                  <Text
                    style={[
                      styles.bold,
                      soldOut ? { color: colors.red } : low ? { color: colors.orange } : null,
                    ]}
                  >
                    {soldOut ? "Sold out" : `${s.remaining} kg`}
                  </Text>
                  {!soldOut && (
                    <Pressable onPress={() => pickVegetable(s.vegetable_id)}>
                      <Text style={styles.sellLink}>Sell</Text>
                    </Pressable>
                  )}
                </View>
              </View>
            );
          })
        )}
      </View>

      {/* New sale */}
      <View style={styles.panel}>
        <Text style={styles.panelTitle}>New sale</Text>

        {sellable.length === 0 ? (
          <Text style={styles.muted}>Nothing to sell right now.</Text>
        ) : (
          <View style={styles.chips}>
            {sellable.map((s) => (
              <Pressable
                key={s.vegetable_id}
                onPress={() => pickVegetable(s.vegetable_id)}
                style={[styles.chip, vegId === s.vegetable_id && styles.chipActive]}
              >
                <Text style={[styles.chipText, vegId === s.vegetable_id && styles.chipTextActive]}>
                  {s.name} ({s.remaining} kg)
                </Text>
              </Pressable>
            ))}
          </View>
        )}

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
            placeholder="Price per kg (₹)"
            keyboardType="decimal-pad"
            value={price}
            onChangeText={setPrice}
          />
        </View>

        {total > 0 ? <Text style={styles.muted}>Total: {inr(total)}</Text> : null}

        {/* Cash / UPI / Udhaar */}
        <View style={styles.row2}>
          {paymentButtons.map((p) => (
            <Pressable
              key={p.id}
              onPress={() => setPayment(p.id)}
              style={[
                styles.payBtn,
                payment === p.id && { backgroundColor: p.color, borderColor: p.color },
              ]}
            >
              <Text style={[styles.payText, payment === p.id && { color: "#fff" }]}>
                {p.label}
              </Text>
            </Pressable>
          ))}
        </View>

        {payment === "udhaar" && (
          <View style={{ gap: 8 }}>
            <Text style={styles.small}>Select customer</Text>
            <View style={styles.chips}>
              {customers.map((c) => (
                <Pressable
                  key={c.id}
                  onPress={() => setCustomerId(c.id)}
                  style={[styles.chip, customerId === c.id && styles.chipOrange]}
                >
                  <Text style={[styles.chipText, customerId === c.id && styles.chipTextActive]}>
                    {c.name}
                    {c.balance > 0 ? ` (owes ${inr(c.balance)})` : ""}
                  </Text>
                </Pressable>
              ))}
            </View>

            {!showNew ? (
              <Pressable onPress={() => setShowNew(true)}>
                <Text style={styles.sellLink}>+ Add new customer</Text>
              </Pressable>
            ) : (
              <View style={{ gap: 8 }}>
                <TextInput
                  style={styles.input}
                  placeholder="Name"
                  value={newName}
                  onChangeText={setNewName}
                />
                <TextInput
                  style={styles.input}
                  placeholder="Phone (optional)"
                  keyboardType="phone-pad"
                  value={newPhone}
                  onChangeText={setNewPhone}
                />
                <Pressable
                  style={[styles.button, saving && { opacity: 0.6 }]}
                  onPress={addCustomer}
                  disabled={saving}
                >
                  <Text style={styles.buttonText}>Save customer</Text>
                </Pressable>
              </View>
            )}
          </View>
        )}

        <Pressable
          style={[styles.button, saving && { opacity: 0.6 }]}
          onPress={addSale}
          disabled={saving}
        >
          <Text style={styles.buttonText}>Add sale</Text>
        </Pressable>
      </View>

      {/* Today's sales */}
      <View style={styles.panel}>
        <View style={styles.listRow}>
          <Text style={styles.panelTitle}>Today's sales</Text>
          <Text style={styles.bold}>{inr(salesTotal)}</Text>
        </View>
        {sales.length === 0 ? (
          <Text style={styles.muted}>No sales yet today.</Text>
        ) : (
          sales.map((s) => (
            <View key={s.id} style={styles.saleRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.itemName}>{s.vegetable.name}</Text>
                <Text style={styles.small}>
                  {s.quantity} kg × {inr(s.price)} = {inr(s.quantity * s.price)}
                </Text>
                {s.payment_method === "udhaar" ? (
                  <Text style={[styles.small, { color: colors.orange }]}>
                    Udhaar · {customerName[s.customer_id] || "customer"}
                  </Text>
                ) : s.payment_method === "upi" ? (
                  <Text style={[styles.small, { color: colors.blue }]}>UPI</Text>
                ) : (
                  <Text style={styles.small}>Cash</Text>
                )}
              </View>
              {s.payment_method !== "udhaar" && (
                <Pressable onPress={() => confirmDelete(s)}>
                  <Text style={styles.delete}>Delete</Text>
                </Pressable>
              )}
            </View>
          ))
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  panel: { backgroundColor: colors.card, borderRadius: 12, padding: 14, gap: 10 },
  panelTitle: { fontSize: 16, fontWeight: "600", color: colors.text },
  listRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  stockRow: {
    flexDirection: "row",
    alignItems: "center",
    borderTopWidth: 1,
    borderTopColor: "#f3f4f6",
    paddingTop: 8,
  },
  saleRow: {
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
  sellLink: { color: colors.green, fontSize: 13, fontWeight: "600", marginTop: 2 },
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
  chipOrange: { backgroundColor: colors.orange, borderColor: colors.orange },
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
  payBtn: {
    flex: 1,
    borderWidth: 1,
    borderColor: "#d1d5db",
    borderRadius: 8,
    paddingVertical: 10,
    alignItems: "center",
  },
  payText: { fontWeight: "600", color: colors.text },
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
  success: {
    backgroundColor: "#f0fdf4",
    color: colors.green,
    padding: 10,
    borderRadius: 8,
    overflow: "hidden",
  },
});