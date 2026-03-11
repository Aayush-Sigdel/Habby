import "expo-router/entry";
import { registerWidgetTaskHandler } from "react-native-android-widget";
import { androidWidgetTaskHandler } from "./widgets/android/widgetTaskHandler";

registerWidgetTaskHandler(androidWidgetTaskHandler);
