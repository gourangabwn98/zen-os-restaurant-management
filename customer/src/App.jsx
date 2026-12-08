import { useEffect } from "react";
import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import toast, { Toaster } from "react-hot-toast";
import { AppStateProvider, useAppState } from "./context/AppState.jsx";
import { enablePushNotifications, isPushEnabled, onForegroundMessage } from "./services/notificationService.js";
import Topbar from "./components/Topbar.jsx";
import BottomNav from "./components/BottomNav.jsx";
import CartBar from "./components/CartBar.jsx";
import CallWaiterFab from "./components/CallWaiterFab.jsx";
import InstallPrompt from "./components/InstallPrompt.jsx";
import HomePage from "./pages/HomePage.jsx";
import MenuPage from "./pages/MenuPage.jsx";
import OffersPage from "./pages/OffersPage.jsx";
import CartPage from "./pages/CartPage.jsx";
import OrdersPage from "./pages/OrdersPage.jsx";
import OrderDetailPage from "./pages/OrderDetailPage.jsx";
import HelpPage from "./pages/HelpPage.jsx";
import ProfilePage from "./pages/ProfilePage.jsx";
import LoginPage from "./pages/LoginPage.jsx";
import FavoritesPage from "./pages/FavoritesPage.jsx";
import NotificationsPage from "./pages/NotificationsPage.jsx";
import TrackPage from "./pages/TrackPage.jsx";
import PolicyPage from "./pages/PolicyPage.jsx";

const NO_CHROME_ROUTES = ["/login"];
// Browsing screens show the floating "View cart" bar (as in the reference).
const CART_BAR_ROUTES = ["/", "/menu", "/offers", "/favorites", "/profile"];

function Shell({ children }) {
  const { pathname } = useLocation();
  const { auth, cart, orderEdit } = useAppState();
  // /track/:token is a standalone public page (shared link, no login).
  const chrome = !NO_CHROME_ROUTES.includes(pathname) && !pathname.startsWith("/track/");
  const showCartBar = chrome && (cart.itemCount > 0 || orderEdit.active) && CART_BAR_ROUTES.includes(pathname);

  // Refreshes a rotated FCM token silently for a customer who already
  // opted in on a previous visit — no re-prompt, no UI. Also surfaces a
  // toast for any offer that arrives while the app is open in the
  // foreground (a closed/background tab gets an OS notification instead,
  // via public/firebase-messaging-sw.js).
  useEffect(() => {
    if (auth.isLoggedIn && isPushEnabled()) enablePushNotifications();

    let unsubscribe = () => {};
    onForegroundMessage(({ title, body, couponCode }) =>
      toast(`${title || "New offer"}${body ? ` — ${body}` : ""}${couponCode ? ` · Code: ${couponCode}` : ""}`, { icon: "🔔", duration: 6000 }))
      .then((unsub) => { unsubscribe = unsub; });
    return () => unsubscribe();
  }, [auth.isLoggedIn]);

  // New screen starts at the top (tab switches, order placed → tracking).
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);

  if (!chrome) return <div className="app">{children}</div>;

  return (
    <div className={`app${showCartBar ? " has-cart" : ""}`}>
      <Topbar />
      <main className="view" key={pathname}>{children}</main>
      {showCartBar && <CartBar />}
      <CallWaiterFab />
      <InstallPrompt />
      <BottomNav />
    </div>
  );
}

export default function App() {
  return (
    <AppStateProvider>
      <BrowserRouter>
        <Toaster
          position="top-center"
          toastOptions={{
            duration: 2500,
            style: {
              fontFamily: "var(--font)", fontSize: 13.5, fontWeight: 600, lineHeight: 1.4, borderRadius: 14,
              background: "var(--bg-surface-elevated)", color: "var(--text)", border: "1px solid var(--border-strong)",
              padding: "10px 14px", boxShadow: "var(--sh-2)", maxWidth: "min(92vw, 420px)",
            },
            success: { iconTheme: { primary: "var(--ok)", secondary: "var(--surface)" } },
            error:   { iconTheme: { primary: "var(--danger)", secondary: "var(--surface)" } },
          }}
        />
        <Shell>
          <Routes>
            <Route path="/"          element={<HomePage />} />
            <Route path="/menu"      element={<MenuPage />} />
            <Route path="/offers"    element={<OffersPage />} />
            <Route path="/cart"      element={<CartPage />} />
            <Route path="/favorites" element={<FavoritesPage />} />
            <Route path="/orders"    element={<OrdersPage />} />
            <Route path="/order/:id" element={<OrderDetailPage />} />
            <Route path="/help"      element={<HelpPage />} />
            <Route path="/profile"   element={<ProfilePage />} />
            <Route path="/notifications" element={<NotificationsPage />} />
            <Route path="/login"     element={<LoginPage />} />
            <Route path="/track/:token" element={<TrackPage />} />
            <Route path="/terms"         element={<PolicyPage kind="terms" />} />
            <Route path="/privacy"       element={<PolicyPage kind="privacy" />} />
            <Route path="/refund-policy" element={<PolicyPage kind="refund" />} />
            <Route path="/contact"       element={<PolicyPage kind="contact" />} />
            <Route path="*"          element={<Navigate to="/" replace />} />
          </Routes>
        </Shell>
      </BrowserRouter>
    </AppStateProvider>
  );
}
