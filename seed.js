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

// Natasha's bottles from the label photos. Values are rough retail estimates per bottle.
const wine = (id, dish, wineType, vintage, value, day, notes, extra = {}) =>
  ({ id: "wine-" + id, slot: "Wine", dish, wineType, vintage, value: String(value), valueEst: true, bottles: "1", buy: false,
     cook: "Natasha", day, notes, label: `labels/${id}.jpg`, ingredients: [], ...extra });
const BATCH_7 = {
  meals: [
    wine("rodet-cremant", "Antonin Rodet Crémant de Bourgogne Brut", "Sparkling", "NV", 20, "2026-12-20", "Bubbles with the oysters"),
    wine("pouilly-fume", "Le Chant de la Vigne Pouilly-Fumé", "White", "", 30, "2026-12-20", "Oysters and sashimi"),
    wine("grgich-fume", "Grgich Hills Fumé Blanc, Napa", "White", "2022", 35, "2026-12-20", "Lobster and sashimi"),
    wine("kim-crawford-pg", "Kim Crawford Pinot Grigio", "White", "2024", 14, "", "Easy sipper; fine with the cheese platter or pierogi"),
    wine("green-red-zin", "Green & Red Chiles Canyon Zinfandel, Napa", "Red", "2023", 32, "2026-12-23", "Great with the kielbasa"),
    wine("jean-xxii-cdp", "Jean XXII Réserve Châteauneuf-du-Pape", "Red", "2023", 40, "2026-12-25", "With the prime rib"),
    wine("abelyce-stemilion", "Château Abelyce Saint-Émilion Grand Cru (1.5 L magnum)", "Red", "2019", 70, "2026-12-25",
      "Magnum (2 bottles' worth) for the prime rib crowd; decant an hour ahead"),
    wine("verrazzano-chianti", "Castello di Verrazzano Chianti Classico Riserva", "Red", "2014", 40, "",
      "Mature (2014): drink this trip. Pasta, red sauce or the prime rib"),
    wine("nucerro-rioja", "Nucerro Rioja Reserva", "Red", "2020", 22, "", "Crowd-pleaser; roasts, cheese, any night"),
    wine("museum-cigales", "Museum Reserva, Cigales", "Red", "2020", 22, "", "Tempranillo; roasts and hard cheeses"),
    wine("the-franc", "Cosentino The Franc Cabernet Franc, Lodi", "Red", "2024", 22, "", "Medium-bodied; any night, nice with kielbasa"),
  ],
};

// Second round of Natasha's bottles (Dec 20). Values are rough retail estimates per bottle.
const BATCH_8 = {
  meals: [
    wine("fonbadet-pauillac", "Château Fonbadet, Pauillac", "Red", "2017", 50, "2026-12-25", "Classic Cabernet-led Bordeaux: made for the prime rib"),
    wine("faugeres-stemilion", "Château Faugères, Saint-Émilion Grand Cru Classé", "Red", "2019", 55, "2026-12-25",
      "Rich Merlot blend from a great year; prime rib. Decant an hour ahead"),
    wine("balestard-la-tonnelle", "Château Balestard la Tonnelle, Saint-Émilion Grand Cru Classé", "Red", "2019", 45, "",
      "Plush and ready; roasts, steak or the cheese board"),
    wine("larrivet-haut-brion", "Château Larrivet Haut-Brion, Pessac-Léognan", "Red", "2021", 45, "", "Elegant, earthy Bordeaux; roasts or mushrooms"),
    wine("ailes-de-paloumey", "Ailes de Paloumey, Haut-Médoc", "Red", "2021", 20, "", "Easy-drinking Bordeaux for any night"),
    wine("puy-damour-bourg", "Château Puy d'Amour, Côtes de Bourg", "Red", "2022", 18, "", "Juicy weeknight Bordeaux; burgers, kielbasa, pizza"),
    wine("della-gherardesca-brunello", "Della Gherardesca Brunello di Montalcino", "Red", "", 50, "",
      "Big Tuscan red; prime rib, steak or a rich pasta. Open an hour ahead"),
    wine("poggio-landi-brunello", "Poggio Landi Brunello di Montalcino", "Red", "2021", 45, "",
      "Young Brunello: decant. Prime rib, steak, aged cheese"),
    wine("poggio-stella-nobile", "Poggio Stella Vino Nobile di Montepulciano", "Red", "2021", 25, "", "Sangiovese; pasta with red sauce, pizza, sausages"),
    wine("toscaia-rosso", "Toscaia Toscana Rosso", "Red", "", 13, "", "Everyday Tuscan red; pizza and pasta night"),
    wine("j-wilkes-pinot", "J. Wilkes Pinot Noir, Santa Maria Valley", "Red", "2021", 25, "",
      "Light red; salmon, chicken, turkey, or with the Marsala chicken"),
  ],
};

const BATCH_9 = {
  meals: [
    wine("bosman-chenin", "Bosman Family Vineyards Chenin Blanc, South Africa", "White", "", 15, "",
      "Chicken Marsala, roast chicken, pork, pierogi"),
    wine("mellot-sincerite", "Joseph Mellot Sincérité Sauvignon Blanc", "White", "2025", 16, "",
      "Crisp Loire white: oysters, sashimi, goat cheese, salads"),
  ],
};

const BATCH_10 = {
  meals: [
    wine("lorentz-crustaces", "Gustave Lorentz L'ami des Crustacés Pinot Blanc, Alsace", "White", "2024", 16, "2026-12-20",
      "Made for shellfish: oysters, shrimp, lobster"),
    wine("debourges-sancerre", "Charles Débourges Sancerre", "White", "2025", 25, "2026-12-20", "Oysters, sashimi, goat cheese"),
    wine("courtage-rose", "Le Grand Courtâge Grande Cuvée Brut Rosé", "Sparkling", "NV", 20, "",
      "Festive bubbles: toasts, brunch, cheese, salty snacks, strawberries"),
  ],
};

export const SEEDS = [BATCH_1, BATCH_2, BATCH_3, BATCH_4, BATCH_5, BATCH_6, BATCH_7, BATCH_8, BATCH_9, BATCH_10];
