/* =========================================================
   週年報告圖卡：用 Canvas 畫出 1080×1920 的圖（IG 限時動態尺寸）
   版型＝圖卡 mockup v5（拼貼）：拍立得、車票、集章卡、成就貼紙、行李吊牌
   全部在使用者的手機裡畫，不會上傳。
   ========================================================= */
const Card = (() => {
  const W = 1080, H = 1920, DY = 60;            // DY：整體往下移，避開 IG 上方的頭像列
  const C = { kraft: '#D3B387', cream: '#F6F0E3', navy: '#2B3F8F', ink: '#2A2420', brown: '#5A4029', red: '#B8412F', green: '#3F6B45', blue: '#2C4C9C', grey: '#7E7366', sub: '#4F453B', dark: '#23170D' };
  const F = {
    hand: s => `${s}px FFOHand, FFORounded, sans-serif`,
    sans: (s, w = 700) => `${w} ${s}px FFORounded, "PingFang TC", sans-serif`,
    type: (s, w = 400) => `${w} ${s}px "Courier Prime", monospace`,
    en: s => `italic 400 ${s}px "Instrument Serif", serif`,
    num: (s, w = 800) => `${w} ${s}px Archivo, FFORounded, sans-serif`,
    big: s => `400 ${s}px Dokdo, FFORounded, sans-serif`   // 車票「第 N 天」的數字（Dokdo，Google Fonts，SIL OFL）
  };
  const hex = c => { const n = parseInt(c.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
  const lum = c => { const [r, g, b] = hex(c); return .299 * r + .587 * g + .114 * b; };
  const isOrange = c => { const [r, g, b] = hex(c); return r > 200 && g > 100 && b < 100; };
  const isYellow = c => { const [r, g, b] = hex(c); return r > 200 && g > 160 && b < 120; };
  // 背景色選項（成員色由網站另外加）
  // 個別背景的配色（HC 2026-12-02 指定）：hl＝名字底下的螢光筆、tapeL＝拍立得左上紙膠帶、tapeT＝車票紙膠帶、visited＝右上角章、darken＝背景加深
  const BG_THEME = {
    yellow: { tapeM: 'rgba(160,196,232,.85)' },   // 應援黃：重要時刻的紙膠帶改淺藍
    'm:俊希': { hl: 'rgba(255,255,255,A)', tapeL: 'rgba(206,188,236,.8)' },
    'm:小新': { darken: 'rgba(40,18,70,.22)' },
    'm:加藤': { hl: 'rgba(255,236,92,A)', hlA: .8, tapeL: 'rgba(242,207,85,.85)', tapeT: 'rgba(255,253,248,.85)', visited: '#2B3F8F' },
    'm:至琦': { light: true, hl: 'rgba(255,251,238,A)', visited: '#FFE84A', visitedBlend: 'source-over', visitedWear: .35 }   // light＝淺色背景，字改深色（HC 2026-12-02）
  };
  const BGS = [{ id: 'kraft', label: '牛皮紙', color: null, swatch: '#D3B387' }, { id: 'yellow', label: '應援黃', color: '#F2C94C' }, { id: 'night', label: '夜空藍', color: '#26304F' }];
  const rng = s => () => (s = (s * 16807) % 2147483647) / 2147483647;

  // ---------- 材質（畫一次就留著） ----------
  let TEX = null;
  function textures() {
    if (TEX) return TEX;
    const kraft = document.createElement('canvas'); kraft.width = W; kraft.height = H;
    let x = kraft.getContext('2d'), r = rng(42);
    x.fillStyle = C.kraft; x.fillRect(0, 0, W, H);
    for (let i = 0; i < 90; i++) {
      const cx = r() * W, cy = r() * H, rad = 80 + r() * 260, g = x.createRadialGradient(cx, cy, 0, cx, cy, rad), d = r() < .5;
      g.addColorStop(0, d ? 'rgba(120,80,40,.09)' : 'rgba(240,215,170,.13)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      x.fillStyle = g; x.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
    }
    for (let i = 0; i < 22000; i++) {
      const px = r() * W, py = r() * H, len = 3 + r() * 16, a = r() * Math.PI, d = r() < .55;
      x.strokeStyle = d ? `rgba(110,72,36,${.05 + r() * .13})` : `rgba(248,226,188,${.1 + r() * .22})`;
      x.lineWidth = .4 + r() * .9; x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a) * len, py + Math.sin(a) * len); x.stroke();
    }
    for (let i = 0; i < 1300; i++) { x.fillStyle = `rgba(80,50,22,${.2 + r() * .4})`; x.beginPath(); x.arc(r() * W, r() * H, .4 + r() * 1.3, 0, 7); x.fill(); }

    const paper = document.createElement('canvas'); paper.width = paper.height = 512;
    x = paper.getContext('2d'); r = rng(7);
    x.fillStyle = C.cream; x.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 2600; i++) {
      const px = r() * 512, py = r() * 512, len = 2 + r() * 10, a = r() * Math.PI;
      x.strokeStyle = r() < .6 ? `rgba(150,125,95,${.04 + r() * .08})` : `rgba(255,255,255,${.2 + r() * .3})`;
      x.lineWidth = .4 + r() * .6; x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a) * len, py + Math.sin(a) * len); x.stroke();
    }
    TEX = { kraft, paper };
    return TEX;
  }

  // ---------- 小工具 ----------
  let ctx, paperPat;
  // ---------- 匯出到 Figma 用：分圖層＋把文字記下來（平常不會啟用） ----------
  let CAP = null;
  function L(name) {                       // 換到下一個圖層：把目前畫的存起來、清空畫布
    if (!CAP) return;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    c.getContext('2d').drawImage(ctx.canvas, 0, 0);
    CAP.layers.push({ name: CAP.cur, canvas: c, blend: CAP.blend || 'NORMAL' });
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, W, H); ctx.restore();
    CAP.cur = name; CAP.blend = null;
  }
  function capText(text, x, y, sp = 0) {   // 記下一段文字（位置、字型、顏色、旋轉）
    const m = ctx.measureText(text), tf = ctx.getTransform();
    CAP.texts.push({ layer: CAP.cur, text, x, y, sp, font: ctx.font, color: String(ctx.fillStyle), align: ctx.textAlign,
      baseline: ctx.textBaseline, alpha: ctx.globalAlpha, w: m.width + sp * Math.max(0, [...text].length - 1),
      asc: m.fontBoundingBoxAscent, desc: m.fontBoundingBoxDescent, tf: [tf.a, tf.b, tf.c, tf.d, tf.e, tf.f] });
  }
  const rad = d => d * Math.PI / 180;
  function at(cx, cy, deg, fn) { ctx.save(); ctx.translate(cx, cy); ctx.rotate(rad(deg)); fn(); ctx.restore(); }
  function lift(fn, strong = 1) {          // 紙張的陰影（近的一層＋遠的一層）
    ctx.save(); ctx.shadowColor = 'rgba(50,30,10,.30)'; ctx.shadowBlur = 3; ctx.shadowOffsetY = 2; fn(); ctx.restore();
    ctx.save(); ctx.shadowColor = `rgba(50,30,10,${.22 * strong})`; ctx.shadowBlur = 36; ctx.shadowOffsetY = 18; fn(); ctx.restore();
  }
  function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h); }
  function paperRect(x, y, w, h) { lift(() => { ctx.fillStyle = paperPat; ctx.fillRect(x, y, w, h); }); ctx.fillStyle = paperPat; ctx.fillRect(x, y, w, h); }
  function tape(cx, cy, w, deg, color = 'rgba(240,228,205,.75)') {
    at(cx, cy, deg, () => {
      const h = 46, x0 = -w / 2, y0 = -h / 2, j = [0, .03, .06, .09].map(k => k * w);
      ctx.beginPath(); ctx.moveTo(x0, y0 + 4);
      j.forEach((d, i) => ctx.lineTo(x0 + d, y0 + (i % 2 ? 4 : 0)));
      ctx.lineTo(x0 + w * .91, y0); [.94, .97, 1].forEach((k, i) => ctx.lineTo(x0 + w * k, y0 + (i % 2 ? 0 : 4)));
      ctx.lineTo(x0 + w, y0 + h - 4); [.97, .94, .91].forEach((k, i) => ctx.lineTo(x0 + w * k, y0 + h - (i % 2 ? 4 : 0)));
      ctx.lineTo(x0 + w * .09, y0 + h); [.06, .03, 0].forEach((k, i) => ctx.lineTo(x0 + w * k, y0 + h - (i % 2 ? 0 : 4)));
      ctx.closePath();
      ctx.save(); ctx.shadowColor = 'rgba(50,30,10,.15)'; ctx.shadowBlur = 2; ctx.shadowOffsetY = 1; ctx.fillStyle = color; ctx.fill(); ctx.restore();
    });
  }
  function fit(text, font, size, maxW, min = 12) {     // 字太長就縮小
    let s = size; ctx.font = font(s);
    while (ctx.measureText(text).width > maxW && s > min) { s -= 1; ctx.font = font(s); }
    return s;
  }
  function spaced(text, x, y, sp) {                    // 有字距的英文小字
    if (CAP && CAP.text && ctx === CAP.ctx) { capText(text, x, y, sp); for (const ch of text) x += ctx.measureText(ch).width + sp; return x; }
    for (const ch of text) { ctx.fillText(ch, x, y); x += ctx.measureText(ch).width + sp; }
    return x;
  }
  const ymd = d => `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`;

  // 墨水章：先畫在小畫布，挖掉零星白點，再用 multiply 蓋上去
  function stamp(cx, cy, w, h, deg, color, draw, blend = 'multiply', wear = 1) {   // wear：斑駁程度（1＝原本，越小越清楚）
    const c = document.createElement('canvas'), pad = 10; c.width = w + pad * 2; c.height = h + pad * 2;
    const x = c.getContext('2d'); x.translate(pad, pad); x.strokeStyle = x.fillStyle = color; draw(x, w, h);
    x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'destination-out';
    const r = rng(Math.round(cx * 7 + cy));
    for (let i = 0; i < (w * h) / 60 * wear; i++) { x.fillStyle = `rgba(0,0,0,${(.25 + r() * .7) * Math.min(1, wear + .3)})`; x.beginPath(); x.arc(r() * c.width, r() * c.height, .5 + r() * 2.2, 0, 7); x.fill(); }
    for (let i = 0; i < Math.round(6 * wear); i++) { x.fillStyle = `rgba(0,0,0,${.08 + r() * .14})`; x.beginPath(); x.arc(r() * c.width, r() * c.height, 10 + r() * 24, 0, 7); x.fill(); }
    at(cx, cy, deg, () => { ctx.globalCompositeOperation = blend; ctx.globalAlpha = wear < 1 ? .96 : .9; ctx.drawImage(c, -c.width / 2, -c.height / 2); });
  }

  // ---------- 成就貼紙 ----------
  const star = (cx, cy, R, r, n = 5) => { let d = ''; for (let i = 0; i < n * 2; i++) { const a = Math.PI * i / n - Math.PI / 2, q = i % 2 ? r : R; d += (i ? 'L' : 'M') + (cx + q * Math.cos(a)).toFixed(1) + ' ' + (cy + q * Math.sin(a)).toFixed(1); } return d + 'Z'; };
  const scallop = (cx, cy, R, n = 22) => { let d = ''; for (let i = 0; i <= n * 4; i++) { const a = 2 * Math.PI * i / (n * 4), q = R + 6 * Math.cos(n * a); d += (i ? 'L' : 'M') + (cx + q * Math.cos(a)).toFixed(1) + ' ' + (cy + q * Math.sin(a)).toFixed(1); } return d + 'Z'; };
  const circ = (x, y, r) => `M${x + r} ${y}A${r} ${r} 0 1 0 ${x - r} ${y}A${r} ${r} 0 1 0 ${x + r} ${y}Z`;
  const crown = (cx, cy, R, r, n) => { let d = ''; for (let i = 0; i < n * 2; i++) { const a = Math.PI * i / n, q = i % 2 ? r : R; d += (i ? 'L' : 'M') + (cx + q * Math.cos(a)).toFixed(1) + ' ' + (cy + q * Math.sin(a)).toFixed(1); } return d + 'Z'; };
  const arrowPath = (x1, y1, x2, y2) => {      // 箭（尾巴 x1,y1 → 箭頭 x2,y2），給刀模用
    const L = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / L, uy = (y2 - y1) / L, nx = -uy, ny = ux;
    const P = (a, b) => `${(x1 + ux * a + nx * b).toFixed(1)} ${(y1 + uy * a + ny * b).toFixed(1)}`;
    return `M${P(0, -3.5)}L${P(L, -3.5)}L${P(L, 3.5)}L${P(0, 3.5)}Z M${P(-2, 0)}L${P(8, -11)}L${P(26, -11)}L${P(20, 0)}L${P(26, 11)}L${P(8, 11)}Z`;
  };
  const seg = (x1, y1, x2, y2, w) => {          // 一段有寬度的直線（放大鏡把手用）
    const L = Math.hypot(x2 - x1, y2 - y1), nx = -(y2 - y1) / L * w / 2, ny = (x2 - x1) / L * w / 2, f = v => v.toFixed(1);
    return `M${f(x1 + nx)} ${f(y1 + ny)}L${f(x2 + nx)} ${f(y2 + ny)}L${f(x2 - nx)} ${f(y2 - ny)}L${f(x1 - nx)} ${f(y1 - ny)}Z`;
  };
  const ARROWS = [[16, -4, 76, 100], [100, -14, 100, 94], [184, -2, 126, 100]];
  const twS = x => 100 + (x - 105) * 1.45;     // 台灣形狀左右放寬一點，字才放得下
  const TAIWAN = ('M118 10Q128 12 134 20Q140 30 142 42Q136 56 134 70Q130 92 124 112Q118 134 112 152Q106 172 100 190L97 206Q92 196 88 184Q80 172 76 160Q70 146 68 130Q66 112 70 96Q74 80 80 66Q86 52 94 40Q104 26 110 16Q114 10 118 10Z').replace(/(\d+(?:\.\d+)?) (\d+(?:\.\d+)?)/g, (_, x, y) => twS(+x).toFixed(1) + ' ' + y);
  const SHAPES = {
    bag: 'M46 74Q46 44 100 44Q154 44 154 74L160 150Q160 180 130 180H70Q40 180 40 150Z',
    heart: 'M100 178L26 104A42 42 0 0 1 100 42A42 42 0 0 1 174 104Z',
    heart3: 'M100 186L26 112A42 42 0 0 1 100 50A42 42 0 0 1 174 112Z ' + ARROWS.map(a => arrowPath(...a)).join(' '),
    ticket: 'M22 52H178V86A16 16 0 0 0 178 118V152H22V118A16 16 0 0 0 22 86Z',
    shield: 'M100 26L172 50V106Q172 160 100 192Q28 160 28 106V50Z',
    tv: 'M30 70H170A18 18 0 0 1 188 88V160A18 18 0 0 1 170 178H30A18 18 0 0 1 12 160V88A18 18 0 0 1 30 70Z',
    mountain: 'M100 34L192 180H8Z',
    clap: 'M18 78H182V178H18Z M16 40L176 24L182 62L22 76Z',
    oval: 'M14 106a86 64 0 1 0 172 0a86 64 0 1 0 -172 0Z',
    // 望遠鏡：鏡筒＋目鏡＋鏡頭罩＋三腳架
    // 雙筒望遠鏡（黑色兩管）＋黃色貼條
    binoc: 'M30 58H86Q94 58 94 66V186Q94 196 84 196H32Q22 196 22 186V66Q22 58 30 58Z M114 58H170Q178 58 178 66V186Q178 196 168 196H116Q106 196 106 186V66Q106 58 114 58Z M88 76H112V124H88Z M38 32H78Q82 32 82 36V60H34V36Q34 32 38 32Z M122 32H162Q166 32 166 36V60H118V36Q118 32 122 32Z M10 92H190V150H10Z',
    // 重要時刻候選：獎盃、皇冠、獎牌
    trophy: 'M56 38H144V74Q144 120 110 132V154H132V172H68V154H90V132Q56 120 56 74Z M58 52Q22 50 24 82Q28 112 64 112L66 100Q38 98 38 82Q38 64 58 64Z M142 52Q178 50 176 82Q172 112 136 112L134 100Q162 98 162 82Q162 64 142 64Z M54 172H146V194H54Z',
    crown2: 'M24 176L16 66L62 110L100 36L138 110L184 66L176 176Z',
    medal: 'M56 4H92L116 76H84Z M144 4H108L84 76H116Z ' + circ(100, 132, 66),
    // 瓶蓋：21 齒的皇冠蓋
    crown: crown(100, 108, 90, 76, 21),
    // 台北小巨蛋：方盒子＋微彎的白色屋頂
    arena: 'M18 178V96Q18 84 30 82Q100 54 170 82Q182 84 182 96V178Z',
    // 線圈筆記本
    notebook: 'M28 54H172Q180 54 180 62V188Q180 196 172 196H28Q20 196 20 188V62Q20 54 28 54Z',
    taiwan: TAIWAN,
    // 棒棒糖
    lolly: circ(100, 86, 72) + ' M94 150H106V214H94Z',
    // 爆米花：桶子＋上面一顆顆
    popcorn: 'M44 98L156 98L140 206L60 206Z ' + [[56, 94, 20], [78, 76, 22], [102, 68, 23], [126, 74, 22], [148, 92, 20], [90, 96, 18], [116, 96, 18]].map(([x, y, r]) => circ(x, y, r)).join(' '),
    // 鏡面球（舞廳燈光球）
    disco: circ(100, 118, 76) + ' M96 16H104V44H96Z M86 38H114V48H86Z',
    // 摩天輪
    wheel: circ(100, 90, 70) + ' ' + Array.from({ length: 8 }, (_, i) => { const a = -Math.PI / 2 + i * Math.PI / 4; return circ(+(100 + 74 * Math.cos(a)).toFixed(1), +(90 + 74 * Math.sin(a)).toFixed(1), 13); }).join(' ') + ' M90 96L54 202L70 202L100 122L130 202L146 202L110 96Z M40 198H160V212H40Z',
    // 腦袋
    brain: [[62, 92, 34], [98, 72, 36], [138, 84, 34], [154, 118, 28], [122, 134, 32], [80, 132, 32], [48, 118, 28], [100, 106, 40]].map(([x, y, r]) => circ(x, y, r)).join(' '),   // 2026-12-02 拿掉腦幹
    // ---- 2026-12-02 HC 改版 ----
    capz: crown(100, 110, 92, 84, 30),                                    // 瓶蓋（細密壓摺邊，照 HC 參考圖）
    ticket2: 'M14 58H186V94A16 16 0 0 0 186 126V162H14V126A16 16 0 0 0 14 94Z',   // 門票（左右半圓缺口）
    binoc2: 'M42 40H78Q84 40 84 46V70H36V46Q36 40 42 40Z M122 40H158Q164 40 164 46V70H116V46Q116 40 122 40Z M30 66H92V150H30Z M108 66H170V150H108Z M86 86H114V132H86Z ' + circ(61, 162, 40) + ' ' + circ(139, 162, 40),
    notebook2: 'M30 30H176Q186 30 186 40V196Q186 206 176 206H30Z',          // 筆記本（線圈在左）
    // 縣市外形：從 HC 給的地圖描出來（mockup/trace.js）
    taiwan3: 'M121.5 12.0L125.3 12.0L134.8 19.7L142.9 22.6L143.6 26.4L147.9 28.9L147.9 31.4L142.9 35.2L140.8 39.4L142.2 57.4L138.0 63.4L138.0 68.7L135.9 73.6L131.7 76.7L130.3 79.6L128.9 94.0L126.7 99.3L123.2 111.9L123.2 117.2L116.2 132.3L115.5 137.6L110.6 147.5L105.6 153.5L104.9 158.7L100.4 161.6L93.7 169.6L90.1 180.9L89.4 187.9L86.6 206.6L79.2 208.0L77.8 206.6L77.1 201.7L77.1 191.5L74.3 185.8L71.1 181.3L65.2 178.4L56.7 171.4L51.1 157.3L51.1 151.3L47.6 147.5L45.5 141.1L45.5 129.5L47.6 122.1L47.6 111.2L51.1 101.4L54.6 97.5L54.6 94.3L58.1 86.6L64.5 80.6L69.4 69.0L78.5 53.5L86.3 48.2L94.7 31.7L99.6 26.8L106.0 23.3L116.2 21.1L117.9 14.8L121.5 12.0Z',
    hualien: 'M110.5 12.0L114.3 12.0L123.2 16.1L128.0 15.5L131.3 18.6L136.6 17.1L139.4 12.0L142.7 12.0L151.1 17.6L162.5 19.6L165.5 23.4L165.0 25.4L162.0 27.2L160.0 33.0L147.8 42.4L147.8 49.8L142.7 51.6L143.2 55.4L141.2 57.6L140.7 64.5L144.2 67.8L144.2 71.6L139.2 76.9L138.7 87.3L130.0 106.8L128.0 121.8L124.5 129.7L123.5 139.0L121.4 142.8L119.9 159.8L116.6 160.8L112.8 158.3L110.0 158.3L106.2 161.1L105.7 164.4L108.2 166.7L108.7 169.5L102.2 175.8L102.2 179.1L98.1 185.4L96.1 195.8L93.5 197.6L94.0 200.9L92.0 206.0L90.5 208.0L79.1 208.0L77.3 205.5L69.4 201.4L67.7 194.3L63.4 195.3L57.5 191.3L50.7 189.2L47.6 185.7L46.1 180.4L42.1 177.6L43.1 172.2L36.0 167.9L34.5 163.6L37.5 160.1L40.5 159.3L40.0 154.0L44.1 151.2L44.1 148.4L49.7 139.3L60.1 138.8L60.8 131.2L71.0 127.4L73.5 121.3L74.5 111.9L68.9 106.6L68.9 103.8L72.5 101.5L74.5 93.1L80.6 83.2L79.1 69.3L82.6 64.0L82.6 61.2L88.2 56.4L88.2 53.6L83.1 49.3L83.1 41.9L85.2 39.9L89.5 39.9L92.8 36.6L93.3 33.8L98.4 29.0L99.4 25.7L107.5 19.4L107.5 16.6L110.5 12.0Z',
    taichung: 'M35.7 63.8L49.4 79.3L56.7 82.8L62.6 88.1L71.2 90.2L77.4 95.9L91.5 94.6L93.3 92.9L92.5 86.4L96.0 84.9L108.9 86.9L114.8 94.1L117.8 94.4L119.3 91.1L122.6 88.9L125.8 89.8L129.1 87.2L131.5 87.3L135.1 81.4L140.6 80.8L142.2 77.6L144.5 77.3L147.9 73.3L149.2 76.6L152.5 76.4L156.2 67.4L166.7 65.8L169.1 64.0L170.8 65.6L170.3 72.7L172.5 74.5L177.6 74.8L179.4 79.1L191.4 75.9L194.0 79.8L191.3 82.8L190.8 88.6L188.9 91.4L185.4 91.6L183.9 95.3L180.8 97.2L181.5 102.5L175.6 104.8L173.5 109.0L168.5 106.8L161.4 107.7L158.9 104.6L156.7 105.1L154.9 109.0L153.4 109.8L149.6 108.4L142.9 111.6L139.7 109.4L134.0 114.9L126.6 115.4L118.2 123.2L115.5 122.7L114.4 124.8L113.5 122.8L111.1 122.9L105.7 131.2L98.1 129.6L92.6 133.5L87.4 131.6L86.9 135.4L84.8 137.8L84.0 132.0L78.0 130.1L74.9 136.8L75.1 140.9L71.6 141.7L66.8 150.2L59.3 156.2L55.8 153.8L48.9 154.3L42.2 149.6L36.0 149.6L36.1 141.7L33.5 134.5L20.9 131.4L16.5 126.4L16.8 123.8L13.3 116.1L6.0 110.9L10.5 100.5L13.2 97.5L12.1 94.4L14.5 94.5L17.0 90.2L21.3 91.4L20.5 88.2L22.4 87.9L24.2 80.3L35.7 63.8Z',
    kaohsiung: 'M166.2 12.0L176.2 12.9L177.4 14.3L177.4 19.1L180.1 20.9L179.9 24.6L175.8 26.4L172.5 33.8L178.7 35.8L182.9 39.8L182.9 44.1L172.1 49.8L169.3 49.4L162.7 57.1L158.8 58.5L157.2 64.5L158.3 68.9L152.9 75.1L154.0 84.9L150.6 93.6L152.4 99.1L148.9 100.2L148.3 105.5L146.6 105.8L141.1 113.6L142.7 126.6L144.6 130.7L149.0 132.4L149.4 137.2L141.2 133.7L135.6 136.7L135.4 138.6L133.1 139.9L128.5 133.9L122.8 130.5L118.9 130.7L113.7 135.5L110.7 134.6L110.4 131.6L106.3 130.5L100.1 132.6L90.0 141.8L74.5 140.1L71.0 151.6L70.8 166.1L67.3 175.7L66.6 186.0L69.2 192.0L68.2 197.7L65.3 202.7L58.2 202.1L51.8 207.8L46.5 204.1L44.0 198.8L34.1 186.5L31.4 177.1L35.5 168.1L33.6 167.7L31.3 163.3L32.5 159.9L29.8 159.8L27.2 153.7L27.9 151.2L25.9 150.7L23.8 146.1L22.0 146.1L22.6 141.5L19.4 131.0L21.9 130.7L21.9 128.2L19.4 128.0L19.0 129.8L17.1 123.9L20.1 122.0L24.0 124.1L27.2 122.9L27.7 125.0L30.0 125.9L30.4 128.7L32.5 128.7L33.0 126.1L36.8 127.1L38.2 125.5L46.2 126.6L47.4 128.9L52.2 128.5L57.2 122.9L63.7 124.1L69.0 111.3L71.2 111.0L72.2 106.2L76.0 106.2L77.2 103.0L91.6 91.5L99.6 77.1L106.5 70.4L107.5 65.0L110.2 62.9L107.4 51.7L108.4 46.2L118.7 48.5L119.8 45.0L127.6 41.3L129.7 36.8L134.3 37.0L138.0 31.5L142.7 30.6L147.1 21.0L153.7 18.2L158.6 13.6L166.2 12.0Z',
    tent: 'M100 26L176 92L170 100V196H30V100L24 92Z M97 8H103V30H97Z',
    magnifier: circ(86, 100, 70) + ' ' + seg(130, 144, 150, 164, 18) + ' ' + seg(148, 162, 182, 196, 28) + ' ' + circ(182, 196, 14),
    binoc3: 'M16.5 132L54 75Q60 66 72 66H80Q88 66 88 76V128H112V76Q112 66 120 66H128Q140 66 146 75L183.5 132Z ' + circ(49, 143, 38) + ' ' + circ(151, 143, 38) + ' M7 85H193V121H7Z',   // 拿掉上方兩個目鏡；貼條四邊各外擴 1
    taiwan2: 'M126 8C136 6 148 14 150 24C152 34 146 40 144 50C138 86 128 124 114 160C106 182 102 198 100 212C96 216 90 214 90 208C86 192 76 178 66 166C56 152 52 134 54 112C56 92 66 74 78 60C90 44 102 30 112 18C116 12 120 8 126 8Z',
    tv2: 'M24 64H176Q192 64 192 80V170Q192 186 176 186H24Q8 186 8 170V80Q8 64 24 64Z M34 184H54V200H34Z M146 184H166V200H146Z',
    phone: 'M64 12H136Q160 12 160 36V184Q160 208 136 208H64Q40 208 40 184V36Q40 12 64 12Z',
    laptop: 'M40 44H160Q170 44 170 54V150H30V54Q30 44 40 44Z M26 154H174L188 176H12Z',   // 鍵盤座：上短下長
    wheel2: circ(100, 92, 74) + ' ' + Array.from({ length: 6 }, (_, i) => { const a = -Math.PI / 2 + i * Math.PI / 3; return circ(+(100 + 76 * Math.cos(a)).toFixed(1), +(92 + 76 * Math.sin(a)).toFixed(1), 15); }).join(' ') + ' M86 150L64 206H136L114 150Z'
  };
  // 台灣分區上色用（座標同 TAIWAN）
  const REGION = {
    north: () => { ctx.rect(0, 0, 200, 64); },
    central: () => { ctx.rect(0, 64, 200, 56); },
    south: () => { ctx.rect(0, 120, 200, 100); },
    east: () => { ctx.moveTo(twS(124), 60); ctx.lineTo(200, 60); ctx.lineTo(200, 220); ctx.lineTo(twS(100), 220); ctx.lineTo(twS(104), 182); ctx.quadraticCurveTo(twS(112), 120, twS(124), 60); }
  };
  const twX = y => twS(y < 100 ? 118 - (y - 40) * .33 : 98 - (y - 100) * .07);   // 台灣中線（直排文字用）

  // 內圈虛線：[中心 x, 中心 y, 縮放, 另外指定的形狀]；沒列的形狀太複雜，不畫
  const RING = {
    ticket: [100, 102, .84], heart: [100, 104, .76], heart3: [100, 112, .74, 'M100 186L26 112A42 42 0 0 1 100 50A42 42 0 0 1 174 112Z'],
    tv: [100, 124, .84], oval: [100, 106, .86], crown: [100, 108, .8], arena: [100, 130, .84],
    shield: [100, 106, .8], bag: [100, 112, .84], medal: [100, 132, .8, circ(100, 132, 66)],
    disco: [100, 118, .82, circ(100, 118, 76)]
  };
  // 每種徽章的樣子：shape 形狀、fill 底色、ink 字色、lines 換行、deco 細節、ty/tx 文字中心、fs 最大字級、tw 最寬、outline 文字描邊、vertical 直排
  const LOOK = {
    since: { shape: 'bag', fill: '#F2C94C', ink: '#3A2706', lines: ['入坑', '紀念章'], deco: 'handle', fs: 34 },
    opened: { shape: 'heart3', fill: '#F2B8C0', ink: '#5A1E2A', lines: ['三見鍾情'], deco: 'arrows', ty: 108, fs: 36, tw: 136, glossPath: 'M100 186L26 112A42 42 0 0 1 100 50A42 42 0 0 1 174 112Z' },
    firstticket: { shape: 'ticket2', fill: '#F4E7C8', ink: '#7A2E1E', lines: ['第一張', '票根'], deco: 'ticket2', ty: 110, tx: 92, fs: 36, tw: 104 },
    solo: { shape: 'heart', fill: '#D45E4C', ink: '#FFF7EE', ty: 100 },
    firstsaw: { shape: 'magnifier', fill: '#2B3A5C', ink: '#2B3A5C', lines: ['是我先', '看到ㄉ！'], deco: 'magnifier', ty: 100, tx: 86, fs: 28, tw: 106 },   // 字放在鏡片裡
    bottlecap: { shape: 'capz', fill: '#C8402F', ink: '#FFF7EE', noText: true, deco: 'capz' },   // 字像印在瓶蓋上：在 deco 裡畫
    arena: { shape: 'arena', fill: '#2B3F8F', ink: '#FFF7EE', lines: ['登上台北', '小巨蛋'], deco: 'arena', ty: 128, fs: 32, tw: 150 },
    signing: { shape: 'notebook2', fill: '#FFFDF8', ink: '#2B3F8F', lines: ['簽唱會', '全勤獎'], deco: 'notebook2', ty: 120, tx: 111, fs: 34, tw: 120 },
    island: { shape: 'taiwan3', fill: '#6DB57A', ink: '#FFFDF8', lines: ['環島巡禮'], vertical: true, vx: y => 120 - (y - 40) * .26, vdx: [0, -3, -6, -9], outline: '#2F6B3A', fs: 30, ty: 108 },   // vdx：每個字再左右微調
    east: { shape: 'hualien', fill: '#F2A97E', ink: '#4A220C', lines: ['首場', '東部活動'], vertical: true, vx: y => 132 - (y - 30) * .34, outline: '#FFFDF8', fs: 26, ty: 108 },
    central: { shape: 'taichung', fill: '#E8C65A', ink: '#3B2C06', lines: ['首場中部活動'], outline: '#FFFDF8', fs: 26, tw: 150, ty: 101, tx: 104 },
    south: { shape: 'kaohsiung', fill: '#EBA0B4', ink: '#4A1E2B', lines: ['首場', '南部活動'], vertical: true, vx: y => 150 - (y - 30) * .62, outline: '#FFFDF8', fs: 24, ty: 112 },
    dance: { shape: 'disco', fill: '#B9C3D3', ink: '#2B2140', lines: ['跟著', 'KATO老師', '舞力全開'], deco: 'disco', ty: 118, outline: '#FFFDF8', fs: 34, tw: 150 },
    milestone_trophy: { shape: 'trophy', ink: '#3A2706', lines: ['重要時刻', '你都在'], foil: true, ty: 80, fs: 19, tw: 76 },
    milestone_crown: { shape: 'crown2', ink: '#3A2706', lines: ['重要時刻', '你都在'], foil: true, deco: 'crown', ty: 140, fs: 25, tw: 130 },
    milestone_medal: { shape: 'medal', ink: '#3A2706', lines: ['重要時刻', '你都在'], deco: 'medal', ty: 134, fs: 22, tw: 96 },
    milestone: { shape: 'medal', ink: '#3A2706', lines: ['重要時刻', '你都在'], deco: 'medal', ty: 132, fs: 28, tw: 106 },
    milestone_shield: { shape: 'shield', fill: '#D9A934', ink: '#3A2706', lines: ['重要時刻', '你都在'], foil: true, ty: 102 },
    camera: { shape: 'tv2', fill: '#E9A04C', ink: '#FFF7EE', lines: ['最上鏡', '觀眾獎'], deco: 'tv2', ty: 122, tx: 78, fs: 30, tw: 92 },
    drama: { shape: 'popcorn', fill: '#FFF1D2', ink: '#8E2A20', lines: ['資深', '劇粉'], deco: 'popcorn', ty: 150, outline: '#FFFDF8', fs: 32 },
    firstsong: { shape: 'lolly', fill: '#FBD3DE', ink: '#7A1F3A', lines: ['見甜分冷', '首唱'], deco: 'lolly', ty: 86, outline: '#FFFDF8', fs: 32, tw: 136 },
    altitude: { shape: 'mountain', fill: '#5E8C6A', ink: '#FFF7EE', lines: ['解鎖', '海拔最高'], deco: 'snow', ty: 136, fs: 32, tw: 120 },
    hakka: { shape: 'brain', fill: '#F4A9C0', ink: '#6A1F3A', lines: ['客語版', '腦漂'], deco: 'brain', ty: 106, outline: '#FFFDF8', fs: 34 },
    concert: { shape: 'tent', fill: '#FFFDF8', ink: '#C8402F', lines: ['首場專場'], deco: 'tent', ty: 140, fs: 32, tw: 132 },
    online: { shape: 'phone', fill: '#3A3550', ink: '#FFFDF8', lines: ['螢幕前', '的應援'], deco: 'phone', ty: 104, fs: 32, tw: 92, outline: '#3A3550' },
    online10: { shape: 'laptop', fill: '#3A4256', ink: '#FFF7EE', lines: ['網路', '第一排'], deco: 'laptop', ty: 112, fs: 30, tw: 108 },
    mvall: { shape: 'clap', fill: '#2E2A28', ink: '#FFF7EE', lines: ['探班', '全勤獎'], deco: 'clap', ty: 130, fs: 34 }
  };
  const goldGrad = () => { const g = ctx.createLinearGradient(20, 20, 180, 190); [[0, '#FBEBA6'], [.3, '#D9A934'], [.52, '#FFF2B8'], [.75, '#C28E26'], [1, '#F2D77C']].forEach(([o, c]) => g.addColorStop(o, c)); return g; };
  const line = (w, c, pts) => { ctx.lineWidth = w; ctx.strokeStyle = c; ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.stroke(); };
  // 形狀填色之後加上的細節（座標 200×220）
  const DECO = {
    handle() { ctx.save(); ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(80, 44); ctx.quadraticCurveTo(80, 22, 100, 22); ctx.quadraticCurveTo(120, 22, 120, 44); ctx.strokeStyle = '#FFFDF8'; ctx.lineWidth = 20; ctx.stroke(); ctx.strokeStyle = C.navy; ctx.lineWidth = 6; ctx.stroke(); ctx.restore(); },
    antenna() { ctx.save(); ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(72, 30); ctx.lineTo(100, 66); ctx.lineTo(128, 30); ctx.strokeStyle = '#FFFDF8'; ctx.lineWidth = 20; ctx.stroke(); ctx.strokeStyle = '#3E6F6A'; ctx.lineWidth = 6; ctx.stroke(); ctx.restore(); },
    snow() { ctx.fillStyle = '#FFFDF8'; ctx.beginPath(); ctx.moveTo(100, 34); ctx.lineTo(128, 78); ctx.lineTo(114, 72); ctx.lineTo(100, 82); ctx.lineTo(86, 72); ctx.lineTo(72, 78); ctx.closePath(); ctx.fill(); },
    clap() { ctx.save(); ctx.beginPath(); ctx.moveTo(16, 40); ctx.lineTo(176, 24); ctx.lineTo(182, 62); ctx.lineTo(22, 76); ctx.closePath(); ctx.clip(); ctx.fillStyle = '#FFFDF8'; for (let i = 0; i < 7; i++) { ctx.beginPath(); ctx.moveTo(10 + i * 30, 80); ctx.lineTo(28 + i * 30, 80); ctx.lineTo(48 + i * 30, 20); ctx.lineTo(30 + i * 30, 20); ctx.closePath(); ctx.fill(); } ctx.restore(); },
    binoc() {
      ctx.fillStyle = '#4A4643'; ctx.fill(new Path2D('M38 32H78Q82 32 82 36V60H34V36Q34 32 38 32Z M122 32H162Q166 32 166 36V60H118V36Q118 32 122 32Z'));
      ctx.fillStyle = 'rgba(255,255,255,.14)'; ctx.fillRect(28, 64, 8, 120); ctx.fillRect(112, 64, 8, 120);
      [[58, 174], [142, 174]].forEach(([x, y]) => { ctx.fillStyle = '#7FB6E0'; ctx.beginPath(); ctx.arc(x, y, 16, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.beginPath(); ctx.arc(x - 5, y - 5, 4, 0, 7); ctx.fill(); });
      ctx.fillStyle = '#F2CF55'; ctx.fillRect(10, 92, 180, 58);
      ctx.fillStyle = 'rgba(0,0,0,.08)'; for (let x = 10; x < 190; x += 12) ctx.fillRect(x, 92, 1.5, 58);
    },
    arrows() {
      ARROWS.forEach(([x1, y1, x2, y2]) => {
        line(5, '#8A5A34', [[x1, y1], [x2, y2]]);
        const L = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / L, uy = (y2 - y1) / L, nx = -uy, ny = ux, P = (a, b) => [x1 + ux * a + nx * b, y1 + uy * a + ny * b];
        ctx.fillStyle = '#D8483C'; ctx.beginPath(); [P(0, 0), P(8, -10), P(24, -10), P(18, 0), P(24, 10), P(8, 10)].forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.fill();
      });
      ctx.fillStyle = '#F2B8C0'; ctx.fill(new Path2D('M100 186L26 112A42 42 0 0 1 100 50A42 42 0 0 1 174 112Z'));
      ctx.fillStyle = 'rgba(0,0,0,.12)'; ARROWS.forEach(([, , x, y]) => { ctx.beginPath(); ctx.ellipse(x, y, 5, 3, 0, 0, 7); ctx.fill(); });
    },
    crown() {
      ctx.fillStyle = 'rgba(120,80,20,.25)'; ctx.fillRect(18, 150, 164, 26);
      [[16, 66, '#2F5DB5'], [100, 36, '#C8402F'], [184, 66, '#2F5DB5']].forEach(([x, y, c]) => { ctx.fillStyle = '#FFFDF8'; ctx.beginPath(); ctx.arc(x, y, 11, 0, 7); ctx.fill(); ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, 8, 0, 7); ctx.fill(); });
    },
    medal() {
      ctx.fillStyle = '#C8402F'; ctx.fill(new Path2D('M56 4H92L116 76H84Z')); ctx.fillStyle = C.navy; ctx.fill(new Path2D('M144 4H108L84 76H116Z'));
      ctx.fillStyle = goldGrad(); ctx.beginPath(); ctx.arc(100, 132, 66, 0, 7); ctx.fill();
      ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(120,80,20,.4)'; ctx.beginPath(); ctx.arc(100, 132, 54, 0, 7); ctx.stroke();
      ctx.fillStyle = 'rgba(255,248,220,.35)'; ctx.fill(new Path2D(star(100, 132, 50, 22)));
    },
    scope() {
      ctx.fillStyle = C.navy; ctx.fill(new Path2D('M8 90H30V124H8Q4 124 4 120V94Q4 90 8 90Z M164 60H186Q192 60 192 66V148Q192 154 186 154H164Z'));
      ctx.fillStyle = '#7A5A3A'; ctx.fill(new Path2D('M92 136L104 136L78 206L66 206Z M104 136L116 136L142 206L130 206Z'));
      ctx.fillStyle = '#A9D3F0'; ctx.beginPath(); ctx.ellipse(178, 107, 7, 34, 0, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.beginPath(); ctx.ellipse(176, 92, 2.5, 10, 0, 0, 7); ctx.fill();
      ctx.fillStyle = C.navy; ctx.fill(new Path2D('M44 79L52 78V136L44 135Z M140 70L148 69V145L140 144Z'));
    },
    cap() {
      ctx.save(); ctx.strokeStyle = 'rgba(120,80,20,.45)'; ctx.lineWidth = 2;
      for (let i = 0; i < 21; i++) { const a = Math.PI * 2 * i / 21 + Math.PI / 21; line(2, 'rgba(120,80,20,.4)', [[100 + 66 * Math.cos(a), 108 + 66 * Math.sin(a)], [100 + 80 * Math.cos(a), 108 + 80 * Math.sin(a)]]); }
      ctx.fillStyle = '#C8402F'; ctx.beginPath(); ctx.arc(100, 108, 62, 0, 7); ctx.fill();
      ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,240,220,.5)'; ctx.beginPath(); ctx.arc(100, 108, 54, 0, 7); ctx.stroke();
      ctx.restore();
    },
    arena() {
      ctx.save(); ctx.clip(new Path2D(SHAPES.arena));
      for (let x = 32; x < 172; x += 14) line(1.5, 'rgba(255,255,255,.16)', [[x, 90], [x, 168]]);
      ctx.fillStyle = '#7F8FB5'; ctx.fillRect(0, 166, 200, 14);
      ctx.restore();
      ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(22, 90); ctx.quadraticCurveTo(100, 60, 178, 90); ctx.lineWidth = 12; ctx.strokeStyle = '#E9EEF6'; ctx.stroke();
    },
    notebook() {       // 筆記本封面：藍色封面＋標籤＋白色線圈
      ctx.save(); ctx.clip(new Path2D(SHAPES.notebook));
      ctx.fillStyle = 'rgba(255,255,255,.1)'; ctx.fillRect(20, 180, 160, 16);
      ctx.restore();
      ctx.fillStyle = '#FFFDF8'; rr(36, 106, 128, 72, 8); ctx.fill();
      ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(43,63,143,.4)'; rr(42, 112, 116, 60, 5); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.font = F.type(11, 700); ctx.textAlign = 'center'; ctx.fillText('NOTEBOOK', 100, 94);
      for (let x = 36; x <= 166; x += 16) {
        ctx.fillStyle = '#26303F'; ctx.beginPath(); ctx.arc(x, 66, 3.5, 0, 7); ctx.fill();
        ctx.lineWidth = 3.5; ctx.strokeStyle = '#F2F2F0'; ctx.beginPath(); ctx.ellipse(x, 54, 4.5, 12, 0, Math.PI * .5, Math.PI * 1.5, true); ctx.stroke();
      }
    },
    lolly() {
      ctx.fillStyle = '#EADBC3'; ctx.fillRect(94, 150, 12, 64);
      ctx.save(); ctx.beginPath(); ctx.arc(100, 86, 72, 0, 7); ctx.clip();
      ctx.beginPath(); for (let t = 0; t < Math.PI * 7; t += .08) { const r = 72 * t / (Math.PI * 6); const x = 100 + r * Math.cos(t), y = 86 + r * Math.sin(t); t ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
      ctx.lineWidth = 13; ctx.strokeStyle = '#EC7A98'; ctx.lineCap = 'round'; ctx.stroke(); ctx.restore();
      ctx.fillStyle = '#8EC5EA'; ctx.fill(new Path2D('M100 166L68 146Q60 166 68 188Z M100 166L132 146Q140 166 132 188Z')); ctx.beginPath(); ctx.arc(100, 166, 8, 0, 7); ctx.fill();   // 蝴蝶結：單一顏色
    },
    popcorn() {
      const bucket = new Path2D('M44 98L156 98L140 206L60 206Z');
      ctx.save(); ctx.clip(bucket); ctx.fillStyle = '#FFFDF8'; ctx.fill(bucket);
      ctx.fillStyle = '#D8483C'; for (let i = 0; i < 7; i += 2) { const a = 44 + i * 16, b2 = 60 + i * 11.4; ctx.beginPath(); ctx.moveTo(a, 98); ctx.lineTo(a + 16, 98); ctx.lineTo(b2 + 11.4, 206); ctx.lineTo(b2, 206); ctx.closePath(); ctx.fill(); }
      ctx.fillRect(0, 98, 200, 12); ctx.restore();
      ctx.fillStyle = 'rgba(214,160,70,.35)'; [[60, 88], [84, 70], [108, 60], [130, 70], [146, 88], [96, 92]].forEach(([x, y]) => { ctx.beginPath(); ctx.arc(x + 6, y + 6, 6, 0, 7); ctx.fill(); });
    },
    disco() {
      const r = rng(7);
      ctx.fillStyle = '#8A8F99'; ctx.fillRect(96, 16, 8, 28); ctx.fillRect(86, 38, 28, 10);
      ctx.save(); ctx.beginPath(); ctx.arc(100, 118, 76, 0, 7); ctx.clip();
      const pal = ['#EEF2F8', '#CED6E2', '#A3AFC2', '#F7F9FC', '#8D99AE', '#F5B8D0', '#B8D8F5', '#F7E3A0'];
      for (let y = 40; y < 196; y += 15) for (let x = 22; x < 180; x += 15) { ctx.fillStyle = pal[Math.floor(r() * (r() < .8 ? 5 : 8))]; ctx.fillRect(x, y, 14, 14); }
      const g = ctx.createRadialGradient(78, 92, 10, 100, 118, 80); g.addColorStop(0, 'rgba(255,255,255,.35)'); g.addColorStop(.7, 'rgba(40,50,70,0)'); g.addColorStop(1, 'rgba(40,50,70,.5)');
      ctx.fillStyle = g; ctx.fillRect(0, 30, 200, 180); ctx.restore();
      ctx.fillStyle = '#FFFDF8'; sparkle(40, 52, 12); sparkle(164, 168, 9); sparkle(162, 64, 6);
    },
    wheel(memberColors, members) {
      ctx.fillStyle = '#D5483A'; ctx.fill(new Path2D('M90 96L54 202L70 202L100 122L130 202L146 202L110 96Z M40 198H160V212H40Z'));
      ctx.fillStyle = '#F7DDE2'; ctx.beginPath(); ctx.arc(100, 90, 70, 0, 7); ctx.fill();
      for (let i = 0; i < 8; i++) { const a = -Math.PI / 2 + i * Math.PI / 4; line(2.5, '#D5483A', [[100, 90], [100 + 66 * Math.cos(a), 90 + 66 * Math.sin(a)]]); }
      ctx.lineWidth = 6; ctx.strokeStyle = '#D5483A'; ctx.beginPath(); ctx.arc(100, 90, 68, 0, 7); ctx.stroke();
      ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(100, 90, 52, 0, 7); ctx.stroke();
      const cols = [...members.map(m => (memberColors[m] || {}).color).filter(Boolean), YELLOW];
      for (let i = 0; i < 8; i++) { const a = -Math.PI / 2 + i * Math.PI / 4; ctx.fillStyle = cols[i % cols.length]; ctx.beginPath(); ctx.arc(100 + 74 * Math.cos(a), 90 + 74 * Math.sin(a), 11, 0, 7); ctx.fill(); }
      ctx.fillStyle = '#FFFDF8'; ctx.beginPath(); ctx.arc(100, 90, 32, 0, 7); ctx.fill();
      ctx.lineWidth = 2.5; ctx.strokeStyle = '#D5483A'; ctx.stroke();
    },
    capz() {         // 瓶蓋：壓摺邊＋亮弧；字像印在瓶蓋上（上緣弧形字＋中間大字＋印刷圈）
      ctx.fillStyle = 'rgba(0,0,0,.12)'; ctx.beginPath(); ctx.arc(100, 110, 78, 0, 7); ctx.fill();
      ctx.fillStyle = '#C8402F'; ctx.beginPath(); ctx.arc(100, 110, 74, 0, 7); ctx.fill();
      ctx.save(); ctx.lineCap = 'round'; ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(255,248,238,.7)'; ctx.beginPath(); ctx.arc(100, 110, 70, Math.PI * .82, Math.PI * 1.18); ctx.stroke(); ctx.restore();
      const ink = '#FFF3DC';
      ctx.save(); ctx.fillStyle = ink; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = F.sans(13, 900); ctx.fillText('★  ★  ★', 100, 72);
      ctx.font = F.sans(28, 900); ctx.fillText('瓶蓋工廠', 100, 102);
      ctx.font = F.sans(30, 900); ctx.fillText('全勤獎', 100, 138);
      ctx.restore();
    },
    tent() {         // 馬戲團帳篷（簡化）：紅白屋頂、黃色邊、旗子、大招牌放字
      const roof = new Path2D('M100 26L176 92L24 92Z'), body = new Path2D('M30 96H170V196H30Z');
      ctx.save(); ctx.clip(roof); ctx.fillStyle = '#D8483C'; for (let i = 0; i < 6; i += 2) { ctx.beginPath(); ctx.moveTo(100, 26); ctx.lineTo(24 + i * 25.3, 92); ctx.lineTo(24 + (i + 1) * 25.3, 92); ctx.closePath(); ctx.fill(); } ctx.restore();
      ctx.save(); ctx.clip(body); ctx.fillStyle = '#D8483C'; for (let x = 30; x < 170; x += 47) ctx.fillRect(x, 96, 23, 100); ctx.restore();
      ctx.fillStyle = '#F2C94C'; ctx.fillRect(22, 88, 156, 10);
      ctx.fillStyle = '#8A5A34'; ctx.fillRect(98, 8, 4, 22); ctx.fillStyle = '#F2C94C'; ctx.beginPath(); ctx.moveTo(102, 9); ctx.lineTo(122, 14); ctx.lineTo(102, 20); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#FFFDF8'; rr(24, 112, 152, 52, 12); ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#C8402F'; rr(29, 117, 142, 42, 8); ctx.stroke();
    },
    magnifier() {    // 放大鏡（照 HC 參考圖）：深藍鏡框、淺藍鏡片＋兩道反光、橘色把手；中間黃色貼條放字
      line(18, '#2B3A5C', [[130, 144], [150, 164]]);
      // 把手尾端要跟底下的圓對齊，不然會露出一圈深藍（HC 12/03）
      ctx.save(); ctx.lineCap = 'round'; line(28, '#D98A42', [[150, 164], [182, 196]]); line(8, 'rgba(255,255,255,.18)', [[156, 166], [178, 188]]); ctx.restore();
      ctx.fillStyle = '#2B3A5C'; ctx.beginPath(); ctx.arc(86, 100, 70, 0, 7); ctx.fill();
      ctx.fillStyle = '#D4E3F2'; ctx.beginPath(); ctx.arc(86, 100, 60, 0, 7); ctx.fill();
      ctx.save(); ctx.lineCap = 'round'; ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.arc(86, 100, 52, Math.PI * 1.18, Math.PI * 1.34); ctx.stroke();
      ctx.beginPath(); ctx.arc(86, 100, 52, Math.PI * .62, Math.PI * .74); ctx.stroke(); ctx.restore();
    },
    binoc3() {       // 雙筒望遠鏡（照 HC 參考構圖，填色）：斜鏡筒、目鏡、大鏡片、中間轉軸；下面黃色貼條放字
      ctx.fillStyle = '#34406B'; ctx.fill(new Path2D('M16.5 132L54 75Q60 66 72 66H80Q88 66 88 76V132Z M183.5 132L146 75Q140 66 128 66H120Q112 66 112 76V132Z'));
      ctx.fillStyle = '#1F2540'; rr(90, 92, 20, 40, 10); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.fill(new Path2D('M30 118L58 78Q62 74 68 74V84Q64 84 60 90L38 122Z'));
      [[49, 143], [151, 143]].forEach(([x, y]) => {
        ctx.fillStyle = '#1F2540'; ctx.beginPath(); ctx.arc(x, y, 38, 0, 7); ctx.fill();
        const g = ctx.createRadialGradient(x - 8, y - 8, 4, x, y, 26); g.addColorStop(0, '#D6EEFB'); g.addColorStop(1, '#4F8FC6');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 25, 0, 7); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.beginPath(); ctx.arc(x - 9, y - 9, 6, 0, 7); ctx.fill();
      });
      ctx.fillStyle = '#F2CF55'; ctx.fillRect(7, 85, 186, 36);   // 貼條在望遠鏡中間
    },
    ticket2() {      // 門票（簡化）：只有一條撕線（跟字同色）
      ctx.save(); ctx.globalAlpha = .55; ctx.setLineDash([6, 6]); line(3, '#7A2E1E', [[156, 66], [156, 154]]); ctx.restore();
    },
    binoc2() {       // 雙筒望遠鏡：深色機身、大鏡片、黃色貼條放字
      ctx.fillStyle = '#4A4643'; ctx.fill(new Path2D('M42 40H78Q84 40 84 46V70H36V46Q36 40 42 40Z M122 40H158Q164 40 164 46V70H116V46Q116 40 122 40Z M86 86H114V132H86Z'));
      [[61, 162], [139, 162]].forEach(([x, y]) => {
        ctx.fillStyle = '#1E1B1A'; ctx.beginPath(); ctx.arc(x, y, 34, 0, 7); ctx.fill();
        const g = ctx.createRadialGradient(x - 8, y - 8, 4, x, y, 28); g.addColorStop(0, '#CFE8F8'); g.addColorStop(1, '#4F8FC6');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 27, 0, 7); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.beginPath(); ctx.arc(x - 9, y - 9, 6, 0, 7); ctx.fill();
      });
      ctx.fillStyle = '#F2CF55'; ctx.fillRect(4, 92, 192, 42);
    },
    notebook2() {    // 白色筆記本：左邊線圈＋彩色塗鴉
      ctx.fillStyle = 'rgba(43,63,143,.08)'; ctx.fillRect(30, 30, 18, 176);
      const dood = [['#E8833A', 'star', 162, 52], ['#EE9DB4', 'heart', 72, 52], ['#F2C94C', 'dot', 116, 50], ['#8C68B8', 'circle', 72, 186], ['#4E9A5B', 'wave', 150, 188], ['#86C3E6', 'star', 112, 190]];   // 塗鴉只放上下兩排，不壓到字
      ctx.save(); ctx.lineCap = ctx.lineJoin = 'round';
      dood.forEach(([c, k, x, y]) => {
        ctx.strokeStyle = ctx.fillStyle = c; ctx.lineWidth = 4;
        if (k === 'star') ctx.fill(new Path2D(star(x, y, 12, 5)));
        else if (k === 'heart') ctx.fill(new Path2D(`M${x} ${y + 9}L${x - 10} ${y - 1}A5.5 5.5 0 0 1 ${x} ${y - 7}A5.5 5.5 0 0 1 ${x + 10} ${y - 1}Z`));
        else if (k === 'wave') { ctx.beginPath(); ctx.moveTo(x - 18, y); ctx.quadraticCurveTo(x - 9, y - 9, x, y); ctx.quadraticCurveTo(x + 9, y + 9, x + 18, y); ctx.stroke(); }
        else if (k === 'circle') { ctx.beginPath(); ctx.arc(x, y, 9, 0, 7); ctx.stroke(); }
        else { [[0, 0], [12, 4], [-10, 6]].forEach(([dx, dy]) => { ctx.beginPath(); ctx.arc(x + dx, y + dy, 3.5, 0, 7); ctx.fill(); }); }
      });
      ctx.restore();
      for (let y = 46; y <= 192; y += 16) {
        ctx.fillStyle = '#26303F'; ctx.beginPath(); ctx.arc(40, y, 3.5, 0, 7); ctx.fill();
        ctx.lineWidth = 4; ctx.strokeStyle = '#9AA3B2'; ctx.beginPath(); ctx.ellipse(30, y, 13, 4.5, 0, Math.PI, Math.PI * 2.02); ctx.stroke();
      }
    },
    tv2() {          // 電視：螢幕＋圓形旋鈕＋喇叭孔＋天線
      ctx.save(); ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(70, 26); ctx.lineTo(100, 62); ctx.lineTo(132, 22); ctx.strokeStyle = '#FFFDF8'; ctx.lineWidth = 18; ctx.stroke(); ctx.strokeStyle = '#7A4A1E'; ctx.lineWidth = 5; ctx.stroke(); ctx.restore();
      ctx.fillStyle = '#7A4A1E'; ctx.fillRect(34, 184, 20, 16); ctx.fillRect(146, 184, 20, 16);
      ctx.fillStyle = '#2F6F6A'; rr(22, 78, 116, 94, 16); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.14)'; rr(30, 84, 40, 20, 8); ctx.fill();
      [[164, 102, '#FFF1D2'], [164, 136, '#FFF1D2']].forEach(([x, y, c]) => { ctx.fillStyle = '#7A4A1E'; ctx.beginPath(); ctx.arc(x, y, 13, 0, 7); ctx.fill(); ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, 8, 0, 7); ctx.fill(); });
      ctx.fillStyle = 'rgba(122,74,30,.6)'; for (let y = 156; y <= 170; y += 6) ctx.fillRect(152, y, 24, 3);
    },
    phone() {        // 手機：亮螢幕、瀏海、愛心飄起來
      const g = ctx.createLinearGradient(0, 24, 0, 196); g.addColorStop(0, '#C9B8EE'); g.addColorStop(1, '#8F7CC8');
      ctx.fillStyle = g; rr(50, 24, 100, 172, 16); ctx.fill();
      ctx.fillStyle = '#3A3550'; rr(84, 28, 32, 9, 4.5); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.7)'; rr(82, 184, 36, 4, 2); ctx.fill();
      [['#F27FA0', 132, 172, 9], ['#FFFDF8', 120, 160, 6], ['#F2C94C', 138, 152, 7]].forEach(([c, x, y, r]) => { ctx.fillStyle = c; ctx.fill(new Path2D(`M${x} ${y + r}L${x - r} ${y}A${r / 2} ${r / 2} 0 0 1 ${x} ${y - r * .7}A${r / 2} ${r / 2} 0 0 1 ${x + r} ${y}Z`)); });
    },
    laptop() {       // 筆電直播：螢幕、紅色 LIVE、鍵盤座
      ctx.fillStyle = '#5B7DB8'; rr(40, 54, 120, 88, 6); ctx.fill();
      ctx.fillStyle = '#D8483C'; rr(46, 58, 40, 14, 7); ctx.fill();
      ctx.fillStyle = '#FFFDF8'; ctx.beginPath(); ctx.arc(54, 65, 3, 0, 7); ctx.fill(); ctx.font = F.type(10, 700); ctx.textAlign = 'left'; ctx.fillText('LIVE', 59, 69);
      ctx.fillStyle = '#C9CED8'; ctx.fill(new Path2D('M26 154H174L188 176H12Z')); ctx.fillStyle = '#9AA3B2'; ctx.fillRect(84, 166, 32, 5);
    },
    wheel2(memberColors, members) {   // 摩天輪（簡化）：6 個車廂、粗輪框、中間大圓放字
      ctx.fillStyle = '#D5483A'; ctx.fill(new Path2D('M86 150L64 206H136L114 150Z'));
      ctx.fillStyle = '#F7DDE2'; ctx.beginPath(); ctx.arc(100, 92, 74, 0, 7); ctx.fill();
      for (let i = 0; i < 6; i++) { const a = -Math.PI / 2 + i * Math.PI / 3; line(4, '#D5483A', [[100, 92], [100 + 70 * Math.cos(a), 92 + 70 * Math.sin(a)]]); }
      ctx.lineWidth = 7; ctx.strokeStyle = '#D5483A'; ctx.beginPath(); ctx.arc(100, 92, 70, 0, 7); ctx.stroke();
      const cols = members.map(m => (memberColors[m] || {}).color).filter(Boolean);
      for (let i = 0; i < 6; i++) { const a = -Math.PI / 2 + i * Math.PI / 3; ctx.fillStyle = cols[i % cols.length] || YELLOW; ctx.beginPath(); ctx.arc(100 + 76 * Math.cos(a), 92 + 76 * Math.sin(a), 13, 0, 7); ctx.fill(); }
      ctx.fillStyle = '#FFFDF8'; ctx.beginPath(); ctx.arc(100, 92, 46, 0, 7); ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#D5483A'; ctx.stroke();
    },
    brain() {
      ctx.save(); ctx.clip(new Path2D(SHAPES.brain)); ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.lineWidth = 5; ctx.strokeStyle = '#D16A90';
      ['M100 34Q92 56 104 70Q114 86 100 100', 'M36 104Q50 90 62 104Q72 118 86 106', 'M60 64Q74 60 76 76', 'M118 48Q124 64 140 60', 'M128 100Q142 90 156 104', 'M140 140Q130 128 116 138', 'M60 148Q72 138 86 150', 'M150 72Q164 80 160 94', 'M100 120Q104 134 96 146']
        .forEach(d => ctx.stroke(new Path2D(d)));
      ctx.restore();
    }
  };
  function splitName(name) {
    const g = [...name];
    if (g.length <= 4) return [name];
    const half = Math.ceil(g.length / 2);
    return [g.slice(0, half).join(''), g.slice(half).join('')];
  }
  // ---------- 成員齒邊貼紙（跟個人檔案頁同款，座標 0～100） ----------
  const MEMBER_SHAPE = (() => { let d = ''; const n = 11; for (let i = 0; i <= n * 8; i++) { const t = 2 * Math.PI * i / (n * 8), q = 40 + 3.2 * Math.cos(n * t); d += (i ? 'L' : 'M') + (50 + q * Math.cos(t)).toFixed(2) + ' ' + (50 + q * Math.sin(t)).toFixed(2); } return d + 'Z'; })();
  const LIGHT = '#FFF8EE';
  // 貼紙風格：'hc'＝照 HC 在 Figma 畫的貼紙（白邊細一點、投影偏右下、內圈虛線）；'old'＝原本程式畫的
  let STYLE = 'hc';
  function dieCut(path, lw) {               // 白色刀模邊＋陰影（陰影用畫面像素，不受縮放影響）
    if (STYLE === 'hc') {                   // HC 規格：白邊在形狀外約 8/181、投影 x3 y4 模糊 9、灰 37%
      const t = ctx.getTransform(), sx = Math.hypot(t.a, t.b);
      ctx.save(); ctx.lineJoin = 'round'; ctx.lineWidth = lw * .8; ctx.strokeStyle = ctx.fillStyle = '#FFFFFF';
      ctx.shadowColor = 'rgba(85,85,85,.37)'; ctx.shadowOffsetX = 3 * sx * .9; ctx.shadowOffsetY = 4 * sx * .9; ctx.shadowBlur = 18 * sx * .9;
      ctx.stroke(path); ctx.shadowColor = 'transparent'; ctx.fill(path); ctx.restore(); return;
    }
    ctx.save(); ctx.lineJoin = 'round'; ctx.lineWidth = lw; ctx.strokeStyle = ctx.fillStyle = '#FFFDF8';
    ctx.shadowColor = 'rgba(46,28,10,.36)'; ctx.shadowBlur = 4; ctx.shadowOffsetY = 2; ctx.stroke(path);
    ctx.shadowColor = 'rgba(46,28,10,.2)'; ctx.shadowBlur = 16; ctx.shadowOffsetY = 8; ctx.stroke(path);
    ctx.shadowColor = 'transparent'; ctx.fill(path); ctx.restore();
  }
  function gloss(path, s) {
    ctx.save(); ctx.clip(path);
    const g = ctx.createLinearGradient(0, 0, s, s);
    g.addColorStop(0, 'rgba(255,255,255,.6)'); g.addColorStop(.3, 'rgba(255,255,255,0)'); g.addColorStop(.56, 'rgba(255,255,255,.16)'); g.addColorStop(.63, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, s, s * 1.2); ctx.restore();
  }
  // ---------- HC 在 Figma 畫的貼紙（stickers/*.png，1.5 倍；原檔在 figma素材/貼紙 by hc）；載不到就用程式畫的 ----------
  // ox, oy＝SVG 裡對準貼紙中心的點；unit＝程式版 size 對應的 SVG 寬度
  // 網路慢、等太久先畫了替代版（沒網格的背景、程式畫的貼紙、黑體字）時，等真的載好再通知外面重畫一次
  let lateTimer = null;
  const late = { fn: null };
  function lateDone() { clearTimeout(lateTimer); lateTimer = setTimeout(() => late.fn && late.fn(), 120); }
  function withTimeout(p, ms) {
    let timedOut = false;
    p.then(() => { if (timedOut) lateDone(); });
    return Promise.race([p, new Promise(r => setTimeout(() => { timedOut = true; r(null); }, ms))]);
  }
  const ART_BASE = ((document.currentScript || {}).src || '').replace(/js\/card\.js.*$/, '');
  const ART = {}, ART_BOX = { member: [119.5, 120, 212], solo: [120, 115.5, 200], badge: [109.5, 125, 222] };
  const artLoading = {};
  function loadArt(site, who) {               // who＝要用到的成員名字（'all'＝全員／團粉）；不給就全部載
    const files = { 'badge:since': 'badge-since', 'member:all': 'member-all', 'solo:all': 'solo-all' };
    site.members.forEach((m, i) => { const n = String(i + 1).padStart(2, '0'); files['member:' + m] = 'member-' + n; files['solo:' + m] = 'solo-' + n; });
    const want = Object.keys(files).filter(k => !who || k === 'badge:since' || who.includes(k.split(':')[1]));
    const jobs = want.map(k => artLoading[k] || (artLoading[k] = new Promise(res => {
      const im = new Image(); im.onload = () => { ART[k] = im; res(); }; im.onerror = () => { delete artLoading[k]; res(); };
      im.src = ART_BASE + 'stickers/' + files[k] + '.webp?v=20261203w';
    })));
    return withTimeout(Promise.all(jobs), 5000);
  }
  // 報告背景圖：kraft／yellow／night／m:成員名 → bg/*.jpg；載不到就用程式畫的
  const bgCache = {};
  function loadBg(id, site) {
    if (!id) return Promise.resolve(null);
    const file = id.startsWith('m:') ? 'm-' + String(site.members.indexOf(id.slice(2)) + 1).padStart(2, '0') : id;
    if (!/^(kraft|yellow|night|m-0[1-9])$/.test(file)) return Promise.resolve(null);
    bgCache[file] ||= new Promise(res => {
      const im = new Image(); im.onload = () => res(im); im.onerror = () => { delete bgCache[file]; res(null); };
      im.src = ART_BASE + 'bg/' + file + '.jpg?v=20261202';
    });
    return withTimeout(bgCache[file], 30000);   // 背景圖（含網格）一定等它到再畫，不先畫沒網格的替代版；真的超過 30 秒才先用替代版、到了自動補畫
  }
  function drawArt(key, kind, cx, cy, size, deg) {
    const im = ART[key]; if (!im) return false;
    const [ox, oy, unit] = ART_BOX[kind], s = size / unit;
    at(cx, cy, deg, () => ctx.drawImage(im, -ox * s, -oy * s, im.naturalWidth / 1.5 * s, im.naturalHeight / 1.5 * s));
    return true;
  }

  function memberSticker(name, no, mc, cx, cy, size, deg) {
    if (drawArt('member:' + name, 'member', cx, cy, size, deg)) return;
    const k = size / 100, path = new Path2D(MEMBER_SHAPE), ink = mc.text || C.ink;
    at(cx, cy, deg, () => {
      ctx.scale(k, k); ctx.translate(-50, -50);
      dieCut(path, 9);
      ctx.fillStyle = mc.color; ctx.fill(path);
      ctx.save(); ctx.setLineDash([3, 3]); ctx.lineWidth = 1.8; ctx.strokeStyle = ink === LIGHT ? 'rgba(255,248,238,.6)' : 'rgba(0,0,0,.25)';
      ctx.beginPath(); ctx.arc(50, 50, 31, 0, 7); ctx.stroke(); ctx.restore();
      ctx.fillStyle = ink; ctx.textAlign = 'center';
      ctx.globalAlpha = .8; ctx.font = F.type(8.5, 700); spacedC('No.' + no, 50, 35, 1); ctx.globalAlpha = 1;
      fit(name, s => F.sans(s, 900), 19, 54, 10); ctx.fillText(name, 50, 60);
      gloss(path, 100);
    });
  }
  function spacedC(text, cx, y, sp) {       // 置中的有字距小字
    ctx.textAlign = 'left'; let w = 0; for (const ch of text) w += ctx.measureText(ch).width + sp;
    spaced(text, cx - (w - sp) / 2, y, sp); ctx.textAlign = 'center';
  }
  const sparkle = (x, y, r) => { ctx.beginPath(); ctx.moveTo(x, y - r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.quadraticCurveTo(x, y, x, y + r); ctx.quadraticCurveTo(x, y, x - r, y); ctx.quadraticCurveTo(x, y, x, y - r); ctx.fill(); };

  // 全員最愛：官方應援色黃色的大徽章（7 色小點＝7 位成員）
  const YELLOW = '#F9D338';
  function allSticker(members, memberColors, cx, cy, size, deg) {
    if (drawArt('member:all', 'member', cx, cy, size, deg)) return;
    const k = size / 100;
    let d = ''; for (let i = 0; i < 48; i++) { const a = Math.PI * i / 24 - Math.PI / 2, q = i % 2 ? 43.5 : 48; d += (i ? 'L' : 'M') + (50 + q * Math.cos(a)).toFixed(2) + ' ' + (50 + q * Math.sin(a)).toFixed(2); }
    const path = new Path2D(d + 'Z');
    at(cx, cy, deg, () => {
      ctx.scale(k, k); ctx.translate(-50, -50);
      dieCut(path, 7);
      const g = ctx.createLinearGradient(10, 6, 90, 94); g.addColorStop(0, '#FFE877'); g.addColorStop(.5, YELLOW); g.addColorStop(1, '#EDB51C');
      ctx.fillStyle = g; ctx.fill(path);
      ctx.save(); ctx.setLineDash([2.4, 2.4]); ctx.lineWidth = 1.4; ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.beginPath(); ctx.arc(50, 50, 38, 0, 7); ctx.stroke(); ctx.restore();
      ctx.fillStyle = '#3A2A06'; ctx.textAlign = 'center'; ctx.font = F.num(17, 800); ctx.fillText('F.F.O', 50, 55);
      ctx.font = F.type(6.5, 700); spacedC('ALL ' + members.length, 50, 65, .8);
      ctx.fillStyle = '#FFFDF8'; sparkle(80, 18, 5); sparkle(16, 76, 3.5);
      gloss(path, 100);
    });
  }

  // 唯粉認證：成員貼紙的升級版（金色箔邊＋緞帶）
  function soloSticker(b, no, mc, cx, cy, size, deg, members, memberColors) {
    const group = !!b.group;
    if (drawArt('solo:' + (group ? 'all' : b.member), 'solo', cx, cy, size, deg)) return;
    if (group) mc = { color: YELLOW, text: '#3A2A06' };
    const k = size / 200, ink = mc.text || LIGHT;
    const foil = new Path2D(scallop(100, 100, 82, 24));
    const tails = new Path2D('M78 136L106 150L82 214L72 196L54 204Z M122 136L94 150L118 214L128 196L146 204Z');
    at(cx, cy, deg, () => {
      ctx.scale(k, k); ctx.translate(-100, -110);
      const both = new Path2D(); both.addPath(tails); both.addPath(foil);
      dieCut(both, 16);
      ctx.fillStyle = group ? '#E0A91A' : mc.color; ctx.fill(tails); ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.fill(tails);
      const g = ctx.createLinearGradient(20, 10, 180, 190);
      [[0, '#FBEBA6'], [.28, '#D9A934'], [.5, '#FFF2B8'], [.72, '#C28E26'], [1, '#F2D77C']].forEach(([o, c]) => g.addColorStop(o, c));
      ctx.fillStyle = g; ctx.fill(foil);
      ctx.fillStyle = mc.color; ctx.beginPath(); ctx.arc(100, 100, 66, 0, 7); ctx.fill();
      ctx.save(); ctx.setLineDash([5, 5]); ctx.lineWidth = 2.6; ctx.strokeStyle = ink === LIGHT ? 'rgba(255,248,238,.65)' : 'rgba(0,0,0,.28)'; ctx.beginPath(); ctx.arc(100, 100, 57, 0, 7); ctx.stroke(); ctx.restore();
      ctx.fillStyle = ink; ctx.textAlign = 'center';
      if (group) { ctx.font = F.num(36, 800); ctx.fillText('F.F.O', 100, 104); }
      else { fit(b.member, s => F.sans(s, 900), 38, 100, 18); ctx.fillText(b.member, 100, 104); }
      ctx.font = F.sans(20, 900); ctx.fillText(group ? b.name : '唯粉認證', 100, 134);
      ctx.fillStyle = '#FFFDF8'; sparkle(28, 34, 11); sparkle(176, 50, 8); sparkle(170, 150, 6);
      gloss(foil, 200);
    });
  }

  function sticker(b, cx, cy, size, deg, memberColors, members) {
    if (b.kind === 'solo' && b.group) return soloSticker(b, 0, null, cx, cy, size, deg, members, memberColors);
    if (b.kind === 'solo' && b.member && memberColors[b.member]) return soloSticker(b, members.indexOf(b.member) + 1, memberColors[b.member], cx, cy, size, deg);
    if (!b.look && b.name === '入坑紀念章' && drawArt('badge:' + b.id, 'badge', cx, cy, size, deg)) return;
    const look = { ...(LOOK[b.look || b.id] || { shape: 'oval', fill: '#E7D9BD', ink: C.ink }) };
    // 預設的換行只在名字沒被改過時用；改了名字就自動拆兩行
    let lines = look.lines && look.lines.join('') === b.name ? look.lines : splitName(b.name);
    const k = size / 200, path = new Path2D(SHAPES[look.shape]);
    at(cx, cy, deg, () => {
      ctx.scale(k, k); ctx.translate(-100, -110);
      dieCut(path, 22);
      ctx.fillStyle = look.foil ? goldGrad() : look.fill || '#E7D9BD'; ctx.fill(path);
      if (look.shape === 'crown') { ctx.fillStyle = goldGrad(); ctx.fill(path); }
      if (look.regions) {      // 台灣分區上色
        ctx.save(); ctx.clip(path);
        Object.entries(look.regions).forEach(([rg, c]) => { ctx.fillStyle = c; ctx.beginPath(); REGION[rg](); ctx.fill(); });
        ctx.restore();
      }
      if (look.deco) DECO[look.deco](memberColors, members);
      if (STYLE === 'hc' && RING[look.shape]) {   // HC 規格：內圈虛線（字色 40%）
        const [rx, ry, rs, alt] = RING[look.shape], rp = alt ? new Path2D(alt) : path;
        ctx.save(); ctx.translate(rx, ry); ctx.scale(rs, rs); ctx.translate(-rx, -ry);
        ctx.globalAlpha = .4; ctx.strokeStyle = look.ink; ctx.lineWidth = 3.6 / rs; ctx.lineCap = 'round'; ctx.setLineDash([7 / rs, 7 / rs]);
        ctx.stroke(rp); ctx.restore();
      }
      // 文字
      ctx.fillStyle = look.ink; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.lineJoin = 'round';
      const draw = (t, x, y) => { if (look.outline) { ctx.lineWidth = 7; ctx.strokeStyle = look.outline; ctx.strokeText(t, x, y); } ctx.fillText(t, x, y); };
      if (look.noText) { /* 字畫在 deco 裡 */ }
      else if (look.vertical) {     // 直排（台灣形狀）
        const chars = [...lines.join('')], fs = look.fs || 26, step = fs + 3;
        ctx.font = F.sans(fs, 900);
        const y0 = (look.ty || 112) - (step * chars.length) / 2 + fs * .85;
        chars.forEach((ch, i) => { const y = y0 + i * step; draw(ch, (look.vx || twX)(y - fs * .35) + ((look.vdx || [])[i] || 0), y); });
      } else {
        const cyT = look.ty || 110, tx = look.tx || 100;
        const fs = Math.min(...lines.map(l => fit(l, s => F.sans(s, 900), look.fs || 32, look.tw || 150, 16)));
        ctx.font = F.sans(fs, 900);
        const lh = fs + 6, y0 = cyT + fs * .35 - (lines.length - 1) * lh / 2;      // 幾行都置中
        lines.forEach((l, i) => draw(l, tx, y0 + i * lh));
      }
      gloss(look.glossPath ? new Path2D(look.glossPath) : path, 200);   // 三見鍾情：光澤只在愛心上，不蓋到箭
    });
  }

  // ---------- 沒放照片時的插圖：藍天、三朵雲、白色細線背包（HC 2026-12-02） ----------
  function illustration(x, y, w, h) {
    ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    const g = ctx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, '#6E9CD0'); g.addColorStop(1, '#C3D7EA');
    ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
    // 雲：一條連續的曲線外框（平底＋三個圓弧），單一顏色
    ctx.fillStyle = 'rgba(255,253,248,.9)';
    const cloud = (cx, cy, s) => {
      ctx.save(); ctx.translate(x + cx, y + cy); ctx.scale(s, s); ctx.beginPath();
      ctx.moveTo(-58, 20);
      ctx.bezierCurveTo(-82, 20, -82, -12, -56, -12);
      ctx.bezierCurveTo(-54, -36, -20, -40, -10, -22);
      ctx.bezierCurveTo(0, -50, 46, -46, 44, -12);
      ctx.bezierCurveTo(70, -12, 72, 20, 48, 20);
      ctx.closePath(); ctx.fill(); ctx.restore();
    };
    cloud(96, 70, .85); cloud(388, 92, .6); cloud(372, 488, .75);
    // 背包（照 HC 給的參考圖）：圓頂本體、後面露出的提把、兩側口袋、小名牌、前口袋＋拉鍊，白色細線
    ctx.translate(x + w / 2, y + h / 2 + 30);
    ctx.strokeStyle = '#FFFDF8'; ctx.lineWidth = 4.5; ctx.lineJoin = ctx.lineCap = 'round';
    const body = new Path2D('M-105 -20C-105 -110 -60 -150 0 -150C60 -150 105 -110 105 -20L105 130Q105 150 85 150L-85 150Q-105 150 -105 130Z');
    // 本體後面的東西：只畫本體外面的部分（線條不會穿過背包）
    ctx.save(); const out = new Path2D(); out.rect(-300, -300, 600, 600); out.addPath(body); ctx.clip(out, 'evenodd');
    ctx.beginPath(); ctx.moveTo(-32, -140); ctx.bezierCurveTo(-32, -186, 32, -186, 32, -140); ctx.stroke();   // 提把
    rr(-128, 44, 40, 100, 10); ctx.stroke(); rr(88, 44, 40, 100, 10); ctx.stroke();      // 側袋
    ctx.restore();
    ctx.stroke(body);                                                                   // 本體
    rr(-46, -86, 92, 46, 12); ctx.stroke();                                             // 名牌：寫 F.F.O
    ctx.fillStyle = '#FFFDF8'; ctx.font = F.num(24, 800); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('F.F.O', 0, -62); ctx.textBaseline = 'alphabetic';
    rr(-80, 20, 160, 108, 14); ctx.stroke();                                            // 前口袋
    ctx.beginPath(); ctx.moveTo(-66, 40); ctx.lineTo(60, 40); ctx.stroke();             // 拉鍊
    rr(-60, 40, 12, 30, 6); ctx.stroke();                                               // 拉鍊頭
    ctx.restore();
  }

  // ---------- 送你的一句歌詞 ----------
  // 1. 從他現場看過最多次的歌開始找，找到有「最愛成員」歌詞的那首
  // 2. 都沒有（例如線上粉）→ 從最愛成員所有歌詞裡挑
  // 同一首有好幾段可挑時，用暱稱＋入坑日決定，同一個人每次結果一樣
  function pickSong(lyricsCfg, user, s) {
    const all = (lyricsCfg && lyricsCfg.lyrics) || [];
    const PH = { song: '（歌名待補）', lines: ['（歌詞待補）'], n: 0 };
    if (!all.length) return PH;
    const faves = user.fave && user.fave.length ? user.fave : null;
    const mine = all.filter(l => !faves || faves.includes(l.member));
    let h = 0; for (const ch of (user.name || '') + user.since) h = (h * 31 + ch.codePointAt(0)) | 0;
    const pick = arr => arr[Math.abs(h) % arr.length];
    for (const r of (s && s.songRank) || []) {
      const c = mine.filter(l => l.song === r.song);
      if (c.length) return { ...pick(c), n: r.n };
    }
    return { ...pick(mine.length ? mine : all), n: 0 };
  }

  // ---------- 畫之前先把字型載好（含暱稱用到的字） ----------
  async function loadFonts(texts) {
    const all = texts.join('');
    const reqs = [F.big(60), F.hand(60), F.sans(30, 400), F.sans(30, 500), F.sans(30, 700), F.sans(30, 900), F.type(20), F.type(20, 700), F.en(40), F.num(80), F.num(80, 700)]
      .map(f => document.fonts.load(f, all).catch(() => {}));
    await withTimeout(Promise.all(reqs), 6000);   // 最多等 6 秒
  }

  /**
   * 畫圖卡
   * @param d { user, stats, photo:{img,crop}|null, site, lyrics, bottom:'lyric'|'milestone', todayDate }
   * @returns canvas
   */
  async function render(d) {
    const { user, stats: s, site } = d;
    const memberColors = site.memberColors || {};
    const allFave = user.fave.length === site.members.length;
    const song = pickSong(d.lyrics, user, s);
    // 「全部成就」版面：拿到 7 個以上才有，拿掉歌詞／里程碑，成就全部貼上去（可以取消不想放的）
    const allMode = d.bottom === 'badges' && s.badges.length > 6;
    const badges = allMode ? s.badges.filter(b => !(d.badgeOff || []).includes(b.id))
      : (d.badgeIds && d.badgeIds.length ? s.badges.filter(b => d.badgeIds.includes(b.id)) : s.badges).slice(0, 6);
    const top = s.topSong.keys[0];
    const name = user.name || 'Backpack';
    await loadFonts([name, '的週年報告年度代表照集章卡獲得的成就見了次解鎖縣市個聽最多的歌參加入坑站今天成為第天線單程票適合你曲', user.fave.join(''), song.song || '', song.lines.join(''), top || '', s.topType.keys.join(''), badges.map(b => b.name + (b.member || '')).join(''), site.disclaimer, '我全都要！唯粉認證團粉第一個章先留空等見面那天再蓋期待第一次見面 SEE YOU SOON No.ALL VISITED 現場看最多次的歌 TOP 我在場的里程碑 MILESTONES ★ …還有', (s.topSongs || []).map(t => t.song).join(''), (s.milestonesSince || []).map(m => m.reason || m.name).join(''), '我見證過的重要時刻線上陪伴追場在場◆○＋', 'BACKPACK DIARY F.F.O 2ND ANNIVERSARY a little record of us 0123456789 —▸✦〈〉「」·×']);

    await loadArt(site, [...user.fave, 'all']);
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    ctx = cv.getContext('2d');
    if (d.capture) {                                   // Figma 匯出模式：文字不畫，改記下來
      CAP = { layers: [], texts: [], cur: '背景', ctx, text: true };
      const real = ctx.fillText.bind(ctx);
      ctx.fillText = (tx, x, y, mw) => (CAP && CAP.text) ? capText(String(tx), x, y) : real(tx, x, y, mw);
    } else CAP = null;
    const t = textures();
    paperPat = ctx.createPattern(t.paper, 'repeat');
    // 背景：預設牛皮紙；選了顏色就把牛皮紙紋理疊在顏色上
    const bgId = d.bgId || (d.bg ? null : 'kraft'), BT = BG_THEME[bgId] || {};
    const bg = d.bg || null, dark = !!bg && lum(bg) < 140 && !BT.light, yellowBg = !!bg && (isYellow(bg) || isOrange(bg));   // 黃、橘背景：螢光筆改奶油白，不然看不到
    const bgImg = await loadBg(bgId, site);
    if (bgImg) {                                            // HC 在 Figma 做的背景（bg/*.jpg）
      ctx.drawImage(bgImg, 0, 0, W, H);
      if (BT.darken) { ctx.fillStyle = BT.darken; ctx.fillRect(0, 0, W, H); }   // 背景加深一點，字比較清楚
    } else if (bg) {
      ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
      ctx.save(); ctx.globalCompositeOperation = 'overlay'; ctx.globalAlpha = .55; ctx.drawImage(t.kraft, 0, 0); ctx.restore();
    } else ctx.drawImage(t.kraft, 0, 0);
    const INK = dark ? '#F6F0E3' : C.dark, SOFT = dark ? 'rgba(246,240,227,.8)' : 'rgba(40,25,12,.72)';
    ctx.textBaseline = 'alphabetic';

    L('螢光筆＋標題');
    // 標題
    ctx.fillStyle = SOFT; ctx.font = F.type(20); spaced('BACKPACK DIARY · F.F.O 2ND ANNIVERSARY', 84, 120 + DY, 5);
    ctx.fillStyle = INK; ctx.textAlign = 'left';
    const title = `${name}的週年報告`;
    const tfs = fit(title, F.hand, 99, 790, 40);   // HC 稿 99   // 寬度留給右上角的 VISITED 章
    // 暱稱底下的黃色螢光筆
    const nw0 = ctx.measureText(name).width, hy = 236 + DY, hr = rng(nw0 | 0 + 3);
    ctx.save(); ctx.globalCompositeOperation = dark || yellowBg || BT.hl ? 'source-over' : 'multiply';
    [[0, .62], [3, .38]].forEach(([off, a]) => {
      ctx.fillStyle = BT.hl ? BT.hl.replace('A', (Math.min(1, a * 1.3) * (BT.hlA || 1)).toFixed(2)) : yellowBg ? `rgba(255,251,238,${a * .9})` : dark ? `rgba(255,214,30,${a * .75})` : `rgba(255,214,30,${a})`; ctx.beginPath();
      const x0 = 70 + off, x1 = 80 + nw0 + 10 - off, top = hy - tfs * .34 + off, bot = hy + tfs * .1 - off;
      ctx.moveTo(x0, top + 3); for (let px = x0; px < x1; px += 30) ctx.lineTo(px, top + hr() * 4 - (px - x0) * .012);
      ctx.lineTo(x1, top - (x1 - x0) * .012); ctx.lineTo(x1 + 4, bot - (x1 - x0) * .012);
      for (let px = x1; px > x0; px -= 30) ctx.lineTo(px, bot - hr() * 4 - (px - x0) * .012);
      ctx.lineTo(x0 - 3, bot); ctx.closePath(); ctx.fill();
    });
    ctx.restore();
    ctx.fillStyle = dark ? '#FFFDF6' : C.dark; ctx.font = F.hand(tfs); ctx.fillText(title, 80, hy);

    L('VISITED 章'); if (CAP) CAP.blend = dark ? 'NORMAL' : 'MULTIPLY';
    // 右上角：活動紀錄的「去過」章
    stamp(930, 160 + DY, 196, 196, -14, BT.visited || (dark ? '#F6F0E3' : C.red), (x, w) => {
      const k = w / 100; x.scale(k, k);
      x.lineWidth = 4.5; x.beginPath(); x.arc(50, 50, 46, 0, 7); x.stroke();
      x.lineWidth = 1.5; x.beginPath(); x.arc(50, 50, 41, 0, 7); x.stroke();
      x.beginPath(); x.arc(50, 50, 25, 0, 7); x.stroke();
      x.font = F.type(10, 700); x.textAlign = 'center'; x.textBaseline = 'middle';
      let th = Math.PI;
      for (const ch of 'VISITED ✦ F.F.O ✦ BACKPACK ✦ ') {
        const cw = (x.measureText(ch).width + 1.4) / 35; th += cw / 2;
        x.save(); x.translate(50 + 35 * Math.cos(th), 50 + 35 * Math.sin(th)); x.rotate(th + Math.PI / 2); x.fillText(ch, 0, 0); x.restore();
        th += cw / 2;
      }
      x.lineWidth = 7; x.lineCap = x.lineJoin = 'round'; x.beginPath(); x.moveTo(38, 51); x.lineTo(46, 59); x.lineTo(62, 41); x.stroke();
    }, BT.visitedBlend || (dark ? 'source-over' : 'multiply'), BT.visitedWear || 1);

    L('拍立得');
    // 拍立得（年度代表照）
    const PW = 520, PH = 650, PX = 62, PY = 430 + DY;
    at(312.5, 771 + DY, -1.4, () => {          // 位置、角度照 HC 2026-12-02 的 Figma 稿
      paperRect(-PW / 2, -PH / 2, PW, PH);
      const ix = -PW / 2 + 28, iy = -PH / 2 + 28, iw = 464, ih = 534;
      if (d.photo && d.photo.img) {
        ctx.save(); ctx.beginPath(); ctx.rect(ix, iy, iw, ih); ctx.clip();
        Photo.draw(ctx, d.photo.img, d.photo.crop, ix, iy, iw, ih); ctx.restore();
      } else illustration(ix, iy, iw, ih);
      ctx.fillStyle = C.dark; ctx.font = F.hand(44); ctx.textAlign = 'left'; ctx.fillText('年度代表照', ix + 2, PH / 2 - 30);
    });
    L('紙膠帶・拍立得'); tape(125, 463 + DY, 210, -21, BT.tapeL);

    L('車票');
    // 車票：入坑天數
    const TX = 620, TY = 426 + DY, TW = 400, TH = 240;
    at(819.5, 546 + DY, 2.33, () => {
      const x = -TW / 2 + 24, r = TW / 2 - 24, y = -TH / 2;
      // 紙張＋右下角打孔（挖空，透出下面的背景）
      const hx = r - 6, hy = y + TH - 34, hr = 13, tk = new Path2D(); tk.rect(-TW / 2, -TH / 2, TW, TH); tk.arc(hx, hy, hr, 0, Math.PI * 2);
      lift(() => { ctx.fillStyle = paperPat; ctx.fill(tk, 'evenodd'); }); ctx.fillStyle = paperPat; ctx.fill(tk, 'evenodd');
      ctx.save(); ctx.beginPath(); ctx.arc(hx, hy, hr, 0, Math.PI * 2); ctx.clip();   // 孔的內側：上緣一點陰影，看起來是紙的厚度
      ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(50,30,10,.28)'; ctx.beginPath(); ctx.arc(hx, hy + 1.5, hr, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke(); ctx.restore();
      ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(90,70,50,.25)'; ctx.beginPath(); ctx.arc(hx, hy, hr + .5, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = C.sub; ctx.font = F.sans(20, 700); ctx.textAlign = 'left'; ctx.fillText('F.F.O 線 · 單程票', x, y + 40);
      ctx.font = F.type(20, 700); ctx.textAlign = 'right'; ctx.fillText(s.count ? 'NO.' + String(s.count).padStart(4, '0') : 'ONLINE', r, y + 40);
      ctx.strokeStyle = 'rgba(42,36,32,.35)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x, y + 52); ctx.lineTo(r, y + 52); ctx.stroke();
      ctx.fillStyle = C.ink; ctx.font = F.sans(26, 700); ctx.textAlign = 'left'; ctx.fillText('入坑站', x, y + 92);
      ctx.textAlign = 'right'; ctx.fillText('今天', r, y + 92);
      ctx.fillStyle = C.sub; ctx.font = F.type(18, 700); ctx.textAlign = 'left';
      ctx.fillText(user.since ? user.since.replaceAll('-', '.') : '—', x, y + 114); ctx.textAlign = 'right'; ctx.fillText(ymd(d.todayDate || new Date()), r, y + 114);
      // 入坑站 → 今天：直接畫箭頭（實線＋圓角箭頭，HC 2026-12-02 改短），不受字型影響
      ctx.save(); ctx.strokeStyle = ctx.fillStyle = C.red; ctx.lineCap = ctx.lineJoin = 'round';
      ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(-26, y + 82); ctx.lineTo(23, y + 82); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(12, y + 72); ctx.lineTo(24, y + 82); ctx.lineTo(12, y + 92); ctx.stroke();
      ctx.restore();
      ctx.fillStyle = C.ink; ctx.font = F.sans(22, 700); ctx.textAlign = 'left'; ctx.fillText('成為 Backpack 的', x, y + 156);
      // 第 N 天：一組靠右（右邊留給圓點），照 HC 稿
      const dn = String(s.days ?? '—');
      const DS = 2;                                    // 數字之間多留一點空（照 HC 稿）
      ctx.font = F.big(72); const nw = [...dn].reduce((w, ch) => w + ctx.measureText(ch).width, 0) + DS * (dn.length - 1); ctx.font = F.sans(26, 700); const cw = ctx.measureText('第').width;
      const gap = 22, right = 132, x1 = right - cw, x0n = x1 - gap - nw, x0 = x0n - gap - cw;
      ctx.fillStyle = C.ink; ctx.fillText('第', x0, y + 216); ctx.fillText('天', x1, y + 216);
      ctx.fillStyle = C.red; ctx.font = F.big(72); spaced(dn, x0n, y + 222, DS);
    });
    L('紙膠帶・車票'); tape(853, 423.5 + DY, 130, 3.9, BT.tapeT || 'rgba(160,184,224,.72)');

    // 最愛成員（畫在紙膠帶之後，貼紙才會在最上層）：個人檔案頁的成員貼紙；全選時換成黃色 F.F.O 大徽章
    L('MY FAVE'); let fx = 84; const fy = 362 + DY;
    ctx.fillStyle = SOFT; ctx.font = F.type(19); ctx.textAlign = 'left'; fx = spaced('MY FAVE ▸', fx, fy + 8, 3) + 8;
    if (allFave) {
      L('全員貼紙'); if (CAP) CAP.text = false; allSticker(site.members, memberColors, fx + 66, fy + 8, 130, -6); if (CAP) CAP.text = true; L('我全都要');
      at(fx + 156, fy + 22, -5, () => { ctx.fillStyle = INK; ctx.font = F.hand(50); ctx.textAlign = 'left'; ctx.fillText('我全都要！', 0, 0); });
    } else {
      // 照 HC 稿：兩張時中心距 137、一高一低、左右各歪 5°；人多時自動縮小
      const n = user.fave.length, step = Math.min(137, (1040 - fx) / n), size = Math.min(135, step * .98), rot = [-5.3, 5, -4, 6, -5, 4, -6];
      user.fave.forEach((m, i) => (L('成員貼紙・' + m), CAP && (CAP.text = false), memberSticker(m, site.members.indexOf(m) + 1, memberColors[m] || { color: '#E7D9BD', text: C.ink }, fx + step * i + step * .54, fy + (i % 2 ? 0 : -14), size, rot[i % 7]), CAP && (CAP.text = true)));
    }


    L('集章卡');
    // 集章卡：統計
    const SX = 604, SY = 700 + DY, SW = 420, SH = 430, ROW1 = 150;   // ROW1：上排兩個章的高度
    const SCX = 815, SCY = 915 + DY, SA = 1.27;     // 卡片位置、角度照 HC 稿（章的位置另外算，維持原樣）
    at(SCX, SCY, SA, () => {
      const x0 = -SW / 2, y0 = -SH / 2;
      paperRect(x0, y0, SW, SH);
      ctx.fillStyle = C.dark; ctx.font = F.hand(42); ctx.textAlign = 'left'; ctx.fillText('集章卡', x0 + 22, y0 + 54);
      if (s.onlineCount && s.count) { ctx.fillStyle = C.blue; ctx.font = F.sans(21, 900); ctx.textAlign = 'right'; ctx.fillText(`＋線上追 ${s.onlineCount} 場`, -x0 - 22, y0 + 50); }
      else { ctx.fillStyle = C.sub; ctx.font = F.type(19, 700); ctx.textAlign = 'right'; ctx.fillText('STAMP RALLY 2024—2026', -x0 - 22, y0 + 50); }
      const gx = x0 + 22, gy = y0 + 72, gw = SW - 44, gh = SH - 92;
      ctx.strokeStyle = 'rgba(42,36,32,.13)'; ctx.lineWidth = 1.5; ctx.strokeRect(gx, gy, gw, gh);
      ctx.beginPath(); ctx.moveTo(gx + gw / 2, gy); ctx.lineTo(gx + gw / 2, gy + ROW1); ctx.moveTo(gx, gy + ROW1); ctx.lineTo(gx + gw, gy + ROW1); ctx.stroke();
    });
    const sc = (lx, ly) => {           // 集章卡內座標 → 畫面座標（含 -2° 旋轉）
      const a = rad(-2), cx = SX + SW / 2, cy = SY + SH / 2, dx = SX + lx - cx, dy = SY + ly - cy;
      return [cx + dx * Math.cos(a) - dy * Math.sin(a), cy + dx * Math.sin(a) + dy * Math.cos(a)];
    };
    const bigStamp = (label, n, unit, shape) => (x, w, h) => {
      x.lineWidth = 6; x.beginPath();
      if (shape === 'circle') x.arc(w / 2, h / 2, w / 2 - 4, 0, 7); else { x.roundRect ? x.roundRect(4, 4, w - 8, h - 8, 24) : x.rect(4, 4, w - 8, h - 8); }
      x.stroke(); x.lineWidth = 2; x.beginPath();
      if (shape === 'circle') x.arc(w / 2, h / 2, w / 2 - 14, 0, 7); else { x.roundRect ? x.roundRect(14, 14, w - 28, h - 28, 16) : x.rect(14, 14, w - 28, h - 28); }
      x.stroke(); x.textAlign = 'center';
      x.font = F.sans(16, 700); x.fillText(label, w / 2, h / 2 - 26);
      const ns = String(n); let fs = 58; x.font = F.num(fs); while (x.measureText(ns).width > w - 84 && fs > 28) { fs -= 2; x.font = F.num(fs); }
      const nw = x.measureText(ns).width; x.font = F.sans(22, 900); const uw = x.measureText(unit).width;
      const left = w / 2 - (nw + 4 + uw) / 2;
      x.textAlign = 'left'; x.font = F.num(fs); x.fillText(ns, left, h / 2 + 30);
      x.font = F.sans(22, 900); x.fillText(unit, left + nw + 4, h / 2 + 28);
    };
    const tops = s.topSongs || [];
    if (!s.count) {
      // 一場都還沒去過（線上粉）：空白章位＋「期待見面」章，不顯示 0 次
      at(SCX, SCY, SA, () => {
        const x0 = -SW / 2, y0 = -SH / 2;
        ctx.save(); ctx.setLineDash([7, 6]); ctx.lineWidth = 2.5; ctx.strokeStyle = 'rgba(42,36,32,.3)';
        if (!s.onlineCount) { ctx.beginPath(); ctx.arc(x0 + 119, y0 + 147, 56, 0, 7); ctx.stroke(); }
        rr(x0 + 303 - 56, y0 + 149 - 56, 112, 112, 18); ctx.stroke(); ctx.restore();
        ctx.fillStyle = 'rgba(42,36,32,.5)'; ctx.textAlign = 'center'; ctx.font = F.hand(28);
        if (!s.onlineCount) { ctx.fillText('第一個章', x0 + 119, y0 + 142); ctx.fillText('先留空', x0 + 119, y0 + 176); }
        ctx.fillText('等見面', x0 + 303, y0 + 144); ctx.fillText('那天再蓋', x0 + 303, y0 + 178);
      });
      // 線上粉：第一格蓋「線上陪伴」章
      if (s.onlineCount) L('章'), CAP && (CAP.blend = 'MULTIPLY'), stamp(...sc(119, 147), 142, 142, -8, '#5B4E9E', bigStamp('線上陪伴', s.onlineCount, '場', 'circle'), 'multiply', .35);
      L('章'), CAP && (CAP.blend = 'MULTIPLY'), stamp(...sc(211, 318), 340, 140, -3, C.green, (x, w, h) => {
        x.lineWidth = 6; x.beginPath(); x.roundRect ? x.roundRect(4, 4, w - 8, h - 8, 60) : x.rect(4, 4, w - 8, h - 8); x.stroke();
        x.lineWidth = 2; x.beginPath(); x.roundRect ? x.roundRect(14, 14, w - 28, h - 28, 50) : x.rect(14, 14, w - 28, h - 28); x.stroke();
        x.textAlign = 'center'; let fs = 40; x.font = F.num(fs, 800); while (x.measureText('SEE YOU SOON').width > w - 80 && fs > 20) { fs -= 1; x.font = F.num(fs, 800); } x.fillText('SEE YOU SOON', w / 2, 72);
        x.font = F.sans(20, 900); x.fillText('期待第一次見面 ✦', w / 2, 108);
      }, 'multiply', .3);
    } else {
    L('章'), CAP && (CAP.blend = 'MULTIPLY'), stamp(...sc(118, 138), 142, 142, -8, C.blue, bigStamp('見了 F.F.O', s.count, '次', 'circle'), 'multiply', .35);
    L('章'), CAP && (CAP.blend = 'MULTIPLY'), stamp(...sc(303, 149), 142, 142, 7, C.red, bigStamp('解鎖縣市', s.cities.length, '個', 'square'), 'multiply', .35);
    }
    // 下半格：現場看最多次的歌 Top 3（沒有歌單就顯示最常參加的類型）
    if (!s.count) { /* 上面已經畫好 */ }
    else if (tops.length) {
      L('章'), CAP && (CAP.blend = 'MULTIPLY'), stamp(...sc(211, 318), 364, 180, -2, C.green, (x, w, h) => {
        x.lineWidth = 5; x.beginPath(); x.roundRect ? x.roundRect(4, 4, w - 8, h - 8, 18) : x.rect(4, 4, w - 8, h - 8); x.stroke();
        x.lineWidth = 1.6; x.beginPath(); x.roundRect ? x.roundRect(12, 12, w - 24, h - 24, 12) : x.rect(12, 12, w - 24, h - 24); x.stroke();
        x.textAlign = 'center'; x.font = F.sans(19, 900); x.fillText('現場看最多次的歌 TOP ' + tops.length, w / 2, 40);
        x.beginPath(); x.moveTo(26, 52); x.lineTo(w - 26, 52); x.lineWidth = 1.4; x.stroke();
        const y0 = tops.length === 3 ? 86 : tops.length === 2 ? 100 : 116, gap = 34;
        tops.forEach((t, i) => {
          const y = y0 + i * gap;
          x.textAlign = 'left'; x.font = F.num(28); x.fillText(String(i + 1), 28, y);
          x.textAlign = 'right'; x.font = F.sans(18, 900); x.fillText('次', w - 26, y - 1);
          x.font = F.num(28); const cn = String(t.n); x.fillText(cn, w - 48, y); const cw = x.measureText(cn).width;
          x.textAlign = 'left'; let fs = 27; x.font = F.sans(fs, 900);
          const maxW = w - 58 - 48 - cw - 14; while (x.measureText(t.song).width > maxW && fs > 14) { fs -= 1; x.font = F.sans(fs, 900); }
          x.fillText(t.song, 58, y);
        });
      }, 'multiply', .15);
    } else {
      const val = s.topType.keys[0] || '—';
      L('章'), CAP && (CAP.blend = 'MULTIPLY'), stamp(...sc(211, 318), 330, 124, -3, C.green, (x, w, h) => {
        x.lineWidth = 6; x.beginPath(); x.roundRect ? x.roundRect(4, 4, w - 8, h - 8, 56) : x.rect(4, 4, w - 8, h - 8); x.stroke();
        x.lineWidth = 2; x.beginPath(); x.roundRect ? x.roundRect(14, 14, w - 28, h - 28, 46) : x.rect(14, 14, w - 28, h - 28); x.stroke();
        x.textAlign = 'center'; x.font = F.sans(18, 700); x.fillText('最常參加', w / 2, 46);
        let fs = 34; x.font = F.sans(fs, 900); while (x.measureText(val).width > w - 60 && fs > 16) { fs -= 1; x.font = F.sans(fs, 900); }
        x.fillText(val, w / 2, 90);
      }, 'multiply', .3);
    }
    L('紙膠帶・集章卡'); tape(1007, 710 + DY, 120, 34.2, 'rgba(232,190,186,.75)');

    L('成就標題');
    // 成就
    const AY = 1142 + DY;
    ctx.fillStyle = INK; ctx.font = F.hand(44); ctx.textAlign = 'left'; ctx.fillText('獲得的成就', 80, AY + 35);   // HC 稿：字小一點、上移
    const aw = ctx.measureText('獲得的成就').width;
    ctx.fillStyle = SOFT; ctx.font = F.type(17); spaced('ACHIEVEMENTS ×' + badges.length, Math.max(316, 80 + aw + 14), AY + 36, 3);
    const miles = s.milestonesSince || [];
    const rot = [-8, 5, -3, 7, -6, 4];
    if (!allMode) {
      const n = badges.length, size = 158, slot = Math.min(166, (W - 88) / Math.max(n, 1));
      const startX = W / 2 - (slot * n) / 2 + slot / 2;
      badges.forEach((b, i) => { L('成就・' + b.name); if (CAP) CAP.text = false; sticker(b, startX + i * slot, AY + 150, size, rot[i], memberColors, site.members); if (CAP) CAP.text = true; });
    } else {
      // 貼紙本：一張有格線的底紙，貼紙自由散開、稍微疊在一起；最稀有的兩張放大貼最上層
      const PX = 64, PY = AY + 70, PW = W - 128, PH = H - 52 - PY;
      at(PX + PW / 2, PY + PH / 2, -.8, () => {
        const x0 = -PW / 2, y0 = -PH / 2;
        lift(() => { ctx.fillStyle = '#FBF7EE'; rr(x0, y0, PW, PH, 18); ctx.fill(); }, .8);
        ctx.fillStyle = '#FBF7EE'; rr(x0, y0, PW, PH, 18); ctx.fill();
        ctx.save(); rr(x0, y0, PW, PH, 18); ctx.clip();
        ctx.strokeStyle = 'rgba(120,150,190,.16)'; ctx.lineWidth = 1.5;
        for (let gx = x0 + 32; gx < -x0; gx += 32) { ctx.beginPath(); ctx.moveTo(gx, y0); ctx.lineTo(gx, -y0); ctx.stroke(); }
        for (let gy = y0 + 32; gy < -y0; gy += 32) { ctx.beginPath(); ctx.moveTo(x0, gy); ctx.lineTo(-x0, gy); ctx.stroke(); }
        ctx.restore();
        ctx.fillStyle = 'rgba(90,70,50,.55)'; ctx.font = F.hand(30); ctx.textAlign = 'right'; ctx.fillText('my sticker book ✦', -x0 - 28, -y0 - 22);
      });
      tape(PX + 70, PY + 6, 130, -14, 'rgba(242,207,85,.72)');
      tape(PX + PW - 70, PY + 6, 130, 12, 'rgba(232,190,186,.75)');
      // 固定的亂數（同一個人每次一樣）
      let seed = 7; for (const ch of (user.name || '') + user.since) seed = (seed * 31 + ch.codePointAt(0)) | 0;
      const rnd = () => { seed = (seed + 0x6D2B79F5) | 0; let q = Math.imul(seed ^ seed >>> 15, 1 | seed); q ^= q + Math.imul(q ^ q >>> 7, 61 | q); return ((q ^ q >>> 14) >>> 0) / 4294967296; };
      const n = badges.length, cols = n <= 12 ? 4 : n <= 20 ? 5 : 6, rows = Math.ceil(n / cols);
      const IX = PX + 40, IY = PY + 44, IW = PW - 80, IH = PH - 100, cw = IW / cols, ch = IH / rows;
      const size = Math.min(172, Math.min(cw, ch) * 1.18);
      const cells = []; for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) cells.push([r, c]);
      for (let i = cells.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [cells[i], cells[j]] = [cells[j], cells[i]]; }
      const heroN = n >= 8 ? 2 : 1;
      const placed = badges.map((b, i) => {
        const [r, c] = cells[i];
        const cx = IX + cw * (c + .5) + (r % 2 ? cw * .18 : -cw * .1) + (rnd() - .5) * cw * .3;
        const cy = IY + ch * (r + .5) + (rnd() - .5) * ch * .3;
        return { b, cx: Math.max(IX + size / 2 - 20, Math.min(IX + IW - size / 2 + 20, cx)), cy, deg: (rnd() - .5) * 28, hero: i < heroN };
      });
      placed.filter(p => !p.hero).forEach(p => sticker(p.b, p.cx, p.cy, size, p.deg, memberColors, site.members));
      placed.filter(p => p.hero).forEach(p => sticker(p.b, p.cx, p.cy, Math.min(210, size * 1.28), p.deg * .6, memberColors, site.members));
    }

    L(d.bottom === 'milestone' ? '重要時刻' : '歌詞吊牌');
    // 下方區塊：歌詞（預設）或里程碑，使用者在報告頁自己選
    const showMiles = d.bottom === 'milestone' && miles.length;
    if (allMode) { /* 全部成就：下方不放歌詞、里程碑 */ }
    else if (!showMiles) {
      // 行李吊牌：送你的一句歌詞
      const GX = 100, GY = 1421 + DY, GW = 900, GH = 230;   // HC 稿：往下 29
      ctx.save(); ctx.lineWidth = 4; ctx.strokeStyle = '#EDE5D4'; ctx.beginPath(); ctx.moveTo(24, GY + 80); ctx.quadraticCurveTo(80, GY + 140, 168, GY + 116); ctx.stroke();
      ctx.lineWidth = 2; ctx.strokeStyle = '#C9BBA2'; ctx.beginPath(); ctx.moveTo(24, GY + 88); ctx.quadraticCurveTo(80, GY + 144, 168, GY + 120); ctx.stroke(); ctx.restore();
      at(GX + GW / 2, GY + GH / 2, 1.5, () => {
        const x0 = -GW / 2, y0 = -GH / 2;
        const shape = () => { ctx.beginPath(); ctx.moveTo(x0 + 80, y0); ctx.lineTo(-x0, y0); ctx.lineTo(-x0, -y0); ctx.lineTo(x0 + 80, -y0); ctx.lineTo(x0, y0 + GH * .72); ctx.lineTo(x0, y0 + GH * .28); ctx.closePath(); };
        lift(() => { shape(); ctx.fillStyle = paperPat; ctx.fill(); });
        shape(); ctx.fillStyle = paperPat; ctx.fill();
        ctx.fillStyle = '#B58A5E'; ctx.beginPath(); ctx.arc(x0 + 58, 0, 18, 0, 7); ctx.fill();
        ctx.strokeStyle = '#E2D6C0'; ctx.lineWidth = 7; ctx.beginPath(); ctx.arc(x0 + 58, 0, 21, 0, 7); ctx.stroke();
        ctx.setLineDash([8, 7]); ctx.strokeStyle = 'rgba(60,40,20,.3)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x0 + 118, y0 + 24); ctx.lineTo(x0 + 118, -y0 - 24); ctx.stroke(); ctx.setLineDash([]);
        const tx = x0 + 150, tw = GW - 150 - 36;
        ctx.fillStyle = C.sub; ctx.font = F.type(22, 700); ctx.textAlign = 'left';
        spaced(song.n ? `YOUR SONG ▸ 你在現場聽了 ${song.n} 次` : 'YOUR SONG ▸ 送你的一句歌詞', tx, y0 + 46, 2);
        const ph = /^（.*）$/;                     // 待補文字不加括號
        const st = ph.test(song.song) ? song.song : `〈${song.song}〉`;
        ctx.fillStyle = C.dark; fit(st, F.hand, 48, tw, 30); ctx.fillText(st, tx - 7, y0 + 110);
        // 歌詞：不換行，原本的每一行用空格接起來；真的太長才自動折成兩行
        let ly = song.lines.join(' ');
        if (!ph.test(ly)) ly = '「' + ly + '」';
        let fs = 32; ctx.font = F.sans(fs, 500);
        while (fs > 22 && ctx.measureText(ly).width > tw) { fs -= 1; ctx.font = F.sans(fs, 500); }
        ctx.fillStyle = C.brown;
        if (ctx.measureText(ly).width <= tw) ctx.fillText(ly, tx - 14, y0 + 166);
        else {
          // 從最靠近中間的空格折開
          const sp = [...ly.matchAll(/[　 ]/g)].map(m => m.index);
          const cut = sp.length ? sp.reduce((a, b) => Math.abs(b - ly.length / 2) < Math.abs(a - ly.length / 2) ? b : a) : Math.floor(ly.length / 2);
          const l1 = ly.slice(0, cut), l2 = ly.slice(cut).replace(/^[　 ]/, '');
          while (fs > 16 && Math.max(ctx.measureText(l1).width, ctx.measureText(l2).width) > tw) { fs -= 1; ctx.font = F.sans(fs, 500); }
          ctx.fillText(l1, tx, y0 + 160); ctx.fillText(l2, tx + fs * .6, y0 + 160 + fs + 10);
        }
      });
    } else {
      // 我在場的里程碑：便條紙，兩欄、最多 8 格
      const MX = 60, MY = 1430 + DY, MW = 960, MH = 256;   // HC 稿：往下 34
      at(MX + MW / 2, MY + MH / 2, -1, () => {
        const x0 = -MW / 2, y0 = -MH / 2;
        paperRect(x0, y0, MW, MH);
        ctx.strokeStyle = 'rgba(184,65,47,.35)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x0 + 26, y0 + 66); ctx.lineTo(-x0 - 26, y0 + 66); ctx.stroke();
        ctx.fillStyle = C.dark; ctx.font = F.hand(38); ctx.textAlign = 'left'; ctx.fillText('我見證過的重要時刻', x0 + 30, y0 + 50);
        const nLive = miles.filter(m => m.how === 'live').length, nWeb = miles.filter(m => m.how === 'online').length;
        ctx.font = F.sans(20, 900); ctx.textAlign = 'right';
        let rx = -x0 - 30;
        const legend = (txt, col) => { ctx.fillStyle = col; ctx.fillText(txt, rx, y0 + 48); rx -= ctx.measureText(txt).width + 20; };
        if (nWeb) legend(`◆ 線上 ${nWeb}`, '#5B4E9E');
        if (nLive) legend(`★ 在場 ${nLive}`, '#B8862A');
        const show = miles.length > 8 ? miles.slice(0, 7) : miles, colW = (MW - 60) / 2;
        show.forEach((m, i) => {
          const cx = x0 + 30 + (i >= 4 ? colW : 0), cy = y0 + 106 + (i % 4) * 42;
          const mark = m.how === 'live' ? ['★', '#C9962C'] : m.how === 'online' ? ['◆', '#5B4E9E'] : ['○', 'rgba(42,36,32,.35)'];
          ctx.textAlign = 'left'; ctx.fillStyle = mark[1]; ctx.font = F.sans(22, 900); ctx.fillText(mark[0], cx, cy);
          ctx.fillStyle = C.sub; ctx.font = F.type(17, 700); ctx.fillText(m.date.replaceAll('-', '.'), cx + 30, cy - 1);
          const label = m.reason || m.name;
          ctx.fillStyle = m.how ? C.ink : 'rgba(42,36,32,.55)'; fit(label, s2 => F.sans(s2, m.how ? 900 : 700), 25, colW - 168, 14); ctx.fillText(label, cx + 152, cy + 1);
        });
        if (miles.length > 8) { ctx.fillStyle = C.grey; ctx.font = F.sans(18, 700); ctx.fillText(`…還有 ${miles.length - 7} 個`, x0 + 30 + colW + 26, y0 + 106 + 3 * 42); }
      });
      L('紙膠帶・重要時刻'); tape(MX + 90, MY + 4, 120, -8, BT.tapeM || 'rgba(242,207,85,.7)'); L('手寫小字');
    }
    if (site.igHandle) { ctx.fillStyle = dark ? 'rgba(246,240,227,.5)' : 'rgba(40,25,12,.42)'; ctx.font = F.type(22, 700); ctx.textAlign = 'left'; spaced('made by @' + site.igHandle, 84, allMode ? H - 56 : 1769 + DY + 4, 2); }   // 左下角：HC 的 IG
    if (!allMode) at(844, 1769 + DY, -4, () => { ctx.fillStyle = SOFT; ctx.font = F.hand(58); ctx.textAlign = 'center'; ctx.fillText('see you on the 3rd!', 0, 0); });
    if (allMode) { ctx.fillStyle = SOFT; ctx.font = F.sans(18, 500); ctx.textAlign = 'center'; ctx.fillText(site.disclaimer, W / 2, H - 22); }

    L('暗角'); if (CAP) CAP.blend = 'NORMAL';
    // 四周微暗
    if (bgId === 'kraft') {             // 只有牛皮紙有暗角（HC 2026-12-02）
      const v = ctx.createRadialGradient(W / 2, H * .45, H * .3, W / 2, H * .45, H * .62);
      v.addColorStop(0, 'rgba(60,35,12,0)'); v.addColorStop(1, 'rgba(60,35,12,.28)');
      ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
    }
    if (CAP) { L(null); const out = { layers: CAP.layers, texts: CAP.texts, dark, bg }; CAP = null; return out; }
    return cv;
  }

  // 單張成就貼紙（給網頁上挑選成就用），回傳圖片網址
  const stickerCache = {};
  async function badgeImage(b, site) {
    const key = b.id + '|' + b.name + '|' + (b.look || '');
    if (stickerCache[key]) return stickerCache[key];
    await loadFonts([b.name + (b.member || '') + '唯粉認證No.0123456789']); await loadArt(site, [b.group ? 'all' : b.member]);
    const c = document.createElement('canvas'); c.width = 220; c.height = 236;
    const keep = ctx; ctx = c.getContext('2d');
    sticker(b, 110, 116, 176, 0, site.memberColors || {}, site.members);
    ctx = keep;
    return (stickerCache[key] = c.toDataURL('image/png'));
  }

  // 貼紙總覽頁用：成員貼紙、全選黃色徽章
  async function previewImage(kind, site, name) {
    await loadFonts([(name || '') + site.members.join('') + 'No.0123456789F.F.OALL']); await loadArt(site, [kind === 'member' ? name : 'all']);
    const c = document.createElement('canvas'); c.width = c.height = 240;
    const keep = ctx; ctx = c.getContext('2d');
    const mc = site.memberColors || {};
    if (kind === 'member') memberSticker(name, site.members.indexOf(name) + 1, mc[name], 120, 120, 200, 0);
    else allSticker(site.members, mc, 120, 120, 200, 0);
    ctx = keep;
    return c.toDataURL('image/png');
  }

  // Figma 素材用：高解析度的成就貼紙、成員貼紙（k＝放大倍數）
  async function assetPNG(kind, site, arg, k = 2) {
    const mc = site.memberColors || {};
    await loadFonts([(arg && arg.name || arg || '') + (arg && arg.member || '') + site.members.join('') + '唯粉認證團粉No.0123456789F.F.OALL']);
    const c = document.createElement('canvas');
    const keep = ctx;
    if (kind === 'badge') { c.width = 220 * k; c.height = 236 * k; ctx = c.getContext('2d'); ctx.scale(k, k); sticker(arg, 110, 116, 176, 0, mc, site.members); }
    else { c.width = c.height = 240 * k; ctx = c.getContext('2d'); ctx.scale(k, k);
      if (kind === 'member') memberSticker(arg, site.members.indexOf(arg) + 1, mc[arg], 120, 120, 200, 0); else allSticker(site.members, mc, 120, 120, 200, 0); }
    ctx = keep;
    return c;
  }

  // 貼紙收集冊限動圖：方格紙背景（跟網頁上的收集冊一樣），只放拿到的貼紙
  async function bookStory({ name, badges, total, site }) {
    name = name || 'Backpack';
    await loadFonts([name, '的貼紙收集冊收集了張', badges.map(b => b.name + (b.member || '') + (b.desc || '') + (b.soloText || '') + (b.groupDone || '')).join(''), 'see you on the 3rd! STICKER BOOK · F.F.O 2ND ANNIVERSARY made by @0123456789／' + (site.igHandle || '')]);
    const imgs = [];
    for (const b of badges) imgs.push(await assetPNG('badge', site, b, 2));   // 一張一張畫（共用同一個畫筆）
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const keep = ctx; ctx = cv.getContext('2d');
    // 背景：奶油白＋淡藍方格（網頁 22px 格子 × 2.88 倍）
    ctx.fillStyle = '#FFFDF8'; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(43,63,143,.07)'; ctx.lineWidth = 2.5;
    const G = 54;   // HC 12/03：每格 54px
    for (let x = 0; x <= W; x += G) { ctx.beginPath(); ctx.moveTo(x + .5, 0); ctx.lineTo(x + .5, H); ctx.stroke(); }
    for (let y = 0; y <= H; y += G) { ctx.beginPath(); ctx.moveTo(0, y + .5); ctx.lineTo(W, y + .5); ctx.stroke(); }
    // 上方正中間：商品包裝的掛孔（正面：橫膠囊＋中間上方突出半圓，像 Euro 掛孔；不加陰影）
    {
      const hw = 166, hh = 37, hx = W / 2 - hw / 2, hy0 = 72, br = 24;   // HC 12/03：膠囊縮成 80%、半圓 +4px、淡 20%、整個下移 4px
      ctx.save(); ctx.globalAlpha = .7; ctx.fillStyle = '#5E584F';   // HC 12/03：再淡 10%
      ctx.beginPath(); ctx.roundRect(hx, hy0, hw, hh, hh / 2);                       // 膠囊和半圓畫成同一塊，半透明才不會重疊變深
      // 半圓和膠囊交接處加圓角（fr）：小圓同時貼著膠囊上緣和半圓
      const fr = 8, cy0 = hy0 + 2, fdx = Math.sqrt((br + fr) ** 2 - (fr + 2) ** 2), fy = hy0 - fr, cx0 = W / 2;
      ctx.moveTo(cx0 - fdx, hy0 + hh / 2); ctx.lineTo(cx0 - fdx, hy0);
      ctx.arc(cx0 - fdx, fy, fr, Math.PI / 2, Math.atan2(cy0 - fy, fdx), true);
      ctx.arc(cx0, cy0, br, Math.atan2(fy - cy0, -fdx), Math.atan2(fy - cy0, fdx));
      ctx.arc(cx0 + fdx, fy, fr, Math.atan2(cy0 - fy, -fdx), Math.PI / 2, true);
      ctx.lineTo(cx0 + fdx, hy0 + hh / 2); ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    // 標題
    ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(40,25,12,.6)'; ctx.font = F.type(20); spaced('STICKER BOOK · F.F.O 2ND ANNIVERSARY', 84, 120 + DY, 5);
    const title = name + '的貼紙收集冊';
    ctx.fillStyle = C.dark; const tfs = fit(title, F.hand, 99, W - 168, 40);   // 跟週年報告同字級、同位置
    // 暱稱底下的黃色螢光筆（跟週年報告同一支筆）
    const nw0 = ctx.measureText(name).width, hy = 236 + DY, hr = rng(nw0 | 0 + 3);
    ctx.save(); ctx.globalCompositeOperation = 'multiply';
    [[0, .62], [3, .38]].forEach(([off, a]) => {
      ctx.fillStyle = `rgba(255,214,30,${a})`; ctx.beginPath();
      const x0 = 70 + off, x1 = 80 + nw0 + 10 - off, top = hy - tfs * .34 + off, bot = hy + tfs * .1 - off;
      ctx.moveTo(x0, top + 3); for (let px = x0; px < x1; px += 30) ctx.lineTo(px, top + hr() * 4 - (px - x0) * .012);
      ctx.lineTo(x1, top - (x1 - x0) * .012); ctx.lineTo(x1 + 4, bot - (x1 - x0) * .012);
      for (let px = x1; px > x0; px -= 30) ctx.lineTo(px, bot - hr() * 4 - (px - x0) * .012);
      ctx.lineTo(x0 - 3, bot); ctx.closePath(); ctx.fill();
    });
    ctx.restore();
    ctx.fillStyle = C.dark; ctx.font = F.hand(tfs); ctx.fillText(title, 80, hy);
    // 收集進度：文字＋黃色進度條
    const py = 322 + DY;   // HC 12/03：下移 4px
    ctx.font = F.sans(34, 500); ctx.fillStyle = C.grey; ctx.fillText('收集了', 84, py);
    let x = 84 + ctx.measureText('收集了').width + 14;
    ctx.font = F.num(52); ctx.fillStyle = C.dark; const got = String(badges.length); ctx.fillText(got, x, py + 2); x += ctx.measureText(got).width + 6;
    ctx.font = F.num(34, 700); ctx.fillStyle = C.grey; const tot = '／' + total; ctx.fillText(tot, x, py); x += ctx.measureText(tot).width + 8;
    ctx.font = F.sans(34, 500); ctx.fillText('張', x, py); x += ctx.measureText('張').width + 28;
    const bw = W - 84 - x, bh = 18, by = py - 22;
    if (bw > 80) {
      const rr = (x0, w) => { ctx.beginPath(); ctx.roundRect(x0, by, w, bh, bh / 2); ctx.fill(); };
      ctx.fillStyle = 'rgba(42,36,32,.1)'; rr(x, bw);
      ctx.fillStyle = '#F2C94C'; rr(x, Math.max(bh, bw * badges.length / total));
    }
    // 貼紙方格：張數越多欄數越多；每張下面是名字＋說明（最多兩行）
    const n = badges.length, cols = n <= 4 ? 2 : n <= 9 ? 3 : n <= 20 ? 4 : 5, rows = Math.ceil(n / cols);
    const top = 400 + DY, bottom = 1769 + DY - 70, avail = bottom - top, cw = (W - 120) / cols;
    const nfs = Math.round(Math.min(36, Math.max(24, cw * .12))), dfs = Math.max(18, Math.round(nfs * .72));
    const textH = nfs * 1.25 + dfs * 1.4 * 2 + 14, gap = 18;
    const maxSh = Math.min(cw * .92, 340) * 1.07;
    const ch = Math.min(avail / rows, maxSh * .88 + textH + gap + 24);
    const sh = Math.min(maxSh, (ch - textH - gap) / .88), sw = sh / 1.07;
    const y0 = top + Math.max(0, (avail - ch * rows) / 2.4);
    const wrap = (t, maxW) => {                     // 說明照寬度斷行，最多兩行
      const lines = ['']; for (const chr of t) {
        if (chr === '\n') { if (lines.length === 2) break; lines.push(''); continue; }   // 設定裡的 \n＝指定換行（例：參加 2 場⏎個人或分組行程）
        if (ctx.measureText(lines[lines.length - 1] + chr).width > maxW) {
          if (lines.length === 2) { lines[1] = lines[1].slice(0, -1) + '…'; break; }
          const cur = lines[lines.length - 1], sp = cur.lastIndexOf(' ');   // 有空格就斷在空格，不斷在詞中間（例：上過 KATO／老師的舞蹈課）HC 12/07
          if (sp > 0) { lines[lines.length - 1] = cur.slice(0, sp); lines.push(cur.slice(sp + 1)); } else lines.push('');
        }
        lines[lines.length - 1] += chr;
      } return lines;
    };
    badges.forEach((b, i) => {
      const r = Math.floor(i / cols), c = i % cols, inRow = Math.min(cols, n - r * cols);
      const cx = 60 + (W - 120 - inRow * cw) / 2 + cw * (c + .5), cy = y0 + ch * r;
      ctx.drawImage(imgs[i], cx - sw / 2, cy, sw, sh);
      ctx.textAlign = 'center';
      let ty = cy + sh * .88 + nfs * .95 + 12;             // +12：HC 12/03 指定貼紙和名字拉開（8＋4px）              // 貼紙圖本身下方有留白，名字往上貼一點
      ctx.fillStyle = C.ink; fit(b.name, s2 => F.sans(s2, 900), nfs, cw - 12, 16); ctx.fillText(b.name, cx, ty);
      const desc = (b.group ? b.groupDone || b.desc : b.soloText || b.desc) || '';
      if (desc) {
        ctx.fillStyle = C.grey; ctx.font = F.sans(dfs, 500);
        wrap(desc, cw - 20).forEach((line, li) => { ty += dfs * 1.4 + (li ? 0 : 2); ctx.fillText(line, cx, ty); });   // 名字和說明之間 +2px（HC 12/03）
      }
    });
    // 最下面一排：左邊 HC 的 IG、右邊手寫 see you（跟週年報告同一個位置）
    if (site.igHandle) { ctx.fillStyle = 'rgba(40,25,12,.42)'; ctx.font = F.type(22, 700); ctx.textAlign = 'left'; spaced('made by @' + site.igHandle, 84, 1769 + DY + 4, 2); }
    at(844, 1769 + DY, -4, () => { ctx.fillStyle = 'rgba(40,25,12,.72)'; ctx.font = F.hand(58); ctx.textAlign = 'center'; ctx.fillText('see you on the 3rd!', 0, 0); });
    ctx = keep;
    return cv;
  }

  // 先把其他背景圖下載好，之後換背景不用再等
  function preloadBgs(ids, site) { ids.forEach(id => { loadBg(id, site); }); }
  return { render, W, H, BGS, preloadBgs, set onLate(f) { late.fn = f; }, badgeImage, previewImage, assetPNG, bookStory, _art: ART, _loadArt: loadArt, _style: v => { STYLE = v; } };
})();
