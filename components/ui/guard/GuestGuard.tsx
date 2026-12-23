import { useAppSelector } from "@/redux/hooks";
import { useRouter } from "expo-router";
import { useEffect } from "react";

export default function GuestGuard({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const { isAuthenticated, isReady } = useAppSelector((s) => s.auth);

  useEffect(() => {
    if (isReady && isAuthenticated) router.replace("/(tabs)/feed");
  }, [isReady, isAuthenticated]);

  if (!isReady || isAuthenticated) return null;

  return <>{children}</>;
}
