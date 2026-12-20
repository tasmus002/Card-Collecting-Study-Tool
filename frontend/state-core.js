(function (root) {
  const CARD_CATALOG_VERSION = 2;

  function dateKey(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }

  function freshState() {
    return {
      view: "dashboard", activeSet: "kpop", owned: {}, duplicates: [], classes: [], tasks: [],
      cardCatalogVersion: CARD_CATALOG_VERSION,
      tokens: 0, tokenRemainder: 0, focusSeconds: 0, cardProgressSeconds: 0,
      focusDurationSeconds: 1500, timerSeconds: 1500, timerRunning: false,
      timerMode: "focus", sessionComplete: false, pendingDrops: [],
      completedFocusSessions: 0, totalCardDrops: 0, dailyFocusSeconds: {},
      qualifiedStudyDays: [], earnedBadgeIds: [],
      boostedCelebrity: null, calendarMonth: new Date().getMonth(), calendarYear: new Date().getFullYear(),
      selectedDate: dateKey(new Date()), binder: Array(8).fill(null)
    };
  }

  function restoreState(saved, cardSets) {
    if (!saved) return freshState();
    const catalogChanged = saved.cardCatalogVersion !== CARD_CATALOG_VERSION;
    const restored = {
      ...freshState(), ...saved, timerRunning: false,
      binder: catalogChanged ? Array(8).fill(null) : Array.isArray(saved.binder) ? saved.binder.slice(0, 8) : Array(8).fill(null),
      cardCatalogVersion: CARD_CATALOG_VERSION
    };
    restored.activeSet = saved.activeSet === "all" || Object.hasOwn(cardSets, saved.activeSet) ? saved.activeSet : "kpop";
    restored.duplicates = Array.isArray(saved.duplicates)
      ? saved.duplicates.filter(copy => copy && typeof copy.id === "string" && Object.hasOwn(cardSets, copy.set) && cardSets[copy.set].cards.some(card => card.id === copy.cardId))
      : [];
    if (catalogChanged) restored.owned = {};
    restored.focusDurationSeconds = Number.isFinite(saved.focusDurationSeconds) ? Math.max(60, Math.min(10800, saved.focusDurationSeconds)) : 1500;
    restored.timerMode = saved.timerMode === "break" ? "break" : "focus";
    restored.timerSeconds = Number.isFinite(saved.timerSeconds) ? Math.max(0, Math.min(restored.timerMode === "break" ? 300 : restored.focusDurationSeconds, saved.timerSeconds)) : restored.focusDurationSeconds;
    restored.cardProgressSeconds = Number.isFinite(saved.cardProgressSeconds) ? Math.max(0, saved.cardProgressSeconds) : 0;
    restored.sessionComplete = Boolean(saved.sessionComplete);
    restored.pendingDrops = Array.isArray(saved.pendingDrops) ? saved.pendingDrops : [];
    const ownedCardCount = Object.values(restored.owned || {}).reduce((total, cards) => total + (Array.isArray(cards) ? cards.length : 0), 0);
    restored.completedFocusSessions = Math.max(Number.isFinite(saved.completedFocusSessions) ? saved.completedFocusSessions : 0, ownedCardCount ? 1 : 0);
    restored.totalCardDrops = Math.max(Number.isFinite(saved.totalCardDrops) ? saved.totalCardDrops : 0, ownedCardCount);
    restored.dailyFocusSeconds = saved.dailyFocusSeconds && typeof saved.dailyFocusSeconds === "object" ? saved.dailyFocusSeconds : {};
    restored.qualifiedStudyDays = Array.isArray(saved.qualifiedStudyDays) ? saved.qualifiedStudyDays : [];
    restored.earnedBadgeIds = Array.isArray(saved.earnedBadgeIds) ? saved.earnedBadgeIds : [];
    if (catalogChanged) {
      restored.pendingDrops = [];
      restored.sessionComplete = false;
      restored.earnedBadgeIds = restored.earnedBadgeIds.filter(id => typeof id === "string" && !id.startsWith("set-"));
    }
    return restored;
  }

  const api = { dateKey, freshState, restoreState };
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.CELESTUDY_STATE_CORE = api;
})(globalThis);
