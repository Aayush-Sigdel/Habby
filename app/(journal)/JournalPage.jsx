import React, { useState, useCallback, useRef, useEffect } from "react";
import {
  StyleSheet,
  View,
  Text,
  Image,
  ScrollView,
  TouchableOpacity,
  StatusBar,
  Platform,
  TextInput,
  KeyboardAvoidingView,
  Alert,
} from "react-native";
import {
  ChevronLeft,
  Play,
  Pause,
  Edit2,
  Trash2,
  Check,
  Camera,
  Mic,
  StopCircle,
  X,
  Plus,
} from "lucide-react-native";
import { Audio } from "expo-av";
import * as ImagePicker from "expo-image-picker";
import theme from "../../constants/theme";

// ── Waveform ──────────────────────────────────────────────────────────────────
const WAVE_HEIGHTS = [8,14,20,12,8,18,26,14,10,20,12,8,14,22,16,10,8,12,18,14,10,6,12,16,10];

const AudioWaveform = ({ progress = 0.32, isRecording = false }) => (
  <View style={wfStyles.container}>
    {WAVE_HEIGHTS.map((h, i) => {
      const filled = isRecording ? i % 3 === 0 : i / WAVE_HEIGHTS.length < progress;
      return (
        <View
          key={i}
          style={[
            wfStyles.bar,
            {
              height: h,
              backgroundColor: isRecording
                ? i % 2 === 0 ? theme.colors.warmOrange : theme.colors.dustyPink
                : filled ? theme.colors.warmOrange : theme.colors.dustyBlue,
            },
          ]}
        />
      );
    })}
  </View>
);

const wfStyles = StyleSheet.create({
  container: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    height: 30,
    marginHorizontal: 12,
  },
  bar: { width: 3, borderRadius: 2 },
});

// ── Tag Pill ──────────────────────────────────────────────────────────────────
const TagPill = ({ label, editable, onRemove }) => (
  <View style={styles.tagPill}>
    <Text style={styles.tagText}>{label}</Text>
    {editable && (
      <TouchableOpacity onPress={onRemove} hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}>
        <X size={12} color={theme.colors.textSecondary} strokeWidth={2.5} style={{ marginLeft: 4 }} />
      </TouchableOpacity>
    )}
  </View>
);

// ── Image Item ────────────────────────────────────────────────────────────────
const ImageItem = ({ item, editable, onDelete }) => (
  <View style={styles.imageWrap}>
    <Image source={{ uri: item.uri }} style={styles.entryImage} resizeMode="cover" />
    {editable && (
      <TouchableOpacity
        style={styles.imageDeleteBtn}
        onPress={() => onDelete(item.id)}
        activeOpacity={0.8}
      >
        <X size={14} color={theme.colors.white} strokeWidth={2.5} />
      </TouchableOpacity>
    )}
  </View>
);

// ── Voice Note Card ───────────────────────────────────────────────────────────
const VoiceNoteCard = ({ note, isPlaying, progress, onTogglePlay, editable, onDelete }) => (
  <View style={styles.audioCard}>
    <TouchableOpacity style={styles.audioPlayBtn} onPress={onTogglePlay}>
      {isPlaying
        ? <Pause size={16} color={theme.colors.white} fill={theme.colors.white} />
        : <Play size={16} color={theme.colors.white} fill={theme.colors.white} />}
    </TouchableOpacity>

    <AudioWaveform progress={isPlaying ? progress : 0} />

    <Text style={styles.audioDuration}>{note.duration}</Text>

    {editable && (
      <TouchableOpacity
        style={styles.audioDeleteBtn}
        onPress={() => onDelete(note.id)}
        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
      >
        <X size={14} color={theme.colors.danger} strokeWidth={2.5} />
      </TouchableOpacity>
    )}
  </View>
);

// ── Recording Card ────────────────────────────────────────────────────────────
const RecordingCard = ({ duration, onStop }) => (
  <View style={[styles.audioCard, styles.audioCardRecording]}>
    <TouchableOpacity
      style={[styles.audioPlayBtn, { backgroundColor: theme.colors.danger }]}
      onPress={onStop}
    >
      <StopCircle size={18} color={theme.colors.white} />
    </TouchableOpacity>
    <AudioWaveform isRecording />
    <Text style={[styles.audioDuration, { color: theme.colors.danger }]}>
      {duration || "\u25CF REC"}
    </Text>
  </View>
);

// ── Format seconds to mm:ss ──────────────────────────────────────────────────
const fmtDuration = (ms) => {
  const totalSec = Math.round((ms ?? 0) / 1000);
  const m = String(Math.floor(totalSec / 60)).padStart(2, "0");
  const s = String(totalSec % 60).padStart(2, "0");
  return `${m}:${s}`;
};

// ─────────────────────────────────────────────────────────────────────────────
// JOURNAL PAGE
// ─────────────────────────────────────────────────────────────────────────────
export default function JournalPage({ entry, onBack, onSave, onDelete: onDeleteProp }) {
  const data = entry ?? {};

  // ── Editable state ────────────────────────────────────────────────────────
  const [isEditing, setIsEditing]       = useState(!entry);
  const [title, setTitle]               = useState(data.title ?? "");
  const [bodyText, setBodyText]         = useState(
    data.bodyText
      ? data.bullets?.length
        ? `${data.bodyText}\n\n${data.bullets.map((b) => "\u2022 " + b).join("\n")}`
        : data.bodyText
      : data.bullets?.map((b) => "\u2022 " + b).join("\n") ?? ""
  );
  const [tags, setTags]                 = useState(data.tags ?? []);
  const [newTag, setNewTag]             = useState("");
  const [showTagInput, setShowTagInput] = useState(false);

  // Multiple images
  const [images, setImages] = useState(() => {
    if (data.images?.length) return data.images;
    if (data.imageUrl) return [{ id: "img0", uri: data.imageUrl }];
    return [];
  });

  // Multiple voice notes  { id, uri, duration (string "mm:ss"), durationMs (number) }
  const [voiceNotes, setVoiceNotes] = useState(() => {
    if (data.voiceNotes?.length) return data.voiceNotes;
    if (data.audioDuration) return [{ id: "vn0", duration: data.audioDuration, uri: null, durationMs: 0 }];
    return [];
  });

  const [isRecording, setIsRecording]   = useState(false);
  const [recordingDuration, setRecordingDuration] = useState("");
  const [playingId, setPlayingId]       = useState(null);
  const [playProgress, setPlayProgress] = useState(0);

  const bodyRef        = useRef(null);
  const nextImgId      = useRef(1);
  const nextVnId       = useRef(1);
  const recordingRef   = useRef(null);   // Audio.Recording instance
  const soundRef       = useRef(null);   // Audio.Sound instance
  const playingIdRef   = useRef(null);

  // Keep ref in sync
  useEffect(() => { playingIdRef.current = playingId; }, [playingId]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      soundRef.current?.unloadAsync().catch(() => {});
      recordingRef.current?.stopAndUnloadAsync().catch(() => {});
    };
  }, []);

  // ── Audio helpers ─────────────────────────────────────────────────────────
  const startRecording = useCallback(async () => {
    try {
      const perm = await Audio.requestPermissionsAsync();
      if (!perm.granted) {
        Alert.alert("Permission required", "Microphone access is needed to record voice notes.");
        return;
      }
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
      });
      // Stop any playback
      if (soundRef.current) {
        await soundRef.current.stopAsync().catch(() => {});
        await soundRef.current.unloadAsync().catch(() => {});
        soundRef.current = null;
      }
      setPlayingId(null);
      setPlayProgress(0);

      const recording = new Audio.Recording();
      await recording.prepareToRecordAsync(Audio.RecordingOptionsPresets.HIGH_QUALITY);
      recording.setOnRecordingStatusUpdate((status) => {
        if (status.isRecording) {
          setRecordingDuration(fmtDuration(status.durationMillis));
        }
      });
      await recording.startAsync();
      recordingRef.current = recording;
      setIsRecording(true);
      setRecordingDuration("00:00");
    } catch (e) {
      console.warn("startRecording error:", e);
      Alert.alert("Error", "Could not start recording.");
    }
  }, []);

  const stopRecording = useCallback(async () => {
    try {
      const recording = recordingRef.current;
      if (!recording) return;
      await recording.stopAndUnloadAsync();
      await Audio.setAudioModeAsync({ allowsRecordingIOS: false });

      const uri = recording.getURI();
      const status = await recording.getStatusAsync();
      const durationMs = status.durationMillis ?? 0;
      const duration = fmtDuration(durationMs);

      recordingRef.current = null;
      setIsRecording(false);
      setRecordingDuration("");

      if (uri) {
        setVoiceNotes((p) => [
          ...p,
          { id: `vn${nextVnId.current}`, uri, duration, durationMs },
        ]);
        nextVnId.current += 1;
      }
    } catch (e) {
      console.warn("stopRecording error:", e);
      setIsRecording(false);
    }
  }, []);

  const togglePlay = useCallback(async (note) => {
    try {
      // If already playing this note → stop
      if (playingIdRef.current === note.id) {
        if (soundRef.current) {
          await soundRef.current.stopAsync();
          await soundRef.current.unloadAsync();
          soundRef.current = null;
        }
        setPlayingId(null);
        setPlayProgress(0);
        return;
      }

      // Stop previous
      if (soundRef.current) {
        await soundRef.current.stopAsync().catch(() => {});
        await soundRef.current.unloadAsync().catch(() => {});
        soundRef.current = null;
      }

      if (!note.uri) {
        // Legacy notes with no URI — just toggle visual
        setPlayingId(note.id);
        setPlayProgress(0);
        return;
      }

      await Audio.setAudioModeAsync({
        allowsRecordingIOS: false,
        playsInSilentModeIOS: true,
      });

      const { sound } = await Audio.Sound.createAsync(
        { uri: note.uri },
        { shouldPlay: true },
        (status) => {
          if (status.isLoaded) {
            if (status.durationMillis > 0) {
              setPlayProgress(status.positionMillis / status.durationMillis);
            }
            if (status.didJustFinish) {
              sound.unloadAsync().catch(() => {});
              soundRef.current = null;
              setPlayingId(null);
              setPlayProgress(0);
            }
          }
        }
      );
      soundRef.current = sound;
      setPlayingId(note.id);
      setPlayProgress(0);
    } catch (e) {
      console.warn("togglePlay error:", e);
      setPlayingId(null);
    }
  }, []);

  const deleteVoiceNote = useCallback(async (id) => {
    // If playing this note, stop first
    if (playingIdRef.current === id && soundRef.current) {
      await soundRef.current.stopAsync().catch(() => {});
      await soundRef.current.unloadAsync().catch(() => {});
      soundRef.current = null;
      setPlayingId(null);
    }
    setVoiceNotes((p) => p.filter((vn) => vn.id !== id));
  }, []);

  // ── Image helpers ─────────────────────────────────────────────────────────
  const addImage = useCallback(async () => {
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        Alert.alert("Permission required", "Photo library access is needed to add images.");
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        quality: 0.8,
        allowsMultipleSelection: true,
      });
      if (!result.canceled && result.assets?.length) {
        const newImages = result.assets.map((a) => ({
          id: `img${nextImgId.current++}`,
          uri: a.uri,
        }));
        setImages((p) => [...p, ...newImages]);
      }
    } catch (e) {
      console.warn("addImage error:", e);
    }
  }, []);

  const deleteImage = useCallback((id) => {
    setImages((p) => p.filter((img) => img.id !== id));
  }, []);

  // ── Save / Cancel / Delete ────────────────────────────────────────────────
  const handleSave = useCallback(() => {
    const updated = {
      ...data,
      title,
      bodyText: bodyText.replace(/^\u2022 .+$/gm, "").trim(),
      bullets: bodyText.match(/^\u2022 (.+)$/gm)?.map((l) => l.replace(/^\u2022 /, "")) ?? [],
      tags,
      imageUrl: images[0]?.uri ?? null,
      images,
      audioDuration: voiceNotes[0]?.duration ?? null,
      voiceNotes,
    };
    onSave?.(updated);
    setIsEditing(false);
  }, [title, bodyText, tags, images, voiceNotes, data, onSave]);

  const handleDelete = useCallback(() => {
    Alert.alert(
      "Delete Entry",
      "Are you sure you want to delete this entry? This cannot be undone.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: () => {
            onDeleteProp?.(data);
            onBack?.();
          },
        },
      ]
    );
  }, [onBack, onDeleteProp, data]);

  const handleCancelEdit = useCallback(() => {
    setTitle(data.title ?? "");
    setBodyText(
      data.bodyText
        ? data.bullets?.length
          ? `${data.bodyText}\n\n${data.bullets.map((b) => "\u2022 " + b).join("\n")}`
          : data.bodyText
        : data.bullets?.map((b) => "\u2022 " + b).join("\n") ?? ""
    );
    setTags(data.tags ?? []);
    setImages(
      data.images?.length
        ? data.images
        : data.imageUrl ? [{ id: "img0", uri: data.imageUrl }] : []
    );
    setVoiceNotes(
      data.voiceNotes?.length
        ? data.voiceNotes
        : data.audioDuration ? [{ id: "vn0", duration: data.audioDuration, uri: null, durationMs: 0 }] : []
    );
    setIsEditing(false);
    setIsRecording(false);
  }, [data]);

  // Tags
  const addTag = useCallback(() => {
    const t = newTag.trim();
    if (t && !tags.includes(t)) setTags((p) => [...p, t]);
    setNewTag("");
    setShowTagInput(false);
  }, [newTag, tags]);

  const removeTag = useCallback((label) => {
    setTags((p) => p.filter((t) => t !== label));
  }, []);

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      keyboardVerticalOffset={0}
    >
      <StatusBar barStyle="dark-content" backgroundColor={theme.colors.background} />

      {/* ── HEADER ── */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.iconBtn} onPress={onBack} activeOpacity={0.75}>
          <ChevronLeft size={22} color={theme.colors.textPrimary} strokeWidth={2.5} />
        </TouchableOpacity>

        <Text style={styles.headerDate} numberOfLines={1}>
          {data.date ?? "New Entry"}
        </Text>

        <View style={styles.headerRight}>
          {isEditing ? (
            <>
              <TouchableOpacity
                style={[styles.iconBtn, styles.iconBtnGhost]}
                onPress={handleCancelEdit}
                activeOpacity={0.75}
              >
                <X size={18} color={theme.colors.textSecondary} strokeWidth={2.5} />
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.iconBtn, styles.iconBtnDark]}
                onPress={handleSave}
                activeOpacity={0.75}
              >
                <Check size={18} color={theme.colors.white} strokeWidth={2.5} />
              </TouchableOpacity>
            </>
          ) : (
            <>
              <TouchableOpacity
                style={styles.iconBtn}
                onPress={() => setIsEditing(true)}
                activeOpacity={0.75}
              >
                <Edit2 size={18} color={theme.colors.textSecondary} />
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.iconBtn, styles.iconBtnDanger]}
                onPress={handleDelete}
                activeOpacity={0.75}
              >
                <Trash2 size={18} color={theme.colors.danger} />
              </TouchableOpacity>
            </>
          )}
        </View>
      </View>

      {/* ── CONTENT ── */}
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* TITLE */}
        <View style={styles.titleSection}>
          {isEditing ? (
            <TextInput
              style={styles.titleInput}
              value={title}
              onChangeText={setTitle}
              placeholder="Entry title\u2026"
              placeholderTextColor={theme.colors.secondary}
              multiline
              returnKeyType="next"
              onSubmitEditing={() => bodyRef.current?.focus()}
            />
          ) : (
            <Text style={styles.titleText}>{title || "Untitled"}</Text>
          )}
          {data.time && (
            <View style={styles.timeBadge}>
              <Text style={styles.timeBadgeText}>{data.time}</Text>
            </View>
          )}
        </View>

        {/* TAGS */}
        <View style={styles.tagsRow}>
          {tags.map((t) => (
            <TagPill key={t} label={t} editable={isEditing} onRemove={() => removeTag(t)} />
          ))}
          {isEditing && !showTagInput && (
            <TouchableOpacity style={styles.addTagBtn} onPress={() => setShowTagInput(true)}>
              <Plus size={12} color={theme.colors.accent} strokeWidth={2.5} />
              <Text style={styles.addTagText}>Tag</Text>
            </TouchableOpacity>
          )}
          {isEditing && showTagInput && (
            <View style={styles.tagInputWrap}>
              <TextInput
                style={styles.tagInput}
                value={newTag}
                onChangeText={setNewTag}
                placeholder="New tag\u2026"
                placeholderTextColor={theme.colors.secondary}
                autoFocus
                returnKeyType="done"
                onSubmitEditing={addTag}
                onBlur={() => { if (!newTag.trim()) setShowTagInput(false); }}
              />
              <TouchableOpacity onPress={addTag}>
                <Check size={16} color={theme.colors.accent} />
              </TouchableOpacity>
            </View>
          )}
        </View>

        {/* ── IMAGES ── */}
        {(images.length > 0 || isEditing) && (
          <View style={styles.sectionBlock}>
            {images.length > 0 && (
              <View style={styles.imagesGrid}>
                {images.map((img) => (
                  <ImageItem
                    key={img.id}
                    item={img}
                    editable={isEditing}
                    onDelete={deleteImage}
                  />
                ))}
              </View>
            )}
            {isEditing && (
              <TouchableOpacity style={styles.addMediaBtn} onPress={addImage} activeOpacity={0.8}>
                <Camera size={20} color={theme.colors.accent} />
                <Text style={styles.addMediaText}>Add Photo</Text>
              </TouchableOpacity>
            )}
          </View>
        )}

        {/* ── VOICE NOTES ── */}
        {(voiceNotes.length > 0 || isRecording || isEditing) && (
          <View style={styles.sectionBlock}>
            {voiceNotes.map((note) => (
              <VoiceNoteCard
                key={note.id}
                note={note}
                isPlaying={playingId === note.id}
                progress={playingId === note.id ? playProgress : 0}
                onTogglePlay={() => togglePlay(note)}
                editable={isEditing}
                onDelete={deleteVoiceNote}
              />
            ))}

            {isRecording && <RecordingCard duration={recordingDuration} onStop={stopRecording} />}

            {isEditing && !isRecording && (
              <TouchableOpacity style={styles.addMediaBtn} onPress={startRecording} activeOpacity={0.8}>
                <Mic size={20} color={theme.colors.accent} />
                <Text style={styles.addMediaText}>Record Voice Note</Text>
              </TouchableOpacity>
            )}
          </View>
        )}

        {/* DIVIDER */}
        <View style={styles.divider} />

        {/* BODY TEXT */}
        <View style={styles.bodyBlock}>
          {isEditing ? (
            <TextInput
              ref={bodyRef}
              style={styles.bodyInput}
              value={bodyText}
              onChangeText={setBodyText}
              placeholder={"Write your thoughts here\u2026\n\n\u2022 Use \u2022 to start a bullet"}
              placeholderTextColor={theme.colors.secondary}
              multiline
              textAlignVertical="top"
            />
          ) : bodyText ? (
            bodyText.split("\n").map((line, i) => {
              const isBullet = line.startsWith("\u2022 ");
              return (
                <View key={i} style={isBullet ? styles.bulletItem : null}>
                  {isBullet ? (
                    <>
                      <View style={styles.bulletDot} />
                      <Text style={styles.bulletText}>{line.replace(/^\u2022 /, "")}</Text>
                    </>
                  ) : line.trim() ? (
                    <Text style={styles.bodyParagraph}>{line}</Text>
                  ) : (
                    <View style={{ height: 12 }} />
                  )}
                </View>
              );
            })
          ) : (
            <Text style={styles.emptyBody}>No content yet. Tap \u270F\uFE0F to write.</Text>
          )}
        </View>

        <View style={{ height: 60 }} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.colors.background },

  header: {
    paddingTop: Platform.OS === "android" ? StatusBar.currentHeight + 12 : 56,
    paddingHorizontal: 16,
    paddingBottom: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.borderLight,
    backgroundColor: theme.colors.background,
  },
  headerDate: {
    flex: 1,
    fontSize: 14,
    fontWeight: "600",
    color: theme.colors.accent,
    letterSpacing: 0.3,
    textAlign: "center",
  },
  headerRight: { flexDirection: "row", gap: 8 },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: theme.colors.surface,
    justifyContent: "center",
    alignItems: "center",
    shadowColor: theme.colors.black,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
  },
  iconBtnGhost:  { backgroundColor: theme.colors.transparent, shadowOpacity: 0, elevation: 0 },
  iconBtnDark:   { backgroundColor: theme.colors.textPrimary },
  iconBtnDanger: { backgroundColor: theme.colors.dangerBg },

  scroll: { flex: 1 },
  scrollContent: { paddingHorizontal: 24, paddingTop: 24 },

  titleSection: { marginBottom: 14, gap: 8 },
  titleText: {
    fontSize: 30,
    fontWeight: "800",
    color: theme.colors.textPrimary,
    letterSpacing: -0.8,
    lineHeight: 36,
    fontFamily: Platform.OS === "ios" ? "Georgia" : "serif",
  },
  titleInput: {
    fontSize: 30,
    fontWeight: "800",
    color: theme.colors.textPrimary,
    letterSpacing: -0.8,
    lineHeight: 36,
    fontFamily: Platform.OS === "ios" ? "Georgia" : "serif",
    minHeight: 44,
    padding: 0,
  },
  timeBadge: {
    alignSelf: "flex-start",
    backgroundColor: theme.colors.accentBg,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
  },
  timeBadgeText: { fontSize: 12, fontWeight: "700", color: theme.colors.accent },

  tagsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 20,
    alignItems: "center",
  },
  tagPill: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: theme.colors.surface,
    paddingVertical: 5,
    paddingHorizontal: 12,
    borderRadius: 20,
    shadowColor: theme.colors.black,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 1,
  },
  tagText: { fontSize: 12, color: theme.colors.textSecondary, fontWeight: "600" },
  addTagBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: theme.colors.accent,
    borderStyle: "dashed",
  },
  addTagText: { fontSize: 12, color: theme.colors.accent, fontWeight: "600" },
  tagInputWrap: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: theme.colors.surface,
    paddingVertical: 5,
    paddingHorizontal: 12,
    borderRadius: 20,
    gap: 8,
    shadowColor: theme.colors.black,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 2,
  },
  tagInput: { fontSize: 12, fontWeight: "600", color: theme.colors.textPrimary, minWidth: 70 },

  sectionBlock: { marginBottom: 16, gap: 10 },
  imagesGrid: { gap: 10 },
  imageWrap: { borderRadius: 16, overflow: "hidden", position: "relative" },
  entryImage: { width: "100%", height: 200, backgroundColor: theme.colors.surfaceMuted },
  imageDeleteBtn: {
    position: "absolute",
    top: 10,
    right: 10,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: "rgba(0,0,0,0.55)",
    justifyContent: "center",
    alignItems: "center",
  },

  addMediaBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    height: 52,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: theme.colors.border,
    borderStyle: "dashed",
    backgroundColor: "rgba(255,255,255,0.6)",
  },
  addMediaText: { fontSize: 14, fontWeight: "600", color: theme.colors.accent },

  audioCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: theme.colors.surface,
    borderRadius: 16,
    padding: 12,
    shadowColor: theme.colors.black,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  audioCardRecording: {
    borderWidth: 1.5,
    borderColor: theme.colors.dangerBg,
    backgroundColor: theme.colors.warningBg,
  },
  audioPlayBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: theme.colors.warning,
    justifyContent: "center",
    alignItems: "center",
    flexShrink: 0,
  },
  audioDuration: {
    fontSize: 13,
    fontWeight: "700",
    color: theme.colors.textSecondary,
    minWidth: 38,
    textAlign: "right",
  },
  audioDeleteBtn: {
    marginLeft: 10,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: theme.colors.dangerBg,
    justifyContent: "center",
    alignItems: "center",
    flexShrink: 0,
  },

  divider: { height: 1, backgroundColor: theme.colors.borderLight, marginBottom: 20 },

  bodyBlock: { paddingBottom: 16 },
  bodyParagraph: { fontSize: 16, lineHeight: 28, color: theme.colors.textPrimary, marginBottom: 4 },
  bodyInput: {
    fontSize: 16,
    lineHeight: 28,
    color: theme.colors.textPrimary,
    minHeight: 220,
    padding: 0,
    textAlignVertical: "top",
  },
  bulletItem: {
    flexDirection: "row",
    alignItems: "flex-start",
    marginBottom: 8,
    gap: 10,
  },
  bulletDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: theme.colors.accent,
    marginTop: 10,
    flexShrink: 0,
  },
  bulletText: { flex: 1, fontSize: 16, lineHeight: 28, color: theme.colors.textPrimary },
  emptyBody: { fontSize: 15, lineHeight: 26, color: theme.colors.secondary, fontStyle: "italic" },
});
