// Starter plan. Loaded once, the first time the database has no dishes at all.
// Fixed ids mean that if two people open the app at the same moment, nothing is duplicated.
export const SEED = {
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
