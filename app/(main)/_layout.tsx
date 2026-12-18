import { View } from 'react-native';
import { Tabs, Redirect, usePathname } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { House, CalendarCheck2, ListChecks, Timer } from '@/components/icons';
import { Toast, useTheme, useTypeface, secondary, edge, white, s } from '@/components/ui';
import { useFlow } from '@/store';
import { useMotion } from '@/components/Sprout';
export const unstable_settings = { anchor: 'home' };
const pages = [
  ['home', 'Today', House],
  ['habits', 'Habits', CalendarCheck2],
  ['tasks', 'Tasks', ListChecks],
  ['focus', 'Focus', Timer],
] as const;
export default function Main() {
  const { action, tint } = useTheme();
  const safe = useSafeAreaInsets();
  const motion = useMotion();
  const typeface = useTypeface('heavy');
  const {
    data: { session, prefs },
    notice,
  } = useFlow();
  const focusFeedback = usePathname() === '/focus' && notice && !notice.undo;
  if (!prefs.onboarded) return <Redirect href="/(onboarding)/welcome" />;
  return (
    <View style={s.flex}>
      <Tabs
        backBehavior="initialRoute"
        screenOptions={{
          headerShown: false,
          animation: motion ? 'fade' : 'none',
          tabBarActiveTintColor: action,
          tabBarInactiveTintColor: secondary,
          tabBarHideOnKeyboard: true,
          tabBarStyle: {
            height: 72 + safe.bottom,
            backgroundColor: white,
            paddingTop: 8,
            paddingBottom: safe.bottom + 6,
            borderTopWidth: 1,
            borderTopColor: edge,
            elevation: 0,
          },
          tabBarLabelStyle: { fontSize: 12, ...typeface, lineHeight: 19 },
          tabBarLabelPosition: 'below-icon',
        }}
      >
        {pages.map(([name, title, Icon]) => (
          <Tabs.Screen
            key={name}
            name={name}
            options={{
              title,
              tabBarIcon: ({ color, focused }) => (
                <View
                  style={[
                    s.center,
                    {
                      borderRadius: 20,
                      width: 56,
                      height: 32,
                      backgroundColor: focused ? tint : 'transparent',
                    },
                  ]}
                >
                  <Icon color={color} size={22} strokeWidth={focused ? 2.5 : 2} />
                  {name === 'focus' && session && (
                    <View
                      style={{
                        backgroundColor: action,
                        width: 7,
                        height: 7,
                        borderRadius: 5,
                        position: 'absolute',
                        right: 6,
                        top: 4,
                      }}
                    />
                  )}
                </View>
              ),
            }}
          />
        ))}
      </Tabs>
      {!focusFeedback && <Toast tab />}
    </View>
  );
}
