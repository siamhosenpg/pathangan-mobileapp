// app/(tabs)/_layout.tsx
import * as Haptics from "expo-haptics";
import { Tabs } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useColorScheme } from "nativewind";
import { memo, useCallback, useEffect, useMemo, useState } from "react";
import {
  BackHandler,
  Dimensions,
  Platform,
  StyleSheet,
  View,
} from "react-native";
import {
  Gesture,
  GestureDetector,
  Pressable,
} from "react-native-gesture-handler";
import Animated, {
  cancelAnimation,
  Easing,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import {
  HomeBoldIcon,
  HomeIcon,
  PeopleBoldIcon,
  PeopleIcon,
  QuestionBoldIcon,
  QuestionIcon,
  SearchIcon,
  SheetBoldIcon,
  SheetIcon,
} from "@/assets/icon";
import NetworkBanner from "@/components/error/NetworkBanner";
import { DrawerContext } from "@/components/layout/menu/DrawerContext";
import { MenuDrawerContent } from "@/components/layout/menu/MenuDrawerContent";
import TermsGate from "@/components/layout/terms/TermsGate";
import AuthGuard from "@/components/ui/guard/AuthGuard";
import { getTabBarBottom, TAB_BAR_CONTENT_HEIGHT } from "@/utils/safeArea";
import { useTranslation } from "react-i18next";

const { width: SCREEN_W } = Dimensions.get("window");

// ---- Reveal animation settings ----
const DRAWER_WIDTH = SCREEN_W * 0.78;
const SCALE_END = 0.86; // aro soto korte chaile 0.8
const RADIUS_END = 28; // aro round korte chaile 36
const EDGE_WIDTH = 24; // closed obosthay baam edge swipe area
const TRANSLATE_X = DRAWER_WIDTH - ((1 - SCALE_END) * SCREEN_W) / 2 + 8;

// ---- Shadow / Border settings (ekhane tweak koro) ----
const SHOW_BORDER = false; // border ekdom remove korte false koro
const SHOW_SHADOW = false; // shadow ekdom remove korte false koro
const SHADOW_OPACITY = 0.08; // shadow koto halka (0.2 chilo)
const SHADOW_RADIUS = 10;
const ANDROID_ELEVATION = 4; // Android e shadow (12 chilo)
const BORDER_WIDTH = 1;

// iOS-style smooth curve
const TIMING = {
  duration: 340,
  easing: Easing.bezier(0.32, 0.72, 0, 1),
};
const SPRING = {
  damping: 26,
  stiffness: 240,
  mass: 0.8,
  overshootClamping: true,
};

// ---------------------------------------------------------------
// Haptic tab button — component er bairey, tai remount hoy na
// ---------------------------------------------------------------
function HapticTabButton(props: any) {
  return (
    <Pressable
      {...props}
      onPress={(e) => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        props.onPress?.(e);
      }}
    />
  );
}

// ---------------------------------------------------------------
// Tabs — memo kora, drawer open/close e re-render hobe na
// ---------------------------------------------------------------
const TabsNavigator = memo(function TabsNavigator() {
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === "dark";
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();

  const bg = isDark ? "#0f0f0f" : "#ffffff";
  const bottomSafe = getTabBarBottom(insets.bottom);
  const tabBarHeight = TAB_BAR_CONTENT_HEIGHT + bottomSafe;

  return (
    <View style={styles.tabsWrapper}>
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarShowLabel: true,
          tabBarActiveTintColor: isDark ? "#22c55e" : "#009439",
          tabBarInactiveTintColor: isDark ? "#fff" : "#222",
          tabBarStyle: {
            backgroundColor: bg,
            borderTopWidth: 1,
            borderTopColor: isDark ? "#2e2e2e" : "#e7e7e7",
            elevation: 0,
            shadowOpacity: 0,
            height: tabBarHeight,
            paddingBottom: bottomSafe,
            paddingHorizontal: 10,
          },
          tabBarItemStyle: {
            alignItems: "center",
            justifyContent: "center",
          },
          tabBarIconStyle: { marginTop: Platform.OS === "ios" ? 4 : 8 },
          tabBarLabelStyle: {
            fontSize: 9,
            fontWeight: "700",
            marginBottom: 0,
            marginTop: 4,
            textTransform: "capitalize",
          },
        }}
      >
        <Tabs.Screen
          name="feed"
          options={{
            tabBarButton: HapticTabButton,
            title: t("community"),
            tabBarIcon: ({ color, focused }) => {
              const Icon = focused ? HomeBoldIcon : HomeIcon;
              return <Icon width={24} height={24} color={color} />;
            },
          }}
        />
        <Tabs.Screen
          name="question"
          options={{
            tabBarButton: HapticTabButton,
            title: t("questions"),
            tabBarIcon: ({ color, focused }) => {
              const Icon = focused ? QuestionBoldIcon : QuestionIcon;
              return <Icon width={24} height={24} color={color} />;
            },
          }}
        />
        <Tabs.Screen
          name="search"
          options={{
            tabBarButton: HapticTabButton,
            title: t("search"),
            tabBarIcon: ({ color }) => (
              <SearchIcon width={24} height={24} color={color} />
            ),
          }}
        />
        <Tabs.Screen name="courses" options={{ href: null }} />
        <Tabs.Screen
          name="people"
          options={{
            tabBarButton: HapticTabButton,
            title: t("people"),
            tabBarIcon: ({ color, focused }) => {
              const Icon = focused ? PeopleBoldIcon : PeopleIcon;
              return <Icon width={24} height={24} color={color} />;
            },
          }}
        />
        <Tabs.Screen
          name="handouts"
          options={{
            tabBarButton: HapticTabButton,
            title: t("handouts"),
            tabBarIcon: ({ color, focused }) => {
              const Icon = focused ? SheetBoldIcon : SheetIcon;
              return <Icon width={24} height={24} color={color} />;
            },
          }}
        />
      </Tabs>

      <NetworkBanner bottomOffset={tabBarHeight} />
    </View>
  );
});

// ---------------------------------------------------------------
// Menu — memo kora
// ---------------------------------------------------------------
const MemoMenu = memo(MenuDrawerContent);

// ---------------------------------------------------------------
// Main layout
// ---------------------------------------------------------------
export default function TabLayout() {
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === "dark";

  const [open, setOpen] = useState(false);
  const progress = useSharedValue(0); // 0 = closed, 1 = open
  const startProgress = useSharedValue(0);

  const bg = isDark ? "#0f0f0f" : "#ffffff";
  const borderColor = isDark ? "#2e2e2e" : "#e2e2e2";

  const haptic = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }, []);

  const openDrawer = useCallback(() => {
    haptic();
    progress.value = withTiming(1, TIMING);
    setOpen(true);
  }, [haptic, progress]);

  const closeDrawer = useCallback(() => {
    progress.value = withTiming(0, TIMING);
    setOpen(false);
  }, [progress]);

  // Context stable — Header ar onno consumer gulo bar bar re-render hobe na
  const ctxValue = useMemo(
    () => ({ openDrawer, closeDrawer }),
    [openDrawer, closeDrawer],
  );

  // Android back button
  useEffect(() => {
    if (!open) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      closeDrawer();
      return true;
    });
    return () => sub.remove();
  }, [open, closeDrawer]);

  const onSettled = useCallback(
    (shouldOpen: boolean) => {
      setOpen(shouldOpen);
      if (shouldOpen) haptic();
    },
    [haptic],
  );

  // ---- Gestures ----
  const pan = Gesture.Pan()
    .activeOffsetX([-8, 8])
    .failOffsetY([-16, 16])
    .onStart(() => {
      cancelAnimation(progress);
      startProgress.value = progress.value;
    })
    .onUpdate((e) => {
      const next = startProgress.value + e.translationX / TRANSLATE_X;
      progress.value = Math.min(1, Math.max(0, next));
    })
    .onEnd((e) => {
      // velocity + position dekhe decide
      const projected = progress.value + (e.velocityX * 0.12) / TRANSLATE_X;
      const shouldOpen = projected > 0.5;

      progress.value = withSpring(shouldOpen ? 1 : 0, {
        ...SPRING,
        velocity: e.velocityX / TRANSLATE_X,
      });
      runOnJS(onSettled)(shouldOpen);
    });

  const tap = Gesture.Tap().onEnd((_e, success) => {
    if (success && progress.value > 0.5) {
      runOnJS(closeDrawer)();
    }
  });

  const overlayGesture = Gesture.Exclusive(pan, tap);

  // ---- Animated styles (sob UI thread e) ----
  const radius = useDerivedValue(() =>
    interpolate(progress.value, [0, 1], [0, RADIUS_END]),
  );

  // Menu: shudhu translateX + opacity
  const menuStyle = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0, 0.4, 1], [0, 0.7, 1]),
    transform: [{ translateX: interpolate(progress.value, [0, 1], [-40, 0]) }],
  }));

  // Page outer: move + scale + radius
  const contentStyle = useAnimatedStyle(() => ({
    borderRadius: radius.value,
    transform: [
      { translateX: progress.value * TRANSLATE_X },
      { scale: interpolate(progress.value, [0, 1], [1, SCALE_END]) },
    ],
  }));

  // Page inner: corner clip + border (border open hole fade-in hoy,
  // tai closed obosthay page-er kinara te kono line dekha jay na)
  const clipStyle = useAnimatedStyle(() => ({
    borderRadius: radius.value,
    borderColor: borderColor,
    borderWidth: SHOW_BORDER
      ? interpolate(
          progress.value,
          [0, 0.05, 1],
          [0, BORDER_WIDTH, BORDER_WIDTH],
        )
      : 0,
  }));

  // Overlay: layout change chara — translateX diye closed e shudhu edge dekhay
  const overlayStyle = useAnimatedStyle(() => ({
    transform: [
      {
        translateX: progress.value > 0.001 ? 0 : -(SCREEN_W - EDGE_WIDTH),
      },
    ],
  }));

  const dimStyle = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0, 1], [0, 0.08]),
  }));

  return (
    <DrawerContext.Provider value={ctxValue}>
      <AuthGuard>
        <StatusBar style={isDark ? "light" : "dark"} animated />
        <TermsGate />

        <View style={[styles.root, { backgroundColor: bg }]}>
          {/* ===== Pichoner Menu ===== */}
          <Animated.View
            style={[styles.menu, { width: DRAWER_WIDTH }, menuStyle]}
            pointerEvents={open ? "auto" : "none"}
          >
            <MemoMenu />
          </Animated.View>

          {/* ===== Main page ===== */}
          <Animated.View
            renderToHardwareTextureAndroid
            style={[
              styles.shadowLayer,
              { backgroundColor: bg },
              SHOW_SHADOW ? styles.shadowOn : null,
              contentStyle,
            ]}
          >
            <Animated.View
              style={[styles.clip, { backgroundColor: bg }, clipStyle]}
            >
              <TabsNavigator />

              {/* Gesture + dim layer */}
              <GestureDetector gesture={overlayGesture}>
                <Animated.View style={[styles.overlay, overlayStyle]}>
                  <Animated.View
                    pointerEvents="none"
                    style={[StyleSheet.absoluteFill, styles.dim, dimStyle]}
                  />
                </Animated.View>
              </GestureDetector>
            </Animated.View>
          </Animated.View>
        </View>
      </AuthGuard>
    </DrawerContext.Provider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  tabsWrapper: {
    flex: 1,
  },
  menu: {
    position: "absolute",
    top: 0,
    bottom: 0,
    left: 0,
  },
  shadowLayer: {
    flex: 1,
  },
  // Halka shadow — SHOW_SHADOW false hole eta apply hobe na
  shadowOn: {
    shadowColor: "#000",
    shadowOffset: { width: -2, height: 0 },
    shadowOpacity: SHADOW_OPACITY,
    shadowRadius: SHADOW_RADIUS,
    elevation: Platform.OS === "android" ? ANDROID_ELEVATION : 0,
  },
  clip: {
    flex: 1,
    overflow: "hidden",
  },
  overlay: {
    position: "absolute",
    top: 0,
    bottom: 0,
    left: 0,
    width: SCREEN_W,
    zIndex: 100,
  },
  dim: {
    backgroundColor: "#000",
  },
});
