import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";
import { API_URL } from "./config";

const TOKEN_KEY = "sabzi_token";

export const tokenStore = {
  get: async () =>
    Platform.OS === "web"
      ? localStorage.getItem(TOKEN_KEY)
      : SecureStore.getItemAsync(TOKEN_KEY),
  set: async (t: string) => {
    if (Platform.OS === "web") localStorage.setItem(TOKEN_KEY, t);
    else await SecureStore.setItemAsync(TOKEN_KEY, t);
  },
  clear: async () => {
    if (Platform.OS === "web") localStorage.removeItem(TOKEN_KEY);
    else await SecureStore.deleteItemAsync(TOKEN_KEY);
  },
};

// The login screen registers a function here, to be called when the token is rejected
let onExpired: (() => void) | null = null;
export function setExpiredHandler(fn: (() => void) | null) {
  onExpired = fn;
}

async function request(path: string, options: RequestInit = {}): Promise<any> {
  const token = await tokenStore.get();

  let res: Response;
  try {
    res = await fetch(API_URL + path, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    });
  } catch (e: any) {
    throw new Error(`Cannot reach ${API_URL}${path} (${e?.message || "unknown"})`);
  }

  if (res.status === 401 && path !== "/auth/login") {
    await tokenStore.clear();
    onExpired?.();
    throw new Error("Session expired. Please log in again.");
  }

  if (!res.ok) {
    const err: any = await res.json().catch(() => ({}));
    let msg = "Something went wrong";
    if (typeof err.detail === "string") msg = err.detail;
    else if (Array.isArray(err.detail)) msg = err.detail.map((d: any) => d.msg).join(", ");
    throw new Error(msg);
  }
  return res.json();
}

export const api = {
  get: (path: string) => request(path),
  post: (path: string, body: any) => request(path, { method: "POST", body: JSON.stringify(body) }),
  put: (path: string, body: any) => request(path, { method: "PUT", body: JSON.stringify(body) }),
  del: (path: string) => request(path, { method: "DELETE" }),
};