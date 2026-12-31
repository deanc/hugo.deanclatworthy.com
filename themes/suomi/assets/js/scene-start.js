import { imageBase, imageSizes } from "@params";

const HELSINKI = { latitude: 60.1699, longitude: 24.9384 };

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
  return `${stem}-840.${format} 840w, ${stem}-1100.${format} 1100w, ${stem}.${format} 1536w`;
}

function sceneStem(season, phase) {
  const light = phase === "day" ? "" : `-${phase}`;
  return `${imageBase}finland-${season}-scene${light}-wide`;
}

const root = document.documentElement;
const initialPhase = currentDayPhase();
root.dataset.dayPhase = initialPhase;
window.suomiScene = { currentDayPhase, initialPhase, responsiveSrcset, sceneStem };

// Start the one image that matches the saved season and Helsinki light.
const preload = document.createElement("link");
preload.rel = "preload";
preload.as = "image";
preload.type = "image/avif";
preload.setAttribute("fetchpriority", "high");
preload.setAttribute("imagesizes", imageSizes);
preload.setAttribute("imagesrcset", responsiveSrcset(sceneStem(root.dataset.season, initialPhase), "avif"));
document.head.append(preload);
