import { appURL } from "./app-path.js?v=496032d188b3";
import { createRecovery } from "./backup-format.js?v=496032d188b3";
export async function renderJournalMail(container, ctx) {
  var _a, _b;
  const h = ctx.escape;
  const section = document.createElement("section");
  section.className = "panel journal-mail";
  container.replaceChildren(section);
  section.innerHTML = "<h3>Nightly email backup</h3>";
  if (((_a = ctx.state) == null ? void 0 : _a.journalCloud) || ((_b = ctx.state) == null ? void 0 : _b.sample)) {
    section.insertAdjacentHTML("beforeend", '<p class="muted">Use Daily backup to save a copy to this device. Email delivery is unavailable on this site.</p>');
    return;
  }
  const api = (action, body) => ctx.api("/api/journal-mail" + (action ? "/" + action : ""), body ? { method: "POST", body } : {});
  async function draw() {
    var _a2;
    const s = await api("");
    if (!section.isConnected || ((_a2 = ctx.isCurrent) == null ? void 0 : _a2.call(ctx)) === false) return;
    section.innerHTML = `<h3>Nightly email backup</h3><p>${s.enabled ? "Enabled for " + h(s.email) + "." : "Off."}
      ${s.configured ? "Runs after midnight Auckland time." : "Email delivery needs server configuration."}</p>
      ${s.lastSent ? '<p class="muted">Last accepted by mail service \xB7 ' + h(s.lastSent) + " Auckland time.</p>" : ""}
      ${s.error ? '<p role="status">' + h(s.error) + "</p>" : ""}
      ${s.pending ? "<p>Awaiting verification for " + h(s.pending.email) + ".</p>" : ""}
      <div class="actions">${s.configured ? '<button class="btn" data-mail="setup">' + (s.enabled || s.pending ? "Change email or passphrase" : "Set up email backup") + "</button>" : ""}
        ${s.pending && s.configured ? '<button class="btn" data-mail="verify">Enter code</button>' : ""}
        ${s.enabled || s.pending ? '<button class="btn" data-mail="disable">Turn off</button>' : ""}</div>
      ${s.downloads.map((d) => '<p><a class="btn" href="' + h(appURL("api/journal-mail/download?day=" + encodeURIComponent(d) + "&owner=" + encodeURIComponent(ctx.user)).href) + '" download>Download encrypted backup \xB7 ' + h(d) + "</a></p>").join("")}`;
  }
  function verify() {
    ctx.openDialog("Verify backup email", '<label class="field">Six-digit code<input name="code" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6" required></label><button class="btn primary">Enable nightly email</button>', async (f) => {
      await api("verify", { code: f.elements.code.value.trim() });
      await draw();
    });
  }
  section.addEventListener("click", (event) => {
    var _a2;
    const action = (_a2 = event.target.closest("[data-mail]")) == null ? void 0 : _a2.dataset.mail;
    if (action === "setup") {
      ctx.openDialog("Set up nightly email", `<p>Each email contains your complete encrypted practice journal. Keep the passphrase somewhere you can recover it.</p>
        <label class="field">Email address<input type="email" name="email" autocomplete="email" required maxlength="254"></label>
        <label class="field">Backup passphrase<input type="password" name="passphrase" minlength="12" required autocomplete="new-password"></label>
        <label class="field">Confirm passphrase<input type="password" name="again" required autocomplete="new-password"></label>
        <button class="btn primary">Send verification code</button>`, async (f) => {
        var _a3;
        if (f.elements.passphrase.value !== f.elements.again.value) throw new Error("The passphrases differ.");
        const recovery = await createRecovery(f.elements.passphrase.value);
        if (((_a3 = ctx.isCurrent) == null ? void 0 : _a3.call(ctx)) === false) throw new Error("Sign in again to continue.");
        try {
          await api("request", { email: f.elements.email.value.trim(), recovery });
        } catch (error) {
          if (error.status !== 502) throw error;
          ctx.toast(error.message);
        }
        await draw();
        verify();
      });
    } else if (action === "verify") verify();
    else if (action === "disable") {
      ctx.openDialog("Turn off nightly email?", '<p>Scheduled emails and temporary server download copies will be removed.</p><button class="btn primary">Turn off</button>', async () => {
        await api("disable", {});
        await draw();
      });
    }
  });
  try {
    await draw();
  } catch (e) {
    const message = document.createElement("p");
    message.setAttribute("role", "status");
    message.textContent = e.message;
    section.append(message);
  }
}
