import { requireNativeModule } from "expo-modules-core";

export type GenosWidgetPinModule = { requestPin(): boolean };
export default requireNativeModule<GenosWidgetPinModule>("GenosWidgetPin");
