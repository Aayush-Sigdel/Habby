# Expo SDK 58. EnumConverter uses Class.getEnumConstants() and reads the
# non-static property by reflection. These four enums lack v2.Enumerable.
# Match the v2 consumer rules for them without keeping whole packages.
-keepclassmembers enum expo.modules.haptics.arguments.HapticType {
    public static **[] values();
    !static <fields>;
}
-keepclassmembers enum expo.modules.haptics.arguments.ImpactStyle {
    public static **[] values();
    !static <fields>;
}
-keepclassmembers enum expo.modules.haptics.arguments.NotificationType {
    public static **[] values();
    !static <fields>;
}
-keepclassmembers enum expo.modules.sqlite.SQLAction {
    public static **[] values();
    !static <fields>;
}
