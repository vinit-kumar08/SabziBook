import { useCallback, useState } from "react";
import {
  Linking,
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

function whatsappLink(phone: string | null, name: string, amount: number) {
  if (!phone) return null;
  let digits = phone.replace(/\D/g, "");
  if (digits.length === 10) digits = "91" + digits;
  const text = `Namaste ${name} ji, sabzi ki dukaan ka ${inr(amount)} baki hai. Jab suvidha ho tab de dijiye. Dhanyavaad 🙏`;
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}

type EntryType = "paid" | "given";
type Method = "cash" | "upi";

export default function Udhaar() {
  const [customers, setCustomers] = useState<any[]>([]);
  const [openId, setOpenId] = useState<number | null>(null);
  const [detail, setDetail] = useState<any>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);

  // Entry form (for the open customer)
  const [entryType, setEntryType] = useState<EntryType>("paid");
  const [method, setMethod] = useState<Method>("cash");
  const [amount, setAmount] = useState("");

  // Add customer form
  const [newName, setNewName] = useState("");
  const [newPhone, setNewPhone] = useState("");

  async function load() {
    try {
      setError("");
      const list: any[] = await api.get("/customers/");
      list.sort((a, b) => b.balance - a.balance);
      setCustomers(list);
    } catch (e: any) {
      setError(e.message);
    }
  }

  async function loadDetail(id: number) {
    try {
      setDetail(await api.get(`/customers/${id}`));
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
    if (openId !== null) await loadDetail(openId);
    setRefreshing(false);
  }

  const totalPending = customers.reduce((sum, c) => sum + Math.max(0, c.balance), 0);
  const owing = customers.filter((c) => c.balance > 0).length;

  function toggle(id: number) {
    setError("");
    setMessage("");
    if (openId === id) {
      setOpenId(null);
      setDetail(null);
      return;
    }
    setOpenId(id);
    setDetail(null);
    setEntryType("paid");
    setMethod("cash");
    setAmount("");
    loadDetail(id);
  }

  async function submitEntry(customer: any) {
    setError("");
    setMessage("");
    const value = Number(amount);
    if (!(value > 0)) {
      setError("Enter an amount more than 0.");
      return;
    }
    if (entryType === "paid" && value > customer.balance) {
      setError(`${customer.name} owes only ${inr(customer.balance)}.`);
      return;
    }
    setSaving(true);
    try {
      await api.post("/udhaar/", {
        customer_id: customer.id,
        amount: value,
        type: entryType,
        method: entryType === "paid" ? method : "cash",
      });
      setMessage(
        entryType === "paid"
          ? `Received ${inr(value)} (${method.toUpperCase()}) from ${customer.name}`
          : `Added ${inr(value)} old udhaar for ${customer.name}`
      );
      setAmount("");
      await load();
      await loadDetail(customer.id);
    } catch (e: any) {
      setError(e.message);
    }
    setSaving(false);
  }

  async function addCustomer() {
    setError("");
    setMessage("");
    if (!newName.trim()) {
      setError("Enter the customer name.");
      return;
    }
    setSaving(true);
    try {
      await api.post("/customers/", {
        name: newName.trim(),
        phone: newPhone.trim() || null,
      });
      setNewName("");
      setNewPhone("");
      await load();
    } catch (e: any) {
      setError(e.message);
    }
    setSaving(false);
  }

  function sendWhatsApp(url: string) {
    Linking.openURL(url).catch(() => setError("Could not open WhatsApp."));
  }

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={{ padding: 16, gap: 12 }}
      keyboardShouldPersistTaps="handled"
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
    >
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {message ? <Text style={styles.success}>{message}</Text> : null}

      {/* Totals */}
      <View style={styles.row2}>
        <View style={[styles.card, { flex: 1 }]}>
          <Text style={styles.small}>Total pending</Text>
          <Text style={[styles.bigValue, { color: colors.orange }]}>{inr(totalPending)}</Text>
        </View>
        <View style={[styles.card, { flex: 1 }]}>
          <Text style={styles.small}>Customers who owe</Text>
          <Text style={styles.bigValue}>{owing}</Text>
        </View>
      </View>

      {/* Add customer */}
      <View style={styles.panel}>
        <Text style={styles.panelTitle}>Add customer</Text>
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

      {/* Customer list */}
      <View style={styles.panel}>
        <Text style={styles.panelTitle}>Customers</Text>
        {customers.length === 0 ? <Text style={styles.muted}>No customers yet.</Text> : null}

        {customers.map((c) => {
          const wa = c.balance > 0 ? whatsappLink(c.phone, c.name, c.balance) : null;
          const isOpen = openId === c.id;

          return (
            <View key={c.id} style={styles.customerBox}>
              <Pressable onPress={() => toggle(c.id)} style={styles.customerHead}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.itemName}>{c.name}</Text>
                  <Text style={styles.small}>{c.phone || "No phone"}</Text>
                </View>
                <Text
                  style={
                    c.balance > 0
                      ? { fontWeight: "700", color: colors.orange }
                      : { color: colors.muted }
                  }
                >
                  {c.balance > 0 ? inr(c.balance) : "Clear"}
                </Text>
              </Pressable>

              {isOpen && (
                <View style={styles.openBox}>
                  {/* Type buttons */}
                  <View style={styles.row2}>
                    <Pressable
                      onPress={() => setEntryType("paid")}
                      style={[styles.optBtn, entryType === "paid" && styles.optActive]}
                    >
                      <Text style={[styles.optText, entryType === "paid" && styles.optTextActive]}>
                        Received payment
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={() => setEntryType("given")}
                      style={[styles.optBtn, entryType === "given" && styles.optActive]}
                    >
                      <Text style={[styles.optText, entryType === "given" && styles.optTextActive]}>
                        Add old udhaar
                      </Text>
                    </Pressable>
                  </View>

                  {/* Cash / UPI (only for received payment) */}
                  {entryType === "paid" && (
                    <View style={styles.row2}>
                      <Pressable
                        onPress={() => setMethod("cash")}
                        style={[
                          styles.optBtn,
                          method === "cash" && { backgroundColor: colors.green, borderColor: colors.green },
                        ]}
                      >
                        <Text style={[styles.optText, method === "cash" && styles.optTextActive]}>
                          Cash
                        </Text>
                      </Pressable>
                      <Pressable
                        onPress={() => setMethod("upi")}
                        style={[
                          styles.optBtn,
                          method === "upi" && { backgroundColor: colors.blue, borderColor: colors.blue },
                        ]}
                      >
                        <Text style={[styles.optText, method === "upi" && styles.optTextActive]}>
                          UPI
                        </Text>
                      </Pressable>
                    </View>
                  )}

                  <TextInput
                    style={styles.input}
                    placeholder="Amount (₹)"
                    keyboardType="decimal-pad"
                    value={amount}
                    onChangeText={setAmount}
                  />
                  <Pressable
                    style={[styles.button, saving && { opacity: 0.6 }]}
                    onPress={() => submitEntry(c)}
                    disabled={saving}
                  >
                    <Text style={styles.buttonText}>Save</Text>
                  </Pressable>

                  {wa ? (
                    <Pressable onPress={() => sendWhatsApp(wa)}>
                      <Text style={styles.link}>📱 Send WhatsApp reminder</Text>
                    </Pressable>
                  ) : null}
                  {c.balance > 0 && !c.phone ? (
                    <Text style={styles.small}>Add a phone number to send reminders.</Text>
                  ) : null}

                  {/* Passbook */}
                  <Text style={styles.sectionTitle}>Passbook</Text>
                  {!detail ? (
                    <Text style={styles.muted}>Loading...</Text>
                  ) : detail.ledger.length === 0 ? (
                    <Text style={styles.muted}>No entries yet.</Text>
                  ) : (
                    [...detail.ledger].reverse().map((l: any) => (
                      <View key={l.id} style={styles.ledgerRow}>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.small}>{l.date}</Text>
                          <Text
                            style={{
                              color: l.type === "given" ? colors.orange : colors.green,
                              fontWeight: "600",
                            }}
                          >
                            {l.type === "given"
                              ? "Udhaar"
                              : `Paid (${(l.method || "cash").toUpperCase()})`}
                          </Text>
                        </View>
                        <View style={{ alignItems: "flex-end" }}>
                          <Text style={styles.bold}>{inr(l.amount)}</Text>
                          <Text style={styles.small}>Balance {inr(l.balance_after)}</Text>
                        </View>
                      </View>
                    ))
                  )}
                </View>
              )}
            </View>
          );
        })}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  card: { backgroundColor: colors.card, borderRadius: 12, padding: 14 },
  bigValue: { fontSize: 22, fontWeight: "700", marginTop: 4, color: colors.text },
  panel: { backgroundColor: colors.card, borderRadius: 12, padding: 14, gap: 10 },
  panelTitle: { fontSize: 16, fontWeight: "600", color: colors.text },
  sectionTitle: { fontSize: 14, fontWeight: "600", color: colors.text, marginTop: 6 },
  customerBox: { borderTopWidth: 1, borderTopColor: "#f3f4f6" },
  customerHead: { flexDirection: "row", alignItems: "center", paddingVertical: 10 },
  openBox: { backgroundColor: colors.bg, borderRadius: 8, padding: 10, gap: 10, marginBottom: 8 },
  ledgerRow: {
    flexDirection: "row",
    alignItems: "center",
    borderTopWidth: 1,
    borderTopColor: "#e5e7eb",
    paddingTop: 6,
  },
  itemName: { textTransform: "capitalize", fontWeight: "600", color: colors.text },
  bold: { fontWeight: "700", color: colors.text },
  small: { fontSize: 12, color: colors.muted },
  muted: { color: colors.muted },
  link: { color: colors.green, fontWeight: "600" },
  row2: { flexDirection: "row", gap: 10 },
  optBtn: {
    flex: 1,
    borderWidth: 1,
    borderColor: "#d1d5db",
    borderRadius: 8,
    paddingVertical: 10,
    alignItems: "center",
    backgroundColor: colors.card,
  },
  optActive: { backgroundColor: colors.green, borderColor: colors.green },
  optText: { fontWeight: "600", color: colors.text, fontSize: 13 },
  optTextActive: { color: "#fff" },
  input: {
    borderWidth: 1,
    borderColor: "#d1d5db",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 14,
    color: colors.text,
    backgroundColor: colors.card,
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
  success: {
    backgroundColor: "#f0fdf4",
    color: colors.green,
    padding: 10,
    borderRadius: 8,
    overflow: "hidden",
  },
});