export type PickedImage = {
  uri: string;
  width: number;
  height: number;
};

export type PickedMedia = PickedImage & {
  type: "image" | "video";
  /** শুধু ভিডিওর জন্য, মিলিসেকেন্ডে */
  duration?: number;
  /** শুধু ভিডিওর জন্য, bytes-এ */
  fileSize?: number;
  fileName?: string;
};

export type PickOptions = {
  /** দিলে crop screen আসবে, যেমন [1,1] বা [3,1]। না দিলে crop হবে না */
  aspect?: [number, number];
  /** এর চেয়ে বড় হলে ছোট করা হবে (default 1600) */
  maxWidth?: number;
  /** JPEG quality 0-1 (default 0.8) */
  compress?: number;
};

export type PickManyOptions = Omit<PickOptions, "aspect"> & {
  /** সর্বোচ্চ কয়টা ছবি (default 10) */
  max?: number;
};

export type PickMediaOptions = PickManyOptions & {
  /** false হলে গ্যালারিতে ভিডিও দেখাবে না (default true) */
  allowVideo?: boolean;
};
