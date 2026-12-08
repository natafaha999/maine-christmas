// A tiny data layer with two back ends:
//  - Firebase Firestore (shared by the whole family, live updates)
//  - localStorage (preview mode, this browser only)
// Both expose: mode, subscribe(col, cb), add, update, remove, set, getSeedVersion, setSeedVersion
//
// PASSWORD PROTECTION
// Everything lives under  f/<family key>/...  where the family key is a hash of the family password.
// The Firestore rules (pasted into the Firebase console, NOT stored in this public repo) only allow
// the one correct key, so without the password nobody can read or write anything.

import { firebaseConfig } from "./firebase-config.js?v=202612081951";

const FB = "https://www.gstatic.com/firebasejs/10.12.2";

// Turn the family password into the key used in the database path and the Firestore rules.
// Must match setup.html.
export async function familyKey(password) {
  const norm = password.trim().toLowerCase();
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("maine-xmas:" + norm));
  return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, 32);
}

export class WrongPassword extends Error {}

async function firebaseStore(key) {
  const { initializeApp } = await import(`${FB}/firebase-app.js`);
  const { getAuth, signInAnonymously } = await import(`${FB}/firebase-auth.js`);
  const fs = await import(`${FB}/firebase-firestore.js`);

  const app = initializeApp(firebaseConfig);
  await signInAnonymously(getAuth(app));
  const db = fs.getFirestore(app);
  const col = (name) => fs.collection(db, "f", key, name);
  const doc = (name, id) => fs.doc(db, "f", key, name, id);

  // Check the password: the rules refuse every read under a wrong key.
  try {
    await fs.getDoc(doc("meta", "seed"));
  } catch (err) {
    if (err.code === "permission-denied") throw new WrongPassword();
    throw err;
  }

  return {
    mode: "firebase",
    subscribe(name, cb) {
      const q = fs.query(col(name), fs.orderBy("createdAt", "asc"));
      return fs.onSnapshot(q, (snap) => cb(snap.docs.map((d) => ({ id: d.id, ...d.data() }))));
    },
    add(name, data) {
      return fs.addDoc(col(name), { ...data, createdAt: Date.now() });
    },
    update(name, id, patch) {
      return fs.updateDoc(doc(name, id), patch);
    },
    remove(name, id) {
      return fs.deleteDoc(doc(name, id));
    },
    set(name, id, data) {
      return fs.setDoc(doc(name, id), { createdAt: Date.now(), ...data }, { merge: true });
    },
    async getSeedVersion() {
      const d = await fs.getDoc(doc("meta", "seed"));
      return d.exists() ? d.data().version : 0;
    },
    setSeedVersion(version) {
      return fs.setDoc(doc("meta", "seed"), { version });
    },
  };
}

function localStore() {
  const listeners = {};
  const key = (col) => `xmas:${col}`;
  const read = (col) => JSON.parse(localStorage.getItem(key(col)) || "[]");
  const write = (col, rows) => {
    localStorage.setItem(key(col), JSON.stringify(rows));
    (listeners[col] || []).forEach((cb) => cb(read(col)));
  };
  window.addEventListener("storage", (e) => {
    const col = e.key?.startsWith("xmas:") && e.key.slice(5);
    if (col) (listeners[col] || []).forEach((cb) => cb(read(col)));
  });
  return {
    mode: "local",
    subscribe(col, cb) {
      (listeners[col] ||= []).push(cb);
      cb(read(col));
      return () => (listeners[col] = listeners[col].filter((f) => f !== cb));
    },
    async add(col, doc) {
      const id = Math.random().toString(36).slice(2, 10);
      write(col, [...read(col), { id, ...doc, createdAt: Date.now() }]);
    },
    async update(col, id, patch) {
      write(col, read(col).map((r) => (r.id === id ? { ...r, ...patch } : r)));
    },
    async remove(col, id) {
      write(col, read(col).filter((r) => r.id !== id));
    },
    async set(col, id, doc) {
      const rows = read(col);
      const i = rows.findIndex((r) => r.id === id);
      if (i >= 0) rows[i] = { ...rows[i], ...doc };
      else rows.push({ id, createdAt: Date.now(), ...doc });
      write(col, rows);
    },
    async getSeedVersion() {
      const v = localStorage.getItem("xmas-meta:seed");
      return v ? Number(v) : localStorage.getItem(key("meals")) ? 1 : 0; // earlier previews had v1 without a flag
    },
    async setSeedVersion(version) {
      localStorage.setItem("xmas-meta:seed", String(version));
    },
  };
}

// Adds each starter-data batch exactly once (tracked by a version number),
// so later batches can be added without bringing back things people deleted.
export async function applySeeds(store, seeds) {
  const current = await store.getSeedVersion();
  for (const [i, batch] of seeds.entries()) {
    if (i + 1 <= current) continue;
    let n = 0;
    for (const [col, rows] of Object.entries(batch))
      for (const { id, ...doc } of rows) await store.set(col, id, { ...doc, createdAt: Date.now() + n++ });
    await store.setSeedVersion(i + 1);
  }
}

export const isPreview = () => !firebaseConfig;

// Throws WrongPassword if the key isn't accepted by the database.
export async function createStore(key) {
  if (!firebaseConfig) return localStore();
  return firebaseStore(key);
}
