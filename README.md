# Christmas in Maine: Food Plan

A small web app for the family's Christmas food planning.

- **Days**: one section per day with Breakfast / Lunch / Dinner / Snacks. Add dishes, who's making them, and the ingredients to buy.
- **Shopping**: built automatically from every dish's ingredients (duplicates are merged, e.g. "butter: 4 tbsp + 1 stick"), grouped by store aisle. Filter by day for separate shopping trips. Tick items off as they're bought, and add extras by hand.
- **Messages**: a family message board. Any message can be turned into shopping-list items with one tap.

No build step: it's plain HTML/CSS/JS. Data lives in Firebase Firestore (free tier).
Until Firebase is set up, the app runs in **preview mode** (saves to the current browser only).

## Setup

### 1. GitHub Pages
Repo → Settings → Pages → Source: *Deploy from a branch* → `main` / root.
The site appears at `https://<username>.github.io/<repo>/`.

### 2. Firebase (free)
1. Go to https://console.firebase.google.com → **Add project** (Google Analytics: off).
2. **Build → Firestore Database → Create database** (production mode, a US location).
3. **Firestore → Rules**: paste the contents of `firestore.rules` → **Publish**.
4. **Build → Authentication → Get started → Sign-in method → Anonymous → Enable**.
5. **Authentication → Settings → Authorized domains → Add** `<username>.github.io`.
6. **Project settings (gear) → Your apps → Web (`</>`)**: register the app, then copy the `firebaseConfig = { ... }` object.
7. Paste it into `firebase-config.js` in place of `null`.

The Firebase web config is not a secret (it's meant to sit in web pages); the rules above are what protect the data.

### Editing days, meals, and aisles
See `DAYS`, `MEAL_SLOTS`, and `SHOPPING_CATEGORIES` in `firebase-config.js`.
