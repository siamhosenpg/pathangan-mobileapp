import type { TFunction } from "i18next";

export type ParsedAuthError = {
  status?: number | string;
  code?: string;
  message?: string;
  retryAfter?: number;
  attemptsLeft?: number;
  email?: string;
  resendAfterSeconds?: number;
};

// RTK Query-র error থেকে দরকারি অংশ বের করে
export function parseAuthError(err: unknown): ParsedAuthError {
  const e = err as any;
  const data = e?.data && typeof e.data === "object" ? e.data : {};
  return {
    status: e?.status,
    code: data.code,
    message: data.message,
    retryAfter: data.retryAfter,
    attemptsLeft: data.attemptsLeft,
    email: data.email,
    resendAfterSeconds: data.resendAfterSeconds,
  };
}

export const isNetworkError = (status?: number | string) =>
  status === "FETCH_ERROR" || status === "TIMEOUT_ERROR";

// কোড দেওয়া / কোড চাওয়ার সময়ের error-কে বোঝার মতো বার্তায় বদলায়
export function otpErrorMessage(err: unknown, t: TFunction): string {
  const e = parseAuthError(err);

  if (isNetworkError(e.status)) return t("authData.errors.network");

  switch (e.code) {
    case "OTP_INCORRECT":
      return t("authData.errors.codeIncorrect", { left: e.attemptsLeft ?? 0 });
    case "OTP_INVALID":
      return t("authData.errors.codeExpired");
    case "OTP_TOO_MANY_ATTEMPTS":
      return t("authData.errors.tooManyAttempts");
    case "OTP_COOLDOWN":
    case "OTP_LIMIT":
      return t("authData.errors.tooManyRequests");
    case "EMAIL_SEND_FAILED":
      return t("authData.errors.emailSendFailed");
  }

  if (e.status === 429) return t("authData.errors.tooManyRequests");
  return t("authData.errors.generic");
}
