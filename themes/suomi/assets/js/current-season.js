const { currentDayPhase, initialPhase, responsiveSrcset, sceneStem } = window.suomiScene;
const SEASON_PREFERENCE_KEY = "suomi-season";
const SEASON_PREFERENCE_TTL = 24 * 60 * 60 * 1000;
const phaseNames = ["dawn", "day", "dusk", "night"];
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const picker = document.querySelector(".scene-picker");
const sceneLabel = picker.querySelector("[data-scene-label]");
const motionButton = document.querySelector(".scene-motion");
const phasePicker = document.querySelector("[data-day-phase-picker]");
const sceneWrap = document.querySelector(".scene-wrap");
const sceneExperience = document.querySelector("[data-season-experience]");
const sceneLoader = document.querySelector("[data-scene-loader]");
const sceneStatus = document.querySelector("[data-scene-status]");
const animatedScenes = [...document.querySelectorAll("canvas[data-motion]")].map(canvas => ({
  canvas,
  panel: canvas.closest(".season-panel"),
  scene: canvas.closest(".season-scene"),
}));
const seasonInputs = [...document.querySelectorAll('input[name="season"]')];
let motionPaused = reducedMotion.matches;
let manualPhase = null;
let sceneInView = false;
let seasonBusy = false;
let loaderTimer;

function storeSeason(season) {
  try {
    localStorage.setItem(SEASON_PREFERENCE_KEY, JSON.stringify({
      season,
      expiresAt: Date.now() + SEASON_PREFERENCE_TTL,
    }));
  } catch (_) {}
}

function setLayerSource(layer, stack, phase) {
  const source = layer.querySelector("source");
  const image = layer.querySelector("img");
  const stem = sceneStem(stack.dataset.season, phase);
  source.srcset = responsiveSrcset(stem, "avif");
  image.srcset = responsiveSrcset(stem, "webp");
  image.src = `${stem}.webp`;
  return image;
}

function clearLayer(layer) {
  layer.querySelector("source").removeAttribute("srcset");
  const image = layer.querySelector("img");
  image.removeAttribute("srcset");
  image.removeAttribute("src");
  delete layer.dataset.phase;
}

async function imageIsReady(image) {
  try { await image.decode(); } catch (_) { /* A failed decode is checked below. */ }
  return image.complete && image.naturalWidth > 0;
}

async function showPhase(stack, phase, animate = true) {
  if (!phaseNames.includes(phase)) return false;
  if (stack.dataset.phase === phase) {
    // Re-selecting the visible light cancels a pending image decode.
    if (stack.dataset.pendingPhase) {
      stack.dataset.transitionToken = String(Number(stack.dataset.transitionToken) + 1);
      delete stack.dataset.pendingPhase;
    }
    updateSceneLoader();
    return true;
  }

  const scene = stack.closest(".season-scene");
  const layers = [...stack.querySelectorAll(".scene-art-layer")];
  const current = layers.find(layer => layer.classList.contains("is-visible")) || layers[0];
  const next = layers.find(layer => layer !== current);
  const firstLoad = !stack.dataset.phase;
  const target = firstLoad ? current : next;
  const token = String(Number(stack.dataset.transitionToken || 0) + 1);
  stack.dataset.transitionToken = token;

  stack.dataset.pendingPhase = phase;
  updateSceneLoader();
  const image = setLayerSource(target, stack, phase);
  target.dataset.phase = phase;

  const loaded = await imageIsReady(image);
  if (stack.dataset.transitionToken !== token) return false;
  delete stack.dataset.pendingPhase;
  updateSceneLoader();
  if (!loaded) {
    clearLayer(target);
    return false;
  }

  stack.dataset.phase = phase;
  scene.dataset.dayPhase = phase;
  updateMotionState();

  if (firstLoad || !animate || reducedMotion.matches) {
    stack.classList.remove("is-transitioning");
    target.classList.add("is-visible");
    const unused = target === current ? next : current;
    unused.classList.remove("is-visible");
    clearLayer(unused);
    return true;
  }

  stack.classList.add("is-transitioning");
  requestAnimationFrame(() => {
    target.classList.add("is-visible");
    current.classList.remove("is-visible");
  });

  setTimeout(() => {
    if (stack.dataset.transitionToken === token) {
      clearLayer(current);
      stack.classList.remove("is-transitioning");
    }
  }, 1900);
  return true;
}

function stackForSeason(season) {
  return document.querySelector(`.scene-art-stack[data-season="${season}"]`);
}

function activeStack() {
  const selected = document.querySelector('input[name="season"]:checked');
  return stackForSeason(selected.value);
}

function updateSceneLabel(season, phase) {
  document.documentElement.dataset.season = season;
  document.documentElement.dataset.dayPhase = phase;
  sceneLabel.textContent = [season, phase].map(value => value[0].toUpperCase() + value.slice(1)).join(" · ");
}

async function refreshTime(animate = true, phase = manualPhase || currentDayPhase()) {
  const stack = activeStack();
  if (!stack.dataset.phase) updateSceneLabel(stack.dataset.season, phase);
  const loaded = await showPhase(stack, phase, animate && sceneInView && !document.hidden);
  if (stack !== activeStack() || stack.dataset.pendingPhase) return;
  if (loaded) {
    updateSceneLabel(stack.dataset.season, phase);
  } else if (stack.dataset.phase && manualPhase === phase) {
    manualPhase = stack.dataset.phase;
    updatePhasePicker(manualPhase);
  }
}

function setSceneBusy(busy) {
  seasonBusy = busy;
  seasonInputs.forEach(input => { input.disabled = busy && !input.checked; });
  phasePicker?.querySelectorAll("button").forEach(button => { button.disabled = busy; });
}

function updateSceneLoader() {
  const loading = Boolean(activeStack().dataset.pendingPhase);
  sceneWrap.setAttribute("aria-busy", String(loading));
  if (!loading) {
    clearTimeout(loaderTimer);
    loaderTimer = undefined;
    sceneLoader.hidden = true;
    sceneStatus.textContent = "";
  } else if (sceneLoader.hidden && !loaderTimer) {
    loaderTimer = setTimeout(() => {
      loaderTimer = undefined;
      sceneLoader.hidden = false;
      sceneStatus.textContent = sceneLoader.textContent.trim();
    }, 150);
  }
}

function transitionToPanel(currentPanel, targetPanel) {
  if (currentPanel === targetPanel) return Promise.resolve();

  targetPanel.classList.add("is-transitioning-in");
  updateMotionState();
  if (reducedMotion.matches) return Promise.resolve();

  return new Promise(resolve => {
    requestAnimationFrame(() => requestAnimationFrame(() => {
      targetPanel.classList.add("is-visible");
      setTimeout(resolve, 950);
    }));
  });
}

async function selectSeason(input) {
  const season = input.value;
  const targetPanel = document.querySelector(`.season-panel-${season}`);
  const currentPanel = document.querySelector(".season-panel.is-active");
  if (targetPanel === currentPanel) return;

  const phase = manualPhase || currentDayPhase();
  const targetStack = stackForSeason(season);
  const currentSeason = document.documentElement.dataset.season;

  setSceneBusy(true);
  const loaded = await showPhase(targetStack, phase, false);

  if (!loaded) {
    document.querySelector(`#season-${currentSeason}`).checked = true;
    updateSceneLoader();
    setSceneBusy(false);
    return;
  }

  updateSceneLabel(season, phase);
  await transitionToPanel(currentPanel, targetPanel);
  currentPanel.classList.remove("is-active");
  targetPanel.classList.add("is-active");
  targetPanel.classList.remove("is-transitioning-in", "is-visible");
  updateMotionState();
  setSceneBusy(false);
  storeSeason(season);
}

function updateMotionState() {
  const paused = motionPaused || document.hidden || !sceneInView;

  // Delay each module until its painting is decoded and visible. Leave
  // the painting in place when the browser can't load or render the effect.
  for (const item of animatedScenes) {
    const visible = item.panel.matches(".is-active, .is-transitioning-in");
    const phase = !paused && visible ? item.scene.dataset.dayPhase : null;
    if (phase && !item.motion) {
      item.motion = import(item.canvas.dataset.motion)
        .then(module => module.createMotion(item.canvas))
        .catch(() => null);
    }
    item.motion?.then(setPhase => setPhase?.(phase));
  }
}

function updatePhasePicker(selected) {
  phasePicker?.querySelectorAll("button").forEach(button => {
    button.setAttribute("aria-pressed", String(button.dataset.phase === selected));
  });
}

function setMotionPaused(paused) {
  motionPaused = paused;
  motionButton.classList.toggle("paused", paused);
  motionButton.setAttribute("aria-label", paused ? "Play animation" : "Pause animation");
  updateMotionState();
}

motionButton.hidden = false;
setMotionPaused(reducedMotion.matches);
motionButton.addEventListener("click", () => setMotionPaused(!motionPaused));

function closePicker() {
  picker.open = false;
  picker.querySelector("summary").focus({ preventScroll: true });
}

// On a phone the menu sits over the painting. Reveal it after a tap,
// but keep keyboard focus inside the controls while arrowing through seasons.
picker.addEventListener("click", event => {
  if (event.detail && event.target.closest("label, button") && matchMedia("(max-width: 760px)").matches) {
    closePicker();
  }
});
document.addEventListener("click", event => {
  if (picker.open && !picker.contains(event.target)) picker.open = false;
});
picker.addEventListener("keydown", event => {
  if (event.key === "Escape" && picker.open) closePicker();
});

const initialSeason = document.documentElement.dataset.season;
const initialSeasonInput = document.querySelector(`#season-${initialSeason}`);
initialSeasonInput.checked = true;
sceneExperience?.classList.add("is-enhanced");
document.querySelectorAll(".season-panel").forEach(panel => {
  panel.classList.toggle("is-active", panel.classList.contains(`season-panel-${initialSeason}`));
});
refreshTime(false, initialPhase);

if (sceneWrap && "IntersectionObserver" in window) {
  const sceneObserver = new IntersectionObserver(([entry]) => {
    sceneInView = entry.isIntersecting;
    updateMotionState();
  }, { rootMargin: "100px 0px", threshold: 0 });
  sceneObserver.observe(sceneWrap);
} else {
  sceneInView = true;
  updateMotionState();
}

seasonInputs.forEach(input => {
  input.addEventListener("change", () => selectSeason(input));
});

phasePicker?.addEventListener("click", event => {
  const button = event.target.closest("button[data-phase]");
  if (!button) return;
  manualPhase = button.dataset.phase === "auto" ? null : button.dataset.phase;
  updatePhasePicker(button.dataset.phase);
  refreshTime();
});

setInterval(() => {
  if (!document.hidden && !seasonBusy) refreshTime();
}, 60000);

reducedMotion.addEventListener?.("change", () => setMotionPaused(reducedMotion.matches));
document.addEventListener("visibilitychange", () => {
  updateMotionState();
  if (!document.hidden && !seasonBusy) refreshTime(sceneInView);
});
