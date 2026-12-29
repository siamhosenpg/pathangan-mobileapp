import { baseApi } from "./baseApi";

interface Impression {
  postId: string;
  dwellMs: number;
  watchRatio?: number;
}

const impressionApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    recordImpressions: builder.mutation<
      { success: boolean },
      { items: Impression[] }
    >({
      query: (body) => ({
        url: "/feed/impressions",
        method: "POST" as const,
        body,
      }),
    }),
  }),
});

export const { useRecordImpressionsMutation } = impressionApi;
