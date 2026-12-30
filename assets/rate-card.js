(function () {
  "use strict";
  var SITE = window.GOT_SITE || {};
  var cash = String(SITE.PAYMENT_LINK || "https://cash.app/$Trunkbang").replace(/\/$/, "");
  var chime = SITE.chime || "$Trunkbang440";
  var email = SITE.email || "trunkbangsessions@gmail.com";

  function money(key, fallback) {
    var raw = String((SITE.prices || {})[key] || fallback || "").trim();
    if (!raw) return "";
    return raw.charAt(0) === "$" ? raw : "$" + raw;
  }
  function amount(key, fallback) {
    return String((SITE.prices || {})[key] || fallback || "").replace(/^\$/, "");
  }
  function cashHref(key, fallback, note) {
    var value = amount(key, fallback);
    var href = cash + (value ? "/" + encodeURIComponent(value) : "");
    return href + "?note=" + encodeURIComponent(note);
  }

  document.querySelectorAll("[data-price]").forEach(function (el) {
    var key = el.getAttribute("data-price");
    var fallback = el.getAttribute("data-fallback") || "";
    el.textContent = money(key, fallback);
  });

  document.querySelectorAll("[data-cash]").forEach(function (el) {
    var key = el.getAttribute("data-cash");
    var fallback = el.getAttribute("data-fallback") || "";
    var note = el.getAttribute("data-note") || ("Gas or Trash " + key);
    el.href = cashHref(key, fallback, note);
    el.target = "_blank";
    el.rel = "noopener noreferrer";
  });

  document.querySelectorAll("[data-copy-chime]").forEach(function (el) {
    el.addEventListener("click", function () {
      var text = chime;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () {
          el.textContent = "Chime copied · " + text;
        }).catch(function () {
          el.textContent = "Chime " + text;
        });
      } else {
        el.textContent = "Chime " + text;
      }
    });
  });

  document.querySelectorAll("[data-submit-mail]").forEach(function (el) {
    el.href = "mailto:" + email + "?subject=" + encodeURIComponent("Gas or Trash MP3 submission") +
      "&body=" + encodeURIComponent("Artist name:\nSong title:\nMP3 attached.\nPaid $10 on Cash App $Trunkbang or Chime $Trunkbang440. Song title is in the payment note.");
  });
})();
