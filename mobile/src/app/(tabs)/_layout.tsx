import { Pressable, Text } from "react-native";
import { Tabs } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "../../lib/auth";
import { colors } from "../../lib/theme";

export default function TabsLayout() {
  const { logout } = useAuth();

  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: colors.green },
        headerTintColor: "#fff",
        tabBarActiveTintColor: colors.green,
        tabBarLabelStyle: { fontSize: 11 },
        headerRight: () => (
          <Pressable onPress={logout} style={{ paddingHorizontal: 16 }}>
            <Text style={{ color: "#fff", fontWeight: "600" }}>Logout</Text>
          </Pressable>
        ),
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Dashboard",
          tabBarLabel: "Home",
          tabBarIcon: ({ focused, size }) => (
            <Ionicons
              name="speedometer-outline"
              size={size}
              color={focused ? colors.green : colors.muted}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="buying"
        options={{
          title: "Buying",
          tabBarIcon: ({ focused, size }) => (
            <Ionicons
              name="cart-outline"
              size={size}
              color={focused ? colors.green : colors.muted}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="sales"
        options={{
          title: "Sales",
          tabBarIcon: ({ focused, size }) => (
            <Ionicons
              name="receipt-outline"
              size={size}
              color={focused ? colors.green : colors.muted}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="udhaar"
        options={{
          title: "Udhaar",
          tabBarIcon: ({ focused, size }) => (
            <Ionicons
              name="people-outline"
              size={size}
              color={focused ? colors.green : colors.muted}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="chat"
        options={{
          title: "Ask AI",
          tabBarIcon: ({ focused, size }) => (
            <Ionicons
              name="chatbubbles-outline"
              size={size}
              color={focused ? colors.green : colors.muted}
            />
          ),
        }}
      />
    </Tabs>
  );
}