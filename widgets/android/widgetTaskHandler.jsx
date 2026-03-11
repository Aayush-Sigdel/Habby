import { loadHomeWidgetSnapshot } from "../../utils/homeWidgetSnapshot";
import { renderAndroidWidgetByName } from "./renderers";

export async function androidWidgetTaskHandler(props) {
  const { widgetInfo, widgetAction } = props;

  if (widgetAction === "WIDGET_DELETED") {
    return;
  }

  const snapshot = loadHomeWidgetSnapshot();
  const widget = renderAndroidWidgetByName(widgetInfo.widgetName, snapshot);
  props.renderWidget(widget);
}
