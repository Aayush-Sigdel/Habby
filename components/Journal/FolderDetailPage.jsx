import React from "react";
import {
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  StatusBar,
  Platform,
  ScrollView,
} from "react-native";
import { ChevronLeft, Plus, FileText } from "lucide-react-native";
import theme from "../../constants/theme";

const PageItem = ({ page, index, textColor, subColor }) => (
  <View style={styles.pageCard}>
    <View style={styles.pageIconWrap}>
      <FileText size={16} color={textColor} strokeWidth={2} />
    </View>
    <View style={{ flex: 1 }}>
      <Text style={styles.pageTitle} numberOfLines={1}>
        {page}
      </Text>
      <Text style={styles.pageMeta}>Page {index + 1}</Text>
    </View>
  </View>
);

const FolderDetailPage = ({ folder, onBack }) => {
  const hasPages = folder.pages && folder.pages.length > 0;

  return (
    <View style={[styles.container, { backgroundColor: folder.color }]}>
      <StatusBar barStyle="dark-content" />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={onBack}
          style={styles.backButton}
          activeOpacity={0.7}
        >
          <ChevronLeft color={folder.textColor} size={22} strokeWidth={2.5} />
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.addEntryBtn, { backgroundColor: folder.textColor + "18" }]}
          activeOpacity={0.7}
        >
          <Plus color={folder.textColor} size={20} strokeWidth={2.5} />
        </TouchableOpacity>
      </View>

      {/* Title area */}
      <View style={styles.titleSection}>
        <Text style={[styles.title, { color: folder.textColor }]}>
          {folder.title.replace("\n", " ")}
        </Text>
        <View style={styles.statsRow}>
          <Text style={[styles.subtitle, { color: folder.subColor }]}>
            {hasPages ? `${folder.pages.length} page${folder.pages.length !== 1 ? "s" : ""}` : "Empty folder"}
          </Text>
          {hasPages && (
            <View style={[styles.pageCount, { backgroundColor: folder.textColor + "15" }]}>
              <FileText size={12} color={folder.textColor} strokeWidth={2.5} />
              <Text style={[styles.pageCountText, { color: folder.textColor }]}>
                {folder.pages.length} page{folder.pages.length !== 1 ? "s" : ""}
              </Text>
            </View>
          )}
        </View>
      </View>

      {/* Content area */}
      <View style={styles.entriesArea}>
        {hasPages ? (
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.pagesScroll}
          >
            <Text style={styles.sectionLabel}>PAGES</Text>
            {folder.pages.map((page, i) => (
              <PageItem
                key={i}
                page={page}
                index={i}
                textColor={folder.textColor}
                subColor={folder.subColor}
              />
            ))}
          </ScrollView>
        ) : (
          <View style={styles.emptyState}>
            <View style={styles.emptyIcon}>
              <FileText size={32} color={theme.colors.textSecondary} strokeWidth={1.5} />
            </View>
            <Text style={styles.emptyText}>No pages yet</Text>
            <Text style={styles.emptyHint}>Tap + to add your first entry</Text>
          </View>
        )}
      </View>
    </View>
  );
};

export default FolderDetailPage;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingTop: Platform.OS === "android" ? StatusBar.currentHeight + 12 : 56,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: theme.spacing.l,
    marginBottom: theme.spacing.m,
  },
  backButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: theme.colors.primaryBg,
    alignItems: "center",
    justifyContent: "center",
  },
  addEntryBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: "center",
    justifyContent: "center",
  },
  titleSection: {
    paddingHorizontal: theme.spacing.l,
    marginBottom: theme.spacing.l,
  },
  title: {
    fontSize: 32,
    fontFamily: Platform.OS === "ios" ? "Georgia" : "serif",
    fontWeight: "bold",
    letterSpacing: -0.5,
    marginBottom: 8,
  },
  statsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  subtitle: {
    fontSize: 14,
    fontWeight: "600",
    letterSpacing: 0.3,
  },
  pageCount: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
  },
  pageCountText: {
    fontSize: 12,
    fontWeight: "700",
  },
  entriesArea: {
    flex: 1,
    backgroundColor: theme.colors.surface,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingTop: theme.spacing.l,
    paddingHorizontal: theme.spacing.l,
  },
  pagesScroll: {
    paddingBottom: 40,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: "700",
    color: theme.colors.textSecondary,
    letterSpacing: 1,
    marginBottom: theme.spacing.m,
  },
  pageCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.medium,
    padding: 16,
    marginBottom: 10,
    gap: 14,
    shadowColor: theme.colors.black,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 1,
  },
  pageIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: theme.colors.background,
    alignItems: "center",
    justifyContent: "center",
  },
  pageTitle: {
    fontSize: 15,
    fontWeight: "600",
    color: theme.colors.textPrimary,
    marginBottom: 2,
  },
  pageMeta: {
    fontSize: 12,
    fontWeight: "500",
    color: theme.colors.textSecondary,
  },
  emptyState: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
  },
  emptyIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: theme.colors.background,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
  },
  emptyText: {
    fontSize: 17,
    fontWeight: "700",
    color: theme.colors.textPrimary,
  },
  emptyHint: {
    fontSize: 14,
    fontWeight: "500",
    color: theme.colors.textSecondary,
  },
});
