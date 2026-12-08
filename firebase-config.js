// Paste your Firebase web config here once the project exists (see README.md, step 2).
// While this is null, the app runs in PREVIEW MODE: data is saved only in this browser.
export const firebaseConfig = null;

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
