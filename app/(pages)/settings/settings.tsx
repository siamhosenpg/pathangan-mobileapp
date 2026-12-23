import GreenMark from "@/components/ui/badges/GreenMark";
import FontSetting from "@/components/ui/setting/FontSetting";
import LanguageSwitcher from "@/components/ui/setting/LanguageSwitcher";
import SettingsCard from "@/components/ui/setting/SettingsCard";
import SettingsRow from "@/components/ui/setting/SettingsRow";
import VideoAutoplay from "@/components/ui/setting/VideoAutoplay";
import { useTheme } from "@/hooks/useTheme";
import { useLogoutMutation } from "@/redux/api/authApi";
import { useAppSelector } from "@/redux/hooks";
import { Ionicons } from "@expo/vector-icons";
import Constants from "expo-constants";
import { useRouter } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Alert,
  Image,
  ScrollView,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function SettingsScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { isDark, toggleTheme } = useTheme();
  const currentUser = useAppSelector((state) => state.auth.user);
  const [logout, { isLoading: isLoggingOut }] = useLogoutMutation();
  const [notifEnabled, setNotifEnabled] = useState(true);
  const version = Constants.expoConfig?.version;
  const accent = "#00914d";

  const handleLogout = () => {
    if (isLoggingOut) return;
    Alert.alert(t("settingData.logout"), t("sessionData.confirmLogout"), [
      { text: t("sessionData.cancel"), style: "cancel" },
      {
        text: t("settingData.logout"),
        style: "destructive",
        onPress: () => {
          logout();
        },
      },
    ]);
  };

  return (
    <SafeAreaView
      edges={["top"]}
      className="flex-1 bg-background dark:bg-dark-background"
    >
      <View className="flex-row items-center gap-3 px-5 pt-3 pb-3 border-b border-border dark:border-dark-border">
        <TouchableOpacity
          onPress={() => router.back()}
          className="w-9 h-9 rounded-full bg-background-secondary dark:bg-dark-background-secondary border border-border dark:border-dark-border items-center justify-center"
        >
          <Ionicons
            name="arrow-back"
            size={18}
            color={isDark ? "#f1f1f1" : "#1b1b1b"}
          />
        </TouchableOpacity>
        <Text className="text-lg font-semibold text-text dark:text-dark-text">
          {t("settingData.title")}
        </Text>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 32 }}
      >
        <TouchableOpacity
          onPress={() =>
            currentUser?.username &&
            router.push(
              `/(pages)/${encodeURIComponent(currentUser.username)}` as any,
            )
          }
          activeOpacity={0.7}
          className="flex-row items-center gap-4 mx-5 mt-5 mb-5 p-4 rounded-2xl bg-background-secondary dark:bg-dark-background-secondary border border-border dark:border-dark-border"
        >
          <View className="w-16 h-16 rounded-full border border-border dark:border-dark-border overflow-hidden bg-accent/20">
            {currentUser?.profileImage ? (
              <Image
                source={{ uri: currentUser.profileImage }}
                className="w-full h-full"
                resizeMode="cover"
              />
            ) : (
              <View className="w-full h-full items-center justify-center bg-accent-secondary">
                <Text className="text-4xl font-bold text-accent uppercase mt-1">
                  {currentUser?.name?.charAt(0).toUpperCase()}
                </Text>
              </View>
            )}
          </View>
          <View className="flex-1">
            <View className="flex-row items-center gap-1">
              <Text className="text-base font-semibold text-text dark:text-dark-text">
                {currentUser?.name}
              </Text>
              <GreenMark mark={!!currentUser?.greenmarkVerified} size={16} />
            </View>
            <Text className="text-sm text-text-tertiary dark:text-dark-text-tertiary mt-[2px]">
              @{currentUser?.username}
            </Text>
          </View>
          <View className="px-3 py-1 rounded-full border border-accent">
            <Text className="text-xs text-accent font-medium">
              {t("settingData.edit")}
            </Text>
          </View>
        </TouchableOpacity>

        <View className="px-5">
          <Text className="text-[11px] font-medium text-text-tertiary dark:text-dark-text-tertiary tracking-widest uppercase mb-2">
            {t("settingData.accountSection")}
          </Text>
          <SettingsCard>
            <SettingsRow
              icon="person-outline"
              iconBg={isDark ? "#09330946" : "#e8f5ee"}
              iconColor={accent}
              title={t("settingData.profileInfo")}
              subtitle={t("settingData.profileInfoSub")}
              onPress={() => router.push("/(pages)/profile/editprofile" as any)}
            />
            <SettingsRow
              icon="lock-closed-outline"
              iconBg={isDark ? "#1a2a3a" : "#e8f0f8"}
              iconColor="#5b9fd4"
              title={t("settingData.password")}
              subtitle={t("settingData.passwordSub")}
              onPress={() =>
                router.push("/(pages)/settings/change-password" as any)
              }
            />
            <SettingsRow
              icon="phone-portrait-outline"
              iconBg={isDark ? "#1a2a3a" : "#e8f0f8"}
              iconColor="#5b9fd4"
              title={t("sessionData.title")}
              subtitle={t("sessionData.subtitle")}
              onPress={() =>
                router.push("/(pages)/settings/login-activity" as any)
              }
            />
            <SettingsRow
              icon="notifications-outline"
              iconBg={isDark ? "#2e2510" : "#fdf6e8"}
              iconColor="#e09c2a"
              title={t("settingData.notifications")}
              subtitle={t("settingData.notificationsSub")}
              right={
                <Switch
                  value={notifEnabled}
                  onValueChange={setNotifEnabled}
                  trackColor={{ false: "#dddddd", true: accent }}
                  thumbColor="white"
                />
              }
            />
          </SettingsCard>
        </View>

        <View className="px-5">
          <Text className="text-[11px] font-medium text-text-tertiary dark:text-dark-text-tertiary tracking-widest uppercase mb-2">
            {t("settingData.appSection")}
          </Text>
          <SettingsCard>
            <SettingsRow
              icon="language-outline"
              iconBg={isDark ? "#1e1a2e" : "#f0eeff"}
              iconColor="#9b7fd4"
              title={t("settingData.language")}
              subtitle={t("settingData.languageSub")}
              right={<LanguageSwitcher />}
            />
            <SettingsRow
              icon="moon-outline"
              iconBg={isDark ? "#1a1a2e" : "#f0eeff"}
              iconColor="#9b7fd4"
              title={t("settingData.darkMode")}
              subtitle={isDark ? t("settingData.on") : t("settingData.off")}
              right={
                <Switch
                  value={isDark}
                  onValueChange={toggleTheme}
                  trackColor={{ false: "#dddddd", true: accent }}
                  thumbColor="white"
                />
              }
            />
            <SettingsRow
              icon="shield-outline"
              iconBg={isDark ? "#09330946" : "#e8f5ee"}
              iconColor={accent}
              title={t("settingData.privacy")}
              subtitle={t("settingData.privacySub")}
              onPress={() => router.push("/privacy" as any)}
            />
            <SettingsRow
              icon="sparkles-outline"
              iconBg={isDark ? "#09330946" : "#e8f5ee"}
              iconColor={accent}
              title={t("settingData.myInterests")}
              subtitle={t("settingData.myInterestsSub")}
              onPress={() => router.push("/(pages)/interests/select" as any)}
            />
          </SettingsCard>
        </View>
        <View className="px-5 pb-4">
          <VideoAutoplay />
        </View>
        <View className="px-5 pb-4">
          <FontSetting />
        </View>

        <View className="px-5">
          <Text className="text-[11px] font-medium text-text-tertiary dark:text-dark-text-tertiary tracking-widest uppercase mb-2">
            {t("settingData.moreSection")}
          </Text>
          <SettingsCard>
            <SettingsRow
              icon="help-circle-outline"
              iconBg={isDark ? "#1a2a1a" : "#eaf5ea"}
              iconColor="#5cb85c"
              title={t("settingData.helpSupport")}
              onPress={() => router.push("/(pages)/others/support")}
            />
            <SettingsRow
              icon="document-text-outline"
              iconBg={isDark ? "#1a2a1a" : "#eaf5ea"}
              iconColor="#5cb85c"
              title={t("settingData.privacyPolicy")}
              onPress={() => router.push("/(pages)/others/privacy-policy")}
            />
            <SettingsRow
              icon="document-outline"
              iconBg={isDark ? "#1a2a1a" : "#eaf5ea"}
              iconColor="#5cb85c"
              title={t("settingData.termsAndConditions")}
              onPress={() =>
                router.push("/(pages)/others/terms-and-conditions")
              }
            />
            <SettingsRow
              icon="information-circle-outline"
              iconBg={isDark ? "#1a1a1a" : "#f5f5f5"}
              iconColor="#8a8a8a"
              title={t("settingData.about")}
              onPress={() => router.push("/about" as any)}
            />
            <SettingsRow
              icon="log-out-outline"
              iconBg={isDark ? "#2e1a1a" : "#fff0f0"}
              iconColor="#f87171"
              title={t("settingData.logout")}
              titleClass="text-red-400"
              onPress={handleLogout}
            />
          </SettingsCard>
        </View>

        <View className="px-5">
          <Text className="text-[11px] font-medium text-red-400 tracking-widest uppercase mb-2">
            {t("settingData.dangerZone")}
          </Text>
          <SettingsCard>
            <SettingsRow
              icon="trash-outline"
              iconBg={isDark ? "#2e1a1a" : "#fff0f0"}
              iconColor="#f87171"
              title={t("settingData.deleteAccount")}
              subtitle={t("settingData.deleteAccountSub")}
              titleClass="text-red-400"
              onPress={() => router.push("/delete-account" as any)}
            />
          </SettingsCard>
        </View>

        <Text className="text-center text-xs text-text-tertiary dark:text-dark-text-tertiary mt-2">
          {t("settingData.version")} {version}
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}
