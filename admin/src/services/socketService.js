// src/services/socketService.js
import { io } from "socket.io-client";
import toast from "react-hot-toast";

// Backend address: config/runtimeConfig.js (config.js → VITE_API_URL → same origin).
import { SOCKET_URL, SOCKET_PATH } from "../config/runtimeConfig.js";
import { clearSavedData } from "../offline/savedData.js";
import { createSessionEnder, isAuthFailure, reasonFromSocketError } from "./sessionEnd.js";

let socket = null;

export const disconnectSocket = () => {
  if (socket) { socket.disconnect(); socket = null; }
};

/** The server ended this login (services/sessionEnd.js): stop the socket,
 * clear the login + saved data, tell the admin why, go to the login screen.
 * Also used by services/api.js for SESSION_EXPIRED / ACCOUNT_INACTIVE. */
export const endSession = createSessionEnder({
  storage: localStorage,
  session: sessionStorage,
  authKeys: ["adminToken", "adminUser"],
  clearSavedData,
  disconnect: disconnectSocket,
  notify: (message) => toast.error(message, { duration: 6000 }),
  redirect: (path) => window.location.assign(path),
  isOnLoginPage: () => window.location.pathname.startsWith("/login"),
});

/** Lazily creates (or reuses) a single shared socket connection, authenticated
 * as this admin via their JWT (server resolves role + joins the staff room). */
export const getSocket = () => {
  if (socket) return socket;
  const token = localStorage.getItem("adminToken");
  if (!token) return null;
  socket = io(SOCKET_URL, {
    path: SOCKET_PATH,
    auth: { token },
    transports: ["websocket", "polling"],
  });
  socket.on("auth:session_ended", (p) => endSession(p?.reason));
  socket.on("connect_error", (err) => { if (isAuthFailure(err?.message)) endSession(reasonFromSocketError(err.message)); });
  return socket;
};
