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
    async seedIfEmpty(seed) {
      const any = await fs.getDocs(fs.query(fs.collection(db, "meals"), fs.limit(1)));
      if (!any.empty) return;
      const now = Date.now();
      for (const [col, rows] of Object.entries(seed))
        for (const [i, { id, ...doc }] of rows.entries())
          await fs.setDoc(fs.doc(db, col, id), { ...doc, createdAt: now + i });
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
    async seedIfEmpty(seed) {
      if (localStorage.getItem(key("meals"))) return;
      const now = Date.now();
      for (const [col, rows] of Object.entries(seed))
        write(col, rows.map((r, i) => ({ ...r, createdAt: now + i })));
    },
  };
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
