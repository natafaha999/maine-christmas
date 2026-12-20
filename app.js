import { createStore, applySeeds, familyKey, isPreview, WrongPassword } from "./store.js?v=202612202111";
import { DAYS, DAY_LABELS, DAY_SLOTS, MEAL_SLOTS, SHOPPING_CATEGORIES } from "./firebase-config.js?v=202612202111";
import { SEEDS } from "./seed.js?v=202612202111";

const $ = (sel, el = document) => el.querySelector(sel);
const esc = (s = "") =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

document.getElementById("version").textContent = new URL(import.meta.url).searchParams.get("v") || "dev";

// ---------- Christmas lights ----------
function hangLights() {
  const colors = ["#e53935", "#fbc02d", "#43a047", "#1e88e5", "#ec407a"];
  document.querySelectorAll(".lights").forEach((strip) => {
    const w = strip.clientWidth || window.innerWidth;
    let html = "";
    let k = 0;
    for (let x = 0; x < w + 80; x += 80) {
      for (const [dx, y] of [[20, 10], [40, 12], [60, 10]]) { // points on the wire's curve
        html += `<span class="bulb" style="left:${x + dx}px;top:${y}px;--c:${colors[k++ % colors.length]};animation-delay:-${(Math.random() * 2.4).toFixed(2)}s"></span>`;
      }
    }
    strip.innerHTML = html;
  });
}
hangLights();
let lightsTimer;
window.addEventListener("resize", () => { clearTimeout(lightsTimer); lightsTimer = setTimeout(hangLights, 200); });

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

// ---------- recipes ----------
// Pull the shopping ingredients out of a pasted recipe. Uses the part under an "Ingredients" heading
// when there is one; otherwise any line that starts with an amount or a bullet.
const STEP_HEAD = /^(?:instructions|directions|method|steps|preparation|how to make( it)?|to make)\b/i;
const ING_HEAD = /^ingredients?\b/i;
const FRAC = { "½": 0.5, "¼": 0.25, "¾": 0.75, "⅓": 1 / 3, "⅔": 2 / 3, "⅛": 0.125 };
export function recipeIngredients(text) {
  const lines = String(text || "").split(/\r?\n/).map((l) => l.trim());
  const start = lines.findIndex((l) => ING_HEAD.test(l.replace(/[:#*]/g, "").trim()));
  let picked;
  if (start >= 0) {
    picked = [];
    for (const l of lines.slice(start + 1)) {
      if (STEP_HEAD.test(l.replace(/[:#*]/g, "").trim())) break;
      picked.push(l);
    }
  } else {
    picked = lines.filter((l) => /^([-*•]|[\d½¼¾⅓⅔⅛])/.test(l) && !/^\d+[.)]\s/.test(l) && !/^\d+\s*°/.test(l));
  }
  return picked
    .map((l) => l.replace(/^[-*•]\s*/, "").trim())
    .filter((l) => l && !/:$/.test(l) && l.length < 120 && !/^\d+[.)]\s/.test(l)) // skip "For the frosting:" and numbered steps
    .map((l) => l
      .replace(/\([^)]*\)/g, " ")                                         // "(2 sticks)"
      .replace(/,\s*(?:softened|melted|chopped|diced|minced|sifted|divided|at room temp.*|room temp.*|finely.*|roughly.*|plus more.*|for .*|to taste|optional|packed|lightly.*|beaten|cold|cubed|crushed|halved|zested|juiced|peeled.*|cut .*|sliced.*)$/i, "")
      .replace(/\s+/g, " ").trim())
    .filter(Boolean);
}
const toNum = (t) => {
  let n = 0;
  for (const part of t.trim().split(/\s+/)) {
    if (FRAC[part]) n += FRAC[part];
    else if (/^\d+\/\d+$/.test(part)) { const [a, b] = part.split("/"); n += a / b; }
    else if (/^\d+[½¼¾⅓⅔⅛]$/.test(part)) n += +part.slice(0, -1) + FRAC[part.slice(-1)];
    else n += +part;
  }
  return n;
};
const fmtNum = (n) => {
  const whole = Math.floor(n + 1e-9), rest = n - whole;
  const pick = [[0, ""], [0.125, "⅛"], [0.25, "¼"], [1 / 3, "⅓"], [0.5, "½"], [2 / 3, "⅔"], [0.75, "¾"], [1, ""]]
    .reduce((a, b) => (Math.abs(b[0] - rest) < Math.abs(a[0] - rest) ? b : a));
  const w = whole + (pick[0] === 1 ? 1 : 0);
  return (w ? String(w) : "") + pick[1] || "0";
};
// "1 ½ cups flour" x2 -> "3 cups flour"
export function scaleLine(line, k) {
  if (k === 1) return line;
  const out = line.replace(/^((?:\d+\s+)?(?:\d+\/\d+|\d+[½¼¾⅓⅔⅛]?|[½¼¾⅓⅔⅛])(?:\s*[-–]\s*(?:\d+\/\d+|\d+|[½¼¾⅓⅔⅛]))?)(?=\s|$|[a-z])/i, (m) =>
    m.split(/\s*[-–]\s*/).map((x) => fmtNum(toNum(x) * k)).join("–"));
  // "2 cup butter" -> "2 cups butter"
  const lead = out.match(/^\S+/)[0];
  if (toNum(lead.split("–").pop()) <= 1) return out;
  return out.replace(/^(\S+\s+)(cup|teaspoon|tablespoon|pound|ounce|stick|can|egg|clove|package|bag|jar|pint|quart|lemon|lime|orange)\b(?!s)/i, "$1$2s");
}

// ---------- combining the same ingredient across recipes ----------
// "2 large eggs" + "1 egg" + "2 egg yolks" -> 5 eggs; "1 cup butter" + "1 stick unsalted butter" -> 3 sticks.
const DESCRIPTORS = /\b(?:unsalted|salted|large|extra[- ]large|medium|small|jumbo|fresh|freshly|softened|melted|cold|chilled|room[- ]temperature|at|granulated|white|pure|all[- ]purpose|organic|good[- ]quality|whole|of)\b/gi;
const SAME_AS = [
  [/^eggs?(?: yolks?| whites?)?$|^egg (?:yolks?|whites?)$|^yolks?$/, "eggs"],
  [/^butter(?: sticks?)?$/, "butter"],
  [/^(?:cane )?sugar$/, "sugar"],
  [/^(?:confectioners'?|powdered|icing) sugar$/, "powdered sugar"],
  [/^(?:light |dark )?brown sugar$/, "brown sugar"],
  [/^flour$/, "flour"],
  [/^vanilla(?: extract)?$/, "vanilla extract"],
  [/^(?:semi[- ]?sweet )?chocolate chips$/, "chocolate chips"],
  [/^heavy (?:whipping )?cream$|^whipping cream$/, "heavy cream"],
  [/^kosher salt$|^sea salt$|^table salt$|^salt$/, "salt"],
];
export function canonName(name) {
  let n = String(name).toLowerCase().replace(/\([^)]*\)/g, " ").replace(/,.*$/, "");
  const stripped = n.replace(DESCRIPTORS, " ").replace(/\s+/g, " ").trim();
  if (stripped) n = stripped; else n = n.trim();
  for (const [re, to] of SAME_AS) if (re.test(n)) return to;
  // plural -> singular for the key only ("lemons" and "lemon" are the same thing)
  return n.replace(/(?<![su])s$/, "").replace(/ies$/, "y");
}
const VOL = { tsp: 1, teaspoon: 1, tbsp: 3, tablespoon: 3, tbs: 3, cup: 48, c: 48, pint: 96, pt: 96, quart: 192, qt: 192, gallon: 768, gal: 768 };
const WT = { oz: 1, ounce: 1, lb: 16, pound: 16, g: 0.035274, kg: 35.274 };
const PER_CUP_OZ = { flour: 4.25, sugar: 7, "brown sugar": 7.5, "powdered sugar": 4, "chocolate chips": 6 };
function parseQty(q) {
  const m = String(q || "").trim().match(/^((?:\d+\s+)?(?:\d+\/\d+|\d+(?:\.\d+)?[½¼¾⅓⅔⅛]?|[½¼¾⅓⅔⅛]))(?:\s*[-–]\s*((?:\d+\s+)?(?:\d+\/\d+|\d+(?:\.\d+)?|[½¼¾⅓⅔⅛])))?\s*([a-z.]*)/i);
  if (!m) return null;
  const n = toNum(m[2] || m[1]); // a range like 2-3: shop for the larger
  if (!isFinite(n)) return null;
  const u = m[3].toLowerCase().replace(/\.$/, "").replace(/(box|inch|bunch)es$/, "$1").replace(/(?<!s)s$/, "");
  const unit = u === "doz" || u === "dozen" ? "dozen" : u;
  if (!unit) return { n, fam: "count" };
  if (unit === "dozen") return { n: n * 12, fam: "count" };
  if (VOL[unit]) return { n: n * VOL[unit], fam: "vol" };
  if (WT[unit]) return { n: n * WT[unit], fam: "wt" };
  if (unit === "stick") return { n, fam: "stick" };
  return { n, fam: "unit:" + unit };
}
const plu = (n, w) => `${fmtNum(n)} ${w}${n > 1 && !/s$/.test(w) ? (/(?:x|ch|sh)$/.test(w) ? "es" : "s") : ""}`;
function fmtVol(tsp) {
  if (tsp >= 12) return plu(Math.round((tsp / 48) * 4) / 4 || 0.25, "cup");
  if (tsp >= 3) return plu(Math.round((tsp / 3) * 2) / 2, "tbsp").replace(/tbsps$/, "tbsp");
  return plu(tsp, "tsp").replace(/tsps$/, "tsp");
}
const fmtWt = (oz) => (oz >= 16 ? `${fmtNum(Math.round((oz / 16) * 4) / 4)} lb` : `${fmtNum(Math.round(oz * 4) / 4)} oz`);
// Adds up a list of quantity strings for one ingredient. Returns e.g. "5 eggs" or "3 cups (≈ 1¼ lb)",
// or "" when nothing could be added up (then the per-dish amounts are shown instead).
export function totalQty(canon, qtys) {
  const fams = {};
  let unknown = 0;
  for (const q of qtys) {
    if (!q) continue;
    const p = parseQty(q);
    if (!p) { unknown++; continue; }
    let { n, fam } = p;
    if (canon === "butter" && fam === "vol") { n /= 24; fam = "stick"; }      // 1 stick = ½ cup
    if (canon === "butter" && fam === "wt") { n /= 4; fam = "stick"; }       // 1 stick = 4 oz
    if (canon === "butter" && fam === "count") fam = "stick";
    fams[fam] = (fams[fam] || 0) + n;
  }
  const parts = Object.entries(fams).map(([fam, n]) => {
    if (fam === "stick") return `${plu(n, "stick")}${n >= 2 ? ` (${fmtWt(n * 4)})` : ""}`;
    if (fam === "vol") return fmtVol(n) + (PER_CUP_OZ[canon] && n >= 24 ? ` (≈ ${fmtWt((n / 48) * PER_CUP_OZ[canon])})` : "");
    if (fam === "wt") return fmtWt(n);
    if (fam === "count") return canon === "eggs" ? `${plu(n, "egg")}${n >= 12 ? ` (buy ${fmtNum(Math.ceil(n / 12))} dozen)` : ""}` : fmtNum(n);
    return plu(n, fam.slice(5));
  });
  return parts.join(" + ") + (unknown && parts.length ? " + a bit more" : "");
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

// ---------- tabs & screens (the address bar remembers where you are, so Back works) ----------
const TABS = ["days", "sweets", "wine", "snacks", "shopping", "chat"];
let currentDay = null;
document.querySelectorAll(".tabs button").forEach((b) => {
  b.onclick = () => (location.hash = b.dataset.tab);
});
function route() {
  const [name, arg] = (location.hash.slice(1) || localStorage.getItem("xmas:tab") || "days").split("/");
  if (name === "day" && DAYS.includes(arg)) {
    currentDay = arg;
    showScreen("day");
  } else {
    showScreen(TABS.includes(name) ? name : "days");
  }
}
function showScreen(name) {
  const tab = name === "day" ? "days" : name;
  document.querySelectorAll(".tabs button").forEach((b) => b.setAttribute("aria-selected", b.dataset.tab === tab));
  document.querySelectorAll(".tab").forEach((s) => (s.hidden = s.id !== `tab-${name}`));
  if (name === "day") renderDayScreen();
  if (name === "chat") scrollChat();
  if (name !== "day") localStorage.setItem("xmas:tab", name);
  window.scrollTo(0, 0);
}
window.addEventListener("hashchange", route);

// ---------- photos ----------
let photoIdx = 0;
let photoTimer = null;

// Each photo becomes a CSS class (.ph-0, .ph-1, …) so day banners and the page background
// can reuse it without copying the image data around on every update.
let photoCssKey = "";
// ---------- duplicate photos ----------
// Each photo gets a tiny "looks like" fingerprint (an 8x8 brightness pattern), so the same picture
// uploaded twice, even from different phones, is recognised as a duplicate.
const fpCache = new Map();
async function fingerprint(dataUrl) {
  const img = await createImageBitmap(await (await fetch(dataUrl)).blob());
  const c = document.createElement("canvas");
  c.width = c.height = 8;
  const g = c.getContext("2d");
  g.drawImage(img, 0, 0, 8, 8);
  const px = g.getImageData(0, 0, 8, 8).data;
  const lum = [];
  for (let i = 0; i < px.length; i += 4) lum.push(px[i] * 0.299 + px[i + 1] * 0.587 + px[i + 2] * 0.114);
  const avg = lum.reduce((a, b) => a + b, 0) / lum.length;
  return lum.map((v) => (v > avg ? "1" : "0")).join("");
}
const sameLook = (a, b) => {
  let d = 0;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i] && ++d > 3) return false;
  return true;
};
const fpOf = (p) => p.fp || fpCache.get(p.id);
// Work out fingerprints for photos uploaded before this existed (and save them for everyone).
let fpBusy = false;
async function fillFingerprints() {
  if (fpBusy) return;
  fpBusy = true;
  try {
    for (const p of state.photos) {
      if (fpOf(p)) continue;
      const fp = await fingerprint(p.data).catch(() => "");
      if (!fp) continue;
      fpCache.set(p.id, fp);
      store.update("photos", p.id, { fp }).catch(() => {});
    }
  } finally {
    fpBusy = false;
  }
  renderPhotos();
}
// The photos to show: the first copy of each, oldest first.
function uniquePhotos() {
  const keep = [];
  for (const p of state.photos) {
    const fp = fpOf(p);
    if (fp && keep.some((k) => fpOf(k) && sameLook(fpOf(k), fp))) continue;
    keep.push(p);
  }
  return keep;
}
const duplicatePhotos = () => {
  const keep = new Set(uniquePhotos().map((p) => p.id));
  return state.photos.filter((p) => !keep.has(p.id));
};

function updatePhotoCss() {
  const key = uniquePhotos().map((p) => p.id).join(",");
  if (key === photoCssKey) return;
  photoCssKey = key;
  let tag = $("#photo-css");
  if (!tag) {
    tag = document.createElement("style");
    tag.id = "photo-css";
    document.head.append(tag);
  }
  tag.textContent = uniquePhotos().map((p, i) => `.ph-${i}{background-image:url("${p.data}")}`).join("\n");
  renderDays();
}

function renderPhotos() {
  if (state.photos.some((p) => !fpOf(p))) fillFingerprints();
  updatePhotoCss();
  const photos = uniquePhotos();
  const dupes = duplicatePhotos();
  $("#photo-dupes").innerHTML = dupes.length
    ? `${dupes.length} duplicate photo${dupes.length === 1 ? " is" : "s are"} hidden. <button class="link" id="remove-dupes">Remove ${dupes.length === 1 ? "it" : "them"}</button>`
    : "";
  if (dupes.length) $("#remove-dupes").onclick = async () => {
    if (!confirm(`Delete ${dupes.length} duplicate photo${dupes.length === 1 ? "" : "s"} for everyone? One copy of each stays.`)) return;
    for (const p of dupes) await store.remove("photos", p.id);
  };
  const grid = $("#photo-grid");
  grid.innerHTML = photos.length
    ? photos.map((p, i) => `<button class="thumb ph-${i}" data-photo="${i}" aria-label="Open photo ${i + 1}"></button>`).join("")
    : `<p class="muted small">No photos yet. Add some from your camera roll and they'll show up behind each day's heading.</p>`;
  grid.querySelectorAll("[data-photo]").forEach((t) => (t.onclick = () => openViewer(+t.dataset.photo)));
  // the page background slowly cycles through the photos
  clearInterval(photoTimer);
  const setBg = () => ($("#bg").className = photos.length ? `ph-${photoIdx++ % photos.length}` : "");
  setBg();
  if (photos.length > 1) photoTimer = setInterval(setBg, 12000);
  if (viewerIdx !== null) showViewer();
}
$("#tab-chat [data-upload]").onchange = (e) => uploadPhotos([...e.target.files]);

let viewerIdx = null;
const viewer = $("#photo-viewer");
function openViewer(i) {
  viewerIdx = i;
  showViewer();
  viewer.showModal();
}
function showViewer() {
  const list = uniquePhotos();
  const n = list.length;
  if (!n) { viewer.close(); return; }
  viewerIdx = ((viewerIdx % n) + n) % n;
  const p = list[viewerIdx];
  $("#pv-img").src = p.data;
  $("#pv-by").textContent = `${viewerIdx + 1} of ${n}${p.by ? " · 📷 " + p.by : ""}`;
}
viewer.addEventListener("close", () => (viewerIdx = null));
$("#pv-prev").onclick = () => { viewerIdx--; showViewer(); };
$("#pv-next").onclick = () => { viewerIdx++; showViewer(); };
$("#pv-close").onclick = () => viewer.close();
$("#pv-remove").onclick = async () => {
  const p = uniquePhotos()[viewerIdx];
  if (p && confirm("Remove this photo for everyone?")) await store.remove("photos", p.id);
};

// Shrink a photo so it fits comfortably in the database (each entry must stay under 1 MB).
async function shrink(file, limit = 1400) {
  const img = await createImageBitmap(file);
  for (const [max, q] of [[1400, 0.75], [1100, 0.7], [900, 0.65], [700, 0.6], [500, 0.6]].filter(([m]) => m <= limit)) {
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
  let skipped = 0;
  const seen = state.photos.map(fpOf).filter(Boolean);
  for (const [i, f] of files.entries()) {
    status.textContent = `Uploading photo ${i + 1} of ${files.length}…`;
    try {
      const data = await shrink(f);
      const fp = await fingerprint(data);
      if (seen.some((s) => sameLook(s, fp))) { skipped++; continue; }
      seen.push(fp);
      await store.add("photos", { data, fp, by: me });
    } catch (err) {
      console.error(err);
      alert(`Couldn't add ${f.name}. ${store.mode === "local" ? "(Preview mode can only hold a few photos.)" : ""}`);
    }
  }
  status.textContent = skipped ? `Skipped ${skipped} photo${skipped === 1 ? "" : "s"} already in the album.` : "";
  if (skipped) setTimeout(() => (status.textContent = ""), 6000);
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
const SPECIAL = { Sweets: { icon: "🍪", noun: "treat" }, Wine: { icon: "🍷", noun: "wine" }, Snacks: { icon: "🥨", noun: "snack or drink" }, Activity: { icon: "⛸️", noun: "activity" } };
const SUPPLY_ICON = { Breakfast: "🥯", Snack: "🥨", Drink: "🥤" };
// Supply items are "on hand" from their day (or the whole stay if no day) onwards.
const supplyOn = (day, kinds) => itemsFor("Snacks").filter((s) => kinds.includes(s.supplyKind || "Snack") && (!s.day || s.day <= day));
const isSpecial = (slot) => slot in SPECIAL;
const itemsFor = (slot, day) => state.meals.filter((m) => m.slot === slot && (day === undefined || m.day === day));
const plur = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;

// Rough sort order for times people type ("9am", "2:30 pm", "14:00", "morning", "after dinner").
function timeKey(t = "") {
  const s = String(t).toLowerCase();
  const m = s.match(/(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/);
  if (m) {
    let h = +m[1] % 12;
    if (m[3] === "pm" || (!m[3] && +m[1] >= 1 && +m[1] <= 6)) h += 12;
    if (!m[3] && +m[1] >= 13) h = +m[1];
    return h * 60 + (+m[2] || 0);
  }
  if (/morning|breakfast/.test(s)) return 9 * 60;
  if (/lunch|noon|midday/.test(s)) return 12 * 60;
  if (/afternoon/.test(s)) return 15 * 60;
  if (/evening|dinner|night/.test(s)) return 18 * 60;
  return 24 * 60;
}

function dishMeta(d, chef = "") {
  const ings = (d.ingredients || []).length;
  return [
    d.slot === "Activity" && [d.time && "🕒 " + esc(d.time), d.where && "📍 " + esc(d.where), d.going && "👥 " + esc(d.going)].filter(Boolean).join(" · "),
    d.slot === "Snacks" && [SUPPLY_ICON[d.supplyKind || "Snack"] + " " + (d.supplyKind || "Snack"), d.where && "from " + esc(d.where), d.buy && "🛒 on list"].filter(Boolean).join(" · "),
    d.slot === "Wine" && [d.vintage, d.wineType, d.bottles && plur(+d.bottles, "bottle"), d.value && `≈ $${d.value} ea${d.valueEst ? " (est.)" : ""}`].filter(Boolean).join(" · "),
    d.cook && d.cook !== chef && "🙋 " + esc(d.cook),
    d.slot === "Wine" && d.buy && "🛒 to buy",
    (d.recipe || d.recipePhoto || d.recipeUrl) && "📖 recipe",
    d.slot !== "Wine" && ings && `🛒 ${plur(ings, "item")}`,
    d.notes && esc(d.notes),
  ].filter(Boolean).join(" · ");
}
const dishButton = (d, chef) =>
  `<button class="dish ${d.slot === "Wine" ? "wine-" + (d.wineType || "Other").toLowerCase().replace(/é/g, "e") : ""}" data-edit="${d.id}">
    ${d.label ? `<img class="label-thumb" src="${d.label}" alt="" />` : ""}<b>${esc(d.dish)}</b><span class="meta">${dishMeta(d, chef)}</span></button>`;

// ---------- wine pairing ideas (matched from dish names) ----------
const PAIRINGS = [
  [/oyster|clam|mussel/i, "Champagne, Muscadet or Chablis", ["Sparkling", "White"]],
  [/sashimi|sushi|crudo|tuna|\braw\b/i, "Dry Riesling, Grüner Veltliner or Champagne", ["White", "Sparkling"]],
  [/lobster|crab|scallop|shrimp/i, "White Burgundy or a richer Chardonnay", ["White"]],
  [/prime rib|rib roast|steak|beef|tenderloin|brisket/i, "Cabernet Sauvignon, Bordeaux or Barolo", ["Red"]],
  [/lamb/i, "Rioja or Syrah", ["Red"]],
  [/pierog|kielbasa|sausage|bratwurst/i, "Off-dry Riesling or Grüner Veltliner (or a cold lager)", ["White"]],
  [/\bham\b/i, "Pinot Noir or off-dry Riesling", ["Red", "White"]],
  [/turkey|chicken|duck/i, "Pinot Noir, Beaujolais or Chardonnay", ["Red", "White"]],
  [/salmon|cod|haddock|halibut|fish/i, "Pinot Noir, Sancerre or rosé", ["Red", "White", "Rosé"]],
  [/chowder|stew|bisque/i, "Chardonnay", ["White"]],
  [/pasta|lasagna|pizza|tomato/i, "Chianti or Barbera", ["Red"]],
  [/cheese|charcuterie/i, "Champagne, or Port with the blue cheese", ["Sparkling", "Dessert"]],
  [/veggie|crudit|salad/i, "Sauvignon Blanc", ["White"]],
  [/pancake|waffle|brunch|\beggs?\b|omelet|quiche/i, "Mimosas (sparkling wine + OJ)", ["Sparkling"]],
  [/\bpies?\b|cake|cookie|chocolate|dessert|\btarts?\b|fudge|brownie|candy/i, "Port, Sauternes or Moscato d'Asti", ["Dessert", "Sparkling"]],
];
function pairingsFor(dishes) {
  const out = [];
  for (const [re, text, types] of PAIRINGS) {
    const hits = dishes.filter((d) => re.test(d.dish));
    if (hits.length && !out.some((o) => o.text === text)) out.push({ text, types, dishes: hits.map((d) => d.dish) });
  }
  return out;
}
function fromCellar(types) {
  return itemsFor("Wine").filter((w) => !w.buy && types.includes(w.wineType || "Other")).map((w) => w.dish);
}
function pairingHtml(dishes) {
  const ps = pairingsFor(dishes);
  if (!ps.length) return "";
  return `<div class="pairing">🍷 <b>Pairs with</b><ul>${ps.map((p) => {
    const have = fromCellar(p.types);
    return `<li><span class="muted">${esc(p.dishes.join(", "))}:</span> ${esc(p.text)}${have.length ? ` <span class="have">· in the cellar: ${esc(have.slice(0, 3).join(", "))}</span>` : ""}</li>`;
  }).join("")}</ul></div>`;
}

function dayHead(day, big = false) {
  const n = uniquePhotos().length;
  const photo = n ? `has-photo ph-${(DAYS.indexOf(day) + 1) % n}` : "";
  return `<div class="day-head ${photo} ${big ? "big" : ""}"><h2>${fmtDay(day)}</h2>${DAY_LABELS[day] ? `<div class="day-label">${esc(DAY_LABELS[day])}</div>` : ""}${headcount(day)}</div>`;
}

// Courses per meal. Meals not listed (Snacks & drinks) are one simple list.
const COURSES = { Dinner: ["Appetizer", "Main", "Side"], Lunch: ["Main", "Side"], Breakfast: ["Main", "Side"] };
const COURSE_TITLE = { Appetizer: "Appetizers", Main: "Mains", Side: "Sides" };
// Dishes saved before courses existed: make a sensible guess from the notes.
function courseOf(d) {
  const list = COURSES[d.slot];
  if (!list) return "";
  if (list.includes(d.course)) return d.course;
  if (/\bto start\b|appetizer|starter/i.test(d.notes || "") && list.includes("Appetizer")) return "Appetizer";
  if (/\bside\b/i.test(d.notes || "")) return "Side";
  return "Main";
}

function onHand(day, slot) {
  const kinds = slot === "Breakfast" ? ["Breakfast"] : slot === "Snacks & drinks" ? ["Snack", "Drink"] : null;
  if (!kinds) return "";
  const list = supplyOn(day, kinds);
  return list.length
    ? `<div class="on-hand">${slot === "Breakfast" ? "🥯 Also on hand" : "🥨 In the house"}: ${esc(list.map((s) => s.dish).join(", "))} <a href="#snacks" class="small">edit</a></div>`
    : "";
}

function slotHtml(day, slot) {
  const dishes = state.meals.filter((m) => m.day === day && m.slot === slot);
  const chef = chefOf(day, slot);
  const courses = COURSES[slot];
  const body = courses
    ? `<div class="courses">${courses.map((c) => {
        const list = dishes.filter((d) => courseOf(d) === c);
        return `<div class="course">
          <div class="course-head"><span>${COURSE_TITLE[c]}</span>
            <button class="link small" data-add="${day}|${esc(slot)}|${c}">+ Add</button></div>
          ${list.map((d) => dishButton(d, chef)).join("") || `<div class="empty">—</div>`}
        </div>`;
      }).join("")}</div>`
    : (dishes.map((d) => dishButton(d, chef)).join("") || `<div class="empty">Nothing planned yet</div>`);
  return `<div class="slot">
    <div class="slot-head">
      <span class="slot-name">${esc(slot)}</span>
      ${chefSelect(day, slot)}
      ${courses ? "" : `<button class="btn ghost small" data-add="${day}|${esc(slot)}">+ Add</button>`}
    </div>
    ${body}
    ${onHand(day, slot)}
    ${pairingHtml(dishes)}
  </div>`;
}

// The Days tab: one tappable card per day with a short summary.
function renderDays() {
  $("#days-list").innerHTML = DAYS.map((day) => {
    const lines = (DAY_SLOTS[day] || MEAL_SLOTS).map((slot) => {
      const dishes = state.meals.filter((m) => m.day === day && m.slot === slot);
      const chef = chefOf(day, slot);
      if (!dishes.length && !chef) return "";
      return `<div class="sum-line"><span class="sum-slot">${esc(slot)}</span>
        <span>${chef ? `<span class="sum-chef">👩‍🍳 ${esc(chef)}</span>` : ""}${esc(dishes.map((d) => d.dish).join(", "))}</span></div>`;
    }).join("");
    const extras = ["Activity", "Sweets", "Wine"].map((slot) => {
      const list = itemsFor(slot, day).sort((a, b) => timeKey(a.time) - timeKey(b.time));
      return list.length ? `<div class="sum-line"><span class="sum-slot">${SPECIAL[slot].icon}</span><span>${esc(list.map((d) => d.dish).join(", "))}</span></div>` : "";
    }).join("");
    return `<a class="card day day-card ${day === todayIso ? "today" : ""}" href="#day/${day}" id="day-${day}">
      ${dayHead(day)}
      <div class="day-summary">${lines + extras || `<div class="empty">Nothing planned yet · tap to plan</div>`}</div>
      <span class="chev" aria-hidden="true">›</span>
    </a>`;
  }).join("");
  if (!$("#tab-day").hidden) renderDayScreen();
  renderSpecial("Sweets");
  renderSpecial("Wine");
  renderSupply();
}

// One day's own screen.
function renderDayScreen() {
  const day = currentDay;
  if (!day) return;
  const i = DAYS.indexOf(day);
  const el = $("#tab-day");
  const special = (slot) => {
    const list = itemsFor(slot, day).sort((a, b) => timeKey(a.time) - timeKey(b.time));
    return `<div class="slot ${slot === "Activity" ? "activities" : ""}">
      <div class="slot-head"><span class="slot-name">${SPECIAL[slot].icon} ${slot === "Activity" ? "Activities" : slot}</span>
        <button class="btn ghost small" data-new="${slot}" data-day="${day}">+ Add ${SPECIAL[slot].noun}</button></div>
      ${list.length ? list.map((d) => dishButton(d)).join("") : `<div class="empty">None yet</div>`}
    </div>`;
  };
  el.innerHTML = `
    <div class="day-nav">
      <a href="#days" class="btn ghost small">‹ All days</a>
      <span class="row">
        ${i > 0 ? `<a href="#day/${DAYS[i - 1]}" class="btn ghost small" aria-label="Previous day">← ${shortDay(DAYS[i - 1])}</a>` : ""}
        ${i < DAYS.length - 1 ? `<a href="#day/${DAYS[i + 1]}" class="btn ghost small" aria-label="Next day">${shortDay(DAYS[i + 1])} →</a>` : ""}
      </span>
    </div>
    <div class="card day">
      ${dayHead(day, true)}
      ${special("Activity")}
      ${(DAY_SLOTS[day] || MEAL_SLOTS).map((slot) => slotHtml(day, slot)).join("")}
      ${special("Sweets")}
      ${special("Wine")}
      <div class="slot"><button class="btn ghost" id="shop-this-day">🛒 Shopping list for ${shortDay(day)}</button></div>
    </div>`;
  bindDishButtons(el);
  el.querySelectorAll("[data-add]").forEach((b) => {
    const [d, slot, course] = b.dataset.add.split("|");
    b.onclick = () => openDish({ day: d, slot, course });
  });
  el.querySelectorAll("[data-chef]").forEach((sel) => {
    const [d, slot] = sel.dataset.chef.split("|");
    sel.onchange = async () => {
      let chef = sel.value;
      if (chef === "__add") {
        chef = await addChef();
        if (chef === null) return renderDayScreen();
      }
      await store.set("slots", slotId(d, slot), { chef });
    };
  });
  $("#shop-this-day").onclick = () => {
    dayFilter.clear();
    dayFilter.add(day);
    location.hash = "shopping";
    renderShopping();
  };
}

function bindDishButtons(el) {
  el.querySelectorAll("[data-edit]").forEach((b) => {
    b.onclick = () => openDish(state.meals.find((m) => m.id === b.dataset.edit));
  });
  el.querySelectorAll("[data-new]").forEach((b) => {
    b.onclick = () => openDish({ slot: b.dataset.new, day: b.dataset.day || "" });
  });
}

// ---------- snacks & drinks supply ----------
function renderSupply() {
  const list = itemsFor("Snacks");
  const el = $("#snacks-list");
  const groups = ["Breakfast", "Snack", "Drink"].map((k) => [k, list.filter((s) => (s.supplyKind || "Snack") === k)]).filter(([, l]) => l.length);
  el.innerHTML = groups.length
    ? groups.map(([k, l]) => `<div class="card"><h3 class="group-title">${SUPPLY_ICON[k]} ${k === "Breakfast" ? "Breakfast options" : k + "s"}</h3>
        ${l.map((d) => dishButton(d)).join("")}
        <button class="link small add-more" data-new="Snacks" data-kind="${k}">+ Add ${k.toLowerCase()}</button></div>`).join("")
    : `<div class="card empty">Nothing yet. Tap <b>+ Add</b> to start the list.</div>`;
  bindDishButtons(el);
  el.querySelectorAll("[data-kind]").forEach((b) => (b.onclick = () => openDish({ slot: "Snacks", day: "", supplyKind: b.dataset.kind, buy: true })));
}

// ---------- sweets & wine tabs ----------
function renderSpecial(slot) {
  const list = itemsFor(slot);
  const groups = [["", "Any time"], ...DAYS.map((d) => [d, fmtDay(d)])]
    .map(([d, label]) => [label, list.filter((m) => (m.day || "") === d)])
    .filter(([, l]) => l.length);
  const el = $(slot === "Sweets" ? "#sweets-list" : "#wine-list");
  el.innerHTML = groups.length
    ? groups.map(([label, l]) => `<div class="card"><h3 class="group-title">${esc(label)}</h3>${l.map((d) => dishButton(d)).join("")}</div>`).join("")
    : `<div class="card empty">Nothing yet. Tap <b>+ Add</b> to start the list.</div>`;
  if (slot === "Wine") {
    const ideas = DAYS.flatMap((d) => [...(DAY_SLOTS[d] || MEAL_SLOTS), "Sweets"].map((s) => {
      const dishes = state.meals.filter((m) => m.slot === s && (m.day === d || (s === "Sweets" && false)));
      const html = pairingHtml(dishes);
      return html ? `<div class="idea"><div class="idea-when">${shortDay(d)} · ${esc(s)}</div>${html}</div>` : "";
    })).join("");
    $("#pairings").innerHTML = ideas
      ? `<details class="card pairings" ${localStorage.getItem("xmas:pairOpen") === "0" ? "" : "open"}>
          <summary><b>🍽️ Pairing ideas for our menu</b></summary>${ideas}</details>`
      : "";
    const nLabels = list.filter((w) => w.label).length;
    $("#share-labels").hidden = !nLabels;
    $("#share-labels").textContent = `📤 Share ${plur(nLabels, "label")} for Claude`;
    // One row per bottle: price and what it goes with, priciest first.
    const rows = [...list].sort((a, b) => (+b.value || 0) - (+a.value || 0) || a.dish.localeCompare(b.dish));
    $("#bottle-list").innerHTML = list.length
      ? `<details class="card bottle-list" ${localStorage.getItem("xmas:listOpen") === "0" ? "" : "open"}>
          <summary><b>📋 Every bottle: price &amp; pairings</b></summary>
          <table><thead><tr><th>Wine</th><th>≈ $</th><th>Pairs with</th></tr></thead><tbody>
          ${rows.map((w) => `<tr data-edit="${w.id}" class="wine-${(w.wineType || "Other").toLowerCase().replace(/é/g, "e")}">
            <td><b>${esc(w.dish)}</b><div class="muted small">${[w.vintage, w.wineType, +w.bottles > 1 && w.bottles + " bottles", w.day && shortDay(w.day)].filter(Boolean).map(esc).join(" · ")}</div></td>
            <td class="num">${w.value ? "$" + esc(w.value) : "–"}</td>
            <td>${esc(pairsWith(w))}</td></tr>`).join("")}
          </tbody></table></details>`
      : "";
    $("#bottle-list").querySelectorAll("tr[data-edit]").forEach((tr) => (tr.onclick = () => openDish(state.meals.find((m) => m.id === tr.dataset.edit))));
    const ld = $("#bottle-list details");
    if (ld) ld.ontoggle = () => localStorage.setItem("xmas:listOpen", ld.open ? "1" : "0");
    const det = $("#pairings details");
    if (det) det.ontoggle = () => localStorage.setItem("xmas:pairOpen", det.open ? "1" : "0");
    const value = list.filter((w) => !w.buy).reduce((n, w) => n + (+w.value || 0) * (+w.bottles || 1), 0);
    const bottles = list.reduce((n, w) => n + (+w.bottles || 0), 0);
    const byType = {};
    for (const w of list) byType[w.wineType || "Other"] = (byType[w.wineType || "Other"] || 0) + (+w.bottles || 0);
    const toBuy = list.filter((w) => w.buy).reduce((n, w) => n + (+w.bottles || 0), 0);
    $("#wine-summary").innerHTML = list.length
      ? `<b>${plur(bottles, "bottle")}</b>${value ? ` · ≈ <b>$${value.toLocaleString()}</b> in the cellar` : ""} · ${Object.entries(byType).filter(([, n]) => n).map(([t, n]) => `${n} ${t.toLowerCase()}`).join(" · ")}${toBuy ? ` · <b>${toBuy} to buy</b> (on the shopping list)` : ""}`
      : "What we're drinking, who's bringing it, what it's worth, and what still needs buying. Snap a label photo for each bottle.";
  }
  bindDishButtons(el);
}
document.querySelectorAll("#tab-sweets [data-new], #tab-wine [data-new], #tab-snacks [data-new]").forEach((b) => {
  b.onclick = () => openDish({ slot: b.dataset.new, day: "", ...(b.dataset.new === "Snacks" ? { buy: true } : {}) });
});

// What a bottle goes with: the note if it names food, else a guess from the grape or region.
const GOES_WITH = [
  [/champagne|cr[eé]mant|prosecco|cava|sparkling|brut/i, "Oysters, cheese, anything salty or fried"],
  [/sauvignon|fum[eé]|sancerre|pouilly/i, "Oysters, sashimi, goat cheese, salads"],
  [/pinot grigio|pinot gris|albari|vermentino/i, "Light seafood, veggies, cheese platter"],
  [/chardonnay|burgundy|chablis/i, "Lobster, scallops, chicken"],
  [/chenin|riesling/i, "Chicken, pork, pierogi, spicy food"],
  [/pinot noir/i, "Salmon, chicken, turkey, mushrooms"],
  [/brunello|barolo|nobile|chianti|sangiovese|toscan|tuscan/i, "Prime rib, steak, red-sauce pasta, aged cheese"],
  [/pauillac|m[eé]doc|cabernet|napa|bordeaux|pessac|margaux/i, "Prime rib, steak, lamb"],
  [/[eé]milion|pomerol|merlot|bourg/i, "Prime rib, roasts, mushrooms"],
  [/zinfandel|shiraz|syrah|rh[oô]ne|ch[aâ]teauneuf|grenache/i, "Prime rib, sausages, BBQ"],
  [/rioja|tempranillo|ribera|cigales/i, "Roasts, lamb, chorizo, hard cheese"],
];
function pairsWith(w) {
  if (w.notes && /\b(with|prime rib|steak|oyster|sashimi|lobster|pasta|cheese|chicken|salmon|pizza|kielbasa|pierogi|roast|seafood)/i.test(w.notes)) return w.notes;
  const hit = GOES_WITH.find(([re]) => re.test(w.dish || ""));
  if (hit) return hit[1];
  return { Red: "Red meat, roasts, hard cheese", White: "Seafood, chicken, cheese", Sparkling: "Oysters, cheese, salty snacks",
    "Rosé": "Seafood, salads, cheese", Dessert: "Cookies, blue cheese" }[w.wineType] || (w.notes || "");
}

// ---------- rough retail price guide (US $ per bottle) ----------
const PRICE_GUIDE = [
  [/opus one/i, 450, "Opus One"],
  [/dom p[eé]rignon|cristal|\bkrug\b|salon/i, 280, "prestige Champagne"],
  [/caymus|silver oak|jordan|stag'?s leap/i, 90, "this Napa producer"],
  [/veuve|clicquot|mo[eë]t|bollinger|taittinger|laurent[- ]perrier|piper|ruinart|billecart/i, 60, "big-house Champagne"],
  [/champagne/i, 55, "Champagne"],
  [/cr[eé]mant/i, 25, "Crémant"],
  [/prosecco|cava/i, 15, "Prosecco / Cava"],
  [/barolo|barbaresco|brunello|amarone/i, 65, "Barolo / Brunello"],
  [/ch[aâ]teauneuf/i, 50, "Châteauneuf-du-Pape"],
  [/pauillac|margaux|julien|pomerol|[eé]milion/i, 70, "classed Bordeaux"],
  [/bordeaux/i, 30, "Bordeaux"],
  [/meursault|puligny|chassagne|gevrey|vosne|chambolle|nuits/i, 80, "village Burgundy"],
  [/burgundy|bourgogne/i, 35, "Burgundy"],
  [/chablis/i, 35, "Chablis"],
  [/sancerre|pouilly/i, 32, "Sancerre"],
  [/napa/i, 60, "Napa"],
  [/sauternes|tokaji|ice ?wine/i, 40, "dessert wine"],
  [/\bport\b|porto/i, 25, "Port"],
  [/rioja/i, 22, "Rioja"],
  [/chianti/i, 20, "Chianti"],
  [/muscadet/i, 15, "Muscadet"],
  [/gr[uü]ner/i, 18, "Grüner Veltliner"],
  [/riesling/i, 20, "Riesling"],
  [/pinot noir/i, 25, "Pinot Noir"],
  [/cabernet|\bcab\b/i, 25, "Cabernet"],
  [/syrah|shiraz/i, 20, "Syrah"],
  [/malbec/i, 16, "Malbec"],
  [/chardonnay/i, 20, "Chardonnay"],
  [/sauvignon blanc/i, 16, "Sauvignon Blanc"],
  [/pinot gri[gs]/i, 15, "Pinot Grigio"],
  [/moscato/i, 14, "Moscato"],
];
const TYPE_PRICE = { Red: 20, White: 18, Sparkling: 20, "Rosé": 16, Dessert: 25, Other: 20 };
function priceGuess(name, type) {
  const hit = PRICE_GUIDE.find(([re]) => re.test(name || ""));
  return hit ? { price: hit[1], why: hit[2] } : { price: TYPE_PRICE[type] || 20, why: `an everyday ${String(type || "bottle").toLowerCase()}` };
}
function updatePriceHint() {
  if (!editing || editing.slot !== "Wine") return;
  const g = priceGuess(form.dish.value, form.wineType.value);
  form.value.placeholder = `≈ ${g.price}`;
  const hint = $("#price-hint");
  hint.hidden = false;
  hint.innerHTML = `Typical price for ${esc(g.why)}: about <b>$${g.price}</b>${form.value.value ? "" : " (used if left blank)"}
    <button type="button" class="link small" id="use-price">Use $${g.price}</button>`;
  $("#use-price").onclick = () => { form.value.value = g.price; updatePriceHint(); };
}

// Gather label photos into files the phone can share/save (to send to Claude for values and notes).
async function shareLabels() {
  const wines = itemsFor("Wine").filter((w) => w.label);
  const files = await Promise.all(wines.map(async (w, i) => {
    const blob = await (await fetch(w.label)).blob();
    const name = `${String(i + 1).padStart(2, "0")}-${(w.vintage ? w.vintage + "-" : "") + w.dish}`.replace(/[^\w-]+/g, "-").slice(0, 60);
    return new File([blob], name + ".jpg", { type: "image/jpeg" });
  }));
  if (navigator.canShare?.({ files })) {
    try { await navigator.share({ files, title: "Wine labels" }); return; } catch (e) { if (e.name === "AbortError") return; }
  }
  for (const f of files) { // fallback: download each one
    const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(f), download: f.name });
    a.click();
    await new Promise((r) => setTimeout(r, 300));
  }
}
$("#share-labels").onclick = shareLabels;

// ---------- dish dialog (meals, sweets and wine) ----------
const dlg = $("#dish-dialog");
const form = $("#dish-form");
let editing = null;
form.day.innerHTML = `<option value="">Any time</option>` + DAYS.map((d) => `<option value="${d}">${fmtDay(d)}</option>`).join("");

function openDish(meal) {
  editing = meal;
  const special = isSpecial(meal.slot);
  const wine = meal.slot === "Wine";
  const what = special ? SPECIAL[meal.slot].noun : meal.slot.toLowerCase();
  $("#dish-dialog-title").textContent = `${meal.id ? "Edit" : "Add"} ${what}${!special && meal.day ? " · " + shortDay(meal.day) : ""}`;
  $("#dish-label").textContent = wine ? "Wine" : special ? "What" : "Dish";
  form.dish.value = meal.dish || "";
  form.dish.placeholder = wine ? "e.g. Napa cabernet" : special ? "e.g. Gingerbread cookies" : "e.g. Lobster stew";
  $("#day-field").hidden = !special;
  const courses = COURSES[meal.slot];
  $("#course-field").hidden = !courses;
  if (courses) {
    form.course.innerHTML = courses.map((c) => `<option value="${c}">${c}</option>`).join("");
    form.course.value = meal.id ? courseOf(meal) : meal.course || "Main";
  }
  form.day.value = meal.day || "";
  $("#wine-fields").hidden = !wine;
  form.wineType.value = meal.wineType || "Red";
  form.bottles.value = meal.bottles ?? (meal.id ? "" : 2);
  form.buy.checked = !!meal.buy;
  form.vintage.value = meal.vintage || "";
  form.value.value = meal.valueEst ? "" : meal.value || "";
  $("#price-hint").hidden = true;
  $("#label-field").hidden = !wine;
  labelData = meal.label || "";
  showLabel();
  const activity = meal.slot === "Activity";
  $("#activity-fields").hidden = !activity;
  form.time.value = meal.time || "";
  form.whereAct.value = meal.where || "";
  form.going.value = meal.going || "";
  const supply = meal.slot === "Snacks";
  $("#supply-fields").hidden = !supply;
  form.supplyKind.value = meal.supplyKind || "Snack";
  form.where.value = meal.where || "";
  form.supplyBuy.checked = !!meal.buy;
  if (activity) {
    $("#dish-label").textContent = "Activity";
    form.dish.placeholder = "e.g. Ice skating";
    $("#day-field").firstChild.textContent = "Day";
  } else if (supply) {
    $("#dish-label").textContent = "What";
    form.dish.placeholder = "e.g. Bagels";
    $("#day-field").firstChild.textContent = "Available from";
  } else {
    $("#day-field").firstChild.textContent = "Day";
  }
  $("#ingredients-field").hidden = wine || supply || activity;
  $("#recipe-field").hidden = wine || supply || activity;
  form.recipe.value = meal.recipe || "";
  form.recipeUrl.value = meal.recipeUrl || "";
  form.batches.value = "1";
  recipePhoto = meal.recipePhoto || "";
  showRecipePhoto();
  $("#recipe-pull-note").hidden = true;
  $("#recipe-read").hidden = !(meal.recipe || meal.recipePhoto);
  $("#cook-field").hidden = activity;
  $("#cook-label").textContent = wine ? "Who's bringing it" : supply ? "Who's getting it" : "Who's making / bringing it";
  $("#cook-hint").hidden = special;
  form.cook.value = meal.id ? meal.cook || (special ? "" : chefOf(meal.day, meal.slot)) : special ? "" : chefOf(meal.day, meal.slot);
  $("#chef-list").innerHTML = chefNames().map((n) => `<option value="${esc(n)}">`).join("");
  form.notes.placeholder = wine ? "e.g. for the prime rib" : activity ? "e.g. book ahead, bring skates, $12 each" : "e.g. gluten-free, make the day before";
  form.notes.value = meal.notes || "";
  form.ingredients.value = (meal.ingredients || []).map((i) => (i.qty ? `${i.qty} ${i.name}` : i.name)).join("\n");
  $("#dish-delete").hidden = !meal.id;
  updatePriceHint();
  dlg.showModal();
}
form.dish.addEventListener("input", updatePriceHint);
form.wineType.addEventListener("change", updatePriceHint);
form.value.addEventListener("input", updatePriceHint);

let recipePhoto = "";
function showRecipePhoto() {
  $("#recipe-photo-preview").hidden = !recipePhoto;
  $("#recipe-photo-remove").hidden = !recipePhoto;
  if (recipePhoto) $("#recipe-photo-preview").src = recipePhoto;
}
$("#recipe-photo-input").onchange = async (e) => {
  const f = e.target.files[0];
  if (!f) return;
  try { recipePhoto = await shrink(f, 1100); } catch { alert("That photo is too big. Try a closer crop."); }
  showRecipePhoto();
  e.target.value = "";
};
$("#recipe-photo-remove").onclick = () => { recipePhoto = ""; showRecipePhoto(); };

// Copy the recipe's ingredients into "Ingredients to buy", scaled by batches, skipping ones already there.
$("#recipe-pull").onclick = () => {
  const note = $("#recipe-pull-note");
  const found = recipeIngredients(form.recipe.value);
  note.hidden = false;
  if (!found.length) {
    note.textContent = form.recipe.value.trim()
      ? "Couldn't spot the ingredients. Put them under a line that says \"Ingredients\", one per line."
      : "Paste the recipe in the box above first.";
    return;
  }
  const k = +form.batches.value || 1;
  const have = new Set(form.ingredients.value.split("\n").map(parseIngredient).filter(Boolean).map((i) => i.key));
  const add = found.map((l) => scaleLine(l, k)).filter((l) => { const p = parseIngredient(l); return p && !have.has(p.key); });
  form.ingredients.value = [form.ingredients.value.trim(), ...add].filter(Boolean).join("\n");
  note.textContent = add.length
    ? `Added ${plur(add.length, "ingredient")}${k !== 1 ? ` (×${fmtNum(k)} batches)` : ""}. Delete any you already have (salt, flour…) before saving.`
    : "Those ingredients are already in the list.";
  form.ingredients.scrollIntoView({ block: "nearest", behavior: "smooth" });
};

// A clean, big-text view of the recipe for cooking from.
const recipeDlg = $("#recipe-dialog");
function openRecipe(meal) {
  $("#recipe-title").textContent = meal.dish || "Recipe";
  $("#recipe-by").textContent = [meal.cook && `${meal.cook}'s`, meal.slot === "Sweets" ? "sweets" : meal.slot && meal.slot.toLowerCase(),
    meal.day && "· " + fmtDay(meal.day)].filter(Boolean).join(" ");
  const img = $("#recipe-photo-big");
  img.hidden = !meal.recipePhoto;
  if (meal.recipePhoto) img.src = meal.recipePhoto;
  const lines = String(meal.recipe || "").split(/\r?\n/);
  $("#recipe-body").innerHTML = lines.map((l) => {
    const t = l.trim();
    if (!t) return "";
    const plain = t.replace(/[:#*]/g, "").trim();
    if (ING_HEAD.test(plain) || STEP_HEAD.test(plain) || (/:$/.test(t) && t.length < 50)) return `<h4>${esc(t.replace(/^#+\s*/, ""))}</h4>`;
    return `<p>${esc(t)}</p>`;
  }).join("");
  const link = $("#recipe-link");
  const safe = /^https?:\/\//i.test(meal.recipeUrl || "") ? meal.recipeUrl : "";
  link.hidden = !safe;
  link.innerHTML = safe ? `<a href="${esc(safe)}" target="_blank" rel="noopener">Open the original recipe ↗</a>` : "";
  recipeDlg.showModal();
}
$("#recipe-close").onclick = () => recipeDlg.close();
$("#recipe-read").onclick = () => openRecipe({ ...editing, dish: form.dish.value, cook: form.cook.value, recipe: form.recipe.value,
  recipePhoto, recipeUrl: form.recipeUrl.value.trim() });

let labelData = "";
function showLabel() {
  $("#label-preview").hidden = !labelData;
  $("#label-remove").hidden = !labelData;
  if (labelData) $("#label-preview").src = labelData;
}
$("#label-input").onchange = async (e) => {
  const f = e.target.files[0];
  if (!f) return;
  labelData = await shrink(f, 700);
  showLabel();
  e.target.value = "";
};
$("#label-remove").onclick = () => { labelData = ""; showLabel(); };
$("#dish-cancel").onclick = () => dlg.close();
$("#dish-delete").onclick = async () => {
  if (confirm(`Delete "${editing.dish}"?`)) {
    await store.remove("meals", editing.id);
    dlg.close();
  }
};
form.onsubmit = async (e) => {
  e.preventDefault();
  const special = isSpecial(editing.slot);
  const wine = editing.slot === "Wine";
  const data = {
    day: special ? form.day.value : editing.day,
    slot: editing.slot,
    dish: form.dish.value.trim(),
    cook: form.cook.value.trim(),
    notes: form.notes.value.trim(),
    ingredients: wine ? [] : form.ingredients.value.split("\n").map(parseIngredient).filter(Boolean)
      .map(({ qty, name }) => ({ qty, name })),
  };
  if (wine) {
    const typed = form.value.value;
    Object.assign(data, { wineType: form.wineType.value, bottles: form.bottles.value, buy: form.buy.checked,
      vintage: form.vintage.value.trim(), label: labelData,
      value: typed || (editing.valueEst && editing.value && editing.dish === data.dish ? editing.value // keep an earlier estimate
        : String(priceGuess(data.dish, form.wineType.value).price)), valueEst: !typed });
  }
  if (!wine && editing.slot !== "Snacks" && editing.slot !== "Activity")
    Object.assign(data, { recipe: form.recipe.value.trim(), recipeUrl: form.recipeUrl.value.trim(), recipePhoto });
  if (COURSES[editing.slot]) data.course = form.course.value;
  if (editing.slot === "Activity") Object.assign(data, { ingredients: [], time: form.time.value.trim(), where: form.whereAct.value.trim(), going: form.going.value.trim() });
  if (editing.slot === "Snacks") Object.assign(data, { ingredients: [], supplyKind: form.supplyKind.value, where: form.where.value.trim(), buy: form.supplyBuy.checked });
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
    // "Any time" sweets/wine have no day: show them whatever the day filter.
    if (dayFilter.size && meal.day && !dayFilter.has(meal.day)) continue;
    const ings = meal.slot === "Wine"
      ? (meal.buy ? [{ qty: meal.bottles ? `${meal.bottles} bottle${+meal.bottles === 1 ? "" : "s"}` : "", name: meal.dish, category: "Drinks" }] : [])
      : meal.slot === "Snacks"
        ? (meal.buy ? [{ qty: "", name: meal.dish, category: meal.supplyKind === "Drink" ? "Drinks" : undefined,
            label: [meal.cook && `${meal.cook} getting`, meal.where && `@ ${meal.where}`].filter(Boolean).join(" ") || "snack supply" }] : [])
        : meal.ingredients || [];
    const section = meal.slot === "Wine" || meal.slot === "Snacks" ? "extra" : "meals";
    for (const ing of ings) {
      if (!ing || !ing.name) continue;
      const raw = ing.name.toLowerCase().replace(/\s+/g, " ");
      const canon = section === "meals" ? canonName(ing.name) : raw;
      const prefix = section === "meals" ? "ing:" : "add:";
      const key = prefix + canon;
      if (!byKey.has(key)) byKey.set(key, { key, oldKeys: new Set(), section, canon,
        name: section === "meals" && SAME_AS.some(([, to]) => to === canon) ? canon : ing.name, uses: [],
        category: ing.category || guessAisle(canon) });
      const item = byKey.get(key);
      item.oldKeys.add(prefix + raw); // ticks saved before ingredients were combined
      item.uses.push({ qty: ing.qty, dish: ing.label || meal.dish, day: meal.slot === "Snacks" ? "" : meal.day, as: raw !== canon ? ing.name : "" });
    }
  }
  const checked = new Set(state.checked.map((c) => c.key));
  const items = [...byKey.values()].map((i) => {
    const keys = [i.key, ...i.oldKeys];
    return { ...i, keys, done: keys.some((k) => checked.has(k)),
      total: i.section === "meals" ? totalQty(i.canon, i.uses.map((u) => u.qty)) : "" };
  });
  for (const x of state.extras) {
    items.push({ key: "extra:" + x.id, section: "extra", extraId: x.id, name: x.name, category: x.category || guessAisle(x.name),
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

  const listHtml = (list, empty) => {
    const groups = SHOPPING_CATEGORIES.map((cat) => [cat, list.filter((i) => i.category === cat)]).filter(([, l]) => l.length);
    return groups.length ? groups.map(([cat, l]) => `
      <div class="card group"><h3>${esc(cat)}</h3>
        ${l.sort((a, b) => a.done - b.done || a.name.localeCompare(b.name)).map((i) => `
          <label class="item ${i.done ? "done" : ""}">
            <input type="checkbox" data-key="${esc(i.key)}" data-keys="${esc((i.keys || [i.key]).join("|"))}" ${i.done ? "checked" : ""} />
            <span class="what">
              <span class="name">${esc(i.name)}${i.total ? ` — <b>${esc(i.total)}</b>`
                : i.uses.some((u) => u.qty) ? ` — <b>${esc(i.uses.map((u) => u.qty).filter(Boolean).join(" + "))}</b>` : ""}</span>
              <div class="for">${esc(i.uses.map((u) => {
                const where = u.day ? `${u.dish} (${shortDay(u.day)})` : u.dish;
                const amt = [u.qty, u.as].filter(Boolean).join(" ");
                return i.total && i.uses.length > 1 && amt ? `${where}: ${amt}` : where;
              }).join(" · "))}</div>
            </span>
            ${i.extraId ? `<button class="x" title="Remove" data-remove="${i.extraId}">×</button>` : ""}
          </label>`).join("")}
      </div>`).join("") : `<div class="card empty">${empty}</div>`;
  };
  const filterNote = dayFilter.size
    ? `<div class="card filter-note">Showing only ${[...dayFilter].sort().map(shortDay).join(", ")}. <button class="link" data-clear-filter>Show all days</button></div>`
    : "";
  for (const [section, el, count, empty] of [
    ["meals", "#shopping-meals", "#count-meals", "Nothing yet. Add ingredients to dishes on the Days tab."],
    ["extra", "#shopping-extra", "#count-extra", "Nothing extra yet. Add items above, or from Messages."],
  ]) {
    try {
      const all = items.filter((i) => i.section === section);
      $(count).textContent = all.filter((i) => !i.done).length || "";
      $(el).innerHTML = (section === "meals" ? filterNote : "") + listHtml(all.filter((i) => !(hideDone && i.done)), empty);
    } catch (err) {
      console.error(err);
      $(el).innerHTML = `<div class="card empty">Couldn't show this list (${esc(err.message)}). Please tell Natasha.</div>`;
    }
  }
  $("#tab-shopping").querySelectorAll("[data-clear-filter]").forEach((b) => (b.onclick = () => { dayFilter.clear(); renderShopping(); }));

  $("#tab-shopping").querySelectorAll("input[data-key]").forEach((cb) => {
    cb.onchange = () => toggleItem(cb.dataset.key, cb.checked, cb.dataset.keys.split("|"));
  });
  $("#tab-shopping").querySelectorAll("[data-remove]").forEach((b) => {
    b.onclick = (e) => { e.preventDefault(); store.remove("extras", b.dataset.remove); };
  });
}

async function toggleItem(key, done, keys = [key]) {
  if (key.startsWith("extra:")) return store.update("extras", key.slice(6), { done });
  const existing = state.checked.filter((c) => keys.includes(c.key));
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
route();
