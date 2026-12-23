import { useAppSelector } from "@/redux/hooks";
import { Redirect } from "expo-router";
import { ActivityIndicator, View } from "react-native";

export default function AuthGuard({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isReady } = useAppSelector((s) => s.auth);

  if (!isReady) {
    return (
      <View className="flex-1 items-center justify-center bg-background dark:bg-dark-background">
        <ActivityIndicator size="large" color="#00914d" />
      </View>
    );
  }

  if (!isAuthenticated) return <Redirect href="/(auth)/login" />;

  return <>{children}</>;
}
