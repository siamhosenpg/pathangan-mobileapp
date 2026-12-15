import { Ionicons } from "@expo/vector-icons";
import * as ImageManipulator from "expo-image-manipulator";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  ActivityIndicator,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import type { PickedImage } from "./types";

const MAX_ZOOM = 5;

const clampT = (t: number, k: number, base: number, frame: number) => {
  "worklet";
  const max = Math.max(0, (base * k - frame) / 2);
  return Math.min(max, Math.max(-max, t));
};

type Props = {
  uri: string;
  width: number;
  height: number;
  aspect: [number, number];
  maxWidth: number;
  compress: number;
  onBack: () => void;
  onDone: (img: PickedImage) => void;
  onError: () => void;
};

export default function ImageCropper({
  uri,
  width: imgW,
  height: imgH,
  aspect,
  maxWidth,
  compress,
  onBack,
  onDone,
  onError,
}: Props) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { width: screenW } = useWindowDimensions();
  const [busy, setBusy] = useState(false);

  const ratio = aspect[0] / aspect[1];
  const FW = screenW;
  const FH = FW / ratio;

  // ছবি frame-কে পুরো ঢেকে ফেলার মতো ন্যূনতম scale
  const s0 = Math.max(FW / imgW, FH / imgH);
  const baseW = imgW * s0;
  const baseH = imgH * s0;

  const scale = useSharedValue(1);
  const tx = useSharedValue(0);
  const ty = useSharedValue(0);
  const sScale = useSharedValue(1);
  const sTx = useSharedValue(0);
  const sTy = useSharedValue(0);

  const pan = Gesture.Pan()
    .onStart(() => {
      sTx.value = tx.value;
      sTy.value = ty.value;
    })
    .onUpdate((e) => {
      tx.value = clampT(sTx.value + e.translationX, scale.value, baseW, FW);
      ty.value = clampT(sTy.value + e.translationY, scale.value, baseH, FH);
    });

  const pinch = Gesture.Pinch()
    .onStart(() => {
      sScale.value = scale.value;
    })
    .onUpdate((e) => {
      const k = Math.min(MAX_ZOOM, Math.max(1, sScale.value * e.scale));
      scale.value = k;
      tx.value = clampT(tx.value, k, baseW, FW);
      ty.value = clampT(ty.value, k, baseH, FH);
    });

  const gesture = Gesture.Simultaneous(pan, pinch);

  const imageStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: tx.value },
      { translateY: ty.value },
      { scale: scale.value },
    ],
  }));

  const handleDone = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const eff = s0 * scale.value; // মূল ছবির 1px = স্ক্রিনে eff px

      let cw = Math.round(FW / eff);
      let ch = Math.round(cw / ratio);
      if (cw > imgW) {
        cw = imgW;
        ch = Math.round(cw / ratio);
      }
      if (ch > imgH) {
        ch = imgH;
        cw = Math.round(ch * ratio);
      }

      const x = Math.min(
        imgW - cw,
        Math.max(0, Math.round(imgW / 2 - tx.value / eff - cw / 2)),
      );
      const y = Math.min(
        imgH - ch,
        Math.max(0, Math.round(imgH / 2 - ty.value / eff - ch / 2)),
      );

      const actions: ImageManipulator.Action[] = [
        { crop: { originX: x, originY: y, width: cw, height: ch } },
      ];
      if (cw > maxWidth) actions.push({ resize: { width: maxWidth } });

      const r = await ImageManipulator.manipulateAsync(uri, actions, {
        compress,
        format: ImageManipulator.SaveFormat.JPEG,
      });
      onDone({ uri: r.uri, width: r.width, height: r.height });
    } catch {
      onError();
    } finally {
      setBusy(false);
    }
  };

  return (
    <View className="flex-1 bg-black" style={{ paddingTop: insets.top }}>
      <View className="flex-row items-center justify-between px-4 py-3">
        <TouchableOpacity
          onPress={onBack}
          disabled={busy}
          className="w-10 h-10 rounded-full items-center justify-center bg-white/10"
        >
          <Ionicons name="arrow-back" size={20} color="#fff" />
        </TouchableOpacity>

        <Text className="text-white text-base font-bold">
          {t("imagePicker.cropTitle")}
        </Text>

        <TouchableOpacity
          onPress={handleDone}
          disabled={busy}
          className="min-w-[84px] h-10 px-4 rounded-full items-center justify-center bg-accent"
        >
          {busy ? (
            <ActivityIndicator size="small" color="#fff" />
          ) : (
            <Text className="text-white font-semibold text-sm">
              {t("imagePicker.done")}
            </Text>
          )}
        </TouchableOpacity>
      </View>

      <View className="flex-1 items-center justify-center">
        <GestureDetector gesture={gesture}>
          <View
            style={{ width: FW, height: FH, overflow: "hidden" }}
            className="bg-neutral-900"
          >
            <Animated.Image
              source={{ uri }}
              resizeMode="cover"
              style={[
                {
                  position: "absolute",
                  left: (FW - baseW) / 2,
                  top: (FH - baseH) / 2,
                  width: baseW,
                  height: baseH,
                },
                imageStyle,
              ]}
            />
            {/* crop frame */}
            <View
              pointerEvents="none"
              className="absolute inset-0 border border-white/70"
            />
          </View>
        </GestureDetector>

        <Text className="text-white/60 text-xs mt-4">
          {t("imagePicker.cropHint")}
        </Text>
      </View>

      <View style={{ height: insets.bottom + 16 }} />
    </View>
  );
}
