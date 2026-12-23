import {
  LoginSession,
  useGetSessionsQuery,
  useLogoutOtherSessionsMutation,
  useLogoutSessionMutation,
} from "@/redux/api/sessionApi";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useColorScheme } from "nativewind";
import { useTranslation } from "react-i18next";
import {
  ActivityIndicator,
  Alert,
  RefreshControl,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function LoginActivityScreen() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const { colorScheme } = useColorScheme();
  const iconColor = colorScheme === "dark" ? "#f1f1f1" : "#1b1b1b";

  const { data, isLoading, isFetching, isError, refetch } = useGetSessionsQuery(
    undefined,
    { refetchOnMountOrArgChange: true },
  );
  const [logoutSession, { isLoading: isRemoving }] = useLogoutSessionMutation();
  const [logoutOthers, { isLoading: isRemovingAll }] =
    useLogoutOtherSessionsMutation();
  const busy = isRemoving || isRemovingAll;

  const formatDate = (value: string) =>
    new Date(value).toLocaleString(
      i18n.language?.startsWith("bn") ? "bn-BD" : "en-US",
      {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
      },
    );

  const confirm = (message: string, action: () => Promise<unknown>) =>
    Alert.alert(t("sessionData.confirmTitle"), message, [
      { text: t("sessionData.cancel"), style: "cancel" },
      {
        text: t("sessionData.logout"),
        style: "destructive",
        onPress: async () => {
          try {
            await action();
          } catch {
            Alert.alert(t("sessionData.failed"));
          }
        },
      },
    ]);

  const renderItem = (item: LoginSession, isHistory = false) => (
    <View
      key={item.id}
      className="flex-row gap-3 p-4 mb-3 rounded-2xl bg-background-secondary dark:bg-dark-background-secondary border border-border dark:border-dark-border"
    >
      <Ionicons
        name={
          item.platform === "web" ? "desktop-outline" : "phone-portrait-outline"
        }
        size={24}
        color={iconColor}
      />
      <View className="flex-1">
        <Text className="text-sm font-semibold text-text dark:text-dark-text">
          {item.deviceName}
        </Text>
        {item.isCurrent && (
          <Text className="text-xs font-semibold text-accent mt-0.5">
            {t("sessionData.thisDevice")}
          </Text>
        )}
        <Text className="text-xs text-text-tertiary dark:text-dark-text-tertiary mt-1">
          {[item.os, item.browser, item.ip].filter(Boolean).join(" · ")}
        </Text>
        <Text className="text-xs text-text-tertiary dark:text-dark-text-tertiary mt-0.5">
          {t("sessionData.loggedIn")}: {formatDate(item.loggedInAt)}
        </Text>
        <Text className="text-xs text-text-tertiary dark:text-dark-text-tertiary mt-0.5">
          {isHistory && item.loggedOutAt
            ? `${t("sessionData.loggedOut")}: ${formatDate(item.loggedOutAt)}`
            : `${t("sessionData.lastActive")}: ${formatDate(item.lastActiveAt)}`}
        </Text>

        {!isHistory && (
          <TouchableOpacity
            disabled={busy}
            onPress={() =>
              confirm(t("sessionData.confirmOne"), () =>
                logoutSession(item.id).unwrap(),
              )
            }
            className="self-start mt-3 px-4 py-1.5 rounded-full border border-red-400"
            style={{ opacity: busy ? 0.5 : 1 }}
          >
            <Text className="text-xs font-semibold text-red-400">
              {t("sessionData.logout")}
            </Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );

  const hasOthers = data?.sessions.some((s) => !s.isCurrent);

  return (
    <SafeAreaView
      edges={["top", "bottom"]}
      className="flex-1 bg-background dark:bg-dark-background"
    >
      <View className="flex-row items-center gap-3 px-5 py-3 border-b border-border dark:border-dark-border">
        <TouchableOpacity onPress={() => router.back()} hitSlop={10}>
          <Ionicons name="arrow-back" size={22} color={iconColor} />
        </TouchableOpacity>
        <Text className="text-lg font-semibold text-text dark:text-dark-text">
          {t("sessionData.title")}
        </Text>
      </View>

      {isLoading ? (
        <ActivityIndicator className="mt-10" color="#00914d" />
      ) : (
        <ScrollView
          contentContainerStyle={{ padding: 20 }}
          refreshControl={
            <RefreshControl
              refreshing={isFetching}
              onRefresh={() => {
                refetch();
              }}
              tintColor="#00914d"
              colors={["#00914d"]}
            />
          }
        >
          {isError && (
            <Text className="text-center text-red-400 mb-4">
              {t("sessionData.failed")}
            </Text>
          )}

          {data?.sessions.map((s) => renderItem(s))}

          {hasOthers && (
            <TouchableOpacity
              disabled={busy}
              onPress={() =>
                confirm(t("sessionData.confirmOthers"), () =>
                  logoutOthers().unwrap(),
                )
              }
              className="items-center py-3.5 mb-6 rounded-2xl border border-red-400"
              style={{ opacity: busy ? 0.5 : 1 }}
            >
              <Text className="font-semibold text-red-400">
                {t("sessionData.logoutOthers")}
              </Text>
            </TouchableOpacity>
          )}

          {!!data?.history.length && (
            <>
              <Text className="text-xs uppercase tracking-widest text-text-tertiary dark:text-dark-text-tertiary mb-3">
                {t("sessionData.history")}
              </Text>
              {data.history.map((s) => renderItem(s, true))}
            </>
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}
