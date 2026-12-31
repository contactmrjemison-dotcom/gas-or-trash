(function () {
  "use strict";
  var SITE = window.GOT_SITE || {};
  var email = SITE.email || "trunkbangsessions@gmail.com";

  function money(key, fallback) {
    var raw = String((SITE.prices || {})[key] || fallback || "").trim();
    if (!raw) return "";
    return raw.charAt(0) === "$" ? raw : "$" + raw;
  }

  function stripeUrl(key) {
    if (SITE.stripeFor) return SITE.stripeFor(key);
    return "";
  }

  document.querySelectorAll("[data-price]").forEach(function (el) {
    var key = el.getAttribute("data-price");
    var fallback = el.getAttribute("data-fallback") || "";
    el.textContent = money(key, fallback);
  });

  document.querySelectorAll("[data-stripe]").forEach(function (el) {
    var key = el.getAttribute("data-stripe");
    var href = stripeUrl(key);
    if (!href) {
      el.hidden = true;
      el.setAttribute("aria-hidden", "true");
      return;
    }
    el.hidden = false;
    el.removeAttribute("aria-hidden");
    if (el.tagName === "A") {
      el.href = href;
      el.target = "_blank";
      el.rel = "noopener noreferrer";
    } else {
      el.addEventListener("click", function () {
        window.open(href, "_blank", "noopener");
      });
    }
  });

  document.querySelectorAll("[data-submit-mail]").forEach(function (el) {
    el.href = "mailto:" + email + "?subject=" + encodeURIComponent("Gas or Trash Submission") +
      "&body=" + encodeURIComponent("Artist name:\nSong title:\nLink to song or video:\nEmail:\nInstagram:\n");
  });
})();
