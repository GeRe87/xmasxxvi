'use strict';

(() => {
  // 24 Siegel, 24 Raketen. Zündzeit, Position am Himmel, Größe, Form und Farben.
  const score = [
    [ .68, .49, .212, 1.02, 'willow',  'gold',    'ice'],
    [1.50, .24, .298,  .85, 'peony',   'ruby',    'gold'],
    [1.83, .76, .251,  .92, 'peony',   'jade',    'gold'],
    [2.91, .54, .201, 1.02, 'rings',   'blue',    'ice'],
    [3.76, .32, .210,  .85, 'bouquet', 'orchid',  'gold'],
    [4.42, .69, .280, 1.06, 'willow',  'gold',    'ruby'],

    [5.50, .17, .296,  .69, 'peony',   'jade',    'ice'],
    [5.86, .32, .195,  .78, 'peony',   'blue',    'gold'],
    [6.22, .50, .160,  .86, 'peony',   'orchid',  'ice'],
    [6.58, .68, .195,  .78, 'peony',   'ruby',    'gold'],
    [6.94, .83, .296,  .69, 'peony',   'amber',   'ice'],
    [8.14, .50, .227, 1.26, 'willow',  'gold',    'jade'],

    [9.18, .24, .231,  .88, 'rings',   'jade',    'blue'],
    [9.42, .76, .231,  .88, 'rings',   'ruby',    'orchid'],
    [10.47,.40, .178,  .92, 'bouquet', 'blue',    'ice'],
    [11.11,.63, .269, 1.02, 'bouquet', 'orchid',  'gold'],
    [12.10,.23, .285,  .90, 'willow',  'gold',    'amber'],
    [12.19,.77, .285,  .90, 'willow',  'gold',    'amber'],

    [13.26,.50, .190, 1.06, 'rings',   'ice',     'gold'],
    [14.08,.35, .258,  .83, 'peony',   'ruby',    'ice'],
    [14.24,.65, .258,  .83, 'peony',   'jade',    'ice'],
    [15.03,.18, .284,  .94, 'bouquet', 'amber',   'gold'],
    [15.03,.82, .284,  .94, 'bouquet', 'amber',   'gold'],
    [15.68,.50, .228, 1.40, 'willow',  'gold',    'ice']
  ];
  const palette = {
    gold: '#ffb541', amber: '#ff6326', ice: '#b7e5ff', blue: '#4189ff',
    jade: '#1df0bd', orchid: '#c764ff', ruby: '#ff2352'
  };
  const full = Math.PI * 2;
  const rand = (low, high) => low + Math.random() * (high - low);
  const clamp = value => Math.min(1, Math.max(0, value));

  // Kleine Lichtquellen als Texturen vorbereiten. Keine Schattenfilter pro Funke.
  function texture(size, stops) {
    const sprite = document.createElement('canvas');
    sprite.width = sprite.height = size;
    const g = sprite.getContext('2d');
    const r = size / 2;
    const gradient = g.createRadialGradient(r, r, 0, r, r, r);
    for (const [at, color] of stops) gradient.addColorStop(at, color);
    g.fillStyle = gradient;
    g.fillRect(0, 0, size, size);
    return sprite;
  }
  const lights = {};
  function light(hue) {
    if (!lights[hue]) {
      const col = palette[hue];
      lights[hue] = {
        col,
        dot: texture(40, [[0,'#ffffff'],[.11,'#ffffea'],[.18,col],[.33,col+'70'],[.6,col+'1a'],[1,col+'00']]),
        haze: texture(192, [[0,col],[.15,col+'99'],[.40,col+'43'],[.75,col+'0e'],[1,col+'00']])
      };
    }
    return lights[hue];
  }

  // Dreidimensionale Kugel auf den Himmel projizieren. Ringe liegen in einer Ebene.
  function layer(hue, count, size, duration, trail, ring = false, offset = 0, x = 0, y = 0) {
    const phase = rand(0, full);
    const stars = Array.from({ length: count }, (_, i) => {
      const a = phase + full * (i + rand(-.25, .25)) / count;
      const z = ring ? 0 : rand(-.94, .94);
      const speed = size * Math.sqrt(1 - z*z) * (ring ? rand(.98,1.02) : rand(.83,1.14));
      return {
        dx: Math.cos(a) * speed, dy: Math.sin(a) * speed,
        phase: rand(0, full), life: duration * rand(.74, 1.09),
        scale: rand(.74, 1.22) * (1 + z * .29),
        drift: rand(-.026, .026), gravity: rand(.87, 1.15)
      };
    });
    return { color: light(hue), stars, duration, trail, offset, x, y };
  }

  function shell([time, x, y, size, shape, outside, inside], index) {
    const layers = [];
    if (shape === 'willow') {
      layers.push(layer(outside, 86, 1, 3.2, .74), layer(inside, 50, .61, 2.19, .45, false, .09));
      if (index === score.length - 1) {
        // Die letzte Weide öffnet sich in einem Fächer aus fünf goldenen Blüten.
        for (let i=-2; i<=2; i++) {
          layers.push(layer(i % 2 ? 'ice' : 'gold', 29, .33, 1.65, .42, false,
                            1.58 - Math.abs(i)*.27, i*.61, -.11 + .105*i*i));
        }
      }
    } else if (shape === 'rings') {
      layers.push(layer(outside, 66, 1, 2.06, .18, true), layer(inside, 46, .71, 1.85, .21, true, .12),
                  layer('gold', 36, .44, 1.78, .44, false, .20));
    } else if (shape === 'bouquet') {
      layers.push(layer(outside, 79, .93, 1.94, .46));
      // Nach der ersten Blüte teilen sich die äußeren Funken in kleine Sträuße.
      const turn = rand(0, full);
      for (let i = 0; i < 7; i++) {
        const a = turn + i * full / 7;
        layers.push(layer(inside, 16, .29, 1.14, .22, false, rand(.68, .93),
                          .704 * Math.cos(a), .704 * Math.sin(a) + .09));
      }
    } else {
      layers.push(layer(outside, 84, 1, 2.07, .39), layer(inside, 40, .54, 1.56, .26, false, .08));
    }
    return { time, x, y, size, shape, layers, color: light(outside),
             flight: Math.min(time, rand(.90, 1.23)), bend: rand(-.058, .058) };
  }

  window.celebrate = function(canvas, { still = false, onFinish } = {}) {
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      onFinish?.();
      return () => {};
    }
    const shells = score.map(shell);
    const gold = light('gold'), ice = light('ice');
    let w, h, radius, pen, portrait;
    let frame, stopped = false, previous = null, elapsed = 0;

    function sprite(image, x, y, r, alpha) {
      if (alpha < .01 || r <= 0) return;
      ctx.globalAlpha = Math.min(1, alpha);
      ctx.drawImage(image, x-r, y-r, 2*r, 2*r);
    }
    function glint(x, y, size, alpha) {
      ctx.globalAlpha = alpha;
      ctx.drawImage(gold.dot, x-size, y-size*.11, size*2, size*.22);
      ctx.drawImage(ice.dot, x-size*.11, y-size, size*.22, size*2);
    }

    function launch(s, age, endX, endY) {
      const t = 1 + age / s.flight;
      const startX = w * (.5 + (s.x-.5) * .44);
      const startY = h * .62;
      const X = f => startX + (endX-startX)*f + s.bend*w*Math.sin(Math.PI*f);
      const Y = f => startY + (endY-startY)*f*(1.60-.60*f);
      // Auch nach dem Zerplatzen fällt die letzte Spur zum Dorf zurück.
      for (let i=0; i<65; i++) {
        const lag = i * .008;
        const f = t - lag / s.flight;
        if (f < 0 || f > 1) continue;
        const fade = 1 - lag/.52;
        const u = X(f) + Math.sin(22.9*i + s.time)*lag*pen*15;
        const v = Y(f) + lag*lag*pen*(92 + 35*Math.cos(8*i));
        sprite(gold.dot, u, v, pen*(2.5+5*fade), fade*(.66+.3*Math.cos(i*5)));
      }
      if (age >= 0) return;
      const x = X(t), y = Y(t);
      ctx.beginPath();
      ctx.moveTo(x,y);
      for (let i=1;i<=8;i++) {
        const f = Math.max(0, t-i*.013);
        ctx.lineTo(X(f),Y(f));
      }
      ctx.strokeStyle = '#ffdb91';
      ctx.lineWidth = 1.65*pen;
      ctx.globalAlpha = .82;
      ctx.stroke();
      sprite(gold.haze, x, y, 54*pen, .56);
      sprite(gold.dot, x, y, 19*pen, 1);
      glint(x,y,28*pen, .92);
    }

    function bloom(l, t, cx, cy, r, willow) {
      t -= l.offset;
      if (t <= 0 || t > l.duration * 1.09) return;
      cx += l.x*r;
      cy += l.y*r;
      const col = l.color;
      const drag = willow ? 1.38 : 1.82;
      const fall = r * (willow ? .103 : .126);
      const reach = r * (1 - Math.exp(-drag*t));
      const fade = clamp((l.duration - t) / (l.duration*.55));
      const dust = l.trail > .34;
      const thickness = (willow ? 1.32 : 1.10) * pen;

      // Gestaffelte, verjüngte Schweife. Für jeden Abschnitt eine gemeinsame Linie.
      let from = t;
      for (let k=0;k<3;k++) {
        const to = Math.max(0, t - l.trail * (.18 + .32*k + .045*k*k));
        if (from <= to || fade < .025) break;
        const a = r*(1-Math.exp(-drag*from)), b = r*(1-Math.exp(-drag*to));
        const mid = (from+to)/2, c = 2*r*(1-Math.exp(-drag*mid)) - (a+b)/2;
        ctx.beginPath();
        for (const p of l.stars) {
          if (t >= p.life) continue;
          const dx = p.drift*r;
          const dy = p.gravity*fall;
          ctx.moveTo(cx + p.dx*a + dx*from, cy + p.dy*a + dy*from*from);
          ctx.quadraticCurveTo(cx + p.dx*c + dx*mid, cy + p.dy*c + dy*from*to,
                               cx + p.dx*b + dx*to, cy + p.dy*b + dy*to*to);
        }
        ctx.lineWidth = thickness*(1 - .28*k);
        ctx.strokeStyle = col.col;
        ctx.globalAlpha = fade * (.73 - .28*k) * Math.min(1,t/.18);
        ctx.stroke();
        from = to;
      }

      for (const p of l.stars) {
        if (t >= p.life) continue;
        const dx = p.drift*r, dy = p.gravity*fall;
        const x = cx + p.dx*reach + dx*t;
        const y = cy + p.dy*reach + dy*t*t;
        const pulse = .5 + .5*Math.sin(p.phase + t*(12+p.phase));
        const alpha = clamp((p.life-t)*2.6) * (.65 + .35*pulse);
        const size = pen * p.scale;
        sprite(col.dot, x, y, size * (7.5+3*pulse), alpha);
        if (pulse > .84) sprite(col.haze, x, y, 20*size, alpha*(pulse-.84)*1.3);
        if (pulse > .975 && willow) glint(x,y,15*size,alpha*.8);
        if (!dust) continue;

        // Funken lösen sich vom Schweif, glimmen auf und sinken schneller ab.
        for (let i=0; i<(willow ? 6 : 3); i++) {
          const lag = l.trail * (.11 + (i*3.71+p.phase)%1);
          const f = t-lag;
          if (f <= 0) continue;
          const dist = r*(1-Math.exp(-drag*f));
          const u = cx + p.dx*dist + dx*f + 9*pen*lag*Math.sin(i+p.phase);
          const v = cy + p.dy*dist + dy*(f*f + lag*lag*(1.3+Math.cos(i+p.phase)));
          const shine = Math.sin(i*9 + p.phase*7 + f*15);
          sprite(i%3 ? col.dot : gold.dot, u, v, size*(3.25 + 2.2*shine),
                 alpha*(.57+.40*shine)*(1-lag*.58));
        }
      }
    }

    function draw(seconds) {
      ctx.clearRect(0,0,w,h);
      ctx.globalCompositeOperation = 'lighter';
      for (const s of shells) {
        const age = seconds - s.time;
        if (age < -s.flight || age > 3.5) continue;
        const x = w*(.5 + (s.x-.5)*(portrait ? .89 : 1));
        const y = h*(portrait ? .22 + (s.y-.20)*1.3 : s.y);
        const r = radius*s.size;
        if (!still && age < .52) launch(s,age,x,y);
        if (age < 0) continue;
        // Licht im Himmel, dann die einzelnen Sterne und der helle Kern.
        sprite(s.color.haze, x, y, r*(1.15+age*.35), .54*Math.exp(-1.88*age));
        for (const l of s.layers) {
          const spread = l.offset >= 1 ? Math.min(r, .30*w) : r;
          bloom(l, age, x, y, spread, s.shape === 'willow');
        }
        const flash = Math.exp(-7*age);
        sprite(gold.haze,x,y,r*.58,flash);
        sprite(ice.dot,x,y,r*.39,flash);
        if (age < .52) glint(x,y,r*.52,flash);
      }
      ctx.globalAlpha = 1;
    }

    function resize() {
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      if (!w || !h) return;
      const ratio = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(2600000 / (w*h)));
      canvas.width = Math.round(w*ratio);
      canvas.height = Math.round(h*ratio);
      ctx.setTransform(canvas.width/w, 0, 0, canvas.height/h, 0, 0);
      portrait = w < h * .85;
      radius = Math.min(w * .317, h * .246);
      pen = Math.max(.80, Math.min(1.48, radius/190));
      draw(still ? 2.37 : elapsed);
    }

    function stop() {
      if (stopped) return;
      stopped = true;
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', visibility);
      canvas.width = canvas.height = 1;
    }
    function tick(now) {
      if (stopped) return;
      if (previous !== null) elapsed += Math.min(.09, Math.max(0, (now-previous)/1000));
      previous = now;
      if (elapsed >= score[score.length-1][0]+3.5) {
        stop();
        onFinish?.();
        return;
      }
      draw(elapsed);
      frame = requestAnimationFrame(tick);
    }
    function visibility() {
      cancelAnimationFrame(frame);
      previous = null;
      if (!document.hidden && !stopped) frame = requestAnimationFrame(tick);
    }

    window.addEventListener('resize', resize);
    resize();
    if (still) {
      onFinish?.();
    } else {
      document.addEventListener('visibilitychange', visibility);
      visibility();
    }
    return stop;
  };
})();
