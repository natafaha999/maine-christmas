import { createStore, applySeeds, familyKey, isPreview, WrongPassword } from "./store.js";
import { DAYS, DAY_LABELS, DAY_SLOTS, MEAL_SLOTS, SHOPPING_CATEGORIES } from "./firebase-config.js";
import { SEEDS } from "./seed.js";

const $ = (sel, el = document) => el.querySelector(sel);
const esc = (s = "") =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

// ---------- password ----------
function askPassword(message) {
  const lock = $("#lock");
  lock.hidden = false;
  $("#lock-preview").hidden = !isPreview();
  $("#lock-error").textContent = message || "";
  const f = $("#lock-form");
  f.password.value = "";
  f.password.focus();
  return new Promise((resolve) => {
    f.onsubmit = async (e) => {
      e.preventDefault();
      const pw = f.password.value;
      if (!pw.trim()) return;
      $("#lock-error").textContent = "Checking…";
      resolve(await familyKey(pw));
    };
  });
}

async function unlock() {
  let key = localStorage.getItem("xmas:key");
  let message = "";
  for (;;) {
    if (!key) key = await askPassword(message);
    try {
      const store = await createStore(key);
      localStorage.setItem("xmas:key", key);
      $("#lock").hidden = true;
      return store;
    } catch (err) {
      console.error(err);
      if (err instanceof WrongPassword) {
        message = "That password didn't work. Try again.";
        localStorage.removeItem("xmas:key");
        key = null;
      } else {
        message = "Couldn't reach the database. Check your connection and try again.";
        key = null;
      }
    }
  }
}
const store = await unlock();
$("#lock-out").onclick = () => {
  if (confirm("Lock the app on this device? You'll need the family password to get back in.")) {
    localStorage.removeItem("xmas:key");
    location.reload();
  }
};

// ---------- who am I ----------
function askName(force = false) {
  let name = localStorage.getItem("xmas:name");
  while (force || !name) {
    name = (prompt("What's your name? (so everyone knows who added what)", name || "") || "").trim();
    force = false;
  }
  localStorage.setItem("xmas:name", name);
  $("#who").textContent = name;
  return name;
}
let me = askName();
$("#change-name").onclick = () => { me = askName(true); renderChat(); };

// ---------- dates ----------
const fmtDay = (iso) =>
  new Date(iso + "T12:00:00").toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" });
const shortDay = (iso) =>
  new Date(iso + "T12:00:00").toLocaleDateString(undefined, { weekday: "short", day: "numeric" });
const todayIso = new Date().toLocaleDateString("en-CA");

// ---------- ingredients ----------
const UNITS = "lbs?|pounds?|oz|ounces?|cups?|c|tbsp|tsp|tablespoons?|teaspoons?|dozen|doz|bunch(?:es)?|cans?|pkgs?|packages?|bags?|jars?|bottles?|sticks?|g|kg|qts?|quarts?|pts?|pints?|gal|gallons?|box(?:es)?|heads?|cloves?|loaf|loaves|blocks?|cartons?|slices?";
const QTY_RE = new RegExp(`^((?:[\\d./½¼¾⅓⅔-]+\\s*)+(?:(?:${UNITS})\\.?\\s+(?:of\\s+)?)?)(.+)$`, "i");

export function parseIngredient(line) {
  const t = line.trim().replace(/^[-*•]\s*/, "");
  if (!t) return null;
  const m = t.match(QTY_RE);
  const qty = m ? m[1].trim() : "";
  const name = (m ? m[2] : t).trim();
  return { qty, name, key: name.toLowerCase().replace(/\s+/g, " ") };
}

const AISLES = [
  // specific phrases first, so "oyster crackers" isn't seafood and "peanut butter" isn't dairy
  ["Pantry", /cracker|cranberry sauce|peanut butter|broth|stock|bouillon|canned|chips/i],
  ["Produce", /vegetable|veggie|crudit|apple|banana|berr|lemon|lime|orange|potato|onion|garlic|carrot|celery|lettuce|salad|greens|spinach|kale|herb|parsley|thyme|rosemary|sage|basil|cilantro|tomato|bell pepper|jalape|squash|pumpkin|mushroom|avocado|fruit|grape|pear|cranberr|brussels|broccoli|green bean|asparagus|cucumber|ginger|scallion|leek|shallot|beet|parsnip|sweet potato|yam/i],
  ["Meat & seafood", /kielbasa|lobster|clam|scallop|shrimp|haddock|cod|salmon|fish|oyster|mussel|crab|beef|steak|roast|\bham\b|turkey|chicken|pork|bacon|sausage|\blamb|prime rib|tenderloin|meat/i],
  ["Frozen", /pierog|frozen|ice cream|\bice\b|\bpeas\b/i],
  ["Dairy & eggs", /milk|cream|butter|cheese|egg|yogurt|sour cream|half[- ]and[- ]half|creme|ricotta|mozzarella|parmesan|cheddar/i],
  ["Bakery", /bread|roll|bun|bagel|baguette|croissant|muffin|pie crust|tortilla/i],
  ["Drinks", /wine|beer|cider|juice|soda|seltzer|coffee|tea\b|eggnog|champagne|prosecco|bourbon|whiskey|vodka|gin|rum|water/i],
  ["Household", /foil|paper towel|napkin|plate|cup(s)? \(|trash bag|dish soap|sponge|plastic wrap|parchment|zip|candle|charcoal|propane/i],
  ["Pantry", /flour|sugar|salt|pepper|spice|oil|vinegar|rice|pasta|noodle|bean|broth|stock|sauce|syrup|honey|vanilla|baking|chocolate|chip|cracker|nut|pecan|walnut|almond|oat|cereal|jam|jelly|mustard|mayo|ketchup|can|stuffing|cornstarch|cinnamon|nutmeg|yeast|molasses|cranberry sauce/i],
];
const guessAisle = (name) => (AISLES.find(([, re]) => re.test(name)) || ["Other"])[0];

// ---------- state ----------
const state = { meals: [], extras: [], checked: [], messages: [], chefs: [], slots: [], photos: [] };
if (store.mode === "local") $("#mode-banner").hidden = false;
await applySeeds(store, SEEDS);


function render() {
  renderPhotos();
  renderRoster();
  renderDays();
  renderShopping();
  renderChat();
}

// ---------- tabs ----------
document.querySelectorAll(".tabs button").forEach((b) => {
  b.onclick = () => showTab(b.dataset.tab);
});
function showTab(name) {
  document.querySelectorAll(".tabs button").forEach((b) => b.setAttribute("aria-selected", b.dataset.tab === name));
  document.querySelectorAll(".tab").forEach((s) => (s.hidden = s.id !== `tab-${name}`));
  if (name === "chat") scrollChat();
  localStorage.setItem("xmas:tab", name);
}
showTab(localStorage.getItem("xmas:tab") || "days");

// ---------- photos ----------
let photoIdx = 0;
let photoTimer = null;

// Each photo becomes a CSS class (.ph-0, .ph-1, …) so day banners and the page background
// can reuse it without copying the image data around on every update.
let photoCssKey = "";
function updatePhotoCss() {
  const key = state.photos.map((p) => p.id).join(",");
  if (key === photoCssKey) return;
  photoCssKey = key;
  let tag = $("#photo-css");
  if (!tag) {
    tag = document.createElement("style");
    tag.id = "photo-css";
    document.head.append(tag);
  }
  tag.textContent = state.photos.map((p, i) => `.ph-${i}{background-image:url("${p.data}")}`).join("\n");
  renderDays();
}

function renderPhotos() {
  updatePhotoCss();
  const el = $("#photos");
  const photos = state.photos;
  $("#bg").className = photos.length ? `ph-${((photoIdx % photos.length) + photos.length) % photos.length}` : "";
  if (!photos.length) {
    el.className = "hero empty-hero";
    el.innerHTML = `<div class="hero-empty"><div class="hero-emoji">🎄🦞🌊</div>
      <p>Add some family photos!</p>
      <label class="btn">📷 Add photos<input type="file" accept="image/*" multiple hidden data-upload /></label></div>`;
  } else {
    photoIdx = ((photoIdx % photos.length) + photos.length) % photos.length;
    const p = photos[photoIdx];
    el.className = "hero";
    el.innerHTML = `
      ${photos.map((ph, i) => `<img src="${ph.data}" alt="Family photo" class="${i === photoIdx ? "on" : ""}" />`).join("")}
      <button class="hero-nav prev" aria-label="Previous photo">‹</button>
      <button class="hero-nav next" aria-label="Next photo">›</button>
      <div class="hero-bar">
        <span class="hero-by">${p.by ? "📷 " + esc(p.by) : ""}</span>
        <span class="hero-actions">
          <label class="hero-btn">＋ Add<input type="file" accept="image/*" multiple hidden data-upload /></label>
          <button class="hero-btn" data-delphoto="${p.id}">Remove</button>
        </span>
      </div>
      <div class="dots">${photos.map((_, i) => `<span class="${i === photoIdx ? "on" : ""}"></span>`).join("")}</div>`;
    el.querySelector(".prev").onclick = () => showPhoto(photoIdx - 1);
    el.querySelector(".next").onclick = () => showPhoto(photoIdx + 1);
    el.querySelector("[data-delphoto]").onclick = async () => {
      if (confirm("Remove this photo for everyone?")) await store.remove("photos", p.id);
    };
  }
  el.querySelector("[data-upload]").onchange = (e) => uploadPhotos([...e.target.files]);
  clearInterval(photoTimer);
  if (photos.length > 1) photoTimer = setInterval(() => showPhoto(photoIdx + 1), 7000);
}

function showPhoto(i) {
  photoIdx = i;
  renderPhotos();
}

// Shrink a photo so it fits comfortably in the database (each entry must stay under 1 MB).
async function shrink(file) {
  const img = await createImageBitmap(file);
  for (const [max, q] of [[1400, 0.75], [1100, 0.7], [900, 0.65], [700, 0.6]]) {
    const s = Math.min(1, max / Math.max(img.width, img.height));
    const c = document.createElement("canvas");
    c.width = Math.round(img.width * s);
    c.height = Math.round(img.height * s);
    c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
    const data = c.toDataURL("image/jpeg", q);
    if (data.length < 700_000) return data;
  }
  throw new Error("Photo too large");
}

async function uploadPhotos(files) {
  const status = $("#photo-status");
  for (const [i, f] of files.entries()) {
    status.textContent = `Uploading photo ${i + 1} of ${files.length}…`;
    try {
      await store.add("photos", { data: await shrink(f), by: me });
    } catch (err) {
      console.error(err);
      alert(`Couldn't add ${f.name}. ${store.mode === "local" ? "(Preview mode can only hold a few photos.)" : ""}`);
    }
  }
  status.textContent = "";
  photoIdx = state.photos.length - 1;
  renderPhotos();
}

// ---------- chefs ----------
const slotId = (day, slot) => `${day}_${slot}`;
const chefOf = (day, slot) => state.slots.find((s) => s.id === slotId(day, slot))?.chef || "";
const chefNames = () =>
  [...new Set(state.chefs.filter((c) => !c.kind || c.kind === "adult").map((c) => c.name))].sort((a, b) => a.localeCompare(b));

// ---------- who's coming ----------
const KIND_ORDER = { adult: 0, kid: 1, dog: 2 };
const people = () =>
  [...state.chefs].sort((a, b) => (KIND_ORDER[a.kind || "adult"] - KIND_ORDER[b.kind || "adult"]) ||
    (a.arrive || DAYS[0]).localeCompare(b.arrive || DAYS[0]) || a.name.localeCompare(b.name));
const hereOn = (day) => people().filter((p) => (p.arrive || DAYS[0]) <= day && day <= (p.leave || DAYS.at(-1)));
const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

function headcount(day) {
  const here = hereOn(day);
  const adults = here.filter((p) => (p.kind || "adult") === "adult").length;
  const kids = here.filter((p) => p.kind === "kid").length;
  const dogs = here.filter((p) => p.kind === "dog").map((p) => p.name);
  const parts = [adults && plural(adults, "adult"), kids && plural(kids, "kid"), dogs.length && `🐶 ${dogs.join(", ")}`].filter(Boolean);
  const arriving = here.filter((p) => p.arrive === day && day !== DAYS[0]).map((p) => p.name);
  const leaving = people().filter((p) => p.leave === day && day !== DAYS.at(-1)).map((p) => p.name);
  return `<div class="headcount">👥 ${parts.join(" · ") || "Nobody yet"}</div>` +
    (arriving.length ? `<div class="headcount">🚗 Arriving: ${esc(arriving.join(", "))}</div>` : "") +
    (leaving.length ? `<div class="headcount">👋 Leaving: ${esc(leaving.join(", "))}</div>` : "");
}

function renderRoster() {
  const list = people();
  const dayOpts = (sel) => DAYS.map((d) => `<option value="${d}" ${d === sel ? "selected" : ""}>${shortDay(d)}</option>`).join("");
  const open = $("#roster")?.open;
  $("#roster-wrap").innerHTML = `<details class="card roster" id="roster" ${open ? "open" : ""}>
    <summary><b>👥 Who's coming</b> <span class="muted small">${list.length} · tap to edit</span></summary>
    <div class="roster-rows">
      <div class="roster-row roster-labels small muted"><span>Name</span><span></span><span>Arrives</span><span>Leaves</span><span></span></div>
      ${list.map((p) => `<div class="roster-row" data-person="${p.id}">
        <span class="pname">${esc(p.name)}</span>
        <select data-field="kind">${["adult", "kid", "dog"].map((k) => `<option value="${k}" ${(p.kind || "adult") === k ? "selected" : ""}>${{ adult: "Adult", kid: "Kid", dog: "Dog" }[k]}</option>`).join("")}</select>
        <select data-field="arrive">${dayOpts(p.arrive || DAYS[0])}</select>
        <select data-field="leave">${dayOpts(p.leave || DAYS.at(-1))}</select>
        <button class="x" title="Remove" data-remove-person>×</button>
      </div>`).join("")}
    </div>
    <form id="add-person" class="row"><input name="name" placeholder="Add someone…" required /><button class="btn small">Add</button></form>
  </details>`;
  $("#roster-wrap").querySelectorAll("[data-person]").forEach((row) => {
    const id = row.dataset.person;
    row.querySelectorAll("select").forEach((s) => (s.onchange = () => store.update("chefs", id, { [s.dataset.field]: s.value })));
    row.querySelector("[data-remove-person]").onclick = () => {
      const p = state.chefs.find((c) => c.id === id);
      if (confirm(`Remove ${p.name} from the list?`)) store.remove("chefs", id);
    };
  });
  $("#add-person").onsubmit = async (e) => {
    e.preventDefault();
    const name = e.target.name.value.trim();
    if (!name) return;
    await store.set("chefs", name.toLowerCase().replace(/[^a-z0-9]+/g, "-"), { name, kind: "adult" });
    e.target.reset();
  };
}

async function addChef() {
  const name = (prompt("New chef's name:") || "").trim();
  if (!name) return null;
  if (!chefNames().some((n) => n.toLowerCase() === name.toLowerCase())) {
    await store.set("chefs", name.toLowerCase().replace(/[^a-z0-9]+/g, "-"), { name });
  }
  return chefNames().find((n) => n.toLowerCase() === name.toLowerCase()) || name;
}

function chefSelect(day, slot) {
  const current = chefOf(day, slot);
  const names = chefNames();
  if (current && !names.includes(current)) names.push(current);
  return `<label class="chef">👩‍🍳 Chef
    <select data-chef="${day}|${esc(slot)}">
      <option value="">—</option>
      ${names.map((n) => `<option ${n === current ? "selected" : ""}>${esc(n)}</option>`).join("")}
      <option value="__add">+ Add a chef…</option>
    </select></label>`;
}

// ---------- days ----------
function renderDays() {
  const el = $("#tab-days");
  el.innerHTML = DAYS.map((day) => {
    const slots = (DAY_SLOTS[day] || MEAL_SLOTS).map((slot) => {
      const dishes = state.meals.filter((m) => m.day === day && m.slot === slot);
      return `<div class="slot">
        <div class="slot-head">
          <span class="slot-name">${esc(slot)}</span>
          ${chefSelect(day, slot)}
          <button class="btn ghost small" data-add="${day}|${esc(slot)}">+ Add dish</button>
        </div>
        ${dishes.length ? dishes.map((d) => `
          <button class="dish" data-edit="${d.id}">
            <b>${esc(d.dish)}</b>
            <span class="meta">${[d.cook && d.cook !== chefOf(day, slot) && "🙋 " + esc(d.cook), (d.ingredients || []).length && `🛒 ${d.ingredients.length} item${d.ingredients.length > 1 ? "s" : ""}`, d.notes && esc(d.notes)].filter(Boolean).join(" · ")}</span>
          </button>`).join("") : `<div class="empty">Nothing planned yet</div>`}
      </div>`;
    }).join("");
    const n = state.photos.length;
    const photo = n ? `has-photo ph-${(DAYS.indexOf(day) + 1) % n}` : "";
    return `<div class="card day ${day === todayIso ? "today" : ""}" id="day-${day}">
      <div class="day-head ${photo}"><h2>${fmtDay(day)}</h2>${DAY_LABELS[day] ? `<div class="day-label">${esc(DAY_LABELS[day])}</div>` : ""}${headcount(day)}</div>
      ${slots}</div>`;
  }).join("");

  el.querySelectorAll("[data-add]").forEach((b) => {
    const [day, slot] = b.dataset.add.split("|");
    b.onclick = () => openDish({ day, slot });
  });
  el.querySelectorAll("[data-chef]").forEach((sel) => {
    const [day, slot] = sel.dataset.chef.split("|");
    sel.onchange = async () => {
      let chef = sel.value;
      if (chef === "__add") {
        chef = await addChef();
        if (chef === null) return renderDays();
      }
      await store.set("slots", slotId(day, slot), { chef });
    };
  });
  el.querySelectorAll("[data-edit]").forEach((b) => {
    b.onclick = () => openDish(state.meals.find((m) => m.id === b.dataset.edit));
  });
}

// ---------- dish dialog ----------
const dlg = $("#dish-dialog");
const form = $("#dish-form");
let editing = null;

function openDish(meal) {
  editing = meal;
  $("#dish-dialog-title").textContent = `${meal.id ? "Edit" : "Add"} ${meal.slot.toLowerCase()} · ${shortDay(meal.day)}`;
  form.dish.value = meal.dish || "";
  form.cook.value = meal.id ? meal.cook || chefOf(meal.day, meal.slot) : chefOf(meal.day, meal.slot);
  $("#chef-list").innerHTML = chefNames().map((n) => `<option value="${esc(n)}">`).join("");
  form.notes.value = meal.notes || "";
  form.ingredients.value = (meal.ingredients || []).map((i) => (i.qty ? `${i.qty} ${i.name}` : i.name)).join("\n");
  $("#dish-delete").hidden = !meal.id;
  dlg.showModal();
}
$("#dish-cancel").onclick = () => dlg.close();
$("#dish-delete").onclick = async () => {
  if (confirm(`Delete "${editing.dish}"?`)) {
    await store.remove("meals", editing.id);
    dlg.close();
  }
};
form.onsubmit = async (e) => {
  e.preventDefault();
  const data = {
    day: editing.day,
    slot: editing.slot,
    dish: form.dish.value.trim(),
    cook: form.cook.value.trim(),
    notes: form.notes.value.trim(),
    ingredients: form.ingredients.value.split("\n").map(parseIngredient).filter(Boolean)
      .map(({ qty, name }) => ({ qty, name })),
  };
  if (editing.id) await store.update("meals", editing.id, data);
  else await store.add("meals", { ...data, addedBy: me });
  dlg.close();
};

// ---------- shopping ----------
const dayFilter = new Set(); // empty = all days
$("#add-extra").category.innerHTML =
  `<option value="">Aisle (auto)</option>` + SHOPPING_CATEGORIES.map((c) => `<option>${c}</option>`).join("");

$("#add-extra").onsubmit = async (e) => {
  e.preventDefault();
  const f = e.target;
  await addExtra(f.item.value, f.category.value);
  f.reset();
};
async function addExtra(text, category = "") {
  const p = parseIngredient(text);
  if (!p) return;
  await store.add("extras", { qty: p.qty, name: p.name, category: category || guessAisle(p.name), addedBy: me, done: false });
}

$("#hide-done").checked = localStorage.getItem("xmas:hideDone") === "1";
$("#hide-done").onchange = (e) => { localStorage.setItem("xmas:hideDone", e.target.checked ? "1" : "0"); renderShopping(); };

function shoppingItems() {
  const byKey = new Map();
  for (const meal of state.meals) {
    if (dayFilter.size && !dayFilter.has(meal.day)) continue;
    for (const ing of meal.ingredients || []) {
      const key = ing.name.toLowerCase().replace(/\s+/g, " ");
      if (!byKey.has(key)) byKey.set(key, { key: "ing:" + key, name: ing.name, uses: [], category: guessAisle(ing.name) });
      byKey.get(key).uses.push({ qty: ing.qty, dish: meal.dish, day: meal.day });
    }
  }
  const checked = new Set(state.checked.map((c) => c.key));
  const items = [...byKey.values()].map((i) => ({ ...i, done: checked.has(i.key) }));
  for (const x of state.extras) {
    items.push({ key: "extra:" + x.id, extraId: x.id, name: x.name, category: x.category || guessAisle(x.name),
      uses: [{ qty: x.qty, dish: x.addedBy ? `added by ${x.addedBy}` : "" }], done: !!x.done });
  }
  return items;
}

function renderShopping() {
  $("#day-filter").innerHTML =
    `<button class="chip" data-day="" aria-pressed="${dayFilter.size === 0}">All days</button>` +
    DAYS.map((d) => `<button class="chip" data-day="${d}" aria-pressed="${dayFilter.has(d)}">${shortDay(d)}</button>`).join("");
  $("#day-filter").querySelectorAll(".chip").forEach((c) => {
    c.onclick = () => {
      const d = c.dataset.day;
      if (!d) dayFilter.clear();
      else dayFilter.has(d) ? dayFilter.delete(d) : dayFilter.add(d);
      renderShopping();
    };
  });

  const items = shoppingItems();
  const left = items.filter((i) => !i.done).length;
  $("#shop-count").textContent = left || "";
  const hideDone = $("#hide-done").checked;
  const shown = items.filter((i) => !(hideDone && i.done));

  const groups = SHOPPING_CATEGORIES.map((cat) => [cat, shown.filter((i) => i.category === cat)])
    .filter(([, list]) => list.length);

  $("#shopping-list").innerHTML = groups.length ? groups.map(([cat, list]) => `
    <div class="card group"><h3>${esc(cat)}</h3>
      ${list.sort((a, b) => a.done - b.done || a.name.localeCompare(b.name)).map((i) => `
        <label class="item ${i.done ? "done" : ""}">
          <input type="checkbox" data-key="${esc(i.key)}" ${i.done ? "checked" : ""} />
          <span class="what">
            <span class="name">${esc(i.name)}${i.uses.some((u) => u.qty) ? ` — <b>${esc(i.uses.map((u) => u.qty).filter(Boolean).join(" + "))}</b>` : ""}</span>
            <div class="for">${esc(i.uses.map((u) => u.day ? `${u.dish} (${shortDay(u.day)})` : u.dish).join(" · "))}</div>
          </span>
          ${i.extraId ? `<button class="x" title="Remove" data-remove="${i.extraId}">×</button>` : ""}
        </label>`).join("")}
    </div>`).join("")
    : `<div class="card empty">Nothing on the list yet. Add ingredients to dishes on the Days tab, or add items above.</div>`;

  $("#shopping-list").querySelectorAll("input[type=checkbox]").forEach((cb) => {
    cb.onchange = () => toggleItem(cb.dataset.key, cb.checked);
  });
  $("#shopping-list").querySelectorAll("[data-remove]").forEach((b) => {
    b.onclick = (e) => { e.preventDefault(); store.remove("extras", b.dataset.remove); };
  });
}

async function toggleItem(key, done) {
  if (key.startsWith("extra:")) return store.update("extras", key.slice(6), { done });
  const existing = state.checked.filter((c) => c.key === key);
  if (done && !existing.length) await store.add("checked", { key, by: me });
  if (!done) for (const c of existing) await store.remove("checked", c.id);
}

// ---------- chat ----------
let lastMsgCount = 0;
function renderChat() {
  const el = $("#messages");
  el.innerHTML = state.messages.length ? state.messages.map((m) => `
    <div class="msg ${m.name === me ? "mine" : ""}">
      <div class="from">${esc(m.name)} · ${new Date(m.createdAt).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</div>
      <div class="text">${esc(m.text)}</div>
      <div class="actions">
        <button data-tolist="${m.id}">🛒 Add to list</button>
        ${m.name === me ? `<button data-delmsg="${m.id}">Delete</button>` : ""}
      </div>
    </div>`).join("")
    : `<div class="empty">No messages yet. Say hi! 👋</div>`;

  el.querySelectorAll("[data-tolist]").forEach((b) => {
    b.onclick = async () => {
      const m = state.messages.find((x) => x.id === b.dataset.tolist);
      const text = prompt("Add to the shopping list (separate several items with commas):", m.text);
      if (!text) return;
      for (const part of text.split(/,|\n/)) await addExtra(part);
      b.textContent = "✓ Added";
    };
  });
  el.querySelectorAll("[data-delmsg]").forEach((b) => {
    b.onclick = () => confirm("Delete this message?") && store.remove("messages", b.dataset.delmsg);
  });
  if (state.messages.length !== lastMsgCount) { lastMsgCount = state.messages.length; scrollChat(); }
}
function scrollChat() { const el = $("#messages"); el.scrollTop = el.scrollHeight; }

$("#send").onsubmit = async (e) => {
  e.preventDefault();
  const text = e.target.text.value.trim();
  if (!text) return;
  e.target.reset();
  await store.add("messages", { name: me, text });
};

// ---------- start listening (last, once everything above is set up) ----------
for (const col of Object.keys(state)) {
  store.subscribe(col, (rows) => { state[col] = rows; render(); });
}
