import { Ionicons } from "@expo/vector-icons";
import { File } from "expo-file-system";
import * as ImageManipulator from "expo-image-manipulator";
import * as MediaLibrary from "expo-media-library/legacy";
import React, {
  createContext,
  memo,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useTranslation } from "react-i18next";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  Linking,
  Modal,
  Platform,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import ImageCropper from "./ImageCropper";
import type {
  PickedImage,
  PickedMedia,
  PickManyOptions,
  PickMediaOptions,
  PickOptions,
} from "./types";

export type {
  PickedImage,
  PickedMedia,
  PickManyOptions,
  PickMediaOptions,
  PickOptions,
} from "./types";

const PAGE_SIZE = 60;
const COLUMNS = 3;
const GAP = 2;
const DEFAULT_MAX_WIDTH = 1600;
const DEFAULT_COMPRESS = 0.8;
const SAFE_IMAGE_EXT = /\.(jpe?g|png|webp)(\?.*)?$/i;

type Ctx = {
  /** একটা ছবি বাছাই। aspect দিলে crop screen আসবে। cancel করলে null */
  pickImage: (options?: PickOptions) => Promise<PickedImage | null>;
  /** একাধিক ছবি বাছাই (crop ছাড়া) */
  pickImages: (options?: PickManyOptions) => Promise<PickedImage[]>;
  /** ছবি + ভিডিও বাছাই (ভিডিও সর্বোচ্চ ১টা, ছবির সাথে মেশানো যাবে না) */
  pickMedia: (options?: PickMediaOptions) => Promise<PickedMedia[]>;
  /** গ্যালারি আগে থেকে load করে রাখে (page-এ ঢুকে call করলে ভালো) */
  preload: () => void;
};

const ImagePickerContext = createContext<Ctx | null>(null);

export const useImagePicker = () => {
  const ctx = useContext(ImagePickerContext);
  if (!ctx) {
    throw new Error("useImagePicker must be used inside <ImagePickerProvider>");
  }
  return ctx;
};

type Request = {
  multiple: boolean;
  allowVideo: boolean;
  aspect?: [number, number];
  max: number;
  maxWidth: number;
  compress: number;
  resolve: (v: PickedMedia[] | null) => void;
};

const isVideoAsset = (a: MediaLibrary.Asset) =>
  a.mediaType === MediaLibrary.MediaType.video;

const formatDuration = (sec: number) => {
  const s = Math.max(0, Math.round(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${r < 10 ? "0" : ""}${r}`;
};

const getSize = (uri: string) =>
  new Promise<{ width: number; height: number }>((resolve, reject) =>
    Image.getSize(uri, (width, height) => resolve({ width, height }), reject),
  );

/** ছবি বড় হলে ছোট করে, আর HEIC/অচেনা format হলে JPEG করে */
const finalize = async (
  uri: string,
  width: number,
  height: number,
  maxWidth: number,
  compress: number,
): Promise<PickedImage> => {
  const needsConvert = !SAFE_IMAGE_EXT.test(uri);
  const needsResize = width > maxWidth;
  if (!needsConvert && !needsResize) return { uri, width, height };

  const r = await ImageManipulator.manipulateAsync(
    uri,
    needsResize ? [{ resize: { width: maxWidth } }] : [],
    { compress, format: ImageManipulator.SaveFormat.JPEG },
  );
  return { uri: r.uri, width: r.width, height: r.height };
};

const resolveLocalUri = async (asset: MediaLibrary.Asset) => {
  if (Platform.OS === "ios") {
    const info = await MediaLibrary.getAssetInfoAsync(asset);
    return info.localUri ?? asset.uri;
  }
  return asset.uri;
};

/** একটা asset-কে final PickedMedia বানায় (ছবি হলে resize, ভিডিও হলে শুধু তথ্য) */
const toPickedMedia = async (
  asset: MediaLibrary.Asset,
  maxWidth: number,
  compress: number,
): Promise<PickedMedia> => {
  const uri = await resolveLocalUri(asset);

  if (isVideoAsset(asset)) {
    let fileSize: number | undefined;
    try {
      fileSize = new File(uri).size;
    } catch {
      // size না পেলে undefined থাকবে, compress তখন সবসময় চলবে
    }
    return {
      uri,
      width: asset.width,
      height: asset.height,
      type: "video",
      duration:
        asset.duration > 0 ? Math.round(asset.duration * 1000) : undefined,
      fileSize,
      fileName: asset.filename,
    };
  }

  const { width, height } = await getSize(uri);
  const img = await finalize(uri, width, height, maxWidth, compress);
  return { ...img, type: "image", fileName: asset.filename };
};

/* ---------- Grid item ---------- */

const GridItem = memo(function GridItem({
  asset,
  size,
  order,
  loading,
  onPress,
}: {
  asset: MediaLibrary.Asset;
  size: number;
  order: number; // multi-select হলে 1,2,3… নাহলে 0
  loading: boolean;
  onPress: (a: MediaLibrary.Asset) => void;
}) {
  const video = isVideoAsset(asset);
  return (
    <TouchableOpacity
      activeOpacity={0.8}
      onPress={() => onPress(asset)}
      style={{ width: size, height: size, marginRight: GAP, marginBottom: GAP }}
      className="bg-background-tertiary dark:bg-dark-background-tertiary"
    >
      <Image
        source={{ uri: asset.uri }}
        style={{ width: size, height: size }}
        resizeMode="cover"
      />

      {video && (
        <View className="absolute bottom-1.5 left-1.5 flex-row items-center gap-1 bg-black/60 rounded-full px-2 py-0.5">
          <Ionicons name="videocam" size={11} color="#fff" />
          <Text className="text-white text-[11px] font-semibold">
            {formatDuration(asset.duration)}
          </Text>
        </View>
      )}

      {order > 0 && (
        <>
          <View className="absolute inset-0 bg-accent/30 border-2 border-accent" />
          <View className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-accent items-center justify-center">
            <Text className="text-white text-xs font-bold">{order}</Text>
          </View>
        </>
      )}
      {loading && (
        <View className="absolute inset-0 items-center justify-center bg-black/40">
          <ActivityIndicator color="#fff" />
        </View>
      )}
    </TouchableOpacity>
  );
});

/* ---------- Provider ---------- */

export function ImagePickerProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { width: screenW } = useWindowDimensions();
  const itemSize = (screenW - GAP * (COLUMNS - 1)) / COLUMNS;

  const [assets, setAssets] = useState<MediaLibrary.Asset[]>([]);
  const [denied, setDenied] = useState(false);
  const [initialLoading, setInitialLoading] = useState(false);

  const cursor = useRef<string | undefined>(undefined);
  const hasNext = useRef(true);
  const loading = useRef(false);

  const [request, setRequest] = useState<Request | null>(null);
  const [step, setStep] = useState<"grid" | "crop">("grid");
  const [source, setSource] = useState<PickedImage | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [selected, setSelected] = useState<MediaLibrary.Asset[]>([]);
  const [processing, setProcessing] = useState(false);

  /* ----- gallery loading (ছবি + ভিডিও দুটোই, দেখানোর সময় filter) ----- */

  const fetchPage = useCallback(async (reset: boolean) => {
    if (loading.current) return;
    if (!reset && !hasNext.current) return;
    loading.current = true;
    try {
      const page = await MediaLibrary.getAssetsAsync({
        first: PAGE_SIZE,
        after: reset ? undefined : cursor.current,
        mediaType: ["photo", "video"],
        sortBy: [[MediaLibrary.SortBy.creationTime, false]],
      });
      cursor.current = page.endCursor;
      hasNext.current = page.hasNextPage;
      setAssets((prev) => (reset ? page.assets : [...prev, ...page.assets]));
    } catch {
      // নীরবে ignore, grid খালি থাকবে
    } finally {
      loading.current = false;
    }
  }, []);

  const ensurePermission = useCallback(async () => {
    let p = await MediaLibrary.getPermissionsAsync(false, ["photo", "video"]);
    if (!p.granted && p.canAskAgain) {
      p = await MediaLibrary.requestPermissionsAsync(false, ["photo", "video"]);
    }
    setDenied(!p.granted);
    return p.granted;
  }, []);

  // permission আগে থেকেই থাকলে background-এ preload (permission চাইবে না)
  const preload = useCallback(() => {
    MediaLibrary.getPermissionsAsync(false, ["photo", "video"])
      .then((p) => {
        if (p.granted) fetchPage(true);
      })
      .catch(() => {});
  }, [fetchPage]);

  useEffect(() => {
    preload();
  }, [preload]);

  /* ----- open / close ----- */

  const reset = () => {
    setStep("grid");
    setSource(null);
    setBusyId(null);
    setSelected([]);
    setProcessing(false);
  };

  const open = useCallback(
    (cfg: Omit<Request, "resolve">): Promise<PickedMedia[] | null> =>
      new Promise((resolve) => {
        // আগের request খোলা থাকলে সেটা cancel
        setRequest((prev) => {
          prev?.resolve(null);
          return { ...cfg, resolve };
        });
        reset();

        // grid সাথে সাথে দেখাও, permission আর refresh পেছনে চলুক
        (async () => {
          const ok = await ensurePermission();
          if (!ok) return;
          if (assets.length === 0) setInitialLoading(true);
          await fetchPage(true);
          setInitialLoading(false);
        })();
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ensurePermission, fetchPage],
  );

  const finish = (result: PickedMedia[] | null) => {
    request?.resolve(result);
    setRequest(null);
    reset();
  };

  const pickImage = useCallback(
    async (o: PickOptions = {}) => {
      const res = await open({
        multiple: false,
        allowVideo: false,
        aspect: o.aspect,
        max: 1,
        maxWidth: o.maxWidth ?? DEFAULT_MAX_WIDTH,
        compress: o.compress ?? DEFAULT_COMPRESS,
      });
      const first = res?.[0];
      return first
        ? { uri: first.uri, width: first.width, height: first.height }
        : null;
    },
    [open],
  );

  const pickImages = useCallback(
    async (o: PickManyOptions = {}) => {
      const res = await open({
        multiple: true,
        allowVideo: false,
        max: o.max ?? 10,
        maxWidth: o.maxWidth ?? DEFAULT_MAX_WIDTH,
        compress: o.compress ?? DEFAULT_COMPRESS,
      });
      return (res ?? []).map((m) => ({
        uri: m.uri,
        width: m.width,
        height: m.height,
      }));
    },
    [open],
  );

  const pickMedia = useCallback(
    async (o: PickMediaOptions = {}) => {
      const res = await open({
        multiple: true,
        allowVideo: o.allowVideo ?? true,
        max: o.max ?? 10,
        maxWidth: o.maxWidth ?? DEFAULT_MAX_WIDTH,
        compress: o.compress ?? DEFAULT_COMPRESS,
      });
      return res ?? [];
    },
    [open],
  );

  const showError = () =>
    Alert.alert(t("imagePicker.errorTitle"), t("imagePicker.loadFailed"));

  /* ----- selection ----- */

  const onPressAsset = useCallback(
    async (asset: MediaLibrary.Asset) => {
      if (!request || busyId || processing) return;

      if (request.multiple) {
        // আগে থেকে বাছা থাকলে বাদ দাও
        if (selected.some((a) => a.id === asset.id)) {
          setSelected((prev) => prev.filter((a) => a.id !== asset.id));
          return;
        }

        const video = isVideoAsset(asset);
        const hasVideo = selected.some(isVideoAsset);

        // ভিডিও শুধু একা বাছা যাবে, ছবির সাথে মেশানো যাবে না
        if (video && selected.length > 0) {
          Alert.alert(
            t("imagePicker.mixedTitle"),
            hasVideo
              ? t("imagePicker.singleVideo")
              : t("imagePicker.mixedMedia"),
          );
          return;
        }
        if (!video && hasVideo) {
          Alert.alert(t("imagePicker.mixedTitle"), t("imagePicker.mixedMedia"));
          return;
        }

        if (selected.length >= request.max) {
          Alert.alert(
            t("imagePicker.maxTitle"),
            t("imagePicker.maxReached", { count: request.max }),
          );
          return;
        }

        setSelected((prev) => [...prev, asset]);
        return;
      }

      // single select
      setBusyId(asset.id);
      try {
        if (request.aspect) {
          const uri = await resolveLocalUri(asset);
          const { width, height } = await getSize(uri);
          setSource({ uri, width, height });
          setStep("crop");
        } else {
          const media = await toPickedMedia(
            asset,
            request.maxWidth,
            request.compress,
          );
          finish([media]);
        }
      } catch {
        showError();
      } finally {
        setBusyId(null);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [request, busyId, processing, selected],
  );

  const confirmMultiple = async () => {
    if (!request || selected.length === 0 || processing) return;
    setProcessing(true);
    try {
      const out = await Promise.all(
        selected.map((a) =>
          toPickedMedia(a, request.maxWidth, request.compress),
        ),
      );
      finish(out);
    } catch {
      showError();
      setProcessing(false);
    }
  };

  /* ----- render ----- */

  const visibleAssets = useMemo(
    () =>
      request?.allowVideo ? assets : assets.filter((a) => !isVideoAsset(a)),
    [assets, request?.allowVideo],
  );

  const orderMap = useMemo(() => {
    const m = new Map<string, number>();
    selected.forEach((a, i) => m.set(a.id, i + 1));
    return m;
  }, [selected]);

  const ctx = useMemo(
    () => ({ pickImage, pickImages, pickMedia, preload }),
    [pickImage, pickImages, pickMedia, preload],
  );

  return (
    <ImagePickerContext.Provider value={ctx}>
      {children}

      <Modal
        visible={!!request}
        animationType="slide"
        statusBarTranslucent
        onRequestClose={() =>
          step === "crop" ? setStep("grid") : finish(null)
        }
      >
        <GestureHandlerRootView style={{ flex: 1 }}>
          {step === "crop" && source && request?.aspect ? (
            <ImageCropper
              uri={source.uri}
              width={source.width}
              height={source.height}
              aspect={request.aspect}
              maxWidth={request.maxWidth}
              compress={request.compress}
              onBack={() => setStep("grid")}
              onDone={(img) => finish([{ ...img, type: "image" }])}
              onError={showError}
            />
          ) : (
            <View
              className="flex-1 bg-background dark:bg-dark-background"
              style={{ paddingTop: insets.top }}
            >
              {/* Header */}
              <View className="flex-row items-center justify-between px-4 py-3">
                <TouchableOpacity
                  onPress={() => finish(null)}
                  className="w-10 h-10 rounded-full items-center justify-center bg-background-secondary dark:bg-dark-background-secondary"
                >
                  <Ionicons name="close" size={20} color="#888" />
                </TouchableOpacity>

                <Text className="text-base font-bold text-text dark:text-dark-text">
                  {request?.allowVideo
                    ? t("imagePicker.titleMedia")
                    : t("imagePicker.title")}
                </Text>

                {request?.multiple ? (
                  <TouchableOpacity
                    onPress={confirmMultiple}
                    disabled={selected.length === 0 || processing}
                    className={`min-w-[84px] h-10 px-4 rounded-full items-center justify-center ${
                      selected.length > 0
                        ? "bg-accent"
                        : "bg-background-tertiary dark:bg-dark-background-tertiary"
                    }`}
                  >
                    {processing ? (
                      <ActivityIndicator size="small" color="#fff" />
                    ) : (
                      <Text
                        className={`font-semibold text-sm ${
                          selected.length > 0
                            ? "text-white"
                            : "text-text-tertiary dark:text-dark-text-tertiary"
                        }`}
                      >
                        {t("imagePicker.done")}
                        {selected.length > 0 ? ` (${selected.length})` : ""}
                      </Text>
                    )}
                  </TouchableOpacity>
                ) : (
                  <View className="w-10" />
                )}
              </View>

              {/* Body */}
              {denied ? (
                <View className="flex-1 items-center justify-center px-8 gap-3">
                  <Ionicons name="lock-closed-outline" size={40} color="#888" />
                  <Text className="text-text dark:text-dark-text font-bold text-base text-center">
                    {t("imagePicker.permissionTitle")}
                  </Text>
                  <Text className="text-text-tertiary dark:text-dark-text-tertiary text-sm text-center">
                    {t("imagePicker.permissionMessage")}
                  </Text>
                  <TouchableOpacity
                    onPress={() => Linking.openSettings()}
                    className="mt-2 px-5 h-11 rounded-full bg-accent items-center justify-center"
                  >
                    <Text className="text-white font-semibold text-sm">
                      {t("imagePicker.openSettings")}
                    </Text>
                  </TouchableOpacity>
                </View>
              ) : visibleAssets.length === 0 && initialLoading ? (
                <View className="flex-1 items-center justify-center">
                  <ActivityIndicator color="#00914d" size="large" />
                </View>
              ) : visibleAssets.length === 0 ? (
                <View className="flex-1 items-center justify-center">
                  <Text className="text-text-tertiary dark:text-dark-text-tertiary text-sm">
                    {t("imagePicker.empty")}
                  </Text>
                </View>
              ) : (
                <FlatList
                  data={visibleAssets}
                  numColumns={COLUMNS}
                  keyExtractor={(a) => a.id}
                  extraData={orderMap}
                  renderItem={({ item }) => (
                    <GridItem
                      asset={item}
                      size={itemSize - (GAP * (COLUMNS - 1)) / COLUMNS}
                      order={orderMap.get(item.id) ?? 0}
                      loading={busyId === item.id}
                      onPress={onPressAsset}
                    />
                  )}
                  onEndReached={() => fetchPage(false)}
                  onEndReachedThreshold={0.6}
                  initialNumToRender={30}
                  maxToRenderPerBatch={30}
                  windowSize={7}
                  removeClippedSubviews
                  showsVerticalScrollIndicator={false}
                  contentContainerStyle={{ paddingBottom: insets.bottom + 16 }}
                />
              )}
            </View>
          )}
        </GestureHandlerRootView>
      </Modal>
    </ImagePickerContext.Provider>
  );
}
