/* ==========================================================================
   state.js — the small amount of state the app needs

   1. Request tracking: if the user starts a new search while an older one is
      still loading, the older response must be ignored. Each request gets an
      increasing id and only the latest id is allowed to update the screen.
   2. A cache of full meal details so re-opening a recipe is instant.
   ========================================================================== */

let latestListRequestId = 0;
let latestDetailsRequestId = 0;
const mealDetailsCache = new Map();

/* ----- Result-list requests ----- */

/** @returns {number} An id identifying this request. */
function startNewListRequest() {
  latestListRequestId += 1;
  return latestListRequestId;
}

/**
 * @param {number} requestId
 * @returns {boolean} True if no newer list request has started since.
 */
function isLatestListRequest(requestId) {
  return requestId === latestListRequestId;
}

/* ----- Meal-details requests ----- */

/** @returns {number} An id identifying this details request. */
function startNewDetailsRequest() {
  latestDetailsRequestId += 1;
  return latestDetailsRequestId;
}

/**
 * @param {number} requestId
 * @returns {boolean} True if no newer details request has started since.
 */
function isLatestDetailsRequest(requestId) {
  return requestId === latestDetailsRequestId;
}

/* ----- Meal-details cache ----- */

/**
 * @param {string} mealId
 * @returns {Object|undefined} The cached full meal, if we have seen it before.
 */
function getCachedMeal(mealId) {
  return mealDetailsCache.get(mealId);
}

/**
 * @param {Object} meal - A full meal object (must include idMeal).
 */
function cacheMeal(meal) {
  mealDetailsCache.set(meal.idMeal, meal);
}
