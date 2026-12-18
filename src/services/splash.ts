import * as SplashScreen from 'expo-splash-screen';

// Android can lay out the tab navigator before it attaches the first screen.
// Wait for the actual content and one complete frame before removing Mango.
// Collapse simultaneous layout events, but allow a recreated activity to signal again.
let pending: Promise<void> | undefined;
export function showFirstScreen(): Promise<void> {
  pending ??= new Promise<void>((done) => {
    requestAnimationFrame(() => requestAnimationFrame(() => done()));
  })
    .then(() => SplashScreen.hideAsync())
    .catch(() => {})
    .finally(() => {
      pending = undefined;
    });
  return pending;
}
