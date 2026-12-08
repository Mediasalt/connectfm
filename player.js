/* Connect:FM – liveplayer (radio.co) */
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
  all("[data-play]", function (b) { b.addEventListener("click", function () { root.classList.contains("playing") ? stop() : play(); }); });
  audio.addEventListener("error", function () { setState(false); });

  var vol = document.querySelector("[data-vol]");
  if (vol) vol.addEventListener("input", function () { audio.volume = vol.value / 100; });

  all("[data-popout]", function (a) {
    a.addEventListener("click", function (e) {
      e.preventDefault(); stop();
      window.open("/listen", "connectfm", "width=440,height=760");
    });
  });

  function refresh() {
    fetch(API + "status").then(function (r) { return r.json(); }).then(function (d) {
      var cur = (d.current_track && d.current_track.title) || "Connect:FM";
      var s = split(cur);
      var art = (d.current_track && (d.current_track.artwork_url_large || d.current_track.artwork_url)) || FALLBACK_ART;
      all("[data-np-full]", function (e) { e.textContent = cur; });
      all("[data-np-title]", function (e) { e.textContent = s.title; });
      all("[data-np-artist]", function (e) { e.textContent = s.artist; });
      all("[data-np-art]", function (e) { if (e.getAttribute("src") !== art) e.src = art; });
      var h = document.querySelector("[data-history]");
      if (h && d.history) {
        h.innerHTML = "";
        d.history.slice(1, 11).forEach(function (x) { var li = document.createElement("li"); li.textContent = x.title; h.appendChild(li); });
      }
      if ("mediaSession" in navigator) {
        navigator.mediaSession.metadata = new MediaMetadata({ title: s.title, artist: s.artist, album: "Connect:FM", artwork: [{ src: art, sizes: "600x600" }] });
      }
    }).catch(function () {});
    if (document.querySelector("[data-np-next]")) {
      fetch(API + "next").then(function (r) { return r.json(); }).then(function (d) {
        var n = d.next_track && d.next_track.title;
        all("[data-np-next]", function (e) { e.textContent = n || "–"; });
      }).catch(function () {});
    }
  }
  refresh();
  setInterval(refresh, 20000);

  var m = document.querySelector(".menu"), n = document.querySelector(".nav");
  if (m && n) m.addEventListener("click", function () { var o = n.classList.toggle("open"); m.setAttribute("aria-expanded", o); });
})();
