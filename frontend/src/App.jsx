import { useEffect, useState } from "react";
import { BrowserRouter, Routes, Route, NavLink } from "react-router-dom";
import { auth } from "./api";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import BuyingList from "./pages/BuyingList";
import Sales from "./pages/Sales";
import Udhaar from "./pages/Udhaar";
import Chat from "./pages/Chat";

const links = [
  { to: "/", label: "Dashboard" },
  { to: "/buying", label: "Buying List" },
  { to: "/sales", label: "Sales & Stock" },
  { to: "/udhaar", label: "Udhaar" },
  { to: "/chat", label: "Ask AI" },
];

export default function App() {
  const [loggedIn, setLoggedIn] = useState(!!auth.getToken());

  // api.js fires this event when the server says the login is invalid or expired
  useEffect(() => {
    const onExpired = () => setLoggedIn(false);
    window.addEventListener("auth-expired", onExpired);
    return () => window.removeEventListener("auth-expired", onExpired);
  }, []);

  function logout() {
    auth.clear();
    setLoggedIn(false);
  }

  if (!loggedIn) return <Login onLogin={() => setLoggedIn(true)} />;

  return (
    <BrowserRouter>
      <div className="min-h-screen bg-gray-50 text-gray-800">
        <header className="bg-green-700 text-white sticky top-0 z-10">
          <div className="max-w-5xl mx-auto px-4 pt-3 pb-2">
            <div className="flex justify-between items-center mb-2">
              <h1 className="text-xl font-bold">🥬 SabziBook AI</h1>
              <button onClick={logout} className="text-sm hover:underline">
                Logout
              </button>
            </div>
            <nav className="flex gap-1 overflow-x-auto whitespace-nowrap pb-1">
              {links.map((l) => (
                <NavLink
                  key={l.to}
                  to={l.to}
                  end={l.to === "/"}
                  className={({ isActive }) =>
                    "px-3 py-1.5 rounded-lg text-sm font-medium shrink-0 " +
                    (isActive ? "bg-white text-green-700" : "hover:bg-green-600")
                  }
                >
                  {l.label}
                </NavLink>
              ))}
            </nav>
          </div>
        </header>

        <main className="max-w-5xl mx-auto px-4 py-6">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/buying" element={<BuyingList />} />
            <Route path="/sales" element={<Sales />} />
            <Route path="/udhaar" element={<Udhaar />} />
            <Route path="/chat" element={<Chat />} />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  );
}