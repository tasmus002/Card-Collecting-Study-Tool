const assert = require("node:assert/strict");
const test = require("node:test");
const { dateKey, freshState, restoreState } = require("../frontend/state-core.js");

const cardSets = {
  kpop: { cards: [{ id: "soobin-v1" }, { id: "yeonjun-v1" }] },
  actors: { cards: [{ id: "jennifer-v1" }] }
};

test("dateKey formats local month and day with leading zeroes", () => {
  assert.equal(dateKey(new Date(2026, 0, 2)), "2026-01-02");
});

test("fresh state uses safe defaults and independent binder slots", () => {
  const first = freshState();
  const second = freshState();

  assert.equal(first.activeSet, "kpop");
  assert.equal(first.focusDurationSeconds, 1500);
  assert.equal(first.timerSeconds, 1500);
  assert.deepEqual(first.binder, Array(8).fill(null));
  first.binder[0] = { id: "test" };
  assert.equal(second.binder[0], null);
});

test("restored state clamps timer values and filters invalid collection data", () => {
  const restored = restoreState({
    ...freshState(),
    activeSet: "unknown",
    duplicates: [
      { id: "copy-1", set: "kpop", cardId: "soobin-v1" },
      { id: "copy-2", set: "kpop", cardId: "missing-card" },
      { id: "copy-3", set: "missing", cardId: "soobin-v1" }
    ],
    focusDurationSeconds: 20000,
    timerMode: "break",
    timerSeconds: 900,
    timerRunning: true,
    cardProgressSeconds: -10
  }, cardSets);

  assert.equal(restored.activeSet, "kpop");
  assert.deepEqual(restored.duplicates, [{ id: "copy-1", set: "kpop", cardId: "soobin-v1" }]);
  assert.equal(restored.focusDurationSeconds, 10800);
  assert.equal(restored.timerSeconds, 300);
  assert.equal(restored.timerRunning, false);
  assert.equal(restored.cardProgressSeconds, 0);
});

test("catalog changes clear incompatible cards and set badges but preserve progress", () => {
  const restored = restoreState({
    ...freshState(),
    cardCatalogVersion: 1,
    owned: { kpop: ["old-card"] },
    binder: [{ id: "old-card" }],
    pendingDrops: [{ set: "kpop", index: 0 }],
    sessionComplete: true,
    earnedBadgeIds: ["first-session", "set-kpop"],
    tokens: 12
  }, cardSets);

  assert.deepEqual(restored.owned, {});
  assert.deepEqual(restored.binder, Array(8).fill(null));
  assert.deepEqual(restored.pendingDrops, []);
  assert.equal(restored.sessionComplete, false);
  assert.deepEqual(restored.earnedBadgeIds, ["first-session"]);
  assert.equal(restored.tokens, 12);
});
