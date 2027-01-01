/* 민왕 게임 공방 · 게임 엔진
   게임 틀 3가지(쌓기·달리기·받기)를 설정값(cfg)만 바꿔서 돌려요.
   새 틀을 넣을 때: TPL에 이름·설정 칸(fields)을 적고, RULES에 같은 이름으로 규칙을 넣어요.
   설정값은 반드시 clean()을 거쳐요 — 목록에 없는 그림·범위 밖 숫자는 기본값으로 바뀌어요. */
(function () {
  'use strict';
  var W = 360, H = 540;
  var EMO = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji","Twemoji Mozilla",sans-serif';
  var TXT = 'Pretendard,"Apple SD Gothic Neo","Malgun Gothic",sans-serif';

  var SETS = {
    chars: ['🐱', '🐶', '🐰', '🦊', '🐼', '🐸', '🐵', '🦁', '🐯', '🐧', '🐤', '🦄', '🐲', '🤖', '👾', '👻', '🚀', '🧙', '🥷', '🦸', '🐙', '🐝', '🐢', '🦖'],
    goods: ['⭐', '🍎', '🍓', '🍩', '🍪', '💎', '🪙', '🍀', '🎁', '🍉', '🍭', '❤️', '🔋', '💡', '🌈', '🍕'],
    bads: ['💣', '🌵', '🔥', '👿', '🪨', '⚡', '🕷️', '🦂', '☄️', '🧨', '🌪️', '🦠']
  };
  var BGS = {
    night: { n: '밤하늘', a: '#0f1b3d', b: '#3a1c71', fg: '#fff', g: '#1b1238', star: 1 },
    sky: { n: '맑은 하늘', a: '#58b7ff', b: '#d6f0ff', fg: '#0b2540', g: '#4caf61' },
    sunset: { n: '노을', a: '#ff6a5b', b: '#ffc27a', fg: '#3a1208', g: '#7a3b2e' },
    forest: { n: '숲속', a: '#0b6b4f', b: '#9be29b', fg: '#06281c', g: '#5a3d1e' },
    sea: { n: '바닷속', a: '#0a4d8c', b: '#35c5d6', fg: '#fff', g: '#d9b86c' },
    candy: { n: '사탕 나라', a: '#ff8fc7', b: '#ffe29a', fg: '#4a1238', g: '#b86bd6' },
    space: { n: '우주', a: '#05060f', b: '#1a1a3a', fg: '#fff', g: '#2b2b55', star: 1 },
    snow: { n: '눈밭', a: '#9fc8e8', b: '#f4fbff', fg: '#123', g: '#ffffff' }
  };
  var PALS = {
    rainbow: { n: '무지개', c: ['#ff5d5d', '#ff9f43', '#ffd93d', '#6bcb77', '#4d96ff', '#9b5de5'] },
    green: { n: '초록', c: ['#1ed760', '#17b352', '#5be38c', '#0f8f3e'] },
    blue: { n: '파랑', c: ['#4d96ff', '#2f6fde', '#7db4ff', '#1b4fb3'] },
    pink: { n: '분홍', c: ['#ff7ab8', '#ff4f9a', '#ffa3d0', '#d93b82'] },
    gold: { n: '황금', c: ['#ffd54a', '#f5b700', '#ffe58a', '#d99a00'] }
  };

  /* 설정 칸: t = emoji(그림 고르기) | bg(배경) | pal(색) | range(숫자 막대) | bool(켜기/끄기), tab = look(꾸미기) | rule(규칙) */
  var TPL = {
    stack: {
      name: '탑 쌓기', icon: 'layers', desc: '딱 맞춰 눌러서 높이 쌓아요', how: '화면을 누르면 블록이 내려와요',
      fields: [
        { k: 'ch', t: 'emoji', set: 'chars', n: '캐릭터', d: '🐱', tab: 'look' },
        { k: 'pal', t: 'pal', n: '블록 색', d: 'rainbow', tab: 'look' },
        { k: 'bg', t: 'bg', n: '배경', d: 'night', tab: 'look' },
        { k: 'snd', t: 'bool', n: '소리', d: true, tab: 'look' },
        { k: 'spd', t: 'range', n: '블록 빠르기', min: 1, max: 10, d: 4, lo: '느리게', hi: '빠르게', tab: 'rule' },
        { k: 'size', t: 'range', n: '처음 블록 크기', min: 1, max: 10, d: 6, lo: '작게', hi: '크게', tab: 'rule' },
        { k: 'goal', t: 'range', n: '목표 층수', min: 5, max: 50, d: 15, unit: '층', tab: 'rule' }
      ]
    },
    run: {
      name: '달리기', icon: 'footprints', desc: '뛰어넘고 보물을 모아요', how: '화면을 누르면 뛰어요',
      fields: [
        { k: 'ch', t: 'emoji', set: 'chars', n: '캐릭터', d: '🦊', tab: 'look' },
        { k: 'good', t: 'emoji', set: 'goods', n: '모으는 것', d: '🪙', tab: 'look' },
        { k: 'bad', t: 'emoji', set: 'bads', n: '피하는 것', d: '🌵', tab: 'look' },
        { k: 'bg', t: 'bg', n: '배경', d: 'sunset', tab: 'look' },
        { k: 'snd', t: 'bool', n: '소리', d: true, tab: 'look' },
        { k: 'spd', t: 'range', n: '달리는 빠르기', min: 1, max: 10, d: 4, lo: '느리게', hi: '빠르게', tab: 'rule' },
        { k: 'jmp', t: 'range', n: '점프 힘', min: 1, max: 10, d: 5, lo: '낮게', hi: '높게', tab: 'rule' },
        { k: 'many', t: 'range', n: '장애물', min: 1, max: 10, d: 4, lo: '조금', hi: '많이', tab: 'rule' },
        { k: 'dj', t: 'bool', n: '공중에서 한 번 더 뛰기', d: true, tab: 'rule' },
        { k: 'life', t: 'range', n: '목숨', min: 1, max: 5, d: 3, unit: '개', tab: 'rule' },
        { k: 'goal', t: 'range', n: '목표 점수', min: 5, max: 100, d: 20, unit: '점', tab: 'rule' }
      ]
    },
    'catch': {
      name: '받아라!', icon: 'hand', desc: '좋은 건 받고 나쁜 건 피해요', how: '손가락을 따라 움직여요',
      fields: [
        { k: 'ch', t: 'emoji', set: 'chars', n: '캐릭터', d: '🐼', tab: 'look' },
        { k: 'good', t: 'emoji', set: 'goods', n: '받는 것', d: '🍎', tab: 'look' },
        { k: 'bad', t: 'emoji', set: 'bads', n: '피하는 것', d: '💣', tab: 'look' },
        { k: 'bg', t: 'bg', n: '배경', d: 'sky', tab: 'look' },
        { k: 'snd', t: 'bool', n: '소리', d: true, tab: 'look' },
        { k: 'fall', t: 'range', n: '떨어지는 빠르기', min: 1, max: 10, d: 4, lo: '느리게', hi: '빠르게', tab: 'rule' },
        { k: 'badp', t: 'range', n: '나쁜 것', min: 1, max: 10, d: 3, lo: '조금', hi: '많이', tab: 'rule' },
        { k: 'big', t: 'range', n: '캐릭터 크기', min: 1, max: 10, d: 5, lo: '작게', hi: '크게', tab: 'rule' },
        { k: 'life', t: 'range', n: '목숨', min: 1, max: 5, d: 3, unit: '개', tab: 'rule' },
        { k: 'time', t: 'range', n: '시간', min: 20, max: 120, step: 5, d: 45, unit: '초', tab: 'rule' },
        { k: 'goal', t: 'range', n: '목표 점수', min: 5, max: 100, d: 25, unit: '점', tab: 'rule' }
      ]
    }
  };

  function defaults(tpl) { var o = {}; TPL[tpl].fields.forEach(function (f) { o[f.k] = f.d }); return o }
  function clean(tpl, cfg) {
    var o = {}; cfg = cfg && typeof cfg === 'object' ? cfg : {};
    TPL[tpl].fields.forEach(function (f) {
      var v = cfg[f.k];
      if (f.t === 'emoji') o[f.k] = SETS[f.set].indexOf(v) >= 0 ? v : f.d;
      else if (f.t === 'bg') o[f.k] = BGS.hasOwnProperty(v) ? v : f.d;
      else if (f.t === 'pal') o[f.k] = PALS.hasOwnProperty(v) ? v : f.d;
      else if (f.t === 'bool') o[f.k] = typeof v === 'boolean' ? v : f.d;
      else { v = Math.round(Number(v)); o[f.k] = isFinite(v) ? Math.min(f.max, Math.max(f.min, v)) : f.d }
    });
    return o;
  }
  function rnd(a, b) { return a + Math.random() * (b - a) }

  /* ───────── 규칙 ───────── */
  var RULES = {
    stack: {
      reset: function (g) {
        var c = g.cfg, w = 60 + c.size * 14;
        g.bh = 28; g.layers = [{ x: W / 2, w: w, c: 0 }]; g.cam = 0; g.parts = [];
        g.cur = { x: 40, w: w, dir: 1 }; g.msg = ''; g.msgT = 0;
      },
      act: function (g) {
        var top = g.layers[g.layers.length - 1], cur = g.cur;
        var l = Math.max(cur.x - cur.w / 2, top.x - top.w / 2), r = Math.min(cur.x + cur.w / 2, top.x + top.w / 2), ow = r - l;
        if (ow <= 2) { g.beep(140, .25, 'sawtooth'); g.end(false); return }
        var nx, nw;
        if (Math.abs(cur.x - top.x) < 6) { nx = top.x; nw = cur.w; g.msg = '딱 맞았어요!'; g.msgT = .8; g.beep(880, .08); g.beep(1320, .1, 'sine', .07) }
        else { nx = (l + r) / 2; nw = ow; g.beep(440 + g.score * 12, .07) }
        g.layers.push({ x: nx, w: nw, c: g.layers.length });
        g.score++;
        if (g.score >= g.cfg.goal) { g.end(true); return }
        g.cur = { x: cur.dir > 0 ? W - 40 : 40, w: nw, dir: -cur.dir };
      },
      step: function (g, dt) {
        var cur = g.cur, v = (70 + g.cfg.spd * 30) * (1 + g.score * .025);
        cur.x += cur.dir * v * dt;
        if (cur.x > W - cur.w / 2 + 30) { cur.x = W - cur.w / 2 + 30; cur.dir = -1 }
        if (cur.x < cur.w / 2 - 30) { cur.x = cur.w / 2 - 30; cur.dir = 1 }
        var want = Math.max(0, (g.layers.length - 7) * g.bh);
        g.cam += (want - g.cam) * Math.min(1, dt * 6);
        if (g.msgT > 0) g.msgT -= dt;
      },
      draw: function (g, x) {
        var pal = PALS[g.cfg.pal].c, base = H - 70, i, L, y;
        x.fillStyle = BGS[g.cfg.bg].g; x.fillRect(0, base + g.bh / 2 + g.cam, W, H);
        for (i = 0; i < g.layers.length; i++) {
          L = g.layers[i]; y = base - i * g.bh + g.cam;
          if (y > H + 30 || y < -30) continue;
          block(x, L.x, y, L.w, g.bh, pal[L.c % pal.length]);
        }
        if (g.state !== 'over' && g.state !== 'win') {
          y = base - g.layers.length * g.bh + g.cam;
          block(x, g.cur.x, y, g.cur.w, g.bh, pal[g.layers.length % pal.length]);
          emo(x, g.cfg.ch, g.cur.x, y - g.bh / 2 - 15, 30);
        } else {
          L = g.layers[g.layers.length - 1];
          emo(x, g.cfg.ch, L.x, base - (g.layers.length - 1) * g.bh + g.cam - g.bh / 2 - 15, 30);
        }
        if (g.msgT > 0) { x.globalAlpha = Math.min(1, g.msgT * 3); label(x, g.msg, W / 2, 120, 20, '#fff', true); x.globalAlpha = 1 }
      },
      hud: function (g) { return { left: '🏗️ ' + g.score + ' / ' + g.cfg.goal + '층' } },
      goalText: function (c) { return c.goal + '층을 쌓으면 성공!' }
    },

    run: {
      reset: function (g) {
        g.gy = 430; g.p = { y: g.gy, vy: 0, j: 0, inv: 0 }; g.obs = []; g.coins = []; g.life = g.cfg.life;
        g.next = 260; g.nextCoin = 160; g.dist = 0;
      },
      act: function (g) {
        var p = g.p, max = g.cfg.dj ? 2 : 1;
        if (p.j < max) { p.vy = -(430 + g.cfg.jmp * 30) * (p.j ? .85 : 1); p.j++; g.beep(p.j === 1 ? 520 : 700, .08) }
      },
      step: function (g, dt) {
        var c = g.cfg, p = g.p, v = (130 + c.spd * 28) * (1 + Math.min(.6, g.score * .01)), i, o, dx, dy;
        g.dist += v * dt;
        p.vy += 1500 * dt; p.y += p.vy * dt;
        if (p.y >= g.gy) { p.y = g.gy; p.vy = 0; p.j = 0 }
        if (p.inv > 0) p.inv -= dt;
        g.next -= v * dt;
        if (g.next <= 0) { g.obs.push({ x: W + 30 }); g.next = Math.max(190, 560 - c.many * 34) * rnd(.75, 1.35) }
        g.nextCoin -= v * dt;
        if (g.nextCoin <= 0) { g.coins.push({ x: W + 30, y: g.gy - 18 - (Math.random() < .55 ? rnd(55, 120) : 0) }); g.nextCoin = rnd(150, 300) }
        for (i = g.obs.length - 1; i >= 0; i--) {
          o = g.obs[i]; o.x -= v * dt;
          dx = o.x - 70; dy = (g.gy - 17) - (p.y - 18);
          if (p.inv <= 0 && dx * dx + dy * dy < 30 * 30) {
            g.obs.splice(i, 1); g.life--; p.inv = 1.2; g.shake = .3; g.beep(150, .2, 'sawtooth');
            if (g.life <= 0) { g.end(false); return }
            continue;
          }
          if (o.x < -40) g.obs.splice(i, 1);
        }
        for (i = g.coins.length - 1; i >= 0; i--) {
          o = g.coins[i]; o.x -= v * dt;
          dx = o.x - 70; dy = o.y - (p.y - 18);
          if (dx * dx + dy * dy < 32 * 32) {
            g.coins.splice(i, 1); g.score++; g.beep(990, .06); g.beep(1320, .08, 'sine', .05);
            if (g.score >= c.goal) { g.end(true); return }
            continue;
          }
          if (o.x < -40) g.coins.splice(i, 1);
        }
      },
      draw: function (g, x) {
        var b = BGS[g.cfg.bg], i, p = g.p;
        x.fillStyle = b.g; x.fillRect(0, g.gy, W, H - g.gy);
        x.fillStyle = 'rgba(255,255,255,.18)';
        for (i = 0; i < 8; i++) x.fillRect(((i * 60 - (g.dist || 0)) % 480 + 480) % 480 - 60, g.gy + 14, 30, 5);
        for (i = 0; i < g.coins.length; i++) emo(x, g.cfg.good, g.coins[i].x, g.coins[i].y, 26);
        for (i = 0; i < g.obs.length; i++) emo(x, g.cfg.bad, g.obs[i].x, g.gy - 17, 34);
        if (!(p.inv > 0 && Math.floor(p.inv * 12) % 2)) emo(x, g.cfg.ch, 70, p.y - 18, 38, true);
      },
      hud: function (g) { return { left: g.cfg.good + ' ' + g.score + ' / ' + g.cfg.goal, right: hearts(g.life) } },
      goalText: function (c) { return c.good + ' ' + c.goal + '개를 모으면 성공!' }
    },

    'catch': {
      reset: function (g) {
        g.px = W / 2; g.tx = W / 2; g.items = []; g.life = g.cfg.life; g.t = g.cfg.time; g.spawn = .6; g.key = 0;
      },
      move: function (g, lx) { g.tx = Math.max(24, Math.min(W - 24, lx)) },
      keyDir: function (g, d) { g.key = d },
      act: function () { },
      step: function (g, dt) {
        var c = g.cfg, size = 34 + c.big * 4, i, o, dx, dy, r;
        if (g.key) g.tx = Math.max(24, Math.min(W - 24, g.tx + g.key * 320 * dt));
        g.px += (g.tx - g.px) * Math.min(1, dt * 18);
        g.t -= dt;
        if (g.t <= 0) { g.t = 0; g.end(g.score >= c.goal); return }
        g.spawn -= dt;
        if (g.spawn <= 0) {
          g.items.push({ x: rnd(24, W - 24), y: -20, bad: Math.random() < c.badp * .065, v: (110 + c.fall * 26) * rnd(.85, 1.2) });
          g.spawn = Math.max(.26, 1.02 - c.fall * .065) * rnd(.7, 1.2);
        }
        r = size / 2 + 13;
        for (i = g.items.length - 1; i >= 0; i--) {
          o = g.items[i]; o.y += o.v * dt;
          dx = o.x - g.px; dy = o.y - (H - 62);
          if (dx * dx + dy * dy < r * r) {
            g.items.splice(i, 1);
            if (o.bad) { g.life--; g.shake = .3; g.beep(150, .2, 'sawtooth'); if (g.life <= 0) { g.end(false); return } }
            else { g.score++; g.beep(880, .05); if (g.score >= c.goal) { g.end(true); return } }
            continue;
          }
          if (o.y > H + 30) g.items.splice(i, 1);
        }
      },
      draw: function (g, x) {
        var i, o, size = 34 + g.cfg.big * 4;
        x.fillStyle = BGS[g.cfg.bg].g; x.fillRect(0, H - 34, W, 34);
        for (i = 0; i < g.items.length; i++) { o = g.items[i]; emo(x, o.bad ? g.cfg.bad : g.cfg.good, o.x, o.y, 30) }
        emo(x, g.cfg.ch, g.px, H - 62, size);
      },
      hud: function (g) { return { left: g.cfg.good + ' ' + g.score + ' / ' + g.cfg.goal, right: hearts(g.life), mid: '⏱ ' + Math.ceil(g.t) } },
      goalText: function (c) { return c.time + '초 안에 ' + c.good + ' ' + c.goal + '개!' }
    }
  };

  /* ───────── 그리기 도구 ───────── */
  function hearts(n) { var s = ''; for (var i = 0; i < n; i++) s += '❤️'; return s }
  function emo(x, e, cx, cy, size, flip) {
    x.save(); x.font = size + 'px ' + EMO; x.textAlign = 'center'; x.textBaseline = 'middle';
    if (flip) { x.translate(cx, cy); x.scale(-1, 1); x.fillText(e, 0, 0) } else x.fillText(e, cx, cy);
    x.restore();
  }
  function label(x, t, cx, cy, size, col, bold, align) {
    x.font = (bold ? '700 ' : '500 ') + size + 'px ' + TXT + ',' + EMO; x.textAlign = align || 'center'; x.textBaseline = 'middle';
    x.fillStyle = 'rgba(0,0,0,.35)'; x.fillText(t, cx + 1, cy + 1.5);
    x.fillStyle = col; x.fillText(t, cx, cy);
  }
  function block(x, cx, cy, w, h, col) {
    var l = cx - w / 2, t = cy - h / 2, r = Math.min(7, w / 2);
    x.fillStyle = col; x.beginPath();
    if (x.roundRect) x.roundRect(l, t, w, h - 2, r); else x.rect(l, t, w, h - 2);
    x.fill();
    x.fillStyle = 'rgba(255,255,255,.22)'; x.fillRect(l + 4, t + 3, Math.max(0, w - 8), 4);
  }

  /* ───────── 게임 ───────── */
  function Game(canvas, tpl, cfg, opts) {
    var g = this; opts = opts || {};
    g.cv = canvas; g.x = canvas.getContext('2d'); g.tpl = tpl; g.rule = RULES[tpl]; g.opts = opts;
    g.stars = []; for (var i = 0; i < 40; i++) g.stars.push([Math.random() * W, Math.random() * H * .8, Math.random() * 1.6 + .4]);
    g.setCfg(cfg);
    g._down = function (e) { e.preventDefault(); g.press(g.lx(e)) };
    g._move = function (e) { if (g.state === 'play' && g.rule.move) g.rule.move(g, g.lx(e)) };
    g._kd = function (e) {
      if (/INPUT|TEXTAREA|SELECT/.test((e.target && e.target.tagName) || '')) return;
      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'Enter') { e.preventDefault(); if (!e.repeat) g.press(g.tx || W / 2) }
      if (g.rule.keyDir && (e.code === 'ArrowLeft' || e.code === 'ArrowRight')) { e.preventDefault(); if (g.state !== 'play') { if (!e.repeat) g.press(W / 2) } g.rule.keyDir(g, e.code === 'ArrowLeft' ? -1 : 1) }
    };
    g._ku = function (e) { if (g.rule.keyDir && (e.code === 'ArrowLeft' || e.code === 'ArrowRight')) g.rule.keyDir(g, 0) };
    g._rs = function () { g.fit() };
    canvas.addEventListener('pointerdown', g._down); canvas.addEventListener('pointermove', g._move);
    window.addEventListener('keydown', g._kd); window.addEventListener('keyup', g._ku); window.addEventListener('resize', g._rs);
    g.fit(); g.last = performance.now();
    (function loop(now) {
      if (g.dead) return;
      var dt = Math.min(.034, (now - g.last) / 1000 || 0); g.last = now;
      g.tick(dt); g.raf = requestAnimationFrame(loop);
    })(g.last);
  }
  Game.prototype.fit = function () {
    var d = Math.min(2, window.devicePixelRatio || 1); this.cv.width = W * d; this.cv.height = H * d; this.d = d;
  };
  Game.prototype.lx = function (e) { var r = this.cv.getBoundingClientRect(); return (e.clientX - r.left) / r.width * W };
  Game.prototype.setCfg = function (cfg) { this.cfg = clean(this.tpl, cfg); this.reset() };
  Game.prototype.reset = function () { this.state = 'ready'; this.score = 0; this.shake = 0; this.endT = 0; this.rule.reset(this) };
  Game.prototype.press = function (lx) {
    var g = this;
    if (g.state === 'ready') { g.state = 'play'; g.audio(); if (g.rule.move) g.rule.move(g, lx); if (g.opts.onStart) g.opts.onStart(); return }
    if (g.state === 'play') { if (g.rule.move) g.rule.move(g, lx); g.rule.act(g); return }
    if (g.endT > .7) { g.reset(); g.state = 'play'; if (g.rule.move) g.rule.move(g, lx); if (g.opts.onStart) g.opts.onStart() }
  };
  Game.prototype.end = function (win) {
    var g = this; if (g.state !== 'play') return;
    g.state = win ? 'win' : 'over'; g.endT = 0;
    if (win) { g.beep(660, .1); g.beep(880, .1, 'sine', .1); g.beep(1320, .2, 'sine', .2) }
    if (g.opts.onEnd) g.opts.onEnd(win, g.score);
  };
  Game.prototype.audio = function () {
    if (this.ac || !this.cfg.snd) return;
    try { var A = window.AudioContext || window.webkitAudioContext; if (A) this.ac = new A() } catch (e) { }
  };
  Game.prototype.beep = function (f, dur, type, delay) {
    var g = this; if (!g.cfg.snd || !g.ac) return;
    try {
      var t = g.ac.currentTime + (delay || 0), o = g.ac.createOscillator(), v = g.ac.createGain();
      o.type = type || 'triangle'; o.frequency.value = f; v.gain.setValueAtTime(.12, t); v.gain.exponentialRampToValueAtTime(.001, t + dur);
      o.connect(v); v.connect(g.ac.destination); o.start(t); o.stop(t + dur + .02);
    } catch (e) { }
  };
  Game.prototype.tick = function (dt) {
    var g = this, x = g.x, b = BGS[g.cfg.bg], i, h, s;
    if (g.state === 'play') g.rule.step(g, dt); else if (g.state !== 'ready') g.endT += dt;
    if (g.shake > 0) g.shake -= dt;
    x.setTransform(g.d, 0, 0, g.d, 0, 0);
    var gr = x.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, b.a); gr.addColorStop(1, b.b);
    x.fillStyle = gr; x.fillRect(0, 0, W, H);
    if (b.star) { x.fillStyle = 'rgba(255,255,255,.8)'; for (i = 0; i < g.stars.length; i++) { s = g.stars[i]; x.fillRect(s[0], s[1], s[2], s[2]) } }
    x.save(); if (g.shake > 0) x.translate(rnd(-4, 4), rnd(-4, 4));
    g.rule.draw(g, x); x.restore();
    h = g.rule.hud(g);
    x.fillStyle = 'rgba(0,0,0,.28)'; x.fillRect(0, 0, W, 38);
    if (h.left) label(x, h.left, 12, 20, 15, '#fff', true, 'left');
    if (h.right) label(x, h.right, W - 10, 20, 13, '#fff', false, 'right');
    if (h.mid) label(x, h.mid, W / 2, 20, 15, '#fff', true);
    if (g.state !== 'play') {
      x.fillStyle = 'rgba(0,0,0,.5)'; x.fillRect(0, 0, W, H);
      if (g.state === 'ready') {
        emo(x, g.cfg.ch, W / 2, 190, 64);
        label(x, g.opts.title || TPL[g.tpl].name, W / 2, 262, 24, '#fff', true);
        label(x, g.rule.goalText(g.cfg), W / 2, 298, 15, '#e8e8e8');
        label(x, TPL[g.tpl].how, W / 2, 322, 13, '#cfcfcf');
        pill(x, '▶  눌러서 시작', W / 2, 380);
      } else {
        emo(x, g.state === 'win' ? '🎉' : '💥', W / 2, 190, 64);
        label(x, g.state === 'win' ? '성공!' : '아쉬워요!', W / 2, 262, 28, '#fff', true);
        label(x, '점수 ' + g.score, W / 2, 300, 17, '#e8e8e8');
        if (g.endT > .7) pill(x, '↻  다시 하기', W / 2, 380);
      }
    }
  };
  function pill(x, t, cx, cy) {
    x.font = '700 16px ' + TXT; var w = x.measureText(t).width + 44;
    x.fillStyle = '#1ed760'; x.beginPath();
    if (x.roundRect) x.roundRect(cx - w / 2, cy - 22, w, 44, 22); else x.rect(cx - w / 2, cy - 22, w, 44);
    x.fill(); x.fillStyle = '#000'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t, cx, cy + 1);
  }
  Game.prototype.destroy = function () {
    this.dead = true; cancelAnimationFrame(this.raf);
    this.cv.removeEventListener('pointerdown', this._down); this.cv.removeEventListener('pointermove', this._move);
    window.removeEventListener('keydown', this._kd); window.removeEventListener('keyup', this._ku); window.removeEventListener('resize', this._rs);
    try { if (this.ac) this.ac.close() } catch (e) { }
  };

  /* 목록 카드용 작은 그림 (배경색 + 그림 글자) */
  function thumb(tpl, cfg) {
    var c = clean(tpl, cfg), b = BGS[c.bg], e = [c.ch];
    if (c.good) e.push(c.good); if (c.bad) e.push(c.bad);
    if (tpl === 'stack') e.push('🏗️');
    return { css: 'linear-gradient(160deg,' + b.a + ',' + b.b + ')', emo: e };
  }

  window.MKE = { W: W, H: H, TPL: TPL, SETS: SETS, BGS: BGS, PALS: PALS, defaults: defaults, clean: clean, Game: Game, thumb: thumb };
})();
