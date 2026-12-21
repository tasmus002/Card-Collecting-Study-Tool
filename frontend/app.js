function makeCards(folder, prefix, profiles) {
  const rarities = ["Classic", "Spotlight", "Iconic"];
  return profiles.flatMap(([slug, name, description, initials, color]) =>
    rarities.map((rarity, index) => {
      const id = `${prefix}_${slug}_v${index + 1}.jpg`;
      return {
        id, name, description, initials, color, rarity,
        image: `assets/cards/${folder}/${id}`
      };
    })
  );
}
const SETS = {
  hosts: {
    name: "TV hosts", emoji: "🎙️",
    cards: makeCards("tv-hosts", "tvhosts", [
      ["oprahwinfrey", "Oprah Winfrey", "TV host", "OW", "peach"],
      ["steveharvey", "Steve Harvey", "TV host", "SH", "blue"]
    ])
  },
  actors: {
    name: "Actors", emoji: "🎬",
    cards: makeCards("actors", "actors", [
      ["jenniferlawrence", "Jennifer Lawrence", "Actor", "JL", "lilac"],
      ["joshhutcherson", "Josh Hutcherson", "Actor", "JH", "peach"]
    ])
  },
  singers: {
    name: "Singers", emoji: "🎵",
    cards: makeCards("singers", "singers", [
      ["pinkpantheress", "PinkPantheress", "Singer", "PP", "mint"],
      ["taylorswift", "Taylor Swift", "Singer-songwriter", "TS", "peach"]
    ])
  },
  kpop: {
    name: "K-pop", emoji: "💿",
    cards: makeCards("kpop", "kpop", [
      ["txtsoobin", "Soobin", "TXT", "SB", "lilac"],
      ["txtyeonjun", "Yeonjun", "TXT", "YJ", "blue"]
    ])
  }
};
const BADGES = [
  { id: "first-session", title: "First Focus", icon: "◉", kind: "sessions", target: 1, description: "Complete your first focus timer session." },
  { id: "first-card", title: "First Pull", icon: "✦", kind: "drops", target: 1, description: "Get your first celebrity card drop." },
  { id: "streak-3", title: "Finding a Rhythm", icon: "3", kind: "streak", target: 3, description: "Study for at least 25 minutes and get a card on 3 consecutive days." },
  { id: "streak-7", title: "A Week of Focus", icon: "7", kind: "streak", target: 7, description: "Study for at least 25 minutes and get a card on 7 consecutive days." },
  { id: "streak-14", title: "Two Weeks Strong", icon: "14", kind: "streak", target: 14, description: "Study for at least 25 minutes and get a card on 14 consecutive days." },
  { id: "streak-25", title: "Unstoppable", icon: "25", kind: "streak", target: 25, description: "Study for at least 25 minutes and get a card on 25 consecutive days." },
  { id: "streak-50", title: "Legendary Focus", icon: "50", kind: "streak", target: 50, description: "Study for at least 25 minutes and get a card on 50 consecutive days." },
  ...Object.entries(SETS).map(([setId, set]) => ({
    id: `set-${setId}`, title: `${set.name} Fan`, icon: set.emoji, kind: "set", setId,
    target: set.cards.length, description: `Collect every card in the ${set.name} set.`
  }))
];
const COLOR_CLASS = { lilac: "color-lilac", peach: "color-peach", mint: "color-mint", blue: "color-blue", yellow: "color-yellow" };
const STORE_KEY = "study-club-v1";
const ACCOUNT_STATE_PREFIX = `${STORE_KEY}-user-`;
const PENDING_SIGNUP_PREFIX = `${STORE_KEY}-pending-signup-`;
const PROFILE_STORAGE_KEY = `${STORE_KEY}-profile`;
const freshState = () => window.CELESTUDY_STATE_CORE.freshState();
function dateKey(date) { return window.CELESTUDY_STATE_CORE.dateKey(date); }
function restoreState(saved) { return window.CELESTUDY_STATE_CORE.restoreState(saved, SETS); }
function loadLocalProfile() {
  try {
    const saved = JSON.parse(localStorage.getItem(PROFILE_STORAGE_KEY));
    if (!saved || typeof saved.firstName !== "string") return null;
    return {
      firstName: saved.firstName,
      pictureUrl: typeof saved.pictureUrl === "string" && /^data:image\/(?:jpeg|png|webp);base64,/.test(saved.pictureUrl)
        ? saved.pictureUrl
        : ""
    };
  } catch (error) {
    console.warn("Could not load the saved profile.", error);
    return null;
  }
}
function loadState(storageKey = STORE_KEY) {
  try {
    return restoreState(JSON.parse(localStorage.getItem(storageKey)));
  } catch (error) {
    console.warn("Could not load saved study data.", error);
    return freshState();
  }
}
let state = loadState();
let localProfile = loadLocalProfile();
const view = document.getElementById("view");
let activeFilter = "all";
let achievementPage = 0;
let toastTimeout;
let currentUser = null;
let currentProfile = null;
let authMode = "signin";
let accountMode = "signin";
let firebaseAuth = null;
let firestore = null;
let storage = null;
let firebaseSetupError = "";
let authLoadError = "";
let authReady = true;
let cloudSaveTimeout;
let cloudSaveQueue = Promise.resolve();
let pendingSignupState = null;
let pendingSignupUid = null;
let signupInProgress = false;
let profileSaveInProgress = false;
const firebaseConfig = window.CELESTUDY_FIREBASE_CONFIG;
const firebaseConfigured = Boolean(firebaseConfig?.apiKey && firebaseConfig?.projectId && firebaseConfig?.authDomain && firebaseConfig?.storageBucket);
authReady = !firebaseConfigured;
if (firebaseConfigured && window.firebase) {
  try {
    const app = firebase.apps.length ? firebase.app() : firebase.initializeApp(firebaseConfig);
    firebaseAuth = app.auth();
    firestore = app.firestore();
    storage = app.storage();
    firebaseAuth.onAuthStateChanged(handleAuthStateChange, error => {
      console.error("Could not check the Firebase sign-in state.", error);
      firebaseSetupError = "Could not check sign-in status. Please reload and try again.";
      authLoadError = firebaseSetupError;
      authReady = true;
      render();
      if (document.getElementById("suggestion-dialog").open) renderSuggestionDialog();
      if (document.getElementById("account-dialog").open) renderAccountDialog();
    });
  } catch (error) {
    console.error("Could not initialize Firebase.", error);
    firebaseSetupError = "Firebase could not be initialized. Check the project configuration.";
    authReady = true;
  }
} else if (firebaseConfigured) {
  firebaseSetupError = "Firebase SDK did not load. Check your connection and reload.";
  authReady = true;
}
function save() {
  const key = currentUser ? `${ACCOUNT_STATE_PREFIX}${currentUser.uid}` : STORE_KEY;
  try { localStorage.setItem(key, JSON.stringify(state)); }
  catch (error) { console.error("Could not save study data.", error); showToast("Your browser couldn't save this update."); }
  scheduleCloudSave();
}
async function signOutAccount() {
  if (profileSaveInProgress) { showToast("Wait for your profile changes to finish saving."); return; }
  clearTimeout(cloudSaveTimeout);
  try {
    if (currentUser && currentProfile) {
      const uid = currentUser.uid;
      const snapshot = makeCloudProgress();
      cloudSaveQueue = cloudSaveQueue.catch(() => {}).then(() => accountProgressReference(uid).set(snapshot));
      await cloudSaveQueue;
    }
    await firebaseAuth.signOut();
  } catch (error) {
    console.error("Could not save progress or sign out.", error);
    showToast("Couldn't sync your latest progress or sign out. Please try again.");
  }
}
function accountStateKey(uid) { return `${ACCOUNT_STATE_PREFIX}${uid}`; }
function pendingSignupKey(uid) { return `${PENDING_SIGNUP_PREFIX}${uid}`; }
function accountProgressReference(uid) {
  return firestore.collection("users").doc(uid).collection("appData").doc("progress");
}
function cloneState(source) {
  return JSON.parse(JSON.stringify(source));
}
function makeCloudProgress() {
  const {
    activeSet, owned, duplicates, tokens, tokenRemainder, focusSeconds, cardProgressSeconds,
    focusDurationSeconds, timerSeconds, timerMode, sessionComplete, pendingDrops,
    completedFocusSessions, totalCardDrops, dailyFocusSeconds, qualifiedStudyDays,
    earnedBadgeIds, boostedCelebrity, binder
  } = state;
  return {
    schemaVersion: 1, uid: currentUser.uid, activeSet, owned, duplicates, tokens, tokenRemainder,
    focusSeconds, cardProgressSeconds, focusDurationSeconds, timerSeconds, timerMode,
    sessionComplete, pendingDrops, completedFocusSessions, totalCardDrops, dailyFocusSeconds,
    qualifiedStudyDays, earnedBadgeIds, boostedCelebrity, binder,
    updatedAt: firebase.firestore.FieldValue.serverTimestamp()
  };
}
function mergeCloudProgress(localState, remote) {
  const restored = { ...localState, timerRunning: false };
  if (!remote || remote.schemaVersion !== 1) return restored;
  restored.activeSet = remote.activeSet === "all" || Object.hasOwn(SETS, remote.activeSet) ? remote.activeSet : "kpop";
  restored.owned = {};
  for (const [setId, set] of Object.entries(SETS)) {
    const savedIds = remote.owned?.[setId];
    if (Array.isArray(savedIds)) {
      restored.owned[setId] = [...new Set(savedIds.filter(id => set.cards.some(card => card.id === id)))];
    }
  }
  restored.duplicates = Array.isArray(remote.duplicates)
    ? remote.duplicates.filter(copy => copy && typeof copy.id === "string" && Object.hasOwn(SETS, copy.set) && SETS[copy.set].cards.some(card => card.id === copy.cardId))
    : [];
  restored.tokens = Number.isFinite(remote.tokens) ? Math.max(0, Math.floor(remote.tokens)) : 0;
  restored.tokenRemainder = Number.isFinite(remote.tokenRemainder) ? Math.max(0, remote.tokenRemainder % 300) : 0;
  restored.focusSeconds = Number.isFinite(remote.focusSeconds) ? Math.max(0, remote.focusSeconds) : 0;
  restored.cardProgressSeconds = Number.isFinite(remote.cardProgressSeconds) ? Math.max(0, remote.cardProgressSeconds) : 0;
  restored.focusDurationSeconds = Number.isFinite(remote.focusDurationSeconds) ? Math.max(60, Math.min(10800, remote.focusDurationSeconds)) : 1500;
  restored.timerMode = remote.timerMode === "break" ? "break" : "focus";
  restored.timerSeconds = Number.isFinite(remote.timerSeconds) ? Math.max(0, Math.min(restored.timerMode === "break" ? 300 : restored.focusDurationSeconds, remote.timerSeconds)) : restored.focusDurationSeconds;
  restored.sessionComplete = Boolean(remote.sessionComplete);
  restored.pendingDrops = Array.isArray(remote.pendingDrops)
    ? remote.pendingDrops.filter(drop => drop && Object.hasOwn(SETS, drop.set) && Number.isInteger(drop.index) && Boolean(SETS[drop.set].cards[drop.index]))
    : [];
  restored.completedFocusSessions = Number.isFinite(remote.completedFocusSessions) ? Math.max(0, remote.completedFocusSessions) : 0;
  restored.totalCardDrops = Number.isFinite(remote.totalCardDrops) ? Math.max(0, remote.totalCardDrops) : 0;
  restored.dailyFocusSeconds = remote.dailyFocusSeconds && typeof remote.dailyFocusSeconds === "object" ? remote.dailyFocusSeconds : {};
  restored.qualifiedStudyDays = Array.isArray(remote.qualifiedStudyDays) ? remote.qualifiedStudyDays.filter(day => typeof day === "string") : [];
  restored.earnedBadgeIds = Array.isArray(remote.earnedBadgeIds) ? [...new Set(remote.earnedBadgeIds.filter(id => BADGES.some(badge => badge.id === id)))] : [];
  restored.boostedCelebrity = remote.boostedCelebrity && Object.hasOwn(SETS, remote.boostedCelebrity.set) && Number.isInteger(remote.boostedCelebrity.index) && SETS[remote.boostedCelebrity.set].cards[remote.boostedCelebrity.index]
    ? remote.boostedCelebrity
    : null;
  restored.binder = Array.isArray(remote.binder) ? Array.from({ length: 8 }, (_, index) => {
    const entry = remote.binder[index];
    return entry && Object.hasOwn(SETS, entry.set) && SETS[entry.set].cards.some(card => card.id === entry.id) ? entry : null;
  }) : Array(8).fill(null);
  restored.cardCatalogVersion = 2;
  return restored;
}
function scheduleCloudSave() {
  if (!currentUser || !currentProfile || !authReady || !firestore) return;
  clearTimeout(cloudSaveTimeout);
  const uid = currentUser.uid;
  cloudSaveTimeout = setTimeout(async () => {
    if (!currentUser || currentUser.uid !== uid || !currentProfile || !authReady) return;
    const snapshot = makeCloudProgress();
    cloudSaveQueue = cloudSaveQueue.catch(() => {}).then(async () => {
      if (currentUser?.uid === uid && currentProfile && authReady) await accountProgressReference(uid).set(snapshot);
    }).catch(error => {
      console.error("Could not sync account progress to Firebase.", error);
      if (currentUser?.uid === uid) showToast("Your progress is saved here but couldn't sync to your account.");
    });
  }, 350);
}
async function handleAuthStateChange(user) {
  clearTimeout(cloudSaveTimeout);
  authLoadError = "";
  currentUser = user;
  if (!user) {
    currentProfile = null;
    pendingSignupState = null;
    pendingSignupUid = null;
    state = loadState();
    authReady = true;
    render();
    const accountDialog = document.getElementById("account-dialog");
    const suggestionDialog = document.getElementById("suggestion-dialog");
    if (accountDialog.open) renderAccountDialog();
    if (suggestionDialog.open) renderSuggestionDialog();
    return;
  }
  currentProfile = null;
  authReady = false;
  render();
  try {
    const profileRef = firestore.collection("users").doc(user.uid);
    const profileSnapshot = await profileRef.get();
    if (currentUser?.uid !== user.uid) return;
    if (!profileSnapshot.exists) {
      if (!signupInProgress && pendingSignupUid !== user.uid) pendingSignupState = null;
      try {
        const pending = localStorage.getItem(pendingSignupKey(user.uid));
        if (pending) {
          pendingSignupState = JSON.parse(pending);
          pendingSignupUid = user.uid;
        } else if (signupInProgress) {
          pendingSignupUid = user.uid;
        }
      } catch (error) {
        console.warn("Could not restore the pending sign-up progress.", error);
      }
      state = pendingSignupState && pendingSignupUid === user.uid
        ? restoreState(pendingSignupState)
        : loadState(accountStateKey(user.uid));
      authReady = true;
      render();
    } else {
      currentProfile = profileSnapshot.data();
      const localAccountState = loadState(accountStateKey(user.uid));
      const progressSnapshot = await accountProgressReference(user.uid).get();
      if (currentUser?.uid !== user.uid) return;
      state = progressSnapshot.exists ? mergeCloudProgress(localAccountState, progressSnapshot.data()) : localAccountState;
      if (currentProfile.picturePath) {
        try {
          currentProfile.pictureUrl = await storage.ref(currentProfile.picturePath).getDownloadURL();
        } catch (error) {
          console.warn("Could not load the account profile picture.", error);
          currentProfile.pictureUrl = "";
        }
      }
      if (currentUser?.uid !== user.uid) return;
      authReady = true;
      render();
    }
  } catch (error) {
    if (currentUser?.uid !== user.uid) return;
    console.error("Could not load the account profile and progress.", error);
    authLoadError = "Your account data couldn't be loaded. Check your connection and retry.";
    authReady = true;
    render();
  }
  const accountDialog = document.getElementById("account-dialog");
  const suggestionDialog = document.getElementById("suggestion-dialog");
  if (accountDialog.open) {
    if (currentProfile) accountDialog.close();
    else renderAccountDialog();
  }
  if (suggestionDialog.open) renderSuggestionDialog();
}
function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));
}
function getOwned(setId) { return state.owned[setId] || []; }
function getPerson(setId, index) { return SETS[setId]?.cards[index] || null; }
function getCardById(setId, id) { return SETS[setId]?.cards.find(card => card.id === id) || null; }
function awardBadge(badgeId) {
  if (!state.earnedBadgeIds.includes(badgeId)) state.earnedBadgeIds.push(badgeId);
}
function shiftDateKey(date, days) {
  const [year, month, day] = date.split("-").map(Number);
  const shifted = new Date(year, month - 1, day);
  shifted.setDate(shifted.getDate() + days);
  return dateKey(shifted);
}
function getLongestStudyStreak() {
  const dates = [...new Set(state.qualifiedStudyDays)].sort();
  let longest = 0;
  let streak = 0;
  let previous = "";
  dates.forEach(date => {
    streak = previous && shiftDateKey(previous, 1) === date ? streak + 1 : 1;
    longest = Math.max(longest, streak);
    previous = date;
  });
  return longest;
}
function getCurrentStudyStreak() {
  const qualified = new Set(state.qualifiedStudyDays);
  let current = dateKey(new Date());
  if (!qualified.has(current)) current = shiftDateKey(current, -1);
  if (!qualified.has(current)) return 0;
  let streak = 0;
  while (qualified.has(current)) {
    streak++;
    current = shiftDateKey(current, -1);
  }
  return streak;
}
function getBadgeProgress(badge) {
  const earned = state.earnedBadgeIds.includes(badge.id);
  if (badge.kind === "sessions") {
    const sessions = Math.max(state.completedFocusSessions, earned ? 1 : 0);
    return { value: sessions, label: `${sessions} / 1 session` };
  }
  if (badge.kind === "drops") {
    const drops = Math.max(state.totalCardDrops, earned ? 1 : 0);
    return { value: drops, label: `${drops} / 1 card drop` };
  }
  if (badge.kind === "streak") {
    const streak = Math.max(getCurrentStudyStreak(), earned ? badge.target : 0);
    return { value: streak, label: `${streak} / ${badge.target} consecutive days` };
  }
  const count = getOwned(badge.setId).length;
  return { value: count, label: `${count} / ${badge.target} cards` };
}
function syncEarnedBadges() {
  if (state.completedFocusSessions > 0) awardBadge("first-session");
  if (state.totalCardDrops > 0 || Object.values(state.owned).some(cards => cards.length > 0)) awardBadge("first-card");
  for (const [setId, set] of Object.entries(SETS)) {
    if (getOwned(setId).length >= set.cards.length) awardBadge(`set-${setId}`);
  }
  const longestStreak = getLongestStudyStreak();
  for (const badge of BADGES) {
    if (badge.kind === "streak" && longestStreak >= badge.target) awardBadge(badge.id);
  }
}
function showToast(message) {
  const toast = document.getElementById("toast");
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => toast.classList.remove("show"), 2800);
}
function visibleProfile() {
  return currentProfile || (!firebaseConfigured ? localProfile : null);
}
function updateChrome() {
  document.getElementById("token-count").textContent = state.tokens;
  document.getElementById("class-count").textContent = `${state.classes.length}/7`;
  document.getElementById("today-label").textContent = new Intl.DateTimeFormat("en", { weekday: "short", month: "short", day: "numeric" }).format(new Date());
  document.getElementById("sidebar-classes").innerHTML = state.classes.map(item => `<div class="class-side-item"><i class="class-dot ${COLOR_CLASS[item.color]}"></i><span>${escapeHtml(item.name)}</span></div>`).join("");
  const labels = { dashboard: "Home", collection: "My collection", planner: "Calendar & tasks", profile: "My profile" };
  document.getElementById("page-crumb").textContent = labels[state.view] || "Home";
  document.querySelectorAll(".nav-link").forEach(button => button.classList.toggle("active", button.dataset.viewLink === state.view));
  document.title = `${labels[state.view] || "Home"} — Celestudy`;
  const profile = visibleProfile();
  const displayName = profile?.firstName || "Jamie Parker";
  document.getElementById("sidebar-profile-name").textContent = displayName;
  document.getElementById("sidebar-profile-handle").textContent = profile?.username ? `@${profile.username}` : currentUser ? currentUser.email : "Curious collector";
  setAvatar(document.getElementById("sidebar-avatar"), displayName, profile?.pictureUrl);
  const accountButton = document.getElementById("account-button");
  accountButton.hidden = !firebaseConfigured;
  accountButton.textContent = currentUser ? "Account" : "Sign in";
}
function render() {
  if (firebaseConfigured && !authReady) {
    view.innerHTML = `<div class="account-state-message"><strong>Loading your account</strong><p>Checking your saved profile and collection…</p></div>`;
    document.getElementById("token-count").textContent = "…";
    return;
  }
  if (currentUser && authLoadError) {
    view.innerHTML = `<div class="account-state-message"><strong>Couldn't load your account</strong><p>${escapeHtml(authLoadError)}</p><button class="button button-primary button-small" data-action="retry-account-load">Retry</button></div>`;
    document.getElementById("token-count").textContent = "—";
    return;
  }
  if (currentUser && !currentProfile) {
    view.innerHTML = `<div class="account-state-message"><strong>Finish setting up your account</strong><p>Add your name and username to open your saved study space.</p><button class="button button-primary button-small" data-action="open-account">Continue setup</button></div>`;
    document.getElementById("token-count").textContent = "—";
    return;
  }
  syncEarnedBadges();
  updateChrome();
  if (state.view === "collection") renderCollection();
  else if (state.view === "planner") renderPlanner();
  else if (state.view === "profile") renderProfile();
  else renderDashboard();
  renderSessionDialog();
  save();
}
function personCard(person, index, setId, owned) {
  const isOwned = owned.includes(person.id);
  const duplicateCount = state.duplicates.filter(copy => copy.set === setId && copy.cardId === person.id).length;
  return `<article class="celebrity-card ${isOwned ? "" : "locked"}">
    <div class="card-art ${COLOR_CLASS[person.color]} ${isOwned ? "card-art-image" : ""}">${isOwned ? `<img class="card-image" src="${escapeHtml(person.image)}" alt="${escapeHtml(person.name)} card">` : `<span class="card-monogram">?</span>`}<span class="card-number">NO. ${String(index + 1).padStart(2, "0")}</span><span class="card-status">${isOwned ? "Collected" : "Not found"}</span></div>
    <div class="card-body"><h3 class="card-name">${isOwned ? escapeHtml(person.name) : "Mystery card"}</h3>
      <div class="card-detail">${isOwned ? escapeHtml(person.description) : "Keep studying to discover"}</div>
      <div class="card-footer"><span class="rarity">${person.rarity}</span>${isOwned ? "" : `<button class="card-boost-button" data-action="boost" data-set="${setId}" data-index="${index}" title="Spend 3 tokens to boost this celebrity">✦ boost</button>`}</div>
      ${duplicateCount ? `<div class="duplicate-inventory"><span>${duplicateCount} extra cop${duplicateCount === 1 ? "y" : "ies"} kept</span><button class="card-boost-button" data-action="exchange-duplicate" data-duplicate-id="${state.duplicates.find(copy => copy.set === setId && copy.cardId === person.id).id}">Exchange one · +10 tokens</button></div>` : ""}
    </div>
  </article>`;
}
function setTabs(selected, actionName = "choose-set", all = false, includeAll = false) {
  return `${all ? `<button class="filter-chip ${selected === "all" ? "active" : ""}" data-action="filter-set" data-set="all">All sets</button>` : includeAll ? `<button class="set-choice ${selected === "all" ? "selected" : ""}" data-action="${actionName}" data-set="all"><span class="set-emoji">🌟</span><span class="set-name">All sets</span></button>` : ""}
    ${Object.entries(SETS).map(([id, set]) => `<button class="${all ? "filter-chip" : "set-choice"} ${selected === id ? "selected" : ""}" data-action="${actionName}" data-set="${id}">${all ? "" : `<span class="set-emoji">${set.emoji}</span>`}<span class="${all ? "" : "set-name"}">${set.name}</span></button>`).join("")}`;
}
function renderDashboard() {
  const profile = visibleProfile();
  const activeCards = state.activeSet === "all" ? Object.keys(SETS).flatMap(id => getOwned(id)).length : getOwned(state.activeSet).length;
  const activeCardTotal = state.activeSet === "all" ? Object.values(SETS).reduce((total, set) => total + set.cards.length, 0) : SETS[state.activeSet].cards.length;
  const tasks = state.tasks.filter(task => task.date === state.selectedDate).slice(0, 3);
  const timerDuration = state.timerMode === "break" ? 300 : state.focusDurationSeconds;
  const timerProgress = Math.max(0, Math.min(1, (timerDuration - state.timerSeconds) / timerDuration));
  const degrees = Math.round(timerProgress * 360);
  const timerText = `${String(Math.floor(state.timerSeconds / 60)).padStart(2, "0")}:${String(state.timerSeconds % 60).padStart(2, "0")}`;
  const progressToNextDrop = state.cardProgressSeconds % 1500;
  const waitingDrops = Math.floor(state.cardProgressSeconds / 1500);
  const minutesUntilDrop = Math.ceil((1500 - progressToNextDrop) / 60);
  const dropProgress = Math.round(progressToNextDrop / 1500 * 100);
  const timerLabel = state.timerMode === "break" ? "TAKE A BREATHER" : state.timerRunning ? "YOU'VE GOT THIS" : "READY WHEN YOU ARE";
  const timerHeading = state.sessionComplete ? "Nice work finishing your session." : state.timerMode === "break" ? "Your 5-minute break." : state.timerRunning ? "You're in your focus zone." : "Make this time yours.";
  const timerDescription = state.timerMode === "break" ? "Stretch, get some water, or just let your mind wander." : `Study for ${Math.ceil(state.focusDurationSeconds / 60)} minutes. Your card progress carries over between sessions.`;
  const timerAction = state.timerMode === "break"
    ? state.timerRunning ? `<button class="button button-outline" data-action="pause-timer">Pause break</button><button class="button button-light" data-action="skip-break">Skip break</button>` : `<button class="button button-primary" data-action="resume-break">Resume break <span>→</span></button><button class="button button-light" data-action="skip-break">Skip break</button>`
    : state.sessionComplete ? `<span class="session-finished-label">Session complete · choose what’s next in the pop-up</span>`
      : state.timerRunning ? `<button class="button button-primary" data-action="pause-timer">Pause session</button><button class="button button-outline" data-action="reset-timer">Reset</button>`
        : `<button class="button button-primary" data-action="start-timer">${state.timerSeconds < state.focusDurationSeconds ? "Resume session" : "Start focusing"} <span>→</span></button><button class="button button-outline" data-action="reset-timer">Reset</button>`;
  view.innerHTML = `
    <div class="page-heading"><div><div class="eyebrow">YOUR LITTLE CORNER OF THE INTERNET</div><h1>Good ${greeting()}, ${escapeHtml(profile?.firstName || "Jamie")} <span class="banner-spark">✦</span></h1><p>A little focus today goes a long way. Ready when you are.</p></div></div>
    <div class="dashboard-grid">
      <div class="left-stack">
        <section class="welcome-banner"><div class="eyebrow">YOUR NEXT REWARD IS WAITING</div><h2>Focus a little. Collect a lot.</h2><p>Every 25 focused minutes gets you closer to a surprise card drop.</p></section>
        <section class="panel timer-panel">
          <div class="panel-header"><div><h2 class="panel-title">Focus timer</h2><p class="panel-subtitle">Study, take a breather, and keep your progress</p></div><span class="eyebrow">${state.timerMode === "break" ? "BREAK" : "FOCUS"}</span></div>
          <div class="timer-content">
            <div class="timer-ring" style="--progress:${degrees}deg"><div class="timer-ring-inner"><span class="timer-time">${timerText}</span><span class="timer-label">${timerLabel}</span></div></div>
            <div class="timer-info"><h3>${timerHeading}</h3><p>${timerDescription}</p>
              <div class="timer-controls">${timerAction}</div>
            </div>
          </div>
          ${state.timerMode === "focus" ? `<div class="timer-settings"><label for="focus-minutes">Focus length</label><input id="focus-minutes" type="number" min="1" max="180" step="1" value="${Math.ceil(state.focusDurationSeconds / 60)}" ${state.timerRunning || state.sessionComplete ? "disabled" : ""}><span>minutes</span><button class="button button-outline button-small" data-action="set-duration" ${state.timerRunning || state.sessionComplete ? "disabled" : ""}>Set</button><small>1–180 min · e.g. 90 for 1½ hours</small></div>` : ""}
          <div class="drop-progress"><div class="drop-progress-copy"><span><strong>${waitingDrops ? `${waitingDrops} card${waitingDrops === 1 ? "" : "s"} ready at session end` : "Next card drop"}</strong> · ${minutesUntilDrop} min to go</span><span>${Math.floor(progressToNextDrop / 60)} / 25 min</span></div><div class="drop-progress-track"><span style="width:${dropProgress}%"></span></div></div>
          <div class="timer-foot"><span><span class="tiny-token">✦</span>Every 5 focused minutes earns 1 token</span><strong>${Math.floor(state.focusSeconds / 60)}/5 min to next token</strong></div>
        </section>
        <section class="panel set-panel">
          <div class="panel-header"><div><h2 class="panel-title">Choose your card set</h2><p class="panel-subtitle">Your next pull comes from this collection</p></div></div>
          <div class="set-grid">${setTabs(state.activeSet, "choose-set", false, true)}</div>
          <div class="set-foot"><span>${state.activeSet === "all" ? "🌟" : SETS[state.activeSet].emoji} ${activeCards} of ${activeCardTotal} collected</span><button class="text-link" data-view-link="collection">View collection →</button></div>
        </section>
      </div>
      <div class="right-stack">
        <section class="panel">
          <div class="panel-header"><div><h2 class="panel-title">My classes</h2><p class="panel-subtitle">${state.classes.length} of 7 added</p></div><button class="text-link" data-action="add-class">＋ Add</button></div>
          <div class="class-list">${state.classes.length ? state.classes.map(item => `<div class="class-row"><i class="class-dot ${COLOR_CLASS[item.color]}"></i><div class="class-info"><strong>${escapeHtml(item.name)}</strong><small>${escapeHtml(item.note || "Keep up the good work")}</small></div><span class="class-arrow">›</span></div>`).join("") : `<div class="empty-classes">Add your classes to keep your study space organized.</div>`}</div>
        </section>
        <section class="panel todo-panel">
          <div class="panel-header"><div><h2 class="panel-title">Up next</h2><p class="panel-subtitle">${prettyDate(state.selectedDate)}</p></div><button class="text-link" data-view-link="planner">Calendar →</button></div>
          <div class="todo-list">${tasks.length ? tasks.map(taskRow).join("") : `<div class="empty-todos">Nothing on the list yet. Add a little task below.</div>`}</div>
          <form class="todo-add" data-form="quick-task"><input name="title" maxlength="90" placeholder="Add a small task..." aria-label="New task" required><button aria-label="Add task">＋</button></form>
        </section>
      </div>
    </div>`;
}
function greeting() {
  const hour = new Date().getHours();
  return hour < 12 ? "morning" : hour < 18 ? "afternoon" : "evening";
}
function taskRow(task) {
  return `<label class="todo-row"><input class="todo-check" type="checkbox" data-action="toggle-task" data-id="${task.id}" ${task.done ? "checked" : ""}><span class="todo-copy ${task.done ? "done" : ""}">${escapeHtml(task.title)}<small class="todo-date">${task.date === dateKey(new Date()) ? "Today" : prettyDate(task.date)}</small></span></label>`;
}
function prettyDate(date) {
  const [year, month, day] = date.split("-").map(Number);
  return new Intl.DateTimeFormat("en", { month: "short", day: "numeric", year: "numeric" }).format(new Date(year, month - 1, day));
}
function renderCollection() {
  const chosenSet = activeFilter === "all" ? state.activeSet : activeFilter;
  const cards = activeFilter === "all" ? Object.keys(SETS).flatMap(id => SETS[id].cards.map((person, index) => ({ id, person, index }))) : SETS[chosenSet].cards.map((person, index) => ({ id: chosenSet, person, index }));
  const collected = cards.filter(item => getOwned(item.id).includes(item.person.id)).length;
  const total = cards.length;
  view.innerHTML = `
    <div class="page-heading"><div><div class="eyebrow">EVERY CARD HAS A STORY</div><h1>My collection</h1><p>Collect your favorites one focused session at a time.</p></div><div class="collection-heading-actions"><div class="collection-summary"><span><strong>${collected}</strong> / ${total} cards</span><span>✦ ${state.tokens} tokens</span></div><button class="button button-primary button-small" data-action="suggest-card">Suggest a card</button></div></div>
    <div class="set-filter">${setTabs(activeFilter, "filter-set", true)}</div>
    ${collected === 0 && activeFilter !== "all" ? `<div class="empty-state"><strong>Your collection is just getting started</strong>Choose this set and finish a 25-minute focus session to reveal your first card.<br><br><button class="button button-primary button-small" data-action="choose-set" data-set="${chosenSet}">Choose ${SETS[chosenSet].name} set</button></div>` : ""}
    <div class="collection-grid">${cards.map(item => personCard(item.person, item.index, item.id, getOwned(item.id))).join("")}</div>`;
}
function renderPlanner() {
  const firstDay = new Date(state.calendarYear, state.calendarMonth, 1);
  const offset = (firstDay.getDay() + 6) % 7;
  const daysInMonth = new Date(state.calendarYear, state.calendarMonth + 1, 0).getDate();
  const prevMonthDays = new Date(state.calendarYear, state.calendarMonth, 0).getDate();
  const cells = [];
  for (let i = 0; i < 42; i++) {
    let year = state.calendarYear, month = state.calendarMonth, day;
    let other = false;
    if (i < offset) { day = prevMonthDays - offset + i + 1; month--; other = true; }
    else if (i >= offset + daysInMonth) { day = i - offset - daysInMonth + 1; month++; other = true; }
    else day = i - offset + 1;
    const cellDate = new Date(year, month, day);
    const key = dateKey(cellDate);
    const count = state.tasks.filter(task => task.date === key).length;
    cells.push(`<button class="calendar-day ${other ? "other-month" : ""} ${key === dateKey(new Date()) ? "today" : ""} ${key === state.selectedDate ? "selected" : ""}" data-action="select-date" data-date="${key}">${day}<span class="calendar-dots">${count ? "<i></i>" : ""}${count > 1 ? "<i></i>" : ""}</span></button>`);
  }
  const date = new Date(state.calendarYear, state.calendarMonth, 1);
  const monthLabel = new Intl.DateTimeFormat("en", { month: "long", year: "numeric" }).format(date);
  const selectedTasks = state.tasks.filter(task => task.date === state.selectedDate);
  view.innerHTML = `
    <div class="page-heading"><div><div class="eyebrow">MAKE ROOM FOR WHAT MATTERS</div><h1>Calendar & tasks</h1><p>A gentle plan for the things you want to get done.</p></div></div>
    <div class="planner-layout">
      <section class="panel page-panel">
        <div class="calendar-header"><strong class="calendar-month">${monthLabel}</strong><div class="calendar-nav"><button data-action="month-back" aria-label="Previous month">‹</button><button data-action="month-forward" aria-label="Next month">›</button></div></div>
        <div class="calendar-weekdays">${["M", "T", "W", "T", "F", "S", "S"].map(day => `<span>${day}</span>`).join("")}</div>
        <div class="calendar-days">${cells.join("")}</div>
        <div class="day-agenda"><h3>${prettyDate(state.selectedDate)} · ${selectedTasks.length} ${selectedTasks.length === 1 ? "task" : "tasks"}</h3>
          ${selectedTasks.length ? selectedTasks.map(task => `<div class="agenda-item"><i class="agenda-mark"></i><span>${escapeHtml(task.title)}${task.done ? " ✓" : ""}<small>${task.done ? "Completed" : "To do"}</small></span></div>`).join("") : `<div class="empty-todos">No tasks planned for this day yet.</div>`}
        </div>
      </section>
      <section class="panel">
        <div class="panel-header"><div><h2 class="panel-title">Your to-do list</h2><p class="panel-subtitle">Keep the next step small</p></div></div>
        <form class="planner-task-form" data-form="planner-task"><input name="title" maxlength="90" placeholder="What would you like to do?" aria-label="Task name" required><input type="date" name="date" value="${state.selectedDate}" aria-label="Task date" required><button class="button button-primary button-small">Add task <span>→</span></button></form>
        <div class="planner-tasks">${state.tasks.length ? state.tasks.slice().sort((a,b) => a.date.localeCompare(b.date)).map(taskRow).join("") : `<div class="empty-todos">Your list is clear. Add your first task above.</div>`}</div>
      </section>
    </div>`;
}
function badgeTile(badge, earned) {
  return `<button class="badge-tile ${earned ? "earned" : "locked"}" data-action="show-badge" data-badge="${badge.id}">
    <span class="badge-icon">${badge.icon}</span><strong>${escapeHtml(badge.title)}</strong>
    <small>${earned ? "Earned · view details" : "Locked · tap to learn more"}</small>
  </button>`;
}
function renderProfile() {
  const profile = visibleProfile();
  const filled = state.binder.filter(Boolean).length;
  const ownedTotal = Object.values(state.owned).reduce((sum, items) => sum + items.length, 0);
  const earnedBadges = BADGES.filter(badge => state.earnedBadgeIds.includes(badge.id));
  const lockedBadges = BADGES.filter(badge => !state.earnedBadgeIds.includes(badge.id));
  const badgePageCount = Math.ceil(earnedBadges.length / 3);
  achievementPage = Math.min(achievementPage, Math.max(0, badgePageCount - 1));
  const visibleEarned = earnedBadges.slice(achievementPage * 3, achievementPage * 3 + 3);
  view.innerHTML = `
    <div class="page-heading"><div><div class="eyebrow">A SPACE THAT'S ALL YOURS</div><h1>My profile</h1><p>A little corner to show off your growing collection.</p></div><button class="button button-outline button-small" data-action="open-account">${firebaseConfigured ? currentProfile ? "Edit profile" : "Sign in or create account" : "Edit profile"}</button></div>
    <section class="panel page-panel">
      <div class="profile-hero"><span class="avatar profile-avatar" id="profile-avatar">${profile?.pictureUrl ? `<img src="${escapeHtml(profile.pictureUrl)}" alt="">` : escapeHtml((profile?.firstName || "Jamie").slice(0, 1).toUpperCase())}</span><div><h2>${escapeHtml(profile?.firstName || "Jamie Parker")}</h2><p>${profile?.username ? `@${escapeHtml(profile.username)}` : "Curious collector"} · Studying one session at a time</p></div><div class="profile-stats"><div class="profile-stat"><strong>${ownedTotal}</strong><small>cards collected</small></div><div class="profile-stat"><strong>${state.tokens}</strong><small>tokens saved</small></div><div class="profile-stat"><strong>${filled}/8</strong><small>binder slots</small></div></div></div>
    </section>
    <section class="panel achievements-panel">
      <div class="panel-header achievement-header"><div><h2 class="panel-title">Achievements</h2><p class="panel-subtitle">${earnedBadges.length} of ${BADGES.length} badges earned</p></div><div class="badge-carousel-controls"><span>${earnedBadges.length ? `${achievementPage + 1} / ${badgePageCount}` : "No badges yet"}</span><button data-action="badges-prev" aria-label="Previous earned badges" ${achievementPage === 0 ? "disabled" : ""}>‹</button><button data-action="badges-next" aria-label="Next earned badges" ${achievementPage >= badgePageCount - 1 ? "disabled" : ""}>›</button></div></div>
      <div class="earned-badges-row">${visibleEarned.length ? visibleEarned.map(badge => badgeTile(badge, true)).join("") : `<div class="badges-empty">Your earned badges will show up here. Every first step counts.</div>`}</div>
      <div class="locked-badges-heading"><h3>Still to unlock</h3><span>${lockedBadges.length} badges</span></div>
      <div class="locked-badges-grid">${lockedBadges.map(badge => badgeTile(badge, false)).join("") || `<div class="badges-empty">You've earned every badge. Incredible work!</div>`}</div>
    </section>
    <section class="panel binder-panel">
      <div class="panel-header binder-head"><div><h2 class="panel-title">My favorite cards</h2><p>Pick up to 8 collected cards to show off in your binder.</p></div><span class="eyebrow">THE SHOWCASE</span></div>
      <div class="binder-grid">${state.binder.map((entry, slot) => {
        if (!entry) return `<div class="binder-slot"><span class="slot-plus">＋</span><span>Empty slot ${slot + 1}</span><button data-action="fill-slot" data-slot="${slot}">Add a card</button></div>`;
        const person = getCardById(entry.set, entry.id);
        if (!person) return `<div class="binder-slot"><span>Card unavailable</span><button data-action="remove-slot" data-slot="${slot}">Remove</button></div>`;
        return `<div class="binder-slot filled"><div class="card-art card-art-image"><img class="card-image" src="${escapeHtml(person.image)}" alt="${escapeHtml(person.name)} card"></div><span class="binder-name">${escapeHtml(person.name)}</span><button data-action="remove-slot" data-slot="${slot}">Remove from binder</button></div>`;
      }).join("")}</div>
    </section>`;
}
function openBadgeDetails(badgeId) {
  const badge = BADGES.find(item => item.id === badgeId);
  if (!badge) return;
  const dialog = document.getElementById("badge-dialog");
  const earned = state.earnedBadgeIds.includes(badge.id);
  const progress = getBadgeProgress(badge);
  const percent = Math.min(100, Math.round(progress.value / badge.target * 100));
  dialog.innerHTML = `
    <button class="dialog-close" data-action="close-badge" aria-label="Close">×</button>
    <div class="badge-detail-icon ${earned ? "earned" : "locked"}">${badge.icon}</div>
    <div class="eyebrow">${earned ? "BADGE EARNED" : "BADGE IN PROGRESS"}</div>
    <h2 id="badge-dialog-title">${escapeHtml(badge.title)}</h2>
    <p>${escapeHtml(badge.description)}</p>
    <div class="badge-progress-label"><span>${earned ? "Completed" : "Your progress"}</span><strong>${escapeHtml(progress.label)}</strong></div>
    <div class="badge-progress-track"><span style="width:${percent}%"></span></div>
    <button class="button button-outline badge-dialog-done" data-action="close-badge">Close</button>`;
  dialog.showModal();
}
function addTask(title, date) {
  state.tasks.push({ id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, title: title.trim(), date, done: false });
  if (!state.tasks[state.tasks.length - 1].title) { state.tasks.pop(); return; }
  showToast("Task added to your plan.");
  render();
}
function openClassDialog() {
  if (state.classes.length >= 7) { showToast("You can add up to 7 classes."); return; }
  document.getElementById("class-dialog").showModal();
  document.getElementById("class-name").focus();
}
function drawCard() {
  const cards = state.activeSet === "all"
    ? Object.entries(SETS).flatMap(([setId, set]) => set.cards.map((person, index) => ({ set: setId, person, index })))
    : SETS[state.activeSet].cards.map((person, index) => ({ set: state.activeSet, person, index }));
  const weights = cards.map(card => state.boostedCelebrity?.set === card.set && state.boostedCelebrity.index === card.index ? 8 : 1);
  const totalWeight = weights.reduce((sum, weight) => sum + weight, 0);
  let choice = Math.random() * totalWeight;
  let selected = 0;
  for (let i = 0; i < weights.length; i++) { choice -= weights[i]; if (choice < 0) { selected = i; break; } }
  const { set: setId, person, index } = cards[selected];
  const duplicate = getOwned(setId).includes(person.id);
  let duplicateId = null;
  if (!duplicate) {
    state.owned[setId] = [...getOwned(setId), person.id];
    if (state.owned[setId].length >= SETS[setId].cards.length) awardBadge(`set-${setId}`);
  } else {
    duplicateId = `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
    state.duplicates.push({ id: duplicateId, set: setId, cardId: person.id });
  }
  if (state.boostedCelebrity?.set === setId) state.boostedCelebrity = null;
  return { set: setId, index, duplicate, duplicateId, status: duplicate ? "pending" : null };
}
function renderSessionDialog() {
  const dialog = document.getElementById("session-dialog");
  if (!state.sessionComplete) {
    if (dialog.open) dialog.close();
    return;
  }
  const nextMinutes = Math.ceil((1500 - state.cardProgressSeconds) / 60);
  const drops = state.pendingDrops.map(drop => {
    const person = getPerson(drop.set, drop.index);
    if (!person) return "";
    const duplicateActions = drop.duplicate
      ? `<div class="drop-duplicate-actions">${drop.status === "exchanged" ? `<span>Exchanged for 10 tokens</span>` : drop.status === "kept" ? `<span>Duplicate kept</span>` : `<button class="button button-outline button-small" data-action="keep-duplicate" data-drop-id="${drop.duplicateId}">Keep duplicate</button><button class="button button-light button-small" data-action="exchange-duplicate" data-duplicate-id="${drop.duplicateId}">Exchange · 10 tokens</button>`}</div>`
      : "";
    return `<article class="drop-card"><img class="drop-card-image" src="${escapeHtml(person.image)}" alt="${escapeHtml(person.name)} card"><div class="drop-card-copy"><span class="drop-category">${escapeHtml(SETS[drop.set].name)}</span><strong>${escapeHtml(person.name)}</strong><small>${escapeHtml(person.description)}${drop.duplicate ? " · Duplicate" : ""}</small>${duplicateActions}</div></article>`;
  }).join("");
  const result = state.pendingDrops.length
    ? `<div class="drop-results">${drops}</div><p class="session-next-drop">${nextMinutes} more focused minutes until your next drop.</p>`
    : `<div class="no-drop-result"><span>✦</span><strong>Session complete!</strong><p>You have ${Math.floor(state.cardProgressSeconds / 60)} focused minutes carried over. ${nextMinutes} more minutes until your next card.</p></div>`;
  dialog.innerHTML = `
    <div class="eyebrow">NICE WORK SHOWING UP</div>
    <h2 id="session-dialog-title">${state.pendingDrops.length > 1 ? `${state.pendingDrops.length} cards dropped!` : state.pendingDrops.length ? "A new card is yours!" : "Focus session complete"}</h2>
    ${result}
    <div class="session-dialog-actions"><button class="button button-outline" data-action="restart-focus">Start another focus session</button><button class="button button-primary" data-action="take-break">Take a 5-minute break <span>→</span></button></div>`;
  if (!dialog.open) dialog.showModal();
}
function tickTimer() {
  if (!state.timerRunning) return;
  state.timerSeconds--;
  if (state.timerMode === "focus") {
    state.focusSeconds++;
    state.cardProgressSeconds++;
    const today = dateKey(new Date());
    state.dailyFocusSeconds[today] = (state.dailyFocusSeconds[today] || 0) + 1;
    if (state.focusSeconds >= 300) {
      state.focusSeconds -= 300;
      state.tokens++;
      showToast("You earned a focus token! ✦");
    }
  }
  if (state.timerSeconds <= 0) {
    state.timerSeconds = 0;
    state.timerRunning = false;
    if (state.timerMode === "break") {
      state.timerMode = "focus";
      state.timerSeconds = state.focusDurationSeconds;
      render();
      showToast("Break's over. Your next focus session is ready.");
      return;
    }
    state.pendingDrops = [];
    const dropCount = Math.floor(state.cardProgressSeconds / 1500);
    state.cardProgressSeconds %= 1500;
    for (let i = 0; i < dropCount; i++) state.pendingDrops.push(drawCard());
    state.completedFocusSessions++;
    awardBadge("first-session");
    if (dropCount > 0) {
      state.totalCardDrops += dropCount;
      awardBadge("first-card");
      const today = dateKey(new Date());
      if (state.dailyFocusSeconds[today] >= 1500 && !state.qualifiedStudyDays.includes(today)) {
        state.qualifiedStudyDays.push(today);
        const streak = getCurrentStudyStreak();
        for (const badge of BADGES) {
          if (badge.kind === "streak" && streak >= badge.target) awardBadge(badge.id);
        }
      }
    }
    state.sessionComplete = true;
    render();
    return;
  }
  updateTimerDisplay();
  if (state.timerSeconds % 10 === 0) save();
}
function updateTimerDisplay() {
  if (state.view !== "dashboard") return;
  const time = view.querySelector(".timer-time");
  const ring = view.querySelector(".timer-ring");
  if (!time || !ring) return;
  time.textContent = `${String(Math.floor(state.timerSeconds / 60)).padStart(2, "0")}:${String(state.timerSeconds % 60).padStart(2, "0")}`;
  const timerDuration = state.timerMode === "break" ? 300 : state.focusDurationSeconds;
  ring.style.setProperty("--progress", `${Math.round((timerDuration - state.timerSeconds) / timerDuration * 360)}deg`);
  const label = view.querySelector(".timer-label");
  if (label) label.textContent = state.timerMode === "break" ? "TAKE A BREATHER" : "YOU'VE GOT THIS";
  const h3 = view.querySelector(".timer-info h3");
  if (h3) h3.textContent = state.timerMode === "break" ? "Your 5-minute break." : "You're in your focus zone.";
  const tokenProgress = view.querySelector(".timer-foot strong");
  if (tokenProgress) tokenProgress.textContent = `${Math.floor(state.focusSeconds / 60)}/5 min to next token`;
  const dropProgress = view.querySelector(".drop-progress");
  if (dropProgress) {
    const progressToNextDrop = state.cardProgressSeconds % 1500;
    const waitingDrops = Math.floor(state.cardProgressSeconds / 1500);
    const minutes = Math.ceil((1500 - progressToNextDrop) / 60);
    dropProgress.querySelector(".drop-progress-copy span:first-child").innerHTML = `<strong>${waitingDrops ? `${waitingDrops} card${waitingDrops === 1 ? "" : "s"} ready at session end` : "Next card drop"}</strong> · ${minutes} min to go`;
    dropProgress.querySelector(".drop-progress-copy span:last-child").textContent = `${Math.floor(progressToNextDrop / 60)} / 25 min`;
    dropProgress.querySelector(".drop-progress-track span").style.width = `${Math.round(progressToNextDrop / 1500 * 100)}%`;
  }
  document.getElementById("token-count").textContent = state.tokens;
}
function boostCard(setId, index) {
  if (state.tokens < 3) { showToast("You need 3 tokens to boost a card."); return; }
  const person = getPerson(setId, index);
  if (!person) return;
  if (!window.confirm(`Spend 3 tokens to make ${person.name} 8× more likely on your next ${SETS[setId].name} pull?`)) return;
  state.tokens -= 3;
  state.boostedCelebrity = { set: setId, index };
  state.activeSet = setId;
  showToast(`${person.name} boosted for your next pull!`);
  render();
}
function fillBinder(slot) {
  const ownedCards = Object.entries(state.owned).flatMap(([setId, ids]) => ids.map(id => ({ set: setId, id })));
  if (!ownedCards.length) { showToast("Collect a card before adding it to your binder."); return; }
  const options = ownedCards.map((card, i) => `${i + 1}. ${getCardById(card.set, card.id).name} (${SETS[card.set].name})`);
  const selected = Number(window.prompt(`Choose a card for binder slot ${Number(slot) + 1}:\n${options.join("\n")}\n\nEnter a number:`));
  if (!Number.isInteger(selected) || selected < 1 || selected > ownedCards.length) return;
  state.binder[slot] = ownedCards[selected - 1];
  render();
}
function keepDuplicate(dropId) {
  const drop = state.pendingDrops.find(item => item.duplicateId === dropId && item.status === "pending");
  if (!drop) return;
  drop.status = "kept";
  render();
}
function exchangeDuplicate(duplicateId) {
  const duplicateIndex = state.duplicates.findIndex(copy => copy.id === duplicateId);
  if (duplicateIndex < 0) { showToast("That duplicate is no longer available."); return; }
  state.duplicates.splice(duplicateIndex, 1);
  const drop = state.pendingDrops.find(item => item.duplicateId === duplicateId);
  if (drop) drop.status = "exchanged";
  state.tokens += 10;
  render();
  showToast("Duplicate exchanged for 10 tokens. ✦");
}
function openSuggestionDialog() {
  renderSuggestionDialog();
  document.getElementById("suggestion-dialog").showModal();
}
function renderSuggestionDialog() {
  const dialog = document.getElementById("suggestion-dialog");
  if (!dialog) return;
  const closeButton = `<button type="button" class="dialog-close" data-action="close-suggestion" aria-label="Close">×</button>`;
  if (!firebaseConfigured || !firebaseAuth || !firestore || !storage) {
    dialog.innerHTML = `${closeButton}<div class="eyebrow">HELP GROW THE COLLECTION</div><h2 id="suggestion-dialog-title">Firebase setup needed</h2><p>${escapeHtml(firebaseSetupError || "Configure Firebase in frontend/firebase-config.js and deploy the security rules to enable shared suggestions.")}</p>`;
    return;
  }
  if (currentUser && !authReady) {
    dialog.innerHTML = `${closeButton}<div class="eyebrow">SHARED CARD SUGGESTIONS</div><h2 id="suggestion-dialog-title">Loading account</h2><p>Checking your account details…</p>`;
    return;
  }
  if (currentUser && !currentProfile) {
    dialog.innerHTML = `${closeButton}<div class="eyebrow">FINISH ACCOUNT SETUP</div><h2 id="suggestion-dialog-title">Complete your profile first</h2><p>Add your name and username to continue.</p><button class="button button-primary button-small" data-action="open-account">Complete profile</button>`;
    return;
  }
  if (!currentUser) {
    const signingIn = authMode === "signin";
    dialog.innerHTML = `${closeButton}<div class="eyebrow">SHARED CARD SUGGESTIONS</div><h2 id="suggestion-dialog-title">${signingIn ? "Sign in to suggest a card" : "Create your account"}</h2><p>Use a verified email address to submit a card idea to the shared collection.</p>
      <form id="auth-form" data-auth-mode="${signingIn ? "signin" : "signup"}">
        <label for="auth-email">Email address</label><input id="auth-email" name="email" type="email" autocomplete="email" maxlength="254" required>
        <label for="auth-password">Password</label><input id="auth-password" name="password" type="password" autocomplete="${signingIn ? "current-password" : "new-password"}" minlength="6" required>
        <button class="button button-primary dialog-submit" type="submit">${signingIn ? "Sign in" : "Create account"} <span>→</span></button>
      </form>
      <div class="auth-dialog-links"><button class="text-link" type="button" data-action="toggle-auth-mode">${signingIn ? "Create an account" : "Already have an account? Sign in"}</button>${signingIn ? `<button class="text-link" type="button" data-action="reset-password">Forgot password?</button>` : ""}</div>`;
    return;
  }
  if (!currentUser.emailVerified) {
    dialog.innerHTML = `${closeButton}<div class="eyebrow">VERIFY YOUR EMAIL</div><h2 id="suggestion-dialog-title">Check your inbox</h2><p>We sent a verification link to ${escapeHtml(currentUser.email)}. Verify your email before submitting a suggestion.</p><div class="auth-dialog-links"><button class="button button-primary button-small" data-action="refresh-user">I've verified my email</button><button class="text-link" data-action="send-verification">Resend verification</button><button class="text-link" data-action="sign-out">Sign out</button></div>`;
    return;
  }
  dialog.innerHTML = `${closeButton}<div class="eyebrow">HELP GROW THE COLLECTION</div><h2 id="suggestion-dialog-title">Suggest a new card</h2><p>Suggestions are shared with the Celestudy team for review. They won't enter card drops automatically.</p>
    <div class="suggestion-user">Signed in as ${escapeHtml(currentUser.email)} <button class="text-link" data-action="sign-out">Sign out</button></div>
    <form id="suggestion-form">
      <label for="suggestion-set">Card set</label><select id="suggestion-set" name="setId" required>${Object.entries(SETS).map(([id, set]) => `<option value="${id}">${escapeHtml(set.name)}</option>`).join("")}</select>
      <label for="suggestion-name">Celebrity name</label><input id="suggestion-name" name="name" maxlength="80" required>
      <div id="suggestion-group-field" hidden><label for="suggestion-group">K-pop group</label><input id="suggestion-group" name="group" maxlength="60"></div>
      <label for="suggestion-image">Card image (3:4 ratio)</label><input id="suggestion-image" name="image" type="file" accept="image/jpeg,image/png,image/webp" required>
      <small class="suggestion-help">JPEG, PNG, or WebP · 3:4 portrait · max 5 MB</small>
      <button class="button button-primary dialog-submit" type="submit">Submit suggestion <span>→</span></button>
    </form>`;
  updateSuggestionGroupField();
}
function setAvatar(element, name, pictureUrl) {
  if (!element) return;
  element.innerHTML = pictureUrl
    ? `<img src="${escapeHtml(pictureUrl)}" alt="">`
    : escapeHtml((String(name || "G").trim()[0] || "G").toUpperCase());
}
function openAccountDialog() {
  renderAccountDialog();
  const dialog = document.getElementById("account-dialog");
  if (!dialog.open) dialog.showModal();
}
function renderAccountDialog() {
  const dialog = document.getElementById("account-dialog");
  if (!dialog) return;
  const closeButton = `<button type="button" class="dialog-close" data-action="close-account" aria-label="Close">×</button>`;
  if (!firebaseConfigured) {
    dialog.innerHTML = `${closeButton}<div class="eyebrow">YOUR PROFILE</div><h2 id="account-dialog-title">Edit your profile</h2><p>Your name and picture are saved in this browser. They’ll be here when you come back on this device.</p>
      <form id="profile-form" data-profile-mode="local">
        <label for="profile-first-name">Name</label><input id="profile-first-name" name="firstName" maxlength="40" autocomplete="name" value="${escapeHtml(localProfile?.firstName || "")}" required>
        <label for="profile-picture">Profile picture</label><input id="profile-picture" name="picture" type="file" accept="image/jpeg,image/png,image/webp">
        <small class="suggestion-help">JPEG, PNG, or WebP · max 5 MB</small>
        ${localProfile?.pictureUrl ? `<label class="remove-picture-option"><input name="removePicture" type="checkbox" value="yes"> Remove current profile picture</label>` : ""}
        <button class="button button-primary dialog-submit" type="submit">Save changes <span>→</span></button>
      </form>`;
    return;
  }
  if (!firebaseAuth || !firestore || !storage) {
    dialog.innerHTML = `${closeButton}<div class="eyebrow">YOUR ACCOUNT</div><h2 id="account-dialog-title">Firebase setup needed</h2><p>${escapeHtml(firebaseSetupError || "Configure Firebase in frontend/firebase-config.js to create an account and sync your collection.")}</p>`;
    return;
  }
  if (!authReady) {
    dialog.innerHTML = `${closeButton}<div class="eyebrow">YOUR ACCOUNT</div><h2 id="account-dialog-title">Loading account</h2><p>Checking your saved profile and collection…</p>`;
    return;
  }
  if (authLoadError) {
    dialog.innerHTML = `${closeButton}<div class="eyebrow">YOUR ACCOUNT</div><h2 id="account-dialog-title">Account data unavailable</h2><p>${escapeHtml(authLoadError)}</p><div class="auth-dialog-links"><button class="button button-primary button-small" data-action="retry-account-load">Retry</button>${currentUser ? `<button class="text-link" data-action="sign-out">Sign out</button>` : ""}</div>`;
    return;
  }
  if (!currentUser) {
    const signingIn = accountMode === "signin";
    dialog.innerHTML = `${closeButton}<div class="eyebrow">YOUR ACCOUNT</div><h2 id="account-dialog-title">${signingIn ? "Sign in" : "Create your account"}</h2><p>${signingIn ? "Sign in to load your saved collection and badges." : "First, create your account with an email and password."}</p>
      <form id="account-auth-form" data-auth-mode="${signingIn ? "signin" : "signup"}">
        <label for="account-email">Email address</label><input id="account-email" name="email" type="email" autocomplete="email" maxlength="254" required>
        <label for="account-password">Password</label><input id="account-password" name="password" type="password" autocomplete="${signingIn ? "current-password" : "new-password"}" minlength="6" required>
        <button class="button button-primary dialog-submit" type="submit">${signingIn ? "Sign in" : "Continue"} <span>→</span></button>
      </form>
      <div class="auth-dialog-links"><button class="text-link" type="button" data-action="toggle-account-mode">${signingIn ? "Create an account" : "Already have an account? Sign in"}</button>${signingIn ? `<button class="text-link" type="button" data-action="reset-account-password">Forgot password?</button>` : ""}</div>`;
    return;
  }
  if (!currentProfile) {
    dialog.innerHTML = `${closeButton}<div class="eyebrow">ONE LAST STEP</div><h2 id="account-dialog-title">Set up your profile</h2><p>Your collection will be saved to ${escapeHtml(currentUser.email)}. A profile picture is optional.</p>
      <form id="profile-form" data-profile-mode="setup">
        <label for="profile-first-name">Name</label><input id="profile-first-name" name="firstName" maxlength="40" autocomplete="name" required>
        <label for="profile-username">Username</label><input id="profile-username" name="username" maxlength="20" minlength="3" pattern="[A-Za-z0-9_]{3,20}" autocomplete="username" required>
        <small class="suggestion-help">3–20 letters, numbers, or underscores. Usernames are unique and can't be changed later.</small>
        <label for="profile-picture">Profile picture (optional)</label><input id="profile-picture" name="picture" type="file" accept="image/jpeg,image/png,image/webp">
        <small class="suggestion-help">JPEG, PNG, or WebP · max 5 MB</small>
        <button class="button button-primary dialog-submit" type="submit">Save profile <span>→</span></button>
      </form>
      <div class="auth-dialog-links"><button class="text-link" type="button" data-action="sign-out">Sign out</button></div>`;
    return;
  }
  dialog.innerHTML = `${closeButton}<div class="eyebrow">YOUR ACCOUNT</div><h2 id="account-dialog-title">Edit your profile</h2><p>Your progress is saved to your account when you make changes.</p>
    <form id="profile-form" data-profile-mode="edit">
      <label for="profile-first-name">Name</label><input id="profile-first-name" name="firstName" maxlength="40" autocomplete="name" value="${escapeHtml(currentProfile.firstName)}" required>
      <label for="profile-username">Username</label><input id="profile-username" value="${escapeHtml(currentProfile.username)}" readonly>
      <label for="profile-picture">Profile picture</label><input id="profile-picture" name="picture" type="file" accept="image/jpeg,image/png,image/webp">
      <small class="suggestion-help">JPEG, PNG, or WebP · max 5 MB</small>
      ${currentProfile.picturePath ? `<label class="remove-picture-option"><input name="removePicture" type="checkbox" value="yes"> Remove current profile picture</label>` : ""}
      <button class="button button-primary dialog-submit" type="submit">Save changes <span>→</span></button>
    </form>
    <div class="auth-dialog-links"><button class="text-link" type="button" data-action="sign-out">Sign out</button></div>`;
}
function authErrorMessage(error) {
  const messages = {
    "auth/email-already-in-use": "An account already uses that email. Try signing in.",
    "auth/invalid-email": "Enter a valid email address.",
    "auth/invalid-credential": "The email or password is incorrect.",
    "auth/weak-password": "Choose a password with at least 6 characters.",
    "auth/too-many-requests": "Too many attempts. Wait a bit and try again."
  };
  return messages[error.code] || "Could not complete the account action. Check your details and try again.";
}
async function createEmailAccount(email, password) {
  pendingSignupState = cloneState(state);
  pendingSignupUid = null;
  signupInProgress = true;
  let credential;
  try {
    credential = await firebaseAuth.createUserWithEmailAndPassword(email, password);
  } catch (error) {
    signupInProgress = false;
    pendingSignupState = null;
    pendingSignupUid = null;
    throw error;
  }
  signupInProgress = false;
  pendingSignupUid = credential.user.uid;
  try {
    localStorage.setItem(pendingSignupKey(credential.user.uid), JSON.stringify(pendingSignupState));
  } catch (error) {
    console.error("Could not temporarily save the new account's guest progress.", error);
  }
  try {
    await credential.user.sendEmailVerification();
    showToast("Account created. You can verify your email to submit card suggestions.");
  } catch (error) {
    console.error("Could not send the account verification email.", error);
    showToast("Account created, but the verification email could not be sent.");
  }
}
async function profilePictureDataUrl(file) {
  const image = await createImageBitmap(file);
  try {
    const canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 256;
    const size = Math.min(image.width, image.height);
    const left = (image.width - size) / 2;
    const top = (image.height - size) / 2;
    canvas.getContext("2d").drawImage(image, left, top, size, size, 0, 0, 256, 256);
    return canvas.toDataURL("image/webp", 0.82);
  } finally {
    image.close();
  }
}
async function saveLocalProfile(form) {
  const data = new FormData(form);
  const firstName = String(data.get("firstName") || "").trim();
  const picture = data.get("picture");
  const hasPicture = picture instanceof File && picture.size > 0;
  if (!firstName || firstName.length > 40) { showToast("Enter a name up to 40 characters."); return; }
  if (hasPicture && (!["image/jpeg", "image/png", "image/webp"].includes(picture.type) || picture.size > 5 * 1024 * 1024)) {
    showToast("Choose a JPEG, PNG, or WebP profile picture smaller than 5 MB.");
    return;
  }
  const submitButton = form.querySelector('button[type="submit"]');
  submitButton.disabled = true;
  try {
    const pictureUrl = hasPicture
      ? await profilePictureDataUrl(picture)
      : data.get("removePicture") === "yes" ? "" : localProfile?.pictureUrl || "";
    const nextProfile = { firstName, pictureUrl };
    localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(nextProfile));
    localProfile = nextProfile;
    render();
    document.getElementById("account-dialog").close();
    showToast("Profile saved in this browser.");
  } catch (error) {
    console.error("Could not save the local profile.", error);
    showToast("Could not save your profile in this browser. Check available browser storage and try again.");
  } finally {
    if (submitButton.isConnected) submitButton.disabled = false;
  }
}
async function saveProfile(form) {
  if (form.dataset.profileMode === "local") {
    await saveLocalProfile(form);
    return;
  }
  if (!currentUser) return;
  const user = currentUser;
  const data = new FormData(form);
  const firstName = String(data.get("firstName") || "").trim();
  const isSetup = form.dataset.profileMode === "setup";
  const username = isSetup ? String(data.get("username") || "").trim().toLowerCase() : currentProfile.username;
  const usernameLower = username;
  const picture = data.get("picture");
  const hasPicture = picture instanceof File && picture.size > 0;
  if (!firstName || firstName.length > 40) { showToast("Enter a first name up to 40 characters."); return; }
  if (isSetup && !/^[A-Za-z0-9_]{3,20}$/.test(username)) { showToast("Use a username with 3–20 letters, numbers, or underscores."); return; }
  if (hasPicture && (!["image/jpeg", "image/png", "image/webp"].includes(picture.type) || picture.size > 5 * 1024 * 1024)) {
    showToast("Choose a JPEG, PNG, or WebP profile picture smaller than 5 MB.");
    return;
  }
  const submitButton = form.querySelector('button[type="submit"]');
  submitButton.disabled = true;
  profileSaveInProgress = true;
  let uploadedPath = "";
  const previousPicturePath = currentProfile?.picturePath || "";
  const removePicture = !isSetup && data.get("removePicture") === "yes";
  let picturePath = removePicture ? "" : previousPicturePath;
  try {
    if (hasPicture) {
      const extension = picture.type === "image/png" ? "png" : picture.type === "image/webp" ? "webp" : "jpg";
      uploadedPath = `profiles/${user.uid}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${extension}`;
      await storage.ref(uploadedPath).put(picture, { contentType: picture.type });
      picturePath = uploadedPath;
    }
    if (currentUser?.uid !== user.uid) throw new Error("The account changed before the profile could be saved.");
    const pictureUrl = picturePath
      ? picturePath === previousPicturePath ? currentProfile.pictureUrl : await storage.ref(picturePath).getDownloadURL()
      : "";
    const profileRef = firestore.collection("users").doc(user.uid);
    if (isSetup) {
      const usernameRef = firestore.collection("usernames").doc(usernameLower);
      await firestore.runTransaction(async transaction => {
        const usernameSnapshot = await transaction.get(usernameRef);
        if (usernameSnapshot.exists) {
          const error = new Error("Username already taken.");
          error.code = "profile/username-taken";
          throw error;
        }
        transaction.set(usernameRef, { uid: user.uid, usernameLower });
        transaction.set(profileRef, {
          uid: user.uid,
          firstName,
          username,
          usernameLower,
          picturePath,
          createdAt: firebase.firestore.FieldValue.serverTimestamp(),
          updatedAt: firebase.firestore.FieldValue.serverTimestamp()
        });
      });
    } else {
      await profileRef.update({
        firstName,
        picturePath,
        updatedAt: firebase.firestore.FieldValue.serverTimestamp()
      });
    }
    const importedState = isSetup && pendingSignupState ? restoreState(pendingSignupState) : null;
    currentProfile = {
      ...(currentProfile || {}),
      uid: user.uid,
      firstName,
      username,
      usernameLower,
      picturePath,
      pictureUrl
    };
    if (isSetup) {
      state = importedState || loadState(accountStateKey(user.uid));
      try { localStorage.removeItem(pendingSignupKey(user.uid)); }
      catch (error) { console.warn("Could not clear the pending sign-up progress.", error); }
      pendingSignupState = null;
      pendingSignupUid = null;
    }
    authLoadError = "";
    authReady = true;
    render();
    document.getElementById("account-dialog").close();
    showToast("Profile saved. Your account collection is ready.");
    if (previousPicturePath && previousPicturePath !== picturePath) {
      try { await storage.ref(previousPicturePath).delete(); }
      catch (error) {
        console.error("Could not remove the previous profile picture.", error);
        showToast("Profile saved, but the old picture couldn't be removed.");
      }
    }
  } catch (error) {
    console.error("Could not save the account profile.", error);
    if (uploadedPath) {
      try { await storage.ref(uploadedPath).delete(); }
      catch (cleanupError) { console.error("Could not remove the failed profile picture upload.", cleanupError); }
    }
    showToast(error.code === "profile/username-taken" ? "That username is already taken." : "Could not save your profile. Please try again.");
  } finally {
    profileSaveInProgress = false;
    if (submitButton.isConnected) submitButton.disabled = false;
  }
}
function updateSuggestionGroupField() {
  const setSelect = document.getElementById("suggestion-set");
  const groupField = document.getElementById("suggestion-group-field");
  const groupInput = document.getElementById("suggestion-group");
  if (!setSelect || !groupField || !groupInput) return;
  const isKpop = setSelect.value === "kpop";
  groupField.hidden = !isKpop;
  groupInput.required = isKpop;
}
async function submitSuggestion(form) {
  if (!currentUser || !currentUser.emailVerified) { showToast("Verify your email before submitting a suggestion."); return; }
  const data = new FormData(form);
  const setId = String(data.get("setId") || "");
  const name = String(data.get("name") || "").trim();
  const group = setId === "kpop" ? String(data.get("group") || "").trim() : "";
  const file = data.get("image");
  if (!Object.hasOwn(SETS, setId) || name.length < 2 || name.length > 80 || (setId === "kpop" && (group.length < 2 || group.length > 60))) {
    showToast("Enter a celebrity name and the required set details.");
    return;
  }
  if (!(file instanceof File) || !["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 5 * 1024 * 1024) {
    showToast("Choose a JPEG, PNG, or WebP image smaller than 5 MB.");
    return;
  }
  let bitmap;
  try {
    bitmap = await createImageBitmap(file);
    if (Math.abs(bitmap.width / bitmap.height - 0.75) > 0.005) {
      showToast("The image must have a 3:4 portrait ratio.");
      return;
    }
  } catch (error) {
    console.error("Could not read the suggested card image.", error);
    showToast("This image could not be opened. Try another image.");
    return;
  } finally {
    if (bitmap) bitmap.close();
  }
  const submitButton = form.querySelector('button[type="submit"]');
  submitButton.disabled = true;
  const extension = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
  const suggestionId = `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
  const imagePath = `suggestions/${currentUser.uid}/${suggestionId}.${extension}`;
  try {
    await storage.ref(imagePath).put(file, { contentType: file.type });
    await firestore.collection("suggestions").doc(suggestionId).set({
      uid: currentUser.uid,
      setId,
      name,
      group,
      imagePath,
      createdAt: firebase.firestore.FieldValue.serverTimestamp()
    });
    document.getElementById("suggestion-dialog").close();
    showToast("Your card suggestion was submitted for review.");
  } catch (error) {
    console.error("Could not submit the card suggestion.", error);
    try {
      await storage.ref(imagePath).delete();
    } catch (cleanupError) {
      console.error("Could not remove the failed suggestion image upload.", cleanupError);
    }
    showToast("The suggestion couldn't be submitted. Please try again.");
  } finally {
    if (submitButton.isConnected) submitButton.disabled = false;
  }
}
document.addEventListener("click", event => {
  const nav = event.target.closest("[data-view-link]");
  if (nav) {
    state.view = nav.dataset.viewLink;
    document.querySelector(".sidebar").classList.remove("open");
    render();
    return;
  }
  const button = event.target.closest("[data-action]");
  if (!button) return;
  const { action, set, index, id, date, slot, badge } = button.dataset;
  if (action === "add-class") openClassDialog();
  else if (action === "choose-set") { state.activeSet = set; render(); showToast(`${set === "all" ? "All sets" : SETS[set].name} selected for card drops.`); }
  else if (action === "filter-set") { activeFilter = set; renderCollection(); }
  else if (action === "start-timer") {
    state.timerMode = "focus";
    if (state.timerSeconds <= 0) state.timerSeconds = state.focusDurationSeconds;
    state.sessionComplete = false;
    state.timerRunning = true;
    render();
  }
  else if (action === "pause-timer") { state.timerRunning = false; render(); }
  else if (action === "reset-timer") { state.timerRunning = false; state.timerMode = "focus"; state.timerSeconds = state.focusDurationSeconds; render(); }
  else if (action === "set-duration") {
    const input = document.getElementById("focus-minutes");
    const minutes = Number(input.value);
    if (!Number.isInteger(minutes) || minutes < 1 || minutes > 180) { showToast("Choose a focus length between 1 and 180 minutes."); return; }
    state.focusDurationSeconds = minutes * 60;
    state.timerSeconds = state.focusDurationSeconds;
    render();
    showToast(`Focus timer set to ${minutes} minutes.`);
  }
  else if (action === "take-break") {
    document.getElementById("session-dialog").close();
    state.sessionComplete = false;
    state.pendingDrops = [];
    state.timerMode = "break";
    state.timerSeconds = 300;
    state.timerRunning = true;
    render();
  }
  else if (action === "restart-focus") {
    document.getElementById("session-dialog").close();
    state.sessionComplete = false;
    state.pendingDrops = [];
    state.timerMode = "focus";
    state.timerSeconds = state.focusDurationSeconds;
    state.timerRunning = true;
    render();
  }
  else if (action === "resume-break") { state.timerMode = "break"; state.timerRunning = true; render(); }
  else if (action === "skip-break") { state.timerMode = "focus"; state.timerRunning = false; state.timerSeconds = state.focusDurationSeconds; render(); }
  else if (action === "show-badge") openBadgeDetails(badge);
  else if (action === "close-badge") document.getElementById("badge-dialog").close();
  else if (action === "badges-prev") { achievementPage = Math.max(0, achievementPage - 1); renderProfile(); }
  else if (action === "badges-next") { achievementPage++; renderProfile(); }
  else if (action === "toggle-menu") document.querySelector(".sidebar").classList.toggle("open");
  else if (action === "boost") boostCard(set, Number(index));
  else if (action === "open-account") openAccountDialog();
  else if (action === "close-account") document.getElementById("account-dialog").close();
  else if (action === "toggle-account-mode") { accountMode = accountMode === "signin" ? "signup" : "signin"; renderAccountDialog(); }
  else if (action === "retry-account-load") {
    if (currentUser) handleAuthStateChange(currentUser);
    else { authLoadError = ""; render(); }
  }
  else if (action === "reset-account-password") {
    const email = document.getElementById("account-email").value.trim();
    if (!email) { showToast("Enter your email address first."); return; }
    firebaseAuth.sendPasswordResetEmail(email).then(() => showToast("Password reset email sent.")).catch(error => { console.error("Could not send password reset email.", error); showToast("Could not send a reset email. Check the email and try again."); });
  }
  else if (action === "suggest-card") openSuggestionDialog();
  else if (action === "close-suggestion") document.getElementById("suggestion-dialog").close();
  else if (action === "toggle-auth-mode") { authMode = authMode === "signin" ? "signup" : "signin"; renderSuggestionDialog(); }
  else if (action === "send-verification") {
    currentUser.sendEmailVerification().then(() => showToast("A new verification email has been sent.")).catch(error => { console.error("Could not send verification email.", error); showToast("Could not send the verification email. Please try again."); });
  }
  else if (action === "refresh-user") {
    currentUser.reload().then(() => currentUser.getIdToken(true)).then(() => { currentUser = firebaseAuth.currentUser; renderSuggestionDialog(); }).catch(error => { console.error("Could not refresh the account status.", error); showToast("Could not check verification status. Please try again."); });
  }
  else if (action === "sign-out") signOutAccount();
  else if (action === "reset-password") {
    const email = document.getElementById("auth-email").value.trim();
    if (!email) { showToast("Enter your email address first."); return; }
    firebaseAuth.sendPasswordResetEmail(email).then(() => showToast("Password reset email sent.")).catch(error => { console.error("Could not send password reset email.", error); showToast("Could not send a reset email. Check the address and try again."); });
  }
  else if (action === "keep-duplicate") keepDuplicate(button.dataset.dropId);
  else if (action === "exchange-duplicate") exchangeDuplicate(button.dataset.duplicateId);
  else if (action === "month-back" || action === "month-forward") {
    const shift = action === "month-back" ? -1 : 1;
    const month = new Date(state.calendarYear, state.calendarMonth + shift, 1);
    state.calendarMonth = month.getMonth(); state.calendarYear = month.getFullYear(); render();
  } else if (action === "select-date") { state.selectedDate = date; render(); }
  else if (action === "fill-slot") fillBinder(Number(slot));
  else if (action === "remove-slot") { state.binder[Number(slot)] = null; render(); }
  else if (action === "close-dialog") document.getElementById("class-dialog").close();
});
document.addEventListener("change", event => {
  if (event.target.matches('[data-action="toggle-task"]')) {
    const task = state.tasks.find(item => item.id === event.target.dataset.id);
    if (task) task.done = event.target.checked;
    render();
  }
});
document.addEventListener("change", event => {
  if (event.target.matches("#suggestion-set")) updateSuggestionGroupField();
});
document.addEventListener("submit", async event => {
  const form = event.target;
  if (form.matches("#account-auth-form")) {
    event.preventDefault();
    const data = new FormData(form);
    const email = String(data.get("email") || "").trim();
    const password = String(data.get("password") || "");
    try {
      if (form.dataset.authMode === "signup") await createEmailAccount(email, password);
      else {
        await firebaseAuth.signInWithEmailAndPassword(email, password);
        showToast("Signed in. Loading your saved collection…");
      }
    } catch (error) {
      console.error("Could not complete the account sign-in action.", error);
      showToast(authErrorMessage(error));
    }
  } else if (form.matches("#profile-form")) {
    event.preventDefault();
    await saveProfile(form);
  } else if (form.matches("#auth-form")) {
    event.preventDefault();
    const data = new FormData(form);
    const email = String(data.get("email") || "").trim();
    const password = String(data.get("password") || "");
    try {
      if (form.dataset.authMode === "signup") await createEmailAccount(email, password);
      else {
        await firebaseAuth.signInWithEmailAndPassword(email, password);
        showToast("Signed in successfully.");
      }
    } catch (error) {
      console.error("Could not complete the email sign-in action.", error);
      showToast(authErrorMessage(error));
    }
  } else if (form.matches("#suggestion-form")) {
    event.preventDefault();
    await submitSuggestion(form);
  } else if (form.matches("#class-form")) {
    event.preventDefault();
    const data = new FormData(form);
    const name = String(data.get("name") || "").trim();
    if (!name || state.classes.length >= 7) { showToast("Class name is required and you can add up to 7."); return; }
    state.classes.push({ id: `${Date.now()}`, name, color: String(data.get("color")), note: "Ready for your next study session" });
    form.reset();
    document.getElementById("class-dialog").close();
    render();
    showToast(`${name} added to your classes.`);
  } else if (form.matches('[data-form="quick-task"]')) {
    event.preventDefault();
    addTask(new FormData(form).get("title"), state.selectedDate);
  } else if (form.matches('[data-form="planner-task"]')) {
    event.preventDefault();
    const data = new FormData(form);
    addTask(data.get("title"), data.get("date"));
  }
});
render();
setInterval(tickTimer, 1000);
