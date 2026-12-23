import type { AuthState, AuthUser } from "@/types/authTypes";
import { createSlice, PayloadAction } from "@reduxjs/toolkit";

const initialState: AuthState = {
  user: null,
  isAuthenticated: false,
  isReady: false, // login আছে কিনা যাচাই শেষ হয়েছে কি না
};

const authSlice = createSlice({
  name: "auth",
  initialState,
  reducers: {
    setUser(state, action: PayloadAction<AuthUser>) {
      state.user = action.payload;
      state.isAuthenticated = true;
      state.isReady = true;
    },
    clearUser(state) {
      state.user = null;
      state.isAuthenticated = false;
      state.isReady = true;
    },
    setReady(state) {
      state.isReady = true;
    },
  },
});

export const { setUser, clearUser, setReady } = authSlice.actions;
export default authSlice.reducer;
