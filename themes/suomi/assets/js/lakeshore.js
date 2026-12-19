import { glow, sprite } from "./landscape.js";

const { sin, cos, exp, PI, random } = Math;

// The horizon is at y=310 in both paintings. Compress the perspective
// slightly so distant silhouettes still read on smaller screens.
export function wildlifeScale(waterline) {
  return .13 + (waterline - 310) * .00265;
}

export function smooth(a, b, x) {
  const u = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return u * u * (3 - 2 * u);
}

export function oval(c, color, x, y, rx, ry, angle = 0) {
  c.fillStyle = color;
  c.beginPath();
  c.ellipse(x, y, rx, ry, angle, 0, 2 * PI);
  c.fill();
}

// Spring and summer share the shoreline and tree positions.
export function lakeSurface({ ctx, light, powder, starlight }, { moon = false } = {}) {
  const dawnMist = glow("#fff1da", .52);
  const gold = glow("#ffd08a", .51);
  const silver = moon && glow("#badaff", .55);
  function mist(t, dawn) {
    // Thin mist drifts independently along the two sides of the headland.
    for (let i = 0; i < 32; i++) {
      const u = (t / (36 + i % 5 * 4) + i * .38197) % 1;
      const y = 316 + (i % 6) * 9 + 3 * sin(.51 * t + i);
      light(dawnMist, 451 + 471 * u, y, 93 + 35 * sin(i), 11 + 5 * cos(i + t * .38),
        dawn * .3 * sin(PI * u) ** 2);
    }
  }

  // Trace the shore, reeds and foreground spruce in painting coordinates.
  const water = new Path2D("M407 317 L916 312 881 353 1030 373 1178 397 1178 540 1120 638 1077 630 1053 686 992 694 947 484 932 432 882 557 847 592 796 568 615 510 565 414 528 460 491 374 466 407 435 348 407 380Z");
  const waves = Array.from({ length: 460 }, () => {
    const d = random() ** 1.8;
    return {
      x: 413 + random() * 760, y: 315 + d * 352,
      width: (7 + random() * 15) * (.49 + d), depth: d,
      speed: 1.3 + random() * 1.9, offset: random() * 2 * PI,
    };
  });

  return (t, { dawn, day, dusk, night }) => {
    if (dawn) mist(t, dawn);
    ctx.save();
    ctx.clip(water);
    if (moon && night) light(silver, 817, 350, 73, 220, night * .1);
    for (const { x, y, depth, width, offset, speed } of waves) {
      const angle = speed * t + offset;
      const crest = (.5 + .5 * cos(angle)) ** 4;
      if (crest < .025) continue;
      const px = x + 7 * sin(.5 * angle + depth);
      const py = y + (1 + depth * 2) * sin(angle);
      const w = width * (.64 + .56 * crest);
      const h = 1.15 + depth * 1.6;
      light(starlight, px, py, w, h, crest * (.39 * day + .16 * dawn + .09 * dusk + (moon ? .05 : .13) * night));

      // Break up the reflection into narrow, travelling bands of light.
      const band = px + 13 * sin(y * .091 + t * .84);
      if (moon && night) {
        const path = exp(-(((band - 817) / (27 + 74 * depth)) ** 2 + depth * 2.4));
        light(silver, px, py, w, h, night * crest * path * .85);
      }
      if (dawn || dusk) {
        const path = exp(-(((band - 707) / 117) ** 2 + depth * 5));
        light(gold, px, py, w, h, (dawn * .58 + dusk * .88) * crest * path);
      }
      if (day && crest > .8) {
        const flash = day * (crest - .8) * 4 * (.5 + .5 * sin(t + offset + y)) ** 4;
        light(powder, px, py, w * .46, 1.6, flash);
        light(powder, px, py, 1.1, 4, flash * .52);
      }
    }
    ctx.restore();
  };
}

export function sealHead() {
  return sprite(84, 72, c => {
    c.scale(3, 3);
    const fur = c.createLinearGradient(10, 2, 14, 21);
    fur.addColorStop(0, "#adb2ac");
    fur.addColorStop(.38, "#687271");
    fur.addColorStop(1, "#222e3b");
    const profile = new Path2D("M1 22 Q2 16 4 10 C6 0 17 0 20 8 L24 10 Q28 15 21 17 L18 22Z");
    c.fillStyle = fur;
    c.fill(profile);
    c.strokeStyle = "#263440";
    c.stroke(profile);
    oval(c, "#bbc0b5", 20, 13, 4.8, 3.2);
    oval(c, "#14202a", 23.8, 10.7, 1.8, 1.3);
    oval(c, "#071522", 16, 8.6, 1.7, 1.8);
    oval(c, "#ffffff", 16.4, 8, .55, .55);
    c.lineWidth = .55;
    c.strokeStyle = "#f5f0d9";
    c.stroke(new Path2D("M21 13 L27 12 M21 14 L27 16 M21 14 L25 17"));
  });
}

// Extend the outermost painted twigs. Small rotations accumulate along
// each shoot, so the tip moves furthest and the attachment stays fixed.
export function birches(ctx, wind, { summer = false } = {}) {
  const shoots = [
    [495, 24, .26, .92], [470, 154, .79, .84], [514, 149, .63, .73],
    [329, 112, 1.29, .6], [1027, 45, 2.44, .85], [1089, 126, 2.1, .84],
    [1141, 150, 1.62, .68], [1447, 118, 2.12, .87],
  ];
  const blade = new Path2D("M0 0 Q-8 -7 0 -15 Q8 -8 0 0Z");
  const vein = new Path2D("M0 1 L0 -10");
  return (t, { day, dawn, dusk }) => {
    const sun = day + .76 * dawn + .37 * dusk;
    const green = summer
      ? `rgb(${9 + day * 95 + dawn * 37 + dusk * 105} ${36 + day * 119 + dawn * 48 + dusk * 62} ${51 - sun * 32})`
      : `rgb(${23 + sun * 154 + dawn * 38} ${46 + sun * 174} ${47 + sun * 10})`;
    const shadow = `rgb(${11 + sun * 54} ${23 + sun * 64} ${32 - sun * 9})`;
    ctx.save();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = shadow;
    ctx.fillStyle = green;
    for (const [x, y, angle, scale] of shoots) {
      const time = t - x / 340;
      const gust = wind(time) * .0032 + .045 * sin(2.6 * time + y);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.scale(scale, scale);
      for (let i = 0; i < 5; i++) {
        ctx.rotate(.035 * cos(angle) - .55 * gust * sin(angle) + .022 * sin(3 * time - i));
        ctx.lineWidth = 1.45 - .15 * i;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(13, 0);
        ctx.stroke();
        ctx.translate(13, 0);
        ctx.save();
        const turn = sin(time * 4.1 + i * 1.7 + y);
        ctx.rotate(1.57 + (i % 2 ? .94 : -.94) + .25 * turn + gust);
        ctx.scale((summer ? 1.36 : .96) + .24 * turn, (summer ? 1.16 : 1) - i * .056);
        ctx.fill(blade);
        ctx.lineWidth = 1;
        ctx.stroke(blade);
        ctx.lineWidth = .58;
        ctx.stroke(vein);
        ctx.restore();
      }
      ctx.restore();
    }
    ctx.restore();
  };
}
