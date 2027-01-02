// src/pages/LoginPage.jsx
import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../hooks/useAuth.js";
import api from "../services/api.js";
import toast from "react-hot-toast";
import { PRIMARY } from "../theme.js";
import { auth } from "../firebase.js";
import {
  RecaptchaVerifier,
  signInWithPhoneNumber,
} from "firebase/auth";
import LanguageToggle from "../components/LanguageToggle.jsx";
import { t, fmtNum } from "../i18n/core.js";
import { BRAND } from "../brand.js";
import { LOCAL_SERVER } from "../local/localAuth.js";
import { showSessionNotice } from "../services/sessionEnd.js";
import PinLogin from "../local/PinLogin.jsx";
import { getSetupStatus } from "../local/localAdminService.js";

const PINK = PRIMARY;

// Offline Edition: on the restaurant PC staff sign in with phone + PIN on an
// approved device (src/local/). In the cloud the OTP login below is unchanged.
export default function LoginPage() {
  // Why the previous session ended (deactivated / expired) — set by
  // services/sessionEnd.js before the redirect here; shown once.
  useEffect(() => { showSessionNotice({ session: sessionStorage, notify: (m) => toast.error(m, { duration: 8000 }) }); }, []);
  return LOCAL_SERVER ? <LocalLoginPage /> : <OtpLoginPage />;
}

function LocalLoginPage() {
  const nav = useNavigate();
  const { login } = useAuth();
  // A brand-new restaurant PC has no admin yet → offer first-time setup.
  const [needsSetup, setNeedsSetup] = useState(false);
  useEffect(() => {
    getSetupStatus().then(({ data }) => setNeedsSetup(!!data.needsBootstrap)).catch(() => {});
  }, []);
  return (
    <div style={{
      minHeight: "100vh", background: "linear-gradient(135deg, #0f0d18 0%, #1a1625 50%, #12101a 100%)",
      display: "flex", alignItems: "center", justifyContent: "center", padding: 16,
      fontFamily: "'DM Sans', 'Noto Sans Bengali', sans-serif",
    }}>
      <div style={{ background: "#13111f", borderRadius: 20, padding: "32px 28px", width: "100%", maxWidth: 380, border: "1px solid rgba(139,92,246,0.2)", boxShadow: "0 25px 60px rgba(0,0,0,0.6)", boxSizing: "border-box" }}>
        <img src={BRAND.mark} alt={BRAND.name} width="56" height="56" style={{ display: "block", margin: "0 auto 14px", borderRadius: 16 }} />
        <PinLogin
          title={t("ADMIN PANEL")}
          defaultLabel={t("Counter PC")}
          roles={["admin", "manager", "inventory_manager"]}
          theme={{ accent: PINK, inputBg: "#1a1625", border: "rgba(255,255,255,0.1)", text: "#f1f0f5", muted: "#9ca3af", faint: "#6b7280", cardBg: "rgba(124,58,237,0.08)" }}
          onLoggedIn={(data) => {
            login(data);
            nav("/admin");
            toast.success(t("Welcome, {name}!", { name: data.name || t("Admin") }));
          }}
        />
        {needsSetup && (
          <div style={{ marginTop: 18, padding: "12px 14px", borderRadius: 12, background: "rgba(124,58,237,0.08)", border: "1px solid rgba(124,58,237,0.25)", fontSize: 12.5, color: "#c4b5fd", lineHeight: 1.5 }}>
            {t("This restaurant PC isn't set up yet.")}{" "}
            <button type="button" onClick={() => nav("/setup")} style={{ border: "none", background: "none", color: "#fff", fontWeight: 800, cursor: "pointer", padding: 0, fontFamily: "inherit", textDecoration: "underline" }}>{t("Start first-time setup")}</button>
          </div>
        )}
        <div style={{ marginTop: 20, textAlign: "center" }}><LanguageToggle /></div>
      </div>
    </div>
  );
}

function OtpLoginPage() {
  const nav        = useNavigate();
  const { login }  = useAuth();

  const [step,    setStep]    = useState("phone"); // "phone" | "otp"
  const [phone,   setPhone]   = useState("");
  const [otp,     setOtp]     = useState("");
  const [loading, setLoading] = useState(false);
  const [timer,   setTimer]   = useState(0);

  const confirmRef = useRef(null); // holds Firebase confirmationResult

  // ── Countdown timer ────────────────────────────────────────────────────────
  useEffect(() => {
    if (timer <= 0) return;
    const id = setInterval(() => setTimer(s => s - 1), 1000);
    return () => clearInterval(id);
  }, [timer]);

  // ── Setup invisible reCAPTCHA ──────────────────────────────────────────────
  const setupRecaptcha = () => {
    if (!window.recaptchaVerifier) {
      window.recaptchaVerifier = new RecaptchaVerifier(
        auth,
        "recaptcha-container",
        { size: "invisible" }
      );
    }
  };

  // ── Step 1: Send OTP via Firebase ─────────────────────────────────────────
  const handleSend = async () => {
    if (phone.length !== 10) return toast.error(t("Enter valid 10-digit phone"));
    setLoading(true);
    try {
      setupRecaptcha();
      const fullPhone = `+91${phone}`;
      const result = await signInWithPhoneNumber(
        auth, fullPhone, window.recaptchaVerifier
      );
      confirmRef.current = result;
      setStep("otp");
      setTimer(120); // 2 min countdown
      toast.success(t("OTP sent to +91 {phone}", { phone }));
    } catch (err) {
      console.error(err);
      // Reset recaptcha on error so user can retry
      if (window.recaptchaVerifier) {
        window.recaptchaVerifier.clear();
        window.recaptchaVerifier = null;
      }
      toast.error(err.message || t("Failed to send OTP"));
    } finally {
      setLoading(false);
    }
  };

  // ── Step 2: Verify OTP via Firebase then login via our backend ────────────
  const handleVerify = async () => {
    if (otp.length !== 6) return toast.error(t("Enter 6-digit OTP"));
    if (!confirmRef.current) return toast.error(t("Please resend OTP"));
    setLoading(true);
    try {
      // Verify with Firebase
      const result = await confirmRef.current.confirm(otp);

      // Firebase verified — the backend reads the phone from this signed ID
      // token (never from a typed number) and returns our JWT.
      const firebaseToken = await result.user.getIdToken();
      const { data } = await api.post("/auth/admin/firebase-login", { firebaseToken });
      login(data);
      nav("/admin");
      toast.success(t("Welcome, {name}!", { name: data.name || t("Admin") }));
    } catch (err) {
      console.error(err);
      if (err.code === "auth/invalid-verification-code") {
        toast.error(t("Wrong OTP. Try again."));
      } else if (err.code === "auth/code-expired") {
        toast.error(t("OTP expired. Please resend."));
        setStep("phone");
        setOtp("");
      } else {
        toast.error(err.response?.data?.message || t("Login failed"));
      }
    } finally {
      setLoading(false);
    }
  };

  const handleBack = () => {
    setStep("phone");
    setOtp("");
    confirmRef.current = null;
    if (window.recaptchaVerifier) {
      window.recaptchaVerifier.clear();
      window.recaptchaVerifier = null;
    }
  };

  const handleResend = () => {
    if (timer > 0) return;
    handleBack();
    setTimeout(handleSend, 100);
  };

  return (
    <div style={{
      minHeight: "100vh",
      background: "linear-gradient(135deg, #0f0d18 0%, #1a1625 50%, #12101a 100%)",
      backgroundImage: "radial-gradient(ellipse at 30% 30%, rgba(124,58,237,0.2) 0%, transparent 60%)",
      display: "flex", alignItems: "center", justifyContent: "center",
      fontFamily: "'DM Sans', 'Noto Sans Bengali', sans-serif",
    }}>

      {/* Invisible reCAPTCHA container — required by Firebase */}
      <div id="recaptcha-container" />

      <div style={{
        background: "#13111f", borderRadius: 20, padding: "40px 36px",
        width: 360, textAlign: "center",
        border: "1px solid rgba(139,92,246,0.2)",
        boxShadow: "0 25px 60px rgba(0,0,0,0.6), 0 0 40px rgba(139,92,246,0.08)",
      }}>

        {/* Logo */}
   <div style={{
  width: 56, height: 56, borderRadius: 16, margin: "0 auto 14px",
  background: "linear-gradient(135deg, #7c3aed, #5b21b6)",
  display: "flex", alignItems: "center", justifyContent: "center",
  boxShadow: "0 8px 24px rgba(124,58,237,0.4)",
  overflow: "hidden",
}}>
  <img
    src={BRAND.mark}
    alt={BRAND.name}
    style={{ width: "100%", height: "100%", objectFit: "cover" }}
  />
</div>
<div
  style={{
    textAlign: "center",
    marginBottom: 32,
  }}
>
  <div
    style={{
      color: "#c4b5fd",
      fontWeight: 700,
      fontSize: 22,
      letterSpacing: 2,
      lineHeight: 1.2,
      marginBottom: 6,
    }}
  >
    HOTEL
  </div>

  <img
    src={BRAND.wordmark}
    alt="খোয়াই"
    style={{
      display: "block",
      height: 30,
      width: "auto",
      margin: "0 auto 10px",
    }}
  />

  <div
    style={{
      color: "#6b7280",
      fontSize: 10,
      fontWeight: 600,
      letterSpacing: 3,
    }}
  >
    {t("ADMIN PANEL")}
  </div>
</div>

        {/* ── Step: Phone ── */}
        {step === "phone" && (
          <>
            {/* Language first — switching remounts the app, so it's offered
                before an OTP is in flight, not during. */}
            <div style={{ marginBottom: 20 }}><LanguageToggle /></div>
            <div style={{ textAlign: "left", marginBottom: 20 }}>
              <label style={{
                fontSize: 12, color: "#9ca3af", display: "block",
                marginBottom: 8, fontWeight: 600, letterSpacing: 0.5,
              }}>
                {t("Admin Phone Number")}
              </label>
              <div style={{ display: "flex", gap: 8 }}>
                <div style={{
                  padding: "11px 12px", borderRadius: 10,
                  border: "1px solid rgba(255,255,255,0.08)",
                  background: "#252038", fontSize: 14,
                  display: "flex", alignItems: "center", gap: 6,
                  color: "#9ca3af", flexShrink: 0,
                }}>
                  🇮🇳 +91
                </div>
                <input
                  value={phone}
                  onChange={e => setPhone(e.target.value.replace(/\D/g, ""))}
                  onKeyDown={e => e.key === "Enter" && handleSend()}
                  maxLength={10}
                  placeholder="98765 43210"
                  type="tel"
                  autoFocus
                  style={{
                    flex: 1, padding: "11px 14px",
                    border: "1px solid rgba(255,255,255,0.1)",
                    borderRadius: 10, fontSize: 15,
                    background: "#1a1625", color: "#f1f0f5",
                    outline: "none", boxSizing: "border-box",
                    letterSpacing: 1, transition: "border .2s",
                  }}
                  onFocus={e => e.target.style.borderColor = "rgba(124,58,237,0.5)"}
                  onBlur={e => e.target.style.borderColor = "rgba(255,255,255,0.1)"}
                />
              </div>
              <div style={{ fontSize: 11, color: "#4b5563", marginTop: 8 }}>
                {t("Enter the phone number registered with your restaurant")}
              </div>
            </div>
            <Btn onClick={handleSend} loading={loading} pink={PINK}>
              {t("Send OTP")} →
            </Btn>
          </>
        )}

        {/* ── Step: OTP ── */}
        {step === "otp" && (
          <>
            <div style={{
              background: "rgba(124,58,237,0.08)",
              border: "1px solid rgba(124,58,237,0.2)",
              borderRadius: 10, padding: "10px 14px", marginBottom: 20,
              fontSize: 13, color: "#9ca3af", lineHeight: 1.5,
            }}>
              {t("OTP sent to")}{" "}
              <span style={{ color: "#c4b5fd", fontWeight: 700 }}>+91 {phone}</span>
              <br/>
              <span style={{ fontSize: 11 }}>{t("Sent via Firebase · Check SMS")}</span>
            </div>

            <div style={{ marginBottom: 20 }}>
              <label style={{
                fontSize: 12, color: "#9ca3af", display: "block",
                marginBottom: 10, fontWeight: 600, textAlign: "left", letterSpacing: 0.5,
              }}>
                {t("Enter 6-digit OTP")}
              </label>
              <input
                value={otp}
                onChange={e => {
                  const val = e.target.value.replace(/\D/g, "");
                  setOtp(val);
                  if (val.length === 6) {
                    setTimeout(() => document.getElementById("verify-btn")?.click(), 100);
                  }
                }}
                onKeyDown={e => e.key === "Enter" && handleVerify()}
                maxLength={6}
                placeholder="• • • • • •"
                type="tel"
                autoFocus
                style={{
                  width: "100%", padding: "16px",
                  border: `2px solid ${otp.length === 6 ? PINK : "rgba(255,255,255,0.1)"}`,
                  borderRadius: 12, fontSize: 28,
                  textAlign: "center", fontWeight: 700,
                  letterSpacing: 12,
                  background: "#1a1625", color: "#f1f0f5",
                  outline: "none", boxSizing: "border-box",
                  transition: "border .2s",
                }}
              />
            </div>

            <Btn id="verify-btn" onClick={handleVerify} loading={loading} pink={PINK}>
              {loading ? t("Verifying…") : `${t("Verify & Login")} ✓`}
            </Btn>

            {/* Timer + resend + back */}
            <div style={{ display: "flex", justifyContent: "space-between", marginTop: 16 }}>
              <button onClick={handleBack} style={{
                background: "none", border: "none", color: "#6b7280",
                fontSize: 13, cursor: "pointer", fontWeight: 500,
              }}>
                ← {t("Change number")}
              </button>
              <button onClick={handleResend} disabled={timer > 0 || loading} style={{
                background: "none", border: "none",
                color: timer > 0 ? "#4b5563" : PINK,
                fontSize: 13, cursor: timer > 0 ? "default" : "pointer", fontWeight: 600,
              }}>
                {timer > 0
                  ? t("Resend in {time}", { time: `${fmtNum(Math.floor(timer/60))}:${fmtNum(timer%60, { minimumIntegerDigits: 2 })}` })
                  : t("Resend OTP")}
              </button>
            </div>
          </>
        )}

        <div style={{ marginTop: 28, fontSize: 11, color: "#1f1d2e" }}>
          {BRAND.name} · {BRAND.version}
        </div>
      </div>
    </div>
  );
}

const Btn = ({ children, onClick, loading, pink, id }) => (
  <button id={id} onClick={onClick} disabled={loading} style={{
    width: "100%", padding: "13px",
    background: loading ? "#1f1d2e" : `linear-gradient(135deg, ${pink}, #5b21b6)`,
    color: loading ? "#4b5563" : "#fff",
    border: "none", borderRadius: 25,
    fontWeight: 700, fontSize: 14,
    cursor: loading ? "not-allowed" : "pointer",
    boxShadow: loading ? "none" : "0 4px 20px rgba(124,58,237,0.4)",
    transition: "all .2s",
  }}>
    {loading ? t("Please wait…") : children}
  </button>
);