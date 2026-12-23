import Constants from "expo-constants";
import * as Crypto from "expo-crypto";
import * as Device from "expo-device";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

let cached: Promise<Record<string, string>> | null = null;

const build = async (): Promise<Record<string, string>> => {
  if (Platform.OS === "web") return {};

  let deviceId = await SecureStore.getItemAsync("deviceId");
  if (!deviceId) {
    deviceId = Crypto.randomUUID();
    await SecureStore.setItemAsync("deviceId", deviceId);
  }

  return {
    "x-device-id": deviceId,
    "x-device-name": encodeURIComponent(
      Device.deviceName || Device.modelName || "Unknown device",
    ),
    "x-platform": Platform.OS,
    "x-os-version": `${Device.osName ?? ""} ${Device.osVersion ?? ""}`.trim(),
    "x-app-version": Constants.expoConfig?.version ?? "",
  };
};

export const getDeviceHeaders = () => {
  if (!cached) {
    cached = build().catch(() => {
      cached = null;
      return {};
    });
  }
  return cached;
};
