(() => {
  "use strict";

  const SAVE_KEY = "neon-vault-save-v1";
  const state = {
    credits: 0,
    earned: 0,
    taps: 0,
    lastSaved: Date.now()
  };

  const $ = (id) => document.getElementById(id);
  const elements = {
    credits: $("credits"),
    earned: $("earned"),
    rate: $("rate"),
    level: $("level"),
    progressText: $("progressText"),
    progressFill: $("progressFill"),
    progressMessage: $("progressMessage"),
    coinLayer: $("coinLayer"),
    stage: $("machineStage"),
    dropButton: $("dropButton"),
    toast: $("toast")
  };

  function format(value) {
    return Math.floor(value).toLocaleString("es-ES");
  }

  function render() {
    elements.credits.textContent = format(state.credits);
    elements.earned.textContent = format(state.earned);
    elements.rate.textContent = "0";
    const level = Math.max(1, Math.floor(state.earned / 100) + 1);
    elements.level.textContent = String(level).padStart(2, "0");
    const progress = state.earned % 100;
    elements.progressText.textContent = `${format(progress)} / 100`;
    elements.progressFill.style.width = `${progress}%`;
    elements.progressMessage.textContent = state.earned >= 100
      ? `¡Sector ${Math.floor(state.earned / 100)} completado! Sigue generando créditos.`
      : `Te faltan ${format(100 - progress)} créditos para completar tu primer objetivo.`;
  }

  function showToast(message) {
    elements.toast.textContent = message;
    elements.toast.classList.add("show");
    clearTimeout(showToast.timer);
    showToast.timer = setTimeout(() => elements.toast.classList.remove("show"), 1500);
  }

  function animateCoin() {
    const coin = document.createElement("div");
    coin.className = "coin-particle";
    coin.style.setProperty("--dx", `${Math.round(Math.random() * 110 - 55)}px`);
    elements.coinLayer.appendChild(coin);
    coin.addEventListener("animationend", () => coin.remove(), { once: true });
  }

  function save() {
    try {
      state.lastSaved = Date.now();
      localStorage.setItem(SAVE_KEY, JSON.stringify(state));
    } catch (error) {
      showToast("No se pudo guardar en este navegador");
    }
  }

  function load() {
    try {
      const saved = JSON.parse(localStorage.getItem(SAVE_KEY) || "null");
      if (!saved || typeof saved !== "object") return;
      state.credits = Math.max(0, Number(saved.credits) || 0);
      state.earned = Math.max(0, Number(saved.earned) || 0);
      state.taps = Math.max(0, Number(saved.taps) || 0);
    } catch (error) {
      console.warn("Partida guardada no válida; se inicia una nueva.");
    }
  }

  function dropCoin() {
    state.credits += 1;
    state.earned += 1;
    state.taps += 1;
    animateCoin();
    render();
    if (state.earned === 100) showToast("¡Primer objetivo completado!");
    else if (state.taps % 10 === 0) showToast("¡Buen ritmo! +10 créditos acumulados");
    save();
  }

  elements.dropButton.addEventListener("click", dropCoin);
  elements.stage.addEventListener("click", (event) => {
    if (event.target.closest("button")) return;
    dropCoin();
  });

  document.querySelectorAll(".nav-item").forEach((button) => {
    button.addEventListener("click", () => {
      document.querySelectorAll(".nav-item").forEach((item) => item.classList.remove("active"));
      button.classList.add("active");
      const tab = button.dataset.tab;
      if (tab !== "vault") {
        showToast("Esta sección se construirá en la siguiente fase");
        document.querySelectorAll(".nav-item").forEach((item) => item.classList.toggle("active", item === button));
      }
    });
  });

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) save();
  });
  window.addEventListener("pagehide", save);

  load();
  render();
  setInterval(save, 10000);
})();
