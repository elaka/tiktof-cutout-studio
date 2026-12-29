(function () {
  "use strict";

  const S = window.StudioState;

  const COLLECTIBLES = [
    { id: "holo_cat", name: "Holo Cyber Neko", rarity: "MYTHIC", color: "#14d9b5", bg: "#0e1a22", tag: "NEKO" },
    { id: "prism_crown", name: "Prism Crown", rarity: "EPIC", color: "#f5b942", bg: "#1d170c", tag: "KING" },
    { id: "vapor_skate", name: "Coral Kickflip", rarity: "RARE", color: "#ff5a36", bg: "#21110e", tag: "FLIP" },
    { id: "glitch_skull", name: "Glitch Ronin", rarity: "MYTHIC", color: "#14d9b5", bg: "#11161f", tag: "ZERO" },
    { id: "gold_vinyl", name: "Gold Beat Disc", rarity: "RARE", color: "#f5b942", bg: "#181818", tag: "BPM+" },
    { id: "laser_heart", name: "Neon Heart", rarity: "RARE", color: "#ff5a36", bg: "#1f1215", tag: "LOVE" },
    { id: "volt_bolt", name: "Arc Reactor", rarity: "EPIC", color: "#14d9b5", bg: "#0c1d1c", tag: "VOLT" },
    { id: "fire_stamp", name: "Viral Seal", rarity: "EPIC", color: "#ff5a36", bg: "#1f1610", tag: "255" }
  ];

  const DEFAULT_DATA = {
    xp: 25, // Endowed Progress Effect: start 25% full!
    level: 1,
    streak: 1,
    capsules: 1, // Start with 1 free mystery capsule for immediate delight
    unlocked: [],
    seedIndex: 0,
    quests: {
      cutout: { label: "Snip 1 background in CutOut", goal: 1, prog: 0, claimed: false },
      fx: { label: "Trigger 2 FX, Beats or SFX", goal: 2, prog: 0, claimed: false },
      remix: { label: "Remix or slice 3 times", goal: 3, prog: 0, claimed: false }
    }
  };

  let state = Object.assign({}, DEFAULT_DATA);
  try {
    const saved = JSON.parse(localStorage.getItem("tiktof_psych_v255") || "null");
    if (saved && typeof saved === "object") {
      state = Object.assign({}, DEFAULT_DATA, saved, {
        quests: Object.assign({}, DEFAULT_DATA.quests, saved.quests || {})
      });
    }
  } catch (e) {}

  let streakTimer = null;
  let spinning = false;

  function save() {
    try { localStorage.setItem("tiktof_psych_v255", JSON.stringify(state)); } catch (e) {}
  }

  function updateHud() {
    const lvlEl = document.getElementById("psyLevel");
    const xpFill = document.getElementById("psyXpFill");
    const streakEl = document.getElementById("psyStreak");
    const capBtn = document.getElementById("btnPsyCapsule");
    const seedBtn = document.getElementById("btnPsySeed");
    if (lvlEl) lvlEl.textContent = "LV" + state.level;
    if (xpFill) xpFill.style.width = Math.min(100, state.xp) + "%";
    if (streakEl) streakEl.textContent = "x" + state.streak;
    if (capBtn) {
      capBtn.textContent = state.capsules > 0 ? `🎁 ${state.capsules}` : "🎁";
      capBtn.classList.toggle("pulse-ready", state.capsules > 0);
    }
    if (seedBtn) {
      const seeds = window.NOVELTY_SEEDS_255 || [];
      const cur = seeds[state.seedIndex] || { id: 1 };
      seedBtn.textContent = "🎲 #" + String(cur.id).padStart(3, "0");
    }
  }

  function spawnFloatText(label, color) {
    const shell = document.getElementById("phoneShell");
    if (!shell) return;
    const el = document.createElement("div");
    el.className = "xp-float";
    el.textContent = label;
    if (color) el.style.color = color;
    el.style.left = (35 + Math.random() * 30).toFixed(0) + "%";
    shell.appendChild(el);
    setTimeout(() => el.remove(), 900);
  }

  function reward(category, baseXp, label) {
    clearTimeout(streakTimer);
    state.streak = Math.min(8, state.streak + 1);
    streakTimer = setTimeout(() => { state.streak = 1; updateHud(); }, 4200);

    const gained = Math.max(4, Math.round((baseXp || 10) * (1 + (state.streak - 1) * 0.2)));
    state.xp += gained;

    if (category === "cutout" && state.quests.cutout) state.quests.cutout.prog = Math.min(state.quests.cutout.goal, state.quests.cutout.prog + 1);
    if ((category === "fx" || category === "beat" || category === "sfx") && state.quests.fx) state.quests.fx.prog = Math.min(state.quests.fx.goal, state.quests.fx.prog + 1);
    if ((category === "remix" || category === "slice") && state.quests.remix) state.quests.remix.prog = Math.min(state.quests.remix.goal, state.quests.remix.prog + 1);

    let leveled = false;
    while (state.xp >= 100) {
      state.xp -= 100;
      state.level += 1;
      state.capsules += 1;
      leveled = true;
    }

    if (window.BeatAudio) {
      if (leveled) window.BeatAudio.playJackpotFanfare();
      else window.BeatAudio.playComboNote(state.streak);
    }
    spawnFloatText(`+${gained}⚡ ${label || ""}`.trim(), leveled ? "#f5b942" : "#14d9b5");
    if (leveled) S.toast(`LEVEL ${state.level}! +1 Mystery Capsule unlocked!`);
    save();
    updateHud();
  }

  function buildHoloCanvas(item) {
    const c = document.createElement("canvas");
    c.width = 240; c.height = 170;
    const g = c.getContext("2d");
    g.save();
    g.translate(120, 85);
    g.rotate(-0.05);
    const borderGrad = g.createLinearGradient(-105, -62, 105, 62);
    borderGrad.addColorStop(0, "#ffffff");
    borderGrad.addColorStop(0.5, item.color);
    borderGrad.addColorStop(1, "#f5b942");
    g.fillStyle = borderGrad;
    g.beginPath(); g.roundRect(-102, -62, 204, 124, 22); g.fill();
    g.fillStyle = item.bg;
    g.beginPath(); g.roundRect(-94, -54, 188, 108, 16); g.fill();
    g.fillStyle = item.color;
    g.font = "900 12px ui-monospace, monospace";
    g.textAlign = "center";
    g.fillText(item.rarity + " HOLO // v255", 0, -24);
    g.fillStyle = "#f3f4f6";
    g.font = "900 36px -apple-system, BlinkMacSystemFont, sans-serif";
    g.fillText(item.tag, 0, 12);
    g.fillStyle = "rgba(255,255,255,0.2)";
    g.fillRect(-74, -44, 28, 90);
    g.restore();
    return c;
  }

  function openCapsuleSheet() {
    renderCapsuleSheet();
    document.getElementById("capsuleSheet").classList.add("open");
    if (window.BeatAudio) window.BeatAudio.playUiClick();
  }

  function renderCapsuleSheet(droppedItem) {
    const body = document.getElementById("capsuleSheetBody");
    if (!body) return;
    body.innerHTML = "";

    const spinner = document.createElement("div");
    spinner.className = "holo-card" + (droppedItem ? " revealed" : "");
    spinner.id = "holoDropCard";
    if (droppedItem) {
      spinner.innerHTML = `<div class="holo-rarity" style="color:${droppedItem.color}">${droppedItem.rarity} DROP</div><strong>${droppedItem.name}</strong><button type="button" class="chip-btn primary-teal" id="btnDropHolo">Drop Holo Sticker → CutOut</button>`;
      spinner.querySelector("#btnDropHolo").addEventListener("click", () => {
        if (window.CutoutStudio) {
          const c = buildHoloCanvas(droppedItem);
          window.CutoutStudio.registerCustomSticker(droppedItem.name, c);
          window.CutoutStudio.addLayerFromCanvas(c, droppedItem.name, { x: 180, y: 260, scale: 0.85, rotation: -6 });
          document.getElementById("capsuleSheet").classList.remove("open");
          window.StudioNav.go("cutout");
          S.toast("Dropped " + droppedItem.name + "!");
        }
      });
    } else {
      spinner.innerHTML = `<div class="holo-rarity">MYSTERY CAPSULES: ${state.capsules}</div><strong>Variable-Ratio Holo Sticker Drop</strong><button type="button" class="btn-block btn-coral" id="btnSpinCapsule" ${state.capsules <= 0 ? "disabled" : ""}>${state.capsules > 0 ? "🎰 Spin Capsule Now" : "Earn 100 ⚡ to Unlock"}</button>`;
      const spinBtn = spinner.querySelector("#btnSpinCapsule");
      if (spinBtn) spinBtn.addEventListener("click", spinCapsule);
    }
    spinner.addEventListener("pointermove", e => {
      const r = spinner.getBoundingClientRect();
      spinner.style.setProperty("--mx", (((e.clientX - r.left) / r.width) * 100).toFixed(0) + "%");
      spinner.style.setProperty("--my", (((e.clientY - r.top) / r.height) * 100).toFixed(0) + "%");
    });
    body.appendChild(spinner);

    // Zeigarnik Quick-Win Quests
    const qHead = document.createElement("div");
    qHead.className = "mini-note";
    qHead.textContent = "Quick Quests (Zeigarnik Boosters)";
    body.appendChild(qHead);
    Object.keys(state.quests).forEach(k => {
      const q = state.quests[k];
      const done = q.prog >= q.goal;
      const row = document.createElement("div");
      row.className = "quest-row";
      row.innerHTML = `<div class="quest-info"><strong>${q.label}</strong><div class="quest-bar"><span style="width:${Math.min(100, (q.prog / q.goal) * 100)}%"></span></div></div>`;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "chip-btn" + (done && !q.claimed ? " primary-teal" : "");
      btn.disabled = !done || q.claimed;
      btn.textContent = q.claimed ? "Done" : done ? "+60⚡" : `${q.prog}/${q.goal}`;
      btn.addEventListener("click", () => {
        q.claimed = true;
        reward("quest", 60, "Quest clear");
        renderCapsuleSheet();
      });
      row.appendChild(btn);
      body.appendChild(row);
    });

    // Collection grid
    const cHead = document.createElement("div");
    cHead.className = "mini-note";
    cHead.textContent = `Holo Collection (${state.unlocked.length}/${COLLECTIBLES.length})`;
    body.appendChild(cHead);
    const grid = document.createElement("div");
    grid.className = "sticker-tray";
    COLLECTIBLES.forEach(item => {
      const owned = state.unlocked.includes(item.id);
      const b = document.createElement("button");
      b.type = "button";
      b.className = "sticker-btn";
      b.disabled = !owned;
      b.innerHTML = `<span style="color:${owned ? item.color : "#4b5563"};font-weight:900;">${owned ? item.tag : "???"}</span><span>${owned ? item.rarity : "Locked"}</span>`;
      if (owned) {
        b.addEventListener("click", () => {
          if (window.CutoutStudio) {
            window.CutoutStudio.addLayerFromCanvas(buildHoloCanvas(item), item.name, { x: 180, y: 240, scale: 0.8 });
            document.getElementById("capsuleSheet").classList.remove("open");
            window.StudioNav.go("cutout");
          }
        });
      }
      grid.appendChild(b);
    });
    body.appendChild(grid);
  }

  function spinCapsule() {
    if (spinning || state.capsules <= 0) return;
    spinning = true;
    state.capsules -= 1;
    save();
    updateHud();
    const card = document.getElementById("holoDropCard");
    let ticks = 0;
    const total = 10;
    const step = () => {
      const pick = COLLECTIBLES[Math.floor(Math.random() * COLLECTIBLES.length)];
      if (card) card.innerHTML = `<div class="holo-rarity" style="color:${pick.color}">ROLLING...</div><strong>${pick.name}</strong>`;
      if (window.BeatAudio) window.BeatAudio.playComboNote((ticks % 7) + 1);
      ticks++;
      if (ticks < total) {
        setTimeout(step, 55 + ticks * 18);
      } else {
        spinning = false;
        const locked = COLLECTIBLES.filter(c => !state.unlocked.includes(c.id));
        const pool = locked.length ? locked : COLLECTIBLES;
        const win = pool[Math.floor(Math.random() * pool.length)];
        if (!state.unlocked.includes(win.id)) state.unlocked.push(win.id);
        save();
        if (window.BeatAudio) window.BeatAudio.playJackpotFanfare();
        S.haptic(45);
        renderCapsuleSheet(win);
        updateHud();
      }
    };
    step();
  }

  function applyNextSeed(randomPick) {
    const seeds = window.NOVELTY_SEEDS_255 || [];
    if (!seeds.length) return;
    state.seedIndex = randomPick ? Math.floor(Math.random() * seeds.length) : (state.seedIndex + 1) % seeds.length;
    const seed = seeds[state.seedIndex];
    S.beatPreset = seed.beat;
    S.fxMode = seed.fx;
    S.cutoutBackdrop = seed.backdrop;
    S.cutoutStrokeColor = seed.stroke;
    S.motionPreset = seed.motion;
    S.captionStyle = seed.captionStyle;
    S.cutoutLayers.forEach(l => l.dirtyOutline = true);
    if (window.BeatAudio) window.BeatAudio.setPreset(seed.beat);
    if (window.CutoutStudio) window.CutoutStudio.renderStage();
    if (window.TimelineStudio) { window.TimelineStudio.renderTracksUI(); window.TimelineStudio.renderFrame(S.playhead); }
    reward("fx", 12, `Seed #${seed.id}`);
    S.toast(`Seed #${String(seed.id).padStart(3, "0")}: ${seed.name} (${seed.fx} · ${seed.beat})`);
    save();
    updateHud();
  }

  function triggerViralSurge(clip) {
    const praise = [
      "BRO THAT CUTOUT IS CLEAN 🔥",
      "Wait how did you make that holo sticker??",
      "10/10 beat sync ngl",
      "Instant save & remix",
      "This belongs on the top chart!"
    ];
    let step = 0;
    const iv = setInterval(() => {
      if (step >= 6) { clearInterval(iv); return; }
      clip.likes += Math.round(12 + step * step * 18);
      if (window.FeedView) {
        window.FeedView.renderMeta();
        if (S.activeView === "feed") {
          window.FeedView.launchDanmaku(praise[step % praise.length], true);
          window.FeedView.spawnHeartBurst(160 + (Math.random() - 0.5) * 140, 260, 5);
        }
      }
      if (window.BeatAudio) window.BeatAudio.playComboNote(step + 2);
      step++;
    }, 1150);
  }

  function bind() {
    const cap = document.getElementById("btnPsyCapsule");
    if (cap) cap.addEventListener("click", openCapsuleSheet);
    const seed = document.getElementById("btnPsySeed");
    if (seed) seed.addEventListener("click", () => applyNextSeed(true));
    updateHud();
  }

  bind();
  window.Psychology = { reward, triggerViralSurge, applyNextSeed, openCapsuleSheet, updateHud, COLLECTIBLES };
})();
