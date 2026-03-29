import React from "react";
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, StatusBar, Platform } from "react-native";
import { ArrowLeft } from "lucide-react-native";
import { useRouter } from "expo-router";
import theme from "../constants/theme";

export default function HelpCenter() {
  const router = useRouter();
  
  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor={theme.colors.background} />
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn} activeOpacity={0.8}>
          <ArrowLeft size={24} color={theme.colors.textPrimary} strokeWidth={3} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>HELP CENTER</Text>
        <View style={{ width: 44 }} />
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.card}>
          <Text style={styles.title}>Frequently Asked Questions</Text>
          <Text style={styles.question}>How do I start a focus session?</Text>
          <Text style={styles.answer}>Navigate to the home screen and select a routine from the list, or create a custom routine in the Settings.</Text>
          
          <Text style={styles.question}>How do I add a new habit?</Text>
          <Text style={styles.answer}>Go to the Habits tab and tap the 'Plus' button at the top right of the screen.</Text>

          <Text style={styles.question}>Can I restore my PRO subscription?</Text>
          <Text style={styles.answer}>Yes, you can restore your purchases from the Settings page under the System section.</Text>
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
  title: {
    fontSize: 18,
    fontWeight: "900",
    color: theme.colors.textPrimary,
    marginBottom: 16,
  },
  question: {
    fontSize: 16,
    fontWeight: "800",
    color: theme.colors.textPrimary,
    marginTop: 12,
    marginBottom: 4,
  },
  answer: {
    fontSize: 14,
    fontWeight: "600",
    color: theme.colors.textSecondary,
    lineHeight: 20,
  }
});