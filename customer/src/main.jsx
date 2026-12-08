import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App.jsx";
import "./fonts/fonts.css"; // self-hosted, works offline
import "./index.css";
import { initInstallPrompt } from "./services/installPrompt.js";
import { initTheme } from "./theme.js";

// Before React: the browser may offer installation right away.
initInstallPrompt();
initTheme();
ReactDOM.createRoot(document.getElementById("root")).render(<React.StrictMode><App /></React.StrictMode>);
