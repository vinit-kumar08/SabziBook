import { useEffect, useState } from "react";
import { api } from "../api";

const inr = (n) => "₹" + Number(n || 0).toLocaleString("en-IN");
const input = "border rounded-lg px-3 py-2 w-full text-sm";
const button =
  "bg-green-700 text-white rounded-lg px-4 py-2 text-sm font-medium hover:bg-green-800 disabled:opacity-50";

// Local date as YYYY-MM-DD (toISOString would give the UTC date, which is wrong after midnight in India)
const todayStr = () => new Date().toLocaleDateString("en-CA");

const emptyForm = { vegetable_id: "", quantity: "", price: "", payment: "cash", customer_id: "" };

const paymentButtons = [
  { id: "cash", label: "Cash", on: "bg-green-700 text-white border-green-700" },
  { id: "upi", label: "UPI", on: "bg-blue-600 text-white border-blue-600" },
  { id: "udhaar", label: "Udhaar", on: "bg-orange-500 text-white border-orange-500" },
];

export default function Sales() {
  const [stock, setStock] = useState([]);
  const [prices, setPrices] = useState({}); // vegetable name -> suggested selling price
  const [customers, setCustomers] = useState([]);
  const [sales, setSales] = useState([]);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [form, setForm] = useState(emptyForm);
  const [showNew, setShowNew] = useState(false);
  const [newCustomer, setNewCustomer] = useState({ name: "", phone: "" });

  async function load() {
    try {
      const [st, pr, cu, sa] = await Promise.all([
        api.get("/stock/"),
        api.get("/pricing/suggest-today"),
        api.get("/customers/"),
        api.get(`/sales/?date=${todayStr()}`),
      ]);
      setStock(st.stock);
      setPrices(Object.fromEntries(pr.map((p) => [p.vegetable, Math.round(p.selling_price)])));
      setCustomers(cu);
      setSales(sa);
    } catch (e) {
      setError(e.message);
    }
  }

  useEffect(() => {
    load();
  }, []);

  const selected = stock.find((s) => String(s.vegetable_id) === String(form.vegetable_id));
  const customerName = Object.fromEntries(customers.map((c) => [c.id, c.name]));
  const total = Number(form.quantity) * Number(form.price);

  function pickVegetable(id) {
    const item = stock.find((s) => String(s.vegetable_id) === String(id));
    setForm({ ...form, vegetable_id: id, price: item ? prices[item.name] ?? "" : "" });
  }

  async function addCustomer() {
    setError("");
    try {
      const created = await api.post("/customers/", {
        name: newCustomer.name,
        phone: newCustomer.phone || null,
      });
      setNewCustomer({ name: "", phone: "" });
      setShowNew(false);
      await load();
      setForm((f) => ({ ...f, customer_id: String(created.id) }));
    } catch (e) {
      setError(e.message);
    }
  }

  async function addSale(e) {
    e.preventDefault();
    setError("");
    setMessage("");

    if (form.payment === "udhaar" && !form.customer_id) {
      setError("Choose a customer for udhaar sale");
      return;
    }

    const body = {
      vegetable_id: Number(form.vegetable_id),
      quantity: Number(form.quantity),
      price: Number(form.price),
      payment_method: form.payment,
    };
    if (form.payment === "udhaar") {
      body.customer_id = Number(form.customer_id);
    }

    try {
      await api.post("/sales/", body);
      const label = { cash: "(cash)", upi: "(UPI)", udhaar: "(on udhaar)" }[form.payment];
      setMessage(`Sale added: ${inr(total)} ${label}`);
      setForm({ ...emptyForm, payment: form.payment, customer_id: form.customer_id });
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function removeSale(id) {
    try {
      await api.del(`/sales/${id}`);
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  const sellable = stock.filter((s) => s.remaining > 0);

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold">Sales & Stock</h2>
      {error && <p className="bg-red-50 text-red-700 rounded-lg p-3 text-sm">{error}</p>}
      {message && <p className="bg-green-50 text-green-700 rounded-lg p-3 text-sm">{message}</p>}

      {/* Stock + suggested price */}
      <div className="bg-white rounded-xl shadow-sm p-4">
        <h3 className="font-semibold mb-3">Today's stock</h3>
        {stock.length === 0 ? (
          <p className="text-sm text-gray-500">
            No stock yet. Add today's purchases on the Buying List page first.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-gray-500">
                <tr>
                  <th className="py-2">Vegetable</th>
                  <th>Bought</th>
                  <th>Sold</th>
                  <th>Remaining</th>
                  <th>Suggested price</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {stock.map((s) => {
                  const low = s.remaining > 0 && s.remaining <= s.bought * 0.2;
                  return (
                    <tr key={s.vegetable_id} className="border-t">
                      <td className="py-2 capitalize">{s.name}</td>
                      <td>{s.bought} kg</td>
                      <td>{s.sold} kg</td>
                      <td
                        className={
                          s.remaining <= 0
                            ? "text-red-600 font-medium"
                            : low
                            ? "text-orange-600 font-medium"
                            : ""
                        }
                      >
                        {s.remaining <= 0 ? "Sold out" : `${s.remaining} kg`}
                      </td>
                      <td>{prices[s.name] ? `${inr(prices[s.name])}/kg` : "-"}</td>
                      <td className="text-right">
                        {s.remaining > 0 && (
                          <button
                            onClick={() => pickVegetable(s.vegetable_id)}
                            className="text-green-700 text-xs hover:underline"
                          >
                            Sell
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Sale form */}
      <form onSubmit={addSale} className="bg-white rounded-xl shadow-sm p-4 space-y-3">
        <h3 className="font-semibold">New sale</h3>

        <select
          className={input}
          value={form.vegetable_id}
          onChange={(e) => pickVegetable(e.target.value)}
          required
        >
          <option value="">Select vegetable</option>
          {sellable.map((s) => (
            <option key={s.vegetable_id} value={s.vegetable_id}>
              {s.name} ({s.remaining} kg left)
            </option>
          ))}
        </select>

        <div className="grid grid-cols-2 gap-3">
          <input
            className={input}
            type="number"
            step="0.1"
            min="0"
            max={selected ? selected.remaining : undefined}
            placeholder="Quantity (kg)"
            value={form.quantity}
            onChange={(e) => setForm({ ...form, quantity: e.target.value })}
            required
          />
          <input
            className={input}
            type="number"
            step="0.5"
            min="0"
            placeholder="Price per kg (₹)"
            value={form.price}
            onChange={(e) => setForm({ ...form, price: e.target.value })}
            required
          />
        </div>

        {total > 0 && <p className="text-sm text-gray-600">Total: {inr(total)}</p>}

        {/* Cash / UPI / Udhaar */}
        <div className="flex gap-2">
          {paymentButtons.map((p) => (
            <button
              type="button"
              key={p.id}
              onClick={() => setForm({ ...form, payment: p.id })}
              className={
                "px-4 py-2 rounded-lg text-sm font-medium border " +
                (form.payment === p.id ? p.on : "bg-white text-gray-700")
              }
            >
              {p.label}
            </button>
          ))}
        </div>

        {form.payment === "udhaar" && (
          <div className="space-y-2">
            <select
              className={input}
              value={form.customer_id}
              onChange={(e) => setForm({ ...form, customer_id: e.target.value })}
            >
              <option value="">Select customer</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                  {c.balance > 0 ? ` (owes ${inr(c.balance)})` : ""}
                </option>
              ))}
            </select>

            {!showNew ? (
              <button
                type="button"
                onClick={() => setShowNew(true)}
                className="text-sm text-green-700 hover:underline"
              >
                + Add new customer
              </button>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  className={input}
                  placeholder="Name"
                  value={newCustomer.name}
                  onChange={(e) => setNewCustomer({ ...newCustomer, name: e.target.value })}
                />
                <input
                  className={input}
                  placeholder="Phone (optional)"
                  value={newCustomer.phone}
                  onChange={(e) => setNewCustomer({ ...newCustomer, phone: e.target.value })}
                />
                <button
                  type="button"
                  onClick={addCustomer}
                  disabled={!newCustomer.name.trim()}
                  className={button}
                >
                  Save customer
                </button>
              </div>
            )}
          </div>
        )}

        <button className={button}>Add sale</button>
      </form>

      {/* Today's sales */}
      <div className="bg-white rounded-xl shadow-sm p-4">
        <div className="flex justify-between items-center mb-3">
          <h3 className="font-semibold">Today's sales</h3>
          <p className="font-bold">{inr(sales.reduce((sum, s) => sum + s.quantity * s.price, 0))}</p>
        </div>
        {sales.length === 0 ? (
          <p className="text-sm text-gray-500">No sales yet today.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-gray-500">
                <tr>
                  <th className="py-2">Vegetable</th>
                  <th>Qty</th>
                  <th>Price</th>
                  <th>Total</th>
                  <th>Payment</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {sales.map((s) => (
                  <tr key={s.id} className="border-t">
                    <td className="py-2 capitalize">{s.vegetable.name}</td>
                    <td>{s.quantity} kg</td>
                    <td>{inr(s.price)}</td>
                    <td>{inr(s.quantity * s.price)}</td>
                    <td>
                      {s.payment_method === "udhaar" ? (
                        <span className="text-orange-600">
                          Udhaar · {customerName[s.customer_id] || "customer"}
                        </span>
                      ) : s.payment_method === "upi" ? (
                        <span className="text-blue-600">UPI</span>
                      ) : (
                        "Cash"
                      )}
                    </td>
                    <td className="text-right">
                      {s.payment_method !== "udhaar" && (
                        <button
                          onClick={() => removeSale(s.id)}
                          className="text-red-600 text-xs hover:underline"
                        >
                          Delete
                        </button>
                      )}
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