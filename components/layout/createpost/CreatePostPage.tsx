import { useImagePicker } from "@/components/image-picker/ImagePickerProvider";
import { baseApi } from "@/redux/api/baseApi";
import {
  useCreatePostMutation,
  useCreateQuestionPostMutation,
} from "@/redux/api/postApi";
import {
  failUpload,
  finishUpload,
  setProgress,
  startUpload,
} from "@/redux/features/upload/uploadSlice";
import { useAppSelector } from "@/redux/hooks";
import {
  POST_ERROR_FALLBACK,
  validateNormalPost,
  validateQuestion,
  type PostValidationError,
} from "@/utils/postValidation";
import { Ionicons } from "@expo/vector-icons";
import { File } from "expo-file-system";
import { useFocusEffect, useNavigation, useRouter } from "expo-router";
import { useColorScheme } from "nativewind";
import {
  ComponentRef,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useTranslation } from "react-i18next";
import {
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Video } from "react-native-compressor";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useDispatch } from "react-redux";
import { MediaItem } from "./MediaPreviewGrid";
import NormalPostForm, { PostFieldKey } from "./NormalPostForm";
import PostTypeSelector from "./PostTypeSelector";
import PrivacySelector from "./PrivacySelector";
import QuestionPostForm from "./QuestionPostForm";
import SubmitPostButton from "./SubmitPostButton";

type PostType = "post" | "question";
type Privacy = "public" | "private";
type ErrorKey =
  | "errMixedMedia"
  | "errSingleVideo"
  | "errPickFailed"
  | "errMaxMedia"
  | PostValidationError;

const MAX_MEDIA = 10;

/* কিবোর্ড খোলা অবস্থায় স্ক্রলের জন্য বাড়তি জায়গা */
const KEYBOARD_EXTRA_SPACE = 320;
/* ফোকাস করা ফিল্ড স্ক্রিনের উপর থেকে কতটা নিচে দেখাবে */
const SCROLL_TOP_OFFSET = 90;

const SAFE_IMAGE_EXTENSIONS = ["jpg", "jpeg", "png", "webp"];

/* ─────────── Video compress settings ─────────── */
const MB = 1024 * 1024;
const SKIP_COMPRESS_BELOW = 8 * MB;
const MAX_UPLOAD_BYTES = 60 * MB;
const TARGET_MAX_BYTES = 45 * MB;
const TARGET_BITRATE = 2_000_000;
const MIN_BITRATE = 500_000;
const VIDEO_MAX_SIZE = 1280;

type VideoInfo = { duration?: number; fileSize?: number };

/** uri theke extension ber kori. Unknown/HEIC hole safe default. */
const getExtension = (uri: string, type: "image" | "video") => {
  const ext = uri.split("?")[0].split(".").pop()?.toLowerCase();
  if (type === "video") return ext === "mov" ? "mov" : "mp4";
  return ext && SAFE_IMAGE_EXTENSIONS.includes(ext) ? ext : "jpg";
};

/**
 * ভিডিও compress করে। ছোট ভিডিও হলে original ই ফেরত দেয়।
 * temp = true মানে এটা আমাদের বানানো ফাইল, আপলোড শেষে ডিলিট করতে হবে।
 */
const compressVideo = async (
  uri: string,
  info: VideoInfo | undefined,
  onProgress: (p: number) => void,
): Promise<{ uri: string; temp: boolean }> => {
  if (info?.fileSize && info.fileSize < SKIP_COMPRESS_BELOW) {
    return { uri, temp: false };
  }

  const seconds = info?.duration ? info.duration / 1000 : 0;
  let bitrate = TARGET_BITRATE;
  if (seconds > 0) {
    const allowed = (TARGET_MAX_BYTES * 8) / seconds;
    bitrate = Math.max(MIN_BITRATE, Math.min(TARGET_BITRATE, allowed));
  }

  let output: string;
  try {
    output = await Video.compress(
      uri,
      {
        compressionMethod: "manual",
        maxSize: VIDEO_MAX_SIZE,
        bitrate: Math.round(bitrate),
      },
      (p) => onProgress(p),
    );
  } catch (e) {
    console.log("COMPRESS ERROR:", e);
    // compress fail হলে original পাঠাই, তবে সেটা সার্ভার limit এর মধ্যে থাকলে
    if (info?.fileSize && info.fileSize <= MAX_UPLOAD_BYTES) {
      return { uri, temp: false };
    }
    throw e;
  }

  const temp = output !== uri;

  try {
    const size = new File(output).size;
    if (__DEV__) {
      console.log("Compressed size (MB):", (size / MB).toFixed(1));
    }
    if (size > MAX_UPLOAD_BYTES) {
      throw new Error("VIDEO_TOO_LARGE");
    }
  } catch (e: any) {
    if (e?.message === "VIDEO_TOO_LARGE") throw e;
    // size পড়তে না পারলে ignore করি
  }

  return { uri: output, temp };
};

export default function CreatePostPage() {
  const router = useRouter();
  // expo-router এর navigation type এ beforeRemove নেই, তাই any
  const navigation: any = useNavigation();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const { user } = useAppSelector((state) => state.auth);
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === "dark";
  const dispatch = useDispatch();
  const { pickMedia: openMediaPicker, preload } = useImagePicker();

  const [activeType, setActiveType] = useState<PostType>("post");
  const [privacy, setPrivacy] = useState<Privacy>("public");
  const [errorKey, setErrorKey] = useState<ErrorKey | "">("");

  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  const [media, setMedia] = useState<MediaItem[]>([]);

  const [questionText, setQuestionText] = useState("");
  const [questionTags, setQuestionTags] = useState("");

  const [formKey, setFormKey] = useState(0);

  const [createPost] = useCreatePostMutation();
  const [createQuestion] = useCreateQuestionPostMutation();

  const allowLeaveRef = useRef(false);
  const submitLockRef = useRef(false);
  const videoInfoRef = useRef<Record<string, VideoInfo>>({});

  useEffect(() => {
    preload();
  }, [preload]);

  /* ─────────── Keyboard scroll ─────────── */
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const fieldYRef = useRef<Record<PostFieldKey, number>>({
    title: 0,
    text: 0,
  });
  const formOffsetYRef = useRef(0);
  const focusedFieldRef = useRef<PostFieldKey | null>(null);
  const [isInputFocused, setIsInputFocused] = useState(false);

  const scrollToField = useCallback((key: PostFieldKey, delay = 0) => {
    setTimeout(() => {
      const y = formOffsetYRef.current + fieldYRef.current[key];
      scrollRef.current?.scrollTo({
        y: Math.max(y - SCROLL_TOP_OFFSET, 0),
        animated: true,
      });
    }, delay);
  }, []);

  const handleFieldLayout = useCallback((key: PostFieldKey, y: number) => {
    fieldYRef.current[key] = y;
  }, []);

  const handleFieldFocus = useCallback(
    (key: PostFieldKey) => {
      focusedFieldRef.current = key;
      setIsInputFocused(true);
      scrollToField(key, 150);
      scrollToField(key, 400);
    },
    [scrollToField],
  );

  const handleFieldBlur = useCallback((key: PostFieldKey) => {
    if (focusedFieldRef.current === key) {
      focusedFieldRef.current = null;
      setIsInputFocused(false);
    }
  }, []);

  const handleTextContentSizeChange = useCallback(() => {
    if (focusedFieldRef.current === "text") {
      scrollToField("text", 50);
    }
  }, [scrollToField]);

  const hasUnsavedChanges =
    title.trim().length > 0 ||
    text.trim().length > 0 ||
    media.length > 0 ||
    questionText.trim().length > 0 ||
    questionTags.trim().length > 0;

  /* ─────────── Live validation ─────────── */
  const validationError = useMemo<PostValidationError | null>(
    () =>
      activeType === "post"
        ? validateNormalPost({ title, text })
        : validateQuestion(questionText),
    [activeType, title, text, questionText],
  );

  const canSubmit = validationError === null;

  const hasTyped =
    activeType === "post"
      ? title.trim().length > 0 || text.trim().length > 0
      : questionText.trim().length > 0;

  const liveHint =
    hasTyped && validationError
      ? t(`postData.${validationError}`, {
          defaultValue: POST_ERROR_FALLBACK[validationError],
        })
      : "";

  /* ─────────── Form reset ─────────── */
  const resetForm = useCallback(() => {
    setTitle("");
    setText("");
    setMedia([]);
    setQuestionText("");
    setQuestionTags("");
    setActiveType("post");
    setPrivacy("public");
    setErrorKey("");
    setIsInputFocused(false);
    focusedFieldRef.current = null;
    setFormKey((k) => k + 1);
  }, []);

  useFocusEffect(
    useCallback(() => {
      allowLeaveRef.current = false;
      submitLockRef.current = false;
    }, []),
  );

  /* ─────────── Back confirmation ─────────── */
  useEffect(() => {
    const unsubscribe = navigation.addListener("beforeRemove", (e: any) => {
      if (allowLeaveRef.current || !hasUnsavedChanges) return;

      e.preventDefault();

      Alert.alert(t("postData.discardTitle"), t("postData.discardMessage"), [
        { text: t("postData.stay"), style: "cancel" },
        {
          text: t("postData.discard"),
          style: "destructive",
          onPress: () => navigation.dispatch(e.data.action),
        },
      ]);
    });

    return unsubscribe;
  }, [navigation, hasUnsavedChanges, t]);

  /* ─────────── Media ─────────── */
  const pickMedia = async () => {
    try {
      if (media.some((m) => m.type === "video")) {
        setErrorKey("errSingleVideo");
        return;
      }

      const remaining = MAX_MEDIA - media.length;
      if (remaining <= 0) {
        setErrorKey("errMaxMedia");
        return;
      }

      const hasExistingImages = media.length > 0;

      const assets = await openMediaPicker({
        max: remaining,
        allowVideo: !hasExistingImages,
        maxWidth: 1600,
        compress: 0.85,
      });
      if (assets.length === 0) return;

      const pickedVideo = assets.find((a) => a.type === "video");

      if (pickedVideo) {
        if (assets.length > 1 || media.length > 0) {
          setErrorKey("errMixedMedia");
          return;
        }

        videoInfoRef.current[pickedVideo.uri] = {
          duration: pickedVideo.duration,
          fileSize: pickedVideo.fileSize,
        };
      }

      const picked: MediaItem[] = assets
        .filter((a) => !media.some((m) => m.uri === a.uri))
        .map((a) => ({
          uri: a.uri,
          type: a.type,
          fileName: a.fileName,
          thumbnail: a.type === "video" ? a.uri : undefined,
        }));

      if (picked.length === 0) return;

      const merged = [...media, ...picked];

      setErrorKey("");
      setMedia(merged.slice(0, MAX_MEDIA));
    } catch {
      setErrorKey("errPickFailed");
    }
  };

  const buildFormData = (items: MediaItem[], formData: FormData) => {
    items.forEach((m, i) => {
      const ext = getExtension(m.uri, m.type === "video" ? "video" : "image");
      const fileName = `upload-${Date.now()}-${i}.${ext}`;
      const file = new File(m.uri);
      formData.append("media", file, fileName);
    });
  };

  /* ─────────── Submit ─────────── */
  const handleSubmit = async () => {
    if (submitLockRef.current) return;
    setErrorKey("");

    const guardError =
      activeType === "post"
        ? validateNormalPost({ title, text })
        : validateQuestion(questionText);

    if (guardError) {
      setErrorKey(guardError);
      scrollRef.current?.scrollTo({ y: 0, animated: true });
      return;
    }

    submitLockRef.current = true;

    const payload = {
      type: activeType,
      title: title.trim(),
      text: text.trim(),
      media,
      questionText: questionText.trim(),
      tags: questionTags
        .split(",")
        .map((tag) => tag.trim())
        .filter(Boolean),
      privacy,
    };

    resetForm();

    allowLeaveRef.current = true;
    router.replace("/(tabs)/feed" as any);

    setTimeout(() => {
      allowLeaveRef.current = false;
    }, 600);

    dispatch(startUpload());

    const isPost = payload.type === "post";
    const videoItems = isPost
      ? payload.media.filter((m) => m.type === "video")
      : [];
    const hasVideo = videoItems.length > 0;
    const hasMedia = isPost && payload.media.length > 0;

    const COMPRESS_SHARE = hasVideo ? 50 : 0;

    let lastReported = 0;
    const report = (value: number) => {
      const next = Math.min(Math.round(value), 99);
      if (next > lastReported) {
        lastReported = next;
        dispatch(setProgress(next));
      }
    };

    const tempUris: string[] = [];
    let interval: ReturnType<typeof setInterval> | undefined;
    // কোন ধাপে fail হলো সেটা জানার জন্য
    let stage = "প্রস্তুতি";

    try {
      if (isPost) {
        let mediaToUpload = payload.media;

        if (hasVideo) {
          stage = "ভিডিও কম্প্রেস";
          const processed: MediaItem[] = [];
          let videoIndex = 0;

          for (const item of payload.media) {
            if (item.type !== "video") {
              processed.push(item);
              continue;
            }
            const idx = videoIndex++;
            const out = await compressVideo(
              item.uri,
              videoInfoRef.current[item.uri],
              (p) => report(((idx + p) / videoItems.length) * COMPRESS_SHARE),
            );
            if (out.temp) tempUris.push(out.uri);
            processed.push({ ...item, uri: out.uri });
          }
          mediaToUpload = processed;
          report(COMPRESS_SHARE);
        }

        let fakeProgress = Math.max(lastReported, COMPRESS_SHARE);
        const increment = hasMedia ? 0.8 : 8;
        const cap = hasMedia ? 95 : 85;
        interval = setInterval(() => {
          fakeProgress += increment;
          if (fakeProgress < cap) {
            report(fakeProgress);
          } else if (interval) {
            clearInterval(interval);
          }
        }, 200);

        stage = "আপলোড";
        const formData = new FormData();
        if (payload.title) formData.append("title", payload.title);
        formData.append("text", payload.text);
        formData.append("privacy", payload.privacy);
        buildFormData(mediaToUpload, formData);
        await createPost(formData).unwrap();
      } else {
        stage = "আপলোড";
        let fakeProgress = 0;
        interval = setInterval(() => {
          fakeProgress += 8;
          if (fakeProgress < 85) {
            report(fakeProgress);
          } else if (interval) {
            clearInterval(interval);
          }
        }, 200);

        await createQuestion({
          questionText: payload.questionText,
          tags: payload.tags,
          privacy: payload.privacy,
        }).unwrap();
      }

      if (interval) clearInterval(interval);
      dispatch(setProgress(100));
      dispatch(finishUpload());
    } catch (err: any) {
      if (interval) clearInterval(interval);
      console.log("UPLOAD ERROR:", JSON.stringify(err, null, 2), err?.message);

      // আসল কারণ progress bar-এ দেখাই
      const code = err?.originalStatus ?? err?.status;
      const reason =
        err?.data?.message ?? err?.error ?? err?.message ?? "অজানা সমস্যা";
      dispatch(failUpload(`${stage}: ${code ? `[${code}] ` : ""}${reason}`));

      const status = err?.status;
      const uncertain =
        status === "TIMEOUT_ERROR" ||
        status === "FETCH_ERROR" ||
        (typeof status === "number" && status >= 500);
      if (uncertain) {
        dispatch(baseApi.util.invalidateTags(["Post", "Feed"]));
      }
    } finally {
      for (const u of tempUris) {
        try {
          const f = new File(u);
          if (f.exists) f.delete();
        } catch {
          // ডিলিট ব্যর্থ হলে ignore
        }
      }
      submitLockRef.current = false;
    }
  };

  const errorMessage = errorKey
    ? t(`postData.${errorKey}`, {
        defaultValue:
          POST_ERROR_FALLBACK[errorKey as PostValidationError] ?? errorKey,
      })
    : "";

  return (
    <View
      className="flex-1 bg-background dark:bg-dark-background"
      style={{ paddingTop: insets.top }}
    >
      {/* Header */}
      <View className="flex-row items-center gap-3 px-4 py-3">
        <TouchableOpacity
          onPress={() => router.back()}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityLabel={t("postData.close")}
          className="w-9 h-9 rounded-full items-center justify-center bg-background-secondary dark:bg-dark-background-secondary"
        >
          <Ionicons
            name="close"
            size={20}
            color={isDark ? "#f1f1f1" : "#1b1b1b"}
          />
        </TouchableOpacity>

        <Text className="flex-1 text-lg font-bold text-text dark:text-dark-text">
          {activeType === "post"
            ? t("postData.newPost")
            : t("postData.newQuestion")}
        </Text>

        <SubmitPostButton
          label={
            activeType === "post"
              ? t("postData.submitPost")
              : t("postData.submitQuestion")
          }
          disabled={!canSubmit}
          onPress={handleSubmit}
        />
      </View>

      {/* Type selector */}
      <PostTypeSelector
        active={activeType}
        types={["post", "question"]}
        onChange={(next) => {
          setActiveType(next as PostType);
          setErrorKey("");
        }}
      />

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <ScrollView
          ref={scrollRef}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{
            padding: 16,
            gap: 16,
            paddingBottom:
              insets.bottom + 40 + (isInputFocused ? KEYBOARD_EXTRA_SPACE : 0),
          }}
        >
          {/* User row + Privacy */}
          <View className="flex-row items-center gap-3">
            <View className="w-12 h-12 rounded-full overflow-hidden bg-accent/20 items-center justify-center border border-border dark:border-dark-border">
              {user?.profileImage ? (
                <Image
                  source={{ uri: user.profileImage }}
                  style={{ width: "100%", height: "100%" }}
                  resizeMode="cover"
                />
              ) : (
                <Text className="text-accent font-bold text-lg">
                  {user?.name?.charAt(0).toUpperCase()}
                </Text>
              )}
            </View>

            <View className="flex-1 gap-1">
              <Text
                className="text-text dark:text-dark-text text-[15px] font-semibold"
                numberOfLines={1}
              >
                {user?.name}
              </Text>
              <PrivacySelector
                value={privacy}
                onChange={setPrivacy}
                isDark={isDark}
              />
            </View>
          </View>

          {/* Error */}
          {errorKey ? (
            <View className="flex-row items-center gap-2 bg-red-500/10 border border-red-500/30 px-4 py-3 rounded-2xl">
              <Ionicons name="alert-circle-outline" size={18} color="#f87171" />
              <Text className="text-red-400 text-sm flex-1">
                {errorMessage}
              </Text>
              <TouchableOpacity onPress={() => setErrorKey("")} hitSlop={10}>
                <Ionicons name="close" size={16} color="#f87171" />
              </TouchableOpacity>
            </View>
          ) : null}

          {/* Live hint */}
          {!errorKey && liveHint ? (
            <View className="flex-row items-center gap-2 px-1">
              <Ionicons
                name="information-circle-outline"
                size={16}
                color={isDark ? "#888" : "#999"}
              />
              <Text className="text-text-tertiary dark:text-dark-text-tertiary text-xs flex-1">
                {liveHint}
              </Text>
            </View>
          ) : null}

          {/* Forms */}
          {activeType === "post" ? (
            <View
              onLayout={(e) => {
                formOffsetYRef.current = e.nativeEvent.layout.y;
              }}
            >
              <NormalPostForm
                key={`post-${formKey}`}
                title={title}
                setTitle={setTitle}
                text={text}
                setText={setText}
                media={media}
                onRemoveMedia={(i) =>
                  setMedia((prev) => prev.filter((_, j) => j !== i))
                }
                onPickMedia={pickMedia}
                isDark={isDark}
                onFieldFocus={handleFieldFocus}
                onFieldBlur={handleFieldBlur}
                onFieldLayout={handleFieldLayout}
                onTextContentSizeChange={handleTextContentSizeChange}
              />
            </View>
          ) : (
            <QuestionPostForm
              key={`question-${formKey}`}
              questionText={questionText}
              setQuestionText={setQuestionText}
              tags={questionTags}
              setTags={setQuestionTags}
              isDark={isDark}
            />
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}
