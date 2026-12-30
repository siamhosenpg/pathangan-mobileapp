import AnimatedLogo from "@/components/ui/logo/AnimatedLogo";
import { useRecordImpressionsMutation } from "@/redux/api/impressionApi";
import { useRecordViewMutation } from "@/redux/api/postApi";
import { toggleMute } from "@/redux/features/video/videoSlice";
import type { RootState } from "@/redux/store";
import { getVideoSource } from "@/utils/videoSource";
import { Ionicons } from "@expo/vector-icons";
import { useVideoPlayer, VideoView } from "expo-video";
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Animated,
  AppState,
  Dimensions,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useDispatch, useSelector } from "react-redux";
import VideoFullScreen from "./VideoFullScreen";

interface Props {
  uri: string;
  isVisible: boolean;
  isNearVisible?: boolean;
  videoMeta?: { width: number; height: number };
  postId: string;
}

type PlayerProps = Omit<Props, "isNearVisible"> & { height: number };

const { width: SCREEN_WIDTH } = Dimensions.get("window");
const MAX_HEIGHT = 500;
const MIN_HEIGHT = SCREEN_WIDTH * 0.5;
const DEFAULT_HEIGHT = SCREEN_WIDTH * (9 / 16);
const LONG_PRESS_DELAY = 250;
const LOADER_SHOW_DELAY = 250;
const VIEW_MS = 3000;
const DEEP_VIEW_MS = 15000;
const DEEP_VIEW_RATIO = 0.5;

const sessionViewedVideoPosts = new Set<string>();
const sessionDeepVideoPosts = new Set<string>();

const BUFFER_OPTIONS = {
  preferredForwardBufferDuration: 4,
  waitsToMinimizeStalling: false,
  minBufferForPlayback: 0.5,
};

const VideoLoader = ({
  visible,
  cover,
}: {
  visible: boolean;
  cover: boolean;
}) => {
  const opacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(opacity, {
      toValue: visible ? 1 : 0,
      duration: visible ? 200 : 180,
      delay: visible ? LOADER_SHOW_DELAY : 0,
      useNativeDriver: true,
    }).start();
  }, [visible, opacity]);

  const size = cover ? 56 : 44;

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        StyleSheet.absoluteFill,
        {
          opacity,
          alignItems: "center",
          justifyContent: "center",
          gap: 10,
          backgroundColor: cover ? "#0b0b0b" : "transparent",
        },
      ]}
    >
      <View
        style={{
          width: size,
          height: size,
          borderRadius: 28,
          backgroundColor: "rgba(255,255,255,0.12)",
          borderWidth: 1,
          borderColor: "rgba(255,255,255,0.15)",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <AnimatedLogo size={cover ? 26 : 20} active={visible} />
      </View>
      {cover && (
        <Text
          style={{
            color: "rgba(255,255,255,0.75)",
            fontSize: 12,
            fontWeight: "600",
          }}
        >
          ভিডিও লোড হচ্ছে
        </Text>
      )}
    </Animated.View>
  );
};

const VideoError = ({ onRetry }: { onRetry: () => void }) => (
  <View
    style={[
      StyleSheet.absoluteFill,
      {
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: "#0b0b0b",
        gap: 10,
      },
    ]}
  >
    <Ionicons name="alert-circle-outline" size={34} color="#ffffff99" />
    <Text
      style={{
        color: "rgba(255,255,255,0.8)",
        fontSize: 13,
        fontWeight: "600",
      }}
    >
      ভিডিও লোড হয়নি
    </Text>
    <TouchableOpacity
      onPress={onRetry}
      activeOpacity={0.8}
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        paddingHorizontal: 16,
        paddingVertical: 8,
        borderRadius: 999,
        backgroundColor: "rgba(255,255,255,0.15)",
      }}
    >
      <Ionicons name="refresh" size={15} color="#fff" />
      <Text style={{ color: "#fff", fontSize: 13, fontWeight: "600" }}>
        আবার চেষ্টা
      </Text>
    </TouchableOpacity>
  </View>
);

const VideoPlayerView = ({
  uri,
  isVisible,
  videoMeta,
  postId,
  height,
}: PlayerProps) => {
  const dispatch = useDispatch();
  const isMuted = useSelector((state: RootState) => state.video.isMuted);
  const isAutoPlay = useSelector((state: RootState) => state.video.isAutoPlay);
  const isLoggedIn = useSelector((state: RootState) => !!state.auth.user);

  const [is2x, setIs2x] = useState(false);
  const [fullScreenVisible, setFullScreenVisible] = useState(false);
  const [fullScreenUsed, setFullScreenUsed] = useState(false);
  const [viewKey, setViewKey] = useState(0);
  const [status, setStatus] = useState<string>("loading");
  const [firstFrame, setFirstFrame] = useState(false);

  const appStateRef = useRef(AppState.currentState);
  const is2xActiveRef = useRef(false);
  const isVisibleRef = useRef(isVisible);
  isVisibleRef.current = isVisible;
  const isMutedRef = useRef(isMuted);
  isMutedRef.current = isMuted;
  const isAutoPlayRef = useRef(isAutoPlay);
  isAutoPlayRef.current = isAutoPlay;
  const fullScreenRef = useRef(fullScreenVisible);
  fullScreenRef.current = fullScreenVisible;

  const [recordView] = useRecordViewMutation();
  const [recordImpressions] = useRecordImpressionsMutation();

  const source = useMemo(() => getVideoSource(uri), [uri]);

  const player = useVideoPlayer(source, (p) => {
    p.loop = true;
    p.muted = isMuted;
    try {
      (p as any).bufferOptions = BUFFER_OPTIONS;
    } catch {}
  });
  const playerRef = useRef(player);
  playerRef.current = player;

  useEffect(() => {
    if (!isVisible || sessionViewedVideoPosts.has(postId)) return;
    const timer = setTimeout(() => {
      sessionViewedVideoPosts.add(postId);
      recordView(postId)
        .unwrap()
        .catch(() => {});
    }, VIEW_MS);
    return () => clearTimeout(timer);
  }, [isVisible, postId, recordView]);

  useEffect(() => {
    if (!isVisible || !isAutoPlay || !isLoggedIn) return;
    if (sessionDeepVideoPosts.has(postId)) return;

    const send = (dwellMs: number, watchRatio: number) => {
      if (sessionDeepVideoPosts.has(postId)) return;
      sessionDeepVideoPosts.add(postId);
      recordImpressions({ items: [{ postId, dwellMs, watchRatio }] });
    };

    let sub: { remove: () => void } | null = null;
    try {
      player.timeUpdateEventInterval = 1;
      sub = player.addListener("timeUpdate", ({ currentTime }) => {
        const duration = player.duration;
        if (!duration || duration <= 0) return;
        const ratio = currentTime / duration;
        if (ratio >= DEEP_VIEW_RATIO) send(0, ratio);
      });
    } catch {}

    const timer = setTimeout(() => send(DEEP_VIEW_MS, 0), DEEP_VIEW_MS);

    return () => {
      sub?.remove();
      clearTimeout(timer);
    };
  }, [isVisible, isAutoPlay, isLoggedIn, player, postId, recordImpressions]);

  useEffect(() => {
    let warmed = false;
    let retried = false;
    let warmTimer: ReturnType<typeof setTimeout> | null = null;
    let frameFallback: ReturnType<typeof setTimeout> | null = null;

    const handleStatus = (next: string) => {
      setStatus(next);

      if (next === "readyToPlay") {
        if (!frameFallback) {
          frameFallback = setTimeout(() => setFirstFrame(true), 400);
        }
        if (isVisibleRef.current) {
          if (isAutoPlayRef.current && !fullScreenRef.current) {
            try {
              player.muted = isMutedRef.current;
              player.play();
            } catch {}
          }
          return;
        }
        if (warmed) return;
        warmed = true;
        try {
          player.muted = true;
          player.play();
          warmTimer = setTimeout(() => {
            try {
              if (!isVisibleRef.current) player.pause();
              player.muted = isMutedRef.current;
            } catch {}
          }, 100);
        } catch {}
        return;
      }

      if (next === "error" && !retried) {
        retried = true;
        try {
          const p: any = player;
          const retrySource = getVideoSource(uri);
          if (p.replaceAsync) p.replaceAsync(retrySource).catch(() => {});
          else p.replace(retrySource);
          if (
            isVisibleRef.current &&
            isAutoPlayRef.current &&
            !fullScreenRef.current
          ) {
            player.play();
          }
        } catch {}
      }
    };

    const sub = player.addListener("statusChange", ({ status: s }) =>
      handleStatus(s),
    );
    handleStatus(player.status);

    return () => {
      sub.remove();
      if (warmTimer) clearTimeout(warmTimer);
      if (frameFallback) clearTimeout(frameFallback);
    };
  }, [player, uri]);

  useEffect(() => {
    player.muted = isMuted;
  }, [isMuted, player]);

  useEffect(() => {
    if (fullScreenVisible) return;
    try {
      if (!isVisible || !isAutoPlay) player.pause();
      else player.play();
    } catch {}
  }, [isVisible, isAutoPlay, fullScreenVisible, player]);

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (nextState) => {
      const prev = appStateRef.current;
      appStateRef.current = nextState;
      const p = playerRef.current;

      try {
        if (prev === "active" && nextState !== "active") {
          p.pause();
        } else if (
          prev !== "active" &&
          nextState === "active" &&
          isVisibleRef.current &&
          isAutoPlayRef.current &&
          !fullScreenRef.current
        ) {
          p.play();
        }
      } catch {}
    });
    return () => subscription.remove();
  }, []);

  const openFullscreen = useCallback(() => {
    setFullScreenUsed(true);
    setFullScreenVisible(true);
  }, []);

  const closeFullscreen = useCallback(() => {
    setFullScreenVisible(false);
    setViewKey((k) => k + 1);
  }, []);

  const start2x = useCallback(() => {
    is2xActiveRef.current = true;
    try {
      playerRef.current.playbackRate = 2;
    } catch {}
    setIs2x(true);
  }, []);

  const stop2x = useCallback(() => {
    if (!is2xActiveRef.current) return;
    is2xActiveRef.current = false;
    try {
      playerRef.current.playbackRate = 1;
    } catch {}
    setIs2x(false);
  }, []);

  const handleRetry = useCallback(() => {
    setFirstFrame(false);
    setStatus("loading");
    try {
      const p: any = playerRef.current;
      const retrySource = getVideoSource(uri);
      if (p?.replaceAsync) p.replaceAsync(retrySource).catch(() => {});
      else p?.replace(retrySource);
      if (isVisibleRef.current && isAutoPlayRef.current) p?.play();
    } catch {}
  }, [uri]);

  const hasError = status === "error";
  const showCoverLoader = !firstFrame && !hasError;
  const showBufferLoader = firstFrame && status === "loading";

  return (
    <>
      <View
        style={{ width: SCREEN_WIDTH, height }}
        className="bg-black border-t border-b border-border dark:border-dark-border/50"
      >
        <VideoView
          key={viewKey}
          player={player}
          surfaceType="textureView"
          style={{ width: SCREEN_WIDTH, height }}
          contentFit="cover"
          nativeControls={false}
          onFirstFrameRender={() => setFirstFrame(true)}
        />

        <Pressable
          onPress={openFullscreen}
          onLongPress={start2x}
          delayLongPress={LONG_PRESS_DELAY}
          onPressOut={stop2x}
          style={StyleSheet.absoluteFill}
        >
          {!isAutoPlay && firstFrame && (
            <View className="flex-1 items-center justify-center">
              <View className="bg-black/50 rounded-full w-16 h-16 items-center justify-center">
                <Ionicons name="play" size={32} color="#fff" />
              </View>
            </View>
          )}

          {is2x && (
            <View
              style={{ position: "absolute", top: 12, left: 0, right: 0 }}
              className="items-center"
            >
              <View className="bg-black/60 rounded-lg px-3 py-1 flex-row items-center gap-1">
                <Ionicons name="flash" size={14} color="#fff" />
                <Text
                  style={{ color: "#fff", fontSize: 13, fontWeight: "500" }}
                >
                  2x Speed
                </Text>
              </View>
            </View>
          )}
        </Pressable>

        <VideoLoader
          visible={showCoverLoader || showBufferLoader}
          cover={showCoverLoader}
        />

        {hasError && <VideoError onRetry={handleRetry} />}

        <TouchableOpacity
          onPress={() => dispatch(toggleMute())}
          className="absolute bottom-3 right-1 rounded-full p-2.5"
          activeOpacity={0.8}
        >
          <View className="bg-black/50 rounded-full w-8 h-8 flex items-center justify-center">
            <Ionicons
              name={isMuted ? "volume-off" : "volume-medium"}
              size={17}
              color="#fff"
            />
          </View>
        </TouchableOpacity>
      </View>

      {fullScreenUsed && (
        <VideoFullScreen
          player={player}
          visible={fullScreenVisible}
          onClose={closeFullscreen}
          videoMeta={videoMeta}
        />
      )}
    </>
  );
};

const PostVideo = ({ isNearVisible = false, ...props }: Props) => {
  const { videoMeta, isVisible, postId } = props;

  const height = useMemo(() => {
    if (videoMeta?.width && videoMeta?.height) {
      const h = SCREEN_WIDTH * (videoMeta.height / videoMeta.width);
      return Math.min(Math.max(h, MIN_HEIGHT), MAX_HEIGHT);
    }
    return DEFAULT_HEIGHT;
  }, [videoMeta?.width, videoMeta?.height]);

  if (!isVisible && !isNearVisible) {
    return (
      <View
        style={{ width: SCREEN_WIDTH, height }}
        className="bg-black items-center justify-center"
      >
        <Ionicons name="play-circle-outline" size={48} color="#ffffff40" />
      </View>
    );
  }

  // key: cell recycle হলে আগের পোস্টের state থাকবে না
  return <VideoPlayerView key={postId} {...props} height={height} />;
};

export default memo(PostVideo);
