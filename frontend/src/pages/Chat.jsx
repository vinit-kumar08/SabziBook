import { useEffect, useRef, useState } from "react";
import { api } from "../api";

const samples = [
  "Aaj kitna kharcha hua?",
  "Which vegetable sold the most this week?",
  "Kis customer ka sabse zyada baki hai?",
  "How much profit did I make on tomato?",
];

export default function Chat() {
  const [messages, setMessages] = useState([
    {
      role: "bot",
      text: "Namaste! Ask me anything about your shop: buying, sales, stock or udhaar. You can write in English, Hindi or Hinglish.",
    },
  ]);
  const [question, setQuestion] = useState("");
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  async function ask(text) {
    const q = text.trim();
    if (!q || loading) return;

    setMessages((m) => [...m, { role: "user", text: q }]);
    setQuestion("");
    setLoading(true);

    try {
      const res = await api.post("/ai/chat", { question: q });
      setMessages((m) => [...m, { role: "bot", text: res.answer, sql: res.sql }]);
    } catch (err) {
      setMessages((m) => [
        ...m,
        { role: "bot", text: `Sorry, something went wrong: ${err.message}`, error: true },
      ]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-4">
      <h2 className="text-2xl font-bold">🤖 Ask your shop</h2>

      <div className="bg-white rounded-xl shadow-sm p-4 h-[55vh] overflow-y-auto space-y-3">
        {messages.map((m, i) => (
          <div key={i} className={m.role === "user" ? "flex justify-end" : "flex justify-start"}>
            <div
              className={
                "max-w-[85%] rounded-2xl px-4 py-2 text-sm whitespace-pre-wrap " +
                (m.role === "user"
                  ? "bg-green-700 text-white"
                  : m.error
                  ? "bg-red-50 text-red-700"
                  : "bg-gray-100 text-gray-800")
              }
            >
              {m.text}
              {m.sql && (
                <details className="mt-2 text-xs text-gray-500">
                  <summary className="cursor-pointer">View SQL</summary>
                  <pre className="mt-1 whitespace-pre-wrap bg-white rounded p-2 text-gray-700">
                    {m.sql}
                  </pre>
                </details>
              )}
            </div>
          </div>
        ))}
        {loading && <p className="text-sm text-gray-500">Thinking...</p>}
        <div ref={bottomRef} />
      </div>

      <div className="flex flex-wrap gap-2">
        {samples.map((s) => (
          <button
            key={s}
            onClick={() => ask(s)}
            className="text-xs bg-white border rounded-full px-3 py-1.5 hover:bg-gray-50"
          >
            {s}
          </button>
        ))}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          ask(question);
        }}
        className="flex gap-2"
      >
        <input
          className="border rounded-lg px-3 py-2 flex-1 text-sm"
          placeholder="Ask something, e.g. Ramesh ka kitna baki hai?"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
        />
        <button
          disabled={loading}
          className="bg-green-700 text-white rounded-lg px-4 py-2 text-sm font-medium hover:bg-green-800 disabled:opacity-50"
        >
          Ask
        </button>
      </form>
    </div>
  );
}