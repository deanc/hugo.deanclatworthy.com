import { createLandscape, glow, sprite } from "./landscape.js";
import { birches, lakeSurface, oval, sealHead, smooth, wildlifeScale } from "./lakeshore.js";

const { sin, cos, PI, random } = Math;

export function createMotion(canvas) {
  return createLandscape(canvas, spring);
}

function spring({ ctx, light, wind, cottage, powder, starlight }) {
  const lake = lakeSurface({ ctx, light, powder, starlight }, { moon: true });
  const gold = glow("#ffd08a", .51);
  const silver = glow("#badaff", .55);
  const moon = sprite(100, 100, c => {
    oval(c, "#fff6dc", 50, 50, 48, 48);
    c.globalCompositeOperation = "destination-out";
    oval(c, "#000000f5", 32, 37, 51, 51);
  });
  const stars = Array.from({ length: 76 }, () => ({
    x: 585 + random() * 370, y: random() * 263, size: .6 + random() * 1.1,
  }));

  function sky(t, { dusk, night }) {
    if (night) {
      for (const { x, y, size } of stars) {
        const fade = Math.min(1, (x - 585) / 42, (955 - x) / 46, (263 - y) / 95);
        light(starlight, x, y, size, size, night * fade * (.64 + .2 * sin(t * 1.4 + y)));
      }
      light(silver, 817, 132, 118, 118, night * .13);
      light(silver, 817, 132, 43, 43, night * .28);
      light(moon, 817, 132, 20, 20, night);
    }
    if (dusk) light(gold, 710, 300, 150, 68, dusk * .21);
  }

  const swim = ringedSeal(ctx, light, powder);
  const forage = bumblebees(ctx);
  const sway = birches(ctx, wind);
  const swallow = new Path2D("M-12 -4 L-4 -1 Q4 -3 6 -1 L9 0 6 1 Q2 3 -4 1 L-12 5 -7 0Z");
  const wing = new Path2D("M3 0 Q1 -9 -12 -15 Q-4 -8 -3 0Z");

  // Brief bursts of wingbeats between glides. Bank into the dip above
  // the islands, with the second bird following a higher line.
  function fly(t, offset, amount) {
    const pass = t % 29 - offset;
    if (pass < 0 || pass > 6) return;
    const u = pass / 6;
    const x = 483 + u * 538;
    const y = 206 - 34 * offset + 66 * sin(PI * u) - 16 * sin(PI * 2 * u + offset);
    const bank = .52 * cos(PI * u) - .24 * cos(PI * 2 * u + offset);
    const flap = smooth(.08, .73, sin(pass * 3.8)) * sin(pass * 31);
    const size = .78 - .21 * offset + .1 * sin(PI * u);
    ctx.save();
    ctx.globalAlpha = amount * .9 * smooth(0, .13, u) * smooth(1, .84, u);
    ctx.translate(x, y);
    ctx.rotate(bank);
    ctx.scale(size, size);
    ctx.fillStyle = "#1c2b3c";
    ctx.fill(swallow);
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.scale(1, side * (bank + .21) + .28 + .84 * flap);
      ctx.fill(wing);
      ctx.restore();
    }
    ctx.restore();
  }

  return {
    arcs: [],
    draw(t, dt, weights) {
      const { dawn, day, dusk, night } = weights;
      sky(t, weights);
      if (night < 1) {
        fly(t, 0, 1 - night);
        fly(t, .93, 1 - night);
      }
      lake(t, weights);
      swim(t, .73 * dawn + day + .46 * dusk + .09 * night);
      cottage(t, .54 * dawn + .83 * dusk + night, .72 * dawn + .17 * day + .59 * dusk + .7 * night);
      sway(t, weights);
      if (day || dawn) forage(t, day + .45 * dawn);
    },
  };
}

// A low, rounded head breaks the surface first. The back rolls up last
// on a dive. Clip the two independently at the same moving waterline.
function ringedSeal(ctx, light, powder) {
  const head = sealHead();
  const back = sprite(108, 36, c => {
    c.scale(2, 2);
    oval(c, "#354556", 27, 12, 26, 10);
    oval(c, "#677779", 26, 9, 22, 6);
    c.strokeStyle = "#b5bcb1";
    for (let i = 0; i < 6; i++) {
      c.beginPath();
      c.ellipse(11 + i * 6, 7 + sin(i * 4) * 2, 2.8, 1.6, cos(i) * .5, 0, PI * 2);
      c.stroke();
    }
  });
  // Keep the silhouette opaque against sunset, shading the wet fur
  // towards the cool colour of the lake as daylight fades.
  function shade(tile) {
    return sprite(tile.width, tile.height, c => {
      c.drawImage(tile, 0, 0);
      c.globalCompositeOperation = "source-in";
      c.fillStyle = "#07162b";
      c.fillRect(0, 0, tile.width, tile.height);
    });
  }
  const darkHead = shade(head);
  const darkBack = shade(back);
  const distance = s => 18 * s + 10 * sin(s * .57);

  return (t, daylight) => {
    const cycle = (t + 2.8) % 42;
    const s = cycle % 21;
    if (s > 18) return;
    const near = cycle < 21;
    const direction = near ? 1 : -1;
    const x = (near ? 620 : 861) + direction * distance(s);
    const y = (near ? 444 : 372) + 6 * sin(s * .4);
    const size = wildlifeScale(y);
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(direction * size, size);

    // Every stroke leaves a widening ring at its original position.
    for (let i = 0; i <= 16; i++) {
      const born = i * .8;
      const age = s - born;
      if (age <= 0 || age > 5) continue;
      const dx = (distance(born) - distance(s)) / size;
      const dy = 6 * (sin(born * .4) - sin(s * .4)) / size;
      const r = 5 + 13 * age;
      const alpha = (.14 + daylight * .55) * (1 - age / 5) ** 2;
      ctx.globalAlpha = alpha;
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = "#dcf4ff";
      ctx.beginPath();
      ctx.ellipse(dx, dy, r, r * .19, 0, .28, 2 * PI - .35);
      ctx.stroke();
    }
    const lift = smooth(0, 1.3, s) * smooth(12.8, 11.5, s);
    const roll = smooth(.75, 2.2, s) * smooth(13.45, 12.62, s);
    if (lift || roll) {
      const bob = .96 * sin(3.2 * t) + .5 * sin(5.1 * t);
      const look = smooth(4, 5, s) * smooth(7, 6, s);
      const dip = smooth(11.45, 12.7, s);
      const height = lift * (15 + bob + 4 * look);
      const arch = roll * (6.2 + 1.6 * sin(2 * t) + 6 * dip);
      ctx.globalAlpha = .17 + .32 * daylight;
      oval(ctx, "#061e34", -14, 1, 21 * roll + 13 * lift, 2.4);
      oval(ctx, "#162a3b", 1, 2 + bob, 10 * lift, .26 * height);
      ctx.save();
      ctx.beginPath();
      ctx.rect(-70, -30, 106, 30);
      ctx.clip();
      ctx.globalAlpha = 1;
      ctx.drawImage(darkBack, -54, -arch, 54, 18);
      ctx.globalAlpha = daylight;
      ctx.drawImage(back, -54, -arch, 54, 18);
      ctx.translate(0, -height);
      ctx.rotate(-.16 * look + .46 * dip * lift);
      ctx.globalAlpha = 1;
      ctx.drawImage(darkHead, -14, 0, 28, 24);
      ctx.globalAlpha = daylight;
      ctx.drawImage(head, -14, 0, 28, 24);
      ctx.restore();
      light(powder, -12, .5, 38, 1.3, daylight * .58 * roll);
      light(powder, 10, .4, 11, 1.8, daylight * .94 * lift);
    }
    ctx.restore();
  };
}

function bumblebees(ctx) {
  const body = sprite(100, 64, c => {
    c.scale(3, 3);
    oval(c, "#231e1a", 14, 11, 11.6, 6, -.22);
    oval(c, "#eae0ba", 6.8, 12.5, 3.3, 3.7);
    oval(c, "#e9ab2c", 12.3, 11.2, 2.7, 5.7, -.24);
    oval(c, "#362c1c", 18.5, 9.5, 6.7, 6.1);
    oval(c, "#ffc441", 21, 9.1, 2.1, 5.4, -.15);
    oval(c, "#201d19", 25, 10, 4.2, 4.4);
    oval(c, "#e5ded2", 26, 8.4, .75, .75);
    c.strokeStyle = "#22190c";
    c.lineWidth = 1.1;
    c.stroke(new Path2D("M26 8 Q27 2 32 4 M24 7 Q24 3 28 1 M14 13 L10 17 5 18 M17 13 L15 18 12 20 M21 12 L23 17 27 18"));
    oval(c, "#ed9821", 13, 17, 1.8, 1.5);
  });
  const wing = new Path2D("M0 0 C-9 -3 -20 -6 -18 -12 C-16 -19 -4 -10 0 0Z");
  // Coordinates are centres of painted daisies and dandelions.
  const west = [[244,889], [351,766], [465,838], [368,916], [185,818], [318,702]];
  const east = [[1119,872], [1317,862], [1451,812], [1340,745], [1171,845], [1085,941]];

  function visit(flowers, time, size, alpha) {
    const index = Math.floor(time) % flowers.length;
    const [x0, y0] = flowers[index];
    const [x1, y1] = flowers[(index + 1) % flowers.length];
    const u = time % 1;
    const travel = smooth(.18, .83, u);
    const flight = smooth(.14, .28, u) * smooth(.93, .78, u);
    const lift = sin(PI * smooth(.16, .95, u));
    const turn = smooth(.06, .23, u);
    const last = Math.sign(x0 - flowers[(index + flowers.length - 1) % flowers.length][0]);
    const facing = last + (Math.sign(x1 - x0) - last) * turn;
    const x = x0 + (x1 - x0) * travel + flight * (10 * sin(time * 21) + 2 * cos(time * 48));
    const y = y0 + (y1 - y0) * travel - (52 + 16 * sin(index * 4)) * lift
      + flight * (7 * sin(28 * time) + 3 * sin(time * 51));
    ctx.save();
    ctx.globalAlpha = alpha * (1 - flight) * .49;
    oval(ctx, "#322806", x, y, 11 * size, 3 * size);
    ctx.translate(x, y - size * 8);
    ctx.scale(size * (facing < 0 ? -1 : 1) * (.56 + .44 * Math.abs(facing)), size);
    ctx.rotate(.32 * (1 - flight) + flight * (.22 * sin(time * 18) - .21 * cos(u * PI)));
    ctx.globalAlpha = alpha;
    ctx.drawImage(body, -16, -10, 33, 21);
    ctx.translate(2, -4);
    ctx.rotate(-.63 + flight * (.88 + .23 * cos(time * 133)));
    ctx.fillStyle = "#ebf6f7";
    ctx.strokeStyle = "#485658";
    ctx.lineWidth = .85;
    ctx.globalAlpha = alpha * (.68 - flight * .22);
    ctx.fill(wing);
    ctx.stroke(wing);
    if (flight) {
      // A translucent sweep reads as a fast wingbeat even at 30 fps.
      ctx.rotate(-.62 * flight);
      ctx.globalAlpha = alpha * flight * .32;
      ctx.fill(wing);
    }
    ctx.restore();
  }
  return (t, alpha) => {
    visit(west, t / 3.72 + .24, 1.12, alpha);
    visit(east, t / 4.26 + 2.84, .96, alpha);
  };
}
