export const colors = {
  green: "#15803d",
  bg: "#f9fafb",
  card: "#ffffff",
  text: "#1f2937",
  muted: "#6b7280",
  orange: "#ea580c",
  blue: "#2563eb",
  red: "#dc2626",
};

export const inr = (n: number | string | null | undefined) =>
  "₹" + Number(n || 0).toLocaleString("en-IN");