import { attachFoodDownload, dietLabels } from "./food-report.js?v=ff06908153af";
import { onDialogClosed } from "./practice-voice.js?v=ff06908153af";
function text(node, value) {
  if (node.textContent !== value) node.textContent = value;
}
export function renderPreRetreat(root, ctx) {
  const existing = root.querySelector("[data-pre-retreat]");
  if (existing && existing.dataset.owner === ctx.user) {
    existing.refreshFood();
    return;
  }
  root.innerHTML = `<div class="food-page" data-pre-retreat>
    <h1>Pre-retreat form</h1>
    <div class="food-columns"><div class="retreat-form-stack"><section class="panel" data-food-editor aria-labelledby="food-heading">
      <h2 id="food-heading">Food</h2>
      <p class="food-disclosure">Your name and saved answers appear in the food summary. Anyone with the house display link can download it.</p>
      <form><fieldset disabled>
        <label class="field">Normal diet<select name="diet" required>
          <option value="" disabled>Choose your normal diet</option>
          ${Object.entries(dietLabels).map(([key, label]) => '<option value="' + key + '">' + label + "</option>").join("")}
        </select></label>
        <label class="field">Allergies <span class="food-optional" aria-hidden="true">Optional</span><textarea name="allergies" maxlength="2000" rows="3"></textarea></label>
        <label class="field">Preferences <span class="food-optional" aria-hidden="true">Optional</span><textarea name="preferences" maxlength="2000" rows="3"></textarea></label>
        <div class="answer-conflict" data-conflict hidden>
          <p>Your food details changed on another device. These are the latest saved answers.</p>
          <dl class="food-latest"><dt>Normal diet</dt><dd data-latest="diet"></dd><dt>Allergies</dt><dd data-latest="allergies"></dd><dt>Preferences</dt><dd data-latest="preferences"></dd></dl>
          <div class="actions"><button type="button" class="btn use-saved" data-use-saved>Use saved answers</button><button type="button" class="btn keep-edits" data-keep>Save my edits</button></div>
        </div>
        <div class="actions"><button class="btn primary" type="submit">Save food details</button><span class="muted save-status" data-save-status role="status"></span></div>
      </fieldset></form>
      <p class="form-error" data-error role="alert" hidden></p>
      <button class="btn retry-read" type="button" data-retry hidden>Retry loading</button>
    </section>
    <section class="panel" data-emergency-editor aria-labelledby="emergency-heading">
      <h2 id="emergency-heading">Emergency details</h2>
      <p class="food-disclosure" id="emergency-privacy">Only you and Niffe, the retreat organizer, can read your saved emergency details. Both fields are optional.</p>
      <form aria-labelledby="emergency-heading" aria-describedby="emergency-privacy" autocomplete="off"><fieldset disabled>
        <div class="emergency-field">
          <label for="emergency-contact">Emergency contact</label>
          <p id="emergency-contact-hint">Include their name, phone number and relationship to you.</p>
          <textarea id="emergency-contact" name="emergencyContact" maxlength="2000" rows="3" aria-describedby="emergency-contact-hint" spellcheck="false"></textarea>
        </div>
        <label class="field">Relevant medical information<textarea name="medicalInformation" maxlength="2000" rows="4" spellcheck="false"></textarea></label>
        <div class="answer-conflict" hidden>
          <p>Your emergency details changed on another device. These are the latest saved answers.</p>
          <dl class="food-latest"><dt>Emergency contact</dt><dd data-latest="emergencyContact"></dd><dt>Relevant medical information</dt><dd data-latest="medicalInformation"></dd></dl>
          <div class="actions"><button type="button" class="btn use-saved">Use saved details</button><button type="button" class="btn keep-edits">Save my emergency edits</button></div>
        </div>
        <div class="actions"><button class="btn primary" type="submit">Save emergency details</button><span class="muted save-status" role="status"></span></div>
      </fieldset></form>
      <p class="form-error" role="alert" hidden></p>
      <button class="btn retry-read" type="button" hidden>Check saved details</button>
    </section></div><div class="retreat-form-stack">
    <section class="panel food-summary" aria-labelledby="food-summary-heading">
      <h2 id="food-summary-heading">Food summary</h2>
      <p class="muted" data-count role="status">Loading food responses\u2026</p>
      <dl class="food-counts" hidden>${Object.entries(dietLabels).map(([key, label]) => "<div><dt>" + label + '</dt><dd data-count-diet="' + key + '">0</dd></div>').join("")}</dl>
      <button class="btn" type="button" data-download>Download summary (CSV)</button>
    </section>
    ${ctx.user === "Niffe" ? '<section class="panel emergency-organizer"><h2>Participant emergency details</h2><button class="btn" type="button" data-emergency-roster aria-haspopup="dialog">View emergency details</button></section>' : ""}
    </div></div></div>`;
  const page = root.querySelector("[data-pre-retreat]");
  page.dataset.owner = ctx.user;
  const active = () => page.isConnected && ctx.isCurrent();
  function foodRow(report) {
    const own = report.responses.find((row) => row.name === ctx.user);
    if (report.user !== ctx.user || !own) throw new Error("Sign in again to open your food form.");
    const submitted = report.responses.filter((row) => row.diet);
    text(page.querySelector("[data-count]"), submitted.length + " of " + report.responses.length + " submitted");
    for (const count of page.querySelectorAll("[data-count-diet]"))
      text(count, String(submitted.filter((row) => row.diet === count.dataset.countDiet).length));
    const counts = page.querySelector(".food-counts");
    if (counts.hidden) counts.hidden = false;
    return own;
  }
  page.refreshFood = bindAnswers(page.querySelector("[data-food-editor]"), active, {
    fields: ["diet", "allergies", "preferences"],
    saved: "Food details saved.",
    row: foodRow,
    read: ctx.readFoodReport,
    save: (data) => ctx.api("/api/pre-retreat", { method: "POST", body: data })
  });
  const emergencyPath = "/api/pre-retreat/emergency";
  function emergencyRow(result) {
    var _a;
    if (result.user !== ctx.user || ((_a = result.response) == null ? void 0 : _a.name) !== ctx.user)
      throw new Error("Sign in again to open your emergency details.");
    return result.response;
  }
  bindAnswers(page.querySelector("[data-emergency-editor]"), active, {
    fields: ["emergencyContact", "medicalInformation"],
    saved: "Emergency details saved.",
    row: emergencyRow,
    read: () => ctx.api(emergencyPath),
    save: (data) => ctx.api(emergencyPath, { method: "POST", body: data })
  });
  attachFoodDownload(page.querySelector("[data-download]"), ctx);
  const roster = page.querySelector("[data-emergency-roster]");
  if (roster) roster.onclick = () => openEmergencyRoster(ctx);
}
function bindAnswers(section, active, options) {
  const form = section.querySelector("form");
  const fields = form.querySelector("fieldset"), save = form.querySelector("[type=submit]");
  const error = section.querySelector(".form-error"), retry = section.querySelector(".retry-read");
  const conflict = form.querySelector(".answer-conflict"), status = form.querySelector(".save-status");
  let base, newer, reading = false, saving = false, generation = 0;
  const values = () => Object.fromEntries(options.fields.map((key) => [key, form.elements[key].value]));
  const matches = (row) => options.fields.every((key) => form.elements[key].value === (row[key] || ""));
  function editStatus(message) {
    const blocked = !base || saving;
    if (fields.disabled !== blocked) fields.disabled = blocked;
    const disabled = blocked || Boolean(newer);
    if (save.disabled !== disabled) save.disabled = disabled;
    text(status, message);
  }
  function loadFields(row) {
    for (const key of options.fields) form.elements[key].value = row[key] || "";
    base = row;
    newer = null;
    conflict.hidden = true;
    editStatus(row.version ? options.saved : "");
  }
  function showError(message, canRetry) {
    text(error, message);
    if (error.hidden !== !message) error.hidden = !message;
    if (retry.hidden !== !canRetry) retry.hidden = !canRetry;
  }
  function applyRow(own, afterSave = false) {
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
  async function refreshAnswers() {
    if (saving || reading || !active()) return;
    reading = true;
    const seq = generation;
    try {
      const result = await options.read();
      if (active() && seq === generation) {
        applyRow(options.row(result));
        if (!retry.hidden) showError("", false);
      }
    } catch (e) {
      if (active() && seq === generation) showError(e.message || "Could not load your saved answers.", true);
    } finally {
      reading = false;
    }
  }
  async function saveAnswers(version) {
    if (saving || !base || !form.reportValidity()) return;
    saving = true;
    generation++;
    const draft = values();
    editStatus("Saving\u2026");
    showError("", false);
    try {
      const result = await options.save({ ...draft, version });
      if (active()) {
        saving = false;
        applyRow(options.row(result), true);
      }
    } catch (e) {
      if (!active()) return;
      saving = false;
      editStatus("Your edits are still here.");
      if (e.status === 409) {
        showError("Another save arrived first. Checking the latest answers\u2026", true);
        const seq = generation;
        try {
          const result = await options.read();
          if (active() && seq === generation) {
            applyRow(options.row(result));
            showError("", false);
          }
        } catch (failed) {
          if (active()) showError(failed.message, true);
        }
      } else showError(e.message || "Could not save. Please try again.", false);
    }
  }
  form.addEventListener("input", () => {
    if (base && !saving) editStatus(matches(base) ? base.version ? options.saved : "" : "Unsaved changes");
  });
  form.onsubmit = (event) => {
    event.preventDefault();
    if (!newer && base) saveAnswers(base.version);
  };
  form.querySelector(".use-saved").onclick = () => {
    if (newer) loadFields(newer);
  };
  form.querySelector(".keep-edits").onclick = () => {
    if (newer) saveAnswers(newer.version);
  };
  retry.onclick = refreshAnswers;
  refreshAnswers();
  return refreshAnswers;
}
function openEmergencyRoster(ctx) {
  const form = ctx.openDialog("Participant emergency details", `
    <p role="status" data-loading>Loading saved details\u2026</p>
    <button type="button" class="btn" data-try-again hidden>Try again</button>
    <div class="emergency-record" hidden>
      <div class="field"><label for="emergency-participant">Participant</label><select id="emergency-participant" data-person></select></div>
      <dl class="food-latest">
        <dt>Emergency contact</dt><dd data-contact></dd>
        <dt>Relevant medical information</dt><dd data-medical></dd>
      </dl>
    </div>`, () => {
  });
  const dialog = form.closest("dialog"), record = form.querySelector(".emergency-record");
  const person = form.querySelector("[data-person]"), contact = form.querySelector("[data-contact]");
  const medical = form.querySelector("[data-medical]"), message = form.querySelector("[data-loading]");
  const retry = form.querySelector("[data-try-again]");
  const active = () => dialog.open && form.isConnected && ctx.isCurrent();
  let rows = [];
  function showSelected() {
    const selected = rows.find((row) => row.name === person.value);
    text(contact, (selected == null ? void 0 : selected.emergencyContact) || "No contact provided.");
    text(medical, (selected == null ? void 0 : selected.medicalInformation) || "No information provided.");
  }
  function closeRecord() {
    if (dialog.open && form.isConnected) ctx.closeDialog();
  }
  function onVisibility() {
    if (document.hidden) closeRecord();
  }
  document.addEventListener("visibilitychange", onVisibility);
  window.addEventListener("pagehide", closeRecord);
  onDialogClosed(form, () => {
    document.removeEventListener("visibilitychange", onVisibility);
    window.removeEventListener("pagehide", closeRecord);
    rows = [];
    person.replaceChildren();
    text(contact, "");
    text(medical, "");
  });
  async function load() {
    retry.hidden = true;
    text(message, "Loading saved details\u2026");
    try {
      const result = await ctx.api("/api/admin/pre-retreat/emergency");
      if (!active()) return;
      if (result.user !== "Niffe" || !Array.isArray(result.responses))
        throw new Error("Sign in as Niffe to view participant details.");
      rows = result.responses;
      for (const row of rows) person.add(new Option(row.name, row.name));
      showSelected();
      message.hidden = true;
      record.hidden = false;
    } catch (error) {
      if (active()) {
        text(message, error.message || "Could not load participant details.");
        retry.hidden = false;
      }
    }
  }
  person.onchange = showSelected;
  retry.onclick = load;
  load();
}
