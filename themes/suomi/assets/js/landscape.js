export function sprite(width, height, paint) {
  const tile = document.createElement("canvas");
  tile.width = width;
  tile.height = height;
  paint(tile.getContext("2d"));
  return tile;
}

export function glow(color, core = 0.35) {
  return sprite(96, 96, c => {
    const gradient = c.createRadialGradient(48, 48, 0, 48, 48, 48);
    gradient.addColorStop(0, color);
    gradient.addColorStop(core, color + "66");
    gradient.addColorStop(1, color + "00");
    c.fillStyle = gradient;
    c.fillRect(0, 0, 96, 96);
  });
}

// Draw in the painting's 1536 × 1024 coordinate system. The responsive
// picture stays underneath the transparent overlay at every canvas size.
export function createLandscape(canvas, makeWeather) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const { sin, cos, PI } = Math;

  const starlight = glow("#d3faff", .17);
  const fire = glow("#ff8933");
  const reflection = glow("#45ffbe", .5);
  const powder = glow("#ffffff", .67);
  function light(tile, x, y, rx, ry, intensity) {
    ctx.globalAlpha = Math.min(1, intensity);
    ctx.drawImage(tile, x - rx, y - ry, rx * 2, ry * 2);
  }

  // Each strand has a soft green lower edge and a longer violet fringe.
  const ray = sprite(32, 256, c => {
    const tint = c.createLinearGradient(0, 0, 0, 256);
    tint.addColorStop(0, "#ad78ff00");
    tint.addColorStop(.38, "#a38afa39");
    tint.addColorStop(.69, "#46fce46b");
    tint.addColorStop(.89, "#63ffac");
    tint.addColorStop(.93, "#9dffd992");
    tint.addColorStop(1, "#31ccff00");
    c.fillStyle = tint;
    c.fillRect(0, 0, 32, 256);
    const fade = c.createLinearGradient(0, 0, 32, 0);
    fade.addColorStop(0, "transparent");
    // Bake the fine filament and its wider halo into the same sprite.
    fade.addColorStop(.375, "#00000037");
    fade.addColorStop(.5, "black");
    fade.addColorStop(.625, "#00000037");
    fade.addColorStop(1, "transparent");
    c.globalCompositeOperation = "destination-in";
    c.fillStyle = fade;
    c.fillRect(0, 0, 32, 256);
  });

  // Follow the painted arcs. Overlapping rays brighten where a curtain
  // folds back on itself. A more diffuse reflection falls on the lake.
  function curtain(t, startX, startY, dx, dy, bend, height, strength) {
    const count = scale < .6 ? 90 : 180;
    for (let i = 0; i < count; i++) {
      const u = i / count;
      const edge = sin(PI * u);
      const wave = u * 10 - t * .62;
      const fold = sin(wave + .65 * sin(1.7 * wave + t));
      const x = startX + dx * u + edge * (9 * fold + 11 * sin(t * .52 + u * 5));
      const y = startY + dy * u + edge * (bend + 14 * cos(wave) + 5 * sin(21 * u + t));
      const pulse = .5 + .5 * sin(u * 15 - t * 1.24 + fold);
      const strands = .7 + .2 * sin(81 * u + t) + .1 * sin(197 * u - t * 2);
      const energy = night * (180 / count) * edge * strength * strands * (.46 + .54 * pulse);
      const h = height * (.56 + .5 * pulse + .15 * sin(41 * u - t * 1.4));
      const lean = (x - 700) * .0014 + .05 * sin(t * .36);

      ctx.setTransform(scale, 0, -lean * scale, scale, x * scale, y * scale);
      ctx.globalAlpha = energy * .73;
      ctx.drawImage(ray, -16, -.9 * h, 32, h);
      if (i % 5 === 0 && x > 525 && x < 882) {
        ctx.setTransform(scale, 0, 0, scale, 0, 0);
        const shore = Math.min(1, (882 - x) / 61, (x - 525) / 55);
        light(reflection, x, 355 + (310 - y) * .54, 53, 89, energy * .36 * shore);
      }
    }
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
  }

  const stars = [[607,67], [665,24], [710,114], [741,82], [796,26], [811,91],
    [853,46], [885,74], [915,96], [777,130], [557,98], [632,225], [869,207]];

  function nightSky(t) {
    ctx.globalCompositeOperation = "lighter";
    for (const [offset, ...arc] of weather.arcs) curtain(t + offset, ...arc);

    for (const [x, y] of stars) {
      const flash = night * (.5 + .5 * sin(x + t * (1.2 + y % 5 * .25))) ** 5;
      light(starlight, x, y, 7, 7, flash * .6);
      light(starlight, x, y, 2, 2, flash);
    }

    // An occasional shooting star in the gap between the birches.
    const pass = (t % 37 - 6) / .86;
    if (pass > 0 && pass < 1) {
      const x = 915 - 235 * pass;
      const y = 24 + 97 * pass;
      const intensity = night * sin(PI * pass) ** 2;
      light(starlight, x, y, 9, 9, intensity);
      for (let i = 0; i < 75; i++) {
        light(starlight, x + i, y - i * .413, 2, 1.65, intensity * (1 - i / 75) ** 2);
      }
    }
    ctx.globalCompositeOperation = "source-over";
  }

  function wind(t) {
    return windStrength * (10 + 13 * sin(t * .57) + 7 * sin(t * 1.16));
  }

  function cottage(t, firelight, smoke = 1) {
    const warmth = firelight * (.75 + .085 * sin(4 * t) + .065 * sin(7.7 * t) + .1 * sin(t * 1.4));
    for (const [x, y, size] of [[465,628,1], [526,651,.56], [615,649,1.22]]) {
      light(fire, x, y, size * 57, size * 63, warmth * .47);
      light(fire, x, y, size * 18, size * 25, warmth * .74);
    }
    light(fire, 647, 711, 77, 21, warmth * .23);
    light(fire, 470, 689, 51, 19, warmth * .21);

    // Trace the plume backwards through the breeze, expanding as it cools.
    let x = 560;
    for (let i = 0; i < 50; i++) {
      const age = i / 50;
      const birth = t - age * 5;
      x += wind(birth) * .08;
      const curl = (5 + age * 12) * sin(birth * 2.6) + 4 * sin(birth * 4.7);
      const r = 6 + 30 * age;
      light(powder, x + curl * Math.sqrt(age), 498 - age * 131,
        r, r * 1.3, smoke * (.21 - .09 * night) * (1 - age) ** 2 * (.8 + .2 * sin(birth * 4)));
    }
  }

  let scale = 1;
  let time = 0;
  let last = 0;
  let frame;
  let windStrength = 1;
  let night = 0;
  let phase;
  let transitionStart;
  const weights = { dawn: 0, day: 0, dusk: 0, night: 0 };
  let previous;
  const weather = makeWeather({ ctx, light, wind, cottage, powder, stars, starlight });

  function resize() {
    const width = Math.min(1536, Math.round(canvas.clientWidth * devicePixelRatio));
    if (!width || (canvas.width === width && canvas.height === Math.round(width * 2 / 3))) return;
    canvas.width = width;
    canvas.height = Math.round(width * 2 / 3);
    scale = width / 1536;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
  }

  function draw(now) {
    frame = requestAnimationFrame(draw);
    if (now - last < 1000 / 30 - 1) return;
    const dt = Math.min(.08, (now - last) / 1000);
    last = now;
    time += dt;
    ctx.clearRect(0, 0, 1536, 1024);

    // Match the painting's 1.8 s crossfade without restarting the motion.
    const u = Math.min(1, Math.max(0, (now - transitionStart) / 1800));
    const mix = u * u * (3 - 2 * u);
    for (const key in weights) {
      weights[key] = previous[key] * (1 - mix) + (key === phase ? mix : 0);
    }
    const { dawn, day, dusk } = weights;
    night = weights.night;
    windStrength = .58 * dawn + 1.75 * day + .8 * dusk + night;
    if (night) nightSky(time);
    weather.draw(time, dt, weights);
  }

  const observer = new ResizeObserver(resize);
  return function setPhase(next) {
    if (phase === next) return;
    phase = next;
    if (!phase) {
      cancelAnimationFrame(frame);
      frame = null;
      observer.disconnect();
      canvas.hidden = true;
      return;
    }
    previous = { ...weights };
    transitionStart = performance.now();
    if (frame != null) return;
    // Initial load or resume after the panel was out of view.
    transitionStart -= 1800;
    canvas.hidden = false;
    resize();
    observer.observe(canvas);
    last = 0;
    frame = requestAnimationFrame(draw);
  };
}
