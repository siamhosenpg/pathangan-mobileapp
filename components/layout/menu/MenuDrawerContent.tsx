import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useColorScheme } from "nativewind";
import { useCallback, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { ScrollView, Text, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { SvgProps } from "react-native-svg";

import SaveIcon from "@/assets/icons/bookmark.svg";
import handouticon from "@/assets/icons/journal.svg";
import PrivateMessageicon from "@/assets/icons/privatemessage.svg";
import SettingsIcon from "@/assets/icons/settings.svg";
import LogoutIcon from "@/assets/icons/sign-out-alt.svg";
import BlockIcon from "@/assets/icons/user-lock.svg";
import ProfileImage from "@/components/ui/avatar/ProfileImage";
import GreenMark from "@/components/ui/badges/GreenMark";
import { useLogoutMutation } from "@/redux/api/authApi";
import { clearUser } from "@/redux/features/auth/authSlice";
import { useAppDispatch, useAppSelector } from "@/redux/hooks";
import { useDrawer } from "./DrawerContext";

// Drawer close animation (340ms) shesh howar por navigate korbe
const NAV_DELAY = 300;

interface MenuItem {
  icon: React.FC<SvgProps>;
  label: string;
  route?: string;
  onPress?: () => void;
}

export function MenuDrawerContent() {
  const router = useRouter();
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const user = useAppSelector((state) => state.auth.user);
  const isDeletedUser = !user;
  const [logout] = useLogoutMutation();
  const { closeDrawer } = useDrawer();
  const insets = useSafeAreaInsets();

  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === "dark";
  const iconColor = isDark ? "#f1f1f1" : "#1b1b1b";
  const chevronColor = isDark ? "#6b6b6b" : "#b5b5b5";

  const navigate = useCallback(
    (route: string) => {
      closeDrawer();
      setTimeout(() => {
        router.push(route as any);
      }, NAV_DELAY);
    },
    [closeDrawer, router],
  );

  // Nijer profile e jawa
  const goToMyProfile = useCallback(() => {
    if (!user?.username) return;
    navigate(`/(pages)/${encodeURIComponent(user.username)}`);
  }, [navigate, user?.username]);

  const handleLogout = useCallback(() => {
    closeDrawer();
    setTimeout(async () => {
      try {
        await logout().unwrap();
      } catch {
        dispatch(clearUser());
      }
      router.replace("/(auth)/login");
    }, NAV_DELAY);
  }, [closeDrawer, dispatch, logout, router]);

  const menuItems: MenuItem[] = useMemo(
    () => [
      {
        icon: SaveIcon,
        label: t("savedPosts"),
        route: "/(pages)/saved",
      },
      {
        icon: PrivateMessageicon,
        label: t("privateMessages"),
        route: "/private-questions/privatequestion",
      },
      {
        icon: handouticon,
        label: t("createHandout"),
        route: "/(pages)/handouts/create",
      },
      {
        icon: BlockIcon,
        label: t("blockedData.blockedUsers"),
        route: "/(pages)/profile/blocked-users",
      },
      {
        icon: SettingsIcon,
        label: t("settings"),
        route: "/(pages)/settings/settings",
      },
    ],
    [t],
  );

  return (
    // Border nai — page-er shadow-i separation dibe
    <View
      className="flex-1 bg-background dark:bg-dark-background"
      style={{ paddingTop: insets.top, paddingRight: 10 }}
    >
      {/* ===== Profile card ===== */}
      <View className="px-4 pt-5 pb-3">
        <TouchableOpacity
          onPress={goToMyProfile}
          activeOpacity={0.75}
          className="flex-row items-center gap-3 p-4 rounded-3xl bg-background-secondary dark:bg-dark-background-secondary"
        >
          <ProfileImage
            uri={user?.profileImage}
            name={user?.name}
            size={52}
            isDeleted={isDeletedUser}
            recyclingKey={user?.id}
          />

          <View className="flex-1">
            <View className="flex-row items-center gap-1">
              <Text
                className="flex-shrink text-text dark:text-dark-text font-bold text-base"
                numberOfLines={1}
              >
                {user?.name ?? t("unknownUser")}
              </Text>
              <GreenMark mark={user?.greenmarkVerified || false} size={14} />
            </View>
            <Text
              className="text-text-tertiary dark:text-dark-text-tertiary text-[13px] mt-0.5"
              numberOfLines={1}
            >
              @{user?.username ?? "unknown"}
            </Text>
          </View>

          <Ionicons name="chevron-forward" size={18} color={chevronColor} />
        </TouchableOpacity>
      </View>

      {/* ===== Menu items ===== */}
      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingHorizontal: 16, paddingVertical: 8 }}
        showsVerticalScrollIndicator={false}
      >
        {menuItems.map((item) => (
          <TouchableOpacity
            key={item.label}
            onPress={() => {
              if (item.route) {
                navigate(item.route);
              } else if (item.onPress) {
                closeDrawer();
                setTimeout(item.onPress, NAV_DELAY);
              }
            }}
            activeOpacity={0.65}
            className="flex-row items-center gap-3 px-2 py-2.5 rounded-2xl"
          >
            <View className="w-10 h-10 rounded-xl items-center justify-center bg-background-secondary dark:bg-dark-background-secondary">
              <item.icon width={20} height={20} color={iconColor} />
            </View>

            <Text
              className="flex-1 text-text dark:text-dark-text font-semibold text-[15px]"
              numberOfLines={1}
            >
              {item.label}
            </Text>

            <Ionicons name="chevron-forward" size={16} color={chevronColor} />
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* ===== Logout ===== */}
      <View
        className="px-4 pt-3"
        style={{ paddingBottom: Math.max(insets.bottom, 12) + 8 }}
      >
        <TouchableOpacity
          onPress={handleLogout}
          activeOpacity={0.7}
          className="flex-row items-center justify-center gap-2.5 py-3.5 rounded-2xl bg-red-50 dark:bg-red-950/60"
        >
          <LogoutIcon width={18} height={18} color="#ef4444" />
          <Text className="text-red-500 dark:text-red-400 font-bold text-[15px]">
            {t("logout")}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}
