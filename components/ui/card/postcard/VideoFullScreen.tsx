import { Ionicons } from "@expo/vector-icons";
import * as ScreenOrientation from "expo-screen-orientation";
import type { VideoPlayer } from "expo-video";
import { VideoView } from "expo-video";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  GestureResponderEvent,
  Modal,
  PanResponder,
  Pressable,
  StatusBar,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import VideoControls, { getTrackWidth, GlassView } from "./VideoControls";

interface Props {
  // feed এর PostVideo এর একই player: নতুন করে লোড হয় না, timeline একই থাকে
  player: VideoPlayer;
  visible: boolean;
  onClose: () => void;
  videoMeta?: { width: number; height: number };
}

const SEEK_STEP = 10; // সেকেন্ড
const DOUBLE_TAP_MS = 260;
const LONG_PRESS_MS = 350;
const CONTROLS_HIDE_MS = 3500;
const SEEK_RELEASE_DELAY = 250;

const clamp = (v: number, min: number, max: number) =>
  Math.min(Math.max(v, min), max);

// অ্যাপ সবসময় portrait এ ফেরত যাবে
const lockPortrait = () =>
  ScreenOrientation.lockAsync(
    ScreenOrientation.OrientationLock.PORTRAIT_UP,
  ).catch(() => {});

const lockLandscape = () =>
  ScreenOrientation.lockAsync(
    ScreenOrientation.OrientationLock.LANDSCAPE,
  ).catch(() => {});

const VideoFullScreen = ({ player, visible, onClose }: Props) => {
  // আসল রোটেট হয়, তাই window size নিজে থেকেই বদলায়
  const { width: SCREEN_W, height: SCREEN_H } = useWindowDimensions();
  const isLandscape = SCREEN_W > SCREEN_H;
  const isLandscapeRef = useRef(isLandscape);
  isLandscapeRef.current = isLandscape;

  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [isSeeking, setIsSeeking] = useState(false);
  const [progress, setProgress] = useState(0);
  const [buffered, setBuffered] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [is2x, setIs2x] = useState(false);
  const [showControls, setShowControls] = useState(true);
  const [seekHint, setSeekHint] = useState<"left" | "right" | null>(null);

  const seekHintOpacity = useRef(new Animated.Value(0)).current;

  const playerRef = useRef<any>(player);
  playerRef.current = player;

  const durationRef = useRef(0);
  const isSeekingRef = useRef(false);
  const is2xActiveRef = useRef(false);
  const showControlsRef = useRef(true);
  showControlsRef.current = showControls;

  // আগে ফুলস্ক্রিন খোলা ছিল কিনা: শুধু খোলা থেকে বন্ধ হলেই portrait lock হবে
  const wasVisibleRef = useRef(false);
  const visibleRef = useRef(visible);
  visibleRef.current = visible;

  const dragStartRatioRef = useRef(0);
  const scrubRatioRef = useRef<number | null>(null);

  const controlsTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const singleTapTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const seekReleaseTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastTapRef = useRef<number | null>(null);

  const containerW = SCREEN_W;
  const containerH = SCREEN_H;

  // progress bar এর track width: controls এর layout অনুযায়ী
  const trackWidth = getTrackWidth(containerW, isLandscape);
  const trackWidthRef = useRef(trackWidth);
  trackWidthRef.current = trackWidth;

  // ───────────── Controls timer ─────────────
  const clearControlsTimer = useCallback(() => {
    if (controlsTimer.current) {
      clearTimeout(controlsTimer.current);
      controlsTimer.current = null;
    }
  }, []);

  // controls দেখাও, আর ভিডিও চললে কিছুক্ষণ পর লুকাও (pause থাকলে লুকাবে না)
  const showAndScheduleHide = useCallback(() => {
    clearControlsTimer();
    setShowControls(true);
    controlsTimer.current = setTimeout(() => {
      if (playerRef.current?.playing && !isSeekingRef.current) {
        setShowControls(false);
      }
    }, CONTROLS_HIDE_MS);
  }, [clearControlsTimer]);

  // ───────────── খোলা / বন্ধ ─────────────
  useEffect(() => {
    if (!visible) {
      // ফুলস্ক্রিন থেকে সরলে আবার portrait এ ফেরাও (রোটেট অফ)
      if (wasVisibleRef.current) {
        wasVisibleRef.current = false;
        lockPortrait();
      }
      setIs2x(false);
      is2xActiveRef.current = false;
      setSeekHint(null);
      setShowControls(true);
      clearControlsTimer();
      return;
    }

    wasVisibleRef.current = true;
    // ফুলস্ক্রিনে ঢুকলে portrait এ ধরে রাখো, rotate বাটন চাপলেই শুধু landscape হবে
    lockPortrait();

    // player আগে থেকেই লোড ও সঠিক সময়ে আছে, তাই seek বা নতুন লোডের দরকার নেই
    try {
      player.play();
    } catch {}
    setIsPlaying(!!player.playing);
    setIsBuffering(player.status === "loading");

    const playingSub = player.addListener("playingChange", (e: any) => {
      setIsPlaying(!!e.isPlaying);
    });
    const statusSub = player.addListener("statusChange", (e: any) => {
      setIsBuffering(e.status === "loading");
    });

    showAndScheduleHide();

    return () => {
      playingSub.remove();
      statusSub.remove();
      clearControlsTimer();
    };
  }, [visible, player, showAndScheduleHide, clearControlsTimer]);

  // ───────────── Progress আপডেট ─────────────
  // শুধু controls দেখা গেলে চলবে, না হলে অকারণে re-render হবে না
  useEffect(() => {
    if (!visible || !showControls) return;

    const tick = () => {
      if (isSeekingRef.current) return;
      const rawDur = player.duration ?? 0;
      const dur = Number.isFinite(rawDur) && rawDur > 0 ? rawDur : 0;
      const cur = Math.max(player.currentTime ?? 0, 0);
      const buf = Math.max((player as any).bufferedPosition ?? 0, 0);

      durationRef.current = dur;
      setDuration(dur);
      setCurrentTime(cur);
      if (dur > 0) {
        setProgress(clamp(cur / dur, 0, 1));
        setBuffered(clamp(buf / dur, 0, 1));
      } else {
        setProgress(0);
        setBuffered(0);
      }
    };

    tick();
    const interval = setInterval(tick, 250);
    return () => clearInterval(interval);
  }, [player, visible, showControls]);

  // unmount হলে সব timer পরিষ্কার, আর ফুলস্ক্রিন খোলা থাকলে portrait এ ফেরাও
  useEffect(() => {
    return () => {
      [controlsTimer, singleTapTimer, seekReleaseTimer].forEach((ref) => {
        if (ref.current) clearTimeout(ref.current);
      });
      if (visibleRef.current) lockPortrait();
    };
  }, []);

  // ───────────── Actions ─────────────
  const handlePlayPause = () => {
    const p = playerRef.current;
    if (!p) return;
    if (p.playing) {
      p.pause();
      clearControlsTimer();
      setShowControls(true);
    } else {
      p.play();
      showAndScheduleHide();
    }
  };

  const seekBy = (delta: number) => {
    const p = playerRef.current;
    const dur = durationRef.current;
    if (!p || dur === 0) return;
    const next = clamp((p.currentTime ?? 0) + delta, 0, dur);
    p.currentTime = next;
    setCurrentTime(next);
    setProgress(next / dur);
  };

  const handleSeekForward = () => {
    seekBy(SEEK_STEP);
    showAndScheduleHide();
  };

  const handleSeekBackward = () => {
    seekBy(-SEEK_STEP);
    showAndScheduleHide();
  };

  // আসল রোটেট: landscape হলে portrait, portrait হলে landscape
  const handleRotate = async () => {
    if (isLandscapeRef.current) {
      await lockPortrait();
    } else {
      await lockLandscape();
    }
    showAndScheduleHide();
  };

  const handleClose = () => {
    // ২x এ থাকলে স্বাভাবিক গতিতে ফেরাও, কারণ player টা feed এ ফিরে যাচ্ছে
    try {
      if (playerRef.current) playerRef.current.playbackRate = 1;
    } catch {}
    is2xActiveRef.current = false;
    setIs2x(false);
    // রোটেট অফ: আবার portrait এ লক
    lockPortrait();
    onClose();
  };

  // ───────────── Tap / Double tap / Long press ─────────────
  const flashSeekHint = (side: "left" | "right") => {
    setSeekHint(side);
    seekHintOpacity.stopAnimation();
    seekHintOpacity.setValue(1);
    Animated.timing(seekHintOpacity, {
      toValue: 0,
      duration: 500,
      delay: 250,
      useNativeDriver: true,
    }).start();
  };

  const toggleControls = () => {
    if (showControlsRef.current) {
      clearControlsTimer();
      setShowControls(false);
    } else {
      showAndScheduleHide();
    }
  };

  const handleOverlayPress = (e: GestureResponderEvent) => {
    if (is2xActiveRef.current) return;

    const now = Date.now();
    const last = lastTapRef.current;

    // দ্বিতীয় tap → double tap: বাম পাশে পেছনে, ডান পাশে সামনে
    if (last && now - last < DOUBLE_TAP_MS) {
      lastTapRef.current = null;
      if (singleTapTimer.current) {
        clearTimeout(singleTapTimer.current);
        singleTapTimer.current = null;
      }
      const isLeft = e.nativeEvent.locationX < containerW / 2;
      seekBy(isLeft ? -SEEK_STEP : SEEK_STEP);
      flashSeekHint(isLeft ? "left" : "right");
      return;
    }

    // প্রথম tap: একটু অপেক্ষা করি, দ্বিতীয় tap না এলে controls toggle হবে
    lastTapRef.current = now;
    singleTapTimer.current = setTimeout(() => {
      lastTapRef.current = null;
      singleTapTimer.current = null;
      toggleControls();
    }, DOUBLE_TAP_MS);
  };

  const start2x = () => {
    const p = playerRef.current;
    if (!p) return;
    is2xActiveRef.current = true;
    try {
      p.playbackRate = 2;
    } catch {}
    setIs2x(true);
  };

  const stop2x = () => {
    if (!is2xActiveRef.current) return;
    is2xActiveRef.current = false;
    try {
      playerRef.current.playbackRate = 1;
    } catch {}
    setIs2x(false);
  };

  // ───────────── Progress bar drag ─────────────
  // আসল রোটেট হওয়ায় landscape এও অক্ষ একই: সবসময় gesture.dx
  const applyScrub = useCallback((ratio: number) => {
    const dur = durationRef.current;
    scrubRatioRef.current = ratio;
    setProgress(ratio);
    setCurrentTime(ratio * dur);
  }, []);

  const finishScrub = useCallback(() => {
    const p = playerRef.current;
    const dur = durationRef.current;
    if (p && dur > 0 && scrubRatioRef.current != null) {
      p.currentTime = scrubRatioRef.current * dur;
    }
    scrubRatioRef.current = null;
    setIsSeeking(false);

    // seek শেষ হওয়ার একটু পর interval আবার চালু, না হলে পুরনো সময়ে লাফ দেয়
    if (seekReleaseTimer.current) clearTimeout(seekReleaseTimer.current);
    seekReleaseTimer.current = setTimeout(() => {
      isSeekingRef.current = false;
      seekReleaseTimer.current = null;
    }, SEEK_RELEASE_DELAY);

    showAndScheduleHide();
  }, [showAndScheduleHide]);

  const progressPanResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e: GestureResponderEvent) => {
        if (durationRef.current === 0) return;
        if (seekReleaseTimer.current) {
          clearTimeout(seekReleaseTimer.current);
          seekReleaseTimer.current = null;
        }
        isSeekingRef.current = true;
        setIsSeeking(true);
        clearControlsTimer();

        const tw = trackWidthRef.current || 1;
        const ratio = clamp(e.nativeEvent.locationX / tw, 0, 1);
        dragStartRatioRef.current = ratio;
        applyScrub(ratio);
      },
      onPanResponderMove: (_e, gesture) => {
        if (!isSeekingRef.current) return;
        const tw = trackWidthRef.current || 1;
        applyScrub(clamp(dragStartRatioRef.current + gesture.dx / tw, 0, 1));
      },
      onPanResponderRelease: () => {
        if (!isSeekingRef.current) return;
        finishScrub();
      },
      onPanResponderTerminate: () => {
        if (!isSeekingRef.current) return;
        finishScrub();
      },
    }),
  ).current;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={handleClose}
      supportedOrientations={["portrait", "landscape"]}
    >
      <StatusBar hidden />

      <View style={{ flex: 1, backgroundColor: "#000" }}>
        <View
          style={{
            width: containerW,
            height: containerH,
            overflow: "hidden",
            backgroundColor: "#000",
          }}
        >
          {/* Video (feed এর একই player) */}
          <VideoView
            player={player}
            style={{ width: containerW, height: containerH }}
            contentFit="contain"
            nativeControls={false}
            surfaceType="textureView"
          />

          {/* Gesture overlay: tap, double tap, long press */}
          <Pressable
            onPress={handleOverlayPress}
            onLongPress={start2x}
            delayLongPress={LONG_PRESS_MS}
            onPressOut={stop2x}
            style={StyleSheet.absoluteFill}
          />

          {/* শুধু দেখানোর জিনিস: touch আটকাবে না */}
          <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            {/* double tap এর feedback */}
            {seekHint && (
              <Animated.View
                style={{
                  position: "absolute",
                  top: 0,
                  bottom: 0,
                  [seekHint]: containerW * 0.1,
                  justifyContent: "center",
                  opacity: seekHintOpacity,
                }}
              >
                <GlassView
                  radius={32}
                  style={{
                    alignItems: "center",
                    justifyContent: "center",
                    paddingHorizontal: 20,
                    paddingVertical: 14,
                    gap: 2,
                  }}
                >
                  <Ionicons
                    name={seekHint === "left" ? "play-back" : "play-forward"}
                    size={26}
                    color="#fff"
                  />
                  <Text
                    style={{ color: "#fff", fontSize: 12, fontWeight: "700" }}
                  >
                    10 সেকেন্ড
                  </Text>
                </GlassView>
              </Animated.View>
            )}

            {/* 2x badge */}
            {is2x && (
              <View
                style={{
                  position: "absolute",
                  top: isLandscape ? 16 : 56,
                  left: 0,
                  right: 0,
                  alignItems: "center",
                }}
              >
                <GlassView
                  radius={22}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 6,
                    paddingHorizontal: 16,
                    paddingVertical: 8,
                  }}
                >
                  <Ionicons name="flash" size={14} color="#FFD700" />
                  <Text
                    style={{ color: "#fff", fontSize: 13, fontWeight: "700" }}
                  >
                    2× গতি
                  </Text>
                </GlassView>
              </View>
            )}

            {/* controls লুকানো অবস্থায় buffering হলে spinner */}
            {isBuffering && !showControls && (
              <View
                style={[
                  StyleSheet.absoluteFill,
                  { alignItems: "center", justifyContent: "center" },
                ]}
              >
                <GlassView
                  radius={30}
                  style={{
                    width: 60,
                    height: 60,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <ActivityIndicator size="small" color="#fff" />
                </GlassView>
              </View>
            )}
          </View>

          {/* Controls: সবসময় mounted, fade হয় */}
          <VideoControls
            visible={showControls}
            isPlaying={isPlaying}
            isBuffering={isBuffering}
            isSeeking={isSeeking}
            progress={progress}
            buffered={buffered}
            currentTime={currentTime}
            duration={duration}
            isLandscape={isLandscape}
            containerW={containerW}
            containerH={containerH}
            onPlayPause={handlePlayPause}
            onClose={handleClose}
            onRotate={handleRotate}
            onSeekForward={handleSeekForward}
            onSeekBackward={handleSeekBackward}
            progressPanHandlers={progressPanResponder.panHandlers}
          />
        </View>
      </View>
    </Modal>
  );
};

export default VideoFullScreen;
