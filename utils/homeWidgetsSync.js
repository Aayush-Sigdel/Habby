import { Platform } from "react-native";
import Constants from "expo-constants";
import { ANDROID_HOME_WIDGET_NAMES, renderAndroidWidgetByName } from "../widgets/android/renderers";

const isExpoGo = Constants.appOwnership === 'expo';

let requestWidgetUpdate;
if (Platform.OS === "android" && !isExpoGo) {
  try {
    ({ requestWidgetUpdate } = require("react-native-android-widget"));
  } catch {
    requestWidgetUpdate = null;
  }
}

let widgetExtensionModule;
if (Platform.OS === "ios" && !isExpoGo) {
  try {
    widgetExtensionModule = require("react-native-widget-extension/build/ReactNativeWidgetExtensionModule").default;
  } catch {
    widgetExtensionModule = null;
  }
}

const updateAndroidHomeWidgets = async (snapshot) => {
  if (!requestWidgetUpdate) return;

  try {
    await Promise.all(
      ANDROID_HOME_WIDGET_NAMES.map((widgetName) =>
        requestWidgetUpdate({
          widgetName,
          renderWidget: () => renderAndroidWidgetByName(widgetName, snapshot),
        }),
      ),
    );
  } catch (error) {
    console.warn("[Widgets] Failed to sync Android widget data. Likely running in Expo Go.", error.message || error);
  }
};

const updateIOSHomeWidgets = (snapshot) => {
  if (!widgetExtensionModule?.setHomeWidgetData) return;

  try {
    widgetExtensionModule.setHomeWidgetData(JSON.stringify(snapshot));
  } catch (error) {
    console.warn("[Widgets] Failed to sync iOS widget data", error);
  }
};

export const syncHomeWidgets = async (snapshot) => {
  if (Platform.OS === "android") {
    await updateAndroidHomeWidgets(snapshot);
    return;
  }

  if (Platform.OS === "ios") {
    updateIOSHomeWidgets(snapshot);
  }
};
