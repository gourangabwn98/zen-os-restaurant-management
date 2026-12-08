import api from "./api.js";

// GET /api/admin/restaurant/profile — public, single restaurant.
export const getRestaurantProfile = () => api.get("/admin/restaurant/profile");

// GET /api/restaurant/support-contact — public; only { restaurantName, phone, email }.
// A backend without that endpoint yet answers with an error (its not-found
// handler replies 500, not 404), so on ANY failure the phone / email are read
// from the profile above (what the Help page used before) and the page still
// shows the admin's contact details. If that fails too, the page shows its
// "not available" message.
export const getSupportContact = async () => {
  try {
    return await api.get("/restaurant/support-contact");
  } catch {
    const { data } = await getRestaurantProfile();
    const p = data?.data || {};
    return { data: { data: { restaurantName: "Hotel KHOAI", phone: p.phone || "", email: p.email || "" } } };
  }
};
