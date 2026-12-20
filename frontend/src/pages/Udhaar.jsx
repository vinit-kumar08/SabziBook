import { useEffect, useState } from "react";
import { api } from "../api";

const inr = (n) => "₹" + Number(n || 0).toLocaleString("en-IN");
const input = "border rounded-lg px-3 py-2 w-full text-sm";
const button =
  "bg-green-700 text-white rounded-lg px-4 py-2 text-sm font-medium hover:bg-green-800 disabled:opacity-50";

function whatsappLink(phone, name, amount) {
  if (!phone) return null;
  let digits = phone.replace(/\D/g, "");
  if (digits.length === 10) digits = "91" + digits;
  const text = `Namaste ${name} ji, sabzi ki dukaan ka ${inr(amount)} baki hai. Jab suvidha ho tab de dijiye. Dhanyavaad 🙏`;
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}

export default function Udhaar() {
  const [customers, setCustomers] = useState([]);
  const [openId, setOpenId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [entry, setEntry] = useState({ type: "paid", amount: "", method: "cash" });
  const [newCustomer, setNewCustomer] = useState({ name: "", phone: "" });
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function load() {
    try {
      const list = await api.get("/customers/");
      list.sort((a, b) => b.balance - a.balance);
      setCustomers(list);
    } catch (e) {
      setError(e.message);
    }
  }

  async function loadDetail(id) {
    try {
      setDetail(await api.get(`/customers/${id}`));
    } catch (e) {
      setError(e.message);
    }
  }

  useEffect(() => {
    load();
  }, []);

  const totalPending = customers.reduce((sum, c) => sum + Math.max(0, c.balance), 0);
  const owing = customers.filter((c) => c.balance > 0).length;

  async function toggle(id) {
    setError("");
    setMessage("");
    if (openId === id) {
      setOpenId(null);
      setDetail(null);
      return;
    }
    setOpenId(id);
    setDetail(null);
    setEntry({ type: "paid", amount: "", method: "cash" });
    loadDetail(id);
  }

  async function submitEntry(e, customer) {
    e.preventDefault();
    setError("");
    setMessage("");
    try {
      await api.post("/udhaar/", {
        customer_id: customer.id,
        amount: Number(entry.amount),
        type: entry.type,
        method: entry.type === "paid" ? entry.method : "cash",
      });
      setMessage(
        entry.type === "paid"
          ? `Received ${inr(entry.amount)} (${entry.method.toUpperCase()}) from ${customer.name}`
          : `Added ${inr(entry.amount)} old udhaar for ${customer.name}`
      );
      setEntry({ ...entry, amount: "" });
      await load();
      loadDetail(customer.id);
    } catch (err) {
      setError(err.message);
    }
  }

  async function addCustomer(e) {
    e.preventDefault();
    setError("");
    try {
      await api.post("/customers/", {
        name: newCustomer.name,
        phone: newCustomer.phone || null,
      });
      setNewCustomer({ name: "", phone: "" });
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold">Udhaar</h2>
      {error && <p className="bg-red-50 text-red-700 rounded-lg p-3 text-sm">{error}</p>}
      {message && <p className="bg-green-50 text-green-700 rounded-lg p-3 text-sm">{message}</p>}

      <div className="grid grid-cols-2 gap-4">
        <div className="bg-white rounded-xl shadow-sm p-4">
          <p className="text-sm text-gray-500">Total pending</p>
          <p className="text-2xl font-bold text-orange-600 mt-1">{inr(totalPending)}</p>
        </div>
        <div className="bg-white rounded-xl shadow-sm p-4">
          <p className="text-sm text-gray-500">Customers who owe</p>
          <p className="text-2xl font-bold mt-1">{owing}</p>
        </div>
      </div>

      {/* Add customer */}
      <form onSubmit={addCustomer} className="bg-white rounded-xl shadow-sm p-4">
        <h3 className="font-semibold mb-3">Add customer</h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <input
            className={input}
            placeholder="Name"
            value={newCustomer.name}
            onChange={(e) => setNewCustomer({ ...newCustomer, name: e.target.value })}
            required
          />
          <input
            className={input}
            placeholder="Phone (optional)"
            value={newCustomer.phone}
            onChange={(e) => setNewCustomer({ ...newCustomer, phone: e.target.value })}
          />
          <button className={button}>Save customer</button>
        </div>
      </form>

      {/* Customer list */}
      <div className="bg-white rounded-xl shadow-sm divide-y">
        {customers.length === 0 && (
          <p className="p-4 text-sm text-gray-500">No customers yet.</p>
        )}

        {customers.map((c) => {
          const wa = c.balance > 0 ? whatsappLink(c.phone, c.name, c.balance) : null;
          const isOpen = openId === c.id;

          return (
            <div key={c.id}>
              <button
                onClick={() => toggle(c.id)}
                className="w-full flex justify-between items-center p-4 text-left hover:bg-gray-50"
              >
                <div>
                  <p className="font-medium">{c.name}</p>
                  <p className="text-xs text-gray-500">{c.phone || "No phone"}</p>
                </div>
                <p className={c.balance > 0 ? "font-bold text-orange-600" : "text-gray-400"}>
                  {c.balance > 0 ? inr(c.balance) : "Clear"}
                </p>
              </button>

              {isOpen && (
                <div className="px-4 pb-4 space-y-4 bg-gray-50">
                  {/* Entry form */}
                  <form
                    onSubmit={(e) => submitEntry(e, c)}
                    className="grid grid-cols-1 sm:grid-cols-4 gap-2 pt-3"
                  >
                    <select
                      className={input}
                      value={entry.type}
                      onChange={(e) => setEntry({ ...entry, type: e.target.value })}
                    >
                      <option value="paid">Received payment</option>
                      <option value="given">Add old udhaar</option>
                    </select>

                    {entry.type === "paid" ? (
                      <select
                        className={input}
                        value={entry.method}
                        onChange={(e) => setEntry({ ...entry, method: e.target.value })}
                      >
                        <option value="cash">Cash</option>
                        <option value="upi">UPI</option>
                      </select>
                    ) : (
                      <div />
                    )}

                    <input
                      className={input}
                      type="number"
                      min="1"
                      step="0.5"
                      max={entry.type === "paid" ? c.balance : undefined}
                      placeholder="Amount (₹)"
                      value={entry.amount}
                      onChange={(e) => setEntry({ ...entry, amount: e.target.value })}
                      required
                    />
                    <button className={button}>Save</button>
                  </form>

                  {wa && (
                    <a
                      href={wa}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-block text-sm text-green-700 font-medium hover:underline"
                    >
                      📱 Send WhatsApp reminder
                    </a>
                  )}
                  {c.balance > 0 && !c.phone && (
                    <p className="text-xs text-gray-500">Add a phone number to send reminders.</p>
                  )}

                  {/* Passbook */}
                  <div>
                    <p className="text-sm font-semibold mb-2">Passbook</p>
                    {!detail ? (
                      <p className="text-sm text-gray-500">Loading...</p>
                    ) : detail.ledger.length === 0 ? (
                      <p className="text-sm text-gray-500">No entries yet.</p>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                          <thead className="text-left text-gray-500">
                            <tr>
                              <th className="py-1">Date</th>
                              <th>Type</th>
                              <th>Amount</th>
                              <th>Balance</th>
                            </tr>
                          </thead>
                          <tbody>
                            {[...detail.ledger].reverse().map((l) => (
                              <tr key={l.id} className="border-t">
                                <td className="py-1">{l.date}</td>
                                <td className={l.type === "given" ? "text-orange-600" : "text-green-600"}>
                                  {l.type === "given"
                                    ? "Udhaar"
                                    : `Paid (${(l.method || "cash").toUpperCase()})`}
                                </td>
                                <td>{inr(l.amount)}</td>
                                <td>{inr(l.balance_after)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}