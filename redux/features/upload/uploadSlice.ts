import { createSlice, PayloadAction } from "@reduxjs/toolkit";

interface UploadState {
  isUploading: boolean;
  progress: number; // 0-100
  status: "idle" | "uploading" | "done" | "error";
  error: string | null;
}

const initialState: UploadState = {
  isUploading: false,
  progress: 0,
  status: "idle",
  error: null,
};

const uploadSlice = createSlice({
  name: "upload",
  initialState,
  reducers: {
    startUpload(state) {
      state.isUploading = true;
      state.progress = 0;
      state.status = "uploading";
      state.error = null;
    },
    setProgress(state, action: PayloadAction<number>) {
      state.progress = action.payload;
    },
    finishUpload(state) {
      state.isUploading = false;
      state.progress = 100;
      state.status = "done";
    },
    failUpload(state, action: PayloadAction<string | undefined>) {
      state.isUploading = false;
      // progress রেখে দিচ্ছি, যাতে কত %-এ fail হলো দেখা যায়
      state.status = "error";
      state.error = action.payload ?? null;
    },
    resetUpload(state) {
      state.isUploading = false;
      state.progress = 0;
      state.status = "idle";
      state.error = null;
    },
  },
});

export const {
  startUpload,
  setProgress,
  finishUpload,
  failUpload,
  resetUpload,
} = uploadSlice.actions;

export default uploadSlice.reducer;
