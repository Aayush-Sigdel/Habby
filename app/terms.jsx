import React from "react";
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, StatusBar, Platform } from "react-native";
import { ArrowLeft } from "lucide-react-native";
import { useRouter } from "expo-router";
import theme from "../constants/theme";

export default function TermsOfService() {
  const router = useRouter();
  
  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor={theme.colors.background} />
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn} activeOpacity={0.8}>
          <ArrowLeft size={24} color={theme.colors.textPrimary} strokeWidth={3} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>TERMS OF SERVICE</Text>
        <View style={{ width: 44 }} />
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.card}>
          <Text style={styles.lastUpdated}>Last Updated: March 29, 2026</Text>
          
          <Text style={styles.heading}>1. Acceptance of Terms</Text>
          <Text style={styles.text}>By accessing and using the Habby app, you accept and agree to be bound by the terms and provision of this agreement.</Text>

          <Text style={styles.heading}>2. Subscription and Pro Features</Text>
          <Text style={styles.text}>Habby offers a premium subscription that unlocks additional features. Subscriptions are billed automatically unless canceled before the end of the current period.</Text>

          <Text style={styles.heading}>3. User Conduct</Text>
          <Text style={styles.text}>You agree to use Habby only for lawful purposes and in a way that does not infringe the rights of, restrict, or inhibit anyone else's use of the app.</Text>

          <Text style={styles.heading}>4. Modifications to Terms</Text>
          <Text style={styles.text}>We reserve the right to modify these terms at any time. Your continued use of the app following any changes indicates your acceptance of the new terms.</Text>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.background },
  header: {
    paddingTop: Platform.OS === "android" ? (StatusBar.currentHeight || 40) + 12 : 56,
    paddingHorizontal: 16,
    paddingBottom: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderBottomWidth: 3,
    borderColor: theme.colors.textPrimary,
    marginBottom: 20,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: theme.colors.surface,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    borderBottomWidth: 4,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: "900",
    color: theme.colors.textPrimary,
    letterSpacing: 1,
  },
  content: {
    padding: 16,
    paddingBottom: 40,
  },
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: 14,
    borderWidth: 2.5,
    borderColor: theme.colors.textPrimary,
    borderBottomWidth: 5,
    padding: 16,
  },
  lastUpdated: {
    fontSize: 12,
    fontWeight: "800",
    color: theme.colors.textSecondary,
    marginBottom: 16,
    textTransform: 'uppercase',
  },
  heading: {
    fontSize: 16,
    fontWeight: "900",
    color: theme.colors.textPrimary,
    marginTop: 16,
    marginBottom: 8,
  },
  text: {
    fontSize: 14,
    fontWeight: "600",
    color: theme.colors.textSecondary,
    lineHeight: 22,
  }
});