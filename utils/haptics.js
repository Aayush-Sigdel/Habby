import * as Haptics from "expo-haptics";

const run = (cb) => {
  try {
    const promise = cb();
    if (promise && typeof promise.catch === "function") {
      promise.catch(() => {});
    }
  } catch {}
};

export const haptics = {
  selection: () => run(() => Haptics.selectionAsync()),
  soft: () => run(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)),
  medium: () => run(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)),
  strong: () => run(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy)),
  success: () =>
    run(() =>
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success),
    ),
  warning: () =>
    run(() =>
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning),
    ),
  error: () =>
    run(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error)),
};
