import { Platform } from "react-native";

export const API_URL =
  Platform.OS === "web" ? "http://127.0.0.1:8000" : "http://10.153.251.150:8000";