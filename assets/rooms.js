/* Label rooms: sponsors, roster playback, vote-button motion, section reveal. */
(function () {
  "use strict";

  var SITE = window.GOT_SITE || {};
  var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function sponsorItems() {
    var list = Array.isArray(SITE.sponsors) ? SITE.sponsors.slice() : [];
    if (!list.length) {
      list = [
        { name: "DistroKid" },
        { name: "All-Star Appliance LLC" },
        { name: "J-Fadez The Barber" },
        { name: "TRUNKBANG LLC" },
        { name: "Your brand here — become a sponsor", link: "mailto:trunkbangsessions@gmail.com?subject=Gas%20or%20Trash%20Sponsorship" }
      ];
    }
    return list;
  }

  function renderSponsors() {
    var track = document.getElementById("sponsor-track");
    if (!track) return;
    var items = sponsorItems();
    function nodeFor(item) {
      var el = item.link ? document.createElement("a") : document.createElement("span");
      el.className = "sponsor-item";
      if (item.link) {
        el.href = item.link;
        if (/^https?:/i.test(item.link)) {
          el.target = "_blank";
          el.rel = "noopener noreferrer";
        }
      }
      if (item.logo) {
        var img = document.createElement("img");
        img.src = item.logo;
        img.alt = "";
        el.appendChild(img);
      }
      el.appendChild(document.createTextNode(item.name || "Sponsor"));
      return el;
    }
    function fill() {
      items.forEach(function (item, index) {
        if (index) {
          var dot = document.createElement("span");
          dot.className = "sponsor-dot";
          dot.setAttribute("aria-hidden", "true");
          dot.textContent = "•";
          track.appendChild(dot);
        }
        track.appendChild(nodeFor(item));
      });
    }
    track.innerHTML = "";
    fill();
    fill();
  }

  function pageHref(artist) {
    var raw = String(artist.shortUrl || "");
    var slug = raw.split("/").filter(Boolean).pop();
    return slug ? slug + "/" : "#";
  }

  var rosterAudio = null;

  function pauseRoster(except) {
    document.querySelectorAll("audio.roster-audio").forEach(function (audio) {
      if (audio !== except) audio.pause();
    });
    if (rosterAudio && rosterAudio !== except) rosterAudio.pause();
  }

  function renderRoster() {
    var grid = document.getElementById("roster-grid");
    if (!grid) return;
    var artists = window.GOT_ARTISTS || {};
    var ids = Object.keys(artists);
    grid.innerHTML = "";
    ids.forEach(function (id) {
      var artist = artists[id];
      if (!artist) return;
      var card = document.createElement("article");
      card.className = "roster-card reveal";
      var img = document.createElement("img");
      img.src = artist.cover || "assets/brand/favicon.png";
      img.alt = (artist.name || "Artist") + " — " + (artist.songTitle || "Song");
      img.loading = "lazy";
      var name = document.createElement("h3");
      name.textContent = artist.name || "Artist";
      var song = document.createElement("p");
      song.className = "pill";
      song.textContent = artist.songTitle || "Untitled";
      var play = document.createElement("button");
      play.type = "button";
      play.className = "roster-play";
      play.textContent = "Play";
      var audio = document.createElement("audio");
      audio.className = "roster-audio";
      audio.preload = "none";
      audio.controls = false;
      audio.src = artist.songUrl || "";
      var link = document.createElement("a");
      link.className = "roster-link";
      link.href = pageHref(artist);
      link.textContent = "Artist page";
      play.addEventListener("click", function () {
        if (!audio.src) return;
        if (!audio.paused) {
          audio.pause();
          play.textContent = "Play";
          return;
        }
        pauseRoster(audio);
        if (typeof window.GOT_PAUSE_MEDIA === "function") window.GOT_PAUSE_MEDIA(audio);
        var showAudio = document.getElementById("audio");
        if (showAudio) showAudio.pause();
        rosterAudio = audio;
        audio.play().then(function () {
          play.textContent = "Pause";
        }).catch(function () {
          play.textContent = "Play";
        });
      });
      audio.addEventListener("pause", function () { play.textContent = "Play"; });
      audio.addEventListener("play", function () {
        pauseRoster(audio);
        if (typeof window.GOT_PAUSE_MEDIA === "function") window.GOT_PAUSE_MEDIA(audio);
      });
      audio.addEventListener("ended", function () { play.textContent = "Play"; });
      card.appendChild(img);
      card.appendChild(name);
      card.appendChild(song);
      card.appendChild(play);
      card.appendChild(audio);
      card.appendChild(link);
      grid.appendChild(card);
    });
  }

  function bindVoteMotion() {
    document.addEventListener("click", function (event) {
      var btn = event.target.closest && event.target.closest(".nv-btn");
      if (!btn) return;
      if (!btn.querySelector(".nv-ripple")) {
        var ripple = document.createElement("span");
        ripple.className = "nv-ripple";
        ripple.setAttribute("aria-hidden", "true");
        btn.appendChild(ripple);
      }
      btn.classList.remove("is-pop");
      void btn.offsetWidth;
      btn.classList.add("is-pop");
    });
    var grid = document.getElementById("now-voting-grid");
    if (!grid || !window.MutationObserver) return;
    var observer = new MutationObserver(function (records) {
      records.forEach(function (record) {
        var node = record.target;
        if (node.nodeType === 3) node = node.parentNode;
        if (node && node.classList && node.classList.contains("nv-count")) {
          node.classList.remove("is-tick");
          void node.offsetWidth;
          node.classList.add("is-tick");
        }
      });
    });
    observer.observe(grid, { subtree: true, characterData: true, childList: true });
  }

  function bindReveal() {
    var nodes = document.querySelectorAll(".now-voting, .roster-room, .section, .submit-music, .roster-card, .nv-card");
    if (reduceMotion || !("IntersectionObserver" in window)) {
      nodes.forEach(function (node) { node.classList.add("reveal", "in"); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("in");
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.01, rootMargin: "0px 0px -8% 0px" });
    nodes.forEach(function (node) {
      node.classList.add("reveal");
      io.observe(node);
    });
    window.setTimeout(function () {
      nodes.forEach(function (node) { node.classList.add("in"); });
    }, 1200);
  }

  function bindRoomNav() {
    var links = document.querySelectorAll(".nav a[href^='#']");
    if (!links.length || !("IntersectionObserver" in window)) return;
    var map = {};
    links.forEach(function (link) {
      var id = link.getAttribute("href").slice(1);
      var section = document.getElementById(id);
      if (section) map[id] = link;
    });
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        links.forEach(function (link) { link.classList.remove("is-active"); });
        var link = map[entry.target.id];
        if (link) link.classList.add("is-active");
      });
    }, { rootMargin: "-40% 0px -50% 0px", threshold: 0.01 });
    Object.keys(map).forEach(function (id) {
      io.observe(document.getElementById(id));
    });
  }

  function boot() {
    renderSponsors();
    renderRoster();
    var originalPause = window.GOT_PAUSE_MEDIA;
    window.GOT_PAUSE_MEDIA = function (except) {
      pauseRoster(except);
      if (typeof originalPause === "function") originalPause(except);
    };
    document.addEventListener("play", function (event) {
      var media = event.target;
      if (!media || (media.classList && media.classList.contains("roster-audio"))) return;
      pauseRoster(null);
    }, true);
    bindVoteMotion();
    bindReveal();
    bindRoomNav();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
