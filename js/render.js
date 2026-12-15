/* ==========================================================================
   render.js — everything that touches the DOM
   Functions here only display data; they never fetch or decide what to load.
   ========================================================================== */

/* ----- DOM references (looked up once) ----- */
const dom = {
  body: document.body,
  randomMealButton: document.getElementById("random-meal-button"),
  nameSearchForm: document.getElementById("name-search-form"),
  nameSearchInput: document.getElementById("name-search-input"),
  categorySelect: document.getElementById("category-select"),
  areaSelect: document.getElementById("area-select"),
  ingredientSearchForm: document.getElementById("ingredient-search-form"),
  ingredientInput: document.getElementById("ingredient-input"),
  resultsSection: document.getElementById("results-section"),
  resultsHeading: document.getElementById("results-heading"),
  resultsStatus: document.getElementById("results-status"),
  resultsContainer: document.getElementById("results-container"),
  clearResultsButton: document.getElementById("clear-results-button"),
  mealDialog: document.getElementById("meal-dialog"),
  mealDialogContent: document.getElementById("meal-dialog-content"),
  mealDialogCloseButton: document.getElementById("meal-dialog-close"),
};

const SKELETON_CARD_COUNT = 8;
const QUICK_SEARCH_SUGGESTIONS = ["Chicken", "Pasta", "Beef", "Cake", "Soup"];

/* ==========================================================================
   Results area
   ========================================================================== */

/**
 * Updates the results title and the hidden live region read by screen readers.
 * @param {string} headingText
 * @param {string} [announcement]
 */
function setResultsHeading(headingText, announcement = "") {
  dom.resultsHeading.textContent = headingText;
  dom.resultsStatus.textContent = announcement;
}

/** Shows the starting screen with a few one-click searches. */
function showWelcomeState() {
  setResultsHeading("Get started");
  dom.clearResultsButton.hidden = true;
  dom.resultsContainer.setAttribute("aria-busy", "false");

  const chipsHtml = QUICK_SEARCH_SUGGESTIONS.map(
    (suggestion) =>
      `<li><button type="button" class="chip" data-quick-search="${escapeHtml(suggestion)}">${escapeHtml(suggestion)}</button></li>`
  ).join("");

  dom.resultsContainer.innerHTML = `
    <div class="state-message">
      <div class="state-message__icon" aria-hidden="true">👩‍🍳</div>
      <h3 class="state-message__title">Hungry for ideas?</h3>
      <p class="state-message__text">
        Search above, pick a filter, or press “Discover a Meal” for a surprise. Or try one of these:
      </p>
      <ul class="chip-list" style="list-style:none;padding:0;margin:0;">${chipsHtml}</ul>
    </div>`;
}

/**
 * Shows placeholder cards while a list request is in flight.
 * @param {string} headingText
 */
function showLoadingState(headingText) {
  setResultsHeading(headingText, "Loading recipes…");
  dom.clearResultsButton.hidden = true;
  dom.resultsContainer.setAttribute("aria-busy", "true");

  const skeletonCards = Array.from({ length: SKELETON_CARD_COUNT }, () => `<li class="meal-card meal-card--skeleton" aria-hidden="true"></li>`).join("");
  dom.resultsContainer.innerHTML = `<ul class="meal-grid">${skeletonCards}</ul>`;
}

/**
 * Shows a friendly message (empty results or an error), with an optional action button.
 * @param {Object} options
 * @param {string} options.icon
 * @param {string} options.title
 * @param {string} options.message
 * @param {boolean} [options.isError]
 * @param {string} [options.actionLabel]
 * @param {Function} [options.onAction]
 */
function showMessageState({ icon, title, message, isError = false, actionLabel, onAction }) {
  dom.clearResultsButton.hidden = false;
  dom.resultsContainer.setAttribute("aria-busy", "false");
  dom.resultsStatus.textContent = `${title}. ${message}`;

  dom.resultsContainer.innerHTML = `
    <div class="state-message ${isError ? "state-message--error" : ""}">
      <div class="state-message__icon" aria-hidden="true">${icon}</div>
      <h3 class="state-message__title">${escapeHtml(title)}</h3>
      <p class="state-message__text">${escapeHtml(message)}</p>
      ${actionLabel ? `<button type="button" class="button button--primary" data-message-action>${escapeHtml(actionLabel)}</button>` : ""}
    </div>`;

  if (actionLabel && onAction) {
    dom.resultsContainer.querySelector("[data-message-action]").addEventListener("click", onAction);
  }
}

/**
 * Shows a grid of meal cards.
 * @param {Object[]} meals
 * @param {Object} options
 * @param {string} options.heading
 * @param {string} [options.fallbackCaption] - Used for list results that lack category/area.
 */
function showMealGrid(meals, { heading, fallbackCaption = "" }) {
  const countLabel = meals.length === 1 ? "1 recipe" : `${meals.length} recipes`;
  setResultsHeading(heading, `${countLabel} found.`);
  dom.clearResultsButton.hidden = false;
  dom.resultsContainer.setAttribute("aria-busy", "false");

  const cardsHtml = meals.map((meal) => buildMealCardHtml(meal, fallbackCaption)).join("");
  dom.resultsContainer.innerHTML = `<ul class="meal-grid">${cardsHtml}</ul>`;
}

/**
 * Builds the HTML for one meal card.
 * @param {Object} meal
 * @param {string} fallbackCaption
 * @returns {string}
 */
function buildMealCardHtml(meal, fallbackCaption) {
  const caption = buildCardCaption(meal, fallbackCaption);
  const imageHtml = hasText(meal.strMealThumb)
    ? `<img class="meal-card__image" src="${escapeHtml(meal.strMealThumb)}/medium" alt="" loading="lazy" width="330" height="330" />`
    : `<span aria-hidden="true">🍽️</span>`;

  return `
    <li>
      <button type="button" class="meal-card" data-meal-id="${escapeHtml(meal.idMeal)}">
        <span class="meal-card__image-wrapper">${imageHtml}</span>
        <span class="meal-card__body">
          <span class="meal-card__title">${escapeHtml(meal.strMeal)}</span>
          ${caption ? `<span class="meal-card__caption">${escapeHtml(caption)}</span>` : ""}
        </span>
      </button>
    </li>`;
}

/**
 * Chooses the small grey line under a card title. Search/random results know
 * their category and area; filter results only know what was filtered on.
 * @param {Object} meal
 * @param {string} fallbackCaption
 * @returns {string}
 */
function buildCardCaption(meal, fallbackCaption) {
  const details = [meal.strCategory, meal.strArea].filter(hasText);
  return details.length > 0 ? details.join(" · ") : fallbackCaption;
}

/** Moves keyboard/screen-reader focus to the results so new content is noticed. */
function scrollToResults() {
  dom.resultsSection.scrollIntoView({ behavior: "smooth", block: "start" });
}

/* ==========================================================================
   Dropdowns
   ========================================================================== */

/**
 * Fills a <select> with options, keeping a leading placeholder option.
 * @param {HTMLSelectElement} selectElement
 * @param {string[]} optionValues
 * @param {string} placeholderText
 */
function populateSelect(selectElement, optionValues, placeholderText) {
  const placeholderHtml = `<option value="">${escapeHtml(placeholderText)}</option>`;
  const optionsHtml = optionValues
    .map((value) => `<option value="${escapeHtml(value)}">${escapeHtml(value)}</option>`)
    .join("");

  selectElement.innerHTML = placeholderHtml + optionsHtml;
  selectElement.disabled = false;
}

/**
 * Leaves a dropdown disabled with an explanation when its list failed to load.
 * @param {HTMLSelectElement} selectElement
 */
function showSelectLoadError(selectElement) {
  selectElement.innerHTML = `<option value="">Could not load options</option>`;
  selectElement.disabled = true;
}

/* ==========================================================================
   Meal details dialog
   ========================================================================== */

/** Opens the dialog and locks background scrolling. */
function openMealDialog() {
  if (!dom.mealDialog.open) dom.mealDialog.showModal();
  dom.body.classList.add("is-scroll-locked");
}

/** Closes the dialog (the `close` event handler unlocks scrolling). */
function closeMealDialog() {
  if (dom.mealDialog.open) dom.mealDialog.close();
}

/** Shows a loading message inside the dialog. */
function showMealDialogLoading() {
  dom.mealDialogContent.innerHTML = `
    <div class="dialog-message" role="status">
      <div class="state-message__icon" aria-hidden="true">⏳</div>
      <p>Loading recipe…</p>
    </div>`;
}

/**
 * Shows an error inside the dialog with a retry button.
 * @param {string} message
 * @param {Function} onRetry
 */
function showMealDialogError(message, onRetry) {
  dom.mealDialogContent.innerHTML = `
    <div class="dialog-message state-message--error" role="alert">
      <div class="state-message__icon" aria-hidden="true">⚠️</div>
      <h2 class="state-message__title">Couldn’t load this recipe</h2>
      <p class="state-message__text">${escapeHtml(message)}</p>
      <button type="button" class="button button--primary" data-dialog-retry>Try again</button>
    </div>`;
  dom.mealDialogContent.querySelector("[data-dialog-retry]").addEventListener("click", onRetry);
}

/**
 * Renders the complete recipe inside the dialog.
 * @param {Object} meal - A full meal object.
 */
function showMealDetails(meal) {
  dom.mealDialogContent.innerHTML = buildMealDetailsHtml(meal);
}

/**
 * Builds the HTML for the full recipe view. Optional parts (tags, links,
 * image, instructions) are simply left out when the API doesn't provide them.
 * @param {Object} meal
 * @returns {string}
 */
function buildMealDetailsHtml(meal) {
  const ingredients = extractIngredients(meal);
  const instructionSteps = splitInstructionsIntoSteps(meal.strInstructions);
  const tags = splitTags(meal.strTags);
  const youtubeUrl = toSafeHttpUrl(meal.strYoutube);
  const sourceUrl = toSafeHttpUrl(meal.strSource);

  const badges = [
    hasText(meal.strCategory) ? `<li class="badge">🍽️ ${escapeHtml(meal.strCategory)}</li>` : "",
    hasText(meal.strArea) ? `<li class="badge">🌍 ${escapeHtml(meal.strArea)}</li>` : "",
    ...tags.map((tag) => `<li class="badge badge--tag">#${escapeHtml(tag)}</li>`),
  ].join("");

  const links = [
    youtubeUrl ? `<a class="button button--primary" href="${escapeHtml(youtubeUrl)}" target="_blank" rel="noopener noreferrer">▶ Watch on YouTube</a>` : "",
    sourceUrl ? `<a class="button button--secondary" href="${escapeHtml(sourceUrl)}" target="_blank" rel="noopener noreferrer">Original recipe ↗</a>` : "",
  ].join("");

  const imageHtml = hasText(meal.strMealThumb)
    ? `<img class="meal-detail__image" src="${escapeHtml(meal.strMealThumb)}" alt="Photo of ${escapeHtml(meal.strMeal)}" />`
    : "";

  const ingredientsHtml = ingredients.length
    ? `<ul class="ingredient-list">${ingredients
        .map(
          (ingredient) => `
          <li class="ingredient">
            <img class="ingredient__image" src="${escapeHtml(ingredient.imageUrl)}" alt="" loading="lazy" width="40" height="40" />
            <span class="ingredient__name">${escapeHtml(ingredient.name)}</span>
            <span class="ingredient__measure">${escapeHtml(ingredient.measure)}</span>
          </li>`
        )
        .join("")}</ul>`
    : `<p>No ingredient list is available for this recipe.</p>`;

  const instructionsHtml = instructionSteps.length
    ? `<ol class="step-list">${instructionSteps
        .map((step) => `<li class="step-list__item">${escapeHtml(step)}</li>`)
        .join("")}</ol>`
    : `<p>No instructions are available for this recipe.</p>`;

  return `
    <article class="meal-detail">
      <header class="meal-detail__hero">
        ${imageHtml}
        <div>
          <h2 class="meal-detail__title">${escapeHtml(meal.strMeal)}</h2>
          <ul class="badge-list">${badges}</ul>
          ${links ? `<div class="link-row">${links}</div>` : ""}
        </div>
      </header>

      <div class="meal-detail__body">
        <section aria-labelledby="ingredients-title">
          <h3 id="ingredients-title" class="meal-detail__section-title">Ingredients</h3>
          ${ingredientsHtml}
        </section>

        <section aria-labelledby="instructions-title">
          <h3 id="instructions-title" class="meal-detail__section-title">Instructions</h3>
          ${instructionsHtml}
        </section>
      </div>
    </article>`;
}
