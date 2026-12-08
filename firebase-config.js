// Firebase web config (not a secret: it's meant to be in web pages; the Firestore rules protect the data).
// Set this to null to run in PREVIEW MODE, where data is saved only in this browser.
export const firebaseConfig = {
  apiKey: "AIzaSyDRVcTgzRTgzZyWPdV95MSh6Wx25y1XFFI",
  authDomain: "maine-christmas-food-planner.firebaseapp.com",
  projectId: "maine-christmas-food-planner",
  storageBucket: "maine-christmas-food-planner.firebasestorage.app",
  messagingSenderId: "682155067787",
  appId: "1:682155067787:web:67083e47cf768ad88cc78e",
  measurementId: "G-PQ619XH1D1",
};

// The days we're planning for. Edit freely.
export const DAYS = [
  "2026-12-20",
  "2026-12-21",
  "2026-12-22",
  "2026-12-23",
  "2026-12-24",
  "2026-12-25",
  "2026-12-26",
  "2026-12-27",
];

// Optional subtitle shown under a day's heading.
export const DAY_LABELS = {
  "2026-12-20": "Everyone arrives · Seafood night 🦞",
  "2026-12-23": "Pierogi & kielbasa night 🥟",
  "2026-12-24": "Christmas Eve",
  "2026-12-25": "Christmas Day 🎄 · Prime rib dinner",
  "2026-12-27": "Last day",
};

export const MEAL_SLOTS = ["Breakfast", "Lunch", "Dinner", "Snacks & drinks"];

// Days that don't have every meal (e.g. arrival day). Any day not listed gets all MEAL_SLOTS.
export const DAY_SLOTS = {
  "2026-12-20": ["Dinner", "Snacks & drinks"], // arriving that afternoon
};

export const SHOPPING_CATEGORIES = [
  "Produce",
  "Meat & seafood",
  "Dairy & eggs",
  "Bakery",
  "Pantry",
  "Frozen",
  "Drinks",
  "Household",
  "Other",
];
