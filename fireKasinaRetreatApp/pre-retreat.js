import { attachFoodDownload, dietLabels } from "./food-report.js?v=ee2e1266054d";
function text(node, value) {
  if (node.textContent !== value) node.textContent = value;
}
function foodValues(row) {
  return { diet: row.diet || "", allergies: row.allergies || "", preferences: row.preferences || "" };
}
export function renderPreRetreat(root, ctx) {
  const existing = root.querySelector("[data-pre-retreat]");
  if (existing && existing.dataset.owner === ctx.user) {
    existing.refreshFood();
    return;
  }
  root.innerHTML = `<div class="food-page" data-pre-retreat>
    <h1>Pre-retreat form</h1>
    <div class="food-columns"><section class="panel" aria-labelledby="food-heading">
      <h2 id="food-heading">Food</h2>
      <p class="food-disclosure">Your name and saved answers appear in the food summary. Anyone with the house display link can download it.</p>
      <form><fieldset disabled>
        <label class="field">Normal diet<select name="diet" required>
          <option value="" disabled>Choose your normal diet</option>
          ${Object.entries(dietLabels).map(([key, label]) => '<option value="' + key + '">' + label + "</option>").join("")}
        </select></label>
        <label class="field">Allergies <span class="food-optional" aria-hidden="true">Optional</span><textarea name="allergies" maxlength="2000" rows="3"></textarea></label>
        <label class="field">Preferences <span class="food-optional" aria-hidden="true">Optional</span><textarea name="preferences" maxlength="2000" rows="3"></textarea></label>
        <div data-conflict hidden>
          <p>Your food details changed on another device. These are the latest saved answers.</p>
          <dl class="food-latest"><dt>Normal diet</dt><dd data-latest="diet"></dd><dt>Allergies</dt><dd data-latest="allergies"></dd><dt>Preferences</dt><dd data-latest="preferences"></dd></dl>
          <div class="actions"><button type="button" class="btn" data-use-saved>Use saved answers</button><button type="button" class="btn" data-keep>Save my edits</button></div>
        </div>
        <div class="actions"><button class="btn primary" type="submit">Save food details</button><span class="muted" data-save-status role="status"></span></div>
      </fieldset></form>
      <p class="form-error" data-error role="alert" hidden></p>
      <button class="btn" type="button" data-retry hidden>Retry loading</button>
    </section>
    <section class="panel food-summary" aria-labelledby="food-summary-heading">
      <h2 id="food-summary-heading">Food summary</h2>
      <p class="muted" data-count role="status">Loading food responses\u2026</p>
      <dl class="food-counts" hidden>${Object.entries(dietLabels).map(([key, label]) => "<div><dt>" + label + '</dt><dd data-count-diet="' + key + '">0</dd></div>').join("")}</dl>
      <button class="btn" type="button" data-download>Download summary (CSV)</button>
    </section></div></div>`;
  const page = root.querySelector("[data-pre-retreat]"), form = page.querySelector("form");
  page.dataset.owner = ctx.user;
  const fields = form.querySelector("fieldset"), save = form.querySelector("[type=submit]");
  const error = page.querySelector("[data-error]"), retry = page.querySelector("[data-retry]");
  const conflict = form.querySelector("[data-conflict]"), status = form.querySelector("[data-save-status]");
  let base, newer, reading = false, saving = false, generation = 0;
  const active = () => page.isConnected && ctx.isCurrent();
  const values = () => ({
    diet: form.elements.diet.value,
    allergies: form.elements.allergies.value,
    preferences: form.elements.preferences.value
  });
  const matches = (row) => {
    const saved = foodValues(row), draft = values();
    return Object.keys(saved).every((key) => saved[key] === draft[key]);
  };
  function editStatus(message) {
    const blocked = !base || saving;
    if (fields.disabled !== blocked) fields.disabled = blocked;
    const disabled = blocked || Boolean(newer);
    if (save.disabled !== disabled) save.disabled = disabled;
    text(status, message);
  }
  function loadFields(row) {
    for (const [key, value] of Object.entries(foodValues(row))) form.elements[key].value = value;
    base = row;
    newer = null;
    conflict.hidden = true;
    editStatus(row.version ? "Food details saved." : "");
  }
  function showError(message, canRetry) {
    text(error, message);
    if (error.hidden !== !message) error.hidden = !message;
    if (retry.hidden !== !canRetry) retry.hidden = !canRetry;
  }
  function applyReport(report, afterSave = false) {
    const own = report.responses.find((row) => row.name === ctx.user);
    if (report.user !== ctx.user || !own) throw new Error("Sign in again to open your food form.");
    const submitted = report.responses.filter((row) => row.diet);
    text(page.querySelector("[data-count]"), submitted.length + " of " + report.responses.length + " submitted");
    for (const count of page.querySelectorAll("[data-count-diet]"))
      text(count, String(submitted.filter((row) => row.diet === count.dataset.countDiet).length));
    const counts = page.querySelector(".food-counts");
    if (counts.hidden) counts.hidden = false;
    if (!base || afterSave || own.version > base.version && (matches(base) || matches(own))) loadFields(own);
    else if (own.version > base.version) {
      newer = own;
      for (const cell of form.querySelectorAll("[data-latest]")) {
        const key = cell.dataset.latest;
        text(cell, key === "diet" ? dietLabels[own.diet] : own[key] || "Left blank");
      }
      if (conflict.hidden) conflict.hidden = false;
      editStatus("Your edits are still here.");
    }
  }
  async function refreshFood() {
    if (saving || reading || !active()) return;
    reading = true;
    const seq = generation;
    try {
      const result = await ctx.readFoodReport();
      if (active() && seq === generation) {
        applyReport(result);
        if (!retry.hidden) showError("", false);
      }
    } catch (e) {
      if (active() && seq === generation) showError(e.message || "Could not load your food details.", true);
    } finally {
      reading = false;
    }
  }
  async function saveFood(version) {
    if (saving || !base || !form.reportValidity()) return;
    saving = true;
    generation++;
    const draft = values();
    editStatus("Saving\u2026");
    showError("", false);
    try {
      const report = await ctx.api("/api/pre-retreat", { method: "POST", body: { ...draft, version } });
      if (active()) {
        saving = false;
        applyReport(report, true);
      }
    } catch (e) {
      if (!active()) return;
      saving = false;
      editStatus("Your edits are still here.");
      if (e.status === 409) {
        showError("Another save arrived first. Checking the latest answers\u2026", true);
        const seq = generation;
        try {
          const result = await ctx.readFoodReport();
          if (active() && seq === generation) {
            applyReport(result);
            showError("", false);
          }
        } catch (failed) {
          if (active()) showError(failed.message, true);
        }
      } else showError(e.message || "Could not save. Please try again.", false);
    }
  }
  form.addEventListener("input", () => {
    if (base && !saving) editStatus(matches(base) ? base.version ? "Food details saved." : "" : "Unsaved changes");
  });
  form.onsubmit = (event) => {
    event.preventDefault();
    if (!newer && base) saveFood(base.version);
  };
  form.querySelector("[data-use-saved]").onclick = () => {
    if (newer) loadFields(newer);
  };
  form.querySelector("[data-keep]").onclick = () => {
    if (newer) saveFood(newer.version);
  };
  retry.onclick = refreshFood;
  page.refreshFood = refreshFood;
  attachFoodDownload(page.querySelector("[data-download]"), ctx);
  refreshFood();
}
