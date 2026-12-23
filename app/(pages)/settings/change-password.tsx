import { LockIcon } from "@/assets/icon";
import AuthButton from "@/components/ui/auth/AuthButton";
import AuthContainer from "@/components/ui/auth/AuthContainer";
import AuthErrorBox from "@/components/ui/auth/AuthErrorBox";
import AuthHeader from "@/components/ui/auth/AuthHeader";
import AuthInput from "@/components/ui/auth/AuthInput";
import { useChangePasswordMutation } from "@/redux/api/sessionApi";
import { isNetworkError, parseAuthError } from "@/utils/authErrors";
import { isPasswordValid } from "@/utils/passwordRules";
import { useRouter } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Alert, Text, TouchableOpacity, View } from "react-native";

export default function ChangePasswordScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const [changePassword, { isLoading }] = useChangePasswordMutation();
  const [form, setForm] = useState({ current: "", next: "", confirm: "" });
  const [error, setError] = useState<string | null>(null);

  const update = (key: keyof typeof form) => (value: string) => {
    setForm((p) => ({ ...p, [key]: value }));
    setError(null);
  };

  const handleSubmit = async () => {
    if (!form.current) return setError(t("sessionData.currentRequired"));
    if (!isPasswordValid(form.next))
      return setError(t("authData.validation.passwordWeak"));
    if (form.next !== form.confirm) return setError(t("sessionData.mismatch"));
    if (form.next === form.current)
      return setError(t("sessionData.samePassword"));

    try {
      await changePassword({
        currentPassword: form.current,
        newPassword: form.next,
      }).unwrap();
      Alert.alert(
        t("sessionData.passwordChanged"),
        t("sessionData.loginAgain"),
      );
    } catch (err) {
      const e = parseAuthError(err);
      if (isNetworkError(e.status)) setError(t("authData.errors.network"));
      else if (e.status === 429) setError(t("authData.errors.tooManyRequests"));
      else if (e.message === "Current password is incorrect")
        setError(t("sessionData.wrongPassword"));
      else if (e.message?.includes("Google"))
        setError(t("sessionData.googleAccount"));
      else setError(t("authData.errors.generic"));
    }
  };

  return (
    <AuthContainer>
      <AuthHeader
        title={t("sessionData.changePassword")}
        subtitle={t("sessionData.changePasswordSub")}
      />

      {error ? <AuthErrorBox message={error} /> : null}

      <AuthInput
        label={t("currentPassword")}
        icon={LockIcon}
        isPassword
        value={form.current}
        onChangeText={update("current")}
        autoCapitalize="none"
      />
      <AuthInput
        label={t("newPassword")}
        icon={LockIcon}
        isPassword
        value={form.next}
        onChangeText={update("next")}
        autoCapitalize="none"
      />
      <AuthInput
        label={t("confirmNewPassword")}
        icon={LockIcon}
        isPassword
        value={form.confirm}
        onChangeText={update("confirm")}
        autoCapitalize="none"
      />

      <View className="mt-2">
        <AuthButton
          label={t("saveChanges")}
          loadingLabel={t("saveChanges")}
          loading={isLoading}
          onPress={handleSubmit}
        />
      </View>

      <TouchableOpacity
        onPress={() => router.back()}
        className="self-center mt-6"
      >
        <Text className="text-text-secondary dark:text-dark-text-secondary text-sm font-medium">
          {t("goBack")}
        </Text>
      </TouchableOpacity>
    </AuthContainer>
  );
}
