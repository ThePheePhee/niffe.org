export function outingName(name, escape, note = "") {
  return `<button type="button" class="outing-name" data-outing-person="${escape(name)}" aria-label="${escape("View " + name + "\u2019s outing note")}" aria-haspopup="dialog"><span>${escape(name)}</span>${note ? '<small class="outing-preview">' + escape(note) + "</small>" : ""}</button>`;
}
export function openOutingNote(ctx, name) {
  const form = ctx.openDialog(
    name + "\u2019s outing note",
    '<p class="outing-detail" role="status" aria-live="polite" aria-atomic="true">Checking the current outing note\u2026</p>',
    () => {
    }
  );
  form.dataset.outingViewer = name;
  const dialog = form.closest("dialog");
  dialog.addEventListener("close", () => {
    if (!dialog.open && ctx.isCurrent()) ctx.refresh().catch(() => {
    });
  }, { once: true });
  ctx.refresh().catch(() => updateOutingNote(form, null));
}
export function updateOutingNote(form, state) {
  var _a, _b;
  if (!(form == null ? void 0 : form.isConnected) || !form.dataset.outingViewer) return;
  const name = form.dataset.outingViewer;
  const person = ((_a = state == null ? void 0 : state.people) == null ? void 0 : _a.find((row) => row.name === name)) || (((_b = state == null ? void 0 : state.raboon) == null ? void 0 : _b.name) === name ? state.raboon : null);
  let message = "The current outing note is unavailable. Reconnect to check again.";
  if (person && !state.presenceUnavailable) {
    if (person.status === "out") {
      message = typeof person.note === "string" && person.note.trim() || "No note was added for this outing.";
    } else {
      message = person.status === "in" ? name + " is in. There is no active outing note." : "No active outing note.";
    }
  }
  const text = form.querySelector(".outing-detail");
  if (text.textContent !== message) text.textContent = message;
}
