function recipeURL(link) {
  try {
    const url = new URL(link);
    if (/^https?:\/\//i.test(link) && url.hostname && !url.username && !url.password) return url;
  } catch {
  }
  return null;
}
function recipeItem(recipe) {
  const item = document.createElement("li");
  const heading = document.createElement("h2");
  const url = recipeURL(recipe.link);
  if (url) {
    const anchor = document.createElement("a");
    anchor.href = url.href;
    anchor.rel = "noreferrer";
    anchor.textContent = recipe.name;
    heading.append(anchor);
  } else {
    heading.textContent = recipe.name;
  }
  const details = document.createElement("p");
  details.className = "recipe-details";
  details.textContent = [url == null ? void 0 : url.hostname, recipe.author && "Shared by " + recipe.author].filter(Boolean).join(" \xB7 ");
  item.append(heading, details);
  if (recipe.comment) {
    const comment = document.createElement("p");
    comment.className = "recipe-comment";
    comment.textContent = recipe.comment;
    item.append(comment);
  }
  return item;
}
export function renderRecipes(root, ctx) {
  const previous = root.querySelector("[data-recipes]");
  if (previous && previous.dataset.owner === ctx.user) {
    previous.refreshRecipes();
    return;
  }
  root.innerHTML = `<section class="recipes-page" data-recipes>
    <a class="recipes-back" href="#useful-information">\u2190 Useful information</a>
    <div class="recipes-heading">
      <h1>Recipes</h1>
      <button type="button" class="btn primary" data-add>Add recipe</button>
    </div>
    <div class="panel">
      <p class="muted" role="status" data-status>Loading recipes\u2026</p>
      <button type="button" class="btn" data-retry hidden>Retry</button>
      <ul class="recipe-list" aria-label="Shared recipes" hidden></ul>
    </div>
  </section>`;
  const page = root.querySelector("[data-recipes]");
  page.dataset.owner = ctx.user;
  const list = page.querySelector(".recipe-list");
  const status = page.querySelector("[data-status]");
  const retry = page.querySelector("[data-retry]");
  const active = () => page.isConnected && ctx.isCurrent();
  const items = /* @__PURE__ */ new Map();
  let loading = false;
  let generation = 0;
  function displayRecipes(recipes) {
    const ids = new Set(recipes.map((recipe) => recipe.id));
    for (const [id, item] of items) {
      if (!ids.has(id)) {
        item.remove();
        items.delete(id);
      }
    }
    recipes.forEach((recipe, i) => {
      if (!items.has(recipe.id)) items.set(recipe.id, recipeItem(recipe));
      const item = items.get(recipe.id);
      if (item !== list.children[i]) list.insertBefore(item, list.children[i] || null);
    });
    list.hidden = !items.size;
    status.textContent = items.size ? "" : "No recipes yet. Add a recipe to share it with the retreat.";
  }
  async function refreshRecipes() {
    if (loading || !active()) return;
    loading = true;
    const current = generation;
    try {
      const result = await ctx.api("/api/recipes");
      if (!active() || current !== generation) return;
      if (result.user !== ctx.user || !Array.isArray(result.recipes)) throw new Error();
      displayRecipes(result.recipes);
      retry.hidden = true;
    } catch {
      if (!active() || current !== generation) return;
      status.textContent = items.size ? "Couldn\u2019t refresh the recipe list." : "Couldn\u2019t load the recipes.";
      retry.hidden = false;
    } finally {
      if (current === generation) loading = false;
    }
  }
  page.querySelector("[data-add]").onclick = () => {
    let lastPayload;
    let requestId;
    const dialogForm = ctx.openDialog("Add recipe", `
      <fieldset class="recipe-fields">
        <label class="field">Name<input name="name" type="text" required maxlength="120" autofocus></label>
        <label class="field">Link<input name="link" type="url" required maxlength="2048" placeholder="https://example.com/recipe" autocapitalize="off" spellcheck="false"></label>
        <label class="field"><span>Comment <small class="muted">(optional)</small></span><textarea name="comment" rows="3" maxlength="1000"></textarea></label>
      </fieldset>
      <button class="btn primary" type="submit">Save recipe</button>`, async (form) => {
      var _a;
      const fields = form.elements;
      const name = fields.namedItem("name").value.trim();
      const link = fields.namedItem("link").value.trim();
      const comment = fields.namedItem("comment").value.trim();
      if (!name) throw new Error("Enter a recipe name.");
      if (!recipeURL(link)) throw new Error("Enter a full http:// or https:// recipe link without login details.");
      const payload = JSON.stringify([name, link, comment]);
      if (payload !== lastPayload) {
        requestId = crypto.randomUUID();
        lastPayload = payload;
      }
      const fieldset = form.querySelector("fieldset");
      fieldset.disabled = true;
      try {
        const result = await ctx.api("/api/recipes", { method: "POST", body: { requestId, name, link, comment } });
        if (!active()) return;
        if (result.user !== ctx.user || !((_a = result.recipe) == null ? void 0 : _a.id)) throw new Error("Couldn\u2019t confirm the save. Try again.");
        const record = result.recipe;
        if (!items.has(record.id)) {
          const item = recipeItem(record);
          list.prepend(item);
          items.set(record.id, item);
        }
        list.hidden = false;
        status.textContent = "";
        retry.hidden = true;
        ctx.toast("Recipe shared");
        generation++;
        loading = false;
        refreshRecipes();
      } finally {
        fieldset.disabled = false;
      }
    });
    dialogForm.elements.namedItem("name").focus();
  };
  page.refreshRecipes = refreshRecipes;
  retry.onclick = refreshRecipes;
  refreshRecipes();
}
