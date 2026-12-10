const currentPasswordField = '<label class="field">Current password<input type="password" name="currentPassword" autocomplete="current-password" maxlength="512" required></label>';
function changePassword(ctx, notify) {
  ctx.openDialog(
    "Change password",
    `<p>Choose a new password for ${ctx.escape(ctx.user)}. You\u2019ll stay signed in here. Other devices will need the new password.</p>
    ${currentPasswordField}
    <div class="field"><label for="settings-new-password">New password</label><input id="settings-new-password" type="password" name="password" autocomplete="new-password" minlength="8" maxlength="512" required aria-describedby="new-password-hint"><span id="new-password-hint" class="access-hint">Use 8\u2013512 characters.</span></div>
    <label class="field">Confirm new password<input type="password" name="confirmPassword" autocomplete="new-password" maxlength="512" required></label>
    <div class="actions"><button class="btn primary">Save new password</button></div>`,
    async (form) => {
      const { currentPassword, password, confirmPassword } = form.elements;
      if (password.value !== confirmPassword.value) {
        confirmPassword.focus();
        throw new Error("Enter the same new password in both fields.");
      }
      try {
        await ctx.api("/api/account/password", {
          method: "POST",
          body: { currentPassword: currentPassword.value, password: password.value, confirmPassword: confirmPassword.value }
        });
      } catch (error) {
        if (error.status === 403) {
          currentPassword.focus();
          currentPassword.select();
        }
        throw error;
      }
      if (!ctx.isCurrent()) return;
      notify();
      ctx.toast("Password changed");
    }
  );
}
function showCode(ctx, { name, code, expiresAt }) {
  const expiry = new Intl.DateTimeFormat("en-NZ", {
    timeZone: "Pacific/Auckland",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit"
  }).format(new Date(expiresAt));
  const form = ctx.openDialog(
    "Reset code for " + name,
    `<p>Give this code privately to ${ctx.escape(name)}. They can enter it through <strong>Use a reset code</strong> on the sign-in page and choose a new password.</p>
    <label class="field">Single-use reset code<input name="issuedCode" class="issued-code" readonly autocomplete="off" spellcheck="false"></label>
    <p class="reset-expiry">Expires ${ctx.escape(expiry)} (Auckland time).</p>
    <div class="actions"><button type="button" class="btn primary" data-copy-code>Copy code</button><button class="btn">Done</button></div>
    <p class="copy-feedback" role="status" aria-live="polite"></p>`,
    () => {
    }
  );
  const input = form.elements.issuedCode;
  input.value = code;
  const status = form.querySelector("[role=status]");
  form.querySelector("[data-copy-code]").onclick = async () => {
    try {
      await navigator.clipboard.writeText(input.value);
      status.textContent = "Reset code copied.";
    } catch {
      input.focus();
      input.select();
      status.textContent = "Code selected. Use your device\u2019s Copy command.";
    }
  };
}
function resetParticipant(ctx) {
  const people = ctx.state.people.filter((person) => person.name !== ctx.user && person.name !== "Raboon");
  const options = people.map(({ name }) => `<option value="${ctx.escape(name)}">${ctx.escape(name)}</option>`).join("");
  const form = ctx.openDialog(
    "Reset participant password",
    `<p>Choose the person who asked for help. You\u2019ll receive a code to give them privately.</p>
    <div class="field"><label for="reset-participant">Participant</label><select id="reset-participant" name="name" required><option value="">Choose a participant</option>${options}</select></div>
    ${currentPasswordField}
    <label class="reset-confirm"><input type="checkbox" name="confirmReset" required><span data-reset-effect>Issue a code, cancel the participant\u2019s old password and sign them out on every device.</span></label>
    <div class="actions"><button class="btn primary">Issue reset code</button></div>`,
    async (activeForm) => {
      const { name, currentPassword, confirmReset } = activeForm.elements;
      if (!name.value || !confirmReset.checked) throw new Error("Choose a participant and confirm the reset.");
      const close = activeForm.querySelector(".dialog-title button");
      const dialog = activeForm.closest("dialog");
      const preventClose = (event) => event.preventDefault();
      close.disabled = true;
      dialog.addEventListener("cancel", preventClose);
      try {
        const result = await ctx.api("/api/admin/password-reset", {
          method: "POST",
          body: { name: name.value, currentPassword: currentPassword.value }
        });
        if (ctx.isCurrent() && activeForm.isConnected) showCode(ctx, result);
      } catch (error) {
        if (error.status === 403) {
          currentPassword.focus();
          currentPassword.select();
        }
        throw error;
      } finally {
        dialog.removeEventListener("cancel", preventClose);
        close.disabled = false;
      }
    }
  );
  form.elements.name.onchange = () => {
    const person = form.elements.name.value || "the participant";
    form.elements.confirmReset.checked = false;
    form.querySelector("[data-reset-effect]").textContent = "Issue a code, cancel " + person + "\u2019s old password and sign them out on every device.";
  };
}
export function attachAccountSettings(container, ctx, notify) {
  container.querySelector("[data-change-password]").onclick = () => changePassword(ctx, notify);
  if (ctx.user !== "Niffe") return;
  const admin = document.createElement("div");
  admin.className = "account-recovery-tools";
  admin.innerHTML = '<h3>Participant access</h3><p>Give a reset code to someone who has already claimed their account.</p><button class="btn" data-participant-reset>Reset participant password</button>';
  container.append(admin);
  admin.querySelector("button").onclick = () => resetParticipant(ctx);
}
