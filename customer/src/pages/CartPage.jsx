import { useState, useMemo, useEffect } from "react";
import { useNavigate, useLocation, Link } from "react-router-dom";
import toast from "react-hot-toast";
import CartLine, { toOrderLine } from "../components/CartLine.jsx";
import { keyOf } from "../utils/menuDisplay.js";
import { useAppState } from "../context/AppState.jsx";
import { placeOrder, quoteOrder, saveGuestOrderToken, newIdempotencyKey } from "../services/orderService.js";
import { checkCoupon } from "../services/couponService.js";
import { initiatePhonePePayment } from "../services/paymentService.js";
import { getRestaurantProfile } from "../services/restaurantService.js";
import { PolicyLinks } from "./PolicyPage.jsx";
import { EmptyState } from "../components/StateViews.jsx";
import TableBadge from "../components/TableBadge.jsx";
import Button from "../components/ui/Button.jsx";
import Icon from "../components/ui/Icon.jsx";
import CouponSheet from "../components/CouponSheet.jsx";
import OrderEditReview from "../components/OrderEditReview.jsx";
import { describeCoupon } from "../utils/coupon.js";
import DeliveryDetails, { emptyDelivery, deliveryProblem } from "../components/delivery/DeliveryDetails.jsx";
import { loadSavedAddress, saveAddress } from "../services/deliveryService.js";

const LOGIN_REQUIRED = "LOGIN_REQUIRED";
const rupees = (n) => `₹${Math.round((Number(n) || 0) * 100) / 100}`;

export default function CartPage() {
  const { orderEdit } = useAppState();
  // ORD-02: changing a placed order — the cart screen reviews and saves it.
  if (orderEdit.active) return <OrderEditReview />;
  return <ShoppingCart />;
}

function ShoppingCart() {
  const nav = useNavigate();
  const location = useLocation();
  const { cart, auth, table, locationGate } = useAppState();

  const [orderType, setOrderType] = useState(table.isDineIn ? "DINE_IN" : "TAKEAWAY");
  // SET-01: which services the restaurant has switched on (Admin → Profile).
  // The server refuses a switched-off one too; this just never offers it.
  const [services, setServices] = useState({ dineIn: true, takeAway: true, delivery: false });
  const [paymentMethod, setPaymentMethod] = useState("Cash");
  const [guests, setGuests] = useState("");
  const [placing, setPlacing] = useState(false);
  const [idemKey] = useState(newIdempotencyKey);
  const [phonePeEnabled, setPhonePeEnabled] = useState(false);
  // Admin → Profile → Payment (server: utils/paymentMode.js). The server
  // enforces it too; this only decides which options to offer.
  // Server-derived (utils/paymentMode.js paymentOptions): which methods are on offer RIGHT NOW.
  // Starts at the safe default (cash only); never assumes online is available.
  const [payOpts, setPayOpts] = useState({ mode: "CASH", methods: ["Cash"], onlineRequested: false, unavailableReason: "" });
  const [acRate, setAcRate] = useState(20);
  // Applied coupon (public fields from GET /api/coupons). Only its CODE is
  // sent with the order — the server re-checks it and computes the discount.
  const [coupon, setCoupon] = useState(null);
  const [couponOpen, setCouponOpen] = useState(false);
  // Home delivery: its OWN payment methods (Admin → Delivery → Settings;
  // server utils/delivery.js deliveryPaymentOptions) — COD by default.
  const [deliveryPay, setDeliveryPay] = useState({ methods: ["Cash"], defaultMethod: "Cash", available: true, unavailableReason: "" });
  const [delivery, setDelivery] = useState(() => {
    const saved = loadSavedAddress();
    return {
      ...emptyDelivery(), ...(saved || {}),
      contactName: saved?.contactName || auth.user?.name || "", contactPhone: saved?.contactPhone || auth.user?.phone || "",
      latitude: null, longitude: null, accuracy: null, // the pin is always taken fresh
    };
  });

  useEffect(() => {
    const d = locationGate.profile;
    if (!d) return;
    setPhonePeEnabled(Boolean(d.phonePeEnabled));
    setServices({ dineIn: true, takeAway: true, delivery: false, ...(d.services || {}) });
    applyPayOpts(d);
    if (d.acServiceChargePerGuest != null) setAcRate(Number(d.acServiceChargePerGuest));
    if (d.deliveryPayment) setDeliveryPay(d.deliveryPayment);
  }, [locationGate.profile]);

  // Take the payment rules from a profile payload (older servers: derive from the mode).
  const applyPayOpts = (d) => {
    setPhonePeEnabled(Boolean(d.phonePeEnabled));
    const po = d.paymentOptions || (() => {
      const m = d.effectivePaymentMode || "CASH";
      const on = Boolean(d.phonePeEnabled);
      return { mode: m, methods: m === "CASH" ? ["Cash"] : m === "ONLINE" ? (on ? ["Online"] : []) : (on ? ["Cash", "Online"] : ["Cash"]), onlineRequested: m !== "CASH" && !on, unavailableReason: "" };
    })();
    setPayOpts(po);
  };
  // The admin may change the payment mode while this page is open: re-read it from the
  // server whenever the tab comes back, and after the server refuses a payment method.
  const refreshPayOptions = async () => {
    try { const { data } = await getRestaurantProfile(); if (data?.data) applyPayOpts(data.data); return data?.data; }
    catch { return null; }
  };
  useEffect(() => {
    const onVis = () => { if (document.visibilityState === "visible") refreshPayOptions(); };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

  const isDelivery = orderType === "ONLINE";
  const methods = isDelivery ? deliveryPay.methods : payOpts.methods;
  const noPaymentOption = !isDelivery && methods.length === 0;
  // Switching to / from delivery (or the admin changing the mode) puts the right default method back.
  const payMethodsKey = payOpts.methods.join("|");
  useEffect(() => {
    if (isDelivery) setPaymentMethod(deliveryPay.defaultMethod || "Cash");
    else setPaymentMethod(payOpts.methods.length === 1 ? payOpts.methods[0] : "Cash");
  }, [isDelivery, deliveryPay.defaultMethod, payMethodsKey]);
  // Online + PhonePe = pay first: the order reaches the restaurant only once paid.
  const payFirst = paymentMethod === "Online" && phonePeEnabled;

  // Table verification (see useTableSession) can resolve asynchronously
  // after this page has already mounted with its initial guess — keep
  // orderType in sync so a slightly-late QR validation isn't missed.
  // SET-01: the order types this customer can actually use right now.
  const canDineIn = table.isDineIn && services.dineIn !== false;
  const canTakeaway = services.takeAway !== false;
  const canDelivery = services.delivery === true;
  const isAcTable = orderType === "DINE_IN" && canDineIn && table.diningArea === "AC_ROOM";
  const guestsN = /^\d+$/.test(guests) ? Number(guests) : 0;
  useEffect(() => {
    if (canDineIn) setOrderType("DINE_IN");
    else if (canTakeaway) setOrderType((ty) => (ty === "ONLINE" && canDelivery ? ty : "TAKEAWAY"));
    else if (canDelivery) setOrderType("ONLINE");
  }, [canDineIn, canTakeaway, canDelivery]);

  // ── Live bill from the server (POST /orders/quote) ──────────────────────
  // The SAME pricing the order is stored with (orderService.priceOrderDraft):
  // item total, coupon, GST, service charge, total payable. Re-asked whenever
  // the items, the coupon or the login change; nothing is computed here.
  const [quote, setQuote] = useState(null);
  const [quoteState, setQuoteState] = useState("loading"); // loading | ok | error
  const quoteKey = JSON.stringify([cart.cart.map((c) => [c.item._id, c.qty, c.addonIds || []]), coupon?.code || "", auth.isLoggedIn, orderType, table.tableNo, table.tableToken, isAcTable ? guests : ""]);
  useEffect(() => {
    if (cart.itemCount === 0) return undefined;
    let live = true;
    setQuoteState("loading");
    const h = setTimeout(() => {
      quoteOrder({
        items: cart.cart.map(toOrderLine), couponCode: coupon?.code || undefined,
        orderType, tableNo: orderType === "DINE_IN" ? table.tableNo : undefined,
        tableToken: orderType === "DINE_IN" ? table.tableToken : undefined,
        guests: isAcTable && guestsN > 0 ? guestsN : undefined,
      })
        .then(({ data }) => { if (live) { setQuote(data); setQuoteState("ok"); } })
        .catch(() => { if (live) setQuoteState("error"); });
    }, 250);
    return () => { live = false; clearTimeout(h); };
  // eslint-disable-next-line react-hooks/exhaustive-deps -- quoteKey captures items, coupon and login
  }, [quoteKey]);

  const couponError = quoteState === "ok" ? quote?.couponError : null;
  const couponOk = Boolean(coupon && quoteState === "ok" && quote?.coupon && !couponError);
  const saving = couponOk ? quote.discount : 0;
  const toPay = quoteState === "ok" ? quote.total : null;

  // Logged out (here or in another tab) → a coupon can't stay applied.
  useEffect(() => {
    if (couponError?.code === LOGIN_REQUIRED) setCoupon(null);
  }, [couponError?.code]);

  const askLogin = () => nav("/login", { state: { from: "/cart" } });

  const applyCoupon = (c) => {
    if (!auth.isLoggedIn) { setCouponOpen(false); toast.error("Please log in to use coupons."); return; }
    setCoupon(c);
    setCouponOpen(false);
    toast.success(`🎟️ ${c.code} applied`);
  };

  // "Apply in cart" from a coupon notification (NotificationsPage) — check
  // it with the server first (dates, who it's for), then apply.
  const pendingCode = location.state?.applyCoupon;
  useEffect(() => {
    if (!pendingCode) return;
    nav(location.pathname, { replace: true, state: null }); // don't re-apply on refresh/back
    if (!auth.isLoggedIn) { toast.error("Please log in to use coupons."); return; }
    checkCoupon(pendingCode)
      .then(({ data }) => applyCoupon(data.coupon))
      .catch((err) => toast.error(err.response?.data?.message || `Couldn't apply ${pendingCode}`));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingCode]);

  // Ordering needs a login (checked in handlePlace and on the server); these
  // are the remaining checks once logged in.
  const canPlace = useMemo(() => {
    if (cart.itemCount === 0) return false;
    if (table.checking) return false; // a scanned QR is still being verified
    if (orderType === "DINE_IN" && !canDineIn) return false;
    if (orderType === "TAKEAWAY" && !canTakeaway) return false;
    if (isDelivery && (!canDelivery || !deliveryPay.available || deliveryProblem(delivery))) return false;
    if (!isDelivery && noPaymentOption) return false;
    if (orderType === "DINE_IN" && locationGate.status !== "allowed") return false;
    if (isAcTable && !(guestsN >= 1 && guestsN <= 100)) return false;
    return true;
  }, [cart.itemCount, table.checking, orderType, canDineIn, canTakeaway, locationGate.status, isAcTable, guestsN, isDelivery, canDelivery, deliveryPay.available, delivery, noPaymentOption]);

  const handlePlace = async () => {
    // Login is required to order (the server refuses guest orders too). The
    // cart is kept; login brings the customer straight back here.
    if (!auth.isLoggedIn) { askLogin(); return; }
    if (!canPlace || placing) return;
    setPlacing(true);
    try {
      const body = {
        items: cart.cart.map((c) => ({ ...toOrderLine(c), notes: c.notes })),
        orderType,
        tableNo: orderType === "DINE_IN" ? table.tableNo : undefined,
        tableToken: orderType === "DINE_IN" ? table.tableToken : undefined,
        guests: isAcTable ? guestsN : undefined,
        location: orderType === "DINE_IN" ? locationGate.coords : undefined,
        // A logged-in customer's profile; a guest sends nothing.
        customerName: (isDelivery ? delivery.contactName : auth.user?.name) || undefined,
        customerPhone: (isDelivery ? delivery.contactPhone : auth.user?.phone) || undefined,
        // Home delivery: address + GPS pin (server checks the delivery range).
        delivery: isDelivery ? {
          address: delivery.address, landmark: delivery.landmark, latitude: delivery.latitude, longitude: delivery.longitude,
          contactName: delivery.contactName, contactPhone: delivery.contactPhone,
        } : undefined,
        paymentMethod,
        // Only a coupon the server just accepted in the quote is sent.
        couponCode: couponOk ? coupon.code : undefined,
        notes: "",
        idempotencyKey: idemKey,
      };
      const { data: order } = await placeOrder(body);
      if (isDelivery) saveAddress({ address: delivery.address, landmark: delivery.landmark, contactName: delivery.contactName, contactPhone: delivery.contactPhone });

      if (!auth.isLoggedIn && order.guestAccessToken) {
        saveGuestOrderToken(order._id, order.guestAccessToken);
      }

      cart.clearCart();

      if (order.status === "AWAITING_PAYMENT") {
        // Pay-first: straight on to PhonePe. If that can't start, the order
        // page shows a "Pay" button (and the time left to pay).
        try {
          const { data } = await initiatePhonePePayment(order._id);
          if (data?.redirectUrl) { window.location.href = data.redirectUrl; return; }
        } catch (err) {
          toast.error(err.response?.data?.message || "Couldn't open PhonePe — tap Pay on the next screen to try again.");
        }
        nav(`/order/${order._id}`, { replace: true });
        return;
      }

      toast.success(`Order ${order.orderId} placed!`);
      nav(`/order/${order._id}`, { replace: true });
    } catch (err) {
      const msg = err.response?.data?.message || "Couldn't place your order. Please try again.";
      // The restaurant changed how it takes payment while this page was open: re-read the
      // rules so only valid options are shown, and let the customer review before retrying.
      if (["PAYMENT_METHOD_NOT_ALLOWED", "PAYMENT_ONLINE_UNAVAILABLE"].includes(err.response?.data?.code)) {
        await refreshPayOptions();
        toast.error(`${msg} Payment options were updated — please review and place your order again.`, { duration: 7000 });
        return;
      }
      // e.g. the coupon expired while the cart was open — drop it so the
      // customer sees the real price before trying again.
      if (coupon && err.response?.status === 400 && /coupon/i.test(msg)) setCoupon(null);
      toast.error(msg);
    } finally {
      setPlacing(false);
    }
  };

  if (cart.itemCount === 0) {
    return (
      <EmptyState
        icon="🛒" title="Your cart is empty" sub="Add something tasty from the menu"
        action={<Link to="/menu" className="btn btn-primary">Browse menu</Link>}
      />
    );
  }

  // Why the button is disabled — shown right above it so it's never a mystery.
  const blocker = table.checking ? "Checking your table…"
    : noPaymentOption ? payOpts.unavailableReason || "Online payment is temporarily unavailable — please try again later or ask the staff."
    : isDelivery && !deliveryPay.available ? deliveryPay.unavailableReason
    : isDelivery ? deliveryProblem(delivery)
    : orderType === "DINE_IN" && locationGate.status !== "allowed" ? locationGate.message
    : !canDineIn && !canTakeaway
    ? (table.isDineIn ? "Ordering from the table is switched off right now — please ask a waiter." : "Takeaway orders are switched off right now — please ask at the counter.")
    : orderType === "DINE_IN" && !table.isDineIn ? "Scan your table's QR code for dine-in" : null;

  return (
    <>
      <div className="page-h">
        <button type="button" className="back" onClick={() => nav(-1)}><Icon name="back" />Back</button>
        <h2>Your order</h2>
      </div>

      {/* ── CUS-04: the ONE place the cart shows table / order type ── */}
      <div className="card order-type-top">
        {orderType === "DINE_IN" && canDineIn ? (
          <>
            <TableBadge onClear={() => setOrderType("TAKEAWAY")} />
            <p className="muted small" style={{ margin: "8px 0 0" }}>
              Not your table? Tap ✕ to switch to takeaway.
            </p>
          </>
        ) : canTakeaway || canDelivery ? (
          <>
            <div role="radiogroup" aria-label="How do you want your order?">
              {canTakeaway && (
                <button type="button" role="radio" aria-checked={orderType !== "ONLINE"} className={`opt${orderType !== "ONLINE" ? " is-on" : ""}`} style={{ margin: 0 }} onClick={() => setOrderType("TAKEAWAY")}>
                  <span className="ic">🛍️</span>
                  <span><b>Takeaway</b><span className="muted small">You'll collect this order at the restaurant</span></span>
                </button>
              )}
              {canDelivery && (
                <button type="button" role="radio" aria-checked={orderType === "ONLINE"} className={`opt${orderType === "ONLINE" ? " is-on" : ""}`} style={{ margin: canTakeaway ? "8px 0 0" : 0 }} onClick={() => setOrderType("ONLINE")}>
                  <span className="ic">🛵</span>
                  <span><b>Home delivery</b><span className="muted small">{deliveryPay.available ? "We'll bring it to your door — track the rider live" : deliveryPay.unavailableReason}</span></span>
                </button>
              )}
            </div>
            {table.isDineIn && !services.dineIn && (
              <p className="muted small" style={{ margin: "8px 0 0" }}>Dine-in ordering is switched off right now, so this order is takeaway.</p>
            )}
            {!table.isDineIn && services.dineIn && (
              <p className="muted small" style={{ margin: "8px 0 0" }}>Eating here? Scan the QR code on your table to order for dine-in.</p>
            )}
          </>
        ) : (
          <p className="small danger" style={{ margin: 0 }}>{blocker}</p>
        )}
      </div>

      {orderType === "DINE_IN" && locationGate.status !== "allowed" && (
        <div className="card notice" role="status" aria-live="polite">
          <b>Verify your location to order</b>
          <p className="small" style={{ margin: "6px 0 10px" }}>{locationGate.message}</p>
          {locationGate.status !== "checking" && <button type="button" className="btn btn-ghost" onClick={locationGate.retry}>Try again</button>}
        </div>
      )}

      {/* ── Items ── */}
      <div className="card" style={{ padding: "4px 16px" }}>
        {cart.cart.map((c) => <CartLine key={keyOf(c)} line={c} cart={cart} />)}
        <Link to="/menu" className="btn btn-ghost" style={{ margin: "12px 0", minHeight: 46 }}>+ Add more items</Link>
      </div>

      {isDelivery && <DeliveryDetails value={delivery} onChange={setDelivery} />}

      {isAcTable && (
        <div className="card" style={{ marginTop: 12 }}>
          <div className="card-title">কত আছে <span className="muted small">/ Number of guests</span></div>
          <p className="muted small" style={{ margin: "4px 0 10px" }}>
            Indoor-AC table · ₹{quote?.acServiceRate ?? acRate} per guest
          </p>
          <input
            type="number" min="1" max="100" step="1" inputMode="numeric"
            value={guests} aria-label="কত আছে / Number of guests"
            onChange={(e) => setGuests(e.target.value.replace(/\D/g, "").slice(0, 3))}
            placeholder="Number of guests"
          />
          {guests !== "" && !(guestsN >= 1 && guestsN <= 100) && (
            <p className="small danger" style={{ margin: "6px 0 0" }}>Enter a whole number from 1 to 100.</p>
          )}
        </div>
      )}

      {/* ── Login required to place an order (your cart is kept) ── */}
      {!auth.isLoggedIn && (
        <div className="card login-nudge">
          <span className="ic" aria-hidden="true">🔐</span>
          <span className="grow">
            <b>Log in to place your order</b>
            <span className="muted small">Quick login with your phone number. Your cart stays as it is — you'll come straight back here.</span>
          </span>
          <button type="button" className="btn btn-ghost sm" onClick={askLogin}>Log in</button>
        </div>
      )}

      {/* ── Coupon — guests see it; only logged-in customers can apply ── */}
      {coupon ? (
        <div className="card coupon-applied">
          <span className="ic" aria-hidden="true">🎟️</span>
          <span className="grow">
            <b>{coupon.code}</b>
            <span className={`small ${couponError ? "danger" : "ok"}`}>
              {quoteState === "loading" ? "Checking…" : couponError ? couponError.message : couponOk ? `You save ${rupees(saving)} · ${describeCoupon(coupon)}` : describeCoupon(coupon)}
            </span>
          </span>
          <button type="button" className="link-btn" onClick={() => setCoupon(null)}>Remove</button>
        </div>
      ) : (
        <button type="button" className="card coupon-cta" onClick={() => setCouponOpen(true)}>
          <span className="ic" aria-hidden="true">🎟️</span>
          <span className="grow">
            <b>{auth.isLoggedIn ? "Apply coupon" : "Coupons"}</b>
            <span className="muted small">{auth.isLoggedIn ? "See offers available right now" : "See today's coupons · log in to use them"}</span>
          </span>
          <Icon name="chevron" />
        </button>
      )}
      {coupon && (
        <button type="button" className="link-btn small" style={{ margin: "-4px 4px 4px" }} onClick={() => setCouponOpen(true)}>
          View all coupons
        </button>
      )}

      {/* ── Bill — the server's own figures (the amount the order is stored with) ── */}
      <div className="card bill" aria-busy={quoteState === "loading"}>
        {quoteState === "error" ? (
          <>
            <div className="row"><span className="muted">Item total</span><span>{rupees(cart.subtotal)}</span></div>
            <p className="small danger" style={{ margin: "6px 0 0" }}>Couldn't calculate taxes right now — the restaurant will add them to your bill.</p>
          </>
        ) : !quote ? (
          <p className="muted small" style={{ margin: 0 }}>Calculating your total…</p>
        ) : (
          <>
            <div className="row"><span className="muted">Item total</span><span>{rupees(quote.subtotal)}</span></div>
            {saving > 0 && <div className="row"><span className="muted">Coupon ({coupon.code})</span><span className="ok">−{rupees(saving)}</span></div>}
            {quote.tax > 0 && <div className="row"><span className="muted">GST{quote.gstRate ? ` (${quote.gstRate}%)` : ""}</span><span>{rupees(quote.tax)}</span></div>}
            {quote.serviceCharge > 0 && <div className="row"><span className="muted">Service charge</span><span>{rupees(quote.serviceCharge)}</span></div>}
            {quote.acServiceCharge > 0 && <div className="row"><span className="muted">AC charge ({guestsN} guests × ₹{quote.acServiceRate ?? acRate})</span><span>{rupees(quote.acServiceCharge)}</span></div>}
            <div className={`row total${quoteState === "loading" ? " stale" : ""}`}><span>Total payable</span><span>{rupees(quote.total)}</span></div>
          </>
        )}
      </div>

      {/* ── Payment method ── */}
      <div role="radiogroup" aria-label="Payment method">
        {methods.length === 1 && (
          <div className="card-title" style={{ margin: "14px 0 0" }}>
            {methods[0] === "Online" ? "This restaurant takes online payment before the order is sent" : "Payment"}
          </div>
        )}
        {methods.map((m) => (
          <button
            key={m} type="button" role="radio" className="opt" aria-checked={paymentMethod === m}
            onClick={() => setPaymentMethod(m)}
          >
            <span className="ic">{m === "Cash" ? "💵" : "📲"}</span>
            <span>
              <b>{m === "Cash" ? (isDelivery ? "Cash on Delivery" : orderType === "DINE_IN" ? "Pay at your table" : "Pay at the counter") : phonePeEnabled ? "Pay now online (PhonePe)" : "UPI (pay after ordering)"}</b>
              <span className="muted small">
                {m === "Cash"
                  ? isDelivery ? "Pay the delivery partner in cash when your order arrives."
                  : orderType === "DINE_IN"
                    ? "Cash, UPI or card. After ordering, tap “Call waiter” on your order page and your waiter will come to collect it."
                    : "Cash, UPI or card when you collect your order."
                  : phonePeEnabled
                    ? "Pay securely with PhonePe first — your order is sent to the restaurant as soon as the payment goes through."
                    : "You'll get a UPI payment link after placing the order. The restaurant confirms receipt manually — your order isn't marked paid just by opening the link."}
              </span>
            </span>
          </button>
        ))}
      </div>

      {!isDelivery && payOpts.onlineRequested && !noPaymentOption && (
        <div className="notice" role="status" style={{ marginTop: 8 }}>
          📲 Online payment (PhonePe) is temporarily unavailable. {payOpts.unavailableReason || "You can still pay in cash."}
        </div>
      )}

      {/* ── Place order ── */}
      {blocker && <div className="notice" role="status">{blocker}</div>}
      <Button style={{ marginTop: 8 }} onClick={handlePlace} disabled={auth.isLoggedIn ? (!canPlace || placing) : cart.itemCount === 0}>
        {!auth.isLoggedIn ? "Log in to place order"
          : placing ? (payFirst ? "Opening payment…" : "Placing order…")
          : payFirst ? `Continue to pay${toPay != null ? ` · ${rupees(toPay)}` : ""}`
          : `Place order${toPay != null ? ` · ${rupees(toPay)}` : ""}`}
      </Button>
      <p className="muted small center" style={{ marginTop: 10 }}>
        {payFirst
          ? "Your order is sent to the restaurant once your payment succeeds. Unpaid orders are cancelled after 15 minutes."
          : "Changed your mind? You can change this order for a few minutes after placing it — it goes to the kitchen after that."}
      </p>
      <PolicyLinks style={{ justifyContent: "center", marginTop: 6 }} />

      {couponOpen && (
        <CouponSheet
          subtotal={cart.subtotal} applied={coupon} onApply={applyCoupon} onClose={() => setCouponOpen(false)}
          loggedIn={auth.isLoggedIn} onLogin={() => { setCouponOpen(false); askLogin(); }}
        />
      )}
    </>
  );
}
