import { Platform } from "react-native";

// bottom sheet এর জন্য iOS এ নিচের সর্বোচ্চ জায়গা
const IOS_MAX_BOTTOM = 12;

// tab bar এর জন্য iOS এ নিচের padding (বাড়াতে/কমাতে এখানে বদলান)
const IOS_TAB_BOTTOM = 22;

export const getBottomSafe = (inset: number) =>
  Platform.OS === "ios" ? Math.min(inset, IOS_MAX_BOTTOM) : inset;

export const getTabBarBottom = (inset: number) =>
  Platform.OS === "ios" ? Math.min(Math.max(inset, 8), IOS_TAB_BOTTOM) : inset;

// safe area বাদে tab bar এর উচ্চতা
export const TAB_BAR_CONTENT_HEIGHT = Platform.OS === "ios" ? 58 : 70;
