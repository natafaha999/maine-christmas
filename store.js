// A tiny data layer with two back ends:
//  - Firebase Firestore (shared by the whole family, live updates)
//  - localStorage (preview mode, this browser only)
// Both expose: ready, mode, subscribe(col, cb), add(col, doc), update(col, id, patch), remove(col, id)

import { firebaseConfig } from "./firebase-config.js";

const FB = "https://www.gstatic.com/firebasejs/10.12.2";

async function firebaseStore() {
  const { initializeApp } = await import(`${FB}/firebase-app.js`);
  const { getAuth, signInAnonymously } = await import(`${FB}/firebase-auth.js`);
  const fs = await import(`${FB}/firebase-firestore.js`);

  const app = initializeApp(firebaseConfig);
  await signInAnonymously(getAuth(app));
  const db = fs.getFirestore(app);

  return {
    mode: "firebase",
    subscribe(col, cb) {
      const q = fs.query(fs.collection(db, col), fs.orderBy("createdAt", "asc"));
      return fs.onSnapshot(q, (snap) =>
        cb(snap.docs.map((d) => ({ id: d.id, ...d.data() })))
      );
    },
    add(col, doc) {
      return fs.addDoc(fs.collection(db, col), { ...doc, createdAt: Date.now() });
    },
    update(col, id, patch) {
      return fs.updateDoc(fs.doc(db, col, id), patch);
    },
    remove(col, id) {
      return fs.deleteDoc(fs.doc(db, col, id));
    },
    set(col, id, doc) {
      return fs.setDoc(fs.doc(db, col, id), { createdAt: Date.now(), ...doc }, { merge: true });
    },
    async getSeedVersion() {
      const d = await fs.getDoc(fs.doc(db, "meta", "seed"));
      return d.exists() ? d.data().version : 0;
    },
    setSeedVersion(version) {
      return fs.setDoc(fs.doc(db, "meta", "seed"), { version });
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

export async function createStore() {
  if (!firebaseConfig) return localStore();
  try {
    return await firebaseStore();
  } catch (err) {
    console.error("Firebase failed, falling back to preview mode", err);
    alert("Couldn't connect to the shared database. Showing preview mode (this device only).");
    return localStore();
  }
}
