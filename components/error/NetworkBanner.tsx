import { Ionicons } from "@expo/vector-icons";
import { useNetInfo } from "@react-native-community/netinfo";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, Text, View } from "react-native";
import Animated, { FadeInDown, FadeOutDown } from "react-native-reanimated";

const ONLINE_VISIBLE_MS = 2500; // "আবার অনলাইনে" কতক্ষণ দেখাবে
const OFFLINE_COLOR = "#B91C1C";
const ONLINE_COLOR = "#009439";

interface Props {
  /** tab bar এর উচ্চতা, banner ঠিক এর উপরে লেগে থাকবে */
  bottomOffset: number;
}

/**
 * Internet না থাকলে tab bar এর সাথে লাগানো full width strip দেখায়।
 * pointerEvents none, তাই পেছনের tap আটকায় না।
 */
const NetworkBanner = ({ bottomOffset }: Props) => {
  const { t } = useTranslation();
  const { isConnected, isInternetReachable } = useNetInfo();

  const [showBackOnline, setShowBackOnline] = useState(false);
  const wasOffline = useRef(false);

  // শুরুতে null থাকে, তাই শুধু স্পষ্টভাবে false হলে offline ধরি
  const isOffline = isConnected === false || isInternetReachable === false;

  useEffect(() => {
    if (isOffline) {
      wasOffline.current = true;
      setShowBackOnline(false);
      return;
    }

    if (wasOffline.current) {
      wasOffline.current = false;
      setShowBackOnline(true);
      const timer = setTimeout(
        () => setShowBackOnline(false),
        ONLINE_VISIBLE_MS,
      );
      return () => clearTimeout(timer);
    }
  }, [isOffline]);

  const visible = isOffline || showBackOnline;
  const online = !isOffline;

  return (
    <View
      pointerEvents="none"
      style={[styles.wrapper, { bottom: bottomOffset }]}
    >
      {visible && (
        <Animated.View
          entering={FadeInDown.duration(220)}
          exiting={FadeOutDown.duration(180)}
          style={[
            styles.strip,
            { backgroundColor: online ? ONLINE_COLOR : OFFLINE_COLOR },
          ]}
        >
          <Ionicons
            name={online ? "wifi" : "cloud-offline-outline"}
            size={18}
            color="#fff"
          />
          <View style={styles.textBox}>
            <Text style={styles.title}>
              {online
                ? t("networkBanner.onlineTitle")
                : t("networkBanner.offlineTitle")}
            </Text>
            <Text style={styles.hint} numberOfLines={1}>
              {online
                ? t("networkBanner.onlineHint")
                : t("networkBanner.offlineHint")}
            </Text>
          </View>
        </Animated.View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    position: "absolute",
    left: 0,
    right: 0,
    zIndex: 50,
  },
  strip: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 7,
  },
  textBox: {
    flex: 1,
  },
  title: {
    color: "#fff",
    fontSize: 12,
    fontWeight: "700",
  },
  hint: {
    color: "rgba(255,255,255,0.85)",
    fontSize: 11,
  },
});

export default NetworkBanner;
