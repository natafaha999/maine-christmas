# Christmas in Maine: Food Plan

A small web app for the family's Christmas food planning.

- **Days**: one section per day with Breakfast / Lunch / Dinner / Snacks. Add dishes, who's making them, and the ingredients to buy.
- **Shopping**: built automatically from every dish's ingredients (duplicates are merged, e.g. "butter: 4 tbsp + 1 stick"), grouped by store aisle. Filter by day for separate shopping trips. Tick items off as they're bought, and add extras by hand.
- **Photos**: a family photo strip at the top; anyone can add photos (stored behind the password).
- **Messages**: a family message board. Any message can be turned into shopping-list items with one tap.

No build step: it's plain HTML/CSS/JS. Data lives in Firebase Firestore (free tier).
Until Firebase is set up, the app runs in **preview mode** (saves to the current browser only).

## Setup

### 1. GitHub Pages
Repo → Settings → Pages → Source: *Deploy from a branch* → `main` / root.
The site appears at `https://<username>.github.io/<repo>/`.

### 2. Firebase (free)
1. Go to https://console.firebase.google.com → **Create a project** (Google Analytics: off).
2. **Build → Firestore Database → Create database** (production mode, a US location).
3. **Build → Authentication → Get started → Sign-in method → Anonymous → Enable**.
4. **Authentication → Settings → Authorized domains → Add** `<username>.github.io`.
5. **Project settings (gear) → Your apps → Web (`</>`)**: register the app, copy the `firebaseConfig = { ... }` object,
   and paste it into `firebase-config.js` in place of `null`.

### 3. Family password
1. Open `https://<username>.github.io/<repo>/setup.html`, type the family password, click **Make rules**.
2. Copy the rules into **Firestore → Rules** in the Firebase console → **Publish**.
3. Share the password with the family.

All data (plan, messages, photos) is stored under a key derived from the password, and the rules only
allow that key, so without the password nothing can be read or written. The password and its key
never go in this public repository (`firestore.rules` here is only a template).
Family photos are uploaded in the app and stored in Firebase behind the password, never in GitHub.

### Editing days, meals, and aisles
See `DAYS`, `MEAL_SLOTS`, and `SHOPPING_CATEGORIES` in `firebase-config.js`.
