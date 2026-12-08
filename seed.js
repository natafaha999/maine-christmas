// Starter data, in batches. Each batch is added to the database once, ever.
// To add more starter data later, append a NEW batch at the end (never edit an old one).
// Fixed ids mean that if two people open the app at the same moment, nothing is duplicated.
const BATCH_1 = {
  meals: [
    { id: "dec20-cheese", day: "2026-12-20", slot: "Dinner", dish: "Cheese platter", cook: "", notes: "To start",
      ingredients: [{ qty: "", name: "assorted cheeses" }, { qty: "", name: "crackers" }] },
    { id: "dec20-veggie", day: "2026-12-20", slot: "Dinner", dish: "Veggie platter", cook: "", notes: "To start",
      ingredients: [{ qty: "", name: "crudités vegetables" }, { qty: "", name: "dip" }] },
    { id: "dec20-oysters", day: "2026-12-20", slot: "Dinner", dish: "Oysters", cook: "", notes: "",
      ingredients: [{ qty: "3 dozen", name: "oysters" }, { qty: "", name: "lemons" }] },
    { id: "dec20-sashimi", day: "2026-12-20", slot: "Dinner", dish: "Sashimi", cook: "", notes: "",
      ingredients: [{ qty: "", name: "sashimi-grade fish" }] },
    { id: "dec20-lobsters", day: "2026-12-20", slot: "Dinner", dish: "Lobsters", cook: "", notes: "How many?",
      ingredients: [{ qty: "", name: "lobsters" }, { qty: "", name: "butter" }] },
    { id: "dec20-pasta", day: "2026-12-20", slot: "Dinner", dish: "Pasta (or similar) for the girls", cook: "", notes: "",
      ingredients: [{ qty: "", name: "pasta" }] },
    { id: "dec20-carrots", day: "2026-12-20", slot: "Dinner", dish: "Roasted carrots", cook: "Natasha", notes: "Side",
      ingredients: [{ qty: "", name: "carrots" }] },
  ],
  extras: [
    { id: "staple-rice", qty: "", name: "white rice (always available)", category: "Pantry", addedBy: "", done: false },
  ],
};

const BATCH_2 = {
  chefs: [{ id: "natasha", name: "Natasha" }],
  // One doc per meal, id = "<day>_<slot>"
  slots: [{ id: "2026-12-20_Dinner", chef: "Natasha" }],
};

const BATCH_3 = {
  chefs: [{ id: "kamo", name: "Kamo" }, { id: "aunt-lynn", name: "Aunt Lynn" }],
  slots: [
    { id: "2026-12-25_Dinner", chef: "Kamo" },
    { id: "2026-12-23_Dinner", chef: "Aunt Lynn" },
  ],
  meals: [
    { id: "dec25-prime-rib", day: "2026-12-25", slot: "Dinner", dish: "Prime rib roast", cook: "Kamo",
      notes: "The big Christmas meal", ingredients: [{ qty: "", name: "prime rib roast" }] },
    { id: "dec23-pierogi", day: "2026-12-23", slot: "Dinner", dish: "Pierogi & kielbasa", cook: "Aunt Lynn",
      notes: "Night may move", ingredients: [
        { qty: "", name: "pierogi" }, { qty: "", name: "kielbasa" },
        { qty: "", name: "onions" }, { qty: "", name: "sour cream" },
      ] },
  ],
};

// Who's coming. Stored in the "chefs" collection (everyone in it can be picked as a chef,
// except kids and pets). arrive/leave default to the first/last day.
const BATCH_4 = {
  chefs: [
    ...["Nick", "Kova", "Kamo", "Natasha", "Ella", "Iksu"].map((name) => ({ id: name.toLowerCase(), name, kind: "adult", arrive: "2026-12-20" })),
    ...["Ellie", "Mollie", "Sami"].map((name) => ({ id: name.toLowerCase(), name, kind: "kid", arrive: "2026-12-20" })),
    { id: "brady", name: "Brady", kind: "dog", arrive: "2026-12-20" },
    { id: "aunt-lynn", name: "Aunt Lynn", kind: "adult", arrive: "2026-12-22" },
    { id: "lance", name: "Lance", kind: "adult", arrive: "2026-12-22" },
    { id: "kathy", name: "Kathy", kind: "adult", arrive: "2026-12-22" },
  ],
};

// The house snack & breakfast supply.
const supply = (id, dish, supplyKind, extra = {}) =>
  ({ id: "supply-" + id, slot: "Snacks", dish, supplyKind, cook: "Natasha", day: "2026-12-20", buy: true, notes: "", ingredients: [], ...extra });
const BATCH_5 = {
  meals: [
    supply("bagels", "Bagels", "Breakfast", { where: "Kport Bagel", notes: "Picking up Sat or Sun" }),
    supply("greek-yogurt", "Greek yogurt", "Breakfast"),
    supply("fruit", "Fruit", "Breakfast"),
    supply("mixed-nuts", "Mixed nuts", "Snack"),
    supply("cheese", "Cheese", "Snack"),
    supply("crackers", "Crackers", "Snack"),
  ],
};

// Natasha's baking.
const treat = (id, dish) => ({ id: "sweet-" + id, slot: "Sweets", dish, cook: "Natasha", day: "", notes: "", ingredients: [] });
const BATCH_6 = {
  meals: [
    treat("sugar-cookies", "Sugar cookies"),
    treat("buckeye-balls", "Buckeye balls"),
    treat("choc-pistachio-thumbprints", "Chocolate pistachio thumbprint cookies"),
    treat("cherry-cookies", "Cherry cookies"),
  ],
};

export const SEEDS = [BATCH_1, BATCH_2, BATCH_3, BATCH_4, BATCH_5, BATCH_6];
