import { Link, useLocation } from "react-router-dom";
import { useAppState } from "../context/AppState.jsx";
import { useRestaurantProfile } from "../hooks/useRestaurantProfile.js";
import Icon from "./ui/Icon.jsx";
import TableBadge from "./TableBadge.jsx";
import { displayName } from "../brand.js";
import { useTheme } from "../hooks/useTheme.js";

const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
};

/** Sticky app header: greeting + table context, theme toggle, favorites, cart.
 * (Help & Support lives in Profile.) */
export default function Topbar() {
  const { auth, table, cart, favorites } = useAppState();
  const profile = useRestaurantProfile();
  const first = (auth.user?.name || "").split(" ")[0];
  // CUS-04: the cart shows table / order type once, in its own top block.
  const onCart = useLocation().pathname === "/cart";
  const theme = useTheme();
  const toDark = theme.resolved !== "dark";

  return (
    <header className="topbar">
      <div className="hello">
        <small>Hi{first ? `, ${first}` : ""}! {greeting()} 👋</small>
        <h1>{table.isDineIn ? table.tableLabel : displayName(profile)}</h1>
        {!onCart && <TableBadge compact />}
      </div>

      <button
        type="button" className="icon-btn theme-btn" onClick={theme.toggle}
        aria-label={toDark ? "Switch to dark mode" : "Switch to light mode"} title={toDark ? "Dark mode" : "Light mode"}
      >
        <Icon name={toDark ? "moon" : "sun"} />
      </button>
      <Link
        to="/favorites" className={`icon-btn${favorites.count > 0 ? " on" : ""}`}
        aria-label={`Favorites${favorites.count ? ` (${favorites.count})` : ""}`}
      >
        <Icon name="heart" />
      </Link>
      <Link to="/cart" className="icon-btn" aria-label={`Cart, ${cart.itemCount} item${cart.itemCount === 1 ? "" : "s"}`}>
        <Icon name="bag" />
        {cart.itemCount > 0 && <span className="count">{cart.itemCount}</span>}
      </Link>
    </header>
  );
}
