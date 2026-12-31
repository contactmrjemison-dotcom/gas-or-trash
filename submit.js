/* Submit Your Music: FormSubmit thank-you state, Stripe $10 button, shareable #submit / /submit/. */
(function () {
  "use strict";
  var SITE = window.GOT_SITE || {};
  var form = document.getElementById("got-submit-form");
  var thanks = document.getElementById("submit-thanks");
  var stripeBtn = document.getElementById("thanks-stripe-10");
  var params = new URLSearchParams(location.search);
  var submitted = params.get("submitted") === "1";

  function stripe10() {
    return SITE.stripeFor ? SITE.stripeFor("stripeSubmit10") : String(SITE.stripeSubmit10 || "").trim();
  }

  function paintStripe(el) {
    if (!el) return;
    var href = stripe10();
    if (!href) {
      el.hidden = true;
      return;
    }
    el.hidden = false;
    el.href = href;
    el.target = "_blank";
    el.rel = "noopener noreferrer";
  }

  if (form) {
    var next = form.querySelector('input[name="_next"]');
    if (next) {
      var url = new URL(location.href);
      url.searchParams.set("submitted", "1");
      url.hash = "submit";
      next.value = url.toString();
    }
  }

  paintStripe(stripeBtn);
  document.querySelectorAll("[data-stripe='stripeSubmit10'], [data-stripe='skipTheLine']").forEach(paintStripe);

  if (submitted && thanks) {
    thanks.hidden = false;
    if (form) form.hidden = true;
    var target = document.getElementById("submit");
    if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
  }
})();
