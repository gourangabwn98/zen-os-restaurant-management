import { useEffect, useState, useCallback, useMemo } from "react";
import { useParams, useNavigate, useLocation } from "react-router-dom";
import toast from "react-hot-toast";
import { getOrder, cancelOrder, getGuestOrderToken } from "../services/orderService.js";
import { initiatePhonePePayment, getPhonePePaymentStatus } from "../services/paymentService.js";
import { getRestaurantProfile } from "../services/restaurantService.js";
import { subscribeToOrder } from "../services/socketService.js";
import StatusStepper from "../components/StatusStepper.jsx";
import RateOrderCard from "../components/RateOrderCard.jsx";
import DeliveryCard from "../components/delivery/DeliveryCard.jsx";
import { useAppState } from "../context/AppState.jsx";
import { canEditOrder } from "../hooks/useOrderEdit.js";
import { Loader, ErrorState } from "../components/StateViews.jsx";
import Button from "../components/ui/Button.jsx";
import Icon from "../components/ui/Icon.jsx";
import { nameWithSize } from "../utils/menuDisplay.js";
import {
  STATUS_LABEL, statusPillClass, PAYMENT_LABEL, paymentPillClass, formatOrderTime, isActiveOrder,
} from "../utils/orderStatus.js";

/** "Starts preparing in 2:42" while a Placed order can still be changed. */
function KitchenCountdown({ at }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  const left = Math.max(0, Math.ceil((new Date(at).getTime() - now) / 1000));
  if (!left) return <>Starting preparation…</>;
  return <>Starts preparing in <b style={{ fontVariantNumeric: "tabular-nums" }}>{Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}</b></>;
}

/** What the customer sees about an online payment. Driven ONLY by what the server reports. */
function PaymentOutcome({ info, verifying, order }) {
  const st = info?.displayState;
  const box = (tone, children) => (
    <div role="status" aria-live="polite" className="notice" style={{ marginTop: 12, ...(tone === "ok" ? { borderColor: "var(--green, #2e9e5b)" } : {}) }}>{children}</div>
  );
  if (verifying && st !== "PAID") {
    return box("wait", <><b>Verifying your payment with PhonePe…</b><br />Please don&rsquo;t close this page or pay again — this takes a few seconds.</>);
  }
  if (!st || order.paymentMethod !== "Online") return null;
  if (st === "PAID") {
    return box("ok", <>
      <b>✅ Order Placed Successfully</b><br />
      Order <b>{info.orderNumber || order.orderId}</b>{info.paymentReference ? <> · Payment reference <b style={{ wordBreak: "break-all" }}>{info.paymentReference}</b></> : null}<br />
      Payment of ₹{info.total ?? order.total} received. You can follow your order&rsquo;s progress below.
    </>);
  }
  if (st === "PENDING" && info.paymentState === "PENDING") {
    return box("wait", <><b>Payment is still being confirmed.</b><br />If you completed it in PhonePe, this page updates by itself. Your order is not sent to the restaurant until the payment is confirmed.</>);
  }
  if (st === "FAILED") return box("bad", <><b>Payment didn&rsquo;t go through.</b> You haven&rsquo;t been charged for this order — you can try again below.</>);
  if (st === "EXPIRED") return box("bad", <><b>The time to pay ran out</b>, so this order was cancelled. Nothing was sent to the restaurant — please place the order again.</>);
  if (st === "CANCELLED") return box("bad", <><b>This order was cancelled.</b> It is not paid.</>);
  if (["LATE_PAYMENT", "DUPLICATE_PAYMENT", "AMOUNT_MISMATCH", "REFUND_PENDING", "REFUNDED"].includes(st)) {
    return box("bad", <><b>{st === "REFUNDED" ? "Your payment was refunded." : st === "REFUND_PENDING" ? "A refund is in progress." : "We need to check your payment."}</b> Please show this screen to a staff member.</>);
  }
  return null;
}

/** "Pay within 12:34" — counts down to a pay-first order's deadline. */
function PayDeadline({ deadline }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const id = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(id); }, []);
  const left = Math.max(0, Math.ceil((new Date(deadline).getTime() - now) / 1000));
  if (!left) return <p className="muted small" style={{ marginTop: 8 }}>The time to pay has run out — this order will be cancelled shortly.</p>;
  return (
    <p className="small" style={{ marginTop: 8 }}>
      Pay within <b style={{ fontVariantNumeric: "tabular-nums" }}>{Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}</b>, or the order is cancelled.
    </p>
  );
}

export default function OrderDetailPage() {
  const { id } = useParams();
  const nav = useNavigate();
  const { search } = useLocation();

  const [order, setOrder]   = useState(null);
  const [profile, setProfile] = useState(null);
  const [error, setError]   = useState(null);
  const [cancelling, setCancelling] = useState(false);
  const [payBusy, setPayBusy] = useState(false);
  const [showBill, setShowBill] = useState(false);
  const [startingEdit, setStartingEdit] = useState(false);
  const { orderEdit } = useAppState();

  // ORD-02: change the order in the real menu (edit mode — see useOrderEdit).
  const startEdit = async () => {
    setStartingEdit(true);
    try { await orderEdit.start(order); nav("/menu"); }
    finally { setStartingEdit(false); }
  };

  // The order itself needs a login (or this device's guest token) — the API
  // never returns it to an anonymous visitor. 401 → offer the login.
  const [loginNeeded, setLoginNeeded] = useState(false);
  const load = useCallback(() => {
    setError(null);
    getOrder(id).then((r) => { setOrder(r.data); setLoginNeeded(false); }).catch((err) => {
      if (err?.response?.status === 401) setLoginNeeded(true);
      setError("Couldn't load this order");
    });
  }, [id]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { getRestaurantProfile().then((r) => setProfile(r.data?.data)).catch(() => {}); }, []);

  // ── Realtime updates via socket, with a light polling fallback ───────────
  useEffect(() => {
    if (loginNeeded) return undefined; // nothing to poll until they log in
    const guestToken = getGuestOrderToken(id);
    const unsubscribe = subscribeToOrder(id, guestToken, (updated) => setOrder(updated));

    // Fallback: also poll every 15s in case the socket connection drops —
    // cheap insurance, matches the original app's pre-Phase-3 behaviour.
    const poll = setInterval(load, 15000);
    return () => { unsubscribe(); clearInterval(poll); };
  }, [id, load, loginNeeded]);

  // ── Returned from PhonePe's hosted page (?payment=phonepe) ──────────────
  // The redirect landing is NOT proof of payment — the backend does its own
  // authenticated status check against PhonePe; we only ASK it, and show what
  // it says. payInfo.displayState (server: utils/paymentDisplayState.js):
  // PENDING keeps polling, PAID / FAILED / EXPIRED ... stop. A success screen
  // is only ever shown for a server-reported PAID.
  const [payInfo, setPayInfo] = useState(null);
  const [verifying, setVerifying] = useState(false);
  const returned = Boolean(new URLSearchParams(search).get("payment"));
  // Short-lived payment-return token from the PhonePe redirect URL: lets the
  // status poll work even if the customer comes back without their login.
  // It only ever unlocks the payment status (no order details). Kept for this
  // tab in sessionStorage and removed from the address bar at once, so it
  // doesn't stay in the browser history, a screenshot or a shared link.
  const urlReturnToken = new URLSearchParams(search).get("rt");
  const [returnToken] = useState(() => {
    const key = `zen:paymentReturn:${id}`;
    try {
      if (urlReturnToken) { sessionStorage.setItem(key, urlReturnToken); return urlReturnToken; }
      return sessionStorage.getItem(key);
    } catch { return urlReturnToken || null; }
  });
  useEffect(() => {
    if (!urlReturnToken) return;
    const params = new URLSearchParams(search);
    params.delete("rt");
    const rest = params.toString();
    nav({ search: rest ? `?${rest}` : "" }, { replace: true }); // replaces this history entry
  }, [urlReturnToken]); // eslint-disable-line react-hooks/exhaustive-deps -- once, when the token arrives
  const refreshPayInfo = useCallback(async () => {
    try { const { data } = await getPhonePePaymentStatus(id, returnToken); setPayInfo(data); return data; }
    catch { return null; }
  }, [id, returnToken]);
  useEffect(() => {
    if (!returned) return;
    let stopped = false; let tries = 0; setVerifying(true);
    const MAX_TRIES = 40; // ~2 min at 3 s; the server keeps reconciling after that
    const tick = async () => {
      tries += 1;
      const data = await refreshPayInfo();
      const st = data?.displayState;
      const settled = st && !["PENDING", "AWAITING_PAYMENT"].includes(st);
      if (stopped) return;
      if (settled || tries >= MAX_TRIES) { setVerifying(false); load(); return; }
      setTimeout(tick, 3000);
    };
    tick();
    return () => { stopped = true; };
  }, [returned, id, load, refreshPayInfo]);
  // Not returning from PhonePe: still learn canRetry / the canonical state once.
  useEffect(() => {
    if (returned || !order || order.paymentMethod !== "Online" || order.paymentStatus === "PAID") return;
    refreshPayInfo();
  }, [returned, order?._id, order?.paymentStatus, refreshPayInfo]);

  const startPhonePe = async () => {
    setPayBusy(true);
    try {
      const { data } = await initiatePhonePePayment(order._id);
      if (data?.redirectUrl) {
        window.location.href = data.redirectUrl;
      } else {
        toast.error("Couldn't start the payment. Please try again.");
        setPayBusy(false);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "Couldn't start the payment. Please try again.");
      setPayBusy(false);
    }
  };

  // An unpaid pay-first order hasn't reached the restaurant yet, so the
  // customer may drop it any time (the server allows the same).
  const canCancel = order && (order.status === "PENDING_CONFIRMATION" || order.status === "AWAITING_PAYMENT");

  const handleCancel = async () => {
    if (!window.confirm("Cancel this order?")) return;
    setCancelling(true);
    try {
      const { data } = await cancelOrder(id, "Cancelled by customer");
      setOrder(data.order || data);
      toast.success("Order cancelled");
    } catch (err) {
      toast.error(err.response?.data?.message || "Couldn't cancel — the kitchen may already have started");
    } finally {
      setCancelling(false);
    }
  };

  const upiLink = useMemo(() => {
    if (!order || !profile?.upiId) return null;
    const payee = encodeURIComponent(profile.upiPayeeName || profile.restaurantName || "Restaurant");
    const note  = encodeURIComponent(`Order ${order.orderId}`);
    return `upi://pay?pa=${encodeURIComponent(profile.upiId)}&pn=${payee}&am=${order.total}&tn=${note}&cu=INR`;
  }, [order, profile]);

  if (loginNeeded) {
    const toLogin = () => nav("/login", { state: { from: `/order/${id}${search}` } });
    return (
      <div className="empty" role="alert">
        {payInfo && (
          <PaymentOutcome info={payInfo} verifying={verifying}
            order={{ paymentMethod: payInfo.paymentMethod, orderId: payInfo.orderNumber, total: payInfo.total }} />
        )}
        <h4 style={{ marginTop: 16 }}>Log in to see your order</h4>
        <p className="small">For your privacy, order details are shown only to the account that placed the order.</p>
        <Button onClick={toLogin}>Log in</Button>
      </div>
    );
  }
  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!order) return <Loader label="Loading order…" />;

  const live = isActiveOrder(order);

  return (
    <>
      <div className="page-h">
        <button type="button" className="back" onClick={() => nav("/orders")}><Icon name="back" />All orders</button>
        <h2>#{order.orderId}</h2>
        <p className="small">
          {order.orderType === "DINE_IN" ? `Dine-in${order.tableNo ? ` · ${order.tableName || `Table ${order.tableNo}`}` : ""}` : order.orderType === "ONLINE" ? "Home delivery" : "Takeaway"}
          {order.createdAt ? ` · ${formatOrderTime(order.createdAt)}` : ""}
        </p>
      </div>

      {/* ── Live status ── */}
      <div className={`live-card${order.status === "CANCELLED" ? " bad" : ""}`}>
        <div className="live-head">
          {live && <span className="pulse" />}
          <b>{STATUS_LABEL[order.status] || order.status}</b>
          <span className={`status-pill ${statusPillClass(order.status)}`}>{live ? "Live" : STATUS_LABEL[order.status]}</span>
        </div>
        <StatusStepper status={order.status} />
      </div>

      {/* ── Home delivery: rider, hand-over code, live map, tracking link ── */}
      {order.orderType === "ONLINE" && order.deliveryAddress && !["AWAITING_PAYMENT", "CANCELLED"].includes(order.status) && <DeliveryCard order={order} />}

      {/* ── ORD-01: held — can still be changed until it goes to the kitchen ── */}
      {["PENDING_CONFIRMATION", "CONFIRMED"].includes(order.status) && !order.stockDeducted && (
        <div className="card">
          <div className="card-title">Want to change something?</div>
          <p className="small" style={{ margin: "4px 0 12px", lineHeight: 1.5 }}>
            {order.status === "CONFIRMED" && order.autoPrepareAt
              ? <KitchenCountdown at={order.autoPrepareAt} />
              : "Nothing has gone to the kitchen yet"}
            {" "}— until then you can add, remove or change items.
          </p>
          {order.paymentStatus === "PAID" ? (
            <p className="muted small">This order is already paid — ask a waiter if you need to change it.</p>
          ) : canEditOrder(order) ? (
            <Button variant="ghost" onClick={startEdit} disabled={startingEdit}>{startingEdit ? "Opening the menu…" : "✎ Change order / add items"}</Button>
          ) : null}
        </div>
      )}

      {/* ── Payment ── */}
      <div className="card">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
          <div style={{ minWidth: 0 }}>
            <div className="card-title">Payment</div>
            <span className={`status-pill ${paymentPillClass(order.paymentStatus)}`} style={{ whiteSpace: "normal" }}>
              {PAYMENT_LABEL[order.paymentStatus] || order.paymentStatus} · {order.paymentMethod === "Both" ? "Cash + Online" : order.paymentMethod}
            </span>
          </div>
          <div className="price lg">₹{order.total}</div>
        </div>

        <PaymentOutcome info={payInfo} verifying={verifying} order={order} />

        {order.status === "AWAITING_PAYMENT" && (
          <div className="notice" role="status" style={{ marginTop: 12 }}>
            <b>Your order hasn&rsquo;t been sent yet.</b> Pay online to send it to the restaurant.
            {order.paymentDeadline && <PayDeadline deadline={order.paymentDeadline} />}
          </div>
        )}

        {order.paymentMethod === "Cash" && order.paymentStatus !== "PAID" && order.status !== "CANCELLED" && (
          <p className="muted small" style={{ marginTop: 10, lineHeight: 1.5 }}>
            {order.orderType === "DINE_IN"
              ? "💡 To pay, tap “Call waiter” — your waiter will come to your table to collect cash, UPI or card."
              : "💡 Pay at the counter when you collect your order."}
          </p>
        )}

        {order.paymentMethod === "Online" && order.paymentStatus !== "PAID" && order.status !== "CANCELLED" && (
          <>
            {profile?.phonePeEnabled ? (
              <>
                <Button style={{ marginTop: 14 }} onClick={startPhonePe} disabled={payBusy || verifying || payInfo?.canRetry === false}>
                  {payBusy ? "Starting…" : verifying ? "Verifying payment…" : payInfo?.displayState === "FAILED" ? `Try again · ₹${order.total}` : order.status === "AWAITING_PAYMENT" ? `Pay ₹${order.total} & send order` : `Pay ₹${order.total} with PhonePe`}
                </Button>
                {payInfo?.canRetry === false && payInfo?.displayState === "PENDING" && (
                  <p className="muted small" style={{ marginTop: 8 }}>Your last payment is still being confirmed — if you already paid, please wait a moment. You can retry shortly if it doesn't go through.</p>
                )}
              </>
            ) : upiLink ? (
              <a href={upiLink} className="btn btn-primary" style={{ marginTop: 14 }}>📲 Pay ₹{order.total} via UPI</a>
            ) : (
              <p className="muted small" style={{ marginTop: 10 }}>
                Online payment isn't set up yet — please pay by cash at the restaurant.
              </p>
            )}
            <p className="muted tiny" style={{ marginTop: 10, lineHeight: 1.5 }}>
              {profile?.phonePeEnabled
                ? "You'll be taken to PhonePe to pay securely. This page updates on its own once payment is confirmed."
                : "Opening the UPI app doesn't confirm your payment automatically — our staff verifies receipt and updates this once confirmed."}
            </p>
          </>
        )}
      </div>

      {/* ── Rate the meal (once paid) ── */}
      {order.paymentStatus === "PAID" && order.status !== "CANCELLED" && <RateOrderCard orderId={order._id} />}

      {/* Call waiter: the floating button (components/CallWaiterFab.jsx) — CUS-06/07. */}

      {/* ── Bill ── */}
      <div className="card bill">
        <button
          type="button" className="bill-toggle" onClick={() => setShowBill((v) => !v)} aria-expanded={showBill}
        >
          <span>🧾 View bill</span><span className="muted">{showBill ? "▲" : "▼"}</span>
        </button>
        {showBill && (
          <div style={{ marginTop: 10 }}>
            {(order.items || []).map((it, i) => (
              <div key={i}>
                <div className="row">
                  <span className="muted">{nameWithSize(it.name, it.size)} ×{it.qty}</span><span>₹{it.price * it.qty}</span>
                </div>
                {(it.addons || []).map((a) => (
                  <div key={String(a.addonId)} className="muted small" style={{ paddingLeft: 12 }}>
                    + {a.qty > 1 ? `${a.qty} x ` : ""}{a.name} ₹{a.price}
                  </div>
                ))}
              </div>
            ))}
            <div className="sep" />
            <div className="row"><span className="muted">Subtotal</span><span>₹{order.subtotal}</span></div>
            {order.tax > 0 && <div className="row"><span className="muted">GST</span><span>₹{order.tax}</span></div>}
            {order.serviceCharge > 0 && <div className="row"><span className="muted">Service Charge</span><span>₹{order.serviceCharge}</span></div>}
            {order.discount > 0 && <div className="row"><span className="muted">Discount{order.coupon?.code ? ` (${order.coupon.code})` : ""}</span><span className="ok">−₹{order.discount}</span></div>}
            <div className="row total"><span>Total</span><span>₹{order.total}</span></div>
          </div>
        )}
      </div>

      {canCancel && (
        <Button variant="danger" onClick={handleCancel} disabled={cancelling} style={{ marginTop: 4 }}>
          {cancelling ? "Cancelling…" : "Cancel order"}
        </Button>
      )}
    </>
  );
}
