import React from "react";
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, StatusBar, Platform, Linking } from "react-native";
import { ArrowLeft, Mail, Twitter, Globe } from "lucide-react-native";
import { useRouter } from "expo-router";
import theme from "../constants/theme";

export default function ContactUs() {
  const router = useRouter();

  const handleEmail = () => {
    Linking.openURL("mailto:support@habby.app");
  };

  const handleTwitter = () => {
    Linking.openURL("https://twitter.com/habbyapp");
  };
  
  const handleWebsite = () => {
    Linking.openURL("https://habby.app");
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor={theme.colors.background} />
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn} activeOpacity={0.8}>
          <ArrowLeft size={24} color={theme.colors.textPrimary} strokeWidth={3} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>CONTACT US</Text>
        <View style={{ width: 44 }} />
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.description}>We'd love to hear from you! If you have any questions, feedback, or need support, reach out to us through any of the channels below.</Text>
        
        <View style={styles.card}>
          <TouchableOpacity style={styles.contactRow} onPress={handleEmail} activeOpacity={0.7}>
            <View style={[styles.iconWrap, { backgroundColor: theme.colors.surfaceMuted }]}>
              <Mail size={20} color={theme.colors.textPrimary} strokeWidth={3} />
            </View>
            <View style={styles.contactContent}>
              <Text style={styles.contactLabel}>EMAIL</Text>
              <Text style={styles.contactSubtitle}>support@habby.app</Text>
            </View>
          </TouchableOpacity>

          <View style={styles.divider} />

          <TouchableOpacity style={styles.contactRow} onPress={handleTwitter} activeOpacity={0.7}>
            <View style={[styles.iconWrap, { backgroundColor: theme.colors.surfaceMuted }]}>
              <Twitter size={20} color={theme.colors.textPrimary} strokeWidth={3} />
            </View>
            <View style={styles.contactContent}>
              <Text style={styles.contactLabel}>TWITTER</Text>
              <Text style={styles.contactSubtitle}>@habbyapp</Text>
            </View>
          </TouchableOpacity>

          <View style={styles.divider} />

          <TouchableOpacity style={styles.contactRow} onPress={handleWebsite} activeOpacity={0.7}>
            <View style={[styles.iconWrap, { backgroundColor: theme.colors.surfaceMuted }]}>
              <Globe size={20} color={theme.colors.textPrimary} strokeWidth={3} />
            </View>
            <View style={styles.contactContent}>
              <Text style={styles.contactLabel}>WEBSITE</Text>
              <Text style={styles.contactSubtitle}>https://habby.app</Text>
            </View>
          </TouchableOpacity>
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
  description: {
    fontSize: 16,
    fontWeight: "600",
    color: theme.colors.textSecondary,
    marginBottom: 24,
    lineHeight: 24,
  },
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: 14,
    borderWidth: 2.5,
    borderColor: theme.colors.textPrimary,
    borderBottomWidth: 5,
    overflow: "hidden",
  },
  contactRow: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
  },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
  },
  contactContent: {
    marginLeft: 16,
  },
  contactLabel: {
    fontSize: 16,
    fontWeight: "900",
    color: theme.colors.textPrimary,
  },
  contactSubtitle: {
    fontSize: 14,
    fontWeight: "600",
    color: theme.colors.textSecondary,
    marginTop: 2,
  },
  divider: {
    height: 2,
    backgroundColor: theme.colors.surfaceMuted,
  }
});