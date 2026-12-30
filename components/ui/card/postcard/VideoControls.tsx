import {
  PauseIcon,
  PlayIcon,
  TimeBackwardIcon,
  TimeForwardIcon,
} from "@/assets/icon";
import TextFont from "@/components/ui/font/TextFont";
import { toggleMute } from "@/redux/features/video/videoSlice";
import type { RootState } from "@/redux/store";
import { Ionicons } from "@expo/vector-icons";
import {
  createContext,
  memo,
  ReactNode,
  useContext,
  useEffect,
  useRef,
} from "react";
import { useTranslation } from "react-i18next";
import {
  ActivityIndicator,
  Animated,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { useDispatch, useSelector } from "react-redux";

// Postcard থেকে post-এর title/text এখানে আসবে
export const VideoCaptionContext = createContext<{
  title?: string;
  text?: string;
}>({});

interface Props {
  visible: boolean;
  isPlaying: boolean;
  isBuffering: boolean;
  isSeeking: boolean;
  progress: number;
  buffered: number;
  currentTime: number;
  duration: number;
  isLandscape: boolean;
  containerW: number;
  containerH: number;
  captionExpanded: boolean;
  onToggleCaption: () => void;
  onInteract: () => void;
  onPlayPause: () => void;
  onClose: () => void;
  onRotate: () => void;
  onSeekForward: () => void;
  onSeekBackward: () => void;
  progressPanHandlers: any;
}

const getSideMargin = (isLandscape: boolean) => (isLandscape ? 44 : 16);

export const getTrackWidth = (containerW: number, isLandscape: boolean) =>
  containerW - getSideMargin(isLandscape) * 2;

const formatTime = (value: number) => {
  const seconds = Number.isFinite(value) && value > 0 ? value : 0;
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const ss = Math.floor(seconds % 60)
    .toString()
    .padStart(2, "0");
  if (h > 0) return `${h}:${m.toString().padStart(2, "0")}:${ss}`;
  return `${m}:${ss}`;
};

export const GlassView = ({
  style,
  radius = 20,
  children,
}: {
  style?: ViewStyle;
  radius?: number;
  children?: ReactNode;
}) => (
  <View
    style={[
      {
        overflow: "hidden",
        borderRadius: radius,
        backgroundColor: "rgba(18,18,20,0.55)",
        borderWidth: StyleSheet.hairlineWidth,
        borderColor: "rgba(255,255,255,0.18)",
      },
      style,
    ]}
  >
    {children}
  </View>
);

const RoundButton = ({
  onPress,
  size = 42,
  children,
}: {
  onPress: () => void;
  size?: number;
  children: ReactNode;
}) => (
  <Pressable
    onPress={onPress}
    hitSlop={8}
    style={({ pressed }) => ({ transform: [{ scale: pressed ? 0.9 : 1 }] })}
  >
    <GlassView
      radius={size / 2}
      style={{
        width: size,
        height: size,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {children}
    </GlassView>
  </Pressable>
);

const Scrim = ({
  position,
  height,
}: {
  position: "top" | "bottom";
  height: number;
}) => {
  const isTop = position === "top";
  return (
    <View
      pointerEvents="none"
      style={{ position: "absolute", left: 0, right: 0, [position]: 0, height }}
    >
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id={`scrim-${position}`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#000" stopOpacity={isTop ? 0.65 : 0} />
            <Stop
              offset="0.5"
              stopColor="#000"
              stopOpacity={isTop ? 0.25 : 0.4}
            />
            <Stop offset="1" stopColor="#000" stopOpacity={isTop ? 0 : 0.85} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#scrim-${position})`} />
      </Svg>
    </View>
  );
};

const Caption = ({
  expanded,
  onToggle,
  maxHeight,
}: {
  expanded: boolean;
  onToggle: () => void;
  maxHeight: number;
}) => {
  const { title, text } = useContext(VideoCaptionContext);
  const { t } = useTranslation();

  if (!title && !text) return null;

  const isLong =
    (title?.length ?? 0) > 80 ||
    (text?.length ?? 0) > 90 ||
    !!text?.includes("\n");

  const body = (
    <>
      {!!title && (
        <TextFont
          numberOfLines={expanded ? undefined : 2}
          style={{
            color: "#fff",
            fontSize: 14,
            lineHeight: 21,
            fontWeight: "700",
          }}
        >
          {title}
        </TextFont>
      )}
      {!!text && (
        <TextFont
          numberOfLines={expanded ? undefined : 2}
          style={{
            color: "rgba(255,255,255,0.88)",
            fontSize: 14,
            lineHeight: 21,
            fontWeight: "500",
            marginTop: title ? 4 : 0,
          }}
        >
          {text}
        </TextFont>
      )}
    </>
  );

  return (
    <View style={{ marginBottom: 10 }}>
      {expanded ? (
        <ScrollView style={{ maxHeight }} showsVerticalScrollIndicator>
          {body}
        </ScrollView>
      ) : (
        <Pressable onPress={isLong ? onToggle : undefined}>{body}</Pressable>
      )}

      {isLong && (
        <Pressable
          onPress={onToggle}
          hitSlop={8}
          style={{ alignSelf: "flex-start", paddingTop: 4 }}
        >
          <Text
            style={{
              color: "rgba(255,255,255,0.6)",
              fontSize: 13,
              fontWeight: "700",
            }}
          >
            {expanded ? t("showLess") : t("readMore")}
          </Text>
        </Pressable>
      )}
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
  captionExpanded,
  onToggleCaption,
  onInteract,
  onPlayPause,
  onClose,
  onRotate,
  onSeekForward,
  onSeekBackward,
  progressPanHandlers,
}: Props) => {
  const dispatch = useDispatch();
  const insets = useSafeAreaInsets();
  const isMuted = useSelector((state: RootState) => state.video.isMuted);

  const opacity = useRef(new Animated.Value(visible ? 1 : 0)).current;
  useEffect(() => {
    Animated.timing(opacity, {
      toValue: visible ? 1 : 0,
      duration: 200,
      useNativeDriver: true,
    }).start();
  }, [visible, opacity]);

  const side = getSideMargin(isLandscape);
  const trackHeight = isSeeking ? 7 : 3;
  const thumb = isSeeking ? 18 : 12;
  const percent = Math.min(Math.max(progress, 0), 1) * 100;
  const bufferedPercent = Math.min(Math.max(buffered, 0), 1) * 100;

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
      {captionExpanded && (
        <View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            { backgroundColor: "rgba(0,0,0,0.45)" },
          ]}
        />
      )}
      <Scrim position="top" height={isLandscape ? 90 : 140} />
      <Scrim
        position="bottom"
        height={containerH * (isLandscape ? 0.65 : 0.45)}
      />

      <View
        pointerEvents="box-none"
        style={{
          position: "absolute",
          top: isLandscape ? 14 : Math.max(insets.top, 24) + 8,
          left: side,
        }}
      >
        <RoundButton onPress={onClose}>
          <Ionicons name="chevron-down" size={24} color="#fff" />
        </RoundButton>
      </View>

      {!captionExpanded && (
        <View
          pointerEvents="box-none"
          style={[
            StyleSheet.absoluteFill,
            {
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              gap: 36,
            },
          ]}
        >
          <RoundButton size={52} onPress={onSeekBackward}>
            <TimeBackwardIcon width={22} height={22} color="#fff" fill="#fff" />
          </RoundButton>

          <RoundButton size={76} onPress={onPlayPause}>
            {isBuffering ? (
              <ActivityIndicator size="large" color="#fff" />
            ) : isPlaying ? (
              <PauseIcon width={30} height={30} color="#fff" fill="#fff" />
            ) : (
              <View style={{ marginLeft: 3 }}>
                <PlayIcon width={30} height={30} color="#fff" fill="#fff" />
              </View>
            )}
          </RoundButton>

          <RoundButton size={52} onPress={onSeekForward}>
            <TimeForwardIcon width={22} height={22} color="#fff" fill="#fff" />
          </RoundButton>
        </View>
      )}

      <View
        pointerEvents="box-none"
        style={{
          position: "absolute",
          left: side,
          right: side,
          bottom: isLandscape ? 10 : Math.max(insets.bottom, 12) + 8,
        }}
      >
        {!isSeeking && (
          <Caption
            expanded={captionExpanded}
            onToggle={onToggleCaption}
            maxHeight={containerH * (isLandscape ? 0.45 : 0.4)}
          />
        )}

        {/* ভেতরের সব child-এ pointerEvents none, যাতে locationX ঠিক থাকে */}
        <View
          style={{ height: 32, justifyContent: "center" }}
          {...progressPanHandlers}
        >
          <View
            pointerEvents="none"
            style={{
              height: trackHeight,
              borderRadius: trackHeight,
              backgroundColor: "rgba(255,255,255,0.22)",
            }}
          >
            <View
              style={{
                position: "absolute",
                top: 0,
                bottom: 0,
                width: `${bufferedPercent}%`,
                borderRadius: trackHeight,
                backgroundColor: "rgba(255,255,255,0.35)",
              }}
            />
            <View
              style={{
                position: "absolute",
                top: 0,
                bottom: 0,
                width: `${percent}%`,
                borderRadius: trackHeight,
                backgroundColor: "#00b863",
              }}
            />
            <View
              style={{
                position: "absolute",
                left: `${percent}%`,
                top: (trackHeight - thumb) / 2,
                width: thumb,
                height: thumb,
                marginLeft: -thumb / 2,
                borderRadius: thumb / 2,
                backgroundColor: "#fff",
                elevation: 4,
              }}
            />
          </View>
        </View>

        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <Text
            style={{
              color: "#fff",
              fontSize: isSeeking ? 17 : 13,
              fontWeight: "700",
              fontVariant: ["tabular-nums"],
            }}
          >
            {formatTime(currentTime)}
            <Text style={{ color: "rgba(255,255,255,0.55)" }}>
              {"  /  "}
              {formatTime(duration)}
            </Text>
          </Text>

          <View style={{ flexDirection: "row", gap: 10 }}>
            <RoundButton
              size={38}
              onPress={() => {
                dispatch(toggleMute());
                onInteract();
              }}
            >
              <Ionicons
                name={isMuted ? "volume-mute" : "volume-high"}
                size={18}
                color="#fff"
              />
            </RoundButton>
            <RoundButton size={38} onPress={onRotate}>
              <Ionicons
                name={isLandscape ? "contract" : "expand"}
                size={18}
                color="#fff"
              />
            </RoundButton>
          </View>
        </View>
      </View>
    </Animated.View>
  );
};

export default memo(VideoControls);
