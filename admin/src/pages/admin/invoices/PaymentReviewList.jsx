// src/pages/admin/invoices/PaymentReviewList.jsx
// "Payment review" tab: every order an Admin/Manager has to look at about PhonePe money,
// whatever its invoice state or date (GET /api/admin/payments/review):
//   FLAGGED      paid after cancellation · paid twice · PhonePe took a different amount
//   UNCONFIRMED  unpaid, PhonePe attempt unanswered after 15 min (callback lost / customer closed the page)
// Opening a row shows the bill drawer with the PhonePe panel (Re-check, Refund, Mark reviewed).
import Badge from "../shared/Badge.jsx";
import { Loader, EmptyState } from "../shared/index.js";
import ErrorState from "../shared/ErrorState.jsx";
import { t, tn, N_, fmtDate, fmtTime } from "../../../i18n/core.js";
import { ORDER_STATUS_LABEL } from "../shared/statusLabels.js";
import { custName, custPhone, money, tableLabel } from "./model.js";

const REASON_LABEL = {
  LATE_PAYMENT: N_("Paid after the order was cancelled"),
  DUPLICATE_PAYMENT: N_("Paid more than once"),
  AMOUNT_MISMATCH: N_("PhonePe took a different amount"),
};
const RECON_STATUS = { OPEN: N_("Needs review"), REFUND_REQUESTED: N_("Refund in progress"), REFUNDED: N_("Refunded") };

export default function PaymentReviewList({ orders, error, onRetry, onOpen }) {
  if (error) return <div className="zc-card"><ErrorState title={t("Could not load payment review")} sub={t("The server did not respond. Try again.")} onRetry={onRetry} /></div>;
  if (orders === null) return <div className="zc-card" style={{ padding: "16px 18px" }}><Loader rows={4} /></div>;
  if (orders.length === 0) {
    return (
      <div className="zc-card">
        <EmptyState title={t("Nothing needs a payment review")} sub={t("Late, duplicate and wrong-amount PhonePe payments, and payments PhonePe has not confirmed, show up here.")} />
      </div>
    );
  }
  return (
    <div className="zc-card">
      <p className="inv-hint" style={{ margin: 0, padding: "12px 18px 0" }}>
        {tn(orders.length, "{n} order needs a look", "{n} orders need a look")}
      </p>
      {/* Card rows (same look as the invoice list on narrow screens) at every width. */}
      <div style={{ padding: "8px 12px 6px" }}>
        {orders.map((o) => {
          const flagged = o.reviewKind === "FLAGGED";
          const name = custName(o), phone = custPhone(o);
          return (
            <div key={o._id} className="inv-ocard" onClick={() => onOpen(o)} role="button" tabIndex={0}
              onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onOpen(o); } }}>
              <div className="top">
                <div style={{ minWidth: 0 }}>
                  <div className="inv-no">{o.orderId}</div>
                  <div style={{ fontSize: 12.5, fontWeight: 600, color: "var(--text-1)", marginTop: 2 }}>{name || t("Walk-in guest")}{phone ? ` · +91 ${phone}` : ""}</div>
                  <div className="inv-hint">{fmtDate(o.createdAt, { day: "2-digit", month: "short" })} {fmtTime(o.createdAt)} · {tableLabel(o)}</div>
                </div>
                <div style={{ textAlign: "right", flex: "none" }}>
                  <div className="inv-amt">{money(o.total)}</div>
                </div>
              </div>
              <div className="meta">
                {flagged
                  ? <Badge label={t(REASON_LABEL[o.paymentRecon?.reason] || o.paymentRecon?.reason || "")} kind="stop" dot={false} />
                  : <Badge label={t("PhonePe payment not confirmed")} kind="wait" dot={false} />}
                <Badge label={t(ORDER_STATUS_LABEL[o.status] || o.status)} kind="done" dot={false} />
                <span className="inv-hint">{flagged ? t(RECON_STATUS[o.paymentRecon?.status] || "") : t("Customer may have paid — Re-check with PhonePe")}</span>
                <button type="button" className="zc-btn sm" style={{ marginLeft: "auto" }} onClick={(e) => { e.stopPropagation(); onOpen(o); }}>{t("Review")}</button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
