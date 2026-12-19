const HELSINKI = { latitude: 60.1699, longitude: 24.9384 };
const SEASON_PREFERENCE_KEY = "suomi-season";
const SEASON_PREFERENCE_TTL = 24 * 60 * 60 * 1000;
const seasonNames = ["winter", "spring", "summer", "autumn"];
const phaseNames = ["dawn", "day", "dusk", "night"];
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const picker = document.querySelector(".scene-picker");
const sceneLabel = picker.querySelector("[data-scene-label]");
const motionButton = document.querySelector(".scene-motion");
const phasePicker = document.querySelector("[data-day-phase-picker]");
const sceneWrap = document.querySelector(".scene-wrap");
const sceneExperience = document.querySelector("[data-season-experience]");
const sceneLoader = document.querySelector("[data-scene-loader]");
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

function storedSeason() {
  try {
    const preference = JSON.parse(localStorage.getItem(SEASON_PREFERENCE_KEY));
    if (seasonNames.includes(preference?.season) && preference.expiresAt > Date.now()) {
      return preference.season;
    }
    localStorage.removeItem(SEASON_PREFERENCE_KEY);
  } catch (_) {
    try { localStorage.removeItem(SEASON_PREFERENCE_KEY); } catch (_) {}
  }
  return null;
}

function storeSeason(season) {
  try {
    localStorage.setItem(SEASON_PREFERENCE_KEY, JSON.stringify({
      season,
      expiresAt: Date.now() + SEASON_PREFERENCE_TTL,
    }));
  } catch (_) {}
}

const helsinkiClock = new Intl.DateTimeFormat("en", {
  timeZone: "Europe/Helsinki",
  year: "numeric",
  month: "numeric",
  day: "numeric",
  hour: "numeric",
  minute: "numeric",
  hourCycle: "h23",
});

const clockParts = (date = new Date()) => Object.fromEntries(
  helsinkiClock.formatToParts(date)
    .filter(({ type }) => type !== "literal")
    .map(({ type, value }) => [type, Number(value)])
);

const normaliseDegrees = value => (value + 360) % 360;
const normaliseMinutes = value => (value + 1440) % 1440;
const radians = degrees => degrees * Math.PI / 180;
const degrees = value => value * 180 / Math.PI;

function solarEventUtc(parts, sunrise) {
  const date = Date.UTC(parts.year, parts.month - 1, parts.day);
  const start = Date.UTC(parts.year, 0, 0);
  const dayOfYear = Math.floor((date - start) / 86400000);
  const longitudeHour = HELSINKI.longitude / 15;
  const approximateTime = dayOfYear + ((sunrise ? 6 : 18) - longitudeHour) / 24;
  const meanAnomaly = .9856 * approximateTime - 3.289;
  const trueLongitude = normaliseDegrees(
    meanAnomaly
    + 1.916 * Math.sin(radians(meanAnomaly))
    + .02 * Math.sin(radians(2 * meanAnomaly))
    + 282.634
  );

  let rightAscension = normaliseDegrees(degrees(Math.atan(.91764 * Math.tan(radians(trueLongitude)))));
  rightAscension += Math.floor(trueLongitude / 90) * 90 - Math.floor(rightAscension / 90) * 90;
  rightAscension /= 15;

  const sinDeclination = .39782 * Math.sin(radians(trueLongitude));
  const cosDeclination = Math.cos(Math.asin(sinDeclination));
  const cosHourAngle = (
    Math.cos(radians(90.833))
    - sinDeclination * Math.sin(radians(HELSINKI.latitude))
  ) / (cosDeclination * Math.cos(radians(HELSINKI.latitude)));

  if (cosHourAngle > 1 || cosHourAngle < -1) return null;

  const hourAngle = (sunrise
    ? 360 - degrees(Math.acos(cosHourAngle))
    : degrees(Math.acos(cosHourAngle))) / 15;
  const localMeanTime = hourAngle + rightAscension - .06571 * approximateTime - 6.622;
  return normaliseMinutes((localMeanTime - longitudeHour) * 60);
}

function currentSeason(parts) {
  const date = parts.month * 100 + parts.day;
  if (date >= 301 && date < 601) return "spring";
  if (date >= 601 && date < 901) return "summer";
  if (date >= 901 && date < 1201) return "autumn";
  return "winter";
}

function currentDayPhase(now = new Date()) {
  const parts = clockParts(now);
  const sunrise = solarEventUtc(parts, true);
  const sunset = solarEventUtc(parts, false);
  if (sunrise === null || sunset === null) return "day";

  const minute = now.getUTCHours() * 60 + now.getUTCMinutes();
  if (minute >= sunrise - 75 && minute < sunrise + 45) return "dawn";
  if (minute >= sunrise + 45 && minute < sunset - 60) return "day";
  if (minute >= sunset - 60 && minute < sunset + 75) return "dusk";
  return "night";
}

function responsiveSrcset(stem, format) {
  return `${stem}-720.${format} 720w, ${stem}-1100.${format} 1100w, ${stem}.${format} 1536w`;
}

function setLayerSource(layer, stack, phase) {
  const source = layer.querySelector("source");
  const image = layer.querySelector("img");
  const stem = stack.dataset[`${phase}Stem`];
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
  const image = setLayerSource(target, stack, phase);
  target.dataset.phase = phase;

  const loaded = await imageIsReady(image);
  if (stack.dataset.transitionToken !== token) return false;
  delete stack.dataset.pendingPhase;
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

async function refreshTime(animate = true) {
  const phase = manualPhase || currentDayPhase();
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
  sceneWrap.setAttribute("aria-busy", String(busy));
  seasonInputs.forEach(input => { input.disabled = busy && !input.checked; });
  phasePicker?.querySelectorAll("button").forEach(button => { button.disabled = busy; });
}

function queueLoader() {
  clearTimeout(loaderTimer);
  loaderTimer = setTimeout(() => { sceneLoader.hidden = false; }, 140);
}

function hideLoader() {
  clearTimeout(loaderTimer);
  sceneLoader.hidden = true;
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
  const needsLoad = targetStack.dataset.phase !== phase;
  const currentSeason = document.documentElement.dataset.season;

  setSceneBusy(true);
  if (needsLoad) queueLoader();

  const loaded = await showPhase(targetStack, phase, false);
  hideLoader();

  if (!loaded) {
    document.querySelector(`#season-${currentSeason}`).checked = true;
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

const nowParts = clockParts();
const automaticSeason = currentSeason(nowParts);
const initialSeason = storedSeason() || automaticSeason;
const initialSeasonInput = document.querySelector(`#season-${initialSeason}`);
document.documentElement.dataset.season = initialSeason;
initialSeasonInput.checked = true;
sceneExperience?.classList.add("is-enhanced");
document.querySelectorAll(".season-panel").forEach(panel => {
  panel.classList.toggle("is-active", panel.classList.contains(`season-panel-${initialSeason}`));
});
refreshTime(false);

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
