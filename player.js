/* Connect:FM – liveplayer (radio.co)
   Sidbyten inom sajten sker utan omladdning, så att radion fortsätter spela. */
(function () {
  var STREAM = "https://streamer.radio.co/s260c0d9fc/listen";
  var API = "https://public.radio.co/stations/s260c0d9fc/";
  var FALLBACK_ART = "/img/icon-512.png";
  var audio = new Audio();
  audio.preload = "none";
  var root = document.documentElement;

  function split(t) {
    var i = (t || "").indexOf(" - ");
    return i > -1 ? { artist: t.slice(0, i), title: t.slice(i + 3) } : { artist: "Connect:FM", title: t || "Connect:FM" };
  }
  function all(sel, fn) { document.querySelectorAll(sel).forEach(fn); }
  function isPlaying() { return root.classList.contains("playing"); }

  /* ---------- Uppspelning ---------- */
  function play() {
    audio.src = STREAM + "?t=" + Date.now();
    audio.play().catch(function () { setState(false); });
    setState(true);
  }
  function stop() { audio.pause(); audio.removeAttribute("src"); audio.load(); setState(false); }
  function setState(on) {
    root.classList.toggle("playing", on);
    all("[data-play]", function (b) { b.setAttribute("aria-label", on ? "Pausa radion" : "Spela Connect:FM live"); b.setAttribute("aria-pressed", on); });
  }
  audio.addEventListener("error", function () { if (audio.getAttribute("src")) setState(false); });

  if ("mediaSession" in navigator) {
    try {
      navigator.mediaSession.setActionHandler("play", play);
      navigator.mediaSession.setActionHandler("pause", stop);
      navigator.mediaSession.setActionHandler("stop", stop);
    } catch (e) {}
  }

  // Delegerade händelser, så att knappar i nyladdat innehåll fungerar direkt
  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-play]");
    if (b) { isPlaying() ? stop() : play(); return; }
    var p = e.target.closest("[data-popout]");
    if (p) {
      e.preventDefault(); stop();
      window.open("/listen", "connectfm", "width=440,height=760");
      return;
    }
    var m = e.target.closest(".menu");
    if (m) {
      var nav = document.querySelector(".nav");
      if (nav) { var o = nav.classList.toggle("open"); m.setAttribute("aria-expanded", o); }
    }
  });
  document.addEventListener("input", function (e) {
    if (e.target.matches("[data-vol]")) audio.volume = e.target.value / 100;
  });

  /* ---------- Nu spelas ---------- */
  var last = null;
  function render() {
    if (!last) return;
    all("[data-np-full]", function (e) { e.textContent = last.cur; });
    all("[data-np-title]", function (e) { e.textContent = last.s.title; });
    all("[data-np-artist]", function (e) { e.textContent = last.s.artist; });
    all("[data-np-art]", function (e) { if (e.getAttribute("src") !== last.art) e.src = last.art; });
    var h = document.querySelector("[data-history]");
    if (h && last.history) {
      h.innerHTML = "";
      last.history.slice(1, 11).forEach(function (x) { var li = document.createElement("li"); li.textContent = x.title; h.appendChild(li); });
    }
    if (last.next !== undefined) all("[data-np-next]", function (e) { e.textContent = last.next || "–"; });
  }
  function refresh() {
    fetch(API + "status").then(function (r) { return r.json(); }).then(function (d) {
      var cur = (d.current_track && d.current_track.title) || "Connect:FM";
      var s = split(cur);
      var art = (d.current_track && (d.current_track.artwork_url_large || d.current_track.artwork_url)) || FALLBACK_ART;
      last = { cur: cur, s: s, art: art, history: d.history, next: last ? last.next : undefined };
      render();
      if ("mediaSession" in navigator) {
        navigator.mediaSession.metadata = new MediaMetadata({ title: s.title, artist: s.artist, album: "Connect:FM", artwork: [{ src: art, sizes: "600x600" }] });
      }
    }).catch(function () {});
    if (document.querySelector("[data-np-next]")) {
      fetch(API + "next").then(function (r) { return r.json(); }).then(function (d) {
        var n = (d.next_track && d.next_track.title) || null;
        if (last) last.next = n;
        all("[data-np-next]", function (e) { e.textContent = n || "–"; });
      }).catch(function () {});
    }
  }
  refresh();
  setInterval(refresh, 20000);

  /* ---------- Sidbyte utan omladdning ---------- */
  if (!window.history.pushState || !window.fetch || !window.DOMParser) return;

  var loading = 0;
  var shown = location.pathname + location.search;

  function internal(a, e) {
    if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return false;
    if (a.target && a.target !== "_self") return false;
    if (a.hasAttribute("download") || a.hasAttribute("data-popout") || a.hasAttribute("data-reload")) return false;
    if (a.origin !== location.origin) return false;
    if (/\.[a-z0-9]{2,5}$/i.test(a.pathname) && !/\.html$/i.test(a.pathname)) return false; // filer, t.ex. sitemap.xml
    if (a.pathname === location.pathname && a.search === location.search && a.hash) return false; // ankare på samma sida
    return true;
  }

  function swap(doc) {
    var main = document.querySelector("main"), nmain = doc.querySelector("main");
    if (!main || !nmain) return false;
    document.title = doc.title;
    root.lang = doc.documentElement.lang || root.lang;
    // Sidans egna klasser (t.ex. "listen"), men behåll "playing"
    var cls = (doc.documentElement.getAttribute("class") || "").split(/\s+/).filter(Boolean);
    if (isPlaying()) cls.push("playing");
    root.className = cls.join(" ");
    // Metadata i <head>
    ['meta[name="description"]', 'link[rel="canonical"]', 'meta[property="og:title"]', 'meta[property="og:description"]',
     'meta[property="og:url"]', 'meta[property="og:image"]', 'meta[property="og:type"]', 'script[type="application/ld+json"]'].forEach(function (sel) {
      var o = document.head.querySelector(sel), n = doc.head.querySelector(sel);
      if (o && n) o.replaceWith(n.cloneNode(true));
      else if (o) o.remove();
      else if (n) document.head.appendChild(n.cloneNode(true));
    });
    var nav = document.querySelector(".nav"), nnav = doc.querySelector(".nav");
    if (nav && nnav) { nav.innerHTML = nnav.innerHTML; nav.classList.remove("open"); }
    var menu = document.querySelector(".menu");
    if (menu) menu.setAttribute("aria-expanded", "false");
    main.replaceWith(document.adoptNode(nmain));
    setState(isPlaying());
    render();
    refresh();
    return true;
  }

  function go(url, push) {
    var id = ++loading;
    root.classList.add("loading");
    fetch(url, { headers: { "Accept": "text/html" } }).then(function (r) {
      var type = r.headers.get("content-type") || "";
      if (type.indexOf("text/html") === -1) throw new Error("not html");
      return r.text().then(function (t) { return { url: r.url, html: t }; });
    }).then(function (res) {
      if (id !== loading) return;
      var doc = new DOMParser().parseFromString(res.html, "text/html");
      if (!swap(doc)) throw new Error("no main");
      root.classList.remove("loading");
      var target = new URL(url, location.href);
      if (push) {
        // Följ ev. omdirigering (t.ex. /blog/… → /blog), men behåll ankaret
        var final = res.url ? new URL(res.url) : target;
        final.hash = target.hash;
        history.pushState({ soft: true }, "", final.href);
      }
      shown = location.pathname + location.search;
      var el = target.hash && document.getElementById(decodeURIComponent(target.hash.slice(1)));
      if (el) el.scrollIntoView(); else window.scrollTo(0, 0);
      var m = document.querySelector("main");
      if (m) { m.setAttribute("tabindex", "-1"); m.focus({ preventScroll: true }); }
    }).catch(function () {
      if (id === loading) location.href = url; // vanlig sidladdning som reserv
    });
  }

  document.addEventListener("click", function (e) {
    var a = e.target.closest("a[href]");
    if (!internal(a, e)) return;
    e.preventDefault();
    if (a.href === location.href) { window.scrollTo(0, 0); return; }
    go(a.href, true);
  });

  history.replaceState({ soft: true }, "", location.href);
  window.addEventListener("popstate", function () {
    if (location.pathname + location.search === shown) return; // bara ankaret ändrades
    go(location.href, false);
  });
})();
