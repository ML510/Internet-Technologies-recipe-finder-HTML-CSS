/* ==========================================================================
   app.js — decides *what* to load and wires up user events
   Uses: utils.js (helpers), api.js (network), state.js (tracking),
         render.js (DOM output).
   ========================================================================== */

/* ==========================================================================
   Loading meal lists
   ========================================================================== */

/**
 * Describes an error in words a user can act on.
 * A TypeError from fetch() almost always means the network is unreachable.
 * @param {Error} error
 * @returns {string}
 */
function describeError(error) {
  if (error instanceof TypeError) {
    return "We couldn’t reach TheMealDB. Check your internet connection and try again.";
  }
  return error.message || "An unexpected error occurred.";
}

/**
 * Runs one list request end-to-end: loading state -> fetch -> grid / empty / error.
 *
 * @param {Object} request
 * @param {string} request.heading - Title shown above the results.
 * @param {Function} request.fetchMeals - Returns a Promise of a meal array.
 * @param {string} [request.fallbackCaption] - Caption for cards lacking category/area.
 * @param {string} request.emptyMessage - Shown when the API finds nothing.
 */
async function loadMealList(request) {
  const requestId = startNewListRequest();
  showLoadingState(request.heading);
  scrollToResults();

  try {
    const meals = await request.fetchMeals();

    // A newer request has started, so this response is out of date.
    if (!isLatestListRequest(requestId)) return;

    if (meals.length === 0) {
      showMessageState({
        icon: "🔍",
        title: "No recipes found",
        message: request.emptyMessage,
      });
      return;
    }

    showMealGrid(meals, request);
  } catch (error) {
    if (!isLatestListRequest(requestId)) return;

    showMessageState({
      icon: "⚠️",
      title: "Something went wrong",
      message: describeError(error),
      isError: true,
      actionLabel: "Try again",
      onAction: () => loadMealList(request),
    });
  }
}

/* ==========================================================================
   Filter controls
   ========================================================================== */

/**
 * TheMealDB only supports one filter at a time, so when one control is used
 * we clear the others to avoid showing results that don't match what's on screen.
 * @param {"name"|"category"|"area"|"ingredient"|"none"} activeControl
 */
function resetOtherControls(activeControl) {
  if (activeControl !== "name") dom.nameSearchInput.value = "";
  if (activeControl !== "category") dom.categorySelect.value = "";
  if (activeControl !== "area") dom.areaSelect.value = "";
  if (activeControl !== "ingredient") dom.ingredientInput.value = "";
}

/** Loads category and area names into their dropdowns (independently of each other). */
async function loadDropdownOptions() {
  const [categoriesResult, areasResult] = await Promise.allSettled([fetchCategoryNames(), fetchAreaNames()]);

  if (categoriesResult.status === "fulfilled") {
    populateSelect(dom.categorySelect, sortAlphabetically(categoriesResult.value), "Select a category");
  } else {
    showSelectLoadError(dom.categorySelect);
  }

  if (areasResult.status === "fulfilled") {
    populateSelect(dom.areaSelect, sortAlphabetically(areasResult.value), "Select a cuisine");
  } else {
    showSelectLoadError(dom.areaSelect);
  }
}

/* ==========================================================================
   Meal details
   ========================================================================== */

/**
 * Opens the dialog for a meal id, using the cache when possible.
 * @param {string} mealId
 */
async function openMealDetailsById(mealId) {
  const detailsRequestId = startNewDetailsRequest();
  openMealDialog();

  const cachedMeal = getCachedMeal(mealId);
  if (cachedMeal) {
    showMealDetails(cachedMeal);
    return;
  }

  showMealDialogLoading();

  try {
    const meal = await fetchMealDetails(mealId);
    cacheMeal(meal);

    // The user may have closed the dialog or opened another recipe meanwhile.
    if (!isLatestDetailsRequest(detailsRequestId)) return;
    showMealDetails(meal);
  } catch (error) {
    if (!isLatestDetailsRequest(detailsRequestId)) return;
    showMealDialogError(describeError(error), () => openMealDetailsById(mealId));
  }
}

/**
 * Opens the dialog for a meal we already have in full (e.g. from random.php).
 * @param {Object} meal
 */
function openMealDetails(meal) {
  startNewDetailsRequest(); // Invalidates any older in-flight details request.
  cacheMeal(meal);
  showMealDetails(meal);
  openMealDialog();
}

/* ==========================================================================
   Event handlers
   ========================================================================== */

function handleNameSearchSubmit(event) {
  event.preventDefault();
  const searchText = dom.nameSearchInput.value.trim();
  if (searchText === "") return;

  resetOtherControls("name");
  loadMealList({
    heading: `Results for “${searchText}”`,
    fetchMeals: () => searchMealsByName(searchText),
    emptyMessage: `Nothing matched “${searchText}”. Try a shorter or different word.`,
  });
}

function handleCategoryChange() {
  const categoryName = dom.categorySelect.value;
  if (categoryName === "") return;

  resetOtherControls("category");
  loadMealList({
    heading: `${categoryName} recipes`,
    fetchMeals: () => fetchMealsByCategory(categoryName),
    fallbackCaption: categoryName,
    emptyMessage: `No recipes were found in the ${categoryName} category.`,
  });
}

function handleAreaChange() {
  const areaName = dom.areaSelect.value;
  if (areaName === "") return;

  resetOtherControls("area");
  loadMealList({
    heading: `${areaName} cuisine`,
    fetchMeals: () => fetchMealsByArea(areaName),
    fallbackCaption: areaName,
    emptyMessage: `No recipes were found for ${areaName} cuisine.`,
  });
}

function handleIngredientSubmit(event) {
  event.preventDefault();
  const ingredientText = dom.ingredientInput.value.trim();
  if (ingredientText === "") return;

  resetOtherControls("ingredient");
  loadMealList({
    heading: `Recipes with ${ingredientText}`,
    fetchMeals: () => fetchMealsByIngredient(normalizeIngredientQuery(ingredientText)),
    fallbackCaption: `Contains ${ingredientText}`,
    emptyMessage: `No recipes use “${ingredientText}” as a main ingredient. Try a simpler word, like “chicken”.`,
  });
}

async function handleRandomMealClick() {
  resetOtherControls("none");

  const requestId = startNewListRequest();
  showLoadingState("Your random pick");
  scrollToResults();
  dom.randomMealButton.disabled = true; // Prevents double-clicks while loading.

  try {
    const meal = await fetchRandomMeal();
    if (!isLatestListRequest(requestId)) return;

    showMealGrid([meal], { heading: "Your random pick" });
    openMealDetails(meal);
  } catch (error) {
    if (!isLatestListRequest(requestId)) return;

    showMessageState({
      icon: "⚠️",
      title: "Something went wrong",
      message: describeError(error),
      isError: true,
      actionLabel: "Try again",
      onAction: handleRandomMealClick,
    });
  } finally {
    dom.randomMealButton.disabled = false;
  }
}

/** One delegated listener handles clicks on cards and quick-search chips. */
function handleResultsClick(event) {
  const mealCard = event.target.closest("[data-meal-id]");
  if (mealCard) {
    openMealDetailsById(mealCard.dataset.mealId);
    return;
  }

  const quickSearchChip = event.target.closest("[data-quick-search]");
  if (quickSearchChip) {
    dom.nameSearchInput.value = quickSearchChip.dataset.quickSearch;
    dom.nameSearchForm.requestSubmit();
  }
}

function handleClearResults() {
  startNewListRequest(); // Cancels the effect of anything still loading.
  resetOtherControls("none");
  showWelcomeState();
}

/** Clicking the dimmed area outside the dialog box closes it. */
function handleDialogBackdropClick(event) {
  if (event.target === dom.mealDialog) closeMealDialog();
}

function handleDialogClosed() {
  startNewDetailsRequest(); // Ignore any details response that arrives late.
  dom.body.classList.remove("is-scroll-locked");
}

/** Hides images that fail to load so users don't see broken-image icons. */
function handleImageError(event) {
  if (event.target instanceof HTMLImageElement) {
    event.target.classList.add("is-broken");
  }
}

/* ==========================================================================
   Start-up
   ========================================================================== */

function registerEventListeners() {
  dom.nameSearchForm.addEventListener("submit", handleNameSearchSubmit);
  dom.categorySelect.addEventListener("change", handleCategoryChange);
  dom.areaSelect.addEventListener("change", handleAreaChange);
  dom.ingredientSearchForm.addEventListener("submit", handleIngredientSubmit);
  dom.randomMealButton.addEventListener("click", handleRandomMealClick);
  dom.clearResultsButton.addEventListener("click", handleClearResults);
  dom.resultsContainer.addEventListener("click", handleResultsClick);

  dom.mealDialogCloseButton.addEventListener("click", closeMealDialog);
  dom.mealDialog.addEventListener("click", handleDialogBackdropClick);
  dom.mealDialog.addEventListener("close", handleDialogClosed);

  // `error` events don't bubble, so listen in the capture phase.
  document.addEventListener("error", handleImageError, true);
}

function initializeApp() {
  registerEventListeners();
  showWelcomeState();
  loadDropdownOptions();
}

initializeApp();
