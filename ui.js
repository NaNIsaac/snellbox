{
  const { W, H, rad, deg } = Engine;
  const $ = id => document.getElementById(id);
  const cv = $('cv'), ctx = cv.getContext('2d');
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const norm = a => { a = ((a + 180) % 360 + 360) % 360 - 180; return Math.round(a * 100) / 100; };
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const GRID = 12.5;

  const PAL = { 650: ['#ff4a3d', '#d55e00'], 532: ['#4dff6e', '#56b4e9'], 405: ['#a35cff', '#cc79a7'] };
  // Colour alone fails for red-green colour blindness, so every wavelength also has a shape.
  const SHAPE = { 650: 'M0-1a1 1 0 1 0 .001 0Z', 532: 'M0-1.15 1.05 .7H-1.05Z', 405: 'M0-1.2 1.1 0 0 1.2-1.1 0Z' };
  const glyphPath = (lam, r) => { const p = new Path2D(); p.addPath(new Path2D(SHAPE[lam]), new DOMMatrix([r, 0, 0, r, 0, 0])); return p; };
  function glyph(lam, x, y, r, fill, stroke) {
    if (!SHAPE[lam]) return;
    ctx.save(); ctx.translate(x, y); if (port) ctx.rotate(Math.PI / 2);
    const p = glyphPath(lam, r);
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 2.5; ctx.lineJoin = 'round'; ctx.stroke(p); }
    ctx.fillStyle = fill; ctx.fill(p); ctx.restore();
  }
  const glyphSvg = (lam, c) => SHAPE[lam] ? `<svg viewBox="-1.4 -1.4 2.8 2.8" width="12" height="12"><path d="${SHAPE[lam]}" fill="${c}"/></svg>` : '';
  const DASH = { 650: [], 532: [16, 7], 405: [2, 7] };
  const LAMNAMES = [{ 650: '빨강 650 nm', 532: '초록 532 nm', 405: '보라 405 nm' }, { 650: '650 nm 실선', 532: '532 nm 긴 점선', 405: '405 nm 짧은 점선' }];
  const NAME = { filter: '색 필터', splitter: '빔 분할기', mirror: '평면거울', grating: '회절격자', block: '유리판', rt: '직각 프리즘', prism: '분산 프리즘' };
  const STAGE_UI = [
    { eq: 'θ<sub>r</sub> = θ<sub>i</sub>', band: 'linear-gradient(90deg,#9aa6b0,#ffffff,#9aa6b0)' },
    { eq: 'n<sub>1</sub> sin θ<sub>1</sub> = n<sub>2</sub> sin θ<sub>2</sub>', band: 'linear-gradient(90deg,#6fd9f5,#d8f7ff,#6fd9f5)' },
    { eq: 'd (sin θ<sub>m</sub> − sin θ<sub>i</sub>) = mλ', band: 'linear-gradient(90deg,#ff3b2f,#ffb02e,#f6ff4a,#46ff64,#3fd0ff,#5a6bff,#9a4dff)' },
    { eq: 'I = I<sub>1</sub> + I<sub>2</sub> + 2√(I<sub>1</sub>I<sub>2</sub>) cos Δφ', band: 'repeating-linear-gradient(90deg,#ff4a3d 0 5px,#3a1512 5px 14px)' },
  ];
  const ICON = {
    move: 'M0-7V7M-7 0H7M0-7l-3 3M0-7l3 3M0 7l-3-3M0 7l3-3M-7 0l3-3M-7 0l3 3M7 0l-3-3M7 0l-3 3',
    rot: 'M5.6-3.2A6.5 6.5 0 1 0 6.4 1.2M5.6-3.2l-.4-4M5.6-3.2l-4 .6',
    set: 'M-6 6V-6M-2 6V-6M2 6V-6M6 6V-6',
    fixed: 'M-4-4L4 4M4-4L-4 4',
  };
  ICON.slide = ICON.move;
  const KIND_TEXT = { slide: '옮기기만', move: '옮기기 · 돌리기', rot: '돌리기만', set: '격자상수만', fixed: '고정' };
  const kind = p => p.move && !p.rot ? 'slide' : p.move ? 'move' : p.rot ? 'rot' : p.choices ? 'set' : 'fixed';
  const iconSvg = k => `<svg class="ico" viewBox="-12 -12 24 24" aria-hidden="true">${k === 'fixed'
    ? '<path d="M0-11 9.5-5.5V5.5L0 11-9.5 5.5V-5.5Z" fill="#6b7f82"/>'
    : '<circle r="11" fill="#ffd400"/>'}<path d="${ICON[k]}" stroke="${k === 'fixed' ? '#1d2f31' : '#141200'}" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

  const store = {
    get: (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
    set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
  };
  const PUZZLES = [...LEVELS];
  LEVELS.push(LAB);
  const done = new Set(store.get('snellbox.done', []));
  let openAll = store.get('snellbox.all', false);
  const R = '#ff4a3d', G = '#4dff6e', V = '#a35cff';
  const beam = (pts, c, o = 1) => `<polyline points="${pts}" fill="none" stroke="${c}" stroke-width="7" stroke-opacity="${0.18 * o}" stroke-linecap="round" stroke-linejoin="round"/><polyline points="${pts}" fill="none" stroke="${c}" stroke-width="2.4" stroke-opacity="${o}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const laser = (x, y) => `<rect x="${x - 14}" y="${y - 6}" width="18" height="12" rx="3" fill="#e6ecee"/>`;
  const INTRO = {
    mirror: { name: '평면거울', text: '들어온 각도 그대로 튕겨 낸다. 앞뒤와 옆면 모두.', how: '둘레 링을 끌어 돌린다. 15°마다 살짝 걸린다.',
      svg: `${laser(14, 62)}${beam('8,62 80,62 80,10', R)}<line x1="66" y1="76" x2="94" y2="48" stroke="#fff" stroke-width="5" stroke-linecap="round"/><path d="M96 60a16 16 0 0 0-10-14" stroke="#ffd400" stroke-width="2" fill="none"/>` },
    forbid: { name: '경보 센서', text: '빛이 닿으면 경보. 울리는 동안은 클리어 불가.', how: '닿기 전에 가로채라.',
      svg: `${laser(14, 45)}${beam('8,45 118,45', R)}<circle cx="132" cy="45" r="16" fill="#ffd400"/><circle cx="132" cy="45" r="10" fill="#ff3b2f"/><path d="M127 40l10 10M137 40l-10 10" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/>` },
    splitter: { name: '빔 분할기', text: '반은 반사, 반은 통과. 한 줄기로 두 곳을 켠다.', how: '돌려서 반사되는 쪽을 정한다.',
      svg: `${laser(14, 50)}${beam('8,50 80,50 152,50', G, 0.7)}${beam('80,50 80,6', G, 0.7)}<rect x="66" y="36" width="28" height="28" fill="rgba(150,230,255,.18)" stroke="#bef0ff" stroke-width="1.8"/><line x1="66" y1="64" x2="94" y2="36" stroke="#96e6ff" stroke-width="3" stroke-dasharray="5 3"/>` },
    block: { name: '유리판', text: '비스듬히 지난 빛은 방향 그대로, 옆으로만 밀린다. 많이 기울일수록 많이.', how: '돌리기만 된다.',
      svg: `${laser(14, 34)}<polygon points="56,18 78,10 104,72 82,80" fill="rgba(190,220,255,.3)" stroke="#cfe6ff" stroke-width="2"/>${beam('8,34 62,34 98,56 152,56', R)}` },
    rt: { name: '직각 프리즘', text: '임계각보다 비스듬히 닿은 빛은 못 나가고 전부 반사된다(전반사). 거울 대신.', how: '빗면이 빛을 45°로 받게.',
      svg: `${laser(14, 62)}<polygon points="56,40 56,84 100,40" fill="rgba(180,250,240,.3)" stroke="#bff8ee" stroke-width="2"/>${beam('8,62 78,62 78,6', G)}` },
    prism: { name: '분산 프리즘', text: '굴절률이 색마다 달라 보라가 더 꺾인다. 백색광이 무지개로.', how: '돌려서 색이 나가는 방향을 맞춘다.',
      svg: `${laser(14, 58)}${beam('8,58 58,50', '#fff')}<polygon points="76,8 106,74 46,74" fill="rgba(190,220,255,.3)" stroke="#cfe6ff" stroke-width="2"/>${beam('58,50 92,48 154,54', R)}${beam('58,50 92,50 154,68', G)}${beam('58,50 92,52 154,84', V)}` },
    grating: { name: '회절격자', text: '촘촘한 줄무늬가 빛을 여러 차수로 가른다. 0차는 직진, ±1차는 d sin θ = λ.', how: '빔에 수직이면 ±1차가 대칭으로 벌어진다.',
      svg: `${laser(14, 45)}${beam('8,45 60,45 154,45', G)}${beam('60,45 154,80', G, 0.6)}${beam('60,45 154,10', G, 0.6)}<line x1="60" y1="16" x2="60" y2="74" stroke="url(#rb)" stroke-width="6"/><defs><linearGradient id="rb" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff4d6d"/><stop offset=".5" stop-color="#3dffa0"/><stop offset="1" stop-color="#b04dff"/></linearGradient></defs>` },
    wave: { name: '빛은 파동', text: '같은 레이저의 빛이 갈라졌다 다시 만나면, 마루끼리 겹치면 밝고 마루와 골이 겹치면 사라진다. 빔 위의 눈금이 마루.', how: '실제 파장은 1 mm의 1/1500쯤. 화면에선 약 7만 7천 배로 키웠다. 구멍 한 칸 = 빨강 마루 간격의 1/4.',
      svg: `${[0, 1].map(j => { const y = 24 + j * 44, sh = j ? Math.PI : 0, w = (o, a) => Array.from({ length: 41 }, (_, i) => `${8 + i * 2.2},${y + a * Math.sin(i * 0.55 + o)}`).join(' ');
        return beam(w(0, 7), R, 0.55) + beam(w(sh, 7), R, 0.55) + `<text x="104" y="${y + 4}" fill="#fff4d6" font-size="11" font-weight="700">=</text>` + (j ? beam(`116,${y} 154,${y}`, R, 0.15) : beam(Array.from({ length: 18 }, (_, i) => `${116 + i * 2.2},${y + 13 * Math.sin(i * 0.55)}`).join(' '), R)); }).join('')}` },
    tray: { name: '트레이', text: '아래 트레이의 부품은 끌어서 보드에 놓는다. 보드 밖으로 끌어내면 트레이로 돌아간다.', how: '숫자는 남은 개수. 어디에 무엇을 놓을지가 퍼즐이다.',
      svg: `${laser(14, 30)}${beam('8,30 110,30 110,86', R)}<line x1="96" y1="16" x2="124" y2="44" stroke="#fff" stroke-width="5" stroke-linecap="round"/><rect x="18" y="56" width="40" height="30" rx="7" fill="#14353a" stroke="#ffd400" stroke-width="2"/><line x1="28" y1="78" x2="48" y2="62" stroke="#fff" stroke-width="4" stroke-linecap="round"/><path d="M60 70q20-10 34-30" stroke="#ffd400" stroke-width="2" fill="none" stroke-dasharray="3 4"/>` },
    gate: { name: '문', text: '줄무늬 문은 점선으로 이어진 검출기가 켜지면 열린다. 검출기가 꺼지면 다시 닫힌다.', how: '먼저 열쇠가 되는 검출기부터.',
      svg: `<circle cx="30" cy="22" r="11" fill="#4dff6e"/><path d="M30 33Q60 70 100 60" stroke="#ffd400" stroke-width="2" fill="none" stroke-dasharray="2 6"/><rect x="100" y="24" width="16" height="60" rx="3" fill="#2a2410" stroke="#ffd400" stroke-width="2" stroke-dasharray="5 4"/>${beam('8,54 154,54', G)}` },
    relay: { name: '릴레이', text: '흐린 레이저는 점선으로 이어진 검출기가 켜져야 빛을 낸다. 한 빛이 다음 빛을 깨운다.', how: '꺼진 레이저의 빛길도 미리 생각해 두자.',
      svg: `${laser(18, 24)}${beam('12,24 60,24', R)}<circle cx="68" cy="24" r="9" fill="#ff4a3d"/><path d="M68 33Q60 60 30 66" stroke="#ffd400" stroke-width="2" fill="none" stroke-dasharray="2 6"/>${laser(28, 66)}${beam('22,66 154,66', G)}` },
    filter: { name: '색 필터', text: '제 색만 통과시키고 나머지는 흡수한다. 필터의 모양이 통과하는 색이다.', how: '빔을 가로지르게 세우기만 하면 된다.',
      svg: `${laser(14, 45)}${beam('8,45 76,45', '#fff')}<line x1="80" y1="22" x2="80" y2="68" stroke="${R}" stroke-width="7" stroke-linecap="round" opacity=".8"/>${beam('84,45 154,45', R)}` },
    lpm: { name: '격자상수', text: '1 mm당 줄 수를 바꾼다. 촘촘할수록(d가 작을수록) 크게 꺾인다.', how: '보드 아래 버튼. 버튼마다 1차 회절각이 적혀 있다.',
      svg: `${beam('6,45 24,45 76,45', G)}${beam('24,45 76,56', G, 0.6)}${beam('24,45 76,34', G, 0.6)}<g stroke="#cfd8da" stroke-width="1.4">${[30, 38, 46, 54, 62].map(y => `<line x1="20" x2="28" y1="${y - 4}" y2="${y - 4}"/>`).join('')}</g>${beam('84,45 102,45 156,45', G)}${beam('102,45 156,86', G, 0.6)}${beam('102,45 156,4', G, 0.6)}<g stroke="#cfd8da" stroke-width="1.2">${Array.from({ length: 13 }, (_, i) => `<line x1="98" x2="106" y1="${22 + i * 4}" y2="${22 + i * 4}"/>`).join('')}</g>` },
  };
  const unlocked = i => openAll || i === 0 || done.has(LEVELS[i - 1].id) || done.has(LEVELS[i].id);

  let cb = store.get('snellbox.cb', false), muted = store.get('snellbox.mute', false), info = store.get('snellbox.info', innerWidth > 640);
  const col = lam => PAL[lam]?.[cb ? 1 : 0];
  const lamName = lam => LAMNAMES[cb ? 1 : 0][lam];

  let lvl = 0, pieces = [], sel = -1, undo = [], result = null, showHint = 0, demo = false, screen = 'title';
  let port = false, board = null, drag = null, lift = [], ops = 0, lastTag = '', lastAt = 0;

  let ac = null;
  const audio = () => {
    if (!ac) { try { ac = new AudioContext(); } catch { return null; } }
    if (ac.state === 'suspended') ac.resume().catch(() => {});
    return ac;
  };
  function tone(f, { dur = 0.08, type = 'sine', vol = 0.08, to = 0, at = 0 } = {}) {
    if (muted || demo || !ac || ac.state !== 'running') return;
    const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(ac.destination);
    o.start(t); o.stop(t + dur + 0.03);
  }
  let snapAt = 0;
  const sfx = {
    pick: () => tone(520, { dur: 0.07, type: 'triangle', vol: 0.06, to: 820 }),
    drop: () => { tone(190, { dur: 0.11, type: 'triangle', vol: 0.13, to: 85 }); tone(2600, { dur: 0.015, type: 'square', vol: 0.012 }); },
    snap: () => { const n = performance.now(); if (n - snapAt > 28) { snapAt = n; tone(1150, { dur: 0.022, type: 'triangle', vol: 0.03 }); } },
    tick: big => tone(big ? 2300 : 1600, { dur: big ? 0.03 : 0.016, type: 'square', vol: big ? 0.03 : 0.011 }),
    lit: lam => { const f = 440 * 650 / lam; tone(f, { dur: 0.6, vol: 0.07 }); tone(f * 2, { dur: 0.4, vol: 0.022, at: 0.012 }); },
    off: () => tone(330, { dur: 0.12, vol: 0.03, to: 220 }),
    win: () => [1, 1.26, 1.5, 2].forEach((m, i) => { tone(523 * m, { dur: 0.7, type: 'triangle', vol: 0.06, at: i * 0.085 }); tone(523 * m * 2, { dur: 0.5, vol: 0.015, at: i * 0.085 + 0.01 }); }),
    alarm: () => { tone(240, { dur: 0.22, type: 'sawtooth', vol: 0.045, to: 170 }); tone(254, { dur: 0.22, type: 'sawtooth', vol: 0.035, to: 180 }); },
    ui: () => tone(760, { dur: 0.03, type: 'triangle', vol: 0.03 }),
    deny: () => tone(140, { dur: 0.08, type: 'square', vol: 0.03 }),
    gate: () => { tone(300, { dur: 0.25, type: 'sawtooth', vol: 0.025, to: 600 }); tone(900, { dur: 0.12, type: 'triangle', vol: 0.04, at: 0.2 }); },
  };
  const buzz = p => { if (!demo) try { navigator.vibrate?.(p); } catch {} };

  // Generated rather than recorded, so the game ships without audio files or licences.
  const music = (() => {
    const BPM = 76, EIGHTH = 60 / BPM / 2;
    const midi = n => 440 * 2 ** ((n - 69) / 12);
    const SONGS = {
      title: { root: 62, chords: [[0, 4, 7, 11], [-3, 2, 5, 9], [-5, 2, 4, 7], [-3, 0, 4, 7]], scale: [0, 2, 4, 7, 9, 11], arp: [0, 1, 2, 3, 2, 1, 3, 2], dens: 1 },
      s0: { root: 62, chords: [[0, 4, 7, 11], [5, 9, 12, 16], [-3, 0, 4, 7], [-5, -1, 2, 7]], scale: [0, 2, 4, 7, 9], dens: 0.32 },
      s1: { root: 64, chords: [[0, 3, 7, 10], [-4, 0, 3, 7], [-7, -3, 0, 5], [-2, 2, 5, 9]], scale: [0, 3, 5, 7, 10], dens: 0.3 },
      s2: { root: 61, chords: [[0, 4, 7, 11], [2, 6, 9, 13], [-3, 1, 4, 8], [-1, 2, 6, 9]], scale: [0, 2, 4, 6, 7, 11], dens: 0.36 },
      s3: { root: 60, chords: [[0, 4, 8, 14], [2, 6, 10, 14], [-2, 2, 6, 10], [0, 4, 7, 11]], scale: [0, 2, 4, 6, 8, 10], dens: 0.28 },
    };
    let on = store.get('snellbox.music', true), song = 'title', bus = null, wet = null, timer = 0, next = 0, step = 0, duck = 1;
    const ready = () => on && !muted && ac && ac.state === 'running';
    function graph() {
      if (bus) return;
      bus = ac.createGain(); bus.gain.value = 0;
      const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2600;
      const d = ac.createDelay(1); d.delayTime.value = EIGHTH * 3;
      const fb = ac.createGain(); fb.gain.value = 0.38;
      wet = ac.createGain(); wet.gain.value = 0.3;
      const comp = ac.createDynamicsCompressor();
      bus.connect(lp).connect(comp).connect(ac.destination);
      lp.connect(d).connect(fb).connect(d);
      d.connect(wet).connect(comp);
    }
    function voice(f, t, dur, { type = 'sine', vol = 0.05, atk = 0.01, det = 0 } = {}) {
      const g = ac.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol, t + atk);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      g.connect(bus);
      for (const c of det ? [-det, det] : [0]) {
        const o = ac.createOscillator(); o.type = type; o.frequency.value = f; o.detune.value = c;
        o.connect(g); o.start(t); o.stop(t + dur + 0.05);
      }
    }
    function schedule() {
      if (!ready()) return;
      const S = SONGS[song];
      while (next < ac.currentTime + 0.25) {
        const bar = Math.floor(step / 8) % S.chords.length, ch = S.chords[bar], k = step % 8;
        if (k === 0) {
          for (const n of ch) voice(midi(S.root + n), next, EIGHTH * 8.6, { type: 'triangle', vol: 0.03 * duck, atk: 0.9, det: 7 });
          voice(midi(S.root - 12 + ch[0]), next, EIGHTH * 7, { type: 'triangle', vol: 0.07 * duck, atk: 0.05 });
        }
        if (S.arp) {
          const n = ch[S.arp[k]] + 12;
          voice(midi(S.root + 12 + n), next, EIGHTH * 1.6, { type: 'triangle', vol: 0.06 * duck });
        } else if (Math.random() < S.dens) {
          const n = S.scale[Math.floor(Math.random() * S.scale.length)] + (Math.random() < 0.35 ? 12 : 0);
          voice(midi(S.root + 12 + n), next, EIGHTH * 3, { type: 'triangle', vol: 0.07 * duck, atk: 0.004 });
        }
        next += EIGHTH; step++;
      }
    }
    function fade(to, sec) {
      const t = ac.currentTime;
      bus.gain.cancelScheduledValues(t);
      bus.gain.setValueAtTime(bus.gain.value, t);
      bus.gain.linearRampToValueAtTime(to, t + sec);
    }
    function sync() {
      if (!ac || ac.state !== 'running') return;
      graph();
      if (ready()) {
        if (!timer) { next = ac.currentTime + 0.1; timer = setInterval(schedule, 100); }
        fade(1, 1.5);
      } else if (timer) {
        fade(0, 0.4); clearInterval(timer); timer = 0;
      }
    }
    return {
      sync,
      get on() { return on; },
      toggle() { on = !on; store.set('snellbox.music', on); sync(); },
      play(name) {
        if (name === song) return;
        song = name; step = 0;
        if (bus && ac) { fade(0, 0.3); setTimeout(() => { next = ac.currentTime + 0.1; if (ready()) fade(1, 1.8); }, 320); }
      },
      duck(sec) { duck = 0.35; setTimeout(() => { duck = 1; }, sec * 1000); },
    };
  })();
  const unlock = () => {
    const c = audio();
    if (c && !c.onstatechange) c.onstatechange = music.sync;
    setTimeout(music.sync, 0);
  };
  addEventListener('pointerdown', unlock, true);
  addEventListener('keydown', unlock, true);

  const fx = { gate: new Map(), t: 0, flow: 0, introT: 0, hit: 0, shake: 0, flash: 0, flashCol: '#fff', charge: [], full: [], warm: [], wasBurnt: [], won: false, parts: [], rings: [] };
  const pose = p => ({ x: p.x, y: p.y, a: p.ta ?? p.a, lpm: p.lpm, off: p.off });
  const freshPieces = L => L.pieces.map(p => ({ ...p, ta: p.a, off: !!p.tray }));
  const settle = p => { p.ta = p.a; p.tick = Math.floor(p.a); };
  const angDiff = (a, b) => ((b - a + 540) % 360) - 180;
  const lams = () => [...new Set(LEVELS[lvl].lasers.flatMap(l => l.lam))];

  function load(i, saved, asDemo = false) {
    lvl = i;
    demo = asDemo;
    const L = LEVELS[i];
    pieces = freshPieces(L);
    if (asDemo) pieces.forEach(p => Object.assign(p, p.sol, { off: false }));
    else if (saved?.length === pieces.length) saved.forEach((s, j) => Object.assign(pieces[j], s));
    pieces.forEach(settle);
    sel = asDemo ? -1 : pieces.findIndex(p => !p.off && (p.move || p.rot || p.choices));
    undo = []; ops = 0; lastTag = ''; showHint = 0;
    fx.stageWasDone = LEVELS.filter(l => l.stage === L.stage).every(l => done.has(l.id));
    $('introWrap').hidden = true;
    if (screen === 'game' && !asDemo) music.play(L.lab ? 'title' : `s${L.stage}`);
    Object.assign(fx, { introT: 0, hit: 0, shake: 0, flash: 0, charge: L.targets.map(() => 0), full: L.targets.map(() => false), warm: L.targets.map(() => 0), wasBurnt: [], won: false, parts: [], rings: [] });
    lift = pieces.map(() => 0);
    $('win').classList.remove('on', 'mini');
    $('code').textContent = L.code;
    $('lvname').textContent = L.name;
    $('goal').textContent = L.goal;
    $('hint').textContent = L.hint;
    $('hint').hidden = true;
    $('hintBtn').setAttribute('aria-pressed', 'false');
    update();
  }

  function snapshotUndo(tag = '') {
    const n = performance.now();
    if (tag && tag === lastTag && n - lastAt < 800) { lastAt = n; return; }
    lastTag = tag; lastAt = n;
    undo.push(JSON.stringify(pieces.map(pose)));
    ops++;
    if (undo.length > 200) undo.shift();
  }
  function doUndo() {
    const s = undo.pop();
    if (!s) return;
    JSON.parse(s).forEach((q, j) => { const p = pieces[j]; Object.assign(p, q, { a: p.a, ta: q.a }); });
    lastTag = '';
    sfx.drop();
    update();
  }
  function rotate(by) {
    const p = pieces[sel];
    if (!p?.rot) { if (p) sfx.deny(); return; }
    snapshotUndo(`r${sel}`);
    p.ta = norm(p.ta + by);
    if (reduce) { p.a = p.ta; update(); }
  }
  function move(dx, dy) {
    const p = pieces[sel];
    if (!p?.move) { if (p) sfx.deny(); return; }
    snapshotUndo(`m${sel}`);
    p.x = clamp(p.x + dx, 25, W - 25);
    p.y = clamp(p.y + dy, 25, H - 25);
    sfx.snap();
    update();
  }
  function setLpm(v) {
    const p = pieces[sel];
    if (!p?.choices || v === p.lpm) return;
    snapshotUndo();
    p.lpm = v;
    sfx.tick(true);
    update();
  }
  const stepLpm = by => { const p = pieces[sel]; if (p?.choices) setLpm(p.choices[clamp(p.choices.indexOf(p.lpm) + by, 0, p.choices.length - 1)]); };

  function segDist(px, py, [ax, ay], [bx, by]) {
    const dx = bx - ax, dy = by - ay;
    const t = clamp(((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1);
    return Math.hypot(px - ax - t * dx, py - ay - t * dy);
  }

  const trayKey = p => `${p.type}|${p.pass ?? ''}|${p.glass ?? ''}|${p.len ?? p.size ?? ''}`;
  const TRAY_SVG = {
    mirror: '<path d="M6 26 26 6" stroke="#e8eef0" stroke-width="5" stroke-linecap="round"/>',
    splitter: '<path d="M6 6H26V26H6Z" fill="rgba(150,230,255,.18)" stroke="#bef0ff" stroke-width="1.8"/><path d="M6 26 26 6" stroke="#96e6ff" stroke-width="3" stroke-dasharray="4 3"/>',
    rt: '<path d="M7 25V7h0L25 25Z" fill="rgba(180,250,240,.35)" stroke="#bff8ee" stroke-width="2"/>',
    prism: '<path d="M16 5 27 26H5Z" fill="rgba(190,220,255,.35)" stroke="#cfe6ff" stroke-width="2"/>',
    block: '<rect x="11" y="5" width="10" height="22" rx="1" fill="rgba(190,220,255,.35)" stroke="#cfe6ff" stroke-width="2"/>',
    grating: '<path d="M16 4v24" stroke="#b9a0ff" stroke-width="5"/>',
  };
  const traySvg = p => `<svg viewBox="0 0 32 32" width="30" height="30">${p.type === 'filter'
    ? `<path d="M6 26 26 6" stroke="${col(p.pass)}" stroke-width="7" stroke-linecap="round" opacity=".75"/><g transform="translate(16 16) scale(4)"><path d="${SHAPE[p.pass]}" fill="#0b1d20"/></g>`
    : TRAY_SVG[p.type] ?? ''}</svg>`;
  function renderTray() {
    const L = LEVELS[lvl], has = !demo && L.pieces.some(p => p.tray);
    $('tray').hidden = !has;
    if (!has) return;
    const groups = new Map();
    for (const p of pieces) if (p.tray) { const k = trayKey(p); const g = groups.get(k) ?? { p, n: 0 }; if (p.off) g.n++; groups.set(k, g); }
    const html = [...groups.entries()].map(([k, g]) =>
      `<button type="button" class="chip${g.n ? '' : ' empty'}" data-k="${k}" aria-label="${NAME[g.p.type]} ${g.n}개">${traySvg(g.p)}<b>${g.n}</b></button>`).join('');
    if ($('tray').dataset.html !== html) { $('tray').dataset.html = html; $('tray').innerHTML = html; }
  }
  function update() {
    const L = LEVELS[lvl];
    renderTray();
    for (const p of pieces) {
      const f = Math.floor(p.a);
      if (p.tick !== undefined && f !== p.tick && !demo) { sfx.tick(((f % 15) + 15) % 15 === 0 || ((p.tick % 15) + 15) % 15 === 0); }
      p.tick = f;
    }
    result = Engine.trace(L, pieces);
    if (!demo && result.solved && !done.has(L.id)) { done.add(L.id); store.set('snellbox.done', [...done]); }
    fx.warm = L.targets.map(tg => {
      let m = Infinity;
      for (const b of result.beams) if (b.I >= 0.04 && (!tg.lam || b.lam === tg.lam)) m = Math.min(m, segDist(tg.x, tg.y, [b.x1, b.y1], [b.x2, b.y2]));
      return clamp(1 - (m - 18) / 70, 0, 1);
    });
    (L.forbid ?? []).forEach((f, i) => {
      if (result.burnt[i] && !fx.wasBurnt[i] && fx.introT > 0.8) {
        fx.shake = 9; fx.flash = 0.7; fx.flashCol = '#ff3b2f';
        sfx.alarm(); buzz(60); burst(f.x, f.y, '#ff3b2f', 18);
      }
    });
    fx.wasBurnt = [...result.burnt];
    const p = pieces[sel];
    $('undo').disabled = !undo.length;
    for (const k of ['r-5', 'r-1', 'r+1', 'r+5']) $(k).disabled = !p?.rot;
    $('lpm').hidden = !p?.choices;
    if (p?.choices) $('lpm').innerHTML = p.choices.map(c => {
      const n = Math.round(c / 100);
      const bars = Array.from({ length: n }, (_, j) => { const x = (3 + j * 46 / Math.max(1, n - 1)).toFixed(1); return `<line x1="${x}" x2="${x}" y1="1" y2="15"/>`; }).join('');
      const th = lams().map(l => { const v = l * c / 1e6; return v <= 1 ? `${deg(Math.asin(v)).toFixed(1)}°` : '없음'; }).join(' · ');
      return `<button type="button" data-lpm="${c}" aria-pressed="${c === p.lpm}"><svg viewBox="0 0 52 16" aria-hidden="true"><g stroke="currentColor" stroke-width="1.6">${bars}</g></svg><b>${c}</b><span>/mm · 1차 ${th}</span></button>`;
    }).join('');
    pipsRender();
    readout();
    window.claude?.hot?.snapshot?.(() => ({ screen, id: LEVELS[lvl].id, poses: demo ? null : pieces.map(pose) }));
  }

  function pipsRender() {
    const L = LEVELS[lvl];
    $('pips').innerHTML = L.targets.map((t, i) => {
      const c = col(t.lam) ?? '#ffffff', on = fx.full[i];
      return `<span class="pip${on ? ' on' : ''}" title="${lamName(t.lam) ?? '아무 색'} ${on ? '켜짐' : '꺼짐'}" style="border-color:${c};background:${on ? c : 'transparent'}">${glyphSvg(t.lam, on ? '#0b1d20' : c)}</span>`;
    }).join('') + (L.forbid ?? []).map((_, i) =>
      `<span class="pip al" title="경보 센서 ${result?.burnt[i] ? '울림' : '조용함'}" style="border-color:#ff5a4a;background:${result?.burnt[i] ? '#ff5a4a' : 'transparent'}"></span>`).join('');
  }

  const mm = v => Number.isInteger(v) ? v : v.toFixed(1);
  function readout() {
    const card = $('card'), p = pieces[sel];
    card.hidden = !info || demo || !p;
    if (card.hidden) return;
    const head = [NAME[p.type]];
    if (p.glass) head.push(Engine.GLASS[p.glass].label);
    if (p.type === 'grating') head.push(`${p.lpm}/mm`);
    if (p.type === 'prism') head.push(`꼭지각 ${p.apex}°`);
    const lines = [`<h3>${iconSvg(kind(p))}${head.join(' · ')}</h3>`, `<p class="k">${KIND_TEXT[kind(p)]} · (${mm(p.x)}, ${mm(p.y)}) mm · ${(p.ta ?? p.a).toFixed(1)}°</p>`];
    const ev = result.events.filter(e => e.piece === sel).slice(0, 6);
    const f = v => `${v.toFixed(1)}°`;
    for (const e of ev) {
      const c = `<span style="color:${col(e.lam)}">${e.lam}</span>`;
      if (e.kind === 'pass') lines.push(`<p>${c} 통과</p>`);
      if (e.kind === 'absorb') lines.push(`<p>${c} 흡수</p>`);
      if (e.kind === 'split') lines.push(`<p>${c} 입사 ${f(e.inc)} · 반사 50% · 통과 50%</p>`);
      if (e.kind === 'reflect') lines.push(`<p>${c} 입사 ${f(e.inc)} = 반사 ${f(e.inc)}</p>`);
      if (e.kind === 'enter') lines.push(`<p>${c} 들어감 ${f(e.inc)} → ${f(e.out)} · n ${e.n.toFixed(3)}</p>`);
      if (e.kind === 'exit') lines.push(`<p>${c} 나감 ${f(e.inc)} → ${f(e.out)}</p>`);
      if (e.kind === 'tir') lines.push(`<p>${c} 전반사 ${f(e.inc)} > 임계 ${f(e.crit)}</p>`);
      if (e.kind === 'diffract') lines.push(`<p>${c} ${e.orders.filter(o => Math.abs(o.m) === 1).map(o => `m=${o.m > 0 ? '+' : '−'}1 ${f(o.th)}`).join(' · ')}</p>`);
    }
    if (!ev.length) lines.push('<p class="k">빛이 아직 안 닿음</p>');
    card.innerHTML = lines.join('');
  }

  const easeBack = k => { const c = 1.7; return 1 + (c + 1) * (k - 1) ** 3 + c * (k - 1) ** 2; };
  const intro = i => {
    if (reduce) return { a: 1, dy: 0 };
    const k = clamp((fx.introT - i * 0.09) / 0.4, 0, 1);
    return { a: Math.min(1, k * 2.5), dy: (1 - easeBack(k)) * -38 };
  };
  const beamOn = () => reduce ? 1 : clamp((fx.introT - 0.35 - pieces.length * 0.09) / 0.25, 0, 1);
  function burst(x, y, c, n) {
    if (reduce) return;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = 70 + Math.random() * 190, life = 0.45 + Math.random() * 0.5;
      fx.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life, max: life, c, sz: 1.5 + Math.random() * 2.5 });
    }
  }
  function ring(x, y, c, big = false) {
    if (reduce) return;
    fx.rings.push({ x, y, r: big ? 20 : 14, vr: big ? 260 : 150, life: big ? 0.7 : 0.45, max: big ? 0.7 : 0.45, c, w: big ? 4 : 2.5 });
  }

  function celebrate() {
    if (!reduce) {
      const cs = lams().map(col).concat(['#ffd400', '#fff4d6']);
      for (let k = 0; k < 9; k++) setTimeout(() => {
        const x = 120 + Math.random() * (W - 240), y = 80 + Math.random() * (H - 160), c = cs[k % cs.length];
        burst(x, y, c, 22); ring(x, y, c, true);
      }, 250 + k * 140);
    }
    [0, 4, 7, 12, 16].forEach((n, k) => tone(392 * 2 ** (n / 12), { dur: 0.9, type: 'triangle', vol: 0.05, at: 0.5 + k * 0.11 }));
    music.duck(4); buzz([30, 60, 30, 60, 60]);
  }
  function showWin() {
    const L = LEVELS[lvl];
    const nx = PUZZLES[lvl + 1];
    $('wnext').textContent = nx ? `다음 ${nx.code} ${nx.name}${nx.intro ? ` · 새로 나옴: ${INTRO[nx.intro].name}` : ''}` : '';
    const stageDone = LEVELS.filter(l => l.stage === L.stage).every(l => done.has(l.id));
    const all = PUZZLES.every(l => done.has(l.id));
    $('winsmall').textContent = all ? 'ALL CLEAR' : stageDone ? `STAGE ${L.stage + 1} CLEAR` : 'CLEAR';
    $('wintext').textContent = `${L.code} ${L.name}`;
    const fresh = stageDone && !fx.stageWasDone;
    $('winsub').textContent = all && fresh ? '모든 스테이지를 깼다' : fresh && STAGES[L.stage + 1] ? `STAGE ${L.stage + 2} ${STAGES[L.stage + 1].name} 열림` : '';
    $('winsub').hidden = !$('winsub').textContent;
    if (fresh) celebrate();
    $('next2').hidden = lvl >= PUZZLES.length - 1;
    $('win').classList.remove('mini');
    $('win').classList.add('on');
  }

  function step(dt) {
    const L = LEVELS[lvl];
    fx.introT += dt;
    if (fx.hit > 0) fx.hit -= dt;
    else { fx.t += dt; fx.flow += dt * 150; }
    let turned = false;
    for (const p of pieces) {
      const d = angDiff(p.a, p.ta);
      if (Math.abs(d) < 0.005) continue;
      p.a = Math.abs(d) < 0.02 ? p.ta : norm(p.a + d * Math.min(1, dt * 20));
      turned = true;
    }
    if (turned) update();
    for (const o of LEVELS[lvl].obstacles ?? []) if (o.gate !== undefined && result) {
      const v = fx.gate.get(o) ?? 0, g = result.on.has(o.gate) ? 1 : 0;
      if (g && v < 0.02 && !fx.gateSnd?.has(o)) { (fx.gateSnd ??= new Set()).add(o); sfx.gate(); }
      if (!g) fx.gateSnd?.delete(o);
      fx.gate.set(o, v + (g - v) * Math.min(1, dt * (reduce ? 99 : 7)));
    }
    lift = pieces.map((_, i) => { const v = lift[i] ?? 0, g = drag?.i === i ? 1 : 0; return v + (g - v) * Math.min(1, dt * 16); });
    if (!result) return;
    const on = beamOn() >= 1;
    let changed = false;
    L.targets.forEach((tg, i) => {
      const lit = on && (tg.lam ? result.lit[i].has(tg.lam) : result.lit[i].size > 0);
      if (lit) {
        fx.charge[i] = Math.min(1, fx.charge[i] + dt * (reduce ? 99 : 3.4));
        if (fx.charge[i] >= 1 && !fx.full[i]) {
          fx.full[i] = true; changed = true;
          const c = col(tg.lam) ?? '#ffffff';
          burst(tg.x, tg.y, c, 16); ring(tg.x, tg.y, c);
          sfx.lit(tg.lam ?? 532); buzz(12);
        }
      } else {
        fx.charge[i] = Math.max(0, fx.charge[i] - dt * 6);
        if (fx.full[i]) { fx.full[i] = false; changed = true; sfx.off(); }
      }
    });
    if (changed) pipsRender();
    const all = !demo && result.solved && fx.full.every(Boolean);
    if (all && !fx.won) {
      fx.won = true; fx.hit = reduce ? 0 : 0.14; fx.flash = 1; fx.flashCol = '#ffffff';
      sfx.win(); music.duck(3); buzz([20, 40, 30]);
      L.targets.forEach(tg => { const c = col(tg.lam) ?? '#fff'; burst(tg.x, tg.y, c, 36); ring(tg.x, tg.y, c, true); });
      showWin();
    } else if (!all && fx.won) {
      fx.won = false;
      $('win').classList.remove('on', 'mini');
    }
    fx.shake *= Math.exp(-dt * 12);
    fx.flash = Math.max(0, fx.flash - dt * 2.6);
    for (const p of fx.parts) { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 1 - dt * 2.2; p.vy *= 1 - dt * 2.2; p.life -= dt; }
    fx.parts = fx.parts.filter(p => p.life > 0);
    for (const r of fx.rings) { r.r += r.vr * dt; r.vr *= 1 - dt * 3; r.life -= dt; }
    fx.rings = fx.rings.filter(r => r.life > 0);
  }

  function rrect(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }
  function poly(g, pts) { g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); }

  function makeBoard() {
    const c = document.createElement('canvas');
    c.width = cv.width; c.height = cv.height;
    const g = c.getContext('2d'), s = scale();
    g.setTransform(...worldXf(s, 0, 0));
    const base = g.createLinearGradient(0, 0, W * 0.3, H);
    base.addColorStop(0, '#1d4a50'); base.addColorStop(1, '#123236');
    g.fillStyle = base; g.fillRect(0, 0, W, H);
    for (let x = 12.5; x < W; x += 25) for (let y = 12.5; y < H; y += 25) {
      g.fillStyle = 'rgba(255,255,255,.07)'; g.beginPath(); g.arc(x, y + 1, 3.3, 0, 7); g.fill();
      g.fillStyle = '#0a2023'; g.beginPath(); g.arc(x, y, 3.1, 0, 7); g.fill();
    }
    const light = g.createRadialGradient(W * 0.3, -H * 0.2, 50, W * 0.4, H * 0.2, W);
    light.addColorStop(0, 'rgba(190,255,250,.10)'); light.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = light; g.fillRect(0, 0, W, H);
    const vig = g.createRadialGradient(W / 2, H / 2, H * 0.45, W / 2, H / 2, W * 0.62);
    vig.addColorStop(0, 'rgba(0,0,0,0)'); vig.addColorStop(1, 'rgba(0,0,0,.38)');
    g.fillStyle = vig; g.fillRect(0, 0, W, H);
    return c;
  }

  const scale = () => cv.width / (port ? H : W);
  const worldXf = (s, ox, oy) => port ? [0, -s, s, 0, ox, W * s + oy] : [s, 0, 0, s, ox, oy];
  function resize() {
    const m = $('mid'), cs = getComputedStyle(m);
    const aw = m.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight), ah = m.clientHeight;
    const np = ah > aw * 1.05;
    const [bw, bh] = np ? [H, W] : [W, H];
    const w = Math.max(160, Math.min(aw, ah * bw / bh)), h = w * bh / bw;
    cv.style.width = `${w}px`; cv.style.height = `${h}px`;
    const dpr = Math.min(2, devicePixelRatio || 1), pw = Math.round(w * dpr);
    if (pw !== cv.width || np !== port) { port = np; cv.width = pw; cv.height = Math.round(h * dpr); board = null; }
  }

  function drawLaser(l) {
    ctx.save(); ctx.translate(l.x, l.y); ctx.rotate(rad(l.a));
    ctx.fillStyle = 'rgba(0,0,0,.35)'; rrect(ctx, -37, -9, 70, 28, 7); ctx.fill();
    const g = ctx.createLinearGradient(0, -14, 0, 14);
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.55, '#dfe6e8'); g.addColorStop(1, '#a9b6b9');
    ctx.fillStyle = g; rrect(ctx, -42, -14, 70, 28, 7); ctx.fill();
    ctx.fillStyle = '#16292c'; rrect(ctx, -36, -10, 54, 20, 5); ctx.fill();
    ctx.restore();
    const c = Math.cos(rad(l.a)), sn = Math.sin(rad(l.a)), n = l.lam.length;
    l.lam.forEach((lam, k) => { const u = -9 + (k - (n - 1) / 2) * 17; glyph(lam, l.x + u * c, l.y + u * sn, n > 2 ? 5.5 : 6.5, col(lam)); });
    ctx.save(); ctx.translate(l.x, l.y); ctx.rotate(rad(l.a));
    ctx.fillStyle = '#1a2b2e'; rrect(ctx, 22, -10, 10, 20, 3); ctx.fill();
    const lc = l.lam.length > 1 ? '#ffffff' : col(l.lam[0]);
    ctx.fillStyle = lc; ctx.globalAlpha = 0.35; ctx.beginPath(); ctx.arc(31, 0, 8, 0, 7); ctx.fill();
    ctx.globalAlpha = 1; ctx.beginPath(); ctx.arc(31, 0, 3.5, 0, 7); ctx.fill();
    ctx.restore();
  }

  function drawTarget(t, on) {
    const tc = col(t.lam) ?? '#ffffff';
    if (on) {
      const g = ctx.createRadialGradient(t.x, t.y, 4, t.x, t.y, 52);
      g.addColorStop(0, tc); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = 0.6; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(t.x, t.y, 52, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
    }
    ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.beginPath(); ctx.arc(t.x + 3, t.y + 5, 23, 0, 7); ctx.fill();
    const b = ctx.createLinearGradient(t.x, t.y - 23, t.x, t.y + 23);
    b.addColorStop(0, '#ffffff'); b.addColorStop(1, '#a9b6b9');
    ctx.fillStyle = b; ctx.beginPath(); ctx.arc(t.x, t.y, 23, 0, 7); ctx.fill();
    ctx.fillStyle = on ? tc : '#0b1d20'; ctx.beginPath(); ctx.arc(t.x, t.y, 15, 0, 7); ctx.fill();
    ctx.strokeStyle = tc; ctx.lineWidth = 3.5; ctx.setLineDash(DASH[t.lam] ?? []);
    ctx.beginPath(); ctx.arc(t.x, t.y, 18.5, 0, 7); ctx.stroke(); ctx.setLineDash([]);
    if (t.lam) {
      glyph(t.lam, t.x, t.y, 7.5, on ? '#0b1d20' : tc);
    } else if (!on) {
      ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.beginPath(); ctx.arc(t.x - 4, t.y - 5, 4.5, 0, 7); ctx.fill();
    } else {
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.8; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(t.x - 6, t.y); ctx.lineTo(t.x - 1.5, t.y + 5); ctx.lineTo(t.x + 7, t.y - 5); ctx.stroke();
    }
  }

  function drawForbid(f, hit) {
    ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.beginPath(); ctx.arc(f.x + 3, f.y + 5, 23, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffd400'; ctx.beginPath(); ctx.arc(f.x, f.y, 23, 0, 7); ctx.fill();
    ctx.save(); ctx.beginPath(); ctx.arc(f.x, f.y, 23, 0, 7); ctx.clip();
    ctx.strokeStyle = '#141200'; ctx.lineWidth = 4;
    for (let k = -50; k < 50; k += 11) { ctx.beginPath(); ctx.moveTo(f.x + k, f.y - 30); ctx.lineTo(f.x + k + 30, f.y + 30); ctx.stroke(); }
    ctx.restore();
    ctx.fillStyle = hit ? '#ff3b2f' : '#2a0b09'; ctx.beginPath(); ctx.arc(f.x, f.y, 15, 0, 7); ctx.fill();
    ctx.strokeStyle = hit ? '#fff' : '#ff5a4a'; ctx.lineWidth = 3.5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(f.x - 6, f.y - 6); ctx.lineTo(f.x + 6, f.y + 6); ctx.moveTo(f.x + 6, f.y - 6); ctx.lineTo(f.x - 6, f.y + 6); ctx.stroke();
  }

  const wireFrom = (k, x, y, live) => {
    const t = LEVELS[lvl].targets[k];
    ctx.save(); ctx.lineCap = 'round';
    ctx.strokeStyle = live ? '#ffd400' : 'rgba(255,212,0,.28)'; ctx.lineWidth = live ? 2.5 : 2; ctx.setLineDash([2, 7]);
    ctx.lineDashOffset = live && !reduce ? -fx.t * 40 : 0;
    ctx.beginPath(); ctx.moveTo(t.x, t.y); ctx.lineTo(x, y); ctx.stroke(); ctx.restore();
  };
  function drawGate(o, open) {
    const k = fx.gate.get(o) ?? (open ? 1 : 0);
    ctx.save();
    if (k < 0.99) {
      ctx.globalAlpha = 1 - k;
      ctx.fillStyle = 'rgba(0,0,0,.4)'; rrect(ctx, o.x + 5, o.y + 7, o.w, o.h, 6); ctx.fill();
      ctx.fillStyle = '#2a2410'; rrect(ctx, o.x, o.y, o.w, o.h, 6); ctx.fill();
      ctx.save(); rrect(ctx, o.x, o.y, o.w, o.h, 6); ctx.clip();
      ctx.strokeStyle = '#ffd400'; ctx.lineWidth = 6;
      for (let q = -o.h; q < o.w + o.h; q += 18) { ctx.beginPath(); ctx.moveTo(o.x + q, o.y); ctx.lineTo(o.x + q + o.h, o.y + o.h); ctx.stroke(); }
      ctx.restore();
    }
    ctx.globalAlpha = 0.5; ctx.strokeStyle = '#ffd400'; ctx.lineWidth = 1.5; ctx.setLineDash([5, 5]);
    rrect(ctx, o.x + 0.75, o.y + 0.75, o.w - 1.5, o.h - 1.5, 5.5); ctx.stroke();
    ctx.restore();
  }
  function drawObstacle(o) {
    ctx.fillStyle = 'rgba(0,0,0,.4)'; rrect(ctx, o.x + 5, o.y + 7, o.w, o.h, 6); ctx.fill();
    const g = ctx.createLinearGradient(o.x, o.y, o.x, o.y + o.h);
    g.addColorStop(0, '#2b3b3e'); g.addColorStop(1, '#152225');
    ctx.fillStyle = g; rrect(ctx, o.x, o.y, o.w, o.h, 6); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.14)'; ctx.lineWidth = 1.5; rrect(ctx, o.x + 0.75, o.y + 0.75, o.w - 1.5, o.h - 1.5, 5.5); ctx.stroke();
  }

  function drawGlass(p) {
    const g = Engine.geometry(p).poly;
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,.22)'; poly(ctx, g.map(([x, y]) => [x + 5, y + 7])); ctx.fill();
    const b = g.reduce((m, [x, y]) => [Math.min(m[0], x), Math.min(m[1], y), Math.max(m[2], x), Math.max(m[3], y)], [1e9, 1e9, -1e9, -1e9]);
    const gr = ctx.createLinearGradient(b[0], b[1], b[2], b[3]);
    const tint = p.glass === 'SF11' ? '190,220,255' : '180,250,240';
    gr.addColorStop(0, `rgba(${tint},.42)`); gr.addColorStop(0.5, `rgba(${tint},.16)`); gr.addColorStop(1, `rgba(${tint},.28)`);
    ctx.fillStyle = gr; poly(ctx, g); ctx.fill();
    ctx.strokeStyle = `rgba(${tint},.95)`; ctx.lineWidth = 2.2; ctx.lineJoin = 'round'; poly(ctx, g); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(...g[0]); ctx.lineTo(g[0][0] + (g[1][0] - g[0][0]) * 0.35, g[0][1] + (g[1][1] - g[0][1]) * 0.35); ctx.stroke();
    ctx.restore();
  }

  function drawLine(p) {
    const c = Math.cos(rad(p.a)) * p.len / 2, s = Math.sin(rad(p.a)) * p.len / 2;
    const a = [p.x - c, p.y - s], b = [p.x + c, p.y + s];
    ctx.save(); ctx.lineCap = 'round';
    ctx.fillStyle = '#0a1c1f'; ctx.beginPath(); ctx.arc(p.x + 2, p.y + 4, 11, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(a[0] + 5, a[1] + 7); ctx.lineTo(b[0] + 5, b[1] + 7); ctx.stroke();
    if (p.type === 'mirror') {
      const g = ctx.createLinearGradient(a[0], a[1], b[0], b[1]);
      g.addColorStop(0, '#9fb0b6'); g.addColorStop(0.45, '#ffffff'); g.addColorStop(1, '#8a9ca2');
      const body = Engine.geometry(p).poly;
      ctx.fillStyle = g; poly(ctx, body); ctx.fill();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.2; ctx.lineJoin = 'miter'; poly(ctx, body); ctx.stroke();
    } else if (p.type === 'filter') {
      const fc = col(p.pass);
      ctx.strokeStyle = '#0a1c1f'; ctx.lineWidth = 12; ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.stroke();
      ctx.strokeStyle = fc; ctx.globalAlpha = 0.55; ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.stroke();
      ctx.globalAlpha = 1; ctx.strokeStyle = fc; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.stroke();
      const gx = p.x + Math.cos(rad(p.a)) * p.len * 0.32, gy = p.y + Math.sin(rad(p.a)) * p.len * 0.32;
      ctx.restore(); glyph(p.pass, gx, gy, 5.5, '#0b1d20', fc); ctx.save();
    } else if (p.type === 'splitter') {
      // A glass cube with the coating on its diagonal, so it never reads as a mirror.
      const cube = [a, [p.x - s, p.y + c], b, [p.x + s, p.y - c]];
      ctx.fillStyle = 'rgba(150,230,255,.16)'; poly(ctx, cube); ctx.fill();
      ctx.strokeStyle = 'rgba(190,240,255,.75)'; ctx.lineWidth = 1.6; ctx.lineJoin = 'round'; poly(ctx, cube); ctx.stroke();
      ctx.strokeStyle = '#0a1c1f'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.stroke();
      ctx.strokeStyle = '#96e6ff'; ctx.lineWidth = 3.5; ctx.setLineDash([6, 4]); ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.stroke(); ctx.setLineDash([]);
    } else {
      const g = ctx.createLinearGradient(a[0], a[1], b[0], b[1]);
      ['#ff4d6d', '#ffd23f', '#3dffa0', '#3fa8ff', '#b04dff'].forEach((cc, i) => g.addColorStop(i / 4, cc));
      ctx.strokeStyle = '#0a1c1f'; ctx.lineWidth = 11; ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.stroke();
      ctx.strokeStyle = g; ctx.lineWidth = 6.5; ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.stroke();
      ctx.strokeStyle = 'rgba(0,0,0,.55)'; ctx.lineWidth = 1;
      const n = Math.round(p.len / (3000 / p.lpm));
      const nx = Math.cos(rad(p.a + 90)) * 4, ny = Math.sin(rad(p.a + 90)) * 4;
      for (let i = 1; i < n; i++) {
        const x = a[0] + (b[0] - a[0]) * i / n, y = a[1] + (b[1] - a[1]) * i / n;
        ctx.beginPath(); ctx.moveTo(x - nx, y - ny); ctx.lineTo(x + nx, y + ny); ctx.stroke();
      }
    }
    ctx.restore();
  }

  function drawBadge(p) {
    const k = kind(p);
    ctx.save(); ctx.translate(p.x, p.y);
    ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.beginPath(); ctx.arc(2, 3, 11, 0, 7); ctx.fill();
    if (k === 'fixed') { ctx.fillStyle = '#6b7f82'; ctx.fill(new Path2D('M0-11 9.5-5.5V5.5L0 11-9.5 5.5V-5.5Z')); ctx.strokeStyle = '#1d2f31'; }
    else { ctx.fillStyle = '#ffd400'; ctx.beginPath(); ctx.arc(0, 0, 11, 0, 7); ctx.fill(); ctx.strokeStyle = '#141200'; }
    ctx.lineWidth = 2; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.stroke(new Path2D(ICON[k]));
    ctx.restore();
  }

  const radius = p => p.type === 'mirror' || p.type === 'grating' || p.type === 'splitter' || p.type === 'filter' ? p.len / 2 : p.type === 'block' ? Math.hypot(p.w, p.h) / 2 : p.size * 0.72;
  const ringIn = p => radius(p) + 10, ringOut = p => radius(p) + 10 + Math.max(30, tol() * 2);
  const ringR = p => (ringIn(p) + ringOut(p)) / 2;
  const knob = p => { const r = ringR(p), t = rad(p.a - 90); return [p.x + r * Math.cos(t), p.y + r * Math.sin(t)]; };
  const onRing = (p, x, y) => { const d = Math.hypot(x - p.x, y - p.y); return d >= ringIn(p) - 4 && d <= ringOut(p) + 4; };
  const startRot = (i, x, y, e) => {
    const p = pieces[i];
    drag = { mode: 'rot', i, a0: p.a, g0: deg(Math.atan2(y - p.y, x - p.x)), before: JSON.stringify(pieces.map(pose)) };
    sfx.pick(); buzz(6);
    cv.setPointerCapture(e.pointerId);
  };

  function drawSelection(p) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255,212,0,.8)'; ctx.lineWidth = 2; ctx.setLineDash([7, 7]);
    ctx.lineDashOffset = reduce ? 0 : -fx.t * 20;
    if (!p.rot) { ctx.beginPath(); ctx.arc(p.x, p.y, radius(p) + 12, 0, 7); ctx.stroke(); }
    ctx.setLineDash([]);
    if (p.rot) {
      const rr = ringR(p), act = drag?.mode === 'rot' && pieces[drag.i] === p, ta = rad(p.a - 90);
      ctx.strokeStyle = `rgba(255,212,0,${act ? 0.6 : 0.35})`; ctx.lineWidth = act ? 4 : 3;
      ctx.beginPath(); ctx.arc(p.x, p.y, rr, 0, 7); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,212,0,.5)'; ctx.lineWidth = 1.5; ctx.beginPath();
      for (let k = 0; k < 24; k++) { const t = k * Math.PI / 12, l = k % 6 ? 4 : 8; ctx.moveTo(p.x + Math.cos(t) * (rr + 2), p.y + Math.sin(t) * (rr + 2)); ctx.lineTo(p.x + Math.cos(t) * (rr + 2 + l), p.y + Math.sin(t) * (rr + 2 + l)); }
      ctx.stroke();
      ctx.strokeStyle = '#ffd400'; ctx.lineWidth = 5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(p.x, p.y, rr, ta - 0.35, ta + 0.35); ctx.stroke();
      const [kx, ky] = knob(p);
      ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.beginPath(); ctx.arc(kx + 2, ky + 3, 13, 0, 7); ctx.fill();
      ctx.fillStyle = '#ffd400'; ctx.beginPath(); ctx.arc(kx, ky, 13, 0, 7); ctx.fill();
      ctx.strokeStyle = '#141200'; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(kx, ky, 6, -2.4, 1.6); ctx.stroke();
    }
    ctx.restore();
  }

  function withPiece(p, i, fn) {
    const e = intro(i), l = reduce ? 0 : lift[i] ?? 0;
    ctx.save();
    ctx.globalAlpha = e.a;
    ctx.translate(0, e.dy);
    if (l > 0.01) {
      const g = Engine.geometry(p), ox = 6 + 12 * l, oy = 8 + 16 * l;
      ctx.save();
      ctx.fillStyle = ctx.strokeStyle = `rgba(0,0,0,${0.3 * l})`;
      if (g.line) { ctx.lineWidth = 12; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(g.line[0][0] + ox, g.line[0][1] + oy); ctx.lineTo(g.line[1][0] + ox, g.line[1][1] + oy); ctx.stroke(); }
      else { poly(ctx, g.poly.map(([x, y]) => [x + ox, y + oy])); ctx.fill(); }
      ctx.restore();
      const sc = 1 + 0.06 * l;
      ctx.translate(p.x, p.y); ctx.scale(sc, sc); ctx.translate(-p.x, -p.y);
    }
    fn();
    ctx.restore();
  }

  function drawBeams(on, t) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    const line = b => { ctx.beginPath(); ctx.moveTo(b.x1, b.y1); ctx.lineTo(b.x2, b.y2); ctx.stroke(); };
    for (const b of result.beams) {
      const k = Math.min(1, b.I * 1.6) * on;
      ctx.strokeStyle = col(b.lam);
      ctx.globalAlpha = 0.1 * k; ctx.lineWidth = 16; line(b);
      ctx.globalAlpha = 0.28 * k; ctx.lineWidth = 6; line(b);
      ctx.setLineDash(DASH[b.lam] ?? []);
      ctx.globalAlpha = Math.min(1, 0.3 + b.I) * on; ctx.lineWidth = (cb ? 2.2 : 1.4) + 2 * Math.sqrt(b.I); line(b);
      ctx.setLineDash([]);
      if (b.I > 0.3 && !cb) { ctx.strokeStyle = '#ffffff'; ctx.globalAlpha = 0.55 * b.I * on; ctx.lineWidth = 1; line(b); }
    }
    for (const b of result.beams) {
      ctx.fillStyle = col(b.lam);
      ctx.globalAlpha = 0.5 * Math.min(1, b.I * 1.5) * on;
      const r = 3 + 4 * Math.sqrt(b.I) + (reduce ? 0 : Math.sin(t * 31 + b.x2) * 0.8);
      ctx.beginPath(); ctx.arc(b.x2, b.y2, Math.max(1, r), 0, 7); ctx.fill();
    }
    if (LEVELS[lvl].wave) {
      ctx.lineCap = 'butt';
      for (const b of result.beams) {
        if (b.I < 0.02) continue;
        const dx = b.x2 - b.x1, dy = b.y2 - b.y1, len = Math.hypot(dx, dy), ux = dx / len, uy = dy / len;
        const lamW = 2 * Math.PI / b.k, wt = reduce ? 0 : 2 * Math.PI * t * 45 / Engine.WAVE(b.lam), h = 4 + 7 * Math.sqrt(b.I);
        ctx.strokeStyle = col(b.lam); ctx.globalAlpha = Math.min(1, 0.35 + b.I) * on; ctx.lineWidth = 2;
        ctx.beginPath();
        for (let d = (((wt - b.ph) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI) / b.k; d < len; d += lamW) {
          const x = b.x1 + ux * d, y = b.y1 + uy * d;
          ctx.moveTo(x - uy * h, y + ux * h); ctx.lineTo(x + uy * h, y - ux * h);
        }
        ctx.stroke();
      }
    } else if (!reduce) {
      ctx.fillStyle = '#ffffff';
      for (const b of result.beams) {
        if (b.I < 0.08) continue;
        const dx = b.x2 - b.x1, dy = b.y2 - b.y1, len = Math.hypot(dx, dy), gap = 36, sz = 1 + 1.6 * Math.sqrt(b.I);
        ctx.globalAlpha = 0.5 * Math.min(1, b.I * 1.4) * on;
        for (let d = fx.flow % gap; d < len; d += gap) ctx.fillRect(b.x1 + dx * d / len - sz, b.y1 + dy * d / len - sz, sz * 2, sz * 2);
      }
    }
    ctx.restore();
  }

  function draw() {
    if (!result) return;
    if (!board) board = makeBoard();
    const L = LEVELS[lvl], s = scale(), t = fx.t, on = beamOn();
    const sh = reduce ? 0 : fx.shake, ox = (Math.random() * 2 - 1) * sh * s, oy = (Math.random() * 2 - 1) * sh * s;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#0d2629'; ctx.fillRect(0, 0, cv.width, cv.height);
    ctx.drawImage(board, ox, oy);
    ctx.setTransform(...worldXf(s, ox, oy));
    for (const o of L.obstacles ?? []) if (o.gate !== undefined) wireFrom(o.gate, o.x + o.w / 2, o.y + o.h / 2, result.on.has(o.gate));
    for (const l of L.lasers) if (l.need !== undefined) wireFrom(l.need, l.x, l.y, result.on.has(l.need));
    (L.obstacles ?? []).forEach(o => (o.gate !== undefined ? drawGate(o, result.on.has(o.gate)) : drawObstacle(o)));
    L.targets.forEach((tg, i) => {
      const c = col(tg.lam) ?? '#ffffff', w = fx.full[i] ? 0 : fx.warm[i] * on;
      if (w > 0.02) {
        ctx.save(); ctx.globalAlpha = 0.2 * w * (0.75 + 0.25 * Math.sin(t * (4 + 8 * w)));
        ctx.fillStyle = c; ctx.beginPath(); ctx.arc(tg.x, tg.y, 32 + 14 * w, 0, 7); ctx.fill(); ctx.restore();
      }
      drawTarget(tg, fx.full[i]);
      if (tg.min) {
        const lv = result.level[i], I = on ? (tg.lam ? lv[tg.lam] ?? 0 : Math.max(0, ...Object.values(lv))) : 0;
        const a0 = Math.PI * 0.75, span = Math.PI * 1.5, R2 = 36;
        ctx.save(); ctx.lineCap = 'round'; ctx.lineWidth = 5;
        ctx.strokeStyle = 'rgba(255,255,255,.12)'; ctx.beginPath(); ctx.arc(tg.x, tg.y, R2, a0, a0 + span); ctx.stroke();
        ctx.strokeStyle = I >= tg.min ? c : 'rgba(255,255,255,.55)'; ctx.beginPath(); ctx.arc(tg.x, tg.y, R2, a0, a0 + span * Math.min(1, I)); ctx.stroke();
        const am = a0 + span * tg.min; ctx.strokeStyle = '#ffd400'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.moveTo(tg.x + Math.cos(am) * (R2 - 6), tg.y + Math.sin(am) * (R2 - 6)); ctx.lineTo(tg.x + Math.cos(am) * (R2 + 6), tg.y + Math.sin(am) * (R2 + 6)); ctx.stroke();
        const other = tg.only ? Object.entries(lv).filter(([l, v]) => +l !== tg.lam && v >= 0.005) : [];
        const txt = `${Math.round(I * 100)}%` + other.map(([l, v]) => ` · ${({ 650: '빨강', 532: '초록', 405: '보라' })[l] ?? l} ${Math.round(v * 100)}%`).join('') + (tg.only ? ' · 이 색만' : '');
        ctx.fillStyle = '#fff4d6'; ctx.font = '700 13px "Noto Sans KR", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
        ctx.translate(tg.x, tg.y); if (port) ctx.rotate(Math.PI / 2);
        const ty = tg.y > 480 && !port ? -62 : 44; ctx.fillText(txt, 0, ty); ctx.restore();
      }
      const ch = fx.charge[i];
      if (ch > 0 && !fx.full[i]) {
        ctx.save(); ctx.strokeStyle = c; ctx.lineWidth = 4; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.arc(tg.x, tg.y, 28, -Math.PI / 2, -Math.PI / 2 + ch * Math.PI * 2); ctx.stroke(); ctx.restore();
      }
      if (fx.full[i]) {
        ctx.save(); ctx.strokeStyle = c; ctx.globalAlpha = 0.45 + 0.25 * Math.sin(t * 5); ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(tg.x, tg.y, 29 + (reduce ? 0 : 2 * Math.sin(t * 5)), 0, 7); ctx.stroke(); ctx.restore();
      }
    });
    (L.forbid ?? []).forEach((f, i) => {
      const hit = result.burnt[i] && on > 0;
      if (hit && !reduce) {
        ctx.save(); ctx.globalAlpha = 0.25 + 0.2 * Math.sin(t * 14); ctx.fillStyle = '#ff3b2f';
        ctx.beginPath(); ctx.arc(f.x, f.y, 38, 0, 7); ctx.fill(); ctx.restore();
      }
      drawForbid(f, hit);
    });
    pieces.forEach((p, i) => { if (p.glass && !p.off) withPiece(p, i, () => drawGlass(p)); });
    if (on > 0) drawBeams(on, t);
    pieces.forEach((p, i) => { if (!p.glass && !p.off) withPiece(p, i, () => drawLine(p)); });
    L.lasers.forEach(l => {
      const dim = l.need !== undefined && !result.on.has(l.need);
      ctx.save(); if (dim) ctx.globalAlpha = 0.45; drawLaser(l); ctx.restore();
    });
    if (!demo) pieces.forEach((p, i) => { if (!p.off) withPiece(p, i, () => drawBadge(p)); });
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const r of fx.rings) { ctx.globalAlpha = r.life / r.max; ctx.strokeStyle = r.c; ctx.lineWidth = r.w; ctx.beginPath(); ctx.arc(r.x, r.y, r.r, 0, 7); ctx.stroke(); }
    for (const p of fx.parts) { ctx.globalAlpha = p.life / p.max; ctx.fillStyle = p.c; ctx.fillRect(p.x - p.sz / 2, p.y - p.sz / 2, p.sz, p.sz); }
    ctx.restore();
    if (pieces[sel] && !pieces[sel].off && intro(sel).a >= 1) drawSelection(pieces[sel]);
    if (showHint) {
      ctx.save(); ctx.setLineDash([4, 5]); ctx.strokeStyle = 'rgba(255,244,214,.7)'; ctx.lineWidth = 1.6;
      for (const p of hintOrder().slice(0, showHint)) {
        const g = Engine.geometry({ ...p, ...p.sol });
        if (g.line) { ctx.beginPath(); ctx.moveTo(...g.line[0]); ctx.lineTo(...g.line[1]); ctx.stroke(); }
        else { poly(ctx, g.poly); ctx.stroke(); }
      }
      ctx.restore();
    }
    if (fx.flash > 0) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = fx.flash * (fx.flashCol === '#ffffff' ? 0.22 : 0.18);
      ctx.fillStyle = fx.flashCol; ctx.fillRect(0, 0, cv.width, cv.height);
      ctx.globalAlpha = 1;
    }
  }

  function toWorld(e) {
    const r = cv.getBoundingClientRect(), k = (port ? H : W) / r.width;
    const px = (e.clientX - r.left) * k, py = (e.clientY - r.top) * k;
    return port ? [W - py, px] : [px, py];
  }
  const tol = () => Math.max(14, 22 * (port ? H : W) / cv.getBoundingClientRect().width);
  function inside(px, py, pts) {
    let c = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [xi, yi] = pts[i], [xj, yj] = pts[j];
      if ((yi > py) !== (yj > py) && px < (xj - xi) * (py - yi) / (yj - yi) + xi) c = !c;
    }
    return c;
  }
  function pick(x, y) {
    const t = tol();
    for (let i = pieces.length - 1; i >= 0; i--) {
      if (pieces[i].off) continue;
      const g = Engine.geometry(pieces[i]);
      if (Math.hypot(x - pieces[i].x, y - pieces[i].y) < t) return i;
      if (g.line && segDist(x, y, ...g.line) < t) return i;
      if (g.poly && (inside(x, y, g.poly) || g.poly.some((a, k) => segDist(x, y, a, g.poly[(k + 1) % g.poly.length]) < t * 0.7))) return i;
    }
    return -1;
  }

  cv.addEventListener('pointerdown', e => {
    if (demo) return;
    const [x, y] = toWorld(e);
    const p = pieces[sel];
    const i = pick(x, y);
    if (p?.rot && (i < 0 || i === sel) && (onRing(p, x, y) || Math.hypot(x - knob(p)[0], y - knob(p)[1]) < tol() * 1.3)) { startRot(sel, x, y, e); return; }
    if (i < 0) return;
    if (sel !== i) sfx.ui();
    sel = i;
    const q = pieces[i];
    drag = q.move ? { mode: 'move', i, dx: q.x - x, dy: q.y - y, before: JSON.stringify(pieces.map(pose)) } : null;
    if (drag) { cv.setPointerCapture(e.pointerId); sfx.pick(); buzz(6); }
    else if (q.rot) { startRot(i, x, y, e); update(); return; }
    else if (kind(q) === 'fixed') { sfx.deny(); fx.shake = Math.max(fx.shake, 2); }
    update();
  });
  cv.addEventListener('pointermove', e => {
    if (demo) return;
    const [x, y] = toWorld(e);
    if (!drag) {
      const p = pieces[sel];
      const onKnob = p?.rot && onRing(p, x, y);
      const i = pick(x, y);
      cv.style.cursor = onKnob ? 'grab' : i >= 0 ? ({ move: 'grab', slide: 'grab', rot: 'pointer', set: 'pointer', fixed: 'not-allowed' })[kind(pieces[i])] : 'default';
      return;
    }
    const p = pieces[drag.i];
    cv.style.cursor = 'grabbing';
    if (drag.mode === 'move') {
      const nx = clamp(Math.round((x + drag.dx) / GRID) * GRID, 25, W - 25);
      const ny = clamp(Math.round((y + drag.dy) / GRID) * GRID, 25, H - 25);
      if (nx === p.x && ny === p.y) return;
      p.x = nx; p.y = ny;
      sfx.snap();
    } else {
      let a = Math.round((drag.a0 + angDiff(drag.g0, deg(Math.atan2(y - p.y, x - p.x)))) * 10) / 10;
      const r15 = Math.round(a / 15) * 15;
      if (Math.abs(a - r15) <= (r15 % 45 === 0 ? 3 : 1.5)) { if (p.a !== norm(r15)) buzz(4); a = r15; }
      a = norm(a);
      if (a === p.a) return;
      p.a = p.ta = a;
    }
    update();
  });
  const outside = e => { const r = cv.getBoundingClientRect(); return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom; };
  $('tray').addEventListener('pointerdown', e => {
    const c = e.target.closest('.chip');
    if (!c || demo) return;
    const i = pieces.findIndex(p => p.off && trayKey(p) === c.dataset.k);
    if (i < 0) { sfx.deny(); return; }
    e.preventDefault();
    const before = JSON.stringify(pieces.map(pose));
    const p = pieces[i], [x, y] = toWorld(e);
    Object.assign(p, { off: false, x: clamp(Math.round(x / GRID) * GRID, 25, W - 25), y: clamp(Math.round(y / GRID) * GRID, 25, H - 25) });
    p.ta = p.a; lift[i] = 1;
    sel = i;
    drag = { mode: 'move', i, dx: 0, dy: 0, before, tray: true };
    cv.setPointerCapture(e.pointerId);
    sfx.pick(); buzz(6);
    update();
  });
  const endDrag = e => {
    if (!drag) return;
    const p = pieces[drag.i];
    if (p.tray && drag.mode === 'move' && e && outside(e)) {
      p.off = true; sel = -1;
      if (drag.before !== JSON.stringify(pieces.map(pose))) { undo.push(drag.before); ops++; lastTag = ''; }
      sfx.off(); drag = null; update(); return;
    }
    if (drag.before !== JSON.stringify(pieces.map(pose))) { undo.push(drag.before); ops++; lastTag = ''; }
    if (drag.mode === 'move') { sfx.drop(); buzz(10); ring(p.x, p.y, 'rgba(255,212,0,.8)'); }
    else sfx.drop();
    drag = null;
    cv.style.cursor = 'grab';
    update();
  };
  cv.addEventListener('pointerup', endDrag);
  cv.addEventListener('pointercancel', endDrag);
  cv.addEventListener('wheel', e => {
    if (demo) return;
    const [x, y] = toWorld(e);
    const i = pick(x, y), target = i >= 0 ? i : sel;
    if (!pieces[target]?.rot) return;
    e.preventDefault();
    sel = target;
    rotate((e.deltaY > 0 ? 1 : -1) * (e.shiftKey ? 0.1 : e.altKey ? 2 : 0.5));
  }, { passive: false });
  addEventListener('keydown', e => {
    if (screen !== 'game' || demo || e.target.closest?.('button') || !$('introWrap').hidden) return;
    const k = e.key, st = e.shiftKey ? 1 : GRID;
    const act = {
      ArrowLeft: () => move(-st, 0), ArrowRight: () => move(st, 0), ArrowUp: () => move(0, -st), ArrowDown: () => move(0, st),
      q: () => rotate(-1), Q: () => rotate(-0.1), e: () => rotate(1), E: () => rotate(0.1),
      z: doUndo, Z: doUndo, '[': () => stepLpm(-1), ']': () => stepLpm(1),
      Tab: () => { const ids = pieces.map((p, j) => j).filter(j => !pieces[j].off && kind(pieces[j]) !== 'fixed'); if (ids.length) { sel = ids[(ids.indexOf(sel) + (e.shiftKey ? ids.length - 1 : 1)) % ids.length]; sfx.ui(); update(); } },
    }[k];
    if (!act) return;
    e.preventDefault();
    act();
  });

  function show(name) {
    screen = name;
    $('title').classList.toggle('off', name !== 'title');
    $('select').classList.toggle('off', name !== 'select');
    document.body.classList.toggle('menu', name !== 'game');
    if (name !== 'game') $('win').classList.remove('on', 'mini');
    if (name === 'select') renderSelect();
    if (name === 'game') cv.focus({ preventScroll: true });
    music.play(name === 'game' && !LEVELS[lvl].lab ? `s${LEVELS[lvl].stage}` : 'title');
    update();
  }
  function renderSelect() {
    const n = PUZZLES.filter(l => done.has(l.id)).length;
    $('progress').textContent = `${n} / ${PUZZLES.length} 레벨 완료`;
    $('allBtn').textContent = openAll ? '레벨 잠금 켜기' : '모든 레벨 열기';
    const next = PUZZLES.find((l, i) => !done.has(l.id) && unlocked(i));
    $('stages').innerHTML = STAGES.map((st, si) => {
      const ls = LEVELS.filter(l => l.stage === si);
      const nodes = ls.map((l, j) => {
        const i = LEVELS.indexOf(l);
        const cls = done.has(l.id) ? 'done' : l === next ? 'next' : unlocked(i) ? '' : 'lock';
        const bar = j ? `<i class="${done.has(ls[j - 1].id) ? 'done' : ''}"></i>` : '';
        return `${bar}<button type="button" class="nd ${cls}" data-l="${i}" title="${l.name}${l.intro ? ' · 새 부품' : ''}">${cls === 'lock' ? '<svg viewBox="0 0 24 24" width="40%" height="40%" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>' : l.code}${l.intro && !done.has(l.id) && cls !== 'lock' ? '<em></em>' : ''}</button>`;
      }).join('');
      return `<article class="st" style="--band:${STAGE_UI[si].band}"><div class="n">STAGE ${si + 1} · ${ls.filter(l => done.has(l.id)).length}/${ls.length}</div><h3>${st.name}</h3><div class="eq">${STAGE_UI[si].eq}</div><p>${st.about}</p><div class="nodes" style="--n:${ls.length}">${nodes}</div></article>`;
    }).join('');
  }
  const play = i => {
    load(i); show('game'); sfx.ui();
    const L = LEVELS[i];
    if (L.intro && !done.has(L.id)) {
      const c = INTRO[L.intro];
      $('introName').textContent = c.name;
      $('introText').textContent = c.text;
      $('introHow').textContent = c.how;
      $('introSvg').innerHTML = c.svg;
      $('introWrap').hidden = false;
      setTimeout(() => tone(880, { dur: 0.3, type: 'triangle', vol: 0.05 }), 120);
    }
  };

  $('stages').addEventListener('click', e => {
    const b = e.target.closest('[data-l]');
    if (!b) return;
    const i = +b.dataset.l;
    if (!unlocked(i)) { sfx.deny(); b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake'); return; }
    play(i);
  });
  $('play').addEventListener('click', () => { const f = PUZZLES.findIndex((l, i) => !done.has(l.id) && unlocked(i)); play(f < 0 ? 0 : f); });
  $('labBtn').addEventListener('click', () => play(LEVELS.length - 1));
  $('labBtn2').addEventListener('click', () => play(LEVELS.length - 1));
  $('introGo').addEventListener('click', () => { $('introWrap').hidden = true; sfx.ui(); cv.focus({ preventScroll: true }); });
  $('allBtn').addEventListener('click', () => { openAll = !openAll; store.set('snellbox.all', openAll); sfx.ui(); renderSelect(); });
  $('toSelect').addEventListener('click', () => { sfx.ui(); show('select'); });
  $('toTitle').addEventListener('click', () => { sfx.ui(); demoTitle(); });
  $('menu').addEventListener('click', () => { sfx.ui(); show('select'); });
  $('winMenu').addEventListener('click', () => { sfx.ui(); show('select'); });
  $('stay').addEventListener('click', () => { sfx.ui(); $('win').classList.add('mini'); });
  $('next2').addEventListener('click', () => { if (lvl < PUZZLES.length - 1) play(lvl + 1); });
  $('lpm').addEventListener('click', e => { const b = e.target.closest('[data-lpm]'); if (b) setLpm(+b.dataset.lpm); });
  for (const [id, by] of [['r-5', -1], ['r-1', -0.1], ['r+1', 0.1], ['r+5', 1]]) {
    const b = $(id);
    let timer = 0;
    const stop = () => { clearTimeout(timer); timer = 0; };
    b.addEventListener('pointerdown', e => {
      e.preventDefault();
      let n = 0;
      const go = () => { rotate(by * (n > 12 ? 5 : n > 5 ? 2 : 1)); n++; timer = setTimeout(go, n === 1 ? 380 : 70); };
      go();
    });
    for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(ev, stop);
    b.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); rotate(by); } });
  }
  $('undo').addEventListener('click', doUndo);
  $('reset').addEventListener('click', () => { snapshotUndo(); freshPieces(LEVELS[lvl]).forEach((q, j) => Object.assign(pieces[j], { x: q.x, y: q.y, lpm: q.lpm, ta: q.a, off: q.off })); if (!pieces[sel] || pieces[sel].off) sel = -1; sfx.drop(); fx.introT = 0; update(); });
  // Pieces already in their solution pose are skipped, so each press reveals something new.
  const placed = p => !p.off && Math.hypot(p.x - p.sol.x, p.y - p.sol.y) < 13 && Math.abs(((angDiff(p.a, p.sol.a) % 180) + 270) % 180 - 90) < 1.5;
  const hintOrder = () => {
    const ps = LEVELS[lvl].lab ? [] : pieces.filter(p => (p.move || p.rot) && !p.sol.off);
    return [...ps.filter(p => !placed(p)), ...ps.filter(placed)];
  };
  $('hintBtn').addEventListener('click', () => {
    sfx.ui();
    if ($('hint').hidden) { $('hint').hidden = false; $('hintBtn').setAttribute('aria-pressed', 'true'); }
    else if (showHint < hintOrder().length) showHint++;
    else { showHint = 0; $('hint').hidden = true; $('hintBtn').setAttribute('aria-pressed', 'false'); }
    $('hint').dataset.more = showHint < hintOrder().length ? `한 번 더 누르면 ${showHint ? '다음 ' : ''}부품 자리를 보여 준다` : '';
  });
  const syncToggles = () => {
    $('cbBtn').setAttribute('aria-pressed', String(cb));
    $('infoBtn').setAttribute('aria-pressed', String(info));
    $('muteBtn').setAttribute('aria-pressed', String(!muted));
    $('wave').style.display = muted ? 'none' : '';
    $('xmark').style.display = muted ? '' : 'none';
    $('musicBtn').setAttribute('aria-pressed', String(music.on));
    $('noteX').style.display = music.on ? 'none' : '';
  };
  $('cbBtn').addEventListener('click', () => { cb = !cb; store.set('snellbox.cb', cb); syncToggles(); sfx.ui(); update(); });
  $('infoBtn').addEventListener('click', () => { info = !info; store.set('snellbox.info', info); syncToggles(); sfx.ui(); update(); });
  $('muteBtn').addEventListener('click', () => { muted = !muted; store.set('snellbox.mute', muted); syncToggles(); audio(); music.sync(); sfx.ui(); });
  $('musicBtn').addEventListener('click', () => { audio(); music.toggle(); syncToggles(); sfx.ui(); });
  syncToggles();

  function demoTitle() {
    load(LEVELS.findIndex(l => l.id === 'd3'), null, true);
    show('title');
  }

  const ro = new ResizeObserver(resize);
  ro.observe($('mid'));

  const start = d => {
    const at = LEVELS.findIndex(l => l.id === d?.id);
    if (d?.screen === 'game' && at >= 0) { load(at, d.poses); show('game'); }
    else if (d?.screen === 'select') { load(at >= 0 ? at : 0); show('select'); }
    else demoTitle();
    resize();
    let last = performance.now();
    const frame = now => {
      step(Math.min(0.05, (now - last) / 1000));
      last = now;
      draw();
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  };
  window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data ?? {});
}
