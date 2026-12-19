const SETS = {
  hosts: {
    name: "TV hosts", emoji: "🎙️", people: [
      ["Oprah Winfrey", "Talk show icon", "OW", "peach", "Iconic"],
      ["Jimmy Fallon", "The Tonight Show", "JF", "blue", "Spotlight"],
      ["Ellen DeGeneres", "Comedian & host", "ED", "mint", "Spotlight"],
      ["Trevor Noah", "The Daily Show", "TN", "lilac", "Iconic"],
      ["Graham Norton", "The Graham Norton Show", "GN", "yellow", "Spotlight"],
      ["Kelly Clarkson", "The Kelly Clarkson Show", "KC", "peach", "Classic"],
      ["Conan O'Brien", "Late night legend", "CO", "blue", "Iconic"],
      ["Martha Stewart", "Lifestyle host", "MS", "mint", "Classic"]
    ]
  },
  actors: {
    name: "Actors", emoji: "🎬", people: [
      ["Zendaya", "Actor & producer", "ZE", "lilac", "Iconic"],
      ["Pedro Pascal", "The Last of Us", "PP", "peach", "Spotlight"],
      ["Viola Davis", "Award-winning actor", "VD", "mint", "Iconic"],
      ["Timothée Chalamet", "Dune", "TC", "blue", "Spotlight"],
      ["Florence Pugh", "Little Women", "FP", "yellow", "Classic"],
      ["Keanu Reeves", "The Matrix", "KR", "peach", "Iconic"],
      ["Ayo Edebiri", "The Bear", "AE", "lilac", "Spotlight"],
      ["Dev Patel", "Lion", "DP", "mint", "Classic"]
    ]
  },
  singers: {
    name: "Singers", emoji: "🎵", people: [
      ["Taylor Swift", "Singer-songwriter", "TS", "peach", "Iconic"],
      ["Beyoncé", "Singer & performer", "BY", "yellow", "Iconic"],
      ["Billie Eilish", "Singer-songwriter", "BE", "mint", "Spotlight"],
      ["Harry Styles", "Singer & actor", "HS", "blue", "Spotlight"],
      ["Adele", "Singer-songwriter", "AD", "lilac", "Classic"],
      ["Bruno Mars", "Singer & producer", "BM", "peach", "Iconic"],
      ["Dua Lipa", "Singer-songwriter", "DL", "mint", "Spotlight"],
      ["Lizzo", "Singer & rapper", "LZ", "yellow", "Classic"]
    ]
  },
  kpop: {
    name: "K-pop", emoji: "💿", people: [
      ["Jungkook", "BTS", "JK", "lilac", "Iconic"],
      ["Jisoo", "BLACKPINK", "JS", "peach", "Spotlight"],
      ["Felix", "Stray Kids", "FX", "blue", "Iconic"],
      ["Wonyoung", "IVE", "WY", "mint", "Spotlight"],
      ["S.Coups", "SEVENTEEN", "SC", "yellow", "Classic"],
      ["Sana", "TWICE", "SA", "peach", "Iconic"],
      ["Karina", "aespa", "KA", "lilac", "Spotlight"],
      ["Taeyang", "BIGBANG", "TY", "blue", "Classic"]
    ]
  }
};
const COLOR_CLASS = { lilac: "color-lilac", peach: "color-peach", mint: "color-mint", blue: "color-blue", yellow: "color-yellow" };
const STORE_KEY = "study-club-v1";
const freshState = () => ({
  view: "dashboard", activeSet: "kpop", owned: {}, classes: [], tasks: [],
  tokens: 0, tokenRemainder: 0, focusSeconds: 0, timerSeconds: 1500, timerRunning: false,
  boostedCelebrity: null, calendarMonth: new Date().getMonth(), calendarYear: new Date().getFullYear(),
  selectedDate: dateKey(new Date()), binder: Array(8).fill(null)
});
function dateKey(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}
function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORE_KEY));
    if (!saved) return freshState();
    return { ...freshState(), ...saved, timerRunning: false, binder: Array.isArray(saved.binder) ? saved.binder.slice(0, 8) : Array(8).fill(null) };
  } catch (error) {
    console.warn("Could not load saved study data.", error);
    return freshState();
  }
}
let state = loadState();
let activeFilter = "all";
let toastTimeout;
const view = document.getElementById("view");
function save() {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); }
  catch (error) { console.error("Could not save study data.", error); showToast("Your browser couldn't save this update."); }
}
function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));
}
function getOwned(setId) { return state.owned[setId] || []; }
function getPerson(setId, index) { return SETS[setId]?.people[index] || null; }
function showToast(message) {
  const toast = document.getElementById("toast");
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => toast.classList.remove("show"), 2800);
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
}
function render() {
  updateChrome();
  if (state.view === "collection") renderCollection();
  else if (state.view === "planner") renderPlanner();
  else if (state.view === "profile") renderProfile();
  else renderDashboard();
  save();
}
function personCard(person, index, setId, owned) {
  const [name, description, initials, color, rarity] = person;
  const isOwned = owned.includes(index);
  return `<article class="celebrity-card ${isOwned ? "" : "locked"}">
    <div class="card-art ${COLOR_CLASS[color]}"><span class="card-number">NO. ${String(index + 1).padStart(2, "0")}</span><span class="card-status">${isOwned ? "Collected" : "Not found"}</span><span class="card-monogram">${isOwned ? initials : "?"}</span></div>
    <div class="card-body"><h3 class="card-name">${isOwned ? escapeHtml(name) : "Mystery card"}</h3>
      <div class="card-detail">${isOwned ? escapeHtml(description) : "Keep studying to discover"}</div>
      <div class="card-footer"><span class="rarity">${rarity}</span>${isOwned ? "" : `<button class="card-boost-button" data-action="boost" data-set="${setId}" data-index="${index}" title="Spend 3 tokens to boost this celebrity">✦ boost</button>`}</div>
    </div>
  </article>`;
}
function setTabs(selected, actionName = "choose-set", all = false) {
  return `${all ? `<button class="filter-chip ${selected === "all" ? "active" : ""}" data-action="filter-set" data-set="all">All sets</button>` : ""}
    ${Object.entries(SETS).map(([id, set]) => `<button class="${all ? "filter-chip" : "set-choice"} ${selected === id ? "selected" : ""}" data-action="${actionName}" data-set="${id}">${all ? "" : `<span class="set-emoji">${set.emoji}</span>`}<span class="${all ? "" : "set-name"}">${set.name}</span></button>`).join("")}`;
}
function renderDashboard() {
  const currentOwned = getOwned(state.activeSet).length;
  const tasks = state.tasks.filter(task => task.date === state.selectedDate).slice(0, 3);
  const timerProgress = Math.max(0, Math.min(1, (1500 - state.timerSeconds) / 1500));
  const degrees = Math.round(timerProgress * 360);
  const timerText = `${String(Math.floor(state.timerSeconds / 60)).padStart(2, "0")}:${String(state.timerSeconds % 60).padStart(2, "0")}`;
  view.innerHTML = `
    <div class="page-heading"><div><div class="eyebrow">YOUR LITTLE CORNER OF THE INTERNET</div><h1>Good ${greeting()}, Jamie <span class="banner-spark">✦</span></h1><p>A little focus today goes a long way. Ready when you are.</p></div></div>
    <div class="dashboard-grid">
      <div class="left-stack">
        <section class="welcome-banner"><div class="eyebrow">YOUR NEXT REWARD IS WAITING</div><h2>Focus a little. Collect a lot.</h2><p>Finish a 25-minute focus session to reveal a new celebrity card.</p></section>
        <section class="panel timer-panel">
          <div class="panel-header"><div><h2 class="panel-title">Focus timer</h2><p class="panel-subtitle">One cozy session, one surprise card</p></div><span class="eyebrow">POMODORO</span></div>
          <div class="timer-content">
            <div class="timer-ring" style="--progress:${degrees}deg"><div class="timer-ring-inner"><span class="timer-time">${timerText}</span><span class="timer-label">${state.timerRunning ? "YOU'VE GOT THIS" : "READY WHEN YOU ARE"}</span></div></div>
            <div class="timer-info"><h3>${state.timerRunning ? "You're in your focus zone." : "Make this time yours."}</h3><p>Stay focused for 25 minutes and earn a card from your selected set.</p>
              <div class="timer-controls"><button class="button button-primary" data-action="${state.timerRunning ? "pause-timer" : "start-timer"}">${state.timerRunning ? "Pause session" : (state.timerSeconds < 1500 ? "Resume session" : "Start focusing")} <span>→</span></button><button class="button button-outline" data-action="reset-timer" aria-label="Reset timer">Reset</button></div>
            </div>
          </div>
          <div class="timer-foot"><span><span class="tiny-token">✦</span>Every 5 focused minutes earns 1 token</span><strong>${state.tokenRemainder}/5 min to next token</strong></div>
        </section>
        <section class="panel set-panel">
          <div class="panel-header"><div><h2 class="panel-title">Choose your card set</h2><p class="panel-subtitle">Your next pull comes from this collection</p></div></div>
          <div class="set-grid">${setTabs(state.activeSet)}</div>
          <div class="set-foot"><span>${SETS[state.activeSet].emoji} ${currentOwned} of ${SETS[state.activeSet].people.length} collected</span><button class="text-link" data-view-link="collection">View collection →</button></div>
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
  const cards = activeFilter === "all" ? Object.keys(SETS).flatMap(id => SETS[id].people.map((person, index) => ({ id, person, index }))) : SETS[chosenSet].people.map((person, index) => ({ id: chosenSet, person, index }));
  const collected = cards.filter(item => getOwned(item.id).includes(item.index)).length;
  const total = cards.length;
  view.innerHTML = `
    <div class="page-heading"><div><div class="eyebrow">EVERY CARD HAS A STORY</div><h1>My collection</h1><p>Collect your favorites one focused session at a time.</p></div><div class="collection-summary"><span><strong>${collected}</strong> / ${total} cards</span><span>✦ ${state.tokens} tokens</span></div></div>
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
function renderProfile() {
  const filled = state.binder.filter(Boolean).length;
  const ownedTotal = Object.values(state.owned).reduce((sum, items) => sum + items.length, 0);
  view.innerHTML = `
    <div class="page-heading"><div><div class="eyebrow">A SPACE THAT'S ALL YOURS</div><h1>My profile</h1><p>A little corner to show off your growing collection.</p></div></div>
    <section class="panel page-panel">
      <div class="profile-hero"><span class="avatar">J</span><div><h2>Jamie Parker</h2><p>Curious collector · Studying one session at a time</p></div><div class="profile-stats"><div class="profile-stat"><strong>${ownedTotal}</strong><small>cards collected</small></div><div class="profile-stat"><strong>${state.tokens}</strong><small>tokens saved</small></div><div class="profile-stat"><strong>${filled}/8</strong><small>binder slots</small></div></div></div>
    </section>
    <section class="panel binder-panel">
      <div class="panel-header binder-head"><div><h2 class="panel-title">My favorite cards</h2><p>Pick up to 8 collected cards to show off in your binder.</p></div><span class="eyebrow">THE SHOWCASE</span></div>
      <div class="binder-grid">${state.binder.map((entry, slot) => {
        if (!entry) return `<div class="binder-slot"><span class="slot-plus">＋</span><span>Empty slot ${slot + 1}</span><button data-action="fill-slot" data-slot="${slot}">Add a card</button></div>`;
        const person = getPerson(entry.set, entry.index);
        if (!person) return `<div class="binder-slot"><span>Card unavailable</span><button data-action="remove-slot" data-slot="${slot}">Remove</button></div>`;
        const [name, , initials, color] = person;
        return `<div class="binder-slot filled"><div class="card-art ${COLOR_CLASS[color]}"><span class="card-monogram">${initials}</span></div><span class="binder-name">${escapeHtml(name)}</span><button data-action="remove-slot" data-slot="${slot}">Remove from binder</button></div>`;
      }).join("")}</div>
    </section>`;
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
  const setId = state.activeSet;
  const people = SETS[setId].people;
  const weights = people.map((_, index) => state.boostedCelebrity?.set === setId && state.boostedCelebrity.index === index ? 8 : 1);
  const totalWeight = weights.reduce((sum, weight) => sum + weight, 0);
  let choice = Math.random() * totalWeight;
  let index = 0;
  for (let i = 0; i < weights.length; i++) { choice -= weights[i]; if (choice < 0) { index = i; break; } }
  const person = people[index];
  const duplicate = getOwned(setId).includes(index);
  if (!duplicate) state.owned[setId] = [...getOwned(setId), index];
  state.boostedCelebrity = null;
  render();
  showToast(duplicate ? `You pulled ${person[0]} again — keep going!` : `New card unlocked: ${person[0]}!`);
}
function tickTimer() {
  if (!state.timerRunning) return;
  state.timerSeconds--;
  state.focusSeconds++;
  if (state.focusSeconds >= 300) {
    state.focusSeconds -= 300;
    state.tokens++;
    showToast("You earned a focus token! ✦");
  }
  if (state.timerSeconds <= 0) {
    state.timerSeconds = 0;
    state.timerRunning = false;
    save();
    render();
    drawCard();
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
  ring.style.setProperty("--progress", `${Math.round((1500 - state.timerSeconds) / 1500 * 360)}deg`);
  const label = view.querySelector(".timer-label");
  if (label) label.textContent = "YOU'VE GOT THIS";
  const h3 = view.querySelector(".timer-info h3");
  if (h3) h3.textContent = "You're in your focus zone.";
  const start = view.querySelector('[data-action="pause-timer"]');
  if (start) start.innerHTML = "Pause session <span>→</span>";
  const tokenProgress = view.querySelector(".timer-foot strong");
  if (tokenProgress) tokenProgress.textContent = `${Math.floor(state.focusSeconds / 60)}/5 min to next token`;
  document.getElementById("token-count").textContent = state.tokens;
}
function boostCard(setId, index) {
  if (state.tokens < 3) { showToast("You need 3 tokens to boost a card."); return; }
  const person = getPerson(setId, index);
  if (!person) return;
  if (!window.confirm(`Spend 3 tokens to make ${person[0]} 8× more likely on your next ${SETS[setId].name} pull?`)) return;
  state.tokens -= 3;
  state.boostedCelebrity = { set: setId, index };
  state.activeSet = setId;
  showToast(`${person[0]} boosted for your next pull!`);
  render();
}
function fillBinder(slot) {
  const ownedCards = Object.entries(state.owned).flatMap(([setId, indices]) => indices.map(index => ({ set: setId, index })));
  if (!ownedCards.length) { showToast("Collect a card before adding it to your binder."); return; }
  const options = ownedCards.map((card, i) => `${i + 1}. ${getPerson(card.set, card.index)[0]} (${SETS[card.set].name})`);
  const selected = Number(window.prompt(`Choose a card for binder slot ${Number(slot) + 1}:\n${options.join("\n")}\n\nEnter a number:`));
  if (!Number.isInteger(selected) || selected < 1 || selected > ownedCards.length) return;
  state.binder[slot] = ownedCards[selected - 1];
  render();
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
  const { action, set, index, id, date, slot } = button.dataset;
  if (action === "add-class") openClassDialog();
  else if (action === "choose-set") { state.activeSet = set; render(); showToast(`${SETS[set].name} added as your active card set.`); }
  else if (action === "filter-set") { activeFilter = set; renderCollection(); }
  else if (action === "start-timer") { state.timerRunning = true; render(); }
  else if (action === "pause-timer") { state.timerRunning = false; render(); }
  else if (action === "reset-timer") { state.timerRunning = false; state.timerSeconds = 1500; render(); }
  else if (action === "toggle-menu") document.querySelector(".sidebar").classList.toggle("open");
  else if (action === "boost") boostCard(set, Number(index));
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
document.addEventListener("submit", event => {
  const form = event.target;
  if (form.matches("#class-form")) {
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
