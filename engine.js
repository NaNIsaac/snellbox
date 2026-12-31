const Engine = (() => {
  const W = 1000, H = 600;
  const GLASS = {
    BK7: { A: 1.5046, B: 0.0042, label: 'BK7' },
    SF11: { A: 1.748, B: 0.0127, label: 'SF11' },
  };
  const LAM = { 405: [160, 80, 255], 532: [70, 255, 100], 650: [255, 60, 45] };
  const MIRROR_T = 6;
  const ORDER_W = [0.45, 0.22, 0.05, 0.02];
  const rad = d => d * Math.PI / 180;
  const deg = r => r * 180 / Math.PI;
  const index = (g, lam) => { const G = GLASS[g], u = lam / 1000; return G.A + G.B / (u * u); };

  function geometry(p) {
    const c = Math.cos(rad(p.a)), s = Math.sin(rad(p.a));
    const T = ([u, v]) => [p.x + u * c - v * s, p.y + u * s + v * c];
    if (p.type === 'grating' || p.type === 'splitter' || p.type === 'filter') {
      const L = p.len / 2;
      return { line: [T([-L, 0]), T([L, 0])] };
    }
    let pts;
    if (p.type === 'mirror') { const L = p.len / 2, t = MIRROR_T / 2; pts = [[-L, -t], [L, -t], [L, t], [-L, t]]; }
    if (p.type === 'block') { const w = p.w / 2, h = p.h / 2; pts = [[-w, -h], [w, -h], [w, h], [-w, h]]; }
    if (p.type === 'rt') { const k = p.size / 3; pts = [[-k, -k], [2 * k, -k], [-k, 2 * k]]; }
    if (p.type === 'prism') { const h = p.size, b = h * Math.tan(rad(p.apex / 2)); pts = [[0, -2 * h / 3], [b, h / 3], [-b, h / 3]]; }
    return { poly: pts.map(T) };
  }

  function rectSegs(x, y, w, h) {
    const q = [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
    return q.map((a, i) => [a, q[(i + 1) % 4]]);
  }

  function laserGeom(l) {
    const c = Math.cos(rad(l.a)), s = Math.sin(rad(l.a));
    const T = ([u, v]) => [l.x + u * c - v * s, l.y + u * s + v * c];
    const q = [[-40, -13], [30, -13], [30, 13], [-40, 13]].map(T);
    return { segs: q.map((a, i) => [a, q[(i + 1) % 4]]), start: T([31, 0]), dir: [c, s] };
  }

  function surfaces(L, P, on) {
    const segs = [], circles = [];
    let id = 0;
    const add = (a, b, kind, extra = {}) => segs.push({ id: id++, a, b, kind, ...extra });
    for (const [a, b] of rectSegs(0, 0, W, H)) add(a, b, 'wall');
    for (const o of L.obstacles ?? []) if (o.gate === undefined || !on.has(o.gate)) for (const [a, b] of rectSegs(o.x, o.y, o.w, o.h)) add(a, b, 'wall');
    for (const l of L.lasers) for (const [a, b] of laserGeom(l).segs) add(a, b, 'wall');
    P.forEach((p, pi) => {
      if (p.off) return;
      const g = geometry(p);
      if (g.line) {
        add(g.line[0], g.line[1], p.type, { piece: pi, d: p.type === 'grating' ? 1e6 / p.lpm : 0, pass: p.pass });
        return;
      }
      const cx = g.poly.reduce((s, q) => s + q[0], 0) / g.poly.length;
      const cy = g.poly.reduce((s, q) => s + q[1], 0) / g.poly.length;
      g.poly.forEach((a, i) => {
        const b = g.poly[(i + 1) % g.poly.length];
        let nx = -(b[1] - a[1]), ny = b[0] - a[0];
        const m = Math.hypot(nx, ny); nx /= m; ny /= m;
        if ((a[0] - cx) * nx + (a[1] - cy) * ny < 0) { nx = -nx; ny = -ny; }
        if (p.type === 'mirror') add(a, b, 'mirror', { piece: pi });
        else add(a, b, 'glass', { piece: pi, glass: p.glass, nout: [nx, ny] });
      });
    });
    (L.targets ?? []).forEach((t, i) => circles.push({ kind: 'target', i, x: t.x, y: t.y, r: 18 }));
    (L.forbid ?? []).forEach((t, i) => circles.push({ kind: 'forbid', i, x: t.x, y: t.y, r: 18 }));
    return { segs, circles };
  }

  function hitSeg(x, y, dx, dy, s) {
    const ex = s.b[0] - s.a[0], ey = s.b[1] - s.a[1];
    const den = dx * ey - dy * ex;
    if (Math.abs(den) < 1e-12) return Infinity;
    const ax = s.a[0] - x, ay = s.a[1] - y;
    const t = (ax * ey - ay * ex) / den;
    const u = (ax * dy - ay * dx) / den;
    return t > 1e-7 && u >= 0 && u <= 1 ? t : Infinity;
  }

  function hitCircle(x, y, dx, dy, c) {
    const fx = x - c.x, fy = y - c.y;
    const b = fx * dx + fy * dy, q = fx * fx + fy * fy - c.r * c.r;
    const disc = b * b - q;
    if (disc < 0) return Infinity;
    const t = -b - Math.sqrt(disc);
    return t > 1e-7 ? t : Infinity;
  }

  // Real wavelengths are far below a millimetre; the game draws them about 77000 times larger so crests are visible.
  const WAVE = lam => lam / 13;

  function merge(raw) {
    const out = [];
    for (const b of raw) {
      const m = out.find(o => o.lam === b.lam && o.src === b.src && o.dx * b.dx + o.dy * b.dy > 0.9998 &&
        Math.hypot(o.x1 - b.x1, o.y1 - b.y1) < 5);
      const along = m ? (m.x1 - b.x1) * b.dx + (m.y1 - b.y1) * b.dy : 0;
      const ph = b.ph + b.k * along, a = Math.sqrt(b.I);
      if (m) { m.re += a * Math.cos(ph); m.im += a * Math.sin(ph); m.n++; }
      else out.push({ ...b, re: a * Math.cos(ph), im: a * Math.sin(ph), n: 1 });
    }
    for (const o of out) if (o.n > 1) { o.I = o.re * o.re + o.im * o.im; o.ph = Math.atan2(o.im, o.re); }
    return out;
  }

  // Gates and relay lasers depend on which targets are lit, so trace until that set stops changing.
  function trace(L, P) {
    let on = new Set(), r;
    for (let k = 0; k < 8; k++) {
      r = traceOnce(L, P, on);
      const now = new Set(r.full.flatMap((f, i) => (f ? [i] : [])));
      if (now.size === on.size && [...now].every(i => on.has(i))) break;
      on = now;
    }
    return { ...r, on };
  }

  function traceOnce(L, P, on) {
    const S = surfaces(L, P, on);
    const beams = [], events = [];
    const lit = (L.targets ?? []).map(() => new Set());
    const burnt = (L.forbid ?? []).map(() => false);
    const queue = [];
    for (const l of L.lasers) {
      if (l.need !== undefined && !on.has(l.need)) continue;
      const g = laserGeom(l);
      for (const lam of l.lam) queue.push({ x: g.start[0], y: g.start[1], dx: g.dir[0], dy: g.dir[1], lam, I: 1, depth: 0, skip: -1, src: L.lasers.indexOf(l), ph: 0, n: 1 });
    }
    const raw = [];
    let n = 0;
    while (queue.length && n++ < 800) {
      const r = queue.pop();
      let best = null, bt = Infinity;
      for (const s of S.segs) {
        if (s.id === r.skip) continue;
        const t = hitSeg(r.x, r.y, r.dx, r.dy, s);
        if (t < bt) { bt = t; best = s; }
      }
      for (const c of S.circles) {
        const t = hitCircle(r.x, r.y, r.dx, r.dy, c);
        if (t < bt) { bt = t; best = c; }
      }
      if (!best) continue;
      const ex = r.x + r.dx * bt, ey = r.y + r.dy * bt;
      const k = 2 * Math.PI * r.n / WAVE(r.lam), phEnd = r.ph + k * bt;
      const hit = best.kind === 'target' || best.kind === 'forbid' ? { kind: best.kind, i: best.i } : null;
      raw.push({ x1: r.x, y1: r.y, x2: ex, y2: ey, dx: r.dx, dy: r.dy, lam: r.lam, I: r.I, src: r.src, ph: r.ph, k, hit });
      if (best.kind === 'target' || best.kind === 'forbid' || best.kind === 'wall' || r.depth > 60) continue;
      const ux = best.b[0] - best.a[0], uy = best.b[1] - best.a[1], um = Math.hypot(ux, uy);
      const tx = ux / um, ty = uy / um, nx = -ty, ny = tx;
      const dn = r.dx * nx + r.dy * ny;
      const next = (dx, dy, I, dph = 0, n = r.n) => queue.push({ x: ex, y: ey, dx, dy, lam: r.lam, I, depth: r.depth + 1, skip: best.id, src: r.src, ph: phEnd + dph, n });
      const inc = deg(Math.acos(Math.min(1, Math.abs(dn))));
      if (best.kind === 'mirror') {
        next(r.dx - 2 * dn * nx, r.dy - 2 * dn * ny, r.I * 0.97, Math.PI);
        events.push({ piece: best.piece, kind: 'reflect', lam: r.lam, inc });
      } else if (best.kind === 'splitter') {
        next(r.dx - 2 * dn * nx, r.dy - 2 * dn * ny, r.I * 0.5, Math.PI / 2);
        next(r.dx, r.dy, r.I * 0.5);
        events.push({ piece: best.piece, kind: 'split', lam: r.lam, inc });
      } else if (best.kind === 'filter') {
        if (r.lam === best.pass) next(r.dx, r.dy, r.I * 0.92);
        events.push({ piece: best.piece, kind: r.lam === best.pass ? 'pass' : 'absorb', lam: r.lam, inc });
      } else if (best.kind === 'grating') {
        const si = r.dx * tx + r.dy * ty, sg = Math.sign(dn) || 1;
        const orders = [];
        for (let m = -3; m <= 3; m++) {
          const sm = si + m * r.lam / best.d;
          if (Math.abs(sm) > 1) continue;
          const cm = Math.sqrt(1 - sm * sm);
          next(sm * tx + cm * sg * nx, sm * ty + cm * sg * ny, r.I * ORDER_W[Math.abs(m)]);
          orders.push({ m, th: deg(Math.asin(sm)) });
        }
        events.push({ piece: best.piece, kind: 'diffract', lam: r.lam, inc: deg(Math.asin(si)), orders });
      } else {
        const [ox, oy] = best.nout;
        const entering = r.dx * ox + r.dy * oy < 0;
        const ng = index(best.glass, r.lam);
        const n1 = entering ? 1 : ng, n2 = entering ? ng : 1;
        const Nx = entering ? ox : -ox, Ny = entering ? oy : -oy;
        const ci = -(r.dx * Nx + r.dy * Ny), eta = n1 / n2;
        const k = 1 - eta * eta * (1 - ci * ci);
        if (k < 0) {
          next(r.dx + 2 * ci * Nx, r.dy + 2 * ci * Ny, r.I);
          events.push({ piece: best.piece, kind: 'tir', lam: r.lam, inc: deg(Math.acos(ci)), crit: deg(Math.asin(1 / ng)) });
        } else {
          const f = eta * ci - Math.sqrt(k);
          const dx = eta * r.dx + f * Nx, dy = eta * r.dy + f * Ny, m = Math.hypot(dx, dy);
          next(dx / m, dy / m, r.I * 0.96, 0, entering ? ng : 1);
          events.push({ piece: best.piece, kind: entering ? 'enter' : 'exit', lam: r.lam, inc: deg(Math.acos(ci)), out: deg(Math.acos(Math.sqrt(k))), n: ng });
        }
      }
    }
    beams.push(...merge(raw));
    const level = (L.targets ?? []).map(() => ({}));
    for (const b of beams) {
      if (b.hit?.kind === 'target') level[b.hit.i][b.lam] = (level[b.hit.i][b.lam] ?? 0) + b.I;
      if (b.hit?.kind === 'forbid' && b.I >= 0.04 && (!L.forbid[b.hit.i].lam || L.forbid[b.hit.i].lam === b.lam)) burnt[b.hit.i] = true;
    }
    (L.targets ?? []).forEach((t, i) => {
      const e = Object.entries(level[i]);
      if (t.only && e.some(([lam, I]) => +lam !== t.lam && I >= 0.04)) return;
      for (const [lam, I] of e) if (I >= (t.min ?? 0.04)) lit[i].add(+lam);
    });
    const full = (L.targets ?? []).map((t, i) => (t.lam ? lit[i].has(t.lam) : lit[i].size > 0));
    const solved = full.length > 0 && full.every(Boolean) && !burnt.some(Boolean);
    return { beams, events, lit, burnt, solved, level, full };
  }

  return { W, H, MIRROR_T, GLASS, LAM, WAVE, index, geometry, laserGeom, trace, rad, deg };
})();
