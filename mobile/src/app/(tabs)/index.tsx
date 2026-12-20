import { useCallback, useEffect, useState } from "react";
import { RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { useFocusEffect } from "expo-router";
import { api } from "../../lib/api";
import { colors, inr } from "../../lib/theme";

function Card({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <View style={styles.card}>
      <Text style={styles.label}>{label}</Text>
      <Text style={[styles.value, color ? { color } : null]}>{value}</Text>
    </View>
  );
}

export default function Dashboard() {
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);

  async function load() {
    try {
      setError("");
      setData(await api.get("/dashboard/"));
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

  // Also load once when the screen is first created (needed right after login)
  useEffect(() => {
    load();
  }, []);

  async function onRefresh() {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={{ padding: 16, gap: 12 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
    >
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {!data && !error ? <Text style={styles.muted}>Loading...</Text> : null}

      {data && (
        <>
          <Text style={styles.heading}>Today, {data.date}</Text>

          <View style={styles.grid}>
            <Card label="Spent at mandi" value={inr(data.total_spent)} />
            <Card label="Sales" value={inr(data.total_sales)} />
            <Card
              label="Profit"
              value={inr(data.profit)}
              color={data.profit >= 0 ? colors.green : colors.red}
            />
            <Card label="Unsold stock value" value={inr(data.unsold_stock_value)} />
            <Card label="Pending udhaar" value={inr(data.pending_udhaar)} color={colors.orange} />
          </View>

          <View style={styles.panel}>
            <Text style={styles.panelTitle}>Money received today</Text>
            <View style={styles.row3}>
              <View style={styles.cell}>
                <Text style={styles.label}>Cash</Text>
                <Text style={[styles.value, { color: colors.green }]}>
                  {inr(data.payments.cash_received)}
                </Text>
              </View>
              <View style={styles.cell}>
                <Text style={styles.label}>UPI</Text>
                <Text style={[styles.value, { color: colors.blue }]}>
                  {inr(data.payments.upi_received)}
                </Text>
              </View>
              <View style={styles.cell}>
                <Text style={styles.label}>On udhaar</Text>
                <Text style={[styles.value, { color: colors.orange }]}>
                  {inr(data.payments.udhaar_given)}
                </Text>
              </View>
            </View>
          </View>

          <View style={styles.panel}>
            <Text style={styles.panelTitle}>Top selling (last 7 days)</Text>
            {data.top_selling.length === 0 ? (
              <Text style={styles.muted}>No sales yet.</Text>
            ) : (
              data.top_selling.map((t: any, i: number) => (
                <View key={t.name} style={styles.listRow}>
                  <Text style={styles.itemName}>
                    {i + 1}. {t.name}
                  </Text>
                  <Text style={styles.muted}>
                    {t.quantity_sold} kg · {inr(t.revenue)}
                  </Text>
                </View>
              ))
            )}
          </View>
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  heading: { fontSize: 20, fontWeight: "700", color: colors.text },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  card: {
    flexBasis: "47%",
    flexGrow: 1,
    backgroundColor: colors.card,
    borderRadius: 12,
    padding: 14,
  },
  label: { fontSize: 12, color: colors.muted },
  value: { fontSize: 20, fontWeight: "700", marginTop: 4, color: colors.text },
  panel: { backgroundColor: colors.card, borderRadius: 12, padding: 14, gap: 10 },
  panelTitle: { fontSize: 16, fontWeight: "600", color: colors.text },
  row3: { flexDirection: "row", gap: 8 },
  cell: { flex: 1, alignItems: "center" },
  listRow: { flexDirection: "row", justifyContent: "space-between" },
  itemName: { textTransform: "capitalize", color: colors.text },
  muted: { color: colors.muted },
  error: {
    backgroundColor: "#fef2f2",
    color: colors.red,
    padding: 10,
    borderRadius: 8,
    overflow: "hidden",
  },
});