
(() => {
  "use strict";

  const SAVE_KEY = "neon-vault-plinko-v2";
  const ROWS = 12;
  const COST = 1;

  const MULTIPLIERS = [10, 5, 2, 1, 1, 1, 1, 1, 1, 1, 2, 5, 10];

  const state = {
    credits: 100,
    earned: 0,
    launches: 0,
    history: []
  };

  const $ = id => document.getElementById(id);

  const ui = {
    credits: $("credits"),
    earned: $("earned"),
    launches: $("launches"),
    level: $("level"),
    progressText: $("progressText"),
    progressFill: $("progressFill"),
    progressMessage: $("progressMessage"),
    canvas: $("plinkoCanvas"),
    button: $("dropButton"),
    message: $("gameMessage"),
    history: $("history"),
    toast: $("toast")
  };

  const ctx = ui.canvas.getContext("2d");

  let width = 0;
  let height = 0;
  let pegs = [];
  let coin = null;
  let lastTime = 0;
  let toastTimer = null;

  const coinRadius = 7;

  function format(value) {
    return Math.floor(value).toLocaleString("es-ES");
  }

  function showToast(message) {
    ui.toast.textContent = message;
    ui.toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(
      () => ui.toast.classList.remove("show"),
      1800
    );
  }

  function save() {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(state));
    } catch (error) {
      console.warn("No se pudo guardar.", error);
    }
  }

  function load() {
    try {
      const saved = JSON.parse(
        localStorage.getItem(SAVE_KEY) || "null"
      );

      if (!saved || typeof saved !== "object") return;

      state.credits = Math.max(0, Number(saved.credits) || 0);
      state.earned = Math.max(0, Number(saved.earned) || 0);
      state.launches = Math.max(0, Number(saved.launches) || 0);

      state.history = Array.isArray(saved.history)
        ? saved.history.slice(0, 8)
        : [];
    } catch (error) {
      console.warn("Partida anterior no válida.");
    }
  }

  function render() {
    ui.credits.textContent = format(state.credits);
    ui.earned.textContent = format(state.earned);
    ui.launches.textContent = format(state.launches);

    const level = Math.floor(state.earned / 100) + 1;
    ui.level.textContent = String(level).padStart(2, "0");

    const progress = state.earned % 100;

    ui.progressText.textContent = `${progress} / 100`;
    ui.progressFill.style.width = `${progress}%`;

    ui.progressMessage.textContent =
      `Te faltan ${100 - progress} créditos ganados para subir de nivel.`;

    ui.button.disabled = !!coin || state.credits < COST;

    renderHistory();
  }

  function renderHistory() {
    if (!state.history.length) {
      ui.history.innerHTML =
        '<div class="empty-history">Todavía no hay lanzamientos.</div>';
      return;
    }

    ui.history.innerHTML = state.history.map(item => `
      <div class="history-item">
        <span>${item.multiplier}x · ${item.time}</span>
        <strong class="positive">+${item.prize} créditos</strong>
      </div>
    `).join("");
  }

  function resize() {
    const rect = ui.canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    width = rect.width;
    height = rect.height;

    ui.canvas.width = Math.round(width * dpr);
    ui.canvas.height = Math.round(height * dpr);

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    buildBoard();
    draw();
  }

  function buildBoard() {
    pegs = [];

    const center = width / 2;
    const spacing = Math.min(23, (width - 48) / ROWS);
    const top = 55;
    const bottom = height - 70;
    const verticalGap = (bottom - top) / ROWS;

    for (let row = 0; row < ROWS; row++) {
      const count = row + 1;
      const y = top + row * verticalGap;

      for (let col = 0; col < count; col++) {
        const x = center +
          (col - (count - 1) / 2) * spacing;

        pegs.push({ x, y, r: 3.1 });
      }
    }
  }

  function getSlotGeometry() {
    const left = 13;
    const right = width - 13;
    const slotWidth = (right - left) / MULTIPLIERS.length;

    return {
      left,
      right,
      slotWidth,
      top: height - 49
    };
  }

  // Cada lanzamiento comienza en una posición ligeramente distinta.
  function launchCoin() {
    if (coin) return;

    if (state.credits < COST) {
      ui.message.textContent = "No tienes créditos suficientes.";
      showToast("Créditos insuficientes");
      return;
    }

    state.credits -= COST;
    state.launches++;

    const spread = Math.min(width * 0.27, 75);

    coin = {
      x: width / 2 + (Math.random() - 0.5) * spread,
      y: 23,
      vx: (Math.random() - 0.5) * 100,
      vy: 20,
      rotation: 0
    };

    ui.message.textContent = "¡Moneda en movimiento!";

    render();
    save();
  }

  function updateCoin(dt) {
    if (!coin) return;

    const gravity = 850;
    const steps = Math.max(1, Math.ceil(dt / 0.006));
    const step = dt / steps;

    for (let s = 0; s < steps; s++) {
      if (!coin) break;

      coin.vy += gravity * step;
      coin.x += coin.vx * step;
      coin.y += coin.vy * step;
      coin.rotation += coin.vx * step * 0.025;

      // Pared izquierda.
      if (coin.x < 13 + coinRadius) {
        coin.x = 13 + coinRadius;
        coin.vx = Math.abs(coin.vx) * 0.72;
      }

      // Pared derecha.
      if (coin.x > width - 13 - coinRadius) {
        coin.x = width - 13 - coinRadius;
        coin.vx = -Math.abs(coin.vx) * 0.72;
      }

      // Colisiones físicas con los pines.
      for (const peg of pegs) {
        const dx = coin.x - peg.x;
        const dy = coin.y - peg.y;
        const distance = Math.hypot(dx, dy);
        const minimum = coinRadius + peg.r;

        if (distance < minimum && distance > 0.001) {
          const nx = dx / distance;
          const ny = dy / distance;

          coin.x = peg.x + nx * minimum;
          coin.y = peg.y + ny * minimum;

          const velocity = coin.vx * nx + coin.vy * ny;

          if (velocity < 0) {
            const restitution = 1.55;

            coin.vx -= restitution * velocity * nx;
            coin.vy -= restitution * velocity * ny;
          }

          // Pequeña variación para evitar trayectorias simétricas.
          coin.vx += (Math.random() - 0.5) * 32;
          coin.vx = Math.max(-210, Math.min(210, coin.vx));
        }
      }

      // Entrada en una casilla inferior.
      const slots = getSlotGeometry();

      if (coin && coin.y + coinRadius >= slots.top) {
        const index = Math.max(
          0,
          Math.min(
            MULTIPLIERS.length - 1,
            Math.floor((coin.x - slots.left) / slots.slotWidth)
          )
        );

        finishCoin(index);
      }
    }
  }

  function finishCoin(index) {
    if (!coin) return;

    const multiplier = MULTIPLIERS[index];
    const prize = multiplier * COST;

    const previousEarned = state.earned;

    state.credits += prize;
    state.earned += prize;

    const time = new Date().toLocaleTimeString("es-ES", {
      hour: "2-digit",
      minute: "2-digit"
    });

    state.history.unshift({
      multiplier,
      prize,
      time
    });

    state.history = state.history.slice(0, 8);

    coin = null;

    ui.message.textContent =
      `¡Premio! Ganaste ${prize} créditos con ${multiplier}x.`;

    showToast(`¡${multiplier}x! +${prize} créditos`);

    if (
      Math.floor(state.earned / 100) >
      Math.floor(previousEarned / 100)
    ) {
      setTimeout(() => showToast("¡Nuevo nivel desbloqueado!"), 500);
    }

    render();
    save();
  }

  function drawBackground() {
    ctx.clearRect(0, 0, width, height);

    const gradient = ctx.createRadialGradient(
      width / 2, height / 2, 10,
      width / 2, height / 2, height
    );

    gradient.addColorStop(0, "#10404a");
    gradient.addColorStop(1, "#07151e");

    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);

    ctx.strokeStyle = "#26e6dc12";
    ctx.lineWidth = 1;

    for (let y = 0; y < height; y += 24) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }
  }

  function drawPegs() {
    for (const peg of pegs) {
      ctx.beginPath();
      ctx.arc(peg.x, peg.y, peg.r + 2, 0, Math.PI * 2);
      ctx.fillStyle = "#26e6dc20";
      ctx.fill();

      ctx.beginPath();
      ctx.arc(peg.x, peg.y, peg.r, 0, Math.PI * 2);
      ctx.fillStyle = "#8ffff3";
      ctx.shadowColor = "#26e6dc";
      ctx.shadowBlur = 8;
      ctx.fill();
      ctx.shadowBlur = 0;
    }
  }

  function drawSlots() {
    const slots = getSlotGeometry();

    for (let i = 0; i < MULTIPLIERS.length; i++) {
      const x = slots.left + i * slots.slotWidth;
      const multiplier = MULTIPLIERS[i];

      let color = "#26e6dc";

      if (multiplier >= 2) color = "#ffc857";
      if (multiplier >= 5) color = "#ff9e47";
      if (multiplier === 10) color = "#ff668b";

      ctx.fillStyle = color + "18";
      ctx.fillRect(
        x + 1,
        slots.top,
        slots.slotWidth - 2,
        height - slots.top - 3
      );

      ctx.strokeStyle = color + "70";
      ctx.strokeRect(
        x + 1,
        slots.top,
        slots.slotWidth - 2,
        height - slots.top - 3
      );

      ctx.fillStyle = color;
      ctx.font = "bold 10px monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      ctx.fillText(
        `${multiplier}x`,
        x + slots.slotWidth / 2,
        slots.top + 19
      );
    }
  }

  function drawCoin() {
    if (!coin) return;

    ctx.save();
    ctx.translate(coin.x, coin.y);
    ctx.rotate(coin.rotation);

    ctx.shadowColor = "#ffc857";
    ctx.shadowBlur = 18;

    const gradient = ctx.createRadialGradient(-3, -3, 1, 0, 0, 9);

    gradient.addColorStop(0, "#fff6c5");
    gradient.addColorStop(0.5, "#ffc857");
    gradient.addColorStop(1, "#a85c12");

    ctx.beginPath();
    ctx.arc(0, 0, coinRadius, 0, Math.PI * 2);
    ctx.fillStyle = gradient;
    ctx.fill();

    ctx.strokeStyle = "#fff0a1";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.restore();
  }

  function draw() {
    if (!width || !height) return;

    drawBackground();
    drawSlots();
    drawPegs();
    drawCoin();
  }

  function loop(timestamp) {
    const dt = lastTime
      ? Math.min((timestamp - lastTime) / 1000, 0.033)
      : 0.016;

    lastTime = timestamp;

    updateCoin(dt);
    draw();

    requestAnimationFrame(loop);
  }

  document.querySelectorAll(".nav-item").forEach(button => {
    button.addEventListener("click", () => {
      document.querySelectorAll(".nav-item").forEach(item => {
        item.classList.remove("active");
      });

      button.classList.add("active");

      if (button.dataset.tab !== "vault") {
        showToast("Esta sección llegará próximamente");

        setTimeout(() => {
          button.classList.remove("active");
          document.querySelector('[data-tab="vault"]')
            .classList.add("active");
        }, 1200);
      }
    });
  });

  ui.button.addEventListener("click", launchCoin);

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) save();
  });

  window.addEventListener("pagehide", save);
  window.addEventListener("resize", resize);

  load();
  resize();
  render();

  requestAnimationFrame(loop);
  setInterval(save, 10000);
})();
