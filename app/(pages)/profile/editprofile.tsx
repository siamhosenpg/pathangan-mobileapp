import { File } from "expo-file-system";
import { useColorScheme } from "nativewind";
import React, { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  ActivityIndicator,
  Alert,
  Image,
  ScrollView,
  Text,
  TextInput,
  TextInputProps,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import {
  useImagePicker,
  type PickedImage,
} from "@/components/image-picker/ImagePickerProvider";
import {
  useGetUserByUsernameQuery,
  useUpdateUserMutation,
} from "@/redux/api/userApi";
import { setUser } from "@/redux/features/auth/authSlice";
import { useAppDispatch, useAppSelector } from "@/redux/hooks";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";

import type { EducationEntry, WorkEntry } from "@/types/userTypes";

type IconName = React.ComponentProps<typeof Ionicons>["name"];
type ImageType = "profile" | "cover";

/* ---------- Image config ---------- */

const IMAGE_CONFIG: Record<
  ImageType,
  { aspect: [number, number]; maxWidth: number; compress: number }
> = {
  profile: { aspect: [1, 1], maxWidth: 512, compress: 0.8 }, // 1:1
  cover: { aspect: [3, 1], maxWidth: 1200, compress: 0.8 }, // 3:1 (= 6:2)
};

const GENDER_OPTIONS: { labelKey: string; value: string; icon: IconName }[] = [
  { labelKey: "profileData.genderMale", value: "male", icon: "man-outline" },
  {
    labelKey: "profileData.genderFemale",
    value: "female",
    icon: "woman-outline",
  },
  {
    labelKey: "profileData.genderOther",
    value: "other",
    icon: "transgender-outline",
  },
];

/* ---------- Reusable pieces ---------- */

const Section = ({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) => (
  <View className="mb-5">
    <Text className="text-text-secondary dark:text-dark-text-secondary text-sm font-bold mb-2 px-1">
      {title}
    </Text>
    <View className="bg-background-secondary dark:bg-dark-background-secondary border border-border dark:border-dark-border rounded-2xl p-4 gap-4">
      {children}
    </View>
  </View>
);

const Field = ({
  label,
  right,
  children,
}: {
  label: string;
  right?: React.ReactNode;
  children: React.ReactNode;
}) => (
  <View>
    <View className="flex-row items-center justify-between mb-1.5 px-0.5">
      <Text className="text-text-tertiary dark:text-dark-text-tertiary text-xs font-semibold">
        {label}
      </Text>
      {right}
    </View>
    {children}
  </View>
);

type InputProps = TextInputProps & {
  icon?: IconName;
  prefix?: string;
  isDark: boolean;
};

const Input = ({ icon, prefix, isDark, multiline, ...props }: InputProps) => {
  const [focused, setFocused] = useState(false);
  return (
    <View
      className={`flex-row rounded-xl border px-3.5 gap-2.5 bg-background dark:bg-dark-background ${
        multiline ? "items-start py-3" : "items-center h-12"
      } ${focused ? "border-accent" : "border-border dark:border-dark-border"}`}
    >
      {icon && (
        <Ionicons
          name={icon}
          size={17}
          color={focused ? "#00914d" : isDark ? "#8a8a8a" : "#6d6d6d"}
          style={multiline ? { marginTop: 2 } : undefined}
        />
      )}
      {prefix && (
        <Text className="text-text-tertiary dark:text-dark-text-tertiary text-sm">
          {prefix}
        </Text>
      )}
      <TextInput
        {...props}
        multiline={multiline}
        textAlignVertical={multiline ? "top" : "center"}
        onFocus={(e) => {
          setFocused(true);
          props.onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          props.onBlur?.(e);
        }}
        placeholderTextColor={isDark ? "#4a4a4a" : "#9ca3af"}
        className="flex-1 text-text dark:text-dark-text font-medium"
        style={
          multiline
            ? { minHeight: props.numberOfLines ? props.numberOfLines * 22 : 66 }
            : undefined
        }
      />
    </View>
  );
};

/* ---------- Screen ---------- */

export default function EditProfileScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const dispatch = useAppDispatch();
  const insets = useSafeAreaInsets();
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === "dark";
  const { user } = useAppSelector((state) => state.auth);
  const { pickImage, preload } = useImagePicker();

  const [updateUser, { isLoading }] = useUpdateUserMutation();

  const { data: fullUser, isLoading: userLoading } = useGetUserByUsernameQuery(
    user?.username ?? "",
    { skip: !user?.username, refetchOnMountOrArgChange: true },
  );

  const initialForm = useMemo(
    () => ({
      name: fullUser?.name || "",
      username: fullUser?.username || "",
      bio: fullUser?.bio || "",
      aboutText: fullUser?.aboutText || "",
      gender: fullUser?.gender || "",
      location: fullUser?.location || "",
    }),
    [fullUser],
  );

  const [form, setForm] = useState(initialForm);
  const [works, setWorks] = useState<WorkEntry[]>([]);
  const [educations, setEducations] = useState<EducationEntry[]>([]);
  const [profileImage, setProfileImage] = useState<PickedImage | null>(null);
  const [coverImage, setCoverImage] = useState<PickedImage | null>(null);

  // page-এ ঢুকলেই গ্যালারি background-এ load শুরু
  useEffect(() => {
    preload();
  }, [preload]);

  useEffect(() => {
    if (fullUser) {
      setForm(initialForm);
      setWorks(fullUser.work || []);
      setEducations(fullUser.educations || []);
    }
  }, [fullUser]);

  // কোনো পরিবর্তন হয়েছে কিনা
  const isDirty = useMemo(() => {
    if (profileImage || coverImage) return true;
    return (Object.keys(form) as (keyof typeof form)[]).some(
      (key) => form[key] !== initialForm[key],
    );
  }, [form, initialForm, profileImage, coverImage]);

  if (!user || userLoading) {
    return (
      <View className="flex-1 items-center justify-center bg-background dark:bg-dark-background">
        <ActivityIndicator color="#00914d" size="large" />
        <Text className="text-text-secondary dark:text-dark-text-secondary mt-3 text-sm">
          {t("profileData.loading")}
        </Text>
      </View>
    );
  }

  const handlePickImage = async (type: ImageType) => {
    const img = await pickImage(IMAGE_CONFIG[type]);
    if (!img) return;
    if (type === "profile") setProfileImage(img);
    else setCoverImage(img);
  };

  const handleChange = (key: string, value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleBack = () => {
    if (!isDirty) {
      router.back();
      return;
    }
    Alert.alert(
      t("profileData.unsavedTitle"),
      t("profileData.unsavedMessage"),
      [
        { text: t("profileData.stay"), style: "cancel" },
        {
          text: t("profileData.discard"),
          style: "destructive",
          onPress: () => router.back(),
        },
      ],
    );
  };

  const handleSubmit = async () => {
    if (!isDirty || isLoading) return;
    try {
      if (!fullUser?.userid) return;
      const formData = new FormData();
      Object.entries(form).forEach(([k, v]) => formData.append(k, v));
      formData.append("work", JSON.stringify(works));
      formData.append("educations", JSON.stringify(educations));

      if (profileImage) {
        const profileFile = new File(profileImage.uri);
        formData.append("profileImage", profileFile, "profile.jpg");
      }
      if (coverImage) {
        const coverFile = new File(coverImage.uri);
        formData.append("coverImage", coverFile, "cover.jpg");
      }

      const res = await updateUser({
        userid: fullUser.userid,
        formData,
      }).unwrap();
      dispatch(
        setUser({
          id: user.id,
          username: res.user.username,
          name: res.user.name,
          email: res.user.email,
          profileImage: res.user.profileImage,
          badges: res.user.badges,
          greenmarkVerified: res.user.greenmarkVerified,
        }),
      );
      router.back();
    } catch {
      Alert.alert(t("profileData.errorTitle"), t("profileData.updateFailed"));
    }
  };

  const coverUri = coverImage?.uri || fullUser?.coverImage;
  const avatarUri = profileImage?.uri || fullUser?.profileImage;

  return (
    <View
      className="flex-1 bg-background dark:bg-dark-background"
      style={{ paddingTop: insets.top }}
    >
      {/* Header */}
      <View className="flex-row items-center justify-between px-4 py-3">
        <TouchableOpacity
          onPress={handleBack}
          activeOpacity={0.7}
          className="w-10 h-10 rounded-full items-center justify-center bg-background-secondary dark:bg-dark-background-secondary"
        >
          <Ionicons
            name="arrow-back"
            size={20}
            color={isDark ? "#c4c4c4" : "#3a3a3a"}
          />
        </TouchableOpacity>

        <Text className="text-base font-bold text-text dark:text-dark-text">
          {t("profileData.title")}
        </Text>

        <TouchableOpacity
          onPress={handleSubmit}
          disabled={!isDirty || isLoading}
          activeOpacity={0.8}
          className={`min-w-[84px] h-10 px-4 rounded-full items-center justify-center ${
            isDirty
              ? "bg-accent"
              : "bg-background-tertiary dark:bg-dark-background-tertiary"
          }`}
        >
          {isLoading ? (
            <ActivityIndicator size="small" color="#fff" />
          ) : (
            <Text
              className={`font-semibold text-sm ${
                isDirty
                  ? "text-white"
                  : "text-text-tertiary dark:text-dark-text-tertiary"
              }`}
            >
              {t("profileData.save")}
            </Text>
          )}
        </TouchableOpacity>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingBottom: insets.bottom + 40 }}
      >
        {/* Cover — 3:1 */}
        <View className="px-4">
          <TouchableOpacity
            onPress={() => handlePickImage("cover")}
            activeOpacity={0.9}
            style={{ aspectRatio: 3 }}
            className="w-full rounded-3xl overflow-hidden bg-accent/10"
          >
            {coverUri ? (
              <Image
                source={{ uri: coverUri }}
                className="w-full h-full"
                resizeMode="cover"
              />
            ) : (
              <View className="flex-1 items-center justify-center gap-1.5">
                <Ionicons name="image-outline" size={26} color="#00914d" />
                <Text className="text-accent text-xs font-medium">
                  {t("profileData.changeCover")}
                </Text>
              </View>
            )}
            <View className="absolute bottom-3 right-3 flex-row items-center gap-1.5 bg-black/50 rounded-full px-3 py-1.5">
              <Ionicons name="camera-outline" size={14} color="#fff" />
              <Text className="text-white text-xs font-medium">
                {t("profileData.changeCover")}
              </Text>
            </View>
          </TouchableOpacity>
        </View>

        {/* Avatar — 1:1 */}
        <View className="items-center -mt-12 mb-6">
          <TouchableOpacity
            onPress={() => handlePickImage("profile")}
            activeOpacity={0.9}
          >
            <View className="w-24 h-24 rounded-full border-4 border-background dark:border-dark-background overflow-hidden bg-accent/20">
              {avatarUri ? (
                <Image
                  source={{ uri: avatarUri }}
                  className="w-full h-full"
                  resizeMode="cover"
                />
              ) : (
                <View className="flex-1 items-center justify-center">
                  <Text className="text-accent text-3xl font-bold">
                    {user.name?.charAt(0)?.toUpperCase()}
                  </Text>
                </View>
              )}
            </View>
            <View className="absolute bottom-0 right-0 w-8 h-8 rounded-full bg-accent items-center justify-center border-2 border-background dark:border-dark-background">
              <Ionicons name="camera" size={14} color="#fff" />
            </View>
          </TouchableOpacity>
          <Text className="text-text-tertiary dark:text-dark-text-tertiary text-xs mt-2">
            {t("profileData.changeProfilePhoto")}
          </Text>
        </View>

        {/* Form */}
        <View className="px-4">
          <Section title={t("profileData.sectionBasic")}>
            <Field label={t("profileData.fullName")}>
              <Input
                isDark={isDark}
                icon="person-outline"
                value={form.name}
                onChangeText={(v) => handleChange("name", v)}
                placeholder={t("profileData.fullNamePlaceholder")}
              />
            </Field>

            <Field label={t("profileData.username")}>
              <Input
                isDark={isDark}
                prefix="@"
                value={form.username}
                onChangeText={(v) => handleChange("username", v)}
                placeholder={t("profileData.usernamePlaceholder")}
                autoCapitalize="none"
                autoCorrect={false}
              />
            </Field>

            <Field label={t("profileData.location")}>
              <Input
                isDark={isDark}
                icon="location-outline"
                value={form.location}
                onChangeText={(v) => handleChange("location", v)}
                placeholder={t("profileData.locationPlaceholder")}
              />
            </Field>
          </Section>

          <Section title={t("profileData.sectionAbout")}>
            <Field
              label={t("profileData.bio")}
              right={
                <Text className="text-text-tertiary dark:text-dark-text-tertiary text-[11px]">
                  {t("profileData.charCount", { count: form.bio.length })}
                </Text>
              }
            >
              <Input
                isDark={isDark}
                multiline
                numberOfLines={3}
                value={form.bio}
                onChangeText={(v) => handleChange("bio", v)}
                placeholder={t("profileData.bioPlaceholder")}
              />
            </Field>

            <Field
              label={t("profileData.about")}
              right={
                <Text className="text-text-tertiary dark:text-dark-text-tertiary text-[11px]">
                  {t("profileData.charCount", {
                    count: form.aboutText.length,
                  })}
                </Text>
              }
            >
              <Input
                isDark={isDark}
                multiline
                numberOfLines={5}
                value={form.aboutText}
                onChangeText={(v) => handleChange("aboutText", v)}
                placeholder={t("profileData.aboutPlaceholder")}
              />
            </Field>
          </Section>

          <Section title={t("profileData.sectionPersonal")}>
            <Field label={t("profileData.gender")}>
              <View className="flex-row gap-2">
                {GENDER_OPTIONS.map((opt) => {
                  const selected = form.gender === opt.value;
                  return (
                    <TouchableOpacity
                      key={opt.value}
                      onPress={() => handleChange("gender", opt.value)}
                      activeOpacity={0.75}
                      className={`flex-1 items-center justify-center gap-1.5 py-3 rounded-xl border ${
                        selected
                          ? "bg-accent/10 border-accent"
                          : "bg-background dark:bg-dark-background border-border dark:border-dark-border"
                      }`}
                    >
                      <View
                        className={`w-9 h-9 rounded-full items-center justify-center ${
                          selected
                            ? "bg-accent"
                            : "bg-background-tertiary dark:bg-dark-background-tertiary"
                        }`}
                      >
                        <Ionicons
                          name={opt.icon}
                          size={18}
                          color={
                            selected ? "#fff" : isDark ? "#8a8a8a" : "#6d6d6d"
                          }
                        />
                      </View>
                      <Text
                        className={`text-xs font-semibold ${
                          selected
                            ? "text-accent"
                            : "text-text-secondary dark:text-dark-text-secondary"
                        }`}
                      >
                        {t(opt.labelKey)}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </Field>
          </Section>
        </View>
      </ScrollView>
    </View>
  );
}
