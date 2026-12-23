// src/pages/admin/invoices/PaymentReviewPanel.jsx
// PhonePe payment review for ONE bill: every gateway attempt (expected vs received
// amount, what it turned out to be), refunds, and the recovery actions.
//   • Re-check with PhonePe — admin or manager; asks PhonePe directly, applies only a verified result
//   • Refund               — admin only; full refund of one verified payment, one per payment
//   • Mark reviewed        — admin only; written note, records who; never marks paid or moves the order
// Nothing here changes what the kitchen sees: a cancelled order stays cancelled.
import { useCallback, useEffect, useState } from "react";
import Badge from "../shared/Badge.jsx";
import { t, N_, fmtTime } from "../../../i18n/core.js";
import { getPaymentDetail, recheckPhonePePayment, startPhonePeRefund, checkPhonePeRefund, resolvePaymentReview } from "../../../services/adminService.js";
import { useAuth } from "../../../hooks/useAuth.js";
import { money } from "./model.js";

const REASON_LABEL = {
  LATE_PAYMENT: N_("Paid after the order was cancelled"),
  DUPLICATE_PAYMENT: N_("Paid more than once"),
  AMOUNT_MISMATCH: N_("PhonePe took a different amount"),
};
const REASON_HELP = {
  LATE_PAYMENT: N_("The money was received but the order stays cancelled and is not sent to the kitchen. Refund it, or mark it reviewed if you handled it another way."),
  DUPLICATE_PAYMENT: N_("The first payment settled the bill. The extra payment can be refunded."),
  AMOUNT_MISMATCH: N_("The order was NOT marked paid. Refund the amount received, or settle the bill another way and mark it reviewed."),
};
const STATE_KIND = { SUCCESS: "ready", AMOUNT_MISMATCH: "stop", PENDING: "wait", FAILED: "done", EXPIRED: "done" };
const ROLE_LABEL = { PRIMARY: N_("Settled the bill"), DUPLICATE: N_("Duplicate"), LATE: N_("After cancellation"), MISMATCH: N_("Wrong amount") };
const paise = (p) => money((Number(p) || 0) / 100);
const short = (id) => (id ? `…${String(id).slice(-8)}` : "");

export default function PaymentReviewPanel({ o, onReload }) {
  const { user } = useAuth() || {};
  const isAdmin = user?.role === "admin" || user?.isAdmin;
  const [d, setD] = useState(null);
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [text, setText] = useState("");
  const [ask, setAsk] = useState(null);   // { kind: "refund"|"resolve", attemptId? }

  const load = useCallback(() => getPaymentDetail(o._id).then((r) => setD(r.data)).catch(() => setErr(t("Could not load payment details."))), [o._id]);
  useEffect(() => { load(); }, [load, o.paymentStatus, o.paymentRecon?.status]);

  const run = async (key, fn, okMsg) => {
    setBusy(key); setErr(""); setMsg("");
    try { const r = await fn(); setMsg(okMsg ? okMsg(r) : ""); setAsk(null); setText(""); await load(); onReload?.(); }
    catch (e) { setErr(e.response?.data?.message || e.message || t("Something went wrong.")); }
    finally { setBusy(""); }
  };

  if (!d) return err ? <p className="inv-hint">{err}</p> : null;
  const recon = d.order.recon || {};
  const open = ["OPEN", "REFUND_REQUESTED", "REFUNDED"].includes(recon.status);
  const hasUnfinished = d.attempts.some((a) => ["PENDING", "EXPIRED"].includes(a.state));
  if (!d.attempts.length && !open) return null;

  return (
    <div>
      <div className="inv-sec-k">{t("PhonePe payments")}{d.displayState ? ` · ${d.displayState.replace(/_/g, " ")}` : ""}</div>
      {d.lastReconciledAt && <div className="inv-hint">{t("Last reconciliation")}: {fmtTime(d.lastReconciledAt)}</div>}
      {recon.reason && (
        <div className="inv-tot" style={{ borderLeft: "3px solid var(--stop)", paddingLeft: 10 }}>
          <div><span><Badge label={t(REASON_LABEL[recon.reason] || recon.reason)} kind={recon.status === "RESOLVED" ? "done" : "stop"} dot={false} /></span>
            <b>{recon.status === "RESOLVED" ? t("Reviewed") : recon.status === "REFUNDED" ? t("Refunded") : recon.status === "REFUND_REQUESTED" ? t("Refund in progress") : t("Needs review")}</b></div>
          <p className="inv-hint" style={{ margin: "4px 0 0" }}>{t(REASON_HELP[recon.reason] || "")}</p>
          {recon.status === "RESOLVED" && recon.note && <p className="inv-hint" style={{ margin: "4px 0 0" }}>“{recon.note}”{recon.resolvedBy?.name ? ` — ${recon.resolvedBy.name}` : ""}</p>}
        </div>
      )}

      <table className="inv-lines" style={{ marginTop: 8 }}>
        <tbody>
          {d.attempts.map((a) => (
            <tr key={a.id}>
              <td>
                <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
                  <Badge label={a.state} kind={STATE_KIND[a.state] || "done"} dot={false} />
                  {a.role && <span className="inv-hint">{t(ROLE_LABEL[a.role] || a.role)}</span>}
                </div>
                <div className="inv-hint tnum">{short(a.id)}{a.phonepeTransactionId ? ` · ${a.phonepeTransactionId}` : ""}</div>
                <div className="inv-hint">
                  {t("Expected")} {paise(a.amount)}
                  {a.paidAmount ? ` · ${t("Received")} ${paise(a.paidAmount)}` : ""}
                  {a.state === "AMOUNT_MISMATCH" && a.paidAmount !== a.amount ? ` · ${t("differs from the bill")} ${paise(d.expected)}` : ""}
                </div>
                {a.checkedBy?.name && <div className="inv-hint">{t("Last re-checked by")} {a.checkedBy.name}{a.lastCheckedAt ? ` · ${fmtTime(a.lastCheckedAt)}` : ""}</div>}
              </td>
              <td className="num">
                {isAdmin && a.canRefund && (
                  <button type="button" className="zc-btn sm" disabled={!!busy} onClick={() => { setAsk({ kind: "refund", attemptId: a.id }); setText(""); }}>{t("Refund")}</button>
                )}
                {isAdmin && !a.canRefund && a.state === "SUCCESS" && a.refundBlockedReason && <span className="inv-hint">{a.refundBlockedReason}</span>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {d.refunds.length > 0 && (
        <div className="inv-tot" style={{ marginTop: 8 }}>
          {d.refunds.map((r) => (
            <div key={r.merchantRefundId}>
              <span>{t("Refund")} {paise(r.amount)} · {r.source === "DASHBOARD" ? t("made in PhonePe") : r.requestedBy?.name || ""}</span>
              <b>{r.state}{["REQUESTED", "PENDING"].includes(r.state) && (
                <button type="button" className="zc-btn sm ghost" style={{ marginLeft: 8 }} disabled={!!busy}
                  onClick={() => run(`rc-${r.merchantRefundId}`, () => checkPhonePeRefund(o._id, r.merchantRefundId), (x) => `${t("Refund status")}: ${x.data?.refund?.state}`)}>{t("Check status")}</button>
              )}</b>
            </div>
          ))}
        </div>
      )}

      {ask && (
        <div style={{ marginTop: 8 }}>
          <label className="inv-hint" htmlFor="pay-note">{ask.kind === "refund" ? t("Why is this being refunded? (required)") : t("What was done about it? (required)")}</label>
          <textarea id="pay-note" className="zc-input" rows={2} value={text} maxLength={300} onChange={(e) => setText(e.target.value)} style={{ width: "100%" }} />
          <div className="inv-dr-acts" style={{ marginTop: 6 }}>
            <button type="button" className="zc-btn sm pri" disabled={!!busy || text.trim().length < 5}
              onClick={() => ask.kind === "refund"
                ? run("refund", () => startPhonePeRefund(o._id, ask.attemptId, text.trim()), () => t("Refund requested — PhonePe is processing it."))
                : run("resolve", () => resolvePaymentReview(o._id, text.trim()), () => t("Marked as reviewed."))}>
              {ask.kind === "refund" ? t("Confirm refund") : t("Confirm")}
            </button>
            <button type="button" className="zc-btn sm ghost" disabled={!!busy} onClick={() => { setAsk(null); setText(""); }}>{t("Cancel")}</button>
          </div>
        </div>
      )}

      <div className="inv-dr-acts" style={{ marginTop: 8 }}>
        {hasUnfinished && (
          <button type="button" className="zc-btn sm" disabled={!!busy}
            onClick={() => run("recheck", () => recheckPhonePePayment(o._id), (r) => (r.data?.paymentStatus === "PAID" ? t("PhonePe confirmed the payment.") : t("PhonePe has not confirmed a payment yet.")))}>
            {busy === "recheck" ? t("Checking…") : t("Re-check with PhonePe")}
          </button>
        )}
        {isAdmin && ["OPEN", "REFUNDED"].includes(recon.status) && !ask && (
          <button type="button" className="zc-btn sm ghost" disabled={!!busy} onClick={() => { setAsk({ kind: "resolve" }); setText(""); }}>{t("Mark reviewed")}</button>
        )}
      </div>
      {msg && <p className="inv-hint" role="status" style={{ margin: "6px 0 0" }}>{msg}</p>}
      {err && <p className="inv-hint" role="alert" style={{ margin: "6px 0 0", color: "var(--stop)" }}>{err}</p>}
    </div>
  );
}
