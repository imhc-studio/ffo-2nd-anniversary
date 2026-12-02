/* =========================================================
   紙張質感：牛皮紙背景、印章墨跡、不規則紙邊、貼紙、印章圖形
   全部用程式畫，不需要圖片檔。
   ========================================================= */
const Paper = (() => {
  const rng = s => () => (s = (s * 16807) % 2147483647) / 2147483647;

  // 牛皮紙：底色＋深淺斑駁＋纖維＋小碎屑
  // 背景會一塊一塊重複鋪（桌機很寬時看得到接縫）→ 超出邊緣的部分在對面再畫一次，接起來就沒有分界線
  function kraft(w, h) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d'), r = rng(42);
    const wrap = (cx, cy, m, fn) => {
      for (const dx of [0, -w, w]) for (const dy of [0, -h, h]) {
        if ((dx && (cx + dx < -m || cx + dx > w + m)) || (dy && (cy + dy < -m || cy + dy > h + m))) continue;
        x.save(); x.translate(dx, dy); fn(); x.restore();
      }
    };
    x.fillStyle = '#D9BC92'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 40; i++) {
      const cx = r() * w, cy = r() * h, rad = 60 + r() * 200, g = x.createRadialGradient(cx, cy, 0, cx, cy, rad), d = r() < .5;
      g.addColorStop(0, d ? 'rgba(150,105,60,.08)' : 'rgba(245,225,190,.16)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      wrap(cx, cy, rad, () => { x.fillStyle = g; x.fillRect(cx - rad, cy - rad, rad * 2, rad * 2); });
    }
    for (let i = 0; i < 9000; i++) {
      const px = r() * w, py = r() * h, l = 3 + r() * 14, a = r() * Math.PI, d = r() < .55;
      const col = d ? `rgba(120,82,45,${.05 + r() * .12})` : `rgba(250,232,200,${.1 + r() * .22})`, lw = .4 + r() * .9;
      wrap(px, py, 18, () => { x.strokeStyle = col; x.lineWidth = lw; x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l); x.stroke(); });
    }
    for (let i = 0; i < 500; i++) { const a = .18 + r() * .35, px = r() * w, py = r() * h, rd = .4 + r() * 1.2; wrap(px, py, 2, () => { x.fillStyle = `rgba(95,62,30,${a})`; x.beginPath(); x.arc(px, py, rd, 0, 7); x.fill(); }); }
    return c.toDataURL('image/jpeg', .88);
  }

  // 印章墨跡不均勻的遮罩
  function inkMask(s) {
    const c = document.createElement('canvas'); c.width = c.height = s;
    const x = c.getContext('2d'), r = rng(99);
    x.fillStyle = '#000'; x.fillRect(0, 0, s, s); x.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 260; i++) { x.fillStyle = `rgba(0,0,0,${.3 + r() * .7})`; x.beginPath(); x.arc(r() * s, r() * s, .4 + r() * 1.6, 0, 7); x.fill(); }
    return c.toDataURL('image/png');
  }

  function init() {
    try {
      const root = document.documentElement.style;
      root.setProperty('--kraft-tex', `url(${kraft(540, 1100)})`);
      root.setProperty('--inkmask', `url(${inkMask(120)})`);
    } catch (e) { /* 畫不出來就用純色底，不影響使用 */ }
  }

  // 紙邊：大致是直線，偶爾一個 2～3px 的小凹口（同一張紙每次形狀一樣）
  function roughen(el) {
    const w = el.offsetWidth, h = el.offsetHeight; if (!w || !h) return;
    if (el._rw === w && el._rh === h) return;           // 尺寸沒變就不用重算
    el._rw = w; el._rh = h;
    const key = el.dataset.seed || (el.dataset.seed = String(1 + Math.floor(Math.random() * 1e6)));
    const r = rng(+key * 977 % 2147483646 + 1);
    const edge = (len, at) => {
      const pts = []; let p = 0;
      while (p < len) {
        pts.push(at(p, r() * .7));
        if (r() < .25 && p > 20 && p < len - 30) {
          const d = 2 + r() * 1.5, wd = 3 + r() * 3;
          pts.push(at(p + 4, 0), at(p + 4 + wd / 2, d), at(p + 4 + wd, 0));
          p += 4 + wd;
        }
        p += 40 + r() * 50;
      }
      return pts;
    };
    const pts = [
      ...edge(w, (x, i) => `${Math.min(x, w).toFixed(1)}px ${i.toFixed(2)}px`),
      ...edge(h, (y, i) => `calc(100% - ${i.toFixed(2)}px) ${Math.min(y, h).toFixed(1)}px`),
      ...edge(w, (x, i) => `${Math.max(w - x, 0).toFixed(1)}px calc(100% - ${i.toFixed(2)}px)`),
      ...edge(h, (y, i) => `${i.toFixed(2)}px ${Math.max(h - y, 0).toFixed(1)}px`)
    ];
    el.style.clipPath = `polygon(${pts.join(',')})`;
  }
  const roughAll = (scope = document) => scope.querySelectorAll('.rough').forEach(roughen);

  // 「去過」章
  const STAMP = `<svg viewBox="0 0 100 100" fill="none" stroke="currentColor" aria-hidden="true">
    <defs><path id="stampArc" d="M50 50 m-35 0 a35 35 0 1 1 70 0 a35 35 0 1 1 -70 0"/></defs>
    <circle cx="50" cy="50" r="46" stroke-width="4.5"/><circle cx="50" cy="50" r="41" stroke-width="1.5"/>
    <text font-family="Courier Prime,monospace" font-weight="700" font-size="10.5" letter-spacing="1.6" fill="currentColor" stroke="none"><textPath href="#stampArc">VISITED ✦ F.F.O ✦ BACKPACK ✦</textPath></text>
    <circle cx="50" cy="50" r="25" stroke-width="1.5"/>
    <path d="M38 51 l8 8 l16 -18" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

  // 成員齒邊貼紙
  const scallop = (R, n = 18, a = 2.2) => {
    let d = '';
    for (let i = 0; i <= n * 8; i++) {
      const t = 2 * Math.PI * i / (n * 8), rr = R + a * Math.cos(n * t);
      d += (i ? 'L' : 'M') + (50 + rr * Math.cos(t)).toFixed(2) + ' ' + (50 + rr * Math.sin(t)).toFixed(2);
    }
    return d + 'Z';
  };
  const SHAPE = scallop(40, 11, 3.2);
  function sticker(name, i, on, color, text) {
    const LIGHT = '#FFF8EE';
    const fill = on ? color : '#FFFDF8', ink = on ? text : '#2A2420';
    const ring = on ? (text === LIGHT ? 'rgba(255,248,238,.6)' : 'rgba(0,0,0,.25)') : color;
    return `<svg viewBox="0 0 100 100" aria-hidden="true">
      <defs><linearGradient id="mg${i}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".7"/><stop offset=".35" stop-color="#fff" stop-opacity="0"/><stop offset=".6" stop-color="#fff" stop-opacity=".15"/><stop offset=".68" stop-color="#fff" stop-opacity="0"/></linearGradient>
        <filter id="ms${i}" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="0" dy="1.5" stdDeviation="1" flood-color="#2E1C0A" flood-opacity=".35"/><feDropShadow dx="0" dy="${on ? 7 : 4}" stdDeviation="${on ? 5 : 3.5}" flood-color="#2E1C0A" flood-opacity=".22"/></filter>
        <clipPath id="mc${i}"><path d="${SHAPE}"/></clipPath></defs>
      <path d="${SHAPE}" fill="#FFFDF8" stroke="#FFFDF8" stroke-width="9" stroke-linejoin="round" filter="url(#ms${i})"/>
      <path d="${SHAPE}" fill="${fill}"/>
      <circle cx="50" cy="50" r="31" fill="none" stroke="${ring}" stroke-width="1.8" stroke-dasharray="3 3"/>
      <text x="50" y="35" text-anchor="middle" font-family="Courier Prime,monospace" font-weight="700" font-size="8.5" letter-spacing="1" fill="${on ? ink : color}" opacity="${on ? .8 : 1}">No.${i + 1}</text>
      <text x="50" y="60" text-anchor="middle" font-family="FFORounded,sans-serif" font-weight="900" font-size="19" fill="${ink}">${name}</text>
      <rect width="100" height="100" fill="url(#mg${i})" clip-path="url(#mc${i})"/>
    </svg><span class="ck" aria-hidden="true">✓</span>`;
  }

  // 由字串算出固定的數字（讓每張票根的章歪的角度固定）
  const hash = s => { let h = 0; for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) | 0; return Math.abs(h); };

  return { init, roughen, roughAll, STAMP, sticker, hash };
})();
