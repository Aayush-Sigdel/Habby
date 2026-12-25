import { useState, useRef, useCallback } from 'react';
import { useFocusEffect } from 'expo-router';
import { Alert, View, Modal, ScrollView, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import {
  Check,
  ChevronDown,
  ImagePlus,
  LockKeyhole,
  RotateCcw,
  Trash2,
  X,
  Star,
} from '@/components/icons';
import { useFlow } from '@/store';
import { configured } from '@/services/play';
import { useShop } from '@/services/purchases';
import { pickPhoto, removePhoto } from '@/services/device';
import { points } from '@/domain/habits';
import { activeScene, gallery, packs, unlocked, type PackId, type Scene } from '@/domain/catalog';
import { Backdrop } from '@/components/Scene';
import { SessionClock } from '@/components/SessionClock';
import { useMotion } from '@/components/Sprout';
import {
  back,
  Button,
  Confirm,
  Header,
  Hint,
  IconButton,
  Label,
  Row,
  Screen,
  Tap,
  Title,
  useTheme,
  s,
  white,
  ink,
} from '@/components/ui';
export default function Gallery() {
  const { data, change } = useFlow();
  const shop = useShop();
  const { action, radius, tint } = useTheme();
  const { top, bottom } = useSafeAreaInsets();
  const motion = useMotion();
  const current = activeScene(data, shop.owned);
  const { width, fontScale } = useWindowDimensions();
  const usableWidth = Math.min(width, 660) - 40;
  const [expanded, setExpanded] = useState<Partial<Record<PackId, boolean>>>({});
  const items = gallery(data);
  const collections = packs
    .map((pack) => ({ pack, scenes: items.filter((scene) => scene.pack === pack.id) }))
    .sort((a, b) => b.scenes.length - a.scenes.length);
  const [item, setItem] = useState<Scene>();
  const [artOnly, setArtOnly] = useState(false);
  function preview(scene?: Scene) {
    setArtOnly(false);
    setItem(scene);
  }
  const [importing, setImporting] = useState(false);
  const photoRequest = useRef<symbol | null>(null);
  useFocusEffect(
    useCallback(() => {
      setImporting(false);
      return () => {
        // A slow picker can finish after leaving this screen or clearing data.
        photoRequest.current = null;
      };
    }, []),
  );
  const pack = packs.find((p) => p.id === item?.pack);
  const price = pack ? shop.prices[pack.id] : undefined;
  const available = item && unlocked(item, data, shop.owned);
  const pending = pack && shop.pending.includes(pack.id);
  const group = (list: Scene[], compact = false) => (
    <View style={s.wrap}>
      {list.map((scene) => {
        const chosen = current.id === scene.id;
        const owns = unlocked(scene, data, shop.owned);
        return (
          <Tap
            key={scene.id}
            accessibilityLabel={'Preview ' + scene.title}
            accessibilityState={{ selected: chosen }}
            onPress={() => preview(scene)}
            style={{
              width: scene.pack
                ? usableWidth < 200 * fontScale
                  ? usableWidth
                  : Math.floor((usableWidth - 8) / 2)
                : Math.floor((usableWidth - 16) / 3),
              gap: 6,
              alignSelf: 'flex-start',
            }}
          >
            <View
              style={{
                aspectRatio: compact ? 1.5 : scene.pack ? 1 : 0.76,
                borderRadius: radius - 2,
                backgroundColor: ink,
                overflow: 'hidden',
                borderColor: action,
                borderWidth: chosen ? 3 : 0,
              }}
            >
              <Backdrop shade={false} scene={scene} small />
              {(chosen || !owns) && (
                <View
                  style={[
                    s.center,
                    {
                      position: 'absolute',
                      top: 7,
                      right: 7,
                      width: 26,
                      height: 26,
                      borderRadius: 15,
                      backgroundColor: chosen ? action : '#102C40BD',
                    },
                  ]}
                >
                  {chosen ? (
                    <Check color={white} size={16} />
                  ) : scene.earned ? (
                    <Star color={white} size={14} />
                  ) : (
                    <LockKeyhole color={white} size={14} />
                  )}
                </View>
              )}
            </View>
            <Label size={14} weight="heavy" style={{ textAlign: 'center' }}>
              {scene.title}
            </Label>
          </Tap>
        );
      })}
    </View>
  );
  async function upload() {
    if (photoRequest.current) return;
    const request = Symbol();
    photoRequest.current = request;
    setImporting(true);
    try {
      const photo = await pickPhoto();
      if (!photo) return;
      if (
        photoRequest.current !== request ||
        !change((d) => ({
          ...d,
          photos: [photo, ...d.photos],
          prefs: { ...d.prefs, scene: photo.id },
        }))
      ) {
        await removePhoto(photo).catch(() =>
          Alert.alert('Photo cleanup failed', 'Clear local data to remove leftover files.'),
        );
      }
    } finally {
      if (photoRequest.current === request) {
        photoRequest.current = null;
        setImporting(false);
      }
    }
  }
  function remove() {
    const target = data.photos.find((p) => p.id === item?.id);
    if (!target) return;
    Confirm(
      'Remove photo?',
      'This removes the Flow copy. The original stays in your photo library.',
      'Remove',
      async () => {
        if (
          change((d) => ({
            ...d,
            photos: d.photos.filter((p) => p.id !== target.id),
            prefs: { ...d.prefs, scene: d.prefs.scene === target.id ? 'meadow' : d.prefs.scene },
          }))
        ) {
          preview(undefined);
          try {
            await removePhoto(target);
          } catch {
            Alert.alert(
              'File cleanup failed',
              'The image is hidden. Clear local data to remove leftover files.',
            );
          }
        }
      },
    );
  }
  return (
    <Screen top={<Header title="Backgrounds" goBack />}>
      <Title>Essentials</Title>
      {group(items.filter((p) => !p.pack && !p.earned && !p.photo))}
      <Button
        label={importing ? 'Adding photo…' : 'Use my photo'}
        disabled={importing}
        variant="soft"
        icon={ImagePlus}
        onPress={upload}
      />
      {!!data.photos.length && group(items.filter((p) => !!p.photo))}
      <Title
        action={
          <Row gap={4}>
            <Star size={16} color={action} />
            <Label color={action}>{points(data)} pts</Label>
          </Row>
        }
      >
        Habit reward
      </Title>
      <Row>
        <View style={{ width: '32%' }}>
          <Tap
            onPress={() => preview(items.find((i) => i.id === 'blossom'))}
            accessibilityLabel="Preview Bloom"
            style={{ aspectRatio: 0.86, borderRadius: radius, overflow: 'hidden' }}
          >
            <Backdrop scene={items.find((i) => i.id === 'blossom')!} small shade={false} />
          </Tap>
        </View>
        <View style={s.flex}>
          <Label weight="heavy">Bloom</Label>
          <Hint>
            {points(data) >= 50
              ? 'Unlocked · Tap to preview.'
              : 'Unlock at 50 points. Each completed habit day counts for 10.'}
          </Hint>
        </View>
      </Row>
      <Title>Optional packs</Title>
      <Hint>
        {configured
          ? 'Preview any scene. A one-time purchase unlocks every background in the pack.'
          : 'Explore the extra scenes here. Every tracking feature is free.'}
      </Hint>
      {collections.map(({ pack: p, scenes }) => {
        const more = scenes.length > 2;
        const open = !!expanded[p.id];
        const toggle = open ? 'Show fewer scenes' : `Show all ${scenes.length} scenes`;
        return (
          <View key={p.id} style={{ gap: 10 }}>
            <Row between gap={6} style={{ flexWrap: 'wrap' }}>
              <Label size={18} weight="black" style={{ maxWidth: '100%' }}>
                {p.title}
              </Label>
              <Label size={14} color={action} style={{ maxWidth: '100%' }}>
                {shop.owned.includes(p.id)
                  ? 'Owned'
                  : shop.pending.includes(p.id)
                    ? 'Pending'
                    : (shop.prices[p.id] ?? (configured ? 'Price unavailable' : 'Preview only'))}
              </Label>
            </Row>
            {group(scenes.slice(0, 2), more)}
            {more && (
              <Tap
                accessibilityLabel={toggle + ' in ' + p.title}
                accessibilityState={{ expanded: open }}
                onPress={() => setExpanded((prev) => ({ ...prev, [p.id]: !prev[p.id] }))}
                style={[s.button, { backgroundColor: tint, borderRadius: Math.min(radius, 18) }]}
              >
                <Label
                  size={15}
                  weight="heavy"
                  color={action}
                  style={{ flexShrink: 1, textAlign: 'center' }}
                >
                  {toggle}
                </Label>
                <ChevronDown
                  size={18}
                  color={action}
                  style={{ transform: [{ rotate: open ? '180deg' : '0deg' }] }}
                />
              </Tap>
            )}
            {open && group(scenes.slice(2), true)}
          </View>
        );
      })}
      {configured && (
        <Button
          label="Restore purchases"
          icon={RotateCcw}
          disabled={shop.busy}
          onPress={shop.restore}
          variant="plain"
        />
      )}
      {item && (
        <Modal
          visible
          animationType={motion ? 'fade' : 'none'}
          onRequestClose={() => (artOnly ? setArtOnly(false) : preview(undefined))}
          statusBarTranslucent
        >
          <StatusBar style="light" />
          <Backdrop scene={item} shade={!artOnly} />
          <ScrollView
            contentContainerStyle={[
              s.gutter,
              { flexGrow: 1, paddingTop: top + 12, paddingBottom: bottom + 22 },
            ]}
          >
            <Row between>
              <IconButton label="Close preview" icon={X} onPress={() => preview(undefined)} />
              {item.credit && (
                <Button
                  label={artOnly ? 'Show timer' : 'View artwork'}
                  onPress={() => setArtOnly(!artOnly)}
                  variant="ink"
                  style={{ flexShrink: 1 }}
                />
              )}
              {!!item.photo && <IconButton label="Remove photo" icon={Trash2} onPress={remove} />}
            </Row>
            {!artOnly && (
              <>
                <View style={[s.center, { flex: 1, paddingTop: 44, minHeight: 240 }]}>
                  <Label color={white} weight="heavy" size={18}>
                    {item.title}
                  </Label>
                  <SessionClock minutes={25} size={80} color={white} />
                </View>
                <View style={{ flex: 0.65 }} />
                <View
                  style={{
                    padding: 18,
                    gap: 10,
                    backgroundColor: '#FFFFFFF5',
                    borderRadius: radius,
                  }}
                >
                  <Label size={20} weight="black">
                    {pack ? pack.title + ' pack' : item.title}
                  </Label>
                  {item.credit && <Hint>Art by {item.credit}</Hint>}
                  {pack && (
                    <Hint>
                      {pack.description}
                      {available
                        ? ' Owned.'
                        : price
                          ? ' One-time purchase.'
                          : configured
                            ? ' Reconnect to Google Play and check again.'
                            : ' Purchases unavailable in this build.'}
                    </Hint>
                  )}
                  {available ? (
                    <Button
                      label="Use background"
                      onPress={() => {
                        if (change((d) => ({ ...d, prefs: { ...d.prefs, scene: item.id } }))) {
                          preview(undefined);
                          back();
                        }
                      }}
                    />
                  ) : pack ? (
                    <Button
                      label={
                        pending
                          ? 'Payment pending'
                          : price
                            ? 'Buy pack · ' + price
                            : 'Close preview'
                      }
                      disabled={!!pending || shop.busy}
                      onPress={() => (price ? shop.buy(pack.id) : preview(undefined))}
                    />
                  ) : (
                    <Hint>Complete more habits to unlock this scene for free.</Hint>
                  )}
                </View>
              </>
            )}
          </ScrollView>
        </Modal>
      )}
    </Screen>
  );
}
