/* ==========================================================================
   utils.js — small, pure helper functions (no DOM access, no network)
   ========================================================================== */

/** TheMealDB stores up to 20 ingredient/measure pairs per meal. */
const MAX_INGREDIENTS_PER_MEAL = 20;

/**
 * Returns true when the value is a string with visible characters.
 * The API often returns "", " " or null for unused fields, so we check all three.
 * @param {*} value
 * @returns {boolean}
 */
function hasText(value) {
  return typeof value === "string" && value.trim() !== "";
}

/**
 * Escapes text so it is safe to place inside HTML (content or attributes).
 * Recipe data comes from a third party, so we never trust it as markup.
 * @param {*} value
 * @returns {string}
 */
function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Returns the URL only if it is a valid http(s) link, otherwise an empty string.
 * Prevents `javascript:` URLs from API data ending up in an href.
 * @param {*} value
 * @returns {string}
 */
function toSafeHttpUrl(value) {
  if (!hasText(value)) return "";
  try {
    const url = new URL(value.trim());
    return url.protocol === "http:" || url.protocol === "https:" ? url.href : "";
  } catch {
    return "";
  }
}

/**
 * Converts free-text ingredient input into the format `filter.php?i=` expects.
 * Example: "  Chicken Breast " -> "chicken_breast"
 * @param {string} rawText
 * @returns {string}
 */
function normalizeIngredientQuery(rawText) {
  return rawText.trim().toLowerCase().replace(/\s+/g, "_");
}

/**
 * Combines strIngredient1..20 with strMeasure1..20 into a clean list,
 * skipping slots the API left empty.
 * @param {Object} meal - A full meal object from search/lookup/random.
 * @returns {{name: string, measure: string, imageUrl: string}[]}
 */
function extractIngredients(meal) {
  const ingredients = [];

  for (let index = 1; index <= MAX_INGREDIENTS_PER_MEAL; index += 1) {
    const name = meal[`strIngredient${index}`];
    const measure = meal[`strMeasure${index}`];

    if (!hasText(name)) continue; // Empty slot — nothing to show.

    ingredients.push({
      name: name.trim(),
      measure: hasText(measure) ? measure.trim() : "",
      imageUrl: `https://www.themealdb.com/images/ingredients/${encodeURIComponent(name.trim())}-Small.png`,
    });
  }

  return ingredients;
}

/**
 * Turns the API's raw instruction text into a list of readable steps.
 *
 * The data is inconsistent: some meals use one line per step, some include
 * "STEP 1" labels or bare numbers on their own lines, and some are a single
 * long paragraph. We handle each case so the UI can always show a numbered list.
 * @param {string} rawInstructions
 * @returns {string[]}
 */
function splitInstructionsIntoSteps(rawInstructions) {
  if (!hasText(rawInstructions)) return [];

  const labelOnlyLine = /^(step\s*)?\d+[.):]?$/i; // e.g. "STEP 2" or "3."
  const leadingNumber = /^(step\s*)?\d+[.):]\s+/i; // e.g. "1. Boil water"

  let steps = rawInstructions
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line !== "" && !labelOnlyLine.test(line))
    .map((line) => line.replace(leadingNumber, ""));

  // A single long paragraph is hard to follow, so split it by sentence.
  if (steps.length === 1 && steps[0].length > 400) {
    steps = steps[0].split(/(?<=[.!?])\s+(?=[A-Z])/);
  }

  return steps;
}

/**
 * Splits a comma-separated tag string ("Pasta,Curry") into a clean array.
 * @param {*} rawTags
 * @returns {string[]}
 */
function splitTags(rawTags) {
  if (!hasText(rawTags)) return [];
  return rawTags
    .split(",")
    .map((tag) => tag.trim())
    .filter(Boolean);
}

/**
 * Sorts strings alphabetically without mutating the original array.
 * @param {string[]} values
 * @returns {string[]}
 */
function sortAlphabetically(values) {
  return [...values].sort((first, second) => first.localeCompare(second));
}
