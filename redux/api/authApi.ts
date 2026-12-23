import type {
  AuthResponse,
  EmailRequest,
  GetMeResponse,
  LoginRequest,
  LogoutResponse,
  MessageResponse,
  OtpSentResponse,
  RegisterRequest,
  RegisterResponse,
  ResetPasswordRequest,
  VerifyEmailRequest,
} from "@/types/authTypes";
import * as SecureStore from "expo-secure-store";
import { clearUser, setReady, setUser } from "../features/auth/authSlice";
import { baseApi, endSession } from "./baseApi";

// login, verify আর google: তিন জায়গাতেই একই কাজ
const saveLogin = async (
  queryFulfilled: PromiseLike<{ data: AuthResponse }>,
  dispatch: (action: any) => unknown,
) => {
  try {
    const { data } = await queryFulfilled;
    if (data.token) await SecureStore.setItemAsync("token", data.token);
    if (data.user) dispatch(setUser(data.user));
  } catch {}
};

const authApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    register: builder.mutation<RegisterResponse, RegisterRequest>({
      query: (body) => ({ url: "/auth/register", method: "POST", body }),
    }),

    verifyEmail: builder.mutation<AuthResponse, VerifyEmailRequest>({
      query: (body) => ({ url: "/auth/verify-email", method: "POST", body }),
      async onQueryStarted(_, { queryFulfilled, dispatch }) {
        await saveLogin(queryFulfilled, dispatch);
      },
    }),

    resendVerification: builder.mutation<OtpSentResponse, EmailRequest>({
      query: (body) => ({
        url: "/auth/resend-verification",
        method: "POST",
        body,
      }),
    }),

    forgotPassword: builder.mutation<OtpSentResponse, EmailRequest>({
      query: (body) => ({ url: "/auth/forgot-password", method: "POST", body }),
    }),

    resetPassword: builder.mutation<MessageResponse, ResetPasswordRequest>({
      query: (body) => ({ url: "/auth/reset-password", method: "POST", body }),
    }),

    login: builder.mutation<AuthResponse, LoginRequest>({
      query: (body) => ({ url: "/auth/login", method: "POST", body }),
      async onQueryStarted(_, { queryFulfilled, dispatch }) {
        await saveLogin(queryFulfilled, dispatch);
      },
    }),

    getMe: builder.query<GetMeResponse, void>({
      query: () => ({ url: "/auth/me", method: "GET" }),
      async onQueryStarted(_, { queryFulfilled, dispatch }) {
        try {
          const { data } = await queryFulfilled;
          const user = data.user as any;
          if (user) dispatch(setUser({ ...user, id: user._id ?? user.id }));
        } catch (err: any) {
          const status = err?.error?.status;
          // net বা server সমস্যায় logout হবে না
          if (status === 401 || status === 403) dispatch(clearUser());
          else dispatch(setReady());
        }
      },
    }),

    logout: builder.mutation<LogoutResponse, void>({
      query: () => ({ url: "/auth/logout", method: "POST" }),
      async onQueryStarted(_, { queryFulfilled, dispatch }) {
        try {
          await queryFulfilled;
        } catch {
        } finally {
          // server-এ request না গেলেও ফোন থেকে token মুছবে
          await endSession(dispatch);
        }
      },
    }),

    googleMobileAuth: builder.mutation<AuthResponse, { accessToken: string }>({
      query: (body) => ({
        url: "/googleauth/google/mobile",
        method: "POST",
        body,
      }),
      async onQueryStarted(_, { queryFulfilled, dispatch }) {
        await saveLogin(queryFulfilled, dispatch);
      },
    }),
  }),
});

export const {
  useRegisterMutation,
  useVerifyEmailMutation,
  useResendVerificationMutation,
  useForgotPasswordMutation,
  useResetPasswordMutation,
  useLoginMutation,
  useGetMeQuery,
  useLogoutMutation,
  useGoogleMobileAuthMutation,
} = authApi;
