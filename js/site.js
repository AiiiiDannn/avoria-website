/* Avoria landing page behaviour.
   A plain script (no modules, no fetch), so the page also works when index.html is opened as a local file. */
(function () {
  "use strict";

  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  document.documentElement.classList.add("js");
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }
  function playSafe(v) { var p = v.play(); if (p && p.catch) p.catch(function () {}); }

  /* ------------------------------------------------------------------ nav */
  var nav = $(".nav");
  var themed = $$("[data-theme]");
  var navLinks = $$(".nav__links a");
  function updateNav() {
    var y = nav.offsetHeight / 2, current = null;
    for (var i = 0; i < themed.length; i++) {
      var r = themed[i].getBoundingClientRect();
      if (r.top <= y && r.bottom > y) { current = themed[i]; break; }
    }
    if (!current) return;
    var theme = current.getAttribute("data-theme");
    nav.setAttribute("data-on", theme === "night" ? "night" : "light");
    nav.style.setProperty("--nav-bg", getComputedStyle(current).backgroundColor);
    nav.classList.toggle("is-solid", theme !== "hero" || !menu.hidden);
    var id = current.id;
    navLinks.forEach(function (a) { a.setAttribute("aria-current", a.getAttribute("href") === "#" + id ? "true" : "false"); });
  }

  var menu = $("#menu"), menuBtn = $(".nav__menu");
  function setMenu(open) {
    menu.hidden = !open;
    menuBtn.setAttribute("aria-expanded", open ? "true" : "false");
    menuBtn.textContent = open ? "Close" : "Menu";
    updateNav();
  }
  menuBtn.addEventListener("click", function () { setMenu(menu.hidden); });
  $$("a", menu).forEach(function (a) { a.addEventListener("click", function () { setMenu(false); }); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !menu.hidden) { setMenu(false); menuBtn.focus(); } });

  /* ------------------------------------------------------------------ hero video: stop when unseen or when motion is reduced */
  var heroVideo = $(".hero__video");
  if (heroVideo) {
    if (reduceMotion) { heroVideo.removeAttribute("autoplay"); heroVideo.pause(); }
    else if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (es) {
        if (es[0].isIntersecting) playSafe(heroVideo); else heroVideo.pause();
      }).observe(heroVideo);
    }
  }

  /* ------------------------------------------------------------------ the glasses turn with the scroll */
  var glasses = (function () {
    var section = $(".glasses");
    if (!section) return null;
    var track = $(".glasses__track", section), canvas = $(".glasses__canvas", section), ctx = canvas.getContext("2d");
    var callouts = $$(".callout", section), steps = $$(".glasses__steps li", section);
    var N = 150, START = 17;                 // 150 frames, 2.4 degrees apart; frame 17 faces the camera
    // scroll progress -> frames turned since START. Flat parts hold one view while its text is read.
    var KEYS = [[0, 0], [0.10, 0], [0.30, 28], [0.40, 28], [0.62, 65], [0.72, 65], [0.94, 139], [1, 139]];
    var set = Math.min(window.innerWidth, 1800) * (window.devicePixelRatio || 1) > 1100 ? "lg" : "sm";
    var frames = [], loaded = [], want = START, drawn = -1, started = false, raf = 0;

    function smooth(t) { return t * t * (3 - 2 * t); }
    function frameAt(p) {
      for (var j = 1; j < KEYS.length; j++) {
        if (p <= KEYS[j][0]) {
          var a = KEYS[j - 1], b = KEYS[j], t = (p - a[0]) / ((b[0] - a[0]) || 1);
          return (START + Math.round(a[1] + (b[1] - a[1]) * smooth(t))) % N;
        }
      }
      return (START + KEYS[KEYS.length - 1][1]) % N;
    }
    function src(i) { return "assets/seq/" + set + "/" + ("00" + i).slice(-3) + ".webp"; }
    function nearest(i) {
      if (loaded[i]) return i;
      for (var d = 1; d < N; d++) {
        if (loaded[(i + d) % N]) return (i + d) % N;
        if (loaded[(i - d + N) % N]) return (i - d + N) % N;
      }
      return -1;
    }
    function draw() {
      var i = nearest(want);
      if (i < 0 || i === drawn) return;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(frames[i], 0, 0, canvas.width, canvas.height);
      drawn = i;
      section.classList.add("is-ready");
    }
    function size() {
      var r = canvas.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.round(r.width * dpr));
      canvas.height = Math.max(1, Math.round(r.height * dpr));
      drawn = -1; draw();
    }
    function progress() {
      var total = track.offsetHeight - window.innerHeight;
      return clamp(-track.getBoundingClientRect().top / (total || 1), 0, 1);
    }
    function update() {
      raf = 0;
      var p = progress(), last = 0;
      want = frameAt(p); draw();
      callouts.forEach(function (c, k) {
        var on = p >= +c.getAttribute("data-in") && p < +c.getAttribute("data-out");
        c.classList.toggle("is-on", on);
        if (p >= +c.getAttribute("data-in")) last = k;
      });
      steps.forEach(function (s, k) { s.classList.toggle("is-on", k <= last); });
    }
    function load() {
      if (started) return;
      started = true;
      var order = [], seen = {};
      function push(i) { i = ((i % N) + N) % N; if (!seen[i]) { seen[i] = 1; order.push(i); } }
      KEYS.forEach(function (k) { push(START + k[1]); });           // the views that hold first
      [12, 6, 3, 1].forEach(function (step) { for (var i = 0; i < N; i += step) push(START + i); });
      var next = 0, busy = 0;
      (function pump() {
        while (busy < 6 && next < order.length) {
          (function (i) {
            var img = new Image();
            busy++;
            img.onload = function () { frames[i] = img; loaded[i] = true; busy--; draw(); pump(); };
            img.onerror = function () { busy--; pump(); };
            img.src = src(i);
          })(order[next++]);
        }
      })();
    }
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (es) { if (es[0].isIntersecting) load(); }, { rootMargin: "150% 0px" }).observe(section);
    } else load();
    window.addEventListener("resize", function () { size(); update(); });
    size(); update();
    return { onScroll: function () { if (!raf) raf = requestAnimationFrame(update); } };
  })();

  /* ------------------------------------------------------------------ what it does: tabs that advance on their own until used */
  (function () {
    var tabs = $$(".what .tab");
    if (!tabs.length) return;
    var panels = tabs.map(function (t) { return document.getElementById(t.getAttribute("aria-controls")); });
    var DWELL = 6500, current = 0, elapsed = 0, last = 0, auto = !reduceMotion, visible = false, paused = false;

    function select(i, focus) {
      current = (i + tabs.length) % tabs.length;
      elapsed = 0;
      tabs.forEach(function (t, j) {
        var on = j === current;
        t.setAttribute("aria-selected", on ? "true" : "false");
        t.tabIndex = on ? 0 : -1;
        panels[j].classList.toggle("is-on", on);
        $(".tab__timer", t).style.transform = "scaleX(0)";
      });
      if (focus) tabs[current].focus();
    }
    function stopAuto() { auto = false; $$(".tab__timer").forEach(function (b) { b.style.transform = "scaleX(0)"; }); }
    function tick(now) {
      requestAnimationFrame(tick);
      var dt = last ? Math.min(now - last, 100) : 0;
      last = now;
      if (!auto || !visible || paused || document.hidden) return;
      elapsed += dt;
      $(".tab__timer", tabs[current]).style.transform = "scaleX(" + Math.min(1, elapsed / DWELL).toFixed(4) + ")";
      if (elapsed >= DWELL) select(current + 1);
    }
    tabs.forEach(function (t, i) {
      t.addEventListener("click", function () { stopAuto(); select(i); });
      t.addEventListener("keydown", function (e) {
        var k = e.key, to = null;
        if (k === "ArrowDown" || k === "ArrowRight") to = current + 1;
        else if (k === "ArrowUp" || k === "ArrowLeft") to = current - 1;
        else if (k === "Home") to = 0;
        else if (k === "End") to = tabs.length - 1;
        if (to !== null) { e.preventDefault(); stopAuto(); select(to, true); }
      });
    });
    var grid = $(".what__layout");
    grid.addEventListener("pointerenter", function () { paused = true; });
    grid.addEventListener("pointerleave", function () { paused = false; });
    grid.addEventListener("focusin", function () { paused = true; });
    grid.addEventListener("focusout", function () { paused = false; });
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (es) { visible = es[0].isIntersecting; }, { threshold: 0.45 }).observe($(".what__stage"));
    } else visible = true;
    select(0);
    requestAnimationFrame(tick);
  })();

  /* ------------------------------------------------------------------ how it works: recordings drive the system diagram */
  (function () {
    var root = $(".how"), TL = window.AVORIA_TIMELINE;
    if (!root || !TL) return;
    var video = $(".player__video", root), playBtn = $(".player__play", root), soundBtn = $(".player__sound", root);
    var bar = $(".player__track", root), fill = $(".player__fill", root), clock = $(".player__time", root);
    var svg = $(".diagram", root), list = $(".log__list", root), picks = $$(".picker__btn", root);
    var ORDER = ["wet-floor", "exit-sign", "backpack"];

    // What happens at each moment, in plain words. Times match js/timeline.js (the deck's slide 3 timeline).
    var LOGS = {
      "wet-floor": [
        [0.15, "Camera, Microphone → Watch", "Video and sound stream to the phone."],
        [1.35, "Watch", "Wet floor sign in view."],
        [1.50, "Watch → Decide", "Hazard."],
        [1.85, "Decide → Speaker", "Warn now. Nobody asked."],
        [2.30, "Speaker", "“Careful, there’s a wet floor sign ahead on your right. Keep to your left and slow down.”"]
      ],
      "exit-sign": [
        [0.15, "Camera, Microphone → Watch", "Video and sound stream to the phone."],
        [0.50, "Watch", "Exit sign in view."],
        [1.05, "Watch → Decide", "Sign."],
        [1.25, "Decide → Speaker", "Tell the user now. The direction comes next."],
        [1.43, "Speaker", "“Exit sign detected, please wait while I check the direction.”"],
        [4.65, "Decide → Gemma", "Simple task: which way does the sign point? Gemma runs on the phone."],
        [5.25, "Gemma → Speaker", "Answer."],
        [5.65, "Speaker", "“Turn left and follow it.”"],
        [7.15, "Camera, Microphone → Watch", "New scene: a door down the hall."],
        [7.55, "Watch → Decide", "Text on the door: E293."],
        [7.80, "Decide → Gemma", "Simple task: say which room this is."],
        [8.05, "Gemma → Speaker", "Answer."],
        [8.30, "Speaker", "“Room E293 is right in front of you. This is today’s meeting room with Wilson.”"]
      ],
      "backpack": [
        [0.15, "Camera, Microphone → Watch", "Video and sound stream to the phone."],
        [0.25, "Microphone", "“Where’s my backpack?”"],
        [1.65, "Watch → Decide", "Question."],
        [2.25, "Decide → Memory", "Hard question. Search what the glasses saw earlier."],
        [3.00, "Memory → VISTA", "Last seen: the flower-print backpack, in room E293."],
        [3.95, "VISTA → Speaker", "VISTA writes the answer in the cloud."],
        [4.67, "Speaker", "“Last time I saw your flower-print backpack, it was in room E293, on the floor next to the chair.”"]
      ]
    };

    // diagram geometry (viewBox 520 x 446): three columns, boxes 116 x 34, rows as in the deck
    var NODES = { Camera: [90, 78], Microphone: [90, 162], Speaker: [90, 368], Watch: [260, 120], Decide: [260, 259], Gemma: [260, 368], Memory: [430, 191], VISTA: [430, 326] };
    var NW = 116, NH = 34, PORT = 7, ELBOW = 414;
    var LINKS = {   // from, side, to, side, label [x, y, anchor]
      "Camera-Watch":     ["Camera", "r", "Watch", "l^", [182, 72, "end"]],
      "Microphone-Watch": ["Microphone", "r", "Watch", "lv", [224, 179, "end"]],
      "Watch-Decide":     ["Watch", "b", "Decide", "t", [268, 194, "start"]],
      "Decide-Speaker":   ["Decide", "l", "Speaker", "t", [140, 300, "end"]],
      "Decide-Gemma":     ["Decide", "b", "Gemma", "t", [268, 318, "start"]],
      "Gemma-Speaker":    ["Gemma", "l", "Speaker", "r", [175, 359, "middle"]],
      "Decide-Memory":    ["Decide", "r^", "Memory", "l", [350, 238, "start"]],
      "Memory-VISTA":     ["Memory", "b", "VISTA", "t", [438, 262, "start"]],
      "Decide-VISTA":     ["Decide", "rv", "VISTA", "l", null],
      "VISTA-Speaker":    ["VISTA", "b", "Speaker", "b", [260, 432, "middle"]]
    };
    function port(n, side) {
      var x = NODES[n][0], y = NODES[n][1], dy = side.length > 1 ? (side[1] === "^" ? -PORT : PORT) : 0;
      if (side[0] === "l") return [x - NW / 2, y + dy];
      if (side[0] === "r") return [x + NW / 2, y + dy];
      if (side[0] === "t") return [x, y - NH / 2];
      return [x, y + NH / 2];
    }
    function points(k) {
      var L = LINKS[k], a = port(L[0], L[1]), b = port(L[2], L[3]);
      return k === "VISTA-Speaker" ? [a, [a[0], ELBOW], [b[0], ELBOW], b] : [a, b];
    }
    function pathD(pts) { return "M" + pts.map(function (p) { return p[0].toFixed(1) + " " + p[1].toFixed(1); }).join(" L"); }

    var SVGNS = "http://www.w3.org/2000/svg";
    function el(tag, attrs, parent) {
      var e = document.createElementNS(SVGNS, tag);
      for (var k in attrs) e.setAttribute(k, attrs[k]);
      if (parent) parent.appendChild(e);
      return e;
    }
    var defs = el("defs", {}, svg);
    var marker = el("marker", { id: "d-arrow", viewBox: "0 0 10 10", refX: "8.6", refY: "5", markerWidth: "6.5", markerHeight: "6.5", orient: "auto" }, defs);
    el("path", { d: "M0 0 L10 5 L0 10 z", "class": "d-arrowhead" }, marker);
    [["GLASSES", 10], ["PHONE", 180], ["CLOUD", 350]].forEach(function (b) {
      el("rect", { x: b[1], y: 8, width: 160, height: 430, rx: 6, "class": "d-band" }, svg);
      el("text", { x: b[1] + 80, y: 33, "class": "d-band-label" }, svg).textContent = b[0];
    });
    var P = { links: {}, labels: {}, nodes: {}, halos: {} };
    Object.keys(LINKS).forEach(function (k) { el("path", { d: pathD(points(k)), "class": "d-idle" }, svg); });
    Object.keys(NODES).forEach(function (n) {
      var x = NODES[n][0], y = NODES[n][1];
      P.halos[n] = el("rect", { x: x - NW / 2 - 5, y: y - NH / 2 - 5, width: NW + 10, height: NH + 10, rx: 9, "class": "d-halo" }, svg);
    });
    Object.keys(LINKS).forEach(function (k) {
      if (!LINKS[k][4]) return;
      var p = el("path", { d: pathD(points(k)), "class": "d-lit" }, svg), len = p.getTotalLength();
      p.style.strokeDasharray = len.toFixed(1);
      p.style.strokeDashoffset = len.toFixed(1);
      P.links[k] = { path: p, len: len };
      var L = LINKS[k][4];
      P.labels[k] = el("text", { x: L[0], y: L[1], "text-anchor": L[2], "class": "d-label" }, svg);
    });
    Object.keys(NODES).forEach(function (n) {
      var x = NODES[n][0], y = NODES[n][1], g = el("g", { "class": "d-node" }, svg);
      el("rect", { x: x - NW / 2, y: y - NH / 2, width: NW, height: NH, rx: 6 }, g);
      el("text", { x: x, y: y }, g).textContent = n;
      P.nodes[n] = g;
    });
    var dot = el("circle", { r: 4.5, "class": "d-dot" }, svg);

    // state of the diagram at time t: a pure function of t, so pausing and seeking always show the right picture
    function stateAt(clip, t) {
      var links = {}, nodes = {}, thinks = [];
      clip.events.forEach(function (e) {
        if (e.t > t) return;
        if (e.kind === "link") {
          links[e.on] = e;
          var a = LINKS[e.on][0], b = LINKS[e.on][2];
          if (!(a in nodes)) nodes[a] = e.t;
          if (!(b in nodes)) nodes[b] = e.t + e.dur;
        } else if (e.kind === "unlink") delete links[e.on];
        else if (e.kind === "think") thinks.push(e);
        else if (e.kind === "clear" || e.kind === "end") { links = {}; nodes = {}; }
      });
      return { links: links, nodes: nodes, thinks: thinks };
    }

    var cur = ORDER[0], items = [], lastNow = -2;
    function fmt(s) { s = Math.max(0, s || 0); return Math.floor(s / 60) + ":" + ("0" + Math.floor(s % 60)).slice(-2); }
    function render(t) {
      var clip = TL[cur], s = stateAt(clip, t), dotAt = null;
      Object.keys(P.links).forEach(function (k) {
        var L = P.links[k], e = s.links[k], lab = P.labels[k];
        if (e) {
          var prog = clamp((t - e.t) / (e.dur || 0.001), 0, 1);
          L.path.classList.add("on");
          L.path.style.strokeDashoffset = (L.len * (1 - prog)).toFixed(1);
          if (prog >= 1) L.path.setAttribute("marker-end", "url(#d-arrow)"); else L.path.removeAttribute("marker-end");
          if (prog < 1) dotAt = L.path.getPointAtLength(L.len * prog);
          lab.textContent = e.words.replace(/\n/g, " ");
          lab.classList.toggle("on", t >= e.t + Math.min(0.2, e.dur / 2));
        } else {
          L.path.classList.remove("on");
          L.path.removeAttribute("marker-end");
          lab.classList.remove("on");
        }
      });
      Object.keys(P.nodes).forEach(function (n) { P.nodes[n].classList.toggle("on", (n in s.nodes) && t >= s.nodes[n]); });
      Object.keys(P.halos).forEach(function (n) { P.halos[n].style.opacity = "0"; });
      s.thinks.forEach(function (e) {
        if (t > e.t + e.dur) return;
        var n = Math.max(1, Math.round(e.dur / 0.3)), half = e.dur / (2 * n), ph = ((t - e.t) % (2 * half)) / half;
        P.halos[e.on].style.opacity = (ph <= 1 ? ph : 2 - ph).toFixed(2);
      });
      if (dotAt) { dot.setAttribute("cx", dotAt.x.toFixed(1)); dot.setAttribute("cy", dotAt.y.toFixed(1)); dot.style.opacity = "1"; }
      else dot.style.opacity = "0";

      var now = -1;
      items.forEach(function (li, i) { var past = +li.getAttribute("data-t") <= t + 0.04; li.classList.toggle("is-past", past); if (past) now = i; });
      items.forEach(function (li, i) { li.classList.toggle("is-now", i === now); });
      if (now !== lastNow) {
        lastNow = now;
        var li = items[Math.max(now, 0)];
        if (li && (li.offsetTop < list.scrollTop || li.offsetTop + li.offsetHeight > list.scrollTop + list.clientHeight)) list.scrollTop = li.offsetTop - 6;
      }

      var dur = video.duration || clip.duration;
      fill.style.width = clamp(100 * t / dur, 0, 100).toFixed(2) + "%";
      clock.textContent = fmt(t) + " / " + fmt(Math.round(dur));
      bar.setAttribute("aria-valuenow", Math.round(clamp(100 * t / dur, 0, 100)));
    }

    function buildLog(key) {
      list.textContent = "";
      items = []; lastNow = -2; list.scrollTop = 0;
      LOGS[key].forEach(function (row) {
        var li = document.createElement("li"), tt = document.createElement("span"), body = document.createElement("span"), who = document.createElement("span");
        li.className = "log__item"; li.setAttribute("data-t", row[0]); li.tabIndex = 0;
        li.setAttribute("aria-label", "Jump to " + row[0].toFixed(1) + " seconds: " + row[1] + ". " + row[2]);
        tt.className = "log__t"; tt.textContent = row[0].toFixed(1) + " s";
        who.className = "who"; who.textContent = row[1];
        body.appendChild(who); body.appendChild(document.createTextNode(" " + row[2]));
        li.appendChild(tt); li.appendChild(body);
        li.addEventListener("click", function () { jump(row[0]); });
        li.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); jump(row[0]); } });
        list.appendChild(li); items.push(li);
      });
    }

    var raf = 0, userPaused = false, inView = false, advanceTimer = 0;
    function loop() { render(video.currentTime); raf = (!video.paused && !video.ended) ? requestAnimationFrame(loop) : 0; }
    function setPlayIcon(playing) {
      $("use", playBtn).setAttribute("href", playing ? "#i-pause" : "#i-play");
      playBtn.setAttribute("aria-label", playing ? "Pause" : "Play");
    }
    function jump(t) { video.currentTime = t; userPaused = false; playSafe(video); }
    function choose(key, play) {
      clearTimeout(advanceTimer);
      cur = key;
      picks.forEach(function (b) {
        var on = b.getAttribute("data-rec") === key;
        b.setAttribute("aria-selected", on ? "true" : "false");
        b.tabIndex = on ? 0 : -1;
      });
      video.poster = "assets/video/rec-" + key + ".webp";
      video.src = "assets/video/rec-" + key + ".mp4";
      video.load();
      buildLog(key);
      render(0);
      if (play) playSafe(video);
    }

    video.addEventListener("play", function () { setPlayIcon(true); if (!raf) raf = requestAnimationFrame(loop); });
    video.addEventListener("pause", function () { setPlayIcon(false); render(video.currentTime); });
    video.addEventListener("seeked", function () { render(video.currentTime); });
    video.addEventListener("loadedmetadata", function () { render(video.currentTime); });
    video.addEventListener("ended", function () {
      setPlayIcon(false);
      render(video.duration);
      if (userPaused || reduceMotion) return;
      advanceTimer = setTimeout(function () {
        if (inView && !userPaused) choose(ORDER[(ORDER.indexOf(cur) + 1) % ORDER.length], true);
      }, 1500);
    });
    playBtn.addEventListener("click", function () {
      if (video.paused || video.ended) { userPaused = false; playSafe(video); }
      else { userPaused = true; video.pause(); }
    });
    soundBtn.addEventListener("click", function () {
      video.muted = !video.muted;
      var on = !video.muted;
      soundBtn.setAttribute("aria-pressed", on ? "true" : "false");
      $("use", soundBtn).setAttribute("href", on ? "#i-sound-on" : "#i-sound-off");
      $("span", soundBtn).textContent = on ? "Sound on" : "Sound off";
    });
    function seekTo(clientX) {
      var r = bar.getBoundingClientRect(), dur = video.duration || TL[cur].duration;
      video.currentTime = clamp((clientX - r.left) / r.width, 0, 1) * dur;
    }
    bar.addEventListener("pointerdown", function (e) {
      seekTo(e.clientX);
      bar.setPointerCapture(e.pointerId);
      function move(ev) { seekTo(ev.clientX); }
      function up() { bar.removeEventListener("pointermove", move); bar.removeEventListener("pointerup", up); }
      bar.addEventListener("pointermove", move); bar.addEventListener("pointerup", up);
    });
    bar.addEventListener("keydown", function (e) {
      if (e.key === "ArrowRight") { video.currentTime = Math.min(video.duration || 99, video.currentTime + 1); e.preventDefault(); }
      if (e.key === "ArrowLeft") { video.currentTime = Math.max(0, video.currentTime - 1); e.preventDefault(); }
    });
    picks.forEach(function (b, i) {
      b.addEventListener("click", function () { userPaused = false; choose(b.getAttribute("data-rec"), true); });
      b.addEventListener("keydown", function (e) {
        var to = e.key === "ArrowRight" ? i + 1 : e.key === "ArrowLeft" ? i - 1 : null;
        if (to === null) return;
        e.preventDefault();
        var nb = picks[(to + picks.length) % picks.length];
        nb.focus(); userPaused = false; choose(nb.getAttribute("data-rec"), true);
      });
    });
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (es) {
        inView = es[0].isIntersecting;
        if (inView && !userPaused && !reduceMotion && video.paused && !video.ended) playSafe(video);
        if (!inView && !video.paused) video.pause();
      }, { threshold: 0.5 }).observe($(".player__screen", root));
    }
    buildLog(cur);
    render(0);
  })();

  /* ------------------------------------------------------------------ chart: hover or focus a row for its details */
  (function () {
    var fig = $(".chart");
    if (!fig) return;
    var tip = $(".chart__tip", fig);
    $$("tbody tr", fig).forEach(function (tr) {
      function show() {
        var b = $(".bar", tr), fr = fig.getBoundingClientRect(), br = b.getBoundingClientRect(), strong = document.createElement("b");
        tip.textContent = "";
        strong.textContent = $(".val", tr).textContent;
        tip.appendChild(strong);
        tip.appendChild(document.createTextNode($("th", tr).textContent + (tr.getAttribute("data-tip") ? " · " + tr.getAttribute("data-tip") : "")));
        tip.style.left = Math.max(br.right - fr.left, 220) + "px";
        tip.style.top = (br.top - fr.top) + "px";
        tip.hidden = false;
      }
      function hide() { tip.hidden = true; }
      tr.addEventListener("pointerenter", show);
      tr.addEventListener("pointerleave", hide);
      tr.addEventListener("focus", show);
      tr.addEventListener("blur", hide);
    });
  })();

  /* ------------------------------------------------------------------ research: blocks fade up as their screen arrives */
  (function () {
    var els = $$("[data-reveal]");
    if (!("IntersectionObserver" in window) || reduceMotion) { els.forEach(function (e) { e.classList.add("in"); }); return; }
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } });
    }, { threshold: 0.25 });
    els.forEach(function (e) { io.observe(e); });
  })();

  /* ------------------------------------------------------------------ scroll */
  var ticking = false;
  window.addEventListener("scroll", function () {
    if (glasses) glasses.onScroll();
    if (!ticking) { ticking = true; requestAnimationFrame(function () { ticking = false; updateNav(); }); }
  }, { passive: true });
  // contact + footer fill one screen together: tell CSS how tall the footer is
  var foot = $(".foot");
  function footH() { if (foot) document.documentElement.style.setProperty("--foot-h", foot.offsetHeight + "px"); }
  window.addEventListener("resize", function () { updateNav(); footH(); });
  footH();
  updateNav();
})();
