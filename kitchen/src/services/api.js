import axios from "axios";
import { API_URL } from "../config/runtimeConfig.js";
import { STORAGE } from "../theme.js";
import { withSavedData } from "../offline/savedData.js";
import { endSession } from "./socketService.js";

const LOCAL_SERVER = typeof window !== "undefined" && window.__ZEN_CONFIG__?.localServer === true;

const api = axios.create({ baseURL: API_URL });

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(STORAGE.token);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Offline: successful GETs are saved per login; when the server can't be
// reached, the same GET returns the saved copy (see offline/savedData.js).
// Offline Edition: a revoked device / ended PIN session answers
// SESSION_EXPIRED — go back to the login screen (as admin and waiter do).
// Cloud: only ACCOUNT_INACTIVE (the chef was deactivated) ends the session
// here; an expired cloud token keeps the board's previous behaviour. Both go
// through the same path as the socket's "session ended" (services/sessionEnd.js).
api.interceptors.response.use(
  (res) => res,
  (error) => {
    const code = error.response?.data?.code;
    if (code === "ACCOUNT_INACTIVE" || (LOCAL_SERVER && code === "SESSION_EXPIRED")) endSession(code, error.response.data.message);
    return Promise.reject(error);
  },
);

withSavedData(api, () => localStorage.getItem(STORAGE.token));

export default api;
