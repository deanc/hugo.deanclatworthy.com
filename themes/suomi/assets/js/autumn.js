import { createLandscape, glow, sprite } from "./landscape.js";

const { sin, cos, PI, random } = Math;

export function createMotion(canvas) {
  return createLandscape(canvas, autumn);
}

// Cache the serrated outline, midrib and veins at several autumn colours.
function birchLeaf(highlight, shadow) {
  return sprite(64, 80, c => {
    const blade = new Path2D("M32 2 Q38 15 46 16 L45 20 53 24 51 27 59 34 56 36 61 43 57 45 Q56 59 33 63 Q11 62 7 47 L3 43 8 37 5 34 13 27 11 24 19 20 18 16 Q27 13 32 2Z");
    const fill = c.createLinearGradient(9, 18, 54, 53);
    fill.addColorStop(0, highlight);
    fill.addColorStop(1, shadow);
    c.fillStyle = fill;
    c.fill(blade);
    c.strokeStyle = "#52240fc9";
    c.lineWidth = 2;
    c.stroke(blade);
    c.stroke(new Path2D("M30 78 Q36 58 32 9 M33 53 Q23 41 9 38 M33 53 Q45 41 56 38 M33 38 18 25 M33 38 47 24"));
  });
}

function autumn({ ctx, light, wind, cottage }) {
  const haze = glow("#fff0d6", .52);
  const sunset = glow("#ff994e", .46);
  const moonlight = glow("#76e6ce", .62);
  const sky = glow("#caedff", .62);
  const gold = glow("#ffe398", .58);
  const leaves = [
    birchLeaf("#ffda52", "#b2510b"),
    birchLeaf("#f78d27", "#8d2916"),
    birchLeaf("#ffba22", "#b05117"),
  ];
  const shaded = birchLeaf("#a57835", "#432519");

  // Start at the painted crowns. Nearer leaves fall faster and show more
  // of their curled edges as they turn. Only respawn a leaf after it fades.
  const branches = [[133,32], [316,71], [478,173], [521,28], [1012,61],
    [1073,133], [1196,53], [1382,101], [1490,42], [532,152], [996,49]];

  function newLeaf(i, initial) {
    const [x, y] = branches[i % branches.length];
    const size = i % 4 === 0 ? 1 + .26 * random() : .4 + .54 * random();
    const fall = 480 + 330 * size;
    const distance = initial ? random() * fall : 0;
    const draft = x > 900 ? -19 : 3;
    return {
      x: x + random() * 88 - 44 + distance * (draft + 10) / 60, y: y + distance,
      size, draft, remaining: fall - distance, fall,
      turn: random() * 2 * PI, rate: 1.25 + 1.5 * random(),
      tile: leaves[i % leaves.length],
    };
  }
  const falling = Array.from({ length: branches.length * 2 }, (_, i) => newLeaf(i, true));

  function canopy(t, dt, brightness) {
    const drift = wind(t);
    for (let i = 0; i < falling.length; i++) {
      const leaf = falling[i];
      const { size, rate } = leaf;
      leaf.turn += dt * rate;
      const roll = leaf.turn + .5 * sin(leaf.turn * 1.6);
      const flutter = sin(roll);
      const descent = dt * (26 + 51 * size) * (1 + .44 * cos(roll * 2));
      leaf.x += dt * (leaf.draft + drift * (.5 + size * .5) + 56 * flutter + 14 * sin(t + i));
      leaf.y += descent;
      leaf.remaining -= descent;
      if (leaf.remaining <= 0 || leaf.x > 1560) {
        falling[i] = newLeaf(i, false);
        continue;
      }

      const fade = Math.min(1, leaf.remaining / 95, (leaf.fall - leaf.remaining) / 38);
      const tilt = flutter * 1.15 + .48 * sin(t * .93 + i);
      const face = cos(roll * 1.32 + i);
      ctx.save();
      ctx.translate(leaf.x, leaf.y);
      ctx.rotate(tilt);
      ctx.scale(size * face, size * (.84 + .16 * flutter));
      ctx.globalAlpha = fade * Math.min(1, .5 + size * .5);
      ctx.drawImage(shaded, -16, -20, 32, 40);
      ctx.globalAlpha *= brightness * (.8 + .2 * face);
      ctx.drawImage(leaf.tile, -16, -20, 32, 40);
      ctx.restore();
    }
  }

  // The far shore sits at y=310. Short streaks near the horizon broaden
  // towards the viewer. Keep them inside the two headlands and the pines.
  const water = new Path2D("M425 320 L910 314 865 352 1154 405 1154 553 1020 596 971 525 930 428 883 550 683 496 580 462 526 406 425 351Z");
  const ripples = Array.from({ length: 300 }, () => {
    const depth = random() ** 1.7;
    return {
      x: 455 + random() * 680, y: 318 + 267 * depth,
      width: (5 + random() * 13) * (.54 + depth),
      speed: 1.3 + random() * 1.4, offset: random() * 2 * PI,
    };
  });

  function lake(t, { dawn, day, dusk, night }) {
    if (dawn) {
      light(haze, 643, 290, 181, 91, dawn * (.25 + .07 * sin(.56 * t)));
      for (let i = 0; i < 32; i++) {
        const u = (t / 38 + i * .38197) % 1;
        const y = 321 + (i % 7) * 7 + 4 * sin(t * .41 + i);
        light(haze, 452 + 479 * u, y, 85 + 30 * sin(i), 13 + 6 * cos(i + t * .35),
          dawn * .25 * sin(PI * u) ** 2);
      }
    }
    if (dusk) light(sunset, 827, 300, 127, 51, dusk * (.29 + .08 * sin(.64 * t)));

    ctx.save();
    ctx.clip(water);
    for (const wave of ripples) {
      const angle = t * wave.speed + wave.offset;
      const crest = (.5 + .5 * cos(angle)) ** 4;
      if (crest < .03) continue;
      const x = wave.x + 5 * sin(angle * .5);
      const y = wave.y + 1.5 * sin(angle);
      const w = wave.width * (.72 + .48 * crest);
      const h = 1.1 + (y - 310) * .004;
      light(sky, x, y, w, h, crest * (.29 * day + .09 * dawn + .055 * dusk + .04 * night));
      if (dusk) {
        const sun = Math.exp(-(((x - 825 - (y - 310) * .43) / 75) ** 2 + ((y - 351) / 95) ** 2));
        light(gold, x, y, w, h, crest * dusk * sun * .85);
      }
      if (night) {
        const green = Math.exp(-(((x - 705 - 23 * sin(t * .37)) / 84) ** 2 + ((y - 360) / 139) ** 2));
        light(moonlight, x, y, w, h, crest * night * green * .5);
      }
    }
    ctx.restore();
  }

  // A loose V of distant birds with staggered wingbeats and short glides.
  const flock = [[0,0], [24,-10], [34,12], [48,-21], [61,25], [76,-29], [98,-38]];
  let flightTime = 0;
  function migration(t, amount) {
    const pass = (t + 3) % 39;
    if (pass > 16) return;
    ctx.save();
    ctx.strokeStyle = "#382d35";
    ctx.lineWidth = 1.65;
    ctx.lineCap = "round";
    for (const [dx, dy] of flock) {
      const x = 983 - pass * 42 + dx;
      if (x < 490 || x > 950) continue;
      const y = 237 + dy + 6 * sin(t * .65 + dx * .025);
      const flap = sin(t * 11 + dx) * (2.7 + 2.4 * cos(.92 * t + dx));
      ctx.globalAlpha = amount * .83 * Math.min(1, (950 - x) / 56, (x - 490) / 58);
      ctx.beginPath();
      ctx.moveTo(x - 9, y - 2 + flap);
      ctx.quadraticCurveTo(x - 3, y - 3, x, y + 1);
      ctx.quadraticCurveTo(x + 4, y - 4, x + 10, y - 3 + flap);
      ctx.stroke();
    }
    ctx.restore();
  }

  return {
    // The autumn aurora curves up from a low fold above the central island.
    arcs: [
      [6, 481, 270, 286, 13, 5, 96, .07],
      [0, 644, 175, 121, 106, 8, 177, .084],
      [9, 744, 284, 256, -114, 9, 149, .115],
    ],
    draw(t, dt, weights) {
      const { dawn, day, dusk, night } = weights;
      lake(t, weights);
      if (dawn || dusk) {
        flightTime += dt;
        migration(flightTime, dawn + dusk);
      } else {
        flightTime = 0;
      }
      cottage(t, .51 * dawn + .86 * dusk + night, .72 * dawn + .24 * day + .74 * dusk + .88 * night);
      canopy(t, dt, .57 * dawn + day + .48 * dusk + .04 * night);
    },
  };
}
