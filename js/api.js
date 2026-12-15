/* ==========================================================================
   api.js — everything that talks to TheMealDB
   Each function returns plain data (arrays / objects) and throws an Error
   with a friendly message on failure, so the UI layer never sees raw fetches.
   ========================================================================== */

const API_BASE_URL = "https://www.themealdb.com/api/json/v1/1/";
const REQUEST_TIMEOUT_MS = 10000;

/* ----- Low-level helpers ----- */

/**
 * Fetches JSON from a TheMealDB endpoint with a timeout and clear errors.
 * @param {string} endpoint - e.g. "search.php"
 * @param {Object<string, string>} [queryParams] - e.g. { s: "pasta" }
 * @returns {Promise<Object>} Parsed JSON body.
 */
async function fetchJson(endpoint, queryParams = {}) {
  const url = new URL(endpoint, API_BASE_URL);
  Object.entries(queryParams).forEach(([key, value]) => url.searchParams.set(key, value));

  // Abort slow requests so the UI is never stuck on "loading" forever.
  const abortController = new AbortController();
  const timeoutId = setTimeout(() => abortController.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(url, { signal: abortController.signal });

    if (!response.ok) {
      throw new Error(`The recipe service responded with an error (status ${response.status}).`);
    }

    try {
      return await response.json();
    } catch {
      // TheMealDB sometimes answers an unusable request with an empty body.
      throw new Error("The recipe service returned an unreadable response.");
    }
  } catch (error) {
    if (error.name === "AbortError") {
      throw new Error("The request took too long. Please try again.");
    }
    throw error;
  } finally {
    clearTimeout(timeoutId);
  }
}

/**
 * Requests an endpoint and returns its `meals` array.
 * The API uses `{ "meals": null }` for "nothing found", which we turn into [].
 * @param {string} endpoint
 * @param {Object<string, string>} [queryParams]
 * @returns {Promise<Object[]>}
 */
async function fetchMealsArray(endpoint, queryParams) {
  const data = await fetchJson(endpoint, queryParams);
  return Array.isArray(data.meals) ? data.meals : [];
}

/* ----- Meal lists ----- */

/**
 * Search meals by name. Returns full meal objects (category/area included).
 * @param {string} mealName
 * @returns {Promise<Object[]>}
 */
function searchMealsByName(mealName) {
  return fetchMealsArray("search.php", { s: mealName });
}

/**
 * Filter by category. Returns short objects: idMeal, strMeal, strMealThumb.
 * @param {string} categoryName
 * @returns {Promise<Object[]>}
 */
function fetchMealsByCategory(categoryName) {
  return fetchMealsArray("filter.php", { c: categoryName });
}

/**
 * Filter by area / cuisine. Returns short meal objects.
 * @param {string} areaName
 * @returns {Promise<Object[]>}
 */
function fetchMealsByArea(areaName) {
  return fetchMealsArray("filter.php", { a: areaName });
}

/**
 * Filter by main ingredient. Returns short meal objects.
 * @param {string} ingredientQuery - Already normalized, e.g. "chicken_breast".
 * @returns {Promise<Object[]>}
 */
function fetchMealsByIngredient(ingredientQuery) {
  return fetchMealsArray("filter.php", { i: ingredientQuery });
}

/* ----- Single meals ----- */

/**
 * Fetches one random full meal.
 * @returns {Promise<Object>}
 */
async function fetchRandomMeal() {
  const meals = await fetchMealsArray("random.php");
  if (meals.length === 0) throw new Error("No random meal was returned. Please try again.");
  return meals[0];
}

/**
 * Fetches the full details (ingredients, instructions…) for one meal id.
 * @param {string} mealId
 * @returns {Promise<Object>}
 */
async function fetchMealDetails(mealId) {
  const meals = await fetchMealsArray("lookup.php", { i: mealId });
  if (meals.length === 0) throw new Error("Sorry, that recipe could not be found.");
  return meals[0];
}

/* ----- Dropdown option lists ----- */

/**
 * Fetches every category name for the category dropdown.
 * @returns {Promise<string[]>}
 */
async function fetchCategoryNames() {
  const categories = await fetchMealsArray("list.php", { c: "list" });
  return categories.map((category) => category.strCategory).filter(hasText);
}

/**
 * Fetches every area / cuisine name for the area dropdown.
 * @returns {Promise<string[]>}
 */
async function fetchAreaNames() {
  const areas = await fetchMealsArray("list.php", { a: "list" });
  return areas.map((area) => area.strArea).filter(hasText);
}
