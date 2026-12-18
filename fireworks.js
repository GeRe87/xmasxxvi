'use strict';

(() => {
  const active = new WeakMap();
  const tau = Math.PI * 2;
  const palette = {
    gold: '255,175,63', pearl: '255,225,164', rose: '255,55,72',
    blue: '57,156,255', mint: '41,250,184', violet: '197,109,255'
  };

  // Cached soft lights keep even the finale free of per-particle gradients.
  function light(rgb) {
    const tile = document.createElement('canvas');
    tile.width = tile.height = 64;
    const brush = tile.getContext('2d');
    const glow = brush.createRadialGradient(32, 32, 0, 32, 32, 32);
    glow.addColorStop(0, 'white');
    glow.addColorStop(0.10, 'rgba(' + rgb + ',1)');
    glow.addColorStop(0.28, 'rgba(' + rgb + ',0.35)');
    glow.addColorStop(0.6, 'rgba(' + rgb + ',0.08)');
    glow.addColorStop(1, 'rgba(' + rgb + ',0)');
    brush.fillStyle = glow;
    brush.fillRect(0, 0, 64, 64);
    return tile;
  }

  window.celebrate = function celebrate(canvas) {
    active.get(canvas)?.();
    const ctx = canvas.getContext('2d');
    if (!ctx) return () => {};
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const lights = {};
    for (const [name, rgb] of Object.entries(palette)) lights[name] = light(rgb);
    let w, h, radius, pen, mask, frame, timeout, stopped = false;
    const shells = [];
    const start = performance.now();

    function resize() {
      w = canvas.clientWidth || innerWidth;
      h = canvas.clientHeight || innerHeight;
      const ratio = Math.min(devicePixelRatio || 1, 2, Math.sqrt(3200000 / (w * h)));
      canvas.width = Math.round(w * ratio);
      canvas.height = Math.round(h * ratio);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.lineCap = 'round';
      radius = Math.min(w * .345, h * .255);
      pen = Math.max(.69, Math.min(1.25, radius / 180));
      mask = ctx.createRadialGradient(0, 0, .28, 0, 0, 1);
      mask.addColorStop(0, 'rgba(0,0,0,.98)');
      mask.addColorStop(1, 'rgba(0,0,0,0)');
      if (motion.matches) render(0);
    }

    function spark(x, y, size, hue, opacity) {
      ctx.globalAlpha = Math.min(1, opacity);
      ctx.drawImage(lights[hue], x - size, y - size, size * 2, size * 2);
    }

    function streak(x, y, X, Y, hue, width, opacity) {
      ctx.globalAlpha = Math.min(1, opacity);
      ctx.strokeStyle = 'rgb(' + palette[hue] + ')';
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(X, Y);
      ctx.stroke();
    }

    // Positions are fractions of the sky. Each shell has an outer spray
    // and a second, smaller burst at the core.
    function shell(time, x, y, size, hue, core, kind = 'bloom', launch = x) {
      const stars = [];
      const count = Math.round(size * (kind === 'ring' ? 45 : 76));
      const slow = kind === 'willow';
      const turn = Math.random() * tau;
      for (let i = 0; i < count; i++) {
        const inner = i >= count * .72;
        const ring = !inner && kind === 'ring';
        const angle = turn + i * 2.39996323;
        const depth = Math.random() * 2 - 1;
        const speed = ring ? .94 : (.85 + .3 * Math.random()) * Math.sqrt(1 - depth * depth);
        const distance = speed * (inner ? .54 : 1);
        stars.push({
          dx: Math.cos(angle) * distance, dy: Math.sin(angle) * distance,
          hue: inner ? core : hue,
          life: (slow ? 1.65 : 1.12) * (.78 + Math.random() * .52),
          width: .84 + Math.random() * 1.24, phase: Math.random() * tau,
          trail: slow ? .37 : ring ? .07 : .18
        });
      }
      shells.push({time, x, y, size, hue, stars, launch, drag: slow ? 1.82 : 2.9});
    }

    shell(-.22, .21, .24, .93, 'gold', 'pearl');
    shell(-.13, .80, .20, .79, 'mint', 'gold', 'ring');
    if (motion.matches) {
      shell(-.32, .82, .80, .67, 'rose', 'pearl');
      shell(-.25, .16, .78, .67, 'blue', 'gold');
    } else {
      shell(.86, .73, .37, .98, 'rose', 'pearl', 'bloom', .93);
      shell(1.41, .14, .50, .72, 'blue', 'mint');
      shell(1.91, .40, .15, .95, 'gold', 'rose', 'willow', .25);
      shell(2.69, .85, .27, 1.14, 'blue', 'pearl', 'ring', .72);
      shell(3.21, .24, .29, 1.12, 'mint', 'gold', 'bloom', .09);
      shell(3.84, .89, .62, .70, 'rose', 'gold');
      shell(4.06, .12, .68, .68, 'gold', 'rose');
      shell(4.67, .56, .17, .99, 'violet', 'pearl', 'ring', .77);
      shell(5.43, .18, .24, 1.09, 'gold', 'mint', 'willow', .27);
      shell(5.62, .84, .22, 1.03, 'gold', 'blue', 'willow', .74);
      shell(6.52, .33, .18, .8, 'rose', 'pearl', 'ring', .20);
      shell(6.85, .72, .36, .86, 'mint', 'pearl');
      for (const side of [-1, 1]) {
        for (let i = 0; i < 3; i++) {
          shell(7.54 + i * .29, .5 + side * (.43 - i * .135), .61 - i * .19,
            .62 + .18 * i, ['gold', side < 0 ? 'blue' : 'rose', 'gold'][i],
            'pearl', i === 2 ? 'willow' : 'bloom', .5 + side * .17);
        }
      }
      shell(8.58, .50, .13, 1.21, 'pearl', 'gold', 'willow');
    }

    function rocket(s, age) {
      const rise = 1 + age;
      const X = p => w * (s.launch + (s.x - s.launch) * p);
      const Y = p => h * (s.y + (1.03 - s.y) * (1 - p) * (1 - .8 * p));
      for (let i = 0; i < 13; i++) {
        const p = rise - i * .019;
        if (p < 0) break;
        const fade = (13 - i) / 13;
        streak(X(p), Y(p), X(p - .019), Y(p - .019), 'gold', 1.6 * pen * fade, fade * .88);
        spark(X(p) + Math.sin(i * 42) * i * pen * .45, Y(p), pen * 6, 'gold', fade);
      }
      spark(X(rise), Y(rise), 18 * pen, 'pearl', 1);
    }

    function burst(s, t) {
      const x = w * s.x, y = h * s.y, r = radius * s.size;
      const reach = age => r * (1 - Math.exp(-s.drag * age));
      const fall = age => radius * .21 * age * age;
      const length = reach(t);
      const drop = fall(t);
      if (t < .45) spark(x, y + drop, r * .8, s.hue, .86 * (1 - t / .45));
      for (const p of s.stars) {
        if (t >= p.life) continue;
        const previous = Math.max(t * .5, t - p.trail);
        const tail = reach(previous);
        const alpha = Math.min(1, 2.0 * (1 - t / p.life));
        const twinkle = .76 + .24 * Math.sin(p.phase + t * 19);
        const X = x + p.dx * length, Y = y + p.dy * length + drop;
        const u = x + p.dx * tail, v = y + p.dy * tail + fall(previous);
        const width = p.width * pen;
        streak(u, v, X, Y, p.hue, width, .59 * alpha);
        spark(X, Y, width * 6.7, p.hue, alpha * twinkle);
        if (t > .22 && twinkle > .85) {
          spark(u, v, width * 3.9, 'pearl', alpha * .57);
        }
      }
    }

    function render(seconds) {
      ctx.clearRect(0, 0, w, h);
      ctx.globalCompositeOperation = 'lighter';
      for (const s of shells) {
        const age = seconds - s.time;
        if (age >= 0 && age < 2.16) burst(s, age);
        else if (age >= -1 && age < 0) rocket(s, age);
      }
      // Protect the message at the centre, even on a narrow phone.
      ctx.save();
      ctx.globalCompositeOperation = 'destination-out';
      ctx.globalAlpha = 1;
      ctx.translate(w / 2, h / 2);
      ctx.scale(Math.min(w * .51, 350), Math.min(h * .31, 205));
      ctx.fillStyle = mask;
      ctx.fillRect(-1, -1, 2, 2);
      ctx.restore();
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
    }

    function stop() {
      if (stopped) return;
      stopped = true;
      active.delete(canvas);
      cancelAnimationFrame(frame);
      clearTimeout(timeout);
      window.removeEventListener('resize', resize);
      motion.removeEventListener('change', stop);
      canvas.width = canvas.height = 1;
    }

    function tick(now) {
      if (stopped) return;
      const elapsed = Math.max(0, now - start) / 1000;
      if (elapsed > 10.75) return stop();
      render(elapsed);
      frame = requestAnimationFrame(tick);
    }

    active.set(canvas, stop);
    window.addEventListener('resize', resize);
    motion.addEventListener('change', stop);
    resize();
    if (motion.matches) timeout = setTimeout(stop, 4500);
    else tick(start);
    return stop;
  };
})();
