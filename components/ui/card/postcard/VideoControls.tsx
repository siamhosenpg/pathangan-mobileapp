import { toggleMute } from "@/redux/features/video/videoSlice";
import type { RootState } from "@/redux/store";
import { Ionicons } from "@expo/vector-icons";
import { memo, ReactNode, useEffect, useRef } from "react";
import {
  ActivityIndicator,
  Animated,
  Platform,
  Pressable,
  StatusBar,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from "react-native";
import { useDispatch, useSelector } from "react-redux";

interface Props {
  visible: boolean;
  isPlaying: boolean;
  isBuffering: boolean;
  isSeeking: boolean;
  progress: number; // 0..1
  buffered: number; // 0..1
  currentTime: number;
  duration: number;
  isLandscape: boolean;
  containerW: number;
  containerH: number;
  onPlayPause: () => void;
  onClose: () => void;
  onRotate: () => void;
  onSeekForward: () => void;
  onSeekBackward: () => void;
  progressPanHandlers: any;
}

// ───────────── Layout হিসাব (parent ও এখান থেকে নেয়) ─────────────
// landscape এ notch এড়াতে পাশে বেশি জায়গা
const getSideMargin = (isLandscape: boolean) => (isLandscape ? 44 : 20);

// progress bar এর আসল track width: parent এই মান দিয়ে drag এর হিসাব করে
export const getTrackWidth = (containerW: number, isLandscape: boolean) =>
  containerW - getSideMargin(isLandscape) * 2;

const PORTRAIT_TOP =
  Platform.OS === "ios" ? 54 : (StatusBar.currentHeight ?? 24) + 10;

// উপরের সব গোল বাটনের একই সাইজ
const TOP_BUTTON_SIZE = 44;

const formatTime = (value: number) => {
  const seconds = Number.isFinite(value) && value > 0 ? value : 0;
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  const ss = s.toString().padStart(2, "0");
  if (h > 0) return `${h}:${m.toString().padStart(2, "0")}:${ss}`;
  return `${m}:${ss}`;
};

type IconName = React.ComponentProps<typeof Ionicons>["name"];

// ───────────── Glass surface (blur ছাড়া: হালকা কালো + বর্ডার) ─────────────
export const GlassView = ({
  style,
  radius = 20,
  bgOpacity = 0.45,
  borderOpacity = 0.18,
  children,
}: {
  style?: ViewStyle;
  radius?: number;
  bgOpacity?: number;
  borderOpacity?: number;
  children?: ReactNode;
}) => (
  <View
    style={[
      {
        overflow: "hidden",
        borderRadius: radius,
        borderWidth: 1,
        borderColor: `rgba(255,255,255,${borderOpacity})`,
        backgroundColor: `rgba(20,20,20,${bgOpacity})`,
      },
      style,
    ]}
  >
    {children}
  </View>
);

// ───────────── Round glass বাটন ─────────────
const GlassButton = ({
  icon,
  onPress,
  size = TOP_BUTTON_SIZE,
  iconSize = 21,
}: {
  icon: IconName;
  onPress: () => void;
  size?: number;
  iconSize?: number;
}) => (
  <Pressable onPress={onPress} hitSlop={10}>
    {({ pressed }) => (
      <GlassView
        radius={size / 2}
        style={{
          width: size,
          height: size,
          alignItems: "center",
          justifyContent: "center",
          transform: [{ scale: pressed ? 0.93 : 1 }],
        }}
      >
        {pressed && (
          <View
            pointerEvents="none"
            style={[
              StyleSheet.absoluteFill,
              { backgroundColor: "rgba(255,255,255,0.22)" },
            ]}
          />
        )}
        <Ionicons name={icon} size={iconSize} color="#fff" />
      </GlassView>
    )}
  </Pressable>
);

// ───────────── 10 সেকেন্ড আগে/পরে বাটন ─────────────
const SkipButton = ({
  direction,
  onPress,
}: {
  direction: "back" | "forward";
  onPress: () => void;
}) => (
  <Pressable onPress={onPress} hitSlop={14}>
    {({ pressed }) => (
      <GlassView
        radius={30}
        style={{
          width: 60,
          height: 60,
          alignItems: "center",
          justifyContent: "center",
          transform: [{ scale: pressed ? 0.93 : 1 }],
        }}
      >
        {pressed && (
          <View
            pointerEvents="none"
            style={[
              StyleSheet.absoluteFill,
              { backgroundColor: "rgba(255,255,255,0.22)" },
            ]}
          />
        )}
        <Ionicons
          name={direction === "back" ? "play-back" : "play-forward"}
          size={20}
          color="#fff"
        />
        <Text
          style={{
            color: "#fff",
            fontSize: 11,
            fontWeight: "700",
            marginTop: -1,
          }}
        >
          10
        </Text>
      </GlassView>
    )}
  </Pressable>
);

// ───────────── হালকা scrim ─────────────
const Scrim = ({
  position,
  height,
}: {
  position: "top" | "bottom";
  height: number;
}) => {
  const steps = 8;
  return (
    <View
      pointerEvents="none"
      style={{ position: "absolute", left: 0, right: 0, [position]: 0, height }}
    >
      {Array.from({ length: steps }).map((_, i) => {
        const t = position === "top" ? 1 - i / steps : (i + 1) / steps;
        const opacity = (position === "top" ? 0.4 : 0.55) * Math.pow(t, 1.6);
        return (
          <View
            key={i}
            style={{
              height: height / steps,
              backgroundColor: `rgba(0,0,0,${opacity.toFixed(3)})`,
            }}
          />
        );
      })}
    </View>
  );
};

const VideoControls = ({
  visible,
  isPlaying,
  isBuffering,
  isSeeking,
  progress,
  buffered,
  currentTime,
  duration,
  isLandscape,
  containerW,
  containerH,
  onPlayPause,
  onClose,
  onRotate,
  onSeekForward,
  onSeekBackward,
  progressPanHandlers,
}: Props) => {
  const dispatch = useDispatch();
  const isMuted = useSelector((state: RootState) => state.video.isMuted);

  // fade in / out
  const opacity = useRef(new Animated.Value(visible ? 1 : 0)).current;
  useEffect(() => {
    Animated.timing(opacity, {
      toValue: visible ? 1 : 0,
      duration: visible ? 180 : 220,
      useNativeDriver: true,
    }).start();
  }, [visible, opacity]);

  const sideMargin = getSideMargin(isLandscape);
  const paddingTop = isLandscape ? 16 : PORTRAIT_TOP;
  const bottomOffset = isLandscape ? 16 : 36;

  // modern slim bar: সাধারণ সময়ে চিকন, drag করলে মোটা ও thumb বড়
  const trackHeight = isSeeking ? 8 : 4;
  const thumbSize = isSeeking ? 20 : 12;

  const safeProgress = Math.min(Math.max(progress, 0), 1);
  const safeBuffered = Math.min(Math.max(buffered, 0), 1);

  return (
    <Animated.View
      pointerEvents={visible ? "box-none" : "none"}
      style={{
        position: "absolute",
        top: 0,
        left: 0,
        width: containerW,
        height: containerH,
        opacity,
      }}
    >
      <Scrim position="top" height={isLandscape ? 80 : 130} />
      <Scrim position="bottom" height={isLandscape ? 130 : 200} />

      {/* ── Top bar ── */}
      <View
        pointerEvents="box-none"
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          paddingTop,
          paddingHorizontal: sideMargin,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <GlassButton icon="chevron-down" iconSize={24} onPress={onClose} />

        {/* rotate আর mute: আলাদা আলাদা গোল বাটন, বাম বাটনের সমান সাইজ */}
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <GlassButton
            icon={
              isLandscape ? "phone-portrait-outline" : "phone-landscape-outline"
            }
            onPress={onRotate}
          />
          <GlassButton
            icon={isMuted ? "volume-mute" : "volume-high"}
            onPress={() => dispatch(toggleMute())}
          />
        </View>
      </View>

      {/* ── Center controls ── */}
      <View
        pointerEvents="box-none"
        style={[
          StyleSheet.absoluteFill,
          {
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 30,
          },
        ]}
      >
        <SkipButton direction="back" onPress={onSeekBackward} />

        <Pressable onPress={onPlayPause} hitSlop={8}>
          {({ pressed }) => (
            <GlassView
              radius={44}
              bgOpacity={0.55}
              borderOpacity={0.35}
              style={{
                width: 88,
                height: 88,
                alignItems: "center",
                justifyContent: "center",
                transform: [{ scale: pressed ? 0.94 : 1 }],
              }}
            >
              {pressed && (
                <View
                  pointerEvents="none"
                  style={[
                    StyleSheet.absoluteFill,
                    { backgroundColor: "rgba(255,255,255,0.22)" },
                  ]}
                />
              )}
              {isBuffering ? (
                <ActivityIndicator size="large" color="#fff" />
              ) : (
                <Ionicons
                  name={isPlaying ? "pause" : "play"}
                  size={40}
                  color="#fff"
                  style={{ marginLeft: isPlaying ? 0 : 4 }}
                />
              )}
            </GlassView>
          )}
        </Pressable>

        <SkipButton direction="forward" onPress={onSeekForward} />
      </View>

      {/* ── Bottom: কার্ড ছাড়া clean progress bar ── */}
      <View
        pointerEvents="box-none"
        style={{
          position: "absolute",
          left: sideMargin,
          right: sideMargin,
          bottom: bottomOffset,
        }}
      >
        {/* সময়: বামে এখনকার, ডানে মোট */}
        <View
          pointerEvents="none"
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            marginBottom: 2,
          }}
        >
          <Text
            style={{
              color: "#fff",
              fontSize: isSeeking ? 17 : 14,
              fontWeight: "700",
              fontVariant: ["tabular-nums"],
            }}
          >
            {formatTime(currentTime)}
          </Text>
          <Text
            style={{
              color: "rgba(255,255,255,0.7)",
              fontSize: 14,
              fontWeight: "500",
              fontVariant: ["tabular-nums"],
            }}
          >
            {formatTime(duration)}
          </Text>
        </View>

        {/* Progress bar touch area: ভেতরের সব child এ pointerEvents none,
            যাতে locationX সবসময় এই view এর সাপেক্ষে আসে */}
        <View
          style={{ height: 40, justifyContent: "center" }}
          {...progressPanHandlers}
        >
          <View
            pointerEvents="none"
            style={{
              height: trackHeight,
              borderRadius: trackHeight,
              backgroundColor: "rgba(255,255,255,0.25)",
              justifyContent: "center",
            }}
          >
            {/* buffered */}
            <View
              style={{
                position: "absolute",
                left: 0,
                top: 0,
                bottom: 0,
                width: `${safeBuffered * 100}%`,
                borderRadius: trackHeight,
                backgroundColor: "rgba(255,255,255,0.4)",
              }}
            />
            {/* played */}
            <View
              style={{
                position: "absolute",
                left: 0,
                top: 0,
                bottom: 0,
                width: `${safeProgress * 100}%`,
                borderRadius: trackHeight,
                backgroundColor: "#fff",
              }}
            />
            {/* thumb */}
            <View
              style={{
                position: "absolute",
                left: `${safeProgress * 100}%`,
                top: (trackHeight - thumbSize) / 2,
                width: thumbSize,
                height: thumbSize,
                marginLeft: -thumbSize / 2,
                borderRadius: thumbSize / 2,
                backgroundColor: "#fff",
                elevation: 6,
                shadowColor: "#000",
                shadowOffset: { width: 0, height: 2 },
                shadowOpacity: 0.45,
                shadowRadius: 4,
              }}
            />
          </View>
        </View>
      </View>
    </Animated.View>
  );
};

export default memo(VideoControls);
