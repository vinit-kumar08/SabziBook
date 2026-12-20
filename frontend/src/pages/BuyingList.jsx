import { useEffect, useState } from "react";
import { api } from "../api";

const inr = (n) => "₹" + Number(n || 0).toLocaleString("en-IN");
const input = "border rounded-lg px-3 py-2 w-full text-sm";
const button = "bg-green-700 text-white rounded-lg px-4 py-2 text-sm font-medium hover:bg-green-800";

export default function BuyingList() {
  const [vegetables, setVegetables] = useState([]);
  const [today, setToday] = useState({ items: [], total_spent: 0 });
  const [suggestions, setSuggestions] = useState(null);
  const [error, setError] = useState("");

  const [vegForm, setVegForm] = useState({ name: "", profit_percent: 20, wastage_percent: 5 });
  const [form, setForm] = useState({ vegetable_id: "", quantity: "", rate: "" });

  async function load() {
    try {
      const [v, t, s] = await Promise.all([
        api.get("/vegetables/"),
        api.get("/purchases/today"),
        api.get("/suggestions/buying"),
      ]);
      setVegetables(v);
      setToday(t);
      setSuggestions(s);
    } catch (e) {
      setError(e.message);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function addVegetable(e) {
    e.preventDefault();
    setError("");
    try {
      await api.post("/vegetables/", {
        name: vegForm.name,
        profit_percent: Number(vegForm.profit_percent),
        wastage_percent: Number(vegForm.wastage_percent),
      });
      setVegForm({ ...vegForm, name: "" });
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function addPurchase(e) {
    e.preventDefault();
    setError("");
    try {
      await api.post("/purchases/", {
        vegetable_id: Number(form.vegetable_id),
        quantity: Number(form.quantity),
        rate: Number(form.rate),
      });
      setForm({ ...form, quantity: "", rate: "" });
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function removePurchase(id) {
    try {
      await api.del(`/purchases/${id}`);
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  const liveTotal = Number(form.quantity) * Number(form.rate);

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold">Mandi Buying List</h2>
      {error && <p className="bg-red-50 text-red-700 rounded-lg p-3 text-sm">{error}</p>}

      {/* AI suggestion */}
      {suggestions && (
        <div className="bg-green-50 border border-green-200 rounded-xl p-4">
          <h3 className="font-semibold mb-1">🤖 AI suggestion for tomorrow</h3>
          {suggestions.message && (
            <p className="text-sm text-gray-600 mb-2">{suggestions.message}</p>
          )}
          {suggestions.suggestions.length === 0 ? (
            <p className="text-sm text-gray-500">No suggestions yet. Add a few days of buying and sales first.</p>
          ) : (
            <ul className="grid sm:grid-cols-2 gap-2 text-sm">
              {suggestions.suggestions.map((s) => (
                <li key={s.vegetable_id} className="bg-white rounded-lg p-3">
                  <div className="flex justify-between">
                    <span className="capitalize font-medium">{s.vegetable}</span>
                    <span className="font-bold">{s.suggested_quantity} kg</span>
                  </div>
                  <p className="text-xs text-gray-500">
                    {s.reason} · confidence: {s.confidence}
                  </p>
                  {s.rate_note && <p className="text-xs text-orange-600 mt-1">{s.rate_note}</p>}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <div className="grid md:grid-cols-2 gap-4">
        {/* Add purchase */}
        <form onSubmit={addPurchase} className="bg-white rounded-xl shadow-sm p-4 space-y-3">
          <h3 className="font-semibold">Add purchase</h3>
          <select
            className={input}
            value={form.vegetable_id}
            onChange={(e) => setForm({ ...form, vegetable_id: e.target.value })}
            required
          >
            <option value="">Select vegetable</option>
            {vegetables.map((v) => (
              <option key={v.id} value={v.id}>
                {v.name}
              </option>
            ))}
          </select>
          <div className="grid grid-cols-2 gap-3">
            <input
              className={input}
              type="number"
              step="0.1"
              min="0"
              placeholder="Quantity (kg)"
              value={form.quantity}
              onChange={(e) => setForm({ ...form, quantity: e.target.value })}
              required
            />
            <input
              className={input}
              type="number"
              step="0.1"
              min="0"
              placeholder="Rate per kg (₹)"
              value={form.rate}
              onChange={(e) => setForm({ ...form, rate: e.target.value })}
              required
            />
          </div>
          {liveTotal > 0 && <p className="text-sm text-gray-600">Total: {inr(liveTotal)}</p>}
          <button className={button}>Add to list</button>
        </form>

        {/* Add vegetable */}
        <form onSubmit={addVegetable} className="bg-white rounded-xl shadow-sm p-4 space-y-3">
          <h3 className="font-semibold">Add new vegetable</h3>
          <input
            className={input}
            placeholder="Name (e.g. tomato)"
            value={vegForm.name}
            onChange={(e) => setVegForm({ ...vegForm, name: e.target.value })}
            required
          />
          <div className="grid grid-cols-2 gap-3">
            <label className="text-xs text-gray-500">
              Profit %
              <input
                className={input}
                type="number"
                min="0"
                value={vegForm.profit_percent}
                onChange={(e) => setVegForm({ ...vegForm, profit_percent: e.target.value })}
              />
            </label>
            <label className="text-xs text-gray-500">
              Wastage %
              <input
                className={input}
                type="number"
                min="0"
                max="99"
                value={vegForm.wastage_percent}
                onChange={(e) => setVegForm({ ...vegForm, wastage_percent: e.target.value })}
              />
            </label>
          </div>
          <button className={button}>Add vegetable</button>
        </form>
      </div>

      {/* Today's list */}
      <div className="bg-white rounded-xl shadow-sm p-4">
        <div className="flex justify-between items-center mb-3">
          <h3 className="font-semibold">Today's purchases</h3>
          <p className="font-bold">{inr(today.total_spent)}</p>
        </div>
        {today.items.length === 0 ? (
          <p className="text-sm text-gray-500">Nothing bought today yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-gray-500">
                <tr>
                  <th className="py-2">Vegetable</th>
                  <th>Qty (kg)</th>
                  <th>Rate</th>
                  <th>Total</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {today.items.map((p) => (
                  <tr key={p.id} className="border-t">
                    <td className="py-2 capitalize">{p.vegetable.name}</td>
                    <td>{p.quantity}</td>
                    <td>{inr(p.rate)}</td>
                    <td>{inr(p.total)}</td>
                    <td className="text-right">
                      <button
                        onClick={() => removePurchase(p.id)}
                        className="text-red-600 text-xs hover:underline"
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}