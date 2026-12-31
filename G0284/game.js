(() => {
  const canvas = document.getElementById("game-canvas");
  const ctx = canvas.getContext("2d");

  const goalEl = document.getElementById("goal-val");
  const scoreEl = document.getElementById("score-val");
  const timeEl = document.getElementById("time-val");
  const livesEl = document.getElementById("lives-val");
  const muteBtn = document.getElementById("mute-btn");
  const overlay = document.getElementById("overlay");
  const overlayTitle = document.getElementById("overlay-title");
  const overlayDesc = document.getElementById("overlay-desc");
  const startBtn = document.getElementById("start-btn");
  const nextBtn = document.getElementById("next-btn");

  const W = canvas.width;
  const H = canvas.height;
  const BELT_H = 110;
  const BELT_END_X = W - 40;
  const prefersReducedMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const LEVELS = {
    1: {
      name: "Level 1 · Training Bay",
      goal: 10,
      timeLimit: null,
      baseSpeed: 68,
      spawnInterval: 2.0,
      shiftingBins: false,
      beltY: 175,
      binY: 345
    },
    2: {
      name: "Level 2 · Shifting Bay",
      goal: 15,
      timeLimit: 45,
      baseSpeed: 105,
      spawnInterval: 1.25,
      shiftingBins: true,
      shiftRecoverySec: 2.5,
      shiftWarningSec: 1.5,
      shiftActiveSec: 4.0,
      shiftAmplitude: 18,
      beltY: 150,
      binY: 355
    }
  };

  const BIN_W = 190;
  const BIN_H = 155;
  const BIN_Y = 345;

  const MATCHING_RULES = {
    plastic: "plastic",
    paper: "paper",
    organic: "organic",
    ewaste: "ewaste"
  };

  function isCorrectStream(item, bin) {
    return MATCHING_RULES[item.stream] === bin.id;
  }

  const STREAMS = [
    { id: "plastic", label: "Plastic & Metal", key: "1", color: "#3b82f6", bg: "#172554", baseX: 55, x: 55, y: 345, w: BIN_W, h: BIN_H, shape: "rect", state: "idle", count: 0, completeTimer: 0, invalidTimer: 0, resetValue: { state: "idle", count: 0, completeTimer: 0, invalidTimer: 0 } },
    { id: "paper", label: "Paper", key: "2", color: "#f59e0b", bg: "#451a03", baseX: 275, x: 275, y: 345, w: BIN_W, h: BIN_H, shape: "rect", state: "idle", count: 0, completeTimer: 0, invalidTimer: 0, resetValue: { state: "idle", count: 0, completeTimer: 0, invalidTimer: 0 } },
    { id: "organic", label: "Organic", key: "3", color: "#22c55e", bg: "#052e16", baseX: 495, x: 495, y: 345, w: BIN_W, h: BIN_H, shape: "rect", state: "idle", count: 0, completeTimer: 0, invalidTimer: 0, resetValue: { state: "idle", count: 0, completeTimer: 0, invalidTimer: 0 } },
    { id: "ewaste", label: "E-Waste", key: "4", color: "#a855f7", bg: "#3b0764", baseX: 715, x: 715, y: 345, w: BIN_W, h: BIN_H, shape: "rect", state: "idle", count: 0, completeTimer: 0, invalidTimer: 0, resetValue: { state: "idle", count: 0, completeTimer: 0, invalidTimer: 0 } }
  ];

  const ITEM_CATALOG = [
    { name: "Bottle", stream: "plastic", color: "#60a5fa", shape: "bottle" },
    { name: "Soda Can", stream: "plastic", color: "#93c5fd", shape: "can" },
    { name: "Newspaper", stream: "paper", color: "#fbbf24", shape: "paper" },
    { name: "Cardboard", stream: "paper", color: "#d97706", shape: "box" },
    { name: "Apple Core", stream: "organic", color: "#4ade80", shape: "apple" },
    { name: "Banana Peel", stream: "organic", color: "#a3e635", shape: "leaf" },
    { name: "Battery", stream: "ewaste", color: "#c084fc", shape: "battery" },
    { name: "Circuit", stream: "ewaste", color: "#e879f9", shape: "chip" }
  ];

  const state = {
    level: 1,
    running: false,
    ended: false,
    muted: false,
    firstSortDone: false,
    score: 0,
    streak: 0,
    lives: 5,
    sorted: 0,
    attempts: 0,
    beltOffset: 0,
    beltSpeed: 68,
    spawnTimer: 0,
    spawnInterval: 2.0,
    elapsed: 0,
    timeLeft: 0,
    shiftPhase: "recovery",
    shiftTimer: 2.5,
    items: [],
    particles: [],
    popups: [],
    draggedItem: null,
    dragOffsetX: 0,
    dragOffsetY: 0,
    hoveredBin: null,
    lastTime: 0
  };

  let audioCtx = null;

  function ensureAudio() {
    if (!audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx) audioCtx = new Ctx();
    }
    if (audioCtx && audioCtx.state === "suspended") {
      audioCtx.resume();
    }
  }

  function playCue(type) {
    if (state.muted || !audioCtx) return;
    const now = audioCtx.currentTime;
    const tones =
      type === "valid"
        ? [{ f: 523.25, d: 0.08, t: "triangle" }, { f: 659.25, d: 0.09, t: "triangle" }]
        : type === "warning"
          ? [{ f: 220, d: 0.08, t: "sawtooth" }, { f: 185, d: 0.09, t: "sawtooth" }]
          : [{ f: 523.25, d: 0.09, t: "triangle" }, { f: 659.25, d: 0.09, t: "triangle" }, { f: 783.99, d: 0.14, t: "triangle" }];

    let offset = 0;
    for (const note of tones) {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = note.t;
      osc.frequency.setValueAtTime(note.f, now + offset);
      gain.gain.setValueAtTime(0.08, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + note.d);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + note.d);
      offset += note.d * 0.9;
    }
  }

  muteBtn.addEventListener("click", () => {
    state.muted = !state.muted;
    muteBtn.setAttribute("aria-pressed", String(state.muted));
    muteBtn.textContent = state.muted ? "Sound: Off" : "Sound: On";
  });

  function createItem(template, x, y) {
    return {
      ...template,
      x,
      y,
      r: 26,
      hitShape: "circle",
      state: "idle",
      dragging: false,
      resetValue: { x, y, state: "idle", dragging: false }
    };
  }

  function startLevel(levelNum = 1) {
    const cfg = LEVELS[levelNum] || LEVELS[1];
    state.level = levelNum;
    state.running = true;
    state.ended = false;
    state.firstSortDone = levelNum > 1;
    state.score = 0;
    state.streak = 0;
    state.lives = 5;
    state.sorted = 0;
    state.attempts = 0;
    state.beltOffset = 0;
    state.beltSpeed = cfg.baseSpeed;
    state.spawnTimer = 1.4;
    state.spawnInterval = cfg.spawnInterval;
    state.elapsed = 0;
    state.timeLeft = cfg.timeLimit ?? 0;
    state.shiftPhase = "recovery";
    state.shiftTimer = cfg.shiftRecoverySec ?? 2.5;
    state.particles = [];
    state.popups = [];
    state.draggedItem = null;
    state.hoveredBin = null;
    heldKeys.clear();

    for (const bin of STREAMS) {
      bin.x = bin.baseX;
      bin.y = cfg.binY;
      bin.state = bin.resetValue.state;
      bin.count = bin.resetValue.count;
      bin.completeTimer = bin.resetValue.completeTimer;
      bin.invalidTimer = bin.resetValue.invalidTimer;
    }

    const beltCenterY = cfg.beltY + BELT_H / 2;
    state.items = [
      createItem(ITEM_CATALOG[0], 120, beltCenterY),
      createItem(ITEM_CATALOG[2], 280, beltCenterY)
    ];

    nextBtn.classList.add("hidden");
    updateHud();
    overlay.classList.add("hidden");
  }

  function resetGame() {
    startLevel(state.level);
  }

  function updateHud() {
    const cfg = LEVELS[state.level];
    goalEl.textContent = `${Math.min(state.sorted, cfg.goal)} / ${cfg.goal}`;
    scoreEl.textContent = String(state.score);
    timeEl.textContent = cfg.timeLimit !== null ? `${state.timeLeft.toFixed(1)}s` : `${state.elapsed.toFixed(1)}s`;
    livesEl.textContent = String(state.lives);
  }

  function spawnItem() {
    const cfg = LEVELS[state.level];
    const template = ITEM_CATALOG[Math.floor(Math.random() * ITEM_CATALOG.length)];
    state.items.push(createItem(template, -36, cfg.beltY + BELT_H / 2 + (Math.random() * 24 - 12)));
  }

  function addParticles(x, y, color, count = 14) {
    if (prefersReducedMotion) return;
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const speed = 60 + Math.random() * 140;
      state.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0.45 + Math.random() * 0.25,
        maxLife: 0.7,
        color,
        size: 3 + Math.random() * 4
      });
    }
  }

  function addPopup(x, y, text, color) {
    state.popups.push({ x, y, text, color, life: 0.85 });
  }

  function routeItemToStream(item, bin) {
    if (!item || !bin || item.scored) return;
    item.scored = true;
    item.state = "completed";
    state.items = state.items.filter((it) => it !== item);
    evaluateSort(item, bin);
  }

  function evaluateSort(item, bin) {
    const cfg = LEVELS[state.level];
    state.attempts += 1;
    const cx = bin.x + BIN_W / 2;
    const cy = bin.y + 24;

    if (isCorrectStream(item, bin)) {
      state.firstSortDone = true;
      state.sorted += 1;
      state.streak += 1;
      bin.count += 1;
      bin.state = "completed";
      bin.completeTimer = 0.55;
      const pts = 10 + Math.min(state.streak - 1, 5) * 5;
      state.score += pts;
      addParticles(cx, cy, bin.color, 16);
      addPopup(cx, cy - 12, `+${pts}`, "#86efac");
      playCue("valid");
      if (state.sorted >= cfg.goal) {
        updateHud();
        endGame(true, `Sorted ${cfg.goal}/${cfg.goal} items into their correct processing streams.`);
        return;
      }
    } else {
      state.streak = 0;
      state.lives -= 1;
      bin.state = "invalid";
      bin.invalidTimer = 0.45;
      addParticles(cx, cy, "#ef4444", 12);
      addPopup(cx, cy - 12, "Wrong Bin!", "#fca5a5");
      playCue("warning");
      if (state.lives <= 0) {
        endGame(false, "Out of lives — too many mis-sorted or missed items.");
      }
    }
    updateHud();
  }

  function endGame(won = false, reason = "") {
    if (state.ended) return;
    state.ended = true;
    playCue(won ? "complete" : "warning");
    const cfg = LEVELS[state.level];
    state.running = false;
    state.draggedItem = null;
    updateHud();
    const acc = state.attempts === 0 ? 100 : Math.round((state.sorted / state.attempts) * 100);
    overlayTitle.textContent = won ? `Level ${state.level} Complete` : "Shift Failed";
    const timeLabel = cfg.timeLimit !== null ? `${state.timeLeft.toFixed(1)}s left` : `${state.elapsed.toFixed(1)}s`;
    overlayDesc.innerHTML = `${reason}<br>Goal: <strong>${Math.min(state.sorted, cfg.goal)} / ${cfg.goal}</strong> &middot; Score: <strong>${state.score}</strong> &middot; Time: <strong>${timeLabel}</strong> &middot; Accuracy: <strong>${acc}%</strong>.<br><small>Press <strong>R</strong> or click Retry to play again.</small>`;
    if (won && state.level === 2) {
      startBtn.textContent = "Play Again";
      startBtn.dataset.action = "play-again";
    } else {
      startBtn.textContent = "Retry";
      startBtn.dataset.action = "retry";
    }
    if (won && state.level === 1) {
      nextBtn.classList.remove("hidden");
    } else {
      nextBtn.classList.add("hidden");
    }
    overlay.classList.remove("hidden");
  }

  function getCanvasPos(evt) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((evt.clientX - rect.left) / rect.width) * W,
      y: ((evt.clientY - rect.top) / rect.height) * H
    };
  }

  function findBinAt(x, y) {
    const binY = LEVELS[state.level].binY;
    if (y < binY || y > binY + BIN_H) return null;
    return STREAMS.find((b) => x >= b.x && x <= b.x + b.w) || null;
  }

  canvas.addEventListener("pointerdown", (evt) => {
    if (!state.running) return;
    const pos = getCanvasPos(evt);
    for (let i = state.items.length - 1; i >= 0; i--) {
      const item = state.items[i];
      const dx = pos.x - item.x;
      const dy = pos.y - item.y;
      if (dx * dx + dy * dy <= (item.r + 10) * (item.r + 10)) {
        item.dragging = true;
        item.state = "selected";
        state.draggedItem = item;
        state.dragOffsetX = item.x - pos.x;
        state.dragOffsetY = item.y - pos.y;
        canvas.setPointerCapture(evt.pointerId);
        break;
      }
    }
  });

  canvas.addEventListener("pointermove", (evt) => {
    if (!state.running || !state.draggedItem) return;
    const pos = getCanvasPos(evt);
    state.draggedItem.x = Math.max(24, Math.min(W - 24, pos.x + state.dragOffsetX));
    state.draggedItem.y = Math.max(24, Math.min(H - 24, pos.y + state.dragOffsetY));
    state.hoveredBin = findBinAt(state.draggedItem.x, state.draggedItem.y);
    for (const bin of STREAMS) {
      if (bin.completeTimer <= 0) {
        bin.state = bin === state.hoveredBin ? "selected" : "idle";
      }
    }
  });

  const heldKeys = new Set();

  function clearHeldInput() {
    heldKeys.clear();
    if (state.draggedItem) {
      state.draggedItem.dragging = false;
      state.draggedItem.state = "idle";
      state.draggedItem.y = state.draggedItem.resetValue.y;
      state.draggedItem = null;
    }
    state.hoveredBin = null;
    for (const b of STREAMS) {
      if (b.completeTimer <= 0) b.state = "idle";
    }
  }

  canvas.addEventListener("pointerup", () => {
    if (!state.draggedItem) return;
    const item = state.draggedItem;
    const bin = findBinAt(item.x, item.y);
    if (bin) {
      routeItemToStream(item, bin);
    } else {
      item.dragging = false;
      item.state = "idle";
      item.y = item.resetValue.y;
    }
    state.draggedItem = null;
    state.hoveredBin = null;
    for (const b of STREAMS) {
      if (b.completeTimer <= 0) b.state = "idle";
    }
  });

  window.addEventListener("keydown", (evt) => {
    if ((evt.key === "r" || evt.key === "R") && !evt.repeat) {
      resetGame();
      return;
    }
    if (!state.running || evt.repeat || heldKeys.has(evt.key)) return;
    heldKeys.add(evt.key);
    const bin = STREAMS.find((s) => s.key === evt.key);
    if (!bin || state.items.length === 0) return;

    let frontItem = null;
    for (const item of state.items) {
      if (!item.dragging && (!frontItem || item.x > frontItem.x)) {
        frontItem = item;
      }
    }
    if (frontItem) {
      routeItemToStream(frontItem, bin);
    }
  });

  window.addEventListener("keyup", (evt) => {
    heldKeys.delete(evt.key);
  });

  window.addEventListener("blur", clearHeldInput);

  startBtn.addEventListener("click", () => {
    ensureAudio();
    if (startBtn.dataset.action === "play-again") {
      startLevel(1);
    } else {
      startLevel(state.level);
    }
  });
  nextBtn.addEventListener("click", () => {
    ensureAudio();
    startLevel(2);
  });

  function update(dt) {
    if (!state.running) return;
    const cfg = LEVELS[state.level];

    if (state.firstSortDone) {
      state.elapsed += dt;
      state.beltSpeed = Math.min(230, cfg.baseSpeed + state.elapsed * 2.2);
      state.spawnInterval = Math.max(0.75, cfg.spawnInterval - state.elapsed * 0.015);
      if (cfg.timeLimit !== null) {
        state.timeLeft -= dt;
        if (state.timeLeft <= 0) {
          state.timeLeft = 0;
          updateHud();
          endGame(false, `Time's up! Sorted ${state.sorted}/${cfg.goal} items before the shift timer expired.`);
          return;
        }
      }
      updateHud();
    }

    if (cfg.shiftingBins) {
      state.shiftTimer -= dt;
      if (state.shiftTimer <= 0) {
        if (state.shiftPhase === "recovery") {
          state.shiftPhase = "warning";
          state.shiftTimer = cfg.shiftWarningSec;
          playCue("warning");
        } else if (state.shiftPhase === "warning") {
          state.shiftPhase = "active";
          state.shiftTimer = cfg.shiftActiveSec;
        } else {
          state.shiftPhase = "recovery";
          state.shiftTimer = cfg.shiftRecoverySec;
        }
      }
      if (state.shiftPhase === "active") {
        STREAMS.forEach((bin, idx) => {
          bin.x = bin.baseX + Math.sin(state.elapsed * 2.4 + idx * 0.8) * cfg.shiftAmplitude;
        });
      } else {
        STREAMS.forEach((bin) => {
          bin.x = bin.baseX;
        });
      }
    }

    state.beltOffset = (state.beltOffset + state.beltSpeed * dt) % 40;

    state.spawnTimer -= dt;
    if (state.spawnTimer <= 0) {
      spawnItem();
      state.spawnTimer = state.spawnInterval;
    }

    for (let i = state.items.length - 1; i >= 0; i--) {
      const item = state.items[i];
      if (!item.dragging) {
        item.x += state.beltSpeed * dt;
        if (item.x > BELT_END_X) {
          if (!state.firstSortDone) {
            // Keep later hazards inactive during initial training
            item.x = -36;
          } else {
            state.items.splice(i, 1);
            state.attempts += 1;
            state.streak = 0;
            state.lives -= 1;
            addPopup(BELT_END_X - 40, cfg.beltY + 20, "Missed!", "#fca5a5");
            updateHud();
            if (state.lives <= 0) {
              endGame(false, "Out of lives — too many mis-sorted or missed items.");
              return;
            }
          }
        }
      }
    }

    for (const bin of STREAMS) {
      if (bin.completeTimer > 0) {
        bin.completeTimer -= dt;
        if (bin.completeTimer <= 0) {
          bin.completeTimer = 0;
          bin.state = bin === state.hoveredBin ? "selected" : "idle";
        }
      }
      if (bin.invalidTimer > 0) {
        bin.invalidTimer -= dt;
        if (bin.invalidTimer <= 0) {
          bin.invalidTimer = 0;
          bin.state = bin === state.hoveredBin ? "selected" : "idle";
        }
      }
    }

    for (let i = state.particles.length - 1; i >= 0; i--) {
      const p = state.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) state.particles.splice(i, 1);
    }

    for (let i = state.popups.length - 1; i >= 0; i--) {
      const pop = state.popups[i];
      pop.y -= 38 * dt;
      pop.life -= dt;
      if (pop.life <= 0) state.popups.splice(i, 1);
    }
  }

  function drawItemShape(item) {
    ctx.save();
    ctx.translate(item.x, item.y);
    const scale = item.state === "selected" ? 1.12 : 1;
    ctx.scale(scale, scale);

    ctx.fillStyle = "rgba(15, 23, 42, 0.92)";
    ctx.strokeStyle = item.state === "selected" ? "#ffffff" : item.state === "completed" ? "#22c55e" : item.color;
    ctx.lineWidth = item.state === "selected" ? 4 : 3;
    ctx.beginPath();
    ctx.arc(0, 0, item.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = item.color;
    if (item.shape === "bottle" || item.shape === "can") {
      ctx.fillRect(-7, -12, 14, 24);
      ctx.fillRect(-4, -16, 8, 4);
    } else if (item.shape === "paper" || item.shape === "box") {
      ctx.fillRect(-12, -10, 24, 20);
      ctx.fillStyle = "#0f172a";
      ctx.fillRect(-8, -5, 16, 3);
      ctx.fillRect(-8, 1, 12, 3);
    } else if (item.shape === "apple" || item.shape === "leaf") {
      ctx.beginPath();
      ctx.arc(0, 2, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(-2, -14, 4, 6);
    } else {
      ctx.fillRect(-11, -9, 22, 18);
      ctx.fillStyle = "#0f172a";
      ctx.fillRect(-6, -4, 4, 8);
      ctx.fillRect(2, -4, 4, 8);
    }

    ctx.fillStyle = "#e2e8f0";
    ctx.font = "600 11px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(item.name, 0, item.r + 15);
    ctx.restore();
  }

  function drawBackgroundScene() {
    // Muted Recycling Center wall & floor
    ctx.fillStyle = "#0b1120";
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = "#111a2e";
    ctx.fillRect(0, 0, W, 315);

    // Subtle overhead steel trusses
    ctx.fillStyle = "#17223b";
    ctx.fillRect(0, 22, W, 14);
    for (let x = 80; x < W; x += 180) {
      ctx.fillRect(x, 0, 10, 315);
    }

    // Muted high-bay windows
    ctx.fillStyle = "rgba(56, 189, 248, 0.06)";
    ctx.strokeStyle = "rgba(71, 85, 105, 0.35)";
    ctx.lineWidth = 2;
    for (let x = 120; x < W - 120; x += 220) {
      ctx.fillRect(x, 54, 110, 62);
      ctx.strokeRect(x, 54, 110, 62);
    }

    // Wall signage (low contrast)
    ctx.fillStyle = "rgba(148, 163, 184, 0.28)";
    ctx.font = "700 13px system-ui, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText("RECYCLING CENTER · SORTING BAY 01", 24, 146);

    // Subtle floor grid
    ctx.strokeStyle = "rgba(51, 65, 85, 0.2)";
    ctx.lineWidth = 1;
    for (let x = 0; x < W; x += 40) {
      ctx.beginPath();
      ctx.moveTo(x, 315);
      ctx.lineTo(x, H);
      ctx.stroke();
    }
  }

  function render() {
    ctx.clearRect(0, 0, W, H);
    drawBackgroundScene();

    const cfg = LEVELS[state.level];
    const beltY = cfg.beltY;

    // Conveyor belt
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(0, beltY, BELT_END_X, BELT_H);
    ctx.strokeStyle = "#475569";
    ctx.lineWidth = 3;
    ctx.strokeRect(0, beltY, BELT_END_X, BELT_H);

    // Belt chevrons
    ctx.strokeStyle = "#334155";
    ctx.lineWidth = 3;
    for (let x = -40 + state.beltOffset; x < BELT_END_X; x += 40) {
      ctx.beginPath();
      ctx.moveTo(x, beltY + 12);
      ctx.lineTo(x + 18, beltY + BELT_H / 2);
      ctx.lineTo(x, beltY + BELT_H - 12);
      ctx.stroke();
    }

    // End-of-belt hazard zone (inactive during low-hazard intro)
    ctx.fillStyle = state.firstSortDone ? "rgba(239, 68, 68, 0.22)" : "rgba(100, 116, 139, 0.14)";
    ctx.fillRect(BELT_END_X - 18, beltY, 18, BELT_H);

    // Processing stream bins (idle, selected, completed, invalid)
    for (const bin of STREAMS) {
      const isSelected = bin.state === "selected";
      const isCompleted = bin.state === "completed";
      const isInvalid = bin.state === "invalid";
      const shakeX = isInvalid && !prefersReducedMotion ? Math.sin(bin.invalidTimer * 40) * 6 : 0;
      const pulse = isCompleted && !prefersReducedMotion ? 1 + Math.sin((bin.completeTimer / 0.55) * Math.PI) * 0.04 : 1;

      ctx.save();
      ctx.translate(bin.x + bin.w / 2 + shakeX, bin.y + bin.h / 2);
      ctx.scale(pulse, pulse);
      ctx.translate(-(bin.x + bin.w / 2), -(bin.y + bin.h / 2));

      ctx.fillStyle = isCompleted ? "rgba(34, 197, 94, 0.22)" : isInvalid ? "rgba(239, 68, 68, 0.22)" : bin.bg;
      ctx.strokeStyle = isSelected ? "#ffffff" : isCompleted ? "#4ade80" : isInvalid ? "#ef4444" : bin.color;
      ctx.lineWidth = isSelected || isCompleted || isInvalid ? 4 : 2.5;
      ctx.beginPath();
      ctx.roundRect(bin.x, bin.y, bin.w, bin.h, 12);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = isCompleted ? "#86efac" : isInvalid ? "#fca5a5" : bin.color;
      ctx.font = "700 15px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(bin.label, bin.x + bin.w / 2, bin.y + 42);

      ctx.fillStyle = "#94a3b8";
      ctx.font = "600 12px system-ui, sans-serif";
      ctx.fillText(`Key [${bin.key}] · Sorted: ${bin.count}`, bin.x + bin.w / 2, bin.y + 66);

      ctx.fillStyle = isSelected ? "rgba(255,255,255,0.16)" : "rgba(255,255,255,0.08)";
      ctx.beginPath();
      ctx.roundRect(bin.x + 28, bin.y + 86, bin.w - 56, 44, 8);
      ctx.fill();
      ctx.restore();
    }

    // Level 2 shifting-bin warning banner
    if (cfg.shiftingBins && state.shiftPhase === "warning") {
      ctx.save();
      ctx.fillStyle = "rgba(245, 158, 11, 0.2)";
      ctx.strokeStyle = "#f59e0b";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(W / 2 - 150, cfg.binY - 38, 300, 26, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#fcd34d";
      ctx.font = "700 12px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(`WARNING: BINS SHIFTING IN ${state.shiftTimer.toFixed(1)}s`, W / 2, cfg.binY - 21);
      ctx.restore();
    }

    // Items
    for (const item of state.items) {
      if (!item.dragging) drawItemShape(item);
    }
    if (state.draggedItem) {
      drawItemShape(state.draggedItem);
    }

    // First-interaction hint (removed after first successful sort)
    if (state.running && !state.firstSortDone && state.items.length > 0) {
      const target = state.items[0];
      const hx = Math.max(130, Math.min(W - 130, target.x));
      const hy = cfg.beltY - 22;
      ctx.save();
      ctx.fillStyle = "rgba(15, 23, 42, 0.92)";
      ctx.strokeStyle = "#38bdf8";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(hx - 125, hy - 22, 250, 28, 8);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#e0f2fe";
      ctx.font = "600 12px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("Drag to matching bin or press 1–4", hx, hy - 4);
      ctx.restore();
    }

    // Particles
    for (const p of state.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Popups
    for (const pop of state.popups) {
      ctx.globalAlpha = Math.max(0, pop.life);
      ctx.fillStyle = pop.color;
      ctx.font = "700 16px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(pop.text, pop.x, pop.y);
    }
    ctx.globalAlpha = 1;
  }

  function loop(timestamp) {
    if (!state.lastTime) state.lastTime = timestamp;
    const dt = Math.min(0.05, (timestamp - state.lastTime) / 1000);
    state.lastTime = timestamp;

    update(dt);
    render();
    requestAnimationFrame(loop);
  }

  requestAnimationFrame(loop);
})();
