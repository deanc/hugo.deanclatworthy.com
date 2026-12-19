import { createLandscape, glow, sprite } from "./landscape.js";
import { birches, lakeSurface, oval, sealHead, smooth, wildlifeScale } from "./lakeshore.js";

const { sin, cos, PI, abs } = Math;

export function createMotion(canvas) {
  return createLandscape(canvas, summer);
}

function summer(scene) {
  const { ctx, light, cottage, wind } = scene;
  const lake = lakeSurface(scene);
  const canopy = birches(ctx, wind, { summer: true });
  const reeds = new Path2D("M0 0 Q-3 -38 5 -72 Q0 -42 4 0Z");
  const glide = swan(ctx);
  const bask = seal(ctx);
  const flutter = butterflies(ctx);
  const mist = glow("#ffdfbf");
  const sunset = glow("#ffab4b");
  const luminous = glow("#d5ff78", .18);
  const grass = [[163,772], [303,875], [448,914], [522,849], [752,913],
    [990,853], [1088,923], [1170,803], [1297,869], [1434,795]];

  // Separate filaments drift at slightly different speeds above the lake.
  const cloud = sprite(440, 88, c => {
    const tuft = glow("#fffdf8", .59);
    for (let i = 0; i < 36; i++) {
      const u = i / 35;
      const x = 70 + 300 * u;
      const y = 44 + 12 * sin(u * 6) + 10 * cos(i * 2.4);
      const h = 6 + 13 * sin(PI * u) ** 2;
      c.globalAlpha = .44 * (.64 + .36 * cos(i));
      c.drawImage(tuft, x - 65, y - h, 130, 2 * h);
    }
  });

  function sky(t, { dawn, day, dusk, night }) {
    for (let i = 0; i < 3; i++) {
      const u = (t / (87 + i * 19) + .32 * i + .18) % 1;
      const strength = .35 * day + .12 * dawn + .09 * dusk + .03 * night;
      light(cloud, 501 + u * 535, 82 + 66 * i - u * 33, 161 - i * 19, 34 - i * 6,
        strength * sin(PI * u) ** 3);
    }
    if (dawn) light(mist, 667, 306, 215, 83, dawn * .25);
    if (dusk) light(sunset, 716, 304, 171, 75, dusk * .32);
  }

  function shoreline(t, { dawn, day, dusk }) {
    ctx.save();
    ctx.globalAlpha = .94;
    ctx.fillStyle = `rgb(${9 + 119 * day + 48 * dawn + 96 * dusk} ${33 + 127 * day + 64 * dawn + 65 * dusk} ${46 - 25 * day - 19 * dusk})`;
    for (const [x, y] of [[818, 649], [1101, 693]]) {
      const gust = wind(t - x / 340) * .0028;
      for (let i = -4; i <= 4; i++) {
        ctx.save();
        ctx.translate(x + 4 * i, y);
        ctx.rotate(.077 * i + gust + .036 * sin(3.1 * t + x + i * 1.6));
        ctx.scale(.81, .94 + .18 * cos(4 * i + x));
        ctx.fill(reeds);
        ctx.restore();
      }
    }
    ctx.restore();
  }

  return {
    arcs: [],
    draw(t, dt, weights) {
      const { dawn, day, dusk, night } = weights;
      sky(t, weights);
      lake(t, weights);
      shoreline(t, weights);
      glide(t, weights);
      bask(t, day + .54 * dawn + .6 * dusk + .09 * night);
      cottage(t, night * .82, dawn * .27 + dusk * .24 + night * .5);
      canopy(t, weights);
      if (day || dawn || dusk) flutter(t, 1 - night, .49 * dawn + .56 * dusk);
      // Glow-worms stay low on the stems. Each light waxes independently.
      if (night) {
        for (const [x, y] of grass) {
          const intensity = night * (.5 + .5 * sin(x + t * (.51 + .19 * sin(y)))) ** 3;
          light(luminous, x, y, 16, 15, .62 * intensity);
          light(luminous, x, y, 4, 4, intensity);
        }
      }
    },
  };
}

function swan(ctx) {
  // Paint once per frame, then sample the same pose for the reflection.
  const bird = sprite(224, 112, c => c.scale(2, 2));
  const c = bird.getContext("2d");
  const bill = new Path2D("M1 -2 L10 1 Q10 3 2 2Z");
  const feathers = new Path2D("M-21 -10 Q-10 -7 -4 -12 Q7 -14 12 -5 Q-8 1 -21 -10Z");

  function pose(t, side, dip, { dawn, day, dusk, night }) {
    c.clearRect(0, 0, 112, 56);
    c.save();
    c.translate(56, 56);
    const white = `rgb(${254 * day + 229 * dawn + 255 * dusk + 115 * night}
      ${252 * day + 231 * dawn + 221 * dusk + 148 * night}
      ${232 * day + 243 * dawn + 186 * dusk + 195 * night})`;
    const r = 11 + 8 * abs(side);
    const bob = sin(t * 2.6) * .75;
    oval(c, white, 0, -4 + bob, r, 9.5);
    c.save();
    c.translate(0, bob);
    c.scale(side, 1);
    c.fillStyle = "#49567752";
    c.fill(feathers);
    c.strokeStyle = "#ffffff75";
    c.stroke(feathers);
    c.restore();

    // The bill follows an arc down to the surface as the neck uncurls.
    const tilt = 1.57 * dip;
    const hx = side * (16 + 24 * sin(tilt) + 1.6 * sin(t * .81));
    const hy = -5 - 30 * cos(tilt) + bob;
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(11 * side, -6);
    c.bezierCurveTo(22 * side, -13 - 9 * dip, hx - 10 * side, hy - 4 * dip, hx, hy);
    c.strokeStyle = "#30445d66";
    c.lineWidth = 6.5;
    c.stroke();
    c.strokeStyle = white;
    c.lineWidth = 5;
    c.stroke();
    c.translate(hx, hy);
    c.rotate(side * (.14 + .89 * dip));
    oval(c, white, 0, 0, 5, 4);
    c.scale(side, 1);
    c.fillStyle = `rgb(${237 - 124 * night} ${170 - 73 * night} ${48 + 18 * night})`;
    c.fill(bill);
    oval(c, "#182433", 8.6, 1.4, 2.4, 1.08, .11);
    oval(c, "#131e27", 1, -1.15, .95, .95);
    c.restore();
  }

  function ripple(x, y, r, opacity) {
    ctx.globalAlpha = opacity;
    ctx.beginPath();
    ctx.ellipse(x, y, r, .17 * r, 0, 0, PI * 2);
    ctx.stroke();
  }

  // A continuous circuit, with perspective and a slower turn at each end.
  const course = t => t * PI / 36 - .45 + .009 * sin(2.2 * t);
  return (t, weights) => {
    const angle = course(t);
    const side = Math.tanh(4 * cos(angle));
    const x = 752 + 151 * sin(angle);
    const y = 398 + 34 * cos(angle);
    const size = wildlifeScale(y);
    const age = (t + 13) % 36;
    const dip = smooth(15.7, 17, age) * smooth(19.2, 17.9, age);
    const strength = 1 - .63 * weights.night;
    pose(t, side, dip, weights);
    ctx.save();
    ctx.strokeStyle = "#d5f3ff";
    ctx.lineWidth = .8;
    for (let i = 0; i < 11; i++) {
      const elapsed = (t + .6 * i) % 6.6;
      const a = course(t - elapsed);
      const wakeY = 398 + 34 * cos(a);
      ripple(752 + 151 * sin(a), wakeY, (17 + elapsed * 8) * wildlifeScale(wakeY),
        .55 * strength * smooth(0, .38, elapsed) * (1 - elapsed / 6.6) ** 2);
    }
    if (age > 16.7 && age < 20.7) {
      const a = course(t - age + 16.7);
      const dipY = 398 + 34 * cos(a);
      const dipSize = wildlifeScale(dipY);
      ripple(752 + 151 * sin(a) + 45 * Math.tanh(4 * cos(a)) * dipSize, dipY,
        (age - 16.7) * 14 * dipSize, strength * .65 * (1 - (age - 16.7) / 4));
    }
    ctx.translate(x, y);
    ctx.scale(size, size);
    ctx.globalAlpha = .48;
    oval(ctx, "#123452", 0, 0, 21, 2);
    // Offset narrow strips as wave crests pass through the inverted bird.
    ctx.save();
    ctx.scale(1, -.76);
    for (let i = 0; i < 14; i++) {
      const shimmer = sin(3.2 * t + i * 1.48);
      ctx.globalAlpha = (.4 - i * .02) * (.77 + .23 * shimmer);
      ctx.drawImage(bird, 0, 106 - 6 * i, 224, 6, -56 + (1 + i * .34) * shimmer, -3 * (i + 1), 112, 2.6);
    }
    ctx.restore();
    ctx.globalAlpha = 1;
    ctx.drawImage(bird, -56, -56, 112, 56);
    ctx.restore();
  };
}

// A hauled-out seal rests on the long rock on the far shore.
function seal(ctx) {
  const head = sealHead();
  const body = sprite(132, 60, c => {
    c.scale(2, 2);
    c.fillStyle = "#35444c";
    c.fill(new Path2D("M20 17 Q10 15 1 24 L13 23 5 27 Q14 28 24 22Z"));
    const coat = c.createLinearGradient(0, 3, 0, 25);
    coat.addColorStop(0, "#acafa3");
    coat.addColorStop(.58, "#687779");
    coat.addColorStop(1, "#364650");
    oval(c, coat, 36, 15, 23, 10.4, -.1);
    c.strokeStyle = "#2c3944";
    c.stroke();
    c.strokeStyle = "#d1d1b7a3";
    for (let i = 0; i < 8; i++) {
      c.beginPath();
      c.ellipse(22 + i * 4, 14 + sin(i * 4) * 4, 3.2, 2.1, -.4 * sin(i), 0, 2 * PI);
      c.stroke();
    }
    oval(c, "#425359", 47, 22, 8, 3.1, .61);
  });
  const fur = sprite(160, 80, c => c.scale(2, 2));
  const c = fur.getContext("2d");
  return (t, daylight) => {
    const age = (t + 3) % 18;
    const alert = smooth(4, 6, age) * smooth(10, 8, age);
    const breath = .6 * sin(t * 1.53);
    c.clearRect(0, 0, 80, 40);
    c.drawImage(body, 0, 7 - breath, 66, 30 + breath);
    c.save();
    c.translate(51, 26 - 5 * alert - breath);
    c.rotate(.16 - .44 * alert + .045 * sin(t * 2));
    c.drawImage(head, -7, -16, 28, 24);
    c.restore();
    c.save();
    c.globalCompositeOperation = "source-atop";
    c.globalAlpha = Math.max(0, 1 - daylight);
    c.fillStyle = "#07162b";
    c.fillRect(0, 0, 80, 40);
    c.restore();

    ctx.save();
    // Scale around the contact point so the seal stays on the rock.
    ctx.translate(1071, 352);
    const size = wildlifeScale(352);
    ctx.scale(size, size);
    ctx.globalAlpha = .57;
    oval(ctx, "#111f2e", 0, 0, 34, 4.4, -.07);
    ctx.globalAlpha = 1;
    ctx.drawImage(fur, -37, -32, 80, 40);
    ctx.restore();
  };
}

// A single forewing and hindwing with a dark margin, veins and pale spots.
// The opposite side is mirrored at the thorax when the butterfly banks.
function wing(color, edge, spot) {
  return sprite(48, 64, c => {
    c.scale(2, 2);
    c.translate(1, 33);
    c.lineWidth = 1.4;
    c.strokeStyle = edge;
    c.fillStyle = color;
    for (const shape of [
      "M0 -18 C24 -14 15 3 6 -4 Q2 -6 0 -18Z",
      "M0 -15 Q7 -29 18 -31 C23 -31 17 -16 13 -14 Q8 -11 0 -15Z",
    ]) {
      const blade = new Path2D(shape);
      c.fill(blade);
      c.stroke(blade);
    }
    c.lineWidth = .58;
    c.stroke(new Path2D("M0 -15 L17 -28 M4 -18 L16 -21 M0 -17 L11 -6 M6 -11 L12 -11"));
    c.lineWidth = 2.2;
    c.stroke(new Path2D("M11 -28 L16 -24 M14 -18 L16 -16"));
    oval(c, spot, 17, -28, 1.45, 1.45);
    oval(c, edge, 10, -7, 2.15, 2);
    oval(c, spot, 10, -7, 1, 1);
  });
}

function butterflies(ctx) {
  // Each route visits specific flowers in the two foreground banks.
  const routes = [
    { tile: wing("#ff8930", "#372221", "#fff3c2"), period: 5.3, size: 1,
      flowers: [[220,621], [348,788], [240,838], [92,876], [135,690]] },
    { tile: wing("#7ab9fa", "#29355d", "#effaff"), period: 4.65, size: .81,
      flowers: [[1319,738], [1434,846], [1358,787], [1232,873], [1248,724]] },
    { tile: wing("#fff096", "#554226", "#fafadd"), period: 5.9, size: .71,
      flowers: [[1084,911], [852,839], [695,860], [588,906], [806,882]] },
  ];
  const antennae = new Path2D("M0 -4 Q-2 -10 -5 -11 M0 -4 Q2 -10 5 -11");
  const shade = sprite(48, 64, c => {
    c.drawImage(routes[0].tile, 0, 0);
    c.globalCompositeOperation = "source-in";
    c.fillStyle = "#141d36";
    c.fillRect(0, 0, 48, 64);
  });

  return (t, opacity, shadow) => {
    for (const { tile, period, size, flowers } of routes) {
      const time = t / period + period * 1.47;
      const i = Math.floor(time) % flowers.length;
      const [x0, y0] = flowers[i];
      const [x1, y1] = flowers[(i + 1) % flowers.length];
      const u = time % 1;
      const travel = smooth(.19, .94, u);
      const lift = sin(PI * smooth(.14, .96, u));
      const flight = smooth(.14, .27, u) * smooth(.96, .82, u);
      const wave = time * 18 + .59 * sin(7 * time);
      const x = x0 + (x1 - x0) * travel + flight * (19 * sin(wave) + 4 * sin(2.6 * wave));
      const y = y0 + (y1 - y0) * travel - (77 + 22 * cos(i * 4)) * lift
        + flight * (11 * sin(1.48 * wave) + 2.6 * sin(4 * wave));
      const bank = flight * (.53 * cos(wave) + .43 * Math.sign(x1 - x0));
      const beat = .5 + .5 * sin(32 * t + 2.3 * sin(wave) + period);
      const glide = smooth(.44, .9, sin(wave * .73));
      const resting = .62 + .25 * sin(t * 3);
      const spread = resting * (1 - flight) + flight * (.2 + .76 * (beat + (1 - beat) * glide));

      ctx.save();
      ctx.translate(x, y - size * 4);
      ctx.scale(size, size);
      ctx.globalAlpha = opacity;
      ctx.rotate(bank + .18 * sin(wave * .53));
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.scale(side * spread * (1 + side * bank * .26), 1);
        ctx.rotate(side * (.18 - .27 * spread));
        ctx.drawImage(tile, -1, -17, 24, 32);
        if (shadow) {
          ctx.globalAlpha = opacity * shadow;
          ctx.drawImage(shade, -1, -17, 24, 32);
        }
        ctx.restore();
      }
      oval(ctx, "#251d22", 0, 1, 1.5, 7);
      ctx.strokeStyle = "#251d22";
      ctx.lineWidth = .9;
      ctx.stroke(antennae);
      ctx.restore();
    }
  };
}
