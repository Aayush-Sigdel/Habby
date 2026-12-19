import { isRunningInExpoGo, requireOptionalNativeModule } from 'expo';
import type { Data } from '../domain/model';
import { createWidgetWriter, widgetSnapshot, type WidgetBridge } from '../domain/widget';

type NativeWidgets = WidgetBridge & { requestWidget?(): Promise<boolean> };
const bridge = isRunningInExpoGo()
  ? null
  : requireOptionalNativeModule<NativeWidgets>('FlowWidget');
const write = bridge && createWidgetWriter(bridge);

// Manual placement is still available on launchers without the pin prompt.
export const widgetsAvailable: boolean = bridge != null;

// Only call from a user gesture. True means the request reached the launcher.
export async function requestWidget(): Promise<boolean> {
  if (!bridge?.requestWidget) return false;
  try {
    return await bridge.requestWidget();
  } catch {
    return false;
  }
}

export async function publishWidget(data: Data, today: string): Promise<void> {
  if (write) await write(widgetSnapshot(data, today));
}

export async function clearWidget(): Promise<void> {
  if (write) await write(null);
}
