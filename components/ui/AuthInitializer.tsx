import { useGetMeQuery } from "@/redux/api/authApi";
import { useAppSelector } from "@/redux/hooks";
import { useRouter } from "expo-router";
import { useEffect, useRef } from "react";
import { AppState } from "react-native";

export default function AuthInitializer() {
  const router = useRouter();
  const isAuthenticated = useAppSelector((s) => s.auth.isAuthenticated);
  const { refetch } = useGetMeQuery(undefined, {
    refetchOnMountOrArgChange: true,
  });
  const wasAuthenticated = useRef(false);

  // অ্যাপে ফিরে এলে যাচাই: অন্য ডিভাইস থেকে logout করা হয়েছে কি না
  useEffect(() => {
    if (!isAuthenticated) return;
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") refetch();
    });
    return () => sub.remove();
  }, [isAuthenticated, refetch]);

  // যেকোনো screen থেকে session শেষ হলে login-এ ফেরা
  useEffect(() => {
    if (wasAuthenticated.current && !isAuthenticated) {
      if (router.canDismiss()) router.dismissAll();
      router.replace("/(auth)/login");
    }
    wasAuthenticated.current = isAuthenticated;
  }, [isAuthenticated]);

  return null;
}
