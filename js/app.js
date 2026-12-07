/* =========================================================
   網頁流程：步驟切換、勾選、記住紀錄
   名字、勾選內容只存在使用者自己的瀏覽器（localStorage），不會送出。
   ========================================================= */
(async () => {
  const $ = s => document.querySelector(s);
  const STORE_KEY = 'ffo2-report-v1';
  const WEEK = ['日', '一', '二', '三', '四', '五', '六'];

  // ---------- 讀設定與資料 ----------
  const load = p => fetch(p, { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error(p); return r.json(); });
  let cfg, events;
  try {
    const [site, regions, badges, tags, lyrics, data] = await Promise.all(
      ['config/site.json', 'config/regions.json', 'config/badges.json', 'config/tags.json', 'data/lyrics.json', 'data/events.json'].map(load));
    cfg = { site, regions, badges, tags, lyrics };
    events = data.events;
  } catch (e) {
    document.body.insertAdjacentHTML('afterbegin', '<p style="padding:24px;font-weight:700">資料載入失敗，請重新整理再試一次 🙏</p>');
    return;
  }
  const M = cfg.site.members;
  const todayStr = (() => { const t = new Date(); return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`; })();
  const isFuture = e => e.date > todayStr;

  // ---------- 狀態（存在瀏覽器） ----------
  const FRESH = () => ({ step: 1, name: '', since: '', fave: [], checked: [], filter: '全部', year: '全部', onlyOn: false, photos: {}, bg: 'kraft', badgeIds: null, bottom: 'lyric', badgeOff: [], online: [], mode: 'live' });
  let state = FRESH();
  try { Object.assign(state, JSON.parse(localStorage.getItem(STORE_KEY) || '{}')); } catch (e) {}
  const valid = new Set(events.map(e => e.id));
  state.checked = state.checked.filter(id => valid.has(id));
  // 純線上活動（直播）只能蓋線上章：以前蓋成現場章的自動換成線上章
  const onlyWeb = new Set(events.filter(e => e.onlineOnly).map(e => e.id));
  state.online = [...new Set([...(state.online || []), ...state.checked.filter(id => onlyWeb.has(id))])];
  state.checked = state.checked.filter(id => !onlyWeb.has(id));
  state.online = state.online.filter(id => valid.has(id) && !state.checked.includes(id));
  if (!state.photos || typeof state.photos !== 'object') state.photos = {};   // 活動被刪掉時自動清掉
  const bootStep = state.step;   // 打開網頁時停在哪一頁（重整直接回到報告頁才用上次的圖卡）
  // 圖卡內容的指紋：資料、設定、日期一樣才拿舊圖卡頂著，不然會閃一下舊的
  const cardSig = () => JSON.stringify([{ ...state, step: 0, filter: 0, year: 0, onlyOn: 0, mode: 0 }, events.length, todayStr, document.querySelector('script[src*="app.js"]')?.src]);
  const save = () => { try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) {} };

  // ---------- 點擊統計（GoatCounter）：只記「發生了幾次」，不帶任何使用者填的資料 ----------
  // count.js 只在上線版有（build-public.py 加的），本機預覽不會送；它是非同步載入，還沒好就等一下再送
  // GoatCounter 帳號裡還有其他網站：事件名稱前面都加上這個網站的路徑，跟網頁瀏覽排在一起，也好搜尋
  const TRACK_PREFIX = 'ffo-2nd-anniversary/';
  function track(path, title) {
    let tries = 0;
    const send = () => {
      const gc = window.goatcounter;
      if (gc && gc.count) { try { gc.count({ path: TRACK_PREFIX + path, title: 'F.F.O 兩週年｜' + title, event: true }); } catch (e) {} return; }
      if (++tries < 20) setTimeout(send, 500);
    };
    send();
  }

  // 危險按鈕：按第一下變成「再按一次確認」，3 秒內再按才執行（不用跳出視窗，各家瀏覽器都能用）
  function twoTap(btn, askText, action) {
    let timer = null; const orig = btn.textContent;
    btn.addEventListener('click', () => {
      if (!timer) { btn.textContent = askText; btn.classList.add('arm'); timer = setTimeout(() => { timer = null; btn.textContent = orig; btn.classList.remove('arm'); }, 3000); return; }
      clearTimeout(timer); timer = null; btn.textContent = orig; btn.classList.remove('arm'); action();
    });
  }

  // 字數用「看得到的字」計算（emoji 算 1 個）
  const graphemes = s => (window.Intl && Intl.Segmenter) ? [...new Intl.Segmenter('zh', { granularity: 'grapheme' }).segment(s)].map(x => x.segment) : Array.from(s);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  $('#disclaimer').textContent = cfg.site.disclaimer;
  Paper.init();

  // 頂部標籤的實際高度 → 讓步驟 2 的工具列剛好黏在它下面
  const syncTop = () => document.documentElement.style.setProperty('--topH', $('#top').offsetHeight - 1 + 'px');
  const slotCtl = [];
  const refreshPaper = () => { syncTop(); Paper.roughAll(); if (state.step === 2) Deck.measure(); if (state.step === 3) slotCtl.forEach(c => c.paint()); };
  addEventListener('resize', refreshPaper);
  if (document.fonts) document.fonts.ready.then(refreshPaper);

  // ---------- 步驟切換 ----------
  function go(step) {
    state.step = step; save();
    document.querySelectorAll('.step').forEach(s => s.hidden = s.id !== 'step' + step);
    document.querySelectorAll('#progress .ftab').forEach(t => {
      const n = +t.dataset.step;
      t.classList.toggle('now', n === step); t.classList.toggle('done', n < step);
      t.querySelector('b').textContent = n < step ? '✓' : '0' + n;
      if (n === step) t.setAttribute('aria-current', 'step'); else t.removeAttribute('aria-current');
      if (n === step) document.documentElement.style.setProperty('--cur', t.style.getPropertyValue('--c'));
    });
    if (step === 2) renderEvents();
    if (step === 4) renderReport();
    window.scrollTo({ top: 0 });
    requestAnimationFrame(refreshPaper);
  }
  document.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => go(+b.dataset.go)));

  // ---------- 步驟 1 ----------
  const nameInput = $('#nameInput'), sinceInput = $('#sinceInput');
  const maxLen = cfg.site.nameMaxLength;
  nameInput.value = state.name; sinceInput.value = state.since; sinceInput.max = todayStr;

  // 字數：中文（全形）算 1 字，英文、數字、半形符號算半個字 → 中文最多 6 字、英文最多 12 個字母
  const unit = ch => /^[\x20-\x7E]$/.test(ch) ? .5 : 1;
  function updateName() {
    let g = graphemes(nameInput.value), n = 0, keep = [];
    for (const ch of g) { if (n + unit(ch) > maxLen) break; n += unit(ch); keep.push(ch); }
    if (keep.length < g.length) nameInput.value = keep.join('');   // 到上限就打不進去
    state.name = nameInput.value; save();
  }
  nameInput.addEventListener('input', updateName); updateName();
  sinceInput.addEventListener('change', () => { state.since = sinceInput.value; save(); });

  const COL = cfg.site.memberColors || {};
  function paintMembers() {
    $('#members').innerHTML = M.map((m, i) => {
      const on = state.fave.includes(m), c = COL[m] || { color: '#2B3F8F', text: '#FFF8EE' };
      const n = String(i + 1).padStart(2, '0');   // HC 畫的貼紙（畫面用小尺寸 stickers/ui/，圖卡用大張）；未選取＝奶油白版
      return `<button class="mem" type="button" data-m="${esc(m)}" aria-pressed="${on}" aria-label="${esc(m)}"><img src="stickers/ui/member-${n}${on ? '' : '-off'}.webp?v=20261203u" alt="" draggable="false"><span class="ck" aria-hidden="true">✓</span></button>`;
    }).join('');
    $('#memToggle').textContent = state.fave.length === M.length ? '全部取消' : '全部選取';
  }
  $('#members').addEventListener('click', e => {
    const b = e.target.closest('.mem'); if (!b) return;
    const m = b.dataset.m;
    state.fave = state.fave.includes(m) ? state.fave.filter(x => x !== m) : M.filter(x => x === m || state.fave.includes(x));
    save(); paintMembers();
  });
  // 全部選取／全部取消：同一顆按鈕，已經全選時變成「全部取消」
  $('#memToggle').onclick = () => { state.fave = state.fave.length === M.length ? [] : [...M]; save(); paintMembers(); };
  paintMembers();
  // 另一種狀態（選取／未選取）的貼紙晚一點再載，先讓畫面上看得到的那 7 張下載
  const preMembers = () => setTimeout(() => M.forEach((m, i) => ['', '-off'].forEach(k => { new Image().src = `stickers/ui/member-${String(i + 1).padStart(2, '0')}${k}.webp?v=20261203u`; })), 1500);
  if (document.readyState === 'complete') preMembers(); else addEventListener('load', preMembers);

  // 步驟 1 填完才能往後走
  function step1Ok() {
    const errs = [];
    if (!state.name.trim()) errs.push('記得填寫暱稱ㄛ！報告標題會用到你的名字～');
    if (!state.since) errs.push('<one>記得填寫入坑日期！才算得出你成為 Backpack 的第幾天～');
    if (!state.fave.length) errs.push('記得選至少 1 位最愛的成員ㄛ！');
    $('#err1').innerHTML = errs.length ? `<span class="err-k">REMINDER · 還差一點點</span><ul>${errs.map(t => t.startsWith('<one>') ? `<li class="one">${t.slice(5)}</li>` : `<li>${t}</li>`).join('')}</ul>` : '';
    return !errs.length;
  }
  $('#next1').onclick = () => { if (step1Ok()) go(2); };

  // 點上方分頁直接切換（往後跳要先填完步驟 1）
  $('#progress').addEventListener('click', e => {
    const t = e.target.closest('.ftab'); if (!t) return;
    const n = +t.dataset.step;
    if (n === state.step) return;
    if (n > 1 && !step1Ok()) { if (state.step !== 1) go(1); $('#err1').scrollIntoView({ block: 'center' }); return; }
    go(n);
  });

  // ---------- 步驟 2 ----------
  const allowFuture = cfg.site.allowFutureEvents;
  const types = ['全部', ...cfg.site.types.filter(t => events.some(e => e.type === t))];
  if (!types.includes(state.filter)) state.filter = '全部';
  $('#typeChips').innerHTML = types.map(t => `<button class="tab" type="button" data-t="${esc(t)}">${esc(t)}</button>`).join('');
  // 電腦用滑鼠：可以拖曳、滾輪左右移動（手機本來就能滑，不受影響）
  function mouseScroll(el) {
    let x0 = 0, s0 = 0, down = false, moved = false;
    el.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse' || e.button !== 0) return; down = true; moved = false; x0 = e.clientX; s0 = el.scrollLeft; });
    addEventListener('pointermove', e => {
      if (!down) return;
      if (Math.abs(e.clientX - x0) > 5) { moved = true; el.classList.add('dragging'); }
      if (moved) el.scrollLeft = s0 - (e.clientX - x0);
    });
    addEventListener('pointerup', () => { if (!down) return; down = false; el.classList.remove('dragging'); setTimeout(() => { moved = false; }, 0); });
    el.addEventListener('click', e => { if (moved) { e.stopPropagation(); e.preventDefault(); moved = false; } }, true);   // 拖完不要誤點
    el.addEventListener('wheel', e => {
      if (el.scrollWidth <= el.clientWidth || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      const max = el.scrollWidth - el.clientWidth;
      if ((e.deltaY < 0 && el.scrollLeft <= 0) || (e.deltaY > 0 && el.scrollLeft >= max)) return;   // 到底了就讓頁面照常上下捲
      el.scrollLeft += e.deltaY; e.preventDefault();
    }, { passive: false });
  }
  mouseScroll($('#typeChips')); mouseScroll($('#bgPick'));

  $('#typeChips').addEventListener('click', e => {
    const c = e.target.closest('.tab'); if (!c) return;
    state.filter = c.dataset.t; save(); renderEvents();
  });

  // 年份篩選＋只看已勾選
  const years = ['全部', ...[...new Set(events.map(e => e.date.slice(0, 4)))].sort()];
  if (!years.includes(state.year)) state.year = '全部';
  $('#yearChips').innerHTML = years.map(y => `<button class="tab" type="button" data-y="${y}">${y === '全部' ? '全部年份' : y}</button>`).join('');
  $('#yearChips').addEventListener('click', e => {
    const c = e.target.closest('.tab'); if (!c) return;
    state.year = c.dataset.y; save(); renderEvents(); scrollToList();
  });
  $('#onlyOn').onclick = () => { state.onlyOn = !state.onlyOn; save(); renderEvents(); scrollToList(); };
  function scrollToList() {                       // 換篩選後回到清單開頭，不然會停在奇怪的位置
    const top = $('#eventList').getBoundingClientRect().top + scrollY - $('.barwrap').getBoundingClientRect().height - $('#top').offsetHeight - 8;
    if (scrollY > top) scrollTo({ top, behavior: 'instant' });
  }

  const visible = () => events.filter(e => (state.filter === '全部' || e.type === state.filter)
    && (state.year === '全部' || e.date.startsWith(state.year))
    && (!state.onlyOn || state.checked.includes(e.id) || state.online.includes(e.id))
    && (state.mode !== 'web' || e.online));            // 線上章模式：只顯示有轉播的場次
  const selectable = e => allowFuture || !isFuture(e);

  const closed = {};   // 收合的月份（只在這次瀏覽有效）

  function renderEvents() {
    // 線上章模式：沒有轉播場次的分類、年份直接藏起來（選到的被藏起來就回到「全部」）
    const webOnly = state.mode === 'web', webEv = events.filter(e => e.online);
    const hasType = t => t === '全部' || !webOnly || webEv.some(e => e.type === t);
    const hasYear = y => y === '全部' || !webOnly || webEv.some(e => e.date.startsWith(y));
    if (!hasType(state.filter)) state.filter = '全部';
    if (!hasYear(state.year)) state.year = '全部';
    document.querySelectorAll('#typeChips .tab').forEach(c => { c.hidden = !hasType(c.dataset.t); c.setAttribute('aria-pressed', c.dataset.t === state.filter); });
    document.querySelectorAll('#yearChips .tab').forEach(c => { c.hidden = !hasYear(c.dataset.y); c.setAttribute('aria-pressed', c.dataset.y === state.year); });
    $('#onlyOn').setAttribute('aria-pressed', !!state.onlyOn);
    const webMode = state.mode === 'web';
    $('#modePick').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.m === (webMode ? 'web' : 'live')));
    $('#step2').classList.toggle('webmode', webMode);
    $('#modeHint').innerHTML = webMode ? '現在蓋的是<b>線上章</b>，只列出有轉播、節目播出的場次'
      : '現在蓋的是<b>現場章</b>，有親自到場的活動就點一下';
    $('#modeHint').classList.toggle('web', webMode);
    // 清單底部提醒：從現場章一路蓋到底的人，可能不知道還有線上章
    $('#nudgeTxt').textContent = webMode ? '有親自到場的活動？' : '有看直播、轉播或節目播出？';
    $('#nudgeBtn').textContent = webMode ? '← 蓋現場章' : '切到線上章繼續蓋 →';
    $('.mode-nudge').classList.toggle('rev', webMode);   // 線上章模式：按鈕放左邊、箭頭朝左
    const list = visible(), on = new Set(state.checked), web = new Set(state.online);
    const groups = {};
    list.forEach(e => (groups[e.date.slice(0, 7)] ||= []).push(e));

    $('#eventList').innerHTML = Object.keys(groups).length ? Object.entries(groups).map(([ym, evs]) => {
      const [y, m] = ym.split('-');
      const n = evs.filter(e => on.has(e.id) || web.has(e.id)).length;
      return `<div class="month ${closed[ym] ? 'closed' : ''}" data-ym="${ym}">
        <button class="mhead" type="button" aria-expanded="${!closed[ym]}"><span class="ym">${+m} 月<small>${y}</small></span><span class="p">已蓋 <b>${n}</b> / ${evs.length} 章<span class="car">▾</span></span></button>
        <div class="evs">${evs.map(e => row(e, on.has(e.id), web.has(e.id))).join('')}</div>
      </div>`;
    }).join('') : `<p class="empty">${state.onlyOn ? '這個篩選條件下還沒有勾選的活動' : state.mode === 'web' ? '這個篩選條件下沒有轉播、播出的場次' : '沒有符合的活動'}</p>`;

    updCount();
    $('#totalN').textContent = events.length;
    updateFoldText();
    requestAnimationFrame(() => { Paper.roughAll($('#step2')); Deck.measure(); });
  }

  // 上方計數：現場＋線上
  function updCount() {
    $('#checkedN').textContent = state.checked.length + state.online.length;
    $('#cntSplit').textContent = state.online.length || state.mode === 'web' ? `現場 ${state.checked.length}｜線上 ${state.online.length}` : '';
  }
  // 章：現場維持原本的打勾章；線上章是紫色、中間寫「線上」
  const stampSVG = (arc, word) => `<svg viewBox="0 0 100 100" fill="none" stroke="currentColor" aria-hidden="true">
    <defs><path id="stampArc" d="M50 50 m-35 0 a35 35 0 1 1 70 0 a35 35 0 1 1 -70 0"/></defs>
    <circle cx="50" cy="50" r="46" stroke-width="4.5"/><circle cx="50" cy="50" r="41" stroke-width="1.5"/>
    <text font-family="Courier Prime,monospace" font-weight="700" font-size="10.5" letter-spacing="1.6" fill="currentColor" stroke="none"><textPath href="#stampArc">${arc}</textPath></text>
    <circle cx="50" cy="50" r="25" stroke-width="1.5"/>
    <text x="50" y="57" text-anchor="middle" font-family="FFORounded,sans-serif" font-weight="900" font-size="19" fill="currentColor" stroke="none">${word}</text></svg>`;
  const STAMP_LIVE = Paper.STAMP, STAMP_WEB = stampSVG('ONLINE ✦ F.F.O ✦ BACKPACK ✦', '線上');
  // 切換列前面的小印章＝實際會蓋的那顆章
  $('#modePick [data-m=live] .mi').innerHTML = STAMP_LIVE; $('#modePick [data-m=web] .mi').innerHTML = STAMP_WEB;
  // 現在點票根要蓋哪一種章
  const canStamp = e => selectable(e) && (state.mode !== 'web' || e.online);
  function row(e, checked, webOn) {
    const d = new Date(e.date + 'T00:00:00');
    const future = isFuture(e), can = canStamp(e);
    const tags = [`<span class="t">${esc(e.type)}</span>`];
    if (e.city) tags.push(`<span class="t city">${esc(e.city)}</span>`);
    if (e.members && e.members.length) tags.push(`<span class="t lim">限定：${e.members.map(esc).join('、')}</span>`);
    if (e.milestone) tags.push(`<span class="t star">★ 里程碑${typeof e.milestone === 'string' ? '：' + esc(e.milestone) : ''}</span>`);
    if (e.onlineOnly) tags.push('<span class="t tv">純線上・蓋線上章</span>');
    else if (e.online) tags.push(`<span class="t tv">${e.type === '節目錄製' || (cfg.site.airedKeywords || []).some(k => e.name.includes(k)) ? '節目播出' : '有轉播'}</span>`);   // 節目錄製＝之後節目會播出
    if (future) tags.push('<span class="t soon">即將舉行</span>');
    const rot = Paper.hash(e.id) % 30 - 20;
    const mine = state.mode === 'web' || e.onlineOnly ? webOn : checked;   // 目前模式下，這張票是不是已經蓋了（純線上一律看線上章）
    return `<div class="evw"><label class="ev rough ${checked ? 'on' : ''} ${webOn ? 'web' : ''} ${can ? '' : 'off'}" data-id="${e.id}">
      <input type="checkbox" ${mine ? 'checked' : ''} ${can ? '' : 'disabled'}>
      <span class="date"><b>${d.getDate()}</b><span>週${WEEK[d.getDay()]}</span></span>
      <span class="main"><span class="nm">${esc(e.name)}</span><span class="tg">${tags.join('')}</span></span>
      <span class="slot" style="--r:${rot}deg"><span class="s-live">${STAMP_LIVE}</span><span class="s-web">${STAMP_WEB}</span></span>
    </label></div>`;
  }

  // 點票根 → 依目前模式蓋章／取消（現場和線上二選一，蓋了一種就換掉另一種）
  $('#eventList').addEventListener('change', e => {
    const lab = e.target.closest('.ev'); if (!lab) return;
    const id = lab.dataset.id, on = e.target.checked, web = state.mode === 'web' || onlyWeb.has(id);   // 純線上活動在現場清單也蓋線上章
    const drop = arr => arr.filter(x => x !== id);
    state.checked = drop(state.checked); state.online = drop(state.online);
    if (on) (web ? state.online : state.checked).push(id);
    save();
    lab.classList.toggle('on', on && !web); lab.classList.toggle('web', on && web);
    const mo = lab.closest('.month');
    mo.querySelector('.p b').textContent = mo.querySelectorAll('.ev.on, .ev.web').length;
    updCount();
  });
  // 切換模式：現場章／線上章
  $('#modePick').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || b.dataset.m === state.mode) return;
    state.mode = b.dataset.m; save(); renderEvents();
  });
  $('#nudgeBtn').onclick = () => {
    state.mode = state.mode === 'web' ? 'live' : 'web'; save(); renderEvents();
    const top = $('.modewrap').getBoundingClientRect().top + scrollY - $('#top').offsetHeight - 8;
    scrollTo({ top, behavior: 'smooth' });
  };
  // 點月份標題 → 收合／展開
  $('#eventList').addEventListener('click', e => {
    const h = e.target.closest('.mhead'); if (!h) return;
    const mo = h.parentElement, ym = mo.dataset.ym;
    closed[ym] = mo.classList.toggle('closed');
    h.setAttribute('aria-expanded', !closed[ym]);
    updateFoldText();
    if (!closed[ym]) Paper.roughAll(mo);
    Deck.measure();
  });
  // 票根捲動：單純上下捲（HC 2026-12-03 拿掉「捲過去疊在篩選器下面」的動畫）
  const Deck = { measure() {} };

  function updateFoldText() {
    const ms = [...document.querySelectorAll('#eventList .month')];
    $('#evFold').textContent = ms.length && ms.every(m => m.classList.contains('closed')) ? '▾ 展開全部月份' : '▴ 收合全部月份';
  }

  $('#evAll').onclick = () => {                      // 全選：只動目前模式，蓋過另一種的會換掉
    const ids = visible().filter(canStamp).map(e => e.id);
    const webIds = state.mode === 'web' ? ids : ids.filter(id => onlyWeb.has(id)), liveIds = ids.filter(id => !webIds.includes(id));   // 純線上一律蓋線上章
    const w = new Set(webIds), l = new Set(liveIds);
    state.checked = [...new Set([...state.checked.filter(id => !w.has(id)), ...liveIds])];
    state.online = [...new Set([...state.online.filter(id => !l.has(id)), ...webIds])];
    save(); renderEvents();
  };
  $('#evNone').onclick = () => {                     // 清除：只清目前模式
    const v = new Set(visible().map(e => e.id));
    if (state.mode === 'web') state.online = state.online.filter(id => !v.has(id));
    else { state.checked = state.checked.filter(id => !v.has(id)); state.online = state.online.filter(id => !(v.has(id) && onlyWeb.has(id))); }
    save(); renderEvents();
  };
  $('#evFold').onclick = () => {
    const ms = [...document.querySelectorAll('#eventList .month')], anyOpen = ms.some(m => !m.classList.contains('closed'));
    ms.forEach(m => { m.classList.toggle('closed', anyOpen); closed[m.dataset.ym] = anyOpen; m.querySelector('.mhead').setAttribute('aria-expanded', !anyOpen); });
    updateFoldText();
    if (!anyOpen) Paper.roughAll($('#eventList'));
    Deck.measure();
  };

  // ---------- 步驟 3：照片（兩張都選填） ----------
  const SLOTS = [
    { id: 'group', no: '01', title: '年度代表照', en: 'PHOTO OF THE YEAR', ratio: 464 / 534, tilt: -2 }   // 比例＝圖卡上的拍立得
  ];
  // 舊版有第二格「最難忘的活動照片」，拿掉了 → 清掉留下來的資料
  if (state.photos.moment) { delete state.photos.moment; save(); }
  Photo.store.del('moment');
  const photoImgs = {};     // 已載入的照片 <img>，做圖卡時會用到
  $('#photoSlots').innerHTML = SLOTS.map((sl, i) => `
    <div class="pw block pslot" data-slot="${sl.id}">
      <div class="tape yellow" style="right:34px;top:-12px;width:96px;transform:rotate(4deg)"></div>
      <div class="sheet rough">
        <div class="slot-head">
          <div><div class="k">${sl.en} · ${sl.no}</div><div class="lb">${sl.title} <em>選填</em></div></div>
        </div>
        <div class="polaroid" style="transform:rotate(${sl.tilt}deg)">
          <div class="frame" style="aspect-ratio:${sl.ratio}">
            <img alt="${sl.title}" draggable="false">
            <label class="pick">
              <input type="file" accept="image/*,.heic,.heif">
              <span class="plus">＋</span><span>選一張照片</span><small>不想露臉也可以放風景、應援物</small>
            </label>
            <div class="busy">處理中…</div>
            <div class="tip">拖曳移動・兩指縮放</div>
          </div>
        </div>
        <div class="tools">
          <label class="zoom"><span>－</span><input type="range" min="1" max="${Photo.ZMAX}" step="0.01" value="1" aria-label="縮放"><span>＋</span></label>
          <div class="acts2">
            <label class="pill">換一張<input type="file" accept="image/*,.heic,.heif"></label>
            <button class="pill ghost" type="button" data-act="remove">移除</button>
          </div>
        </div>
        <p class="slot-err" role="alert"></p>
      </div>
    </div>`).join('');

  SLOTS.forEach(sl => {
    const box = document.querySelector(`.pslot[data-slot="${sl.id}"]`);
    const frame = box.querySelector('.frame'), img = frame.querySelector('img'), slider = box.querySelector('.zoom input');
    const getCrop = () => state.photos[sl.id] || { cx: .5, cy: .5, z: 1 };
    const setCrop = (c, persist) => { state.photos[sl.id] = c; if (persist) save(); };
    const ctl = Photo.attach(frame, img, slider, getCrop, setCrop); slotCtl.push(ctl);
    const show = has => { box.classList.toggle('has', has); if (has) requestAnimationFrame(() => { ctl.paint(); Paper.roughAll(box); }); };

    async function load(data) {
      await new Promise((ok, fail) => { img.onload = ok; img.onerror = fail; img.src = data; });
      photoImgs[sl.id] = img; show(true);
      if (state.step === 4) renderReport();          // 照片比圖卡晚讀好 → 重畫一次
    }
    async function pick(file) {
      const err = box.querySelector('.slot-err'); err.textContent = '';
      if (!file) return;
      box.classList.add('loading');
      try {
        const { data } = await Photo.shrink(file);
        await Photo.store.set(sl.id, data);
        state.photos[sl.id] = { cx: .5, cy: .5, z: 1 }; save();
        await load(data);
      } catch (e) {
        err.textContent = e.message === 'not-image' ? '這不是照片檔，換一張試試看' : e.message === 'heic-lib' ? '轉檔工具載入失敗，請確認網路後再試一次' : '這張照片讀不到，換一張試試看';
      } finally { box.classList.remove('loading'); }
    }
    box.querySelectorAll('input[type=file]').forEach(inp => inp.addEventListener('change', () => { pick(inp.files[0]); inp.value = ''; }));
    twoTap(box.querySelector('[data-act=remove]'), '確定移除？', async () => {
      await Photo.store.del(sl.id); delete state.photos[sl.id]; delete photoImgs[sl.id]; save();
      img.removeAttribute('src'); show(false);
    });
    // 重新整理後把照片讀回來
    if (state.photos[sl.id]) Photo.store.get(sl.id).then(d => d ? load(d) : (delete state.photos[sl.id], save()));
  });

  // ---------- 步驟 4（暫時版：先用文字確認統計正確） ----------
  let cardSeq = 0, cardURL = null;
  let reportTracked = false;
  // 重新整理時先拿上次做好的圖卡頂著（存在手機裡），新的做好再悄悄換掉，不用盯著「正在做你的圖卡…」
  let cachedShown = false, bgsPreloaded = false;
  async function showCachedCard() {
    if (cachedShown) return false; cachedShown = true;
    if (bootStep !== 4) return false;               // 從前面幾頁走過來的（可能剛改過資料或照片）→ 直接重做
    const saved = await Photo.store.get('lastCard').catch(() => null);
    const img = $('#cardImg');
    if (!saved || saved.sig !== cardSig() || !(saved.blob instanceof Blob) || img.getAttribute('src')) return false;
    const blob = saved.blob;
    cardURL = URL.createObjectURL(blob); img.src = cardURL; $('#cardBox').classList.add('ready');
    return true;
  }
  // 網路慢時素材晚到 → 自動補畫一次（例：背景網格第一次沒出現）
  Card.onLate = () => { if (state.step === 4) renderReport(true); };
  async function renderReport(quiet) {
    if (!cachedShown && await showCachedCard()) quiet = true;
    const seq = ++cardSeq;
    const picked = events.filter(e => state.checked.includes(e.id));
    const s = Stats.compute(picked, events, state, cfg);
    renderTune(s);
    bookStats = s; bookCount(s);
    $('#reportTitle').textContent = `${state.name || '你'}的週年報告`;
    const box = $('#cardBox'), img = $('#cardImg');
    if (!quiet) box.classList.remove('ready');
    if (cfg.site.igHandle) { $('#igHandle').textContent = '@' + cfg.site.igHandle; $('#tagHint').hidden = false; }
    try {
      const cv = await Card.render({
        user: state, stats: s, site: cfg.site, lyrics: cfg.lyrics,
        photo: photoImgs.group ? { img: photoImgs.group, crop: state.photos.group } : null,
        bg: bgColor(), bgId: state.bg, badgeIds: state.badgeIds, bottom: state.bottom, badgeOff: state.badgeOff || []
      });
      // 存成 JPEG：比 PNG 快很多（手機上存 PNG 要 1～3 秒）、檔案小 5 倍，畫質肉眼看不出差別
      const blob = await new Promise(ok => cv.toBlob(ok, 'image/jpeg', 0.95));
      if (seq !== cardSeq) return;                       // 期間又重畫了，丟掉舊的
      if (cardURL) URL.revokeObjectURL(cardURL);
      cardURL = URL.createObjectURL(blob);
      img.src = cardURL;
      box.classList.add('ready');
      Photo.store.set('lastCard', { sig: cardSig(), blob });
      if (!bgsPreloaded) { bgsPreloaded = true; setTimeout(() => Card.preloadBgs(bgOptions().map(o => o.id), cfg.site), 800); }
      if (!reportTracked) { reportTracked = true; track('report-done', '做完報告（圖卡產出）'); }   // 每次打開網頁只算一次，換背景重畫不重複算
      cv.width = cv.height = 0;
    } catch (e) {
      box.querySelector('.cardwait').textContent = '圖卡做不出來 😢 重新整理再試一次';
    }
  }
  // ---------- 報告小調整：背景色、成就自選 ----------
  const bgOptions = () => [...Card.BGS, ...state.fave.map(m => ({ id: 'm:' + m, label: m, color: (cfg.site.memberColors[m] || {}).color })).filter(o => o.color)];
  const bgColor = () => (bgOptions().find(o => o.id === state.bg) || {}).color || null;
  let allMode = false;
  function renderTune(s) {
    const opts = bgOptions();
    if (!opts.some(o => o.id === state.bg)) state.bg = 'kraft';
    $('#bgPick').innerHTML = opts.map(o => `<button class="sw" type="button" data-bg="${esc(o.id)}" aria-pressed="${o.id === state.bg}"><i style="background:${o.swatch || o.color}"></i>${esc(o.label)}</button>`).join('');
    const got = s.badges, ids = got.map(b => b.id);
    // 下方要放什麼：歌詞／里程碑（有參加里程碑才有）／全部成就（拿到 7 個以上才有）
    const hasMiles = (s.milestonesSince || []).length > 0, canAll = !!cfg.site.allBadgesLayout && got.length > 6;   // 「全部成就（貼紙本）」先關掉，site.json 改 true 就會回來
    const bt = state.bottom === 'milestone' && hasMiles ? 'milestone' : state.bottom === 'badges' && canAll ? 'badges' : 'lyric';
    $('#bottomPick').parentElement.hidden = !hasMiles && !canAll;
    $('#bottomPick').querySelectorAll('button').forEach(b => {
      b.setAttribute('aria-pressed', b.dataset.v === bt);
      b.hidden = (b.dataset.v === 'milestone' && !hasMiles) || (b.dataset.v === 'badges' && !canAll);
    });
    allMode = bt === 'badges';
    let on;
    if (allMode) {
      state.badgeOff = (state.badgeOff || []).filter(id => ids.includes(id));
      on = ids.filter(id => !state.badgeOff.includes(id));
    } else {
      if (state.badgeIds) state.badgeIds = state.badgeIds.filter(id => ids.includes(id));     // 沒拿到的拿掉
      if (state.badgeIds && !state.badgeIds.length) state.badgeIds = null;
      on = state.badgeIds || ids.slice(0, 6);
    }
    $('#badgeChips').innerHTML = got.map(b => `<button class="bpick ${!allMode && !on.includes(b.id) && on.length >= 6 ? 'full' : ''}" type="button" data-b="${b.id}" aria-pressed="${on.includes(b.id)}" aria-label="${esc(b.name)}"><img alt=""><span class="ck" aria-hidden="true">✓</span></button>`).join('');
    got.forEach(b => Card.badgeImage(b, cfg.site).then(u => { const im = document.querySelector(`#badgeChips [data-b="${b.id}"] img`); if (im) im.src = u; }));
    $('#badgeBtn').dataset.t = allMode ? `全部成就：放 ${on.length} 個（共拿到 ${got.length} 個）`
      : `${state.badgeIds ? '自選' : '自動'}：放 ${Math.min(on.length, 6)} 個（共拿到 ${got.length} 個）`;
    badgeArrow();
    $('#badgePick .hint').textContent = allMode ? '「全部成就」會把拿到的成就都貼上去。點貼紙可以取消不想放的。'
      : '點貼紙挑選，打勾的會放上圖卡，最多 6 個。沒挑的話，會自動放最稀有的 6 個。';
    $('#badgeBtn').parentElement.hidden = got.length <= 1;
  }
  $('#bottomPick').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || b.dataset.v === state.bottom) return;
    state.bottom = b.dataset.v; save(); renderReport();
  });
  $('#bgPick').addEventListener('click', e => {
    const b = e.target.closest('.sw'); if (!b || b.dataset.bg === state.bg) return;
    state.bg = b.dataset.bg; save(); renderReport();
  });
  // 三角形：收合時朝下、展開時朝上
  function badgeArrow() { const b = $('#badgeBtn'); b.textContent = b.dataset.t + ($('#badgePick').hidden ? ' ▾' : ' ▴'); }
  $('#badgeBtn').onclick = () => { $('#badgePick').hidden = !$('#badgePick').hidden; badgeArrow(); };
  $('#badgeChips').addEventListener('click', e => {
    const c = e.target.closest('.bpick'); if (!c) return;
    if (allMode) {                                   // 全部成就：點一下就是取消／放回，至少留 1 個
      const id = c.dataset.b, off = state.badgeOff || [];
      const total = document.querySelectorAll('#badgeChips .bpick').length;
      if (off.includes(id)) state.badgeOff = off.filter(x => x !== id);
      else if (total - off.length <= 1) return;
      else state.badgeOff = [...off, id];
      save(); renderReport(); return;
    }
    const all = [...document.querySelectorAll('#badgeChips .bpick')].map(x => x.dataset.b);
    let on = state.badgeIds ? [...state.badgeIds] : all.slice(0, 6);
    const id = c.dataset.b;
    if (on.includes(id)) on = on.filter(x => x !== id);
    else if (on.length >= 6) { c.animate([{ transform: 'translateX(-4px)' }, { transform: 'translateX(4px)' }, { transform: 'none' }], 200); toast('要先取消打勾的貼紙，才能換新的喔！'); return; }
    else on.push(id);
    state.badgeIds = on; save(); renderReport();
  });
  $('#badgeReset').onclick = () => { if (allMode) state.badgeOff = []; else state.badgeIds = null; save(); renderReport(); };

  // 底部小提示：出現 2.4 秒後淡出
  let toastTimer = null;
  function toast(msg) {
    let t = $('#toast');
    if (!t) { t = document.createElement('div'); t.id = 'toast'; t.className = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
    t.textContent = msg; t.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2400);
  }
  // ---------- 貼紙收集冊：全部成就，拿到的彩色、沒拿到的灰階 ----------
  // 分區、說明都在 config/badges.json（bookTiers、desc）。排列只看設定裡的稀有度，不受最愛成員加權影響，每個人看到的順序一樣
  let bookStats = null;
  const bookAll = () => cfg.badges.badges.filter(b => b.rule);
  // 唯粉：最愛選幾位就有幾格（7 位全選＝團粉，只有 1 格）；總數＝設定裡的貼紙數＋多出來的唯粉格
  const soloN = () => state.fave.length === M.length ? 1 : Math.max(1, state.fave.length);
  const bookTotal = s => bookAll().length + soloN() - 1;
  function bookCount(s) {
    $('#bookBtnGot').textContent = `${s.badges.length}／${bookTotal(s)}`;
  }
  // 唯粉認證：最愛每位成員各一格，拿到的彩色、沒拿到的灰色＋一張團粉（鼓勵用，不算進總數）；拿到團粉的人只看到團粉
  // 個人／分組行程場數：有勾、包含這位成員、而且是 maxGroup 人以下的場次（跟 stats.js 的唯粉判定同一套）
  const soloCount = who => { const mg = (cfg.badges.badges.find(b => b.id === 'solo') || {}).rule?.maxGroup || M.length - 1; return events.filter(e => state.checked.includes(e.id) && e.members && e.members.length <= mg && !e.onlineOnly && e.members.includes(who)).length; };
  function soloSlots(b, mine) {
    const groupB = { ...b, name: b.rule.allName || '團粉認證', group: true, kind: 'solo' };
    if (mine.some(x => x.group)) return [{ b: groupB, own: true, nm: esc(groupB.name), cd: b.groupDone || '' }];
    let faves = M.filter(m => state.fave.includes(m));
    if (!faves.length) {  // 沒選最愛：放一張單獨行程去最多的那位（一樣多就照成員順序）
      const n = {};
      events.filter(e => state.checked.includes(e.id) && e.members && e.members.length === 1).forEach(e => { n[e.members[0]] = (n[e.members[0]] || 0) + 1; });
      faves = [M.reduce((a, m) => (n[m] || 0) > (n[a] || 0) ? m : a)];
    }
    const slots = faves.map(who => {
      const got = mine.find(x => x.member === who);
      const hint = b.soloHint || {};
      return { b: got || { ...b, kind: 'solo', name: b.name.replace('{member}', who), member: who }, own: !!got, nm: `${esc(who)} 唯粉認證`, cd: got ? (b.soloDone || b.desc || '').replace('{member}', who).replace('{n}', soloCount(who)) : (hint[who] || hint.default || '') };
    });
    return [...slots, { b: groupB, own: false, nm: esc(groupB.name), cd: b.groupHint || '' }];
  }
  function renderBook() {
    const s = bookStats; if (!s) return;
    const all = bookAll(), got = new Map(s.badges.map(b => [b.id, b]));
    const mySolo = s.badges.filter(b => b.kind === 'solo'), total = bookTotal(s);
    $('#bookGot').textContent = `${s.badges.length}／${total}`;
    $('#bookBar').style.width = (s.badges.length / total * 100) + '%';
    const tiers = cfg.badges.bookTiers || [{ name: '全部成就', stars: 0, min: -Infinity }];
    const tierOf = b => tiers.findIndex(t => b.priority >= t.min);
    $('#bookTiers').innerHTML = '';
    tiers.forEach((t, ti) => {
      const bs = all.filter(b => tierOf(b) === ti); if (!bs.length) return;
      const slots = [];
      bs.forEach(b => {
        if (b.id === 'solo') { slots.push(...soloSlots(b, mySolo)); return; }
        slots.push({ b, own: got.has(b.id), nm: esc(b.name), cd: b.desc || '' });
      });
      slots.forEach((x, i) => { x.i = i; });
      slots.sort((a, c) => (c.own - a.own) || (c.b.priority - a.b.priority) || (a.i - c.i));   // 拿到的排前面，再依稀有度
      const hasSolo = bs.some(b => b.id === 'solo');
      const have = bs.filter(b => b.id !== 'solo' && got.has(b.id)).length + (hasSolo ? mySolo.length : 0);
      const tierTotal = bs.length + (hasSolo ? soloN() - 1 : 0);
      const sec = document.createElement('section');
      sec.className = 'book-tier';
      sec.innerHTML = `<h2>${t.stars ? `<span class="st">${'★'.repeat(t.stars)}</span>` : ''}${esc(t.name)}<span class="n">${have}／${tierTotal}</span></h2>${t.note ? `<p class="note">${esc(t.note)}</p>` : ''}<div class="book-grid"></div>`;
      const grid = sec.querySelector('.book-grid');
      slots.forEach(x => {
        const cell = document.createElement('div');
        cell.className = 'bk' + (x.own ? '' : ' off');
        cell.innerHTML = `<div class="pic"><img alt="${esc(x.b.name)}${x.own ? '' : '（還沒拿到）'}"></div><div class="nm">${x.nm}</div>${x.cd ? `<div class="cd">${esc(x.cd).replace(/\n/g, '<br>')}</div>` : ''}`;
        grid.appendChild(cell);
        Card.badgeImage(x.b, cfg.site).then(u => { cell.querySelector('img').src = u; });
      });
      $('#bookTiers').appendChild(sec);
    });
  }
  const book = $('#book');
  // 收集冊限動圖：只放拿到的貼紙，依稀有度排
  let storyURL = null;
  $('#bookStoryBtn').onclick = async () => {
    const s = bookStats; if (!s) return;
    track('sticker-book-story', '貼紙收集冊做限動圖');
    const wrap = $('#bookStory'), img = $('#bookStoryImg');
    wrap.hidden = false; wrap.querySelector('.cardbox').classList.remove('ready');
    wrap.scrollIntoView({ behavior: 'smooth', block: 'start' });
    const badges = [...s.badges].sort((a, c) => c.priority - a.priority)
      .map(b => b.kind === 'solo' && !b.group && b.soloDone ? { ...b, soloText: b.soloDone.replace('{member}', b.member).replace('{n}', soloCount(b.member)) } : b);   // 唯粉說明同收集冊
    const cv = await Card.bookStory({ name: state.name, badges, total: bookTotal(s), site: cfg.site });
    const blob = await new Promise(ok => cv.toBlob(ok, 'image/jpeg', 0.95));
    if (storyURL) URL.revokeObjectURL(storyURL);
    img.src = storyURL = URL.createObjectURL(blob);
    await img.decode().catch(() => {});
    wrap.querySelector('.cardbox').classList.add('ready');
  };
  function openBook() {
    track('sticker-book-open', '打開貼紙收集冊');
    renderBook();
    $('#bookStory').hidden = true;                    // 貼紙可能變了，限動圖要重做
    book.scrollTop = 0;
    book.classList.add('open'); book.setAttribute('aria-hidden', 'false');
    document.documentElement.classList.add('book-on');
    if (!(history.state && history.state.book)) history.pushState({ book: 1 }, '');   // 手機的「返回」可以關掉收集冊
    $('#bookClose').focus({ preventScroll: true });
  }
  function hideBook() {
    if (!book.classList.contains('open')) return;
    book.classList.remove('open'); book.setAttribute('aria-hidden', 'true');
    document.documentElement.classList.remove('book-on');
    $('#bookBtn').focus({ preventScroll: true });
  }
  $('#bookBtn').onclick = openBook;
  $('#bookClose').onclick = () => { if (history.state && history.state.book) history.back(); else hideBook(); };
  addEventListener('popstate', hideBook);
  addEventListener('keydown', e => { if (e.key === 'Escape' && book.classList.contains('open')) $('#bookClose').click(); });

  // 分享網址：手機開分享選單；電腦（或不支援）就複製網址
  $('#shareUrlBtn').onclick = async () => {
    track('share-click', '按分享網址給朋友');
    const b = $('#shareUrlBtn').querySelector('.at'), url = location.origin + location.pathname;
    try {
      if (navigator.share) { await navigator.share({ title: 'F.F.O 兩週年報告', text: '來做你的 F.F.O 兩週年報告！', url }); return; }
    } catch (e) { if (e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(url); b.textContent = '網址已複製 ✓'; }
    catch (e) { prompt('複製這個網址分享給朋友：', url); return; }
    setTimeout(() => { b.textContent = '分享網址給朋友'; }, 2000);
  };

  // ---------- 清除／重新開始 ----------
  function reset() {
    state = FRESH();
    try { localStorage.removeItem(STORE_KEY); } catch (e) {}
    Photo.store.del('lastCard');
    SLOTS.forEach(sl => { Photo.store.del(sl.id); delete photoImgs[sl.id]; const b = document.querySelector(`.pslot[data-slot="${sl.id}"]`); b.classList.remove('has'); b.querySelector('img').removeAttribute('src'); });
    nameInput.value = ''; sinceInput.value = ''; updateName(); paintMembers(); go(1);
  }
  twoTap($('#restart'), '再按一次，全部重來', reset);

  go(state.step || 1);
})();
