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
      var n = parseInt(h.getAttribute("data-count"), 10);
      last.history.slice(1, 1 + (n || 10)).forEach(function (x) {
        var li = document.createElement("li");
        if (h.hasAttribute("data-art")) {
          var q = split(x.title), im = document.createElement("img"), tx = document.createElement("span"), tb = document.createElement("b"), ts = document.createElement("small");
          im.alt = ""; im.width = 48; im.height = 48; im.loading = "lazy"; im.src = artFor(x.title);
          tb.textContent = q.title; ts.textContent = q.artist; tx.appendChild(tb); tx.appendChild(ts);
          li.className = "ha"; li.appendChild(im); li.appendChild(tx);
        } else if (n) {
          var p = split(x.title), b = document.createElement("b"), sp = document.createElement("span");
          b.textContent = p.title; sp.textContent = p.artist; li.appendChild(b); li.appendChild(sp);
        } else li.textContent = x.title;
        h.appendChild(li);
      });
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
  /* ---------- Tablå (schemat från radio.co) ---------- */
  var SCHED = API + "embed/schedule";
  var sched = null, schedAt = 0, schedDay = null;
  var NAMES = { "CONNECT:FM MIX": "Connect:FM Mix", "AFTERNOON MIX": "Afternoon Mix" };
  var WD = ["Sön", "Mån", "Tis", "Ons", "Tor", "Fre", "Lör"];
  function pname(n) { return NAMES[n] || n; }
  function today() {
    try { return new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Stockholm", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date()); }
    catch (e) { return new Date().toISOString().slice(0, 10); }
  }
  function addDays(k, n) { var d = new Date(k + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
  function wday(k) { return new Date(k + "T12:00:00Z").getUTCDay(); }
  function hm(iso) { return iso.slice(11, 16).replace(":", "."); }
  function slotsFor(k) {
    var out = [];
    sched.forEach(function (e) {
      var sd = e.start.slice(0, 10), ed = e.end.slice(0, 10);
      if (sd === k) out.push({ e: e, from: hm(e.start), to: hm(e.end) });
      else if (sd < k && (ed > k || (ed === k && e.end.slice(11, 16) !== "00:00"))) out.push({ e: e, from: "00.00", to: hm(e.end) });
    });
    if (wday(k) === 5) out.push({ prog: true, from: "11.00" });
    out.sort(function (a, b) { return a.from < b.from ? -1 : a.from > b.from ? 1 : (a.prog ? 1 : -1); });
    return out;
  }
  function el(tag, cls, text) { var x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; return x; }
  function renderSched() {
    if (!sched) return;
    var now = Date.now(), cur = null;
    sched.forEach(function (e) { if (Date.parse(e.start) <= now && now < Date.parse(e.end)) cur = e; });
    all("[data-sched-now]", function (x) { x.textContent = cur ? pname(cur.playlist.name) : "Connect:FM"; });
    var box = document.querySelector("[data-schedule]");
    if (!box) return;
    var t = today(), days = [];
    for (var i = 0; i < 7; i++) { var k = addDays(t, i); if (slotsFor(k).some(function (s) { return !s.prog; })) days.push(k); }
    if (!days.length) return;
    if (days.indexOf(schedDay) < 0) schedDay = days[0];
    var bar = box.querySelector("[data-sched-days]"), list = box.querySelector("[data-sched-list]");
    bar.innerHTML = "";
    days.forEach(function (k, i) {
      var d = new Date(k + "T12:00:00Z");
      var b = el("button", null, i === 0 ? "Idag" : i === 1 ? "Imorgon" : WD[d.getUTCDay()] + " " + d.getUTCDate() + "/" + (d.getUTCMonth() + 1));
      b.type = "button"; b.setAttribute("role", "tab"); b.setAttribute("data-day", k); b.setAttribute("aria-selected", k === schedDay);
      bar.appendChild(b);
    });
    list.innerHTML = "";
    slotsFor(schedDay).forEach(function (s) {
      var li = el("li", "slot"), info = el("div"), img = el("img");
      img.alt = ""; img.width = 56; img.height = 56; img.loading = "lazy";
      if (s.prog) {
        li.className += " prog";
        li.appendChild(el("span", "t", s.from));
        img.src = "/img/country.jpg"; li.appendChild(img);
        var b = el("b"), a = el("a", null, "Country Gospel Church"); a.href = "/country-gospel-church"; b.appendChild(a);
        info.appendChild(b); info.appendChild(el("small", null, "Program med Peter Stillberg"));
        li.appendChild(info);
      } else {
        var p = s.e.playlist, isNow = s.e === cur && schedDay === t;
        if (isNow) li.className += " now";
        if (p.colour) li.style.setProperty("--c", p.colour);
        li.appendChild(el("span", "t", s.from + "–" + s.to));
        img.src = p.artwork || FALLBACK_ART; li.appendChild(img);
        info.appendChild(el("b", null, pname(p.name)));
        if (p.artist && p.artist !== "Connect:FM") info.appendChild(el("small", null, p.artist));
        li.appendChild(info);
        if (isNow) li.appendChild(el("span", "onair", "Nu"));
      }
      list.appendChild(li);
    });
    box.classList.add("ready");
  }
  function loadSched() {
    if (!document.querySelector("[data-schedule],[data-sched-now]")) return;
    if (sched && Date.now() - schedAt < 30 * 60000) { renderSched(); return; }
    fetch(SCHED).then(function (r) { return r.json(); }).then(function (d) {
      if (d && d.data && d.data.length) { sched = d.data; schedAt = Date.now(); renderSched(); }
    }).catch(function () {});
  }
  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-day]");
    if (b) { schedDay = b.getAttribute("data-day"); renderSched(); }
  });

  /* ---------- Nytt i låtbanken ---------- */
  var tracks = null, artMap = null;
  function norm(s) { return (s || "").toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim(); }
  function artFor(title) { var t = artMap && artMap[norm(title)]; return (t && t.artwork && t.artwork.url) || FALLBACK_ART; }
  function renderNew() {
    var box = document.querySelector("[data-newtracks]");
    if (!box || !tracks) return;
    box.innerHTML = "";
    tracks.slice().sort(function (a, b) { return b.id - a.id; }).slice(0, 6).forEach(function (t) {
      var li = el("li"), a = el("a", "track"), img = el("img");
      a.href = "https://open.spotify.com/search/" + encodeURIComponent(t.artist + " " + t.title);
      a.target = "_blank"; a.rel = "noopener";
      a.setAttribute("aria-label", t.title + " med " + t.artist + ", sök på Spotify (öppnas i nytt fönster)");
      img.alt = ""; img.width = 300; img.height = 300; img.loading = "lazy";
      img.src = (t.artwork && (t.artwork.large_url || t.artwork.url)) || FALLBACK_ART;
      a.appendChild(img);
      a.appendChild(el("b", null, t.title));
      a.appendChild(el("span", null, t.artist));
      a.appendChild(el("span", "sp", "Spotify ↗"));
      li.appendChild(a);
      box.appendChild(li);
    });
  }
  function loadNew() {
    if (!document.querySelector("[data-newtracks],[data-art]")) return;
    if (tracks) { renderNew(); return; }
    fetch(API + "requests/tracks").then(function (r) { return r.json(); }).then(function (d) {
      var t = d && (d.tracks || d.data);
      if (t && t.length) {
        tracks = t; artMap = {};
        t.forEach(function (x) { artMap[norm(x.artist + " - " + x.title)] = x; });
        renderNew(); render();
      }
    }).catch(function () {});
  }

  /* ---------- E-postadresser (Cloudflare Email Obfuscation) ---------- */
  function cfDecode(hex) {
    var k = parseInt(hex.substr(0, 2), 16), s = "";
    for (var i = 2; i < hex.length; i += 2) s += String.fromCharCode(parseInt(hex.substr(i, 2), 16) ^ k);
    try { return decodeURIComponent(escape(s)); } catch (e) { return s; }
  }
  function fixEmails() {
    document.querySelectorAll('a[href*="/cdn-cgi/l/email-protection#"]').forEach(function (a) {
      a.setAttribute("href", "mailto:" + cfDecode(a.getAttribute("href").split("#")[1]));
    });
    document.querySelectorAll("[data-cfemail]").forEach(function (e) {
      e.parentNode.replaceChild(document.createTextNode(cfDecode(e.getAttribute("data-cfemail"))), e);
    });
  }

  /* ---------- Dagens andakt ---------- */
  var andakt = null;
  var MONTHS = ["januari", "februari", "mars", "april", "maj", "juni", "juli", "augusti", "september", "oktober", "november", "december"];
  function renderAndakt() {
    var box = document.querySelector("[data-andakt]");
    if (!box || !andakt) return;
    var t = today(), a = null;
    andakt.forEach(function (x) { if (x.date === t) a = x; });
    if (!a) { box.hidden = true; return; }
    var d = new Date(t + "T12:00:00Z");
    box.querySelector("[data-andakt-date]").textContent = d.getUTCDate() + " " + MONTHS[d.getUTCMonth()];
    box.querySelector("[data-andakt-verse]").textContent = a.verse;
    box.querySelector("[data-andakt-ref]").textContent = a.ref;
    box.querySelector("[data-andakt-title]").textContent = a.title;
    var tx = box.querySelector("[data-andakt-text]");
    tx.innerHTML = "";
    a.text.split("\n\n").forEach(function (p) { tx.appendChild(el("p", null, p)); });
    box.querySelector("[data-andakt-prayer]").textContent = a.prayer;
    var sh = box.querySelector(".share");
    if (sh) setShare(sh, "https://connectfm.se/andakt/" + a.date, a.title + " – Dagens bibelord från Connect:FM");
    box.hidden = false;
  }
  function loadAndakt() {
    if (!document.querySelector("[data-andakt]")) return;
    if (andakt) { renderAndakt(); return; }
    fetch("/andakt.json", { cache: "no-cache" }).then(function (r) { return r.json(); }).then(function (d) { andakt = d; renderAndakt(); }).catch(function () {});
  }

  /* ---------- Delning ---------- */
  function setShare(w, url, title) {
    w.setAttribute("data-share-url", url);
    w.setAttribute("data-share-title", title);
    var fb = w.querySelector("[data-share-fb]"), wa = w.querySelector("[data-share-wa]");
    if (fb) fb.href = "https://www.facebook.com/sharer/sharer.php?u=" + encodeURIComponent(url);
    if (wa) wa.href = "https://wa.me/?text=" + encodeURIComponent(title + " " + url);
  }
  function initShare() {
    if (navigator.share) all("[data-share]", function (b) { b.hidden = false; });
    var t = today();
    all("[data-adate]", function (li) { li.hidden = li.getAttribute("data-adate") > t; });
  }
  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-share],[data-copy-url]");
    if (!b) return;
    var w = b.closest("[data-share-url]"), url = w.getAttribute("data-share-url"), title = w.getAttribute("data-share-title");
    if (b.hasAttribute("data-share")) { navigator.share({ title: title, url: url }).catch(function () {}); return; }
    if (navigator.clipboard) navigator.clipboard.writeText(url).then(function () {
      var t = b.textContent; b.textContent = "Länk kopierad!";
      setTimeout(function () { b.textContent = t; }, 2000);
    });
  });

  /* ---------- Önska låt (radio.co) ---------- */
  function loadRequest() {
    var box = document.getElementById("w364503e");
    if (!box || box.getAttribute("data-loaded")) return;
    box.setAttribute("data-loaded", "1");
    var s = document.createElement("script");
    s.src = "https://embed.radio.co/request/w364503e.js";
    s.async = true;
    document.body.appendChild(s);
  }

  /* ---------- Hälsningsformulär och kopiera-knappar ---------- */
  document.addEventListener("submit", function (e) {
    var f = e.target;
    if (!f.matches("[data-formspree]") || !window.fetch) return;
    e.preventDefault();
    var ok = f.parentNode.querySelector("[data-ok]"), err = f.querySelector("[data-err]"), b = f.querySelector("button[type=submit]"), t = b.textContent;
    err.hidden = true; b.disabled = true; b.textContent = "Skickar…";
    fetch(f.action, { method: "POST", body: new FormData(f), headers: { Accept: "application/json" } }).then(function (r) {
      if (!r.ok) throw 0;
      f.hidden = true; ok.hidden = false; ok.focus();
    }).catch(function () { err.hidden = false; b.disabled = false; b.textContent = t; });
  });
  document.addEventListener("click", function (e) {
    var c = e.target.closest("[data-copy]");
    if (!c) return;
    var src = document.querySelector(c.getAttribute("data-copy"));
    if (!src || !navigator.clipboard) return;
    navigator.clipboard.writeText(src.textContent).then(function () {
      var t = c.textContent; c.textContent = "Kopierad!";
      setTimeout(function () { c.textContent = t; }, 2000);
    });
  });

  /* ---------- Installera som app ---------- */
  var installEvt = null;
  function showInstall(on) { all("[data-install]", function (b) { b.hidden = !on; }); }
  window.addEventListener("beforeinstallprompt", function (e) { e.preventDefault(); installEvt = e; showInstall(true); });
  window.addEventListener("appinstalled", function () { installEvt = null; showInstall(false); });
  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-install]");
    if (!b || !installEvt) return;
    installEvt.prompt();
    installEvt.userChoice.then(function () { installEvt = null; showInstall(false); }, function () {});
  });

  fixEmails();
  refresh();
  loadSched();
  loadAndakt();
  initShare();
  loadNew();
  loadRequest();
  setInterval(function () { refresh(); loadSched(); }, 20000);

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
    fixEmails();
    setState(isPlaying());
    render();
    refresh();
    loadSched();
    loadAndakt();
    initShare();
    loadNew();
    loadRequest();
    showInstall(!!installEvt);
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
