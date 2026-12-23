import AnimatedLogo from "@/components/ui/logo/AnimatedLogo";
import { useIconColor } from "@/hooks/useIconColor";
import { useAppSelector } from "@/redux/hooks";
import { useRouter } from "expo-router";
import { useEffect } from "react";
import { View } from "react-native";

const LOGO_SIZE = 96;

export default function IndexScreen() {
  const router = useRouter();
  const { accent } = useIconColor();
  const { isAuthenticated, isReady } = useAppSelector((s) => s.auth);

  useEffect(() => {
    if (!isReady) return;
    router.replace(isAuthenticated ? "/(tabs)/feed" : "/(auth)/login");
  }, [isReady, isAuthenticated]);

  return (
    <View className="flex-1 items-center justify-center bg-background dark:bg-dark-background">
      <AnimatedLogo size={LOGO_SIZE} color={accent} />
    </View>
  );
}
