import { createContext, useContext, type ReactNode } from 'react';
import {
  Alert,
  View,
  Text,
  TextInput,
  Pressable,
  ScrollView,
  Switch,
  StyleSheet,
  type ViewStyle,
  type StyleProp,
  type TextProps,
  type TextInputProps,
  type PressableProps,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { ArrowLeft, Check, ChevronRight, Plus, type LucideIcon } from '@/components/icons';
import { useFlow } from '@/store';
import type { Habit } from '@/domain/model';

export const ink = '#142F40',
  secondary = '#526B76',
  paper = '#F6F8F5',
  edge = '#E0E8E5',
  white = '#FFFFFF',
  danger = '#AC3941';
export const tones = {
  mint: ['#D6F4E5', '#08705B'],
  blue: ['#E0EFFF', '#2761A1'],
  peach: ['#FFE7D6', '#B45122'],
  lilac: ['#EEE6FF', '#7150AE'],
  pink: ['#FFE5EC', '#A23D60'],
  gold: ['#FFF2CB', '#935611'],
};
export const palettes = {
  Lagoon: ['#006F60', '#D4F4E7'],
  Iris: ['#6046A1', '#EFE9FA'],
  Berry: ['#A23D60', '#FFE5EC'],
  Ocean: ['#245D90', '#E0EFFF'],
};
export const FontsReady = createContext(false);
const nunito = {
  text: { fontFamily: 'Nunito_600SemiBold' },
  bold: { fontFamily: 'Nunito_700Bold' },
  heavy: { fontFamily: 'Nunito_800ExtraBold' },
  black: { fontFamily: 'Nunito_900Black' },
} as const;
const system = {
  text: { fontWeight: '500' },
  bold: { fontWeight: '700' },
  heavy: { fontWeight: '800' },
  black: { fontWeight: '900' },
} as const;
export function useTypeface(weight: keyof typeof nunito) {
  return useContext(FontsReady) ? nunito[weight] : system[weight];
}
export function useTheme() {
  const {
    data: { prefs },
  } = useFlow();
  const [action, tint] = palettes[prefs.accent];
  return { action, tint, radius: prefs.rounded ? 22 : 10, gap: prefs.compact ? 10 : 16 };
}
type Style = StyleProp<ViewStyle>;
export function Label({
  size = 16,
  color = ink,
  weight = 'bold',
  style,
  ...props
}: TextProps & { size?: number; color?: string; weight?: keyof typeof nunito }) {
  const typeface = useTypeface(weight);
  return (
    <Text
      {...props}
      style={[
        typeface,
        {
          fontSize: size,
          lineHeight: Math.ceil(size * (size > 25 ? 1.14 : 1.35)),
          color,
          letterSpacing: size > 25 ? -1.1 : size >= 18 ? -0.4 : 0,
          includeFontPadding: false,
        },
        style,
      ]}
    />
  );
}
export function Hint(props: TextProps) {
  return <Label size={14} color={secondary} weight="text" {...props} />;
}
export function Row({
  children,
  style,
  gap = 10,
  between = false,
}: {
  children: ReactNode;
  style?: Style;
  gap?: number;
  between?: boolean;
}) {
  return (
    <View style={[s.row, { gap, justifyContent: between ? 'space-between' : undefined }, style]}>
      {children}
    </View>
  );
}
export function Card({ children, style }: { children: ReactNode; style?: Style }) {
  const { radius, gap } = useTheme();
  return <View style={[s.card, { borderRadius: radius, padding: gap }, style]}>{children}</View>;
}
export function Tap({
  style,
  disabled,
  ...rest
}: Omit<PressableProps, 'style'> & { style?: Style }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      {...rest}
      style={({ pressed }) => [
        s.tap,
        style,
        disabled
          ? { opacity: 0.5 }
          : pressed
            ? { opacity: 0.7, transform: [{ scale: 0.98 }] }
            : undefined,
      ]}
    />
  );
}
type Trigger = { onPress: () => void; label: string; disabled?: boolean; style?: Style };
export function IconButton({
  icon: Icon,
  label,
  onPress,
  filled = false,
  style,
  disabled,
  color,
}: Trigger & { icon: LucideIcon; filled?: boolean; color?: string }) {
  const { action } = useTheme();
  return (
    <Tap
      accessibilityLabel={label}
      onPress={onPress}
      disabled={disabled}
      style={[
        s.iconButton,
        { backgroundColor: filled ? action : white, borderWidth: filled ? 0 : 1 },
        style,
      ]}
    >
      <Icon color={color ?? (filled ? white : ink)} size={22} strokeWidth={2.1} />
    </Tap>
  );
}
export function Add({ onPress, label }: Trigger) {
  return <IconButton icon={Plus} label={label} onPress={onPress} filled />;
}
export function Button({
  label,
  onPress,
  disabled,
  icon: Icon,
  variant = 'primary',
  style,
}: Trigger & { icon?: LucideIcon; variant?: 'primary' | 'soft' | 'plain' | 'danger' | 'ink' }) {
  const { action, tint, radius } = useTheme();
  const bg = { primary: action, soft: tint, plain: 'transparent', danger: '#FFEBEB', ink }[variant];
  const color = { primary: white, soft: action, plain: action, danger, ink: white }[variant];
  return (
    <Tap
      disabled={disabled}
      accessibilityLabel={label}
      onPress={onPress}
      style={[s.button, { backgroundColor: bg, borderRadius: Math.min(radius, 18) }, style]}
    >
      {Icon && <Icon size={20} color={color} />}
      <Label size={16} weight="heavy" color={color} style={{ textAlign: 'center', flexShrink: 1 }}>
        {label}
      </Label>
    </Tap>
  );
}
export function Chip({
  label,
  onPress,
  selected,
  icon: Icon,
  style,
  disabled,
}: Trigger & { selected: boolean; icon?: LucideIcon }) {
  const { action } = useTheme();
  const color = selected ? white : ink;
  return (
    <Tap
      accessibilityLabel={label}
      accessibilityState={{ selected, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[
        s.chip,
        { backgroundColor: selected ? action : white, borderColor: selected ? action : edge },
        style,
      ]}
    >
      {Icon && <Icon size={16} color={color} />}
      <Label size={14} color={color} weight="heavy" style={{ textAlign: 'center', flexShrink: 1 }}>
        {label}
      </Label>
    </Tap>
  );
}
export function Field({ label, style, ...rest }: TextInputProps & { label: string }) {
  const typeface = useTypeface('bold');
  return (
    <View style={{ gap: 7 }}>
      <Label size={15} weight="heavy">
        {label}
      </Label>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor="#687C84"
        selectionColor="#68D8BB"
        maxLength={120}
        {...rest}
        style={[s.field, typeface, style]}
      />
    </View>
  );
}
export function Toggle({
  label,
  detail,
  value,
  onValueChange,
}: {
  label: string;
  detail?: string;
  value: boolean;
  onValueChange: (v: boolean) => void;
}) {
  const { action } = useTheme();
  const toggle = () => onValueChange(!value);
  // The row owns the gesture and accessibility focus. The switch is visual only.
  return (
    <Tap
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityHint={detail}
      aria-checked={value}
      style={{ minHeight: 52 }}
      onPress={toggle}
      onKeyDown={
        process.env.EXPO_OS === 'web'
          ? (event) => {
              // React Native Web handles Enter for switches but reserves Space for buttons.
              if (event.nativeEvent.key !== ' ') return;
              event.preventDefault();
              if (!event.nativeEvent.repeat) toggle();
            }
          : undefined
      }
    >
      <View aria-hidden style={[s.row, { gap: 10, pointerEvents: 'none' }]}>
        <View style={s.flex}>
          <Label>{label}</Label>
          {detail && <Hint>{detail}</Hint>}
        </View>
        <Switch
          focusable={false}
          disabled={process.env.EXPO_OS === 'web'}
          value={value}
          trackColor={{ false: '#BCCBCB', true: action }}
          thumbColor={white}
        />
      </View>
    </Tap>
  );
}
export function LinkRow({
  label,
  detail,
  icon: Icon,
  onPress,
  tone = 'mint',
  style,
}: Trigger & { detail?: string; icon: LucideIcon; tone?: Habit['tone'] }) {
  return (
    <Tap onPress={onPress} style={[s.row, { gap: 12, paddingVertical: 9 }, style]}>
      <Badge tone={tone} icon={Icon} size={42} />
      <View style={s.flex}>
        <Label weight="heavy">{label}</Label>
        {detail && <Hint>{detail}</Hint>}
      </View>
      <ChevronRight size={18} color={secondary} />
    </Tap>
  );
}
export function Badge({
  tone,
  icon: Icon,
  size = 46,
}: {
  tone: Habit['tone'];
  icon: LucideIcon;
  size?: number;
}) {
  const [bg, c] = tones[tone];
  return (
    <View
      style={[
        s.center,
        { backgroundColor: bg, width: size, height: size, borderRadius: Math.round(size * 0.36) },
      ]}
    >
      <Icon size={Math.round(size * 0.5)} color={c} strokeWidth={2.1} />
    </View>
  );
}
export function CheckButton({
  label,
  checked,
  onPress,
}: {
  label: string;
  checked: boolean;
  onPress: () => void;
}) {
  const { action } = useTheme();
  return (
    <Tap
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      accessibilityLabel={label}
      onPress={onPress}
      style={[s.center, { minWidth: 48 }]}
    >
      <View
        style={[
          s.center,
          {
            width: 34,
            height: 34,
            borderWidth: 2,
            borderRadius: 18,
            borderColor: checked ? action : '#638480',
            backgroundColor: checked ? action : white,
          },
        ]}
      >
        {checked && <Check color={white} size={20} strokeWidth={3} />}
      </View>
    </Tap>
  );
}
export function Title({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <Row between gap={6}>
      <Label accessibilityRole="header" size={21} weight="black" style={s.flex}>
        {children}
      </Label>
      {action}
    </Row>
  );
}
export function back() {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}
export function Header({
  title,
  subtitle,
  actions,
  goBack = false,
}: {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  goBack?: boolean;
}) {
  return (
    <Row style={{ paddingVertical: 6, minHeight: 64 }} gap={10}>
      {goBack && <IconButton label="Back" icon={ArrowLeft} onPress={back} />}
      <View style={s.flex}>
        <Label accessibilityRole="header" size={goBack ? 25 : 32} weight="black">
          {title}
        </Label>
        {subtitle && <Hint>{subtitle}</Hint>}
      </View>
      {actions}
    </Row>
  );
}
export function Screen({
  children,
  tab,
  style,
  footer,
  top,
}: {
  children: ReactNode;
  tab?: boolean;
  style?: Style;
  footer?: ReactNode;
  top?: ReactNode;
}) {
  const safe = useSafeAreaInsets();
  return (
    <View style={[s.page, { paddingTop: safe.top + 6, paddingBottom: tab ? 0 : safe.bottom }]}>
      {top && <View style={s.gutter}>{top}</View>}
      <ScrollView
        contentContainerStyle={[s.gutter, { paddingBottom: 36, gap: 18 }, style]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        {children}
      </ScrollView>
      {footer && <View style={[s.gutter, { paddingVertical: 10 }]}>{footer}</View>}
    </View>
  );
}
export function Confirm(title: string, body: string, action: string, run: () => void) {
  if (process.env.EXPO_OS === 'web') {
    if (window.confirm(body)) run();
    return;
  }
  Alert.alert(title, body, [
    { text: 'Cancel', style: 'cancel' },
    { text: action, style: 'destructive', onPress: run },
  ]);
}
export function Toast({ tab = false }: { tab?: boolean }) {
  const { notice, hideNotice, change } = useFlow();
  const safe = useSafeAreaInsets();
  if (!notice) return null;
  const undo = notice.undo;
  return (
    <View
      pointerEvents="box-none"
      style={{ position: 'absolute', bottom: (tab ? 82 : 14) + safe.bottom, left: 16, right: 16 }}
    >
      <Row
        style={{
          backgroundColor: ink,
          paddingLeft: 18,
          paddingRight: 12,
          paddingVertical: 3,
          borderRadius: 18,
          alignSelf: 'center',
          minHeight: 52,
          maxWidth: 520,
        }}
      >
        <Label color={white} size={15} style={{ flexShrink: 1 }}>
          {notice.title}
        </Label>
        <Tap
          onPress={() => {
            if (undo) change(undo);
            hideNotice();
          }}
          style={s.center}
        >
          <Label weight="black" color="#A6F1D0" style={{ paddingHorizontal: 8 }}>
            {undo ? 'Undo' : 'OK'}
          </Label>
        </Tap>
      </Row>
    </View>
  );
}
export const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: paper },
  gutter: { paddingHorizontal: 20, width: '100%', maxWidth: 660, alignSelf: 'center' },
  row: { flexDirection: 'row', alignItems: 'center' },
  wrap: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  center: { justifyContent: 'center', alignItems: 'center' },
  flex: { flex: 1 },
  stack: { gap: 12 },
  tap: { minHeight: 48, justifyContent: 'center' },
  iconButton: { borderRadius: 24, borderColor: edge, width: 48, alignItems: 'center' },
  card: { backgroundColor: white, borderWidth: 1, borderColor: edge, gap: 10 },
  button: {
    alignItems: 'center',
    minHeight: 54,
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 9,
    flexDirection: 'row',
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    gap: 6,
    borderWidth: 1,
    borderRadius: 18,
    alignItems: 'center',
    flexDirection: 'row',
  },
  field: {
    borderColor: '#CCDAD7',
    borderWidth: 1,
    borderRadius: 16,
    backgroundColor: white,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 17,
    color: ink,
    minHeight: 54,
  },
  line: { height: 1, backgroundColor: edge },
});
