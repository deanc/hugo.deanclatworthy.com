import { createLandscape, glow } from "./landscape.js";

export function createMotion(canvas) {
  return createLandscape(canvas, winter);
}

function winter({ light, wind, cottage, powder, stars, starlight }) {
  const { sin, cos, PI, random } = Math;
  const mist = glow("#b8cfea", .49);
  const sunrise = glow("#ffcd84", .46);
  const sunset = glow("#ff8395", .45);
  const frost = glow("#fff9e8", .22);

  // Ground mist crosses the distant ice. Its path narrows towards the
  // right-hand headland so it stays behind the foreground trees.
  function twilight(t, dawn, dusk) {
    if (dawn) {
      light(sunrise, 683 + 34 * sin(t * .17), 290, 190, 96, dawn * (.31 + .08 * sin(t * .64)));
    }
    if (dusk) {
      const glow = dusk * (.29 + .06 * sin(t * .48));
      light(sunset, 716, 290, 184, 80, glow);
      light(sunset, 728, 367, 111, 58, glow * .54);
      for (let i = 0; i < 7; i++) {
        const [x, y] = stars[i];
        light(starlight, x, y, 2.8, 2.8, dusk * (.3 + .24 * sin(x + t * 1.7)));
      }
    }
    for (let i = 0; i < 30; i++) {
      const u = (t / 31 + i * .38197) % 1;
      const x = 515 + 350 * u;
      const y = 326 + 6 * (i % 6) + 3 * sin(i + t * .38);
      const density = sin(PI * u) ** 2 * (.18 * dawn + .055 * dusk);
      light(frost, x, y, 61 + 19 * sin(i), 8 + 4 * cos(i + t * .54), density);
    }
  }

  // A glint catches on the ice, snow-covered branches and banks in turn.
  const crystals = [[647,350], [755,363], [803,411], [700,472], [973,483],
    [331,300], [159,558], [461,779], [353,875], [974,655], [1295,798], [1104,741]];

  function daylight(t, day, dawn) {
    for (const [x, y] of crystals) {
      const shine = (.5 + .5 * sin(x + t * (.88 + y % 7 * .09))) ** 28;
      if (shine < .02) continue;
      const intensity = shine * (day + dawn * .58);
      light(frost, x, y, 18, 18, intensity);
      light(powder, x, y, 13, 1.9, intensity);
      light(powder, x, y, 1.7, 9, intensity);
    }

    // Powder lifts from the snow on a bough, then falls and disperses.
    if (!day) return;
    for (const [x, y, offset] of [[167,313,3], [968,603,10], [1335,522,17]]) {
      const age = (t + offset) % 21;
      if (age >= 4) continue;
      for (let i = 0; i < 24; i++) {
        const a = age - i / 25;
        if (a < 0 || a > 3) continue;
        const dx = a * (22 + 15 * sin(i)) + 11 * sin(2 * i);
        const dy = a * a * (10 + 5 * cos(i)) - 6 * a;
        const r = 3 + 7 * a;
        light(powder, x + dx, y + dy, r, r, day * .27 * sin(PI * a / 3) * (1 - a / 3));
      }
    }
  }

  const snow = Array.from({ length: 270 }, () => ({
    x: random() * 1576 - 20, y: random() * 1064 - 20,
    depth: random() ** 3, angle: random() * 2 * PI, speed: .75 + random() * .5,
  }));

  function snowfall(t, dt, brightness) {
    const breeze = wind(t);
    for (const flake of snow) {
      const { depth, speed, angle } = flake;
      const sway = t * speed + angle;
      flake.x += dt * (breeze + 13 * sin(sway) + 6 * cos(sway * 2.3)) * (.6 + depth * 2);
      flake.y += dt * ((29 + 94 * depth) * speed + 7 * sin(sway * 1.7));
      if (flake.y > 1044) {
        flake.y -= 1064;
        flake.x = random() * 1576 - 20;
      }
      if (flake.x > 1556) flake.x -= 1576;
      if (flake.x < -20) flake.x += 1576;
      const near = depth > .82;
      const radius = 1.15 + 3.2 * depth + (near ? 5 * depth : 0);
      const alpha = near ? .26 + brightness * .24 : .48 + depth * .45 + brightness * .3;
      const r = radius * (1 + brightness * .45);
      light(near && brightness < .5 ? mist : powder, flake.x, flake.y, r, r * (1 + .21 * cos(sway)),
        alpha * (.78 + .22 * sin(3 * sway)));
    }
  }

  return {
    arcs: [
      [4, 488, 243, 196, 60, 1, 120, .1],
      [0, 590, 185, 183, 107, 17, 211, .15],
      [9, 756, 288, 256, -155, 21, 197, .19],
    ],
    draw(time, dt, { dawn, day, dusk, night }) {
      if (dawn || dusk) twilight(time, dawn, dusk);
      if (day || dawn) daylight(time, day, dawn);
      cottage(time, .38 * dawn + .12 * day + .92 * dusk + night);
      snowfall(time, dt, .63 * dawn + day + .24 * dusk);
    },
  };
}
