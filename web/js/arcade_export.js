(function () {
  "use strict";

  const S = window.StudioState;
  const canvas = document.getElementById("arcadeCanvas");
  const ctx = canvas.getContext("2d");

  let running = false;
  let score = 0;
  let combo = 1;
  let timeLeft = 30;
  let targets = [];
  let halves = [];
  let sparks = [];
  let trail = [];
  let timerInt = null;
  let spawnInt = null;
  let lastFrame = performance.now();
  let pointerDown = false;

  function resize() {
    const rect = canvas.parentElement.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(rect.width * dpr);
    canvas.height = Math.round(rect.height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function spawnTarget() {
    const w = canvas.clientWidth || 360;
    const h = canvas.clientHeight || 600;
    const palette = ["#ff5a36", "#14d9b5", "#f5b942", "#f3f4f6"];
    const shapes = ["circle", "diamond", "hex"];
    const x = 44 + Math.random() * (w - 88);
    targets.push({
      x,
      y: h + 30,
      vx: (w / 2 - x) * (0.2 + Math.random() * 0.4),
      vy: -(h * 0.9 + Math.random() * 140),
      r: 24 + Math.random() * 12,
      rot: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 4,
      color: palette[Math.floor(Math.random() * palette.length)],
      shape: shapes[Math.floor(Math.random() * shapes.length)],
      sliced: false
    });
  }

  function sliceTarget(t) {
    t.sliced = true;
    score += 10 * combo;
    combo = Math.min(8, combo + 1);
    document.getElementById("arcadeScore").textContent = "SCORE " + score;
    document.getElementById("arcadeCombo").textContent = "x" + combo;
    if (window.BeatAudio) window.BeatAudio.playSfx(combo >= 4 ? "laser" : "pop");
    S.haptic(18);
    S.beatPulse = 0.85;

    for (const dir of [-1, 1]) {
      halves.push({
        x: t.x + dir * 6,
        y: t.y,
        vx: t.vx + dir * (95 + Math.random() * 50),
        vy: t.vy * 0.5 - 60,
        r: t.r,
        rot: t.rot,
        vr: dir * 6,
        color: t.color,
        side: dir,
        alpha: 1
      });
    }
    for (let i = 0; i < 8; i++) {
      sparks.push({
        x: t.x,
        y: t.y,
        vx: (Math.random() - 0.5) * 260,
        vy: (Math.random() - 0.5) * 260,
        life: 0.45,
        color: t.color
      });
    }
  }

  function checkSliceAt(px, py) {
    if (!running) return;
    trail.push({ x: px, y: py, life: 0.22 });
    if (trail.length > 18) trail.shift();
    for (const t of targets) {
      if (!t.sliced && Math.hypot(px - t.x, py - t.y) <= t.r + 18) {
        sliceTarget(t);
      }
    }
  }

  function startRun() {
    resize();
    running = true;
    score = 0;
    combo = 1;
    timeLeft = 30;
    targets = [];
    halves = [];
    sparks = [];
    trail = [];
    document.getElementById("arcadeScore").textContent = "SCORE 0";
    document.getElementById("arcadeCombo").textContent = "x1";
    document.getElementById("arcadeTimer").textContent = "30s";
    document.getElementById("arcadeOverlay").classList.add("hidden");
    document.getElementById("btnArcadeMint").style.display = "none";

    spawnTarget();
    clearInterval(timerInt);
    clearInterval(spawnInt);
    timerInt = setInterval(() => {
      if (!running) return;
      timeLeft--;
      document.getElementById("arcadeTimer").textContent = timeLeft + "s";
      if (timeLeft <= 0) finishRun();
    }, 1000);
    spawnInt = setInterval(() => {
      if (!running) return;
      spawnTarget();
      if (Math.random() < 0.35) spawnTarget();
    }, 760);
  }

  function finishRun() {
    running = false;
    clearInterval(timerInt);
    clearInterval(spawnInt);
    S.lastArcadeScore = score;
    if (score > S.arcadeBest) {
      S.arcadeBest = score;
      try { localStorage.setItem("tiktof_arcade_best", String(score)); } catch (e) {}
    }
    const overlay = document.getElementById("arcadeOverlay");
    document.getElementById("arcadeOverlayDesc").textContent =
      `Run complete! Score: ${score} · Best: ${S.arcadeBest}. Mint your neon trophy badge directly into CutOut Studio!`;
    document.getElementById("btnArcadeStart").textContent = "Play Again";
    document.getElementById("btnArcadeMint").style.display = "inline-flex";
    overlay.classList.remove("hidden");
    if (window.BeatAudio) window.BeatAudio.playSfx("cheer");
  }

  function buildTrophySticker(pts) {
    const c = document.createElement("canvas");
    c.width = 220;
    c.height = 140;
    const g = c.getContext("2d");
    g.save();
    g.translate(110, 70);
    g.rotate(-0.06);
    g.fillStyle = "#ffffff";
    g.beginPath();
    g.roundRect(-98, -50, 196, 100, 20);
    g.fill();
    g.fillStyle = "#14181f";
    g.beginPath();
    g.roundRect(-91, -43, 182, 86, 15);
    g.fill();
    g.fillStyle = "#f5b942";
    g.font = "900 14px ui-monospace, monospace";
    g.textAlign = "center";
    g.fillText("BEAT-CUT TROPHY", 0, -14);
    g.fillStyle = "#14d9b5";
    g.font = "900 34px -apple-system, BlinkMacSystemFont, sans-serif";
    g.fillText(String(pts) + " PTS", 0, 20);
    g.restore();
    return c;
  }

  function loop(now) {
    const dt = Math.min((now - lastFrame) / 1000, 0.05);
    lastFrame = now;
    if (S.activeView === "arcade") {
      if (!canvas.width) resize();
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      ctx.fillStyle = "#080a0d";
      ctx.fillRect(0, 0, w, h);

      // Subtle pulse ring backdrop
      const pulseR = 90 + S.beatPulse * 48;
      ctx.strokeStyle = "rgba(20, 217, 181, 0.14)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, pulseR, 0, Math.PI * 2);
      ctx.stroke();

      const gravity = h * 0.92;
      for (const t of targets) {
        if (t.sliced) continue;
        t.x += t.vx * dt;
        t.y += t.vy * dt;
        t.vy += gravity * dt;
        t.rot += t.vr * dt;
        ctx.save();
        ctx.translate(t.x, t.y);
        ctx.rotate(t.rot);
        ctx.fillStyle = t.color;
        ctx.strokeStyle = "#f3f4f6";
        ctx.lineWidth = 3;
        ctx.beginPath();
        if (t.shape === "circle") {
          ctx.arc(0, 0, t.r, 0, Math.PI * 2);
        } else if (t.shape === "diamond") {
          ctx.moveTo(0, -t.r);
          ctx.lineTo(t.r, 0);
          ctx.lineTo(0, t.r);
          ctx.lineTo(-t.r, 0);
          ctx.closePath();
        } else {
          for (let i = 0; i < 6; i++) {
            const a = (i / 6) * Math.PI * 2;
            const px = Math.cos(a) * t.r, py = Math.sin(a) * t.r;
            if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
          }
          ctx.closePath();
        }
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      targets = targets.filter(t => {
        if (!t.sliced && t.vy > 0 && t.y > h + 70) {
          combo = 1;
          document.getElementById("arcadeCombo").textContent = "x1";
          return false;
        }
        return !t.sliced;
      });

      halves.forEach(hf => {
        hf.x += hf.vx * dt;
        hf.y += hf.vy * dt;
        hf.vy += gravity * 0.9 * dt;
        hf.rot += hf.vr * dt;
        hf.alpha -= dt * 1.4;
        ctx.save();
        ctx.globalAlpha = Math.max(0, hf.alpha);
        ctx.translate(hf.x, hf.y);
        ctx.rotate(hf.rot);
        ctx.fillStyle = hf.color;
        ctx.beginPath();
        ctx.arc(0, 0, hf.r, hf.side < 0 ? Math.PI / 2 : -Math.PI / 2, hf.side < 0 ? (Math.PI * 3) / 2 : Math.PI / 2);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      });
      halves = halves.filter(hf => hf.alpha > 0);

      sparks.forEach(sp => {
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        sp.life -= dt;
        ctx.fillStyle = sp.color;
        ctx.globalAlpha = Math.max(0, sp.life * 2);
        ctx.fillRect(sp.x - 2, sp.y - 2, 5, 5);
        ctx.globalAlpha = 1;
      });
      sparks = sparks.filter(sp => sp.life > 0);

      if (trail.length > 1) {
        ctx.strokeStyle = "#14d9b5";
        ctx.lineCap = "round";
        for (let i = 1; i < trail.length; i++) {
          ctx.globalAlpha = trail[i].life * 4;
          ctx.lineWidth = (i / trail.length) * 6;
          ctx.beginPath();
          ctx.moveTo(trail[i - 1].x, trail[i - 1].y);
          ctx.lineTo(trail[i].x, trail[i].y);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }
      trail.forEach(p => { p.life -= dt; });
      trail = trail.filter(p => p.life > 0);
    }
    requestAnimationFrame(loop);
  }

  canvas.addEventListener("pointerdown", e => {
    pointerDown = true;
    const r = canvas.getBoundingClientRect();
    checkSliceAt(e.clientX - r.left, e.clientY - r.top);
  });
  canvas.addEventListener("pointermove", e => {
    if (!pointerDown) return;
    const r = canvas.getBoundingClientRect();
    checkSliceAt(e.clientX - r.left, e.clientY - r.top);
  });
  canvas.addEventListener("pointerup", () => { pointerDown = false; });

  document.getElementById("btnArcadeStart").addEventListener("click", startRun);
  document.getElementById("btnArcadeMint").addEventListener("click", () => {
    if (!window.CutoutStudio) return;
    const c = buildTrophySticker(S.lastArcadeScore || score);
    const label = "Trophy " + (S.lastArcadeScore || score);
    window.CutoutStudio.registerCustomSticker(label, c);
    window.CutoutStudio.addLayerFromCanvas(c, label, { x: 180, y: 180, scale: 0.92, rotation: -5 });
    window.CutoutStudio.setActiveTab("layers");
    window.StudioNav.go("cutout");
    S.toast("Minted Trophy Sticker onto CutOut Stage!");
  });

  window.addEventListener("resize", resize);
  window.ArcadeGame = { resize, startRun, finishRun };
  requestAnimationFrame(loop);
})();
