import { normalizeAllergens, type RequestedDiet } from "../core/rules";

const categories: Record<string, string> = {
  "tree nuts": "tree_nut", "tree nut": "tree_nut", "wheat": "gluten",
  "prawns": "shellfish", "shrimp": "shellfish", "crab": "shellfish",
  "cashews": "tree_nut", "almonds": "tree_nut", cheese: "dairy",
};

export function statedRestrictions(message: string) {
  const text = message.toLowerCase().replace(/[‐‑–—]/g, "-");
  const excludes = new Set<string>();
  const requestedDiet: RequestedDiet | undefined =
    /\bjain\b/.test(text) ? "jain" :
    /\b(?:no meat|meat-free)\b/.test(text) || /(?<!non[ -])\bveg(?:etarian)?\b/.test(text) ? "veg" :
    /\beggetarian\b/.test(text) ? "eggetarian" : undefined;
  let unclear = /\b(?:vegan|lactose[- ]intoleran\w*|celiac|coeliac)\b/.test(text);
  const exclusions = text.matchAll(/\b(?:allergic to|allerg(?:y|ies) to|without|avoid|no)\s+([a-z][a-z -]*(?:(?:,|\band\b|\bor\b)\s*(?!i\b|my\b)[a-z][a-z -]*)*)/g);
  function exclude(raw: string) {
    const name = raw.trim().replace(/^(?:any|all)\s+/, "");
    try { for (const allergen of normalizeAllergens([categories[name] ?? name])) excludes.add(allergen); }
    catch { unclear = true; }
  }
  for (const match of exclusions) {
    const list = match[1].split(/\b(?:under|within|tonight|today|please|for|that|if|but|with|thanks|i am|i'm)\b/)[0].trim();
    if (/^(?:meat|rush|preference|preferences)$/.test(list)) continue;
    for (const word of list.split(/,|\band\b|\bor\b/)) if (word.trim()) exclude(word);
  }
  for (const match of text.matchAll(/\b(tree nuts?|[a-z]+)[ -]free\b/g)) {
    if (match[1] !== "meat") exclude(match[1]);
  }
  if (/\ballerg(?:y|ies|ic)\b/.test(text) && !excludes.size) unclear = true;
  const times = [...text.matchAll(/\b(?:within|under|in|at most|up to)\s+(\d{1,4})\s*(minutes?|mins?|hours?|hrs?)\b/g)]
    .map(match => Number(match[1]) * (/^h/.test(match[2]) ? 60 : 1));
  if (times.some(time => time < 1 || time > 1440)) unclear = true;
  return {
    unclear,
    requested_diet: requestedDiet,
    exclude_allergens: excludes.size ? [...excludes] : undefined,
    max_eta_min: times.length ? Math.min(...times) : undefined,
  };
}

const namedIngredients: Record<string, RegExp> = {
  egg: /\beggs?\b/i,
  peanut: /\b(?:peanuts?|groundnuts?)\b/i,
  tree_nut: /\b(?:tree nuts?|cashews?|almonds?|walnuts?|pistachios?)\b/i,
  shellfish: /\b(?:shellfish|prawns?|shrimps?|crabs?|lobsters?)\b/i,
  dairy: /\b(?:dairy|milk|cheese|butter|paneer)\b/i,
  gluten: /\b(?:gluten|wheat)\b/i,
  soy: /\b(?:soy|soya|soybeans?|tofu)\b/i,
};

// This only flags an ingredient the user named. The MCP catalogue still
// checks the actual tags on every candidate and before checkout.
export function namedAllergen(message:string, excluded:string[], stated:string[] = []) {
  return excluded.find(allergen=>!stated.includes(allergen)&&namedIngredients[allergen]?.test(message));
}
