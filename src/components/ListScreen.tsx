import type { ReactElement, ReactNode } from 'react';
import { FlatList, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { s } from './ui';
import { showFirstScreen } from '@/services/splash';

// Keep a small window around the viewport. A weekly habit row contains seven
// controls, so mounting an entire archive in a ScrollView scales poorly.
type Props<T extends { id: string }> = {
  items: T[];
  render: (item: T, index: number) => ReactElement;
  header: ReactElement;
  footer?: ReactElement;
  top?: ReactNode;
  tab?: boolean;
  dayGrid?: boolean;
  gap?: number;
};
// Keep text inside a comfortable gutter even when dates use the full width.
export const dayPadding = (width: number) => Math.min(12, Math.max(0, (372 - width) / 2));
const itemKey = (item: { id: string }) => item.id;
export function ListScreen<T extends { id: string }>({
  items,
  render,
  header,
  footer,
  top,
  tab,
  dayGrid,
  gap = 12,
}: Props<T>) {
  const safe = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  // Keep a full week visible. Give dates 48 dp each where possible and
  // at least 44 dp on 320 dp phones, including the card border.
  const inset = dayGrid ? Math.min(20, Math.max(4, (width - 340) / 2)) : 20;
  return (
    <View style={[s.page, { paddingTop: safe.top + 6, paddingBottom: tab ? 0 : safe.bottom }]}>
      {top && <View style={s.gutter}>{top}</View>}
      <FlatList
        onLayout={tab ? showFirstScreen : undefined}
        data={items}
        keyExtractor={itemKey}
        renderItem={({ item, index }) =>
          gap ? <View style={{ paddingTop: gap }}>{render(item, index)}</View> : render(item, index)
        }
        ListHeaderComponent={header}
        ListFooterComponent={footer}
        initialNumToRender={8}
        maxToRenderPerBatch={8}
        windowSize={5}
        contentContainerStyle={[s.gutter, { paddingHorizontal: inset, paddingBottom: 36 }]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      />
    </View>
  );
}
