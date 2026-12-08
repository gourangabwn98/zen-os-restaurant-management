import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { submitSupportTicket } from "../services/supportService.js";
import { getSupportContact } from "../services/restaurantService.js";
import { useAppState } from "../context/AppState.jsx";
import Button from "../components/ui/Button.jsx";
import { PolicyLinks } from "./PolicyPage.jsx";
import { BRAND } from "../brand.js";
import { formatPhone, telHref, whatsappHref, mailtoHref } from "../utils/contact.js";

const SUBJECTS = ["Order issue", "Billing / Payment", "Feedback", "General"];
// This page is English-only and always names the restaurant exactly so.
const RESTAURANT_NAME = BRAND.name; // "Hotel KHOAI"

/** Admin-managed phone / email (Admin → Profile → Basic), fetched live. */
function useSupportContact() {
  const [state, setState] = useState({ loading: true, phone: "", email: "" });
  useEffect(() => {
    let alive = true;
    getSupportContact()
      .then(({ data }) => {
        const c = data?.data || {};
        if (alive) setState({ loading: false, phone: String(c.phone || "").trim(), email: String(c.email || "").trim() });
      })
      .catch(() => { if (alive) setState({ loading: false, phone: "", email: "" }); });
    return () => { alive = false; };
  }, []);
  return state;
}

function ContactCard() {
  const { loading, phone, email } = useSupportContact();
  const tel = telHref(phone);
  const wa = whatsappHref(phone);
  const mail = mailtoHref(email, `Help request - ${RESTAURANT_NAME}`);
  const nothing = !loading && !tel && !mail;

  return (
    <section className="support-card" aria-labelledby="support-name">
      <h3 id="support-name" className="sc-name">{RESTAURANT_NAME}</h3>
      <p className="sc-sub">Customer Help &amp; Support</p>

      {loading ? (
        <p className="sc-empty" role="status">Loading contact details…</p>
      ) : nothing ? (
        <p className="sc-empty">
          Contact details aren't available right now. Please send us a message below, or ask any of our staff for help.
        </p>
      ) : (
        <div className="sc-list">
          {tel ? (
            <a className="sc-row" href={tel} aria-label={`Call ${RESTAURANT_NAME} on ${formatPhone(phone)}`}>
              <span className="ic" aria-hidden="true">📞</span>
              <span className="tx"><span className="lb">Mobile number · tap to call</span><span className="vl">{formatPhone(phone)}</span></span>
            </a>
          ) : (
            <div className="sc-row na">
              <span className="ic" aria-hidden="true">📞</span>
              <span className="tx"><span className="lb">Mobile number</span><span className="vl">Not available</span></span>
            </div>
          )}
          {mail ? (
            <a className="sc-row" href={mail} aria-label={`Email ${RESTAURANT_NAME} at ${email}`}>
              <span className="ic" aria-hidden="true">✉️</span>
              <span className="tx"><span className="lb">Email address · tap to email</span><span className="vl">{email}</span></span>
            </a>
          ) : (
            <div className="sc-row na">
              <span className="ic" aria-hidden="true">✉️</span>
              <span className="tx"><span className="lb">Email address</span><span className="vl">Not available</span></span>
            </div>
          )}
          {wa && (
            <a className="sc-row" href={wa} target="_blank" rel="noreferrer">
              <span className="ic" aria-hidden="true">💬</span>
              <span className="tx"><span className="lb">WhatsApp</span><span className="vl">Chat with us</span></span>
            </a>
          )}
        </div>
      )}
    </section>
  );
}

export default function HelpPage() {
  const { auth } = useAppState();
  const [name, setName]   = useState(auth.user?.name  || "");
  const [phone, setPhone] = useState(auth.user?.phone || "");
  const [subject, setSubject] = useState(SUBJECTS[0]);
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  const handleSubmit = async () => {
    if (!message.trim()) return toast.error("Please describe your issue");
    setSending(true);
    try {
      await submitSupportTicket({ name, phone, subject, message: message.trim() });
      setSent(true);
      setMessage("");
      toast.success("Message sent — we'll get back to you soon");
    } catch {
      toast.error("Couldn't send your message. Try calling us instead.");
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      <div className="page-h">
        <h2>Help &amp; Support</h2>
        <p>Reach the restaurant directly, or send us a message.</p>
      </div>

      {/* ── Contact (admin-managed, fetched from the server) ── */}
      <ContactCard />

      {/* ── Form ── */}
      <div className="sec-h"><h3>Send us a message</h3></div>

      {sent ? (
        <div className="card center" style={{ padding: "26px 16px" }}>
          <div style={{ fontSize: 34 }} aria-hidden="true">✅</div>
          <div style={{ fontWeight: 800, marginTop: 8 }}>Message sent!</div>
          <p className="muted small" style={{ marginTop: 4 }}>We usually reply within a few hours.</p>
          <button type="button" className="link-btn" style={{ marginTop: 14 }} onClick={() => setSent(false)}>
            Send another message
          </button>
        </div>
      ) : (
        <>
          <div className="two">
            <label className="field">
              <span>Your name</span>
              <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
            </label>
            <label className="field">
              <span>Phone (optional)</span>
              <input value={phone} onChange={(e) => setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))} inputMode="numeric" />
            </label>
          </div>
          <div className="field">
            <span>Subject</span>
            <div className="chips" role="group" aria-label="Subject">
              {SUBJECTS.map((s) => (
                <button key={s} type="button" className="chip" aria-pressed={subject === s} onClick={() => setSubject(s)}>{s}</button>
              ))}
            </div>
          </div>
          <label className="field">
            <span>Message</span>
            <textarea value={message} onChange={(e) => setMessage(e.target.value)} rows={4} placeholder="Tell us what's going on…" />
          </label>
          <Button onClick={handleSubmit} disabled={sending} style={{ marginTop: 6 }}>
            {sending ? "Sending…" : "Send message"}
          </Button>
        </>
      )}

      <PolicyLinks style={{ marginTop: 28, marginBottom: 8 }} />
    </>
  );
}
