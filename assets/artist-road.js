(function () {
  const q = new URLSearchParams(location.search);
  const id = (q.get("artist") || "jcutta-baddie").replace(/[^a-z0-9-]/gi, "");
  const artist = (window.GOT_ARTISTS && (window.GOT_ARTISTS[id] || window.GOT_ARTISTS["jcutta-baddie"])) || {};
  const SITE = window.GOT_SITE || {};
  const logo = document.getElementById("brand-logo");
  if (logo) {
    logo.src = "assets/brand/merch/logo-primary.png";
    logo.alt = "Gas or Trash";
  }
  const share = document.querySelector("section.share");
  const block = document.createElement("section");
  block.className = "road";
  block.id = "road";
  block.innerHTML = "<h2>ROAD TO THE SHOW: 100</h2><p class='road-count'></p><div class='road-bar'><span></span></div><p class='claim-line'></p><div class='road-actions'></div>";
  const parent = share ? share.parentNode : document.querySelector("main");
  if (share) parent.insertBefore(block, share);
  else if (parent) parent.appendChild(block);

  const cert = document.createElement("figure");
  cert.className = "cert-shot";
  cert.innerHTML = "<img alt='Gas or Trash Certificate of Authenticity signed by Jovaun'><figcaption>Every participant gets this certificate, signed by Jovaun.</figcaption>";
  cert.querySelector("img").src = "assets/brand/certificate.jpg";
  if (share) share.parentNode.insertBefore(cert, share.nextSibling);

  const ways = document.createElement("section");
  ways.className = "road";
  ways.innerHTML = "<h2>WAYS TO VOTE</h2>";
  const rules = [
    ["Like + comment GAS or TRASH + share on Facebook = 100 votes and a spot on the show. Free. Not added to the live tally automatically.", SITE.facebook || "https://facebook.com/Trunkbangsessions", "Open Facebook"],
    ["15-second shout-out = 10 votes. Email the clip.", "mailto:" + (SITE.email || "trunkbangsessions@gmail.com") + "?subject=" + encodeURIComponent("15 SEC SHOUT-OUT"), "Email shout-out"],
    ["Free call-in (440) 253-9534. Chime $Trunkbang440.", "tel:" + (SITE.PHONE || "+14402539534"), "Call"],
    ["Free video call-in.", SITE.VIDEO_CALL_URL || "https://meet.jit.si/GasOrTrashLive", "VIDEO CALL IN"]
  ];
  rules.forEach(([text, href, label]) => {
    const p = document.createElement("p");
    p.textContent = text;
    const a = document.createElement("a");
    a.href = href;
    a.textContent = label;
    if (!href.startsWith("tel:") && !href.startsWith("mailto:")) { a.target = "_blank"; a.rel = "noopener"; }
    ways.appendChild(p);
    ways.appendChild(a);
  });
  const sms = document.createElement("a");
  sms.href = "sms:" + (SITE.PHONE || "+14402539534");
  sms.textContent = "Text";
  ways.appendChild(sms);
  const did = document.createElement("button");
  did.type = "button";
  did.textContent = "I did all 3 on Facebook";
  did.addEventListener("click", () => {
    try { localStorage.setItem("got-fb-trio-" + id, "1"); } catch (err) { /* ignore */ }
    did.textContent = "Logged on this phone";
  });
  ways.appendChild(did);
  if (cert.parentNode) cert.parentNode.insertBefore(ways, cert);

  const keyName = "got-claimed-" + (artist.id || id);
  function claimed() {
    try { return localStorage.getItem(keyName) === "1"; } catch (err) { return false; }
  }
  if (q.get("claimed") === "1") {
    try { localStorage.setItem(keyName, "1"); } catch (err) { /* ignore */ }
  }
  const line = block.querySelector(".claim-line");
  const actions = block.querySelector(".road-actions");
  function paintClaim() {
    line.textContent = claimed()
      ? "This page is claimed on this phone. Share it until the road hits 100."
      : "Artist tools: send $0.99 on Cash App $Trunkbang with this artist’s name in the note to claim the page. Live Gas or Trash submission is $10.";
    actions.innerHTML = "";
    if (claimed()) {
      const badge = document.createElement("span");
      badge.className = "claim-badge";
      badge.textContent = "CLAIMED";
      actions.appendChild(badge);
      return;
    }
    const pay = document.createElement("a");
    const link = SITE.PAYMENT_LINK_99 || SITE.PAYMENT_LINK || "https://cash.app/$Trunkbang";
    const note = "$0.99 CLAIM " + (artist.name || "");
    pay.href = link + (link.indexOf("?") === -1 ? "?" : "&") + "note=" + encodeURIComponent(note);
    pay.target = "_blank";
    pay.rel = "noopener";
    pay.textContent = "CLAIM THIS PAGE · $0.99";
    const done = document.createElement("button");
    done.type = "button";
    done.textContent = "I sent $0.99";
    done.addEventListener("click", () => {
      try { localStorage.setItem(keyName, "1"); } catch (err) { /* ignore */ }
      paintClaim();
    });
    actions.appendChild(pay);
    actions.appendChild(done);
  }
  paintClaim();

  const shareBtn = document.getElementById("share-native");
  if (shareBtn) shareBtn.textContent = "SHARE THIS PAGE";

  const voteKey = artist.voteKey || artist.id || id;
  const bar = block.querySelector(".road-bar span");
  const count = block.querySelector(".road-count");
  count.textContent = "… / 100 toward the show";
  async function road() {
    try {
      const base = "https://abacus.jasoncameron.dev/get/" + encodeURIComponent(voteKey) + "/";
      const [g, t] = await Promise.all([fetch(base + "gas"), fetch(base + "trash")]);
      const gas = g.ok ? Number((await g.json()).value) || 0 : 0;
      const trash = t.ok ? Number((await t.json()).value) || 0 : 0;
      const total = gas + trash;
      const pct = Math.max(0, Math.min(100, total));
      bar.style.width = pct + "%";
      count.textContent = total + " / 100 toward the show";
    } catch (err) {
      count.textContent = "Road tally reconnecting";
    }
  }
  road();
  setInterval(road, 5000);
})();
