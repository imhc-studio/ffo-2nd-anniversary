/* =========================================================
   照片：縮小、修正方向、存在自己的瀏覽器、拖曳／縮放定位
   照片從頭到尾只在使用者的手機裡處理，不會上傳到任何地方。
   ========================================================= */
const Photo = (() => {
  const MAX = 1600;          // 長邊縮到 1600px
  const QUALITY = .86;

  // iPhone 的 HEIC 照片：
  // - iPhone 用 Safari 從相簿選照片時，系統會自動轉成 JPG，本來就能用
  // - 但 Android / 電腦版 Chrome 看不懂 HEIC → 這時才臨時載入轉檔工具，在手機裡轉成 JPG（照片一樣不會上傳）
  // heic-to：用新版 libheif，讀得懂近幾年 iPhone 拍的 HEIC（舊的 heic2any 讀不了）。約 3MB，只有遇到 HEIC 才載入
  const HEIC_LIB = 'https://cdn.jsdelivr.net/npm/heic-to@1.6.6/dist/iife/heic-to.js';
  const isHeic = f => /heic|heif/i.test(f.type) || /\.(heic|heif)$/i.test(f.name || '');
  let heicLoading = null;
  function loadHeicLib() {
    if (window.HeicTo) return Promise.resolve();
    return heicLoading ||= new Promise((ok, fail) => {
      const sc = document.createElement('script'); sc.src = HEIC_LIB; sc.onload = ok;
      sc.onerror = () => { heicLoading = null; fail(new Error('heic-lib')); };
      document.head.appendChild(sc);
    });
  }
  async function heicToJpeg(file) {
    await loadHeicLib();
    return window.HeicTo({ blob: file, type: 'image/jpeg', quality: .9 });
  }

  // 讀檔 → 縮小 → JPEG。現代瀏覽器讀圖時會自動依照 EXIF 轉正（手機直拍不會歪）
  async function shrink(file) {
    if (!file || !(/^image\//.test(file.type || 'image/') || isHeic(file))) throw new Error('not-image');
    try { return await shrinkBlob(file); }
    catch (e) {
      if (!isHeic(file)) throw e;
      return shrinkBlob(await heicToJpeg(file));     // 瀏覽器讀不了 HEIC → 轉檔後再試一次
    }
  }
  async function shrinkBlob(file) {
    const url = URL.createObjectURL(file);
    try {
      const img = await new Promise((ok, fail) => {
        const i = new Image(); i.decoding = 'async';
        i.onload = () => ok(i); i.onerror = () => fail(new Error('decode'));
        i.src = url;
      });
      const k = Math.min(1, MAX / Math.max(img.naturalWidth, img.naturalHeight));
      const w = Math.max(1, Math.round(img.naturalWidth * k)), h = Math.max(1, Math.round(img.naturalHeight * k));
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      const x = c.getContext('2d'); x.imageSmoothingQuality = 'high';
      x.drawImage(img, 0, 0, w, h);
      const data = c.toDataURL('image/jpeg', QUALITY);
      c.width = c.height = 0;                       // 釋放記憶體（iOS 對 canvas 很小氣）
      return { data, w, h };
    } finally { URL.revokeObjectURL(url); }
  }

  // ---------- 存在瀏覽器（IndexedDB）；不能用時就只放記憶體 ----------
  const mem = {};
  let dbp = null;
  function db() {
    if (!dbp) dbp = new Promise((ok, fail) => {
      try {
        const r = indexedDB.open('ffo2-photos', 1);
        r.onupgradeneeded = () => r.result.createObjectStore('p');
        r.onsuccess = () => ok(r.result); r.onerror = () => fail(r.error);
      } catch (e) { fail(e); }
    }).catch(() => null);
    return dbp;
  }
  async function tx(mode, fn) {
    const d = await db(); if (!d) return null;
    return new Promise(ok => {
      try { const t = d.transaction('p', mode), req = fn(t.objectStore('p')); t.oncomplete = () => ok(req && req.result); t.onerror = t.onabort = () => ok(null); }
      catch (e) { ok(null); }
    });
  }
  const store = {
    get: async k => (await tx('readonly', s => s.get(k))) || mem[k] || null,
    set: async (k, v) => { mem[k] = v; await tx('readwrite', s => s.put(v, k)); },
    del: async k => { delete mem[k]; await tx('readwrite', s => s.delete(k)); }
  };

  // ---------- 定位：記錄「畫面中心落在照片的哪裡」＋放大倍率 ----------
  // crop = { cx, cy, z }：cx/cy 是 0～1 的比例，z 是 1（剛好填滿）～ZMAX
  const ZMAX = 4;
  function clamp(crop, iw, ih, fw, fh) {
    const z = Math.min(ZMAX, Math.max(1, crop.z || 1));
    const base = Math.max(fw / iw, fh / ih), dw = iw * base * z, dh = ih * base * z;
    const hx = fw / 2 / dw, hy = fh / 2 / dh;
    return { z, cx: Math.min(1 - hx, Math.max(hx, crop.cx ?? .5)), cy: Math.min(1 - hy, Math.max(hy, crop.cy ?? .5)) };
  }
  // 畫到 canvas（做圖卡時用）：把定位好的範圍畫進 (x,y,w,h)
  function draw(ctx, img, crop, x, y, w, h) {
    const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
    const c = clamp(crop || {}, iw, ih, w, h);
    const base = Math.max(w / iw, h / ih) * c.z;
    const sw = w / base, sh = h / base;
    ctx.drawImage(img, c.cx * iw - sw / 2, c.cy * ih - sh / 2, sw, sh, x, y, w, h);
  }

  // 把 <img> 放進框框裡，可以拖曳、兩指縮放、滑桿縮放
  function attach(frame, img, slider, getCrop, setCrop) {
    const pts = new Map();
    let start = null;
    const size = () => ({ fw: frame.clientWidth, fh: frame.clientHeight, iw: img.naturalWidth, ih: img.naturalHeight });
    function paint() {
      const { fw, fh, iw, ih } = size(); if (!iw || !fw) return;
      const c = clamp(getCrop(), iw, ih, fw, fh);
      const base = Math.max(fw / iw, fh / ih) * c.z, dw = iw * base, dh = ih * base;
      img.style.width = dw + 'px'; img.style.height = dh + 'px';
      img.style.transform = `translate(${fw / 2 - c.cx * dw}px, ${fh / 2 - c.cy * dh}px)`;
      if (slider) slider.value = c.z;
      return c;
    }
    const dist = () => { const [a, b] = [...pts.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
    const mid = () => { const v = [...pts.values()]; return { x: v.reduce((s, p) => s + p.x, 0) / v.length, y: v.reduce((s, p) => s + p.y, 0) / v.length }; };
    function begin() { start = { crop: { ...getCrop() }, m: mid(), d: pts.size > 1 ? dist() : 0 }; }

    frame.addEventListener('pointerdown', e => {
      if (!img.naturalWidth) return;
      frame.setPointerCapture(e.pointerId);
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); begin();
      frame.classList.add('dragging');
    });
    frame.addEventListener('pointermove', e => {
      if (!pts.has(e.pointerId) || !start) return;
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const { fw, fh, iw, ih } = size(), m = mid();
      let z = start.crop.z || 1;
      if (pts.size > 1 && start.d) z = z * dist() / start.d;
      const base = Math.max(fw / iw, fh / ih);
      const dw = iw * base * z, dh = ih * base * z;
      const cx = start.crop.cx - (m.x - start.m.x) / dw, cy = start.crop.cy - (m.y - start.m.y) / dh;
      setCrop(clamp({ cx, cy, z }, iw, ih, fw, fh), false);
      paint();
    });
    const end = e => {
      if (!pts.delete(e.pointerId)) return;
      if (pts.size) begin(); else { start = null; frame.classList.remove('dragging'); setCrop(getCrop(), true); }
    };
    frame.addEventListener('pointerup', end); frame.addEventListener('pointercancel', end);
    // 電腦版：滾輪縮放
    frame.addEventListener('wheel', e => {
      if (!img.naturalWidth) return; e.preventDefault();
      const c = getCrop(); setCrop({ ...c, z: (c.z || 1) * (e.deltaY < 0 ? 1.08 : 1 / 1.08) }, true); paint();
    }, { passive: false });
    if (slider) slider.addEventListener('input', () => { setCrop({ ...getCrop(), z: +slider.value }, true); paint(); });
    addEventListener('resize', paint);
    img.addEventListener('load', () => requestAnimationFrame(paint));
    if (window.ResizeObserver) new ResizeObserver(() => paint()).observe(frame);   // 框框從隱藏變顯示、或尺寸改變時重排
    return { paint };
  }

  return { shrink, store, clamp, draw, attach, ZMAX };
})();
