import { TimeBackwardIcon, TimeForwardIcon } from "@/assets/icon";
import { Ionicons } from "@expo/vector-icons";
import * as ScreenOrientation from "expo-screen-orientation";
import type { VideoPlayer } from "expo-video";
import { VideoView } from "expo-video";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  AppState,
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
  player: VideoPlayer;
  visible: boolean;
  onClose: () => void;
  videoMeta?: { width: number; height: number };
}

const SEEK_STEP = 10;
const DOUBLE_TAP_MS = 260;
const LONG_PRESS_MS = 350;
const CONTROLS_HIDE_MS = 3500;
const SEEK_RELEASE_DELAY = 250;
const SEEK_GUARD_MS = 1500; // seek এর পর এই সময়ের pause কে user এর pause ধরব না
const RESUME_RETRIES = [150, 450, 1000];
const SPINNER_DELAY = 350; // এর কম সময়ের buffering এ spinner দেখাবে না
const PAUSE_SYNC_DELAY = 800;

const clamp = (v: number, min: number, max: number) =>
  Math.min(Math.max(v, min), max);

const lockPortrait = () =>
  ScreenOrientation.lockAsync(
    ScreenOrientation.OrientationLock.PORTRAIT_UP,
  ).catch(() => {});

const lockLandscape = () =>
  ScreenOrientation.lockAsync(
    ScreenOrientation.OrientationLock.LANDSCAPE,
  ).catch(() => {});

const VideoFullScreen = ({ player, visible, onClose }: Props) => {
  const { width: SCREEN_W, height: SCREEN_H } = useWindowDimensions();
  const isLandscape = SCREEN_W > SCREEN_H;

  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [isSeeking, setIsSeeking] = useState(false);
  const [progress, setProgress] = useState(0);
  const [buffered, setBuffered] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [is2x, setIs2x] = useState(false);
  const [showControls, setShowControls] = useState(true);
  const [captionExpanded, setCaptionExpanded] = useState(false);
  const [seekHint, setSeekHint] = useState<"left" | "right" | null>(null);

  const seekHintOpacity = useRef(new Animated.Value(0)).current;

  const playerRef = useRef<any>(player);
  playerRef.current = player;

  // user কী চায়: true = চলবে, false = pause থাকবে
  const wantsPlayRef = useRef(true);
  const guardUntilRef = useRef(0);
  const pendingSeekRef = useRef<{ time: number; until: number } | null>(null);
  const resumeTimers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const pauseSyncTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const durationRef = useRef(0);
  const isSeekingRef = useRef(false);
  const is2xActiveRef = useRef(false);
  const showControlsRef = useRef(true);
  showControlsRef.current = showControls;
  const captionExpandedRef = useRef(false);
  captionExpandedRef.current = captionExpanded;

  const wasVisibleRef = useRef(false);
  const visibleRef = useRef(visible);
  visibleRef.current = visible;

  const dragStartRatioRef = useRef(0);
  const scrubRatioRef = useRef<number | null>(null);

  const controlsTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const singleTapTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const seekReleaseTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastTapRef = useRef<number | null>(null);

  const trackWidthRef = useRef(0);
  trackWidthRef.current = getTrackWidth(SCREEN_W, isLandscape);

  const clearControlsTimer = useCallback(() => {
    if (controlsTimer.current) {
      clearTimeout(controlsTimer.current);
      controlsTimer.current = null;
    }
  }, []);

  const clearPlaybackTimers = useCallback(() => {
    resumeTimers.current.forEach(clearTimeout);
    resumeTimers.current = [];
    if (pauseSyncTimer.current) {
      clearTimeout(pauseSyncTimer.current);
      pauseSyncTimer.current = null;
    }
  }, []);

  // player কে user এর চাওয়া অবস্থায় রাখে
  const enforcePlayState = useCallback(() => {
    const p = playerRef.current;
    if (!p || !visibleRef.current) return;
    try {
      if (wantsPlayRef.current) {
        if (!p.playing) p.play();
      } else if (p.playing) {
        p.pause();
      }
    } catch {}
  }, []);

  const seekTo = useCallback(
    (time: number) => {
      const p = playerRef.current;
      const dur = durationRef.current;
      if (!p || dur <= 0) return;

      // একদম শেষে গেলে loop হয়ে যায়, তাই একটু আগে থামি
      const next = clamp(time, 0, Math.max(dur - 0.25, 0));
      const until = Date.now() + SEEK_GUARD_MS;

      guardUntilRef.current = until;
      pendingSeekRef.current = { time: next, until };
      p.currentTime = next;
      setCurrentTime(next);
      setProgress(next / dur);

      clearPlaybackTimers();
      enforcePlayState();
      resumeTimers.current = RESUME_RETRIES.map((ms) =>
        setTimeout(enforcePlayState, ms),
      );
    },
    [clearPlaybackTimers, enforcePlayState],
  );

  const showAndScheduleHide = useCallback(() => {
    clearControlsTimer();
    setShowControls(true);
    controlsTimer.current = setTimeout(() => {
      // pause থাকলে বা লেখা পড়ার সময় controls লুকাবে না
      if (
        wantsPlayRef.current &&
        !isSeekingRef.current &&
        !captionExpandedRef.current
      ) {
        setShowControls(false);
      }
    }, CONTROLS_HIDE_MS);
  }, [clearControlsTimer]);

  const toggleCaption = () => {
    const next = !captionExpandedRef.current;
    captionExpandedRef.current = next;
    setCaptionExpanded(next);
    showAndScheduleHide();
  };

  useEffect(() => {
    if (!visible) {
      if (wasVisibleRef.current) {
        wasVisibleRef.current = false;
        lockPortrait();
      }
      setIs2x(false);
      is2xActiveRef.current = false;
      pendingSeekRef.current = null;
      setSeekHint(null);
      setShowControls(true);
      setCaptionExpanded(false);
      captionExpandedRef.current = false;
      clearControlsTimer();
      clearPlaybackTimers();
      return;
    }

    wasVisibleRef.current = true;
    lockPortrait();

    wantsPlayRef.current = true;
    guardUntilRef.current = Date.now() + SEEK_GUARD_MS;
    setIsPlaying(true);
    setIsLoading(player.status === "loading");
    try {
      player.play();
    } catch {}

    const playingSub = player.addListener("playingChange", (e: any) => {
      if (pauseSyncTimer.current) {
        clearTimeout(pauseSyncTimer.current);
        pauseSyncTimer.current = null;
      }

      if (e.isPlaying) {
        if (!wantsPlayRef.current) enforcePlayState();
        return;
      }
      if (!wantsPlayRef.current) return;

      if (Date.now() < guardUntilRef.current) {
        resumeTimers.current.push(setTimeout(enforcePlayState, 80));
        return;
      }

      // বাইরের কোনো কারণে সত্যিই pause হলে button ঠিক করে দিই
      if (player.status !== "readyToPlay") return;
      pauseSyncTimer.current = setTimeout(() => {
        if (player.playing || player.status !== "readyToPlay") return;
        wantsPlayRef.current = false;
        setIsPlaying(false);
        setShowControls(true);
      }, PAUSE_SYNC_DELAY);
    });

    const statusSub = player.addListener("statusChange", (e: any) => {
      setIsLoading(e.status === "loading");
      if (e.status === "readyToPlay") enforcePlayState();
    });

    const appSub = AppState.addEventListener("change", (state) => {
      if (state === "active") return;
      wantsPlayRef.current = false;
      setIsPlaying(false);
      setShowControls(true);
      enforcePlayState();
    });

    showAndScheduleHide();

    return () => {
      playingSub.remove();
      statusSub.remove();
      appSub.remove();
      clearControlsTimer();
      clearPlaybackTimers();
    };
  }, [
    visible,
    player,
    showAndScheduleHide,
    clearControlsTimer,
    clearPlaybackTimers,
    enforcePlayState,
  ]);

  // অল্প সময়ের buffering এ spinner ঝলকাবে না
  useEffect(() => {
    if (!isLoading) {
      setIsBuffering(false);
      return;
    }
    const timer = setTimeout(() => setIsBuffering(true), SPINNER_DELAY);
    return () => clearTimeout(timer);
  }, [isLoading]);

  useEffect(() => {
    if (!visible || !showControls) return;

    const tick = () => {
      if (isSeekingRef.current) return;
      const rawDur = player.duration ?? 0;
      const dur = Number.isFinite(rawDur) && rawDur > 0 ? rawDur : 0;
      let cur = Math.max(player.currentTime ?? 0, 0);
      const buf = Math.max((player as any).bufferedPosition ?? 0, 0);

      // player নতুন জায়গায় না পৌঁছানো পর্যন্ত bar পেছনে লাফাবে না
      const pending = pendingSeekRef.current;
      if (pending) {
        if (Math.abs(cur - pending.time) < 1.5 || Date.now() > pending.until) {
          pendingSeekRef.current = null;
        } else {
          cur = pending.time;
        }
      }

      durationRef.current = dur;
      setDuration(dur);
      setCurrentTime(cur);
      setProgress(dur > 0 ? clamp(cur / dur, 0, 1) : 0);
      setBuffered(dur > 0 ? clamp(buf / dur, 0, 1) : 0);
    };

    tick();
    const interval = setInterval(tick, 250);
    return () => clearInterval(interval);
  }, [player, visible, showControls]);

  useEffect(() => {
    return () => {
      [controlsTimer, singleTapTimer, seekReleaseTimer].forEach((ref) => {
        if (ref.current) clearTimeout(ref.current);
      });
      clearPlaybackTimers();
      if (visibleRef.current) lockPortrait();
    };
  }, [clearPlaybackTimers]);

  const handlePlayPause = () => {
    const next = !wantsPlayRef.current;
    wantsPlayRef.current = next;
    guardUntilRef.current = next ? Date.now() + SEEK_GUARD_MS : 0;
    setIsPlaying(next);
    clearPlaybackTimers();
    enforcePlayState();

    if (next) {
      showAndScheduleHide();
    } else {
      clearControlsTimer();
      setShowControls(true);
    }
  };

  const seekBy = (delta: number) => {
    const p = playerRef.current;
    if (!p) return;
    // পরপর কয়েকবার চাপলে আগের target এর সাথে যোগ হবে
    const pending = pendingSeekRef.current;
    const base =
      pending && Date.now() < pending.until
        ? pending.time
        : (p.currentTime ?? 0);
    seekTo(base + delta);
  };

  const handleSeek = (delta: number) => {
    seekBy(delta);
    showAndScheduleHide();
  };

  const handleRotate = async () => {
    if (isLandscape) await lockPortrait();
    else await lockLandscape();
    showAndScheduleHide();
  };

  const handleClose = () => {
    clearPlaybackTimers();
    try {
      if (playerRef.current) playerRef.current.playbackRate = 1;
    } catch {}
    is2xActiveRef.current = false;
    setIs2x(false);
    lockPortrait();
    onClose();
  };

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

    // লেখা খোলা থাকলে ভিডিওতে tap করলে আগে সেটা গুটিয়ে যাবে
    if (captionExpandedRef.current) {
      toggleCaption();
      return;
    }

    const now = Date.now();
    const last = lastTapRef.current;

    if (last && now - last < DOUBLE_TAP_MS) {
      lastTapRef.current = null;
      if (singleTapTimer.current) {
        clearTimeout(singleTapTimer.current);
        singleTapTimer.current = null;
      }
      const isLeft = e.nativeEvent.locationX < SCREEN_W / 2;
      seekBy(isLeft ? -SEEK_STEP : SEEK_STEP);
      flashSeekHint(isLeft ? "left" : "right");
      return;
    }

    lastTapRef.current = now;
    singleTapTimer.current = setTimeout(() => {
      lastTapRef.current = null;
      singleTapTimer.current = null;
      toggleControls();
    }, DOUBLE_TAP_MS);
  };

  const start2x = () => {
    const p = playerRef.current;
    // pause থাকলে long press এ video চালু হবে না
    if (!p || !wantsPlayRef.current) return;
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

  const applyScrub = useCallback((ratio: number) => {
    scrubRatioRef.current = ratio;
    setProgress(ratio);
    setCurrentTime(ratio * durationRef.current);
  }, []);

  const finishScrub = useCallback(() => {
    if (scrubRatioRef.current != null) {
      seekTo(scrubRatioRef.current * durationRef.current);
    }
    scrubRatioRef.current = null;
    setIsSeeking(false);

    if (seekReleaseTimer.current) clearTimeout(seekReleaseTimer.current);
    seekReleaseTimer.current = setTimeout(() => {
      isSeekingRef.current = false;
      seekReleaseTimer.current = null;
    }, SEEK_RELEASE_DELAY);

    showAndScheduleHide();
  }, [seekTo, showAndScheduleHide]);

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

        const ratio = clamp(
          e.nativeEvent.locationX / (trackWidthRef.current || 1),
          0,
          1,
        );
        dragStartRatioRef.current = ratio;
        applyScrub(ratio);
      },
      onPanResponderMove: (_e, gesture) => {
        if (!isSeekingRef.current) return;
        const tw = trackWidthRef.current || 1;
        applyScrub(clamp(dragStartRatioRef.current + gesture.dx / tw, 0, 1));
      },
      onPanResponderRelease: () => {
        if (isSeekingRef.current) finishScrub();
      },
      onPanResponderTerminate: () => {
        if (isSeekingRef.current) finishScrub();
      },
    }),
  ).current;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={() => {
        if (captionExpandedRef.current) toggleCaption();
        else handleClose();
      }}
      supportedOrientations={["portrait", "landscape"]}
    >
      <StatusBar hidden />

      <View style={{ flex: 1, backgroundColor: "#000" }}>
        <VideoView
          player={player}
          style={{ width: SCREEN_W, height: SCREEN_H }}
          contentFit="contain"
          nativeControls={false}
          surfaceType="textureView"
        />

        <Pressable
          onPress={handleOverlayPress}
          onLongPress={start2x}
          delayLongPress={LONG_PRESS_MS}
          onPressOut={stop2x}
          style={StyleSheet.absoluteFill}
        />

        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          {seekHint && (
            <Animated.View
              style={{
                position: "absolute",
                top: 0,
                bottom: 0,
                [seekHint]: SCREEN_W * 0.1,
                justifyContent: "center",
                opacity: seekHintOpacity,
              }}
            >
              <GlassView
                radius={32}
                style={{
                  alignItems: "center",
                  paddingHorizontal: 20,
                  paddingVertical: 14,
                  gap: 4,
                }}
              >
                {seekHint === "left" ? (
                  <TimeBackwardIcon
                    width={28}
                    height={28}
                    color="#fff"
                    fill="#fff"
                  />
                ) : (
                  <TimeForwardIcon
                    width={28}
                    height={28}
                    color="#fff"
                    fill="#fff"
                  />
                )}
                <Text
                  style={{ color: "#fff", fontSize: 12, fontWeight: "700" }}
                >
                  10 সেকেন্ড
                </Text>
              </GlassView>
            </Animated.View>
          )}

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

          {isBuffering && !showControls && (
            <View
              style={[
                StyleSheet.absoluteFill,
                { alignItems: "center", justifyContent: "center" },
              ]}
            >
              <ActivityIndicator size="large" color="#fff" />
            </View>
          )}
        </View>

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
          containerW={SCREEN_W}
          containerH={SCREEN_H}
          captionExpanded={captionExpanded}
          onToggleCaption={toggleCaption}
          onInteract={showAndScheduleHide}
          onPlayPause={handlePlayPause}
          onClose={handleClose}
          onRotate={handleRotate}
          onSeekForward={() => handleSeek(SEEK_STEP)}
          onSeekBackward={() => handleSeek(-SEEK_STEP)}
          progressPanHandlers={progressPanResponder.panHandlers}
        />
      </View>
    </Modal>
  );
};

export default VideoFullScreen;
