// config/manualIndexes.js
// ─────────────────────────────────────────────────────────────────────────────
// Indexes that are built BY HAND (staging first, then production after
// approval), never by Mongoose. Anything declared with schema.index() in
// config/getModels.js is created automatically by Mongoose autoIndex on the
// first server start after a deploy — a new index must not appear in
// production as a side effect of shipping code. So new indexes start here,
// get built deliberately (docs/performance-audit/16-index-staging-guide.md),
// and the code works correctly with or without them (they only make a query
// faster; no uniqueness or correctness rule depends on them).
//
// Nothing in the server reads this file at runtime. It is the single source
// of truth for the guide's commands, the tests (test/securityHardening.test.js
// builds it on a throwaway database) and the benchmark harness.
// ─────────────────────────────────────────────────────────────────────────────

export const MANUAL_INDEXES = [
  {
    collection: "orders",
    key: { user: 1, createdAt: -1 },
    options: { name: "user_1_createdAt_-1" },
    serves: "GET /api/orders/my — Order.find({ user }).sort({ createdAt: -1 }).limit(20) (controllers/orderController.js getMyOrders)",
    withoutIt: "correct results, but the query walks the createdAt index and reads documents until it finds 20 of this customer's (measured: 40,748 docs for 20 results at 75k orders)",
  },
];
