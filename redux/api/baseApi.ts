import { clearUser } from "@/redux/features/auth/authSlice";
import { getDeviceHeaders } from "@/utils/deviceHeaders";
import { createApi, fetchBaseQuery, retry } from "@reduxjs/toolkit/query/react";
import * as SecureStore from "expo-secure-store";

const rawBaseQuery = fetchBaseQuery({
  baseUrl: process.env.EXPO_PUBLIC_API_URL,
  credentials: "include",
  timeout: 15000,
  prepareHeaders: async (headers) => {
    const token = await SecureStore.getItemAsync("token");
    if (token) headers.set("authorization", `Bearer ${token}`);

    const device = await getDeviceHeaders();
    Object.entries(device).forEach(([key, value]) => headers.set(key, value));

    return headers;
  },
});

// এই ফোনে session শেষ করা: token, user আর আগের user-এর cache মুছে ফেলা
export const endSession = async (dispatch: (action: any) => unknown) => {
  await SecureStore.deleteItemAsync("token");
  dispatch(clearUser());
  dispatch(baseApi.util.resetApiState());
};

const baseQueryWithAuth: typeof rawBaseQuery = async (args, api, extra) => {
  const tokenUsed = await SecureStore.getItemAsync("token");
  const result = await rawBaseQuery(args, api, extra);

  if (result.error?.status === 401 && tokenUsed) {
    // এর মধ্যে নতুন login হয়ে থাকলে পুরনো request-এর 401 সেটা মুছবে না
    const current = await SecureStore.getItemAsync("token");
    if (current === tokenUsed) await endSession(api.dispatch);
  }

  return result;
};

const baseQueryWithRetry = retry(
  async (args, api, extra) => {
    const result = await baseQueryWithAuth(args, api, extra);
    const status = result.error?.status;

    if (typeof status === "number" && status >= 400 && status < 500) {
      retry.fail(result.error);
    }

    return result;
  },
  { maxRetries: 2 },
);

const baseQuery: typeof baseQueryWithAuth = (args, api, extra) =>
  api.type === "mutation"
    ? baseQueryWithAuth(args, api, extra)
    : baseQueryWithRetry(args, api, extra);

export const baseApi = createApi({
  reducerPath: "baseApi",
  baseQuery,
  refetchOnReconnect: true,
  tagTypes: [
    "Post",
    "User",
    "Reaction",
    "Collection",
    "SavedItem",
    "Comment",
    "Answer",
    "Follow",
    "Rating",
    "Notification",
    "PrivateQuestion",
    "PrivateAnswer",
    "Handout",
    "Chapter",
    "Report",
    "Block",
    "Feed",
    "Interest",
    "Session",
  ],
  endpoints: () => ({}),
});
