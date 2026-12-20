import { useEffect, useState } from "react";
import { api } from "../api";

const inr = (n) => "₹" + Number(n || 0).toLocaleString("en-IN");

function Card({ label, value, color = "text-gray-900" }) {
  return (
    <div className="bg-white rounded-xl shadow-sm p-4">
      <p className="text-sm text-gray-500">{label}</p>
      <p className={`text-2xl font-bold mt-1 ${color}`}>{value}</p>
    </div>
  );
}

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api.get("/dashboard/").then(setData).catch((e) => setError(e.message));
  }, []);

  if (error) return <p className="text-red-600">{error}</p>;
  if (!data) return <p>Loading...</p>;

  const max = Math.max(1, ...data.last_7_days.map((d) => Math.max(d.sales, d.spent)));

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold">Today, {data.date}</h2>

      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
        <Card label="Spent at mandi" value={inr(data.total_spent)} />
        <Card label="Sales" value={inr(data.total_sales)} />
        <Card
          label="Profit"
          value={inr(data.profit)}
          color={data.profit >= 0 ? "text-green-600" : "text-red-600"}
        />
        <Card label="Unsold stock value" value={inr(data.unsold_stock_value)} />
        <Card label="Pending udhaar" value={inr(data.pending_udhaar)} color="text-orange-600" />
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        <div className="bg-white rounded-xl shadow-sm p-4">
          <h3 className="font-semibold mb-3">Top selling (last 7 days)</h3>
          {data.top_selling.length === 0 && (
            <p className="text-sm text-gray-500">No sales yet.</p>
          )}
          <ul className="space-y-2">
            {data.top_selling.map((t, i) => (
              <li key={t.name} className="flex justify-between text-sm">
                <span className="capitalize">
                  {i + 1}. {t.name}
                </span>
                <span>
                  {t.quantity_sold} kg · {inr(t.revenue)}
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div className="bg-white rounded-xl shadow-sm p-4">
          <h3 className="font-semibold mb-3">Last 7 days</h3>
          <div className="space-y-2">
            {data.last_7_days.map((d) => (
              <div key={d.date} className="text-xs">
                <div className="flex items-center gap-2">
                  <span className="w-10 text-gray-500">{d.date.slice(5)}</span>
                  <div className="flex-1 space-y-1">
                    <div className="h-2 bg-green-500 rounded" style={{ width: `${(d.sales / max) * 100}%` }} />
                    <div className="h-2 bg-gray-400 rounded" style={{ width: `${(d.spent / max) * 100}%` }} />
                  </div>
                </div>
              </div>
            ))}
          </div>
          <p className="text-xs text-gray-500 mt-3">
            <span className="text-green-600">■</span> Sales &nbsp;
            <span className="text-gray-400">■</span> Spent
          </p>
        </div>
      </div>
    </div>
  );
}