(function() {
  "use strict";
  function install(target, name, value) {
    if (target && !(name in target)) {
      Object.defineProperty(target, name, { value, configurable: true, writable: true });
    }
  }
  install(window, "globalThis", window);
  install(Object, "hasOwn", function(object, key) {
    return Object.prototype.hasOwnProperty.call(object, key);
  });
  install(Object, "fromEntries", function(entries) {
    var object = {};
    Array.from(entries).forEach(function(entry2) {
      Object.defineProperty(object, entry2[0], { value: entry2[1], enumerable: true, configurable: true, writable: true });
    });
    return object;
  });
  install(Array.prototype, "at", function(index) {
    var i = Math.trunc(index) || 0;
    return this[i < 0 ? this.length + i : i];
  });
  install(Element.prototype, "replaceChildren", function() {
    while (this.firstChild) this.removeChild(this.firstChild);
    this.append.apply(this, arguments);
  });
  if (window.AbortController && window.AbortSignal) {
    install(AbortSignal, "timeout", function(ms) {
      var controller = new AbortController();
      setTimeout(function() {
        controller.abort();
      }, ms);
      return controller.signal;
    });
  }
  if (window.crypto && crypto.getRandomValues) {
    install(crypto, "randomUUID", function() {
      var bytes = crypto.getRandomValues(new Uint8Array(16));
      bytes[6] = bytes[6] & 15 | 64;
      bytes[8] = bytes[8] & 63 | 128;
      var hex = Array.from(bytes, function(n) {
        return ("0" + n.toString(16)).slice(-2);
      }).join("");
      return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join("-");
    });
  }
  function entry() {
    return document.querySelector("#main[data-entry-shell]");
  }
  function queue(action) {
    var shell = entry();
    if (!shell) return;
    shell.dataset.pendingAccess = action;
    shell.querySelector("[data-boot-message]").hidden = false;
  }
  document.addEventListener("submit", function(event) {
    if (entry() && event.target.id === "signin") {
      event.preventDefault();
      queue("submit");
    }
  });
  document.addEventListener("click", function(event) {
    if (!entry()) return;
    var button = event.target.closest("button");
    if (!button) return;
    if (button.classList.contains("sign-submit")) queue("submit");
    else if (button.hasAttribute("data-access-mode")) queue(button.dataset.accessMode);
  });
  setTimeout(function() {
    var shell = entry();
    if (shell) shell.querySelector("[data-boot-message]").hidden = false;
  }, 1e4);
})();
