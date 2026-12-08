// src/utils/contact.js — tap-to-call / tap-to-email links for the Help page.
// The values come from GET /api/restaurant/support-contact (Admin → Profile →
// Basic); nothing here is a hard-coded number or address.

const tenDigits = (phone) => {
  let d = String(phone || "").replace(/\D/g, "");
  if (d.length === 12 && d.startsWith("91")) d = d.slice(2);
  else if (d.length === 11 && d.startsWith("0")) d = d.slice(1);
  return /^[6-9]\d{9}$/.test(d) ? d : "";
};

/** "9876543210" → "+91 98765 43210"; anything else is shown as saved. */
export const formatPhone = (phone) => {
  const d = tenDigits(phone);
  return d ? `+91 ${d.slice(0, 5)} ${d.slice(5)}` : String(phone || "").trim();
};

/** tel: link — "+91…" for an Indian mobile, else the saved digits ("" = none). */
export const telHref = (phone) => {
  const d = tenDigits(phone);
  if (d) return `tel:+91${d}`;
  const raw = String(phone || "").replace(/[^\d+]/g, "");
  return raw ? `tel:${raw}` : "";
};

/** WhatsApp chat link for an Indian mobile ("" when it isn't one). */
export const whatsappHref = (phone) => {
  const d = tenDigits(phone);
  return d ? `https://wa.me/91${d}` : "";
};

/** mailto: link with a ready subject ("" = none). */
export const mailtoHref = (email, subject) => {
  const e = String(email || "").trim();
  if (!e || !e.includes("@")) return "";
  return `mailto:${encodeURI(e)}${subject ? `?subject=${encodeURIComponent(subject)}` : ""}`;
};
