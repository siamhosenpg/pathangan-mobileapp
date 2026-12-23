import { baseApi, endSession } from "./baseApi";

export type LoginSession = {
  id: string;
  deviceName: string;
  platform: string;
  os: string;
  browser: string;
  appVersion: string;
  ip: string;
  loggedInAt: string;
  lastActiveAt: string;
  loggedOutAt: string | null;
  logoutReason: string | null;
  isCurrent: boolean;
};

const sessionApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getSessions: builder.query<
      { sessions: LoginSession[]; history: LoginSession[] },
      void
    >({
      query: () => ({ url: "/auth/sessions" }),
      providesTags: ["Session"],
    }),

    logoutSession: builder.mutation<
      { message: string; loggedOutCurrent: boolean },
      string
    >({
      query: (id) => ({ url: `/auth/sessions/${id}`, method: "DELETE" }),
      invalidatesTags: ["Session"],
      async onQueryStarted(_, { queryFulfilled, dispatch }) {
        try {
          const { data } = await queryFulfilled;
          if (data.loggedOutCurrent) await endSession(dispatch);
        } catch {}
      },
    }),

    logoutOtherSessions: builder.mutation<
      { message: string; count: number },
      void
    >({
      query: () => ({ url: "/auth/sessions/others", method: "DELETE" }),
      invalidatesTags: ["Session"],
    }),

    changePassword: builder.mutation<
      { message: string },
      { currentPassword: string; newPassword: string }
    >({
      query: (body) => ({
        url: "/auth/change-password",
        method: "POST",
        body,
      }),
      async onQueryStarted(_, { queryFulfilled, dispatch }) {
        try {
          await queryFulfilled;
          await endSession(dispatch);
        } catch {}
      },
    }),
  }),
});

export const {
  useGetSessionsQuery,
  useLogoutSessionMutation,
  useLogoutOtherSessionsMutation,
  useChangePasswordMutation,
} = sessionApi;
