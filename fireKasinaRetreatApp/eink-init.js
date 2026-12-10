(function() {
  var root = document.documentElement;
  var scope = new URL("./", document.currentScript.src).pathname;
  var key = "fire-kasina:" + scope + ":eink";
  var detectedKey = key + ":detected";
  var theme = document.querySelector('meta[name="theme-color"]');
  var standardColor = theme.content;
  var navigator = window.navigator || {};
  var ua = navigator.userAgent || "";
  function read(name) {
    try {
      return localStorage.getItem(name);
    } catch (error) {
      return null;
    }
  }
  function write(name, value) {
    try {
      localStorage.setItem(name, value);
    } catch (error) {
    }
  }
  function matches(query) {
    return window.matchMedia && window.matchMedia(query).matches;
  }
  function readerModel(value) {
    var model = (value || "").replace(/[\s._-]+/g, "").toLowerCase();
    return /^(?:noteair\d*(?:c|p|plus)?|notemax|novaair\d*c?|nova[23](?:color)?|novapro|maxlumi2?)$/.test(model) || /^(?:poke(?:pro|\d+(?:s|p|color|lite)?)|palma\d*(?:proc?)?|leaf(?:2p?|5c))$/.test(model) || /^(?:tabultra(?:c(?:pro)?)?|tabminic|tabxc?|go(?:color7|6|7|103)(?:2(?:lumi)?|genii)?)$/.test(model);
  }
  var android = /Android[^;)]*;([^)]*)/i.exec(ua);
  var branded = /\b(?:onyx[ _-]*)?boox(?:\b|_|(?=note|nova|tab|palma|poke|leaf|go|max|page))|\beinkbro\b/i;
  var automatic = branded.test(ua) || android && android[1].split(";").some(function(part) {
    return readerModel(part.replace(/\s+Build\/.*/i, ""));
  }) || matches("screen and (monochrome)") || matches("screen and (update: slow)") || read(detectedKey) === "1";
  var preference = read(key);
  function apply() {
    var enabled = preference === "1" || preference !== "0" && Boolean(automatic);
    var changed = root.hasAttribute("data-eink") !== enabled;
    if (changed) {
      if (enabled) root.setAttribute("data-eink", "");
      else root.removeAttribute("data-eink");
    }
    var color = enabled ? "#ffffff" : standardColor;
    if (theme.content !== color) theme.content = color;
    var controls = document.querySelectorAll("input[data-eink-toggle]");
    for (var i = 0; i < controls.length; i++) {
      if (controls[i].checked !== enabled) controls[i].checked = enabled;
    }
    if (changed) window.dispatchEvent(new Event("retreat-appearance-change"));
  }
  var page = new URL(window.location.href);
  if (page.searchParams && page.searchParams.get("eink") === "1") {
    preference = "1";
    write(key, preference);
    page.searchParams.delete("eink");
    try {
      window.history.replaceState(window.history.state, "", page.href);
    } catch (error) {
    }
  }
  apply();
  document.addEventListener("DOMContentLoaded", apply);
  document.addEventListener("change", function(event) {
    if (!event.target.matches("input[data-eink-toggle]")) return;
    preference = event.target.checked ? "1" : "0";
    write(key, preference);
    apply();
  });
  window.addEventListener("storage", function(event) {
    if (event.key !== key && event.key !== null) return;
    preference = read(key);
    apply();
  });
  var hints = navigator.userAgentData;
  if (!automatic && preference !== "0" && preference !== "1" && hints && hints.getHighEntropyValues) {
    try {
      var androidHints = !hints.platform || hints.platform === "Android" || /Android/i.test(ua);
      var fields = androidHints ? ["model", "formFactors"] : ["formFactors"];
      hints.getHighEntropyValues(fields).then(function(details) {
        if (!readerModel(details.model) && !branded.test(details.model || "") && (details.formFactors || []).indexOf("EInk") === -1) return;
        automatic = true;
        write(detectedKey, "1");
        apply();
      }, function() {
      });
    } catch (error) {
    }
  }
})();
