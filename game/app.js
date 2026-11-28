/* Lullock — a slow bedtime puzzle.
   Three concentric rings turn the night scene. Align them, and the
   scene dims, the sound quiets, and a breathing cue closes the night.
   No score, no timer, no fail state. Everything here is local:
   no network, no files beyond this page. */
(function () {
  "use strict";

  var RING_RADII = [288, 196, 112];      // outer, middle, inner (SVG units)
  var SNAP_DEGREES = 4;                   // within this of aligned, a ring snaps home
  var DIM_SECONDS = 60;                   // slow fade after the scene is whole
  var BREATHS = 4;                        // closing breathing cue
  var BREATH_IN_MS = 5000;
  var BREATH_OUT_MS = 5000;
  var MAX_FLING = 5;                      // degrees per frame, so nothing ever spins fast

  var ringEls = [
    document.getElementById("ring-outer"),
    document.getElementById("ring-mid"),
    document.getElementById("ring-inner")
  ];
  var svg = document.getElementById("scene");
  var veil = document.getElementById("veil");
  var phaseLabel = document.getElementById("phase-label");
  var statusLine = document.getElementById("status-line");
  var selRing = document.getElementById("sel-ring");
  var breathOverlay = document.getElementById("breath-overlay");
  var breathCircle = document.getElementById("breath-circle");
  var breathText = document.getElementById("breath-text");
  var breathCount = document.getElementById("breath-count");
  var muteBtn = document.getElementById("mute-btn");
  var ringBtns = Array.prototype.slice.call(document.querySelectorAll(".ring-btn"));

  // Scrambled start: the scene is whole only when every ring reads 0.
  var target = [140, -95, 205];
  var angle = target.slice();
  var velocity = [0, 0, 0];
  var selected = 0;
  var dragging = -1;
  var lastPointerAngle = 0;
  var solved = false;
  var dimming = false;
  var muted = false;

  function norm(a) { a %= 360; return a < 0 ? a + 360 : a; }
  function shortDiff(a, b) { var d = norm(a) - norm(b); return d > 180 ? d - 360 : d < -180 ? d + 360 : d; }
  function sleep(ms) { return new Promise(function (res) { setTimeout(res, ms); }); }

  /* ---------- ambient sound: a soft two-note drone, WebAudio only ---------- */
  var audioCtx = null, droneGain = null, droneBase = 0.045;
  function startDrone() {
    if (audioCtx) return;
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      audioCtx = new AC();
      droneGain = audioCtx.createGain();
      droneGain.gain.value = muted ? 0 : droneBase;
      var filter = audioCtx.createBiquadFilter();
      filter.type = "lowpass"; filter.frequency.value = 420;
      [110.0, 164.81, 220.0].forEach(function (freq, i) {
        var osc = audioCtx.createOscillator();
        osc.type = i === 2 ? "triangle" : "sine";
        osc.frequency.value = freq;
        var g = audioCtx.createGain();
        g.gain.value = i === 2 ? 0.25 : 1;
        osc.connect(g); g.connect(filter); osc.start();
      });
      // a slow swell so the drone itself breathes
      var lfo = audioCtx.createOscillator();
      lfo.frequency.value = 0.07;
      var lfoGain = audioCtx.createGain();
      lfoGain.gain.value = 0.35;
      lfo.connect(lfoGain); lfoGain.connect(filter.frequency); lfo.start();
      filter.connect(droneGain); droneGain.connect(audioCtx.destination);
    } catch (e) { audioCtx = null; }
  }
  function setDroneLevel(level) {
    if (!droneGain || !audioCtx) return;
    var t = audioCtx.currentTime;
    droneGain.gain.cancelScheduledValues(t);
    droneGain.gain.setTargetAtTime(muted ? 0 : droneBase * level, t, 0.8);
  }

  /* ---------- ring selection ---------- */
  function selectRing(i) {
    selected = i;
    selRing.setAttribute("r", String(RING_RADII[i]));
    ringBtns.forEach(function (b, j) { b.classList.toggle("selected", j === i); });
    ringEls.forEach(function (el, j) { el.classList.toggle("selected-ring", j === i); });
  }
  ringBtns.forEach(function (b) {
    b.addEventListener("click", function () { selectRing(Number(b.getAttribute("data-ring"))); });
  });

  /* ---------- dragging ---------- */
  function pointerAngle(ev) {
    var rect = svg.getBoundingClientRect();
    var x = ev.clientX - (rect.left + rect.width / 2);
    var y = ev.clientY - (rect.top + rect.height / 2);
    return Math.atan2(y, x) * 180 / Math.PI;
  }
  function ringAtPoint(ev) {
    var rect = svg.getBoundingClientRect();
    var dx = ev.clientX - (rect.left + rect.width / 2);
    var dy = ev.clientY - (rect.top + rect.height / 2);
    var r = Math.sqrt(dx * dx + dy * dy) / (rect.width / 600);
    if (r <= 112) return 2;
    if (r <= 196) return 1;
    return 0;
  }

  svg.addEventListener("pointerdown", function (ev) {
    if (solved || dimming) return;
    var i = ringAtPoint(ev);
    selectRing(i);
    dragging = i;
    velocity[i] = 0;
    lastPointerAngle = pointerAngle(ev);
    svg.setPointerCapture(ev.pointerId);
    ev.preventDefault();
  });
  svg.addEventListener("pointermove", function (ev) {
    if (dragging < 0) return;
    var a = pointerAngle(ev);
    var d = shortDiff(a, lastPointerAngle);
    lastPointerAngle = a;
    // cap the turn: even a fast flick only moves the ring gently
    if (d > MAX_FLING) d = MAX_FLING;
    if (d < -MAX_FLING) d = -MAX_FLING;
    target[dragging] += d;
    velocity[dragging] = d;
  });
  function endDrag() {
    if (dragging < 0) return;
    dragging = -1; // velocity keeps decaying in the animation loop (gentle inertia)
  }
  svg.addEventListener("pointerup", endDrag);
  svg.addEventListener("pointercancel", endDrag);

  /* ---------- keyboard: arrows nudge, 1-3 pick a ring ---------- */
  document.addEventListener("keydown", function (ev) {
    if (document.getElementById("game-screen").classList.contains("hidden")) return;
    if (solved || dimming) return;
    if (ev.key === "1" || ev.key === "2" || ev.key === "3") {
      selectRing(Number(ev.key) - 1); ev.preventDefault(); return;
    }
    var step = 0;
    if (ev.key === "ArrowLeft" || ev.key === "ArrowUp") step = -3;
    if (ev.key === "ArrowRight" || ev.key === "ArrowDown") step = 3;
    if (step !== 0) { target[selected] += step; ev.preventDefault(); }
  });

  /* ---------- animation loop: easing, inertia, snapping, alignment ---------- */
  function aligned(i) { return Math.abs(shortDiff(norm(angle[i]), 0)) <= SNAP_DEGREES; }

  function tick() {
    for (var i = 0; i < 3; i++) {
      if (i !== dragging) {
        // gentle inertia after a flick, decaying fast so it never races
        if (Math.abs(velocity[i]) > 0.05) {
          target[i] += velocity[i];
          velocity[i] *= 0.9;
        } else { velocity[i] = 0; }
      }
      // ease the visible ring toward its target
      angle[i] += shortDiff(target[i], angle[i]) * 0.16;
      // snap home when close and at rest
      if (i !== dragging && Math.abs(velocity[i]) < 0.05 && Math.abs(shortDiff(norm(angle[i]), 0)) <= SNAP_DEGREES) {
        target[i] = Math.round(target[i] / 360) * 360;
        angle[i] = target[i];
      }
      ringEls[i].setAttribute("transform", "rotate(" + angle[i].toFixed(2) + " 300 300)");
      ringEls[i].classList.toggle("aligned", aligned(i));
    }
    if (!solved && !dimming && aligned(0) && aligned(1) && aligned(2)) onSolved();
    requestAnimationFrame(tick);
  }

  /* ---------- solved: glow, then the slow dim, then breathing ---------- */
  function onSolved() {
    solved = true;
    phaseLabel.textContent = "The scene is whole \u2014 let it fade\u2026";
    statusLine.textContent = "Stay a while. The light is leaving slowly, and so is the sound.";
    startDimming();
  }

  function startDimming() {
    dimming = true;
    var start = performance.now();
    function frame(now) {
      var t = Math.min(1, (now - start) / (DIM_SECONDS * 1000));
      // ease the fade itself: slower at the start, deeper at the end
      var eased = t * t * (3 - 2 * t);
      veil.style.opacity = (0.94 * eased).toFixed(3);
      setDroneLevel(1 - eased);
      if (t < 1) { requestAnimationFrame(frame); }
      else { startBreathing(); }
    }
    requestAnimationFrame(frame);
  }

  async function startBreathing() {
    phaseLabel.textContent = "Breathe with the circle\u2026";
    statusLine.textContent = "Four slow breaths. Nothing else to do.";
    breathOverlay.classList.remove("hidden");
    for (var b = 1; b <= BREATHS; b++) {
      breathCount.textContent = "breath " + b + " of " + BREATHS;
      breathText.textContent = "breathe in\u2026";
      breathCircle.style.transform = "scale(1.45)";
      await sleep(BREATH_IN_MS);
      breathText.textContent = "breathe out\u2026";
      breathCircle.style.transform = "scale(1)";
      await sleep(BREATH_OUT_MS);
    }
    breathOverlay.classList.add("hidden");
    document.getElementById("game-screen").classList.add("hidden");
    document.getElementById("end-screen").classList.remove("hidden");
    if (droneGain && audioCtx) setDroneLevel(0);
  }

  /* ---------- screens & controls ---------- */
  document.getElementById("start-btn").addEventListener("click", function () {
    startDrone();
    document.getElementById("start-screen").classList.add("hidden");
    document.getElementById("game-screen").classList.remove("hidden");
    selectRing(0);
  });

  document.getElementById("again-btn").addEventListener("click", function () {
    // a fresh scramble, same calm
    target = [140 + Math.random() * 80 - 40, -95 + Math.random() * 80 - 40, 205 + Math.random() * 80 - 40];
    angle = target.slice();
    velocity = [0, 0, 0];
    solved = false; dimming = false;
    veil.style.opacity = "0";
    setDroneLevel(1);
    document.getElementById("end-screen").classList.add("hidden");
    document.getElementById("game-screen").classList.remove("hidden");
    phaseLabel.textContent = "Turn the rings slowly\u2026";
    statusLine.textContent = "Drag a ring \u2014 slowly. The scene will tell you when it is whole.";
    selectRing(0);
  });

  muteBtn.addEventListener("click", function () {
    muted = !muted;
    muteBtn.setAttribute("aria-pressed", String(muted));
    // the note stays visible; the CSS strike-through shows the muted state
    setDroneLevel(1);
  });

  selectRing(0);
  requestAnimationFrame(tick);
})();
