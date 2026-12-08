// test/menuDescription.test.js
// Optional MenuItem.description: create with / without, edit, clear, limits,
// and that a legacy item without the field keeps working.
//   node test/menuDescription.test.js
import assert from "node:assert/strict";

process.env.JWT_SECRET = process.env.JWT_SECRET || "test-secret";

const { normalizeDescription, DESCRIPTION_MAX } = await import("../utils/menuDescription.js");
const { readMenuItemFields } = await import("../services/menuStructureService.js");
const { normalizeImportRow } = await import("../services/menuItemService.js");
const { addMenuItem, updateMenuItem } = await import("../controllers/menuController.js");

let passed = 0, failed = 0;
const test = async (name, fn) => {
  try { await fn(); passed++; console.log(`  ✓ ${name}`); }
  catch (err) { failed++; console.error(`  ✗ ${name}\n    ${err.stack || err.message}`); }
};

// ── fake Express + models ───────────────────────────────────────────────────
const mockRes = () => {
  const r = { statusCode: 200, body: undefined };
  r.status = (c) => { r.statusCode = c; return r; };
  r.json = (b) => { r.body = b; return r; };
  return r;
};
const world = (existing = null) => {
  const created = [];
  const models = {
    Category: { findOne: () => ({ select: () => ({ lean: async () => ({ kind: "NORMAL" }) }) }) },
    MenuItem: {
      create: async (doc) => { created.push(doc); return { _id: "new1", ...doc }; },
      findById: async () => existing,
    },
  };
  return { models, created };
};
const legacyItem = (extra = {}) => {
  const item = {
    _id: "it1", name: "Fish Fry", price: 120, category: "Starters", tag: "Non Veg",
    isAvailable: true, tags: [], addons: [], saved: 0, ...extra,
  };
  item.save = async () => { item.saved++; return item; };
  return item;
};
const baseBody = { name: "Paneer Tikka", price: "180", category: "Starters", tag: "Veg" };

// ── normalizeDescription ────────────────────────────────────────────────────
await test("not sent → undefined (leave as is); null / '' → '' (clear)", () => {
  assert.equal(normalizeDescription(undefined), undefined);
  assert.equal(normalizeDescription(null), "");
  assert.equal(normalizeDescription(""), "");
  assert.equal(normalizeDescription("   "), "");
});

await test("trims, collapses whitespace and strips control characters", () => {
  assert.equal(normalizeDescription("  Smoky,\tchar-grilled \u0000 paneer  "), "Smoky, char-grilled paneer");
});

await test("keeps line breaks (two-line descriptions), drops blank lines, normalises CRLF", () => {
  const two = "Discover Fish Fry from our Starters selection.\nA tempting choice to begin your meal.";
  assert.equal(normalizeDescription(two), two);
  assert.equal(normalizeDescription("  Line one  \r\n\r\n\n  Line   two \n  "), "Line one\nLine two");
});

await test(`exactly ${DESCRIPTION_MAX} characters is accepted, one more is a 400`, () => {
  assert.equal(normalizeDescription("a".repeat(DESCRIPTION_MAX)).length, DESCRIPTION_MAX);
  assert.throws(() => normalizeDescription("a".repeat(DESCRIPTION_MAX + 1)),
    (e) => e.statusCode === 400 && /at most 300/.test(e.message));
});

await test("non-text values are rejected", () => {
  for (const v of [42, true, ["x"], { a: 1 }]) {
    assert.throws(() => normalizeDescription(v), (e) => e.statusCode === 400 && /must be text/.test(e.message));
  }
});

await test("HTML is stored as plain text (React escapes it on display)", () => {
  assert.equal(normalizeDescription("<b>Hot</b> & spicy"), "<b>Hot</b> & spicy");
});

await test("readMenuItemFields only includes description when it was sent", () => {
  assert.equal("description" in readMenuItemFields({ size: "Half" }), false);
  assert.equal(readMenuItemFields({ description: "" }).description, "");
  assert.equal(readMenuItemFields({ description: " Crispy " }).description, "Crispy");
});

await test("import rows use the same 300-character cap", () => {
  const row = normalizeImportRow({ name: "Dal", price: 90, category: "Mains", description: "x".repeat(400) }, 0);
  assert.equal(row.description.length, DESCRIPTION_MAX);
});

// ── POST /api/menu (addMenuItem) ────────────────────────────────────────────
await test("create WITH a description saves the cleaned text", async () => {
  const { models, created } = world();
  const res = mockRes();
  await addMenuItem({ models, body: { ...baseBody, description: "  Char-grilled cottage cheese " } }, res);
  assert.equal(res.statusCode, 201, JSON.stringify(res.body));
  assert.equal(created[0].description, "Char-grilled cottage cheese");
});

await test("create WITHOUT a description succeeds with ''", async () => {
  const { models, created } = world();
  const res = mockRes();
  await addMenuItem({ models, body: { ...baseBody } }, res);
  assert.equal(res.statusCode, 201, JSON.stringify(res.body));
  assert.equal(created[0].description, "");
});

await test("create with a too-long description is a 400 and nothing is saved", async () => {
  const { models, created } = world();
  const res = mockRes();
  await addMenuItem({ models, body: { ...baseBody, description: "x".repeat(301) } }, res);
  assert.equal(res.statusCode, 400);
  assert.match(res.body.message, /at most 300/);
  assert.equal(created.length, 0);
});

// ── PUT /api/menu/:id (updateMenuItem) ──────────────────────────────────────
await test("edit changes the description", async () => {
  const item = legacyItem({ description: "Old text" });
  const res = mockRes();
  await updateMenuItem({ models: world(item).models, params: { id: "it1" }, body: { description: "New text" } }, res);
  assert.equal(res.statusCode, 200, JSON.stringify(res.body));
  assert.equal(item.description, "New text");
  assert.equal(item.saved, 1);
});

await test("edit with description '' clears it", async () => {
  const item = legacyItem({ description: "Old text" });
  const res = mockRes();
  await updateMenuItem({ models: world(item).models, params: { id: "it1" }, body: { description: "" } }, res);
  assert.equal(res.statusCode, 200);
  assert.equal(item.description, "");
});

await test("edit that doesn't send description leaves it unchanged", async () => {
  const item = legacyItem({ description: "Keep me" });
  const res = mockRes();
  await updateMenuItem({ models: world(item).models, params: { id: "it1" }, body: { price: "150" } }, res);
  assert.equal(res.statusCode, 200);
  assert.equal(item.description, "Keep me");
  assert.equal(item.price, 150);
});

await test("legacy item with no description field can still be edited (e.g. switched off)", async () => {
  const item = legacyItem(); // no `description` key at all
  const res = mockRes();
  await updateMenuItem({ models: world(item).models, params: { id: "it1" }, body: { isAvailable: "false" } }, res);
  assert.equal(res.statusCode, 200);
  assert.equal(item.isAvailable, false);
  assert.equal("description" in item, false);
});

await test("edit with a too-long description is a 400 and nothing is saved", async () => {
  const item = legacyItem({ description: "Old" });
  const res = mockRes();
  await updateMenuItem({ models: world(item).models, params: { id: "it1" }, body: { description: "y".repeat(301) } }, res);
  assert.equal(res.statusCode, 400);
  assert.equal(item.description, "Old");
  assert.equal(item.saved, 0);
});

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
