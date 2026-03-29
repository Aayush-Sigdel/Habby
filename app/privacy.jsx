import React from "react";
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, StatusBar, Platform } from "react-native";
import { ArrowLeft } from "lucide-react-native";
import { useRouter } from "expo-router";
import theme from "../constants/theme";

export default function PrivacyPolicy() {
  const router = useRouter();
  
  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor={theme.colors.background} />
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn} activeOpacity={0.8}>
          <ArrowLeft size={24} color={theme.colors.textPrimary} strokeWidth={3} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>PRIVACY POLICY</Text>
        <View style={{ width: 44 }} />
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.card}>
          <Text style={styles.lastUpdated}>Last Updated: March 29, 2026</Text>
          
          <Text style={styles.heading}>1. Data Collection</Text>
          <Text style={styles.text}>We collect minimal personal data to provide and improve our services. Your habits, routines, and focus sessions are stored locally and synced securely.</Text>

          <Text style={styles.heading}>2. Use of Information</Text>
          <Text style={styles.text}>The information we collect is used solely to personalize your experience, provide customer support, and improve the app's functionality.</Text>

          <Text style={styles.heading}>3. Data Security</Text>
          <Text style={styles.text}>We implement industry-standard security measures to protect your personal information against unauthorized access or disclosure.</Text>

          <Text style={styles.heading}>4. Third-Party Services</Text>
          <Text style={styles.text}>We may use third-party services for analytics and payment processing. These services have their own privacy policies.</Text>

          <Text style={styles.heading}>5. Contact</Text>
          <Text style={styles.text}>If you have any questions about this Privacy Policy, please contact us via the Contact Us page.</Text>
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