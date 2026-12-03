/* =========================================================
   統計、主標籤、徽章的判斷邏輯（只負責「算」，不碰畫面）
   名稱、門檻都在 config/*.json，這裡只看規則類型。
   ========================================================= */
const Stats = (() => {

  // 依數量排序，回傳最多的那些（並列全部回傳）
  function topOf(countMap) {
    const entries = Object.entries(countMap).filter(([, n]) => n > 0);
    if (!entries.length) return { keys: [], n: 0 };
    const max = Math.max(...entries.map(([, n]) => n));
    return { keys: entries.filter(([, n]) => n === max).map(([k]) => k), n: max };
  }

  /**
   * @param picked   使用者勾選的活動（陣列）
   * @param all      全部活動
   * @param user     { name, since, fave: [] }
   * @param cfg      { site, regions, badges, tags }
   */
  function compute(picked, all, user, cfg) {
    const members = cfg.site.members;
    const sorted = [...picked].sort((a, b) => a.date.localeCompare(b.date));

    // 縣市（空白不算）
    const cities = [...new Set(picked.map(e => e.city).filter(Boolean))];

    // 最常見到的成員：全員場 → 7 位各 +1；限定場 → 列出的各 +1
    const seen = Object.fromEntries(members.map(m => [m, 0]));
    picked.forEach(e => (e.members && e.members.length ? e.members : members).forEach(m => seen[m]++));
    let mostSeen = topOf(seen);
    let mostSeenMode = 'normal';
    if (mostSeen.keys.length === members.length) {
      // 全部並列：改顯示使用者的最愛；最愛是全員就不顯示
      mostSeenMode = user.fave.length === members.length ? 'hidden' : 'fave';
      mostSeen = { keys: user.fave, n: mostSeen.n };
    }

    // 最常參加的類型（並列最多顯示 2 個）
    const typeCount = {};
    picked.forEach(e => typeCount[e.type] = (typeCount[e.type] || 0) + 1);
    const topType = topOf(typeCount);
    topType.keys = topType.keys.slice(0, 2);

    // 聽了最多次的歌
    const songCount = {};
    picked.forEach(e => (e.songs || []).forEach(s => songCount[s] = (songCount[s] || 0) + 1));
    const topSong = topOf(songCount);
    // 現場看過最多次的歌 Top 3（次數一樣時照歌名排，結果固定）
    const songRank = Object.entries(songCount).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'zh-Hant')).map(([song, n]) => ({ song, n }));
    const topSongs = songRank.slice(0, 3);
    // 參與過的里程碑（依日期）
    const milestones = picked.filter(e => e.milestone).sort((a, b) => a.date.localeCompare(b.date))
      .map(e => ({ date: e.date, name: e.name, reason: typeof e.milestone === 'string' ? e.milestone : '' }));

    // 線上追（有轉播／播出的場次，現場有勾的不重複算）
    const liveIds = new Set(picked.map(e => e.id)), webSet = new Set(user.online || []);
    const onlineEv = all.filter(e => webSet.has(e.id) && !liveIds.has(e.id));
    // 入坑後的重要時刻：不用勾也有，標出在場／線上
    const td = new Date(), todayStr = `${td.getFullYear()}-${String(td.getMonth() + 1).padStart(2, '0')}-${String(td.getDate()).padStart(2, '0')}`;
    const milestonesSince = all.filter(e => e.milestone && e.date <= todayStr && (!user.since || e.date >= user.since || liveIds.has(e.id) || webSet.has(e.id)))   // 入坑前但有參加的也算
      .sort((a, b) => a.date.localeCompare(b.date))
      .map(e => ({ date: e.date, name: e.name, reason: typeof e.milestone === 'string' ? e.milestone : '', how: liveIds.has(e.id) ? 'live' : webSet.has(e.id) ? 'online' : '' }));

    // 入坑天數（算到今天，入坑日當天算第 1 天）
    let days = null;
    if (user.since) {
      const t = new Date(); t.setHours(0, 0, 0, 0);
      const s = new Date(user.since + 'T00:00:00');
      days = Math.max(1, Math.floor((t - s) / 86400000) + 1);
    }

    const ctx = { picked, all, user, cfg, cities, typeCount, members, onlineEv };
    return {
      count: picked.length,
      cities,
      first: sorted[0] || null,
      last: sorted[sorted.length - 1] || null,
      mostSeen, mostSeenMode,
      topType, topSong, topSongs, songRank, milestones, milestonesSince, onlineCount: onlineEv.length, days,
      tag: pickTag(ctx),
      badges: pickBadges(ctx)
    };
  }

  // ---------- 主標籤：由上往下，第一個符合的 ----------
  function pickTag(ctx) {
    const { picked, typeCount, cfg } = ctx;
    const n = picked.length;
    const maxType = Math.max(0, ...Object.values(typeCount));
    for (const t of cfg.tags.tags) {
      const r = t.rule;
      if (r.type === 'minEvents' && n >= r.min) return t;
      if (r.type === 'maxEvents' && n <= r.max) return t;
      if (r.type === 'topTypes') {
        const sum = r.types.reduce((s, ty) => s + (typeCount[ty] || 0), 0);
        if (sum >= r.min && sum >= maxType) return t;
      }
    }
    return cfg.tags.default;
  }

  // ---------- 徽章：全部判斷，回傳拿到的（依稀有度排序） ----------
  function pickBadges(ctx) {
    const { picked, all, user, cfg, members } = ctx;
    const ids = new Set(picked.map(e => e.id));
    const got = [];

    for (let b of cfg.badges.badges) {
      const r = b.rule; if (!r) continue;          // 只有說明文字的那一列
      let ok = false, name = b.name;

      if (r.type === 'hasSinceDate') ok = !!user.since;
      else if (r.type === 'minEvents') ok = picked.length >= r.min;
      else if (r.type === 'soloMember') {
        // 7 位全選＝團粉：不給唯粉，直接給「團粉認證」
        if (user.fave.length === members.length) {
          ok = true; name = r.allName || '團粉認證'; b = { ...b, group: true, kind: 'solo' };
        } else {
          // 只算使用者的最愛成員：單獨出席滿 min 場，或去過放寬名單（rule.easy）任一場；符合幾位就給幾張
          const solo = {};
          picked.forEach(e => { if (e.members && e.members.length === 1 && user.fave.includes(e.members[0])) solo[e.members[0]] = (solo[e.members[0]] || 0) + 1; });
          const okM = m => (solo[m] || 0) >= r.min || ((r.easy || {})[m] || []).some(id => ids.has(id));
          const cand = members.filter(m => user.fave.includes(m) && okM(m)).sort((a, c) => (solo[c] || 0) - (solo[a] || 0));
          cand.forEach(who => {
            const bo = b.boost, priority = bo && bo.ifFave && user.fave.includes(bo.ifFave) ? bo.priority : b.priority;
            got.push({ ...b, id: 'solo-' + who, kind: 'solo', member: who, name: b.name.replace('{member}', who), priority });
          });
        }
      }
      else if (r.type === 'allWithFlag') {
        const pool = all.filter(e => (e.flags || []).includes(r.flag) && isPast(e));
        ok = pool.length > 0 && pool.every(e => ids.has(e.id));   // 資料裡 0 場 → 自動不顯示
      }
      else if (r.type === 'anyWithFlag') ok = picked.some(e => (e.flags || []).includes(r.flag));   // 去過其中一場就有
      else if (r.type === 'allRegions') {
        const visited = new Set(picked.map(e => e.city).filter(Boolean));
        ok = Object.values(cfg.regions.regions).every(cs => cs.some(c => visited.has(c)));
      }
      else if (r.type === 'nameContains') ok = picked.filter(e => e.name.includes(r.keyword)).length >= r.min;
      else if (r.type === 'eventOnDate') ok = picked.some(e => e.date === r.date);
      else if (r.type === 'minType') ok = picked.filter(e => r.types.includes(e.type)).length >= r.min;
      else if (r.type === 'allMilestones') {
        const pool = all.filter(e => e.milestone && isPast(e));
        ok = pool.length > 0 && pool.every(e => ids.has(e.id));
      }
      else if (r.type === 'hasEvent') ok = ids.has(r.id);
      else if (r.type === 'minOnline') ok = (ctx.onlineEv || []).length >= r.min;      // 線上追的場次
      else if (r.type === 'allOfType') {
        const pool = all.filter(e => r.types.includes(e.type) && isPast(e) && !(r.groupOnly && e.members && e.members.length));
        ok = pool.length > 0 && pool.every(e => ids.has(e.id));
      }

      if (ok) {
        // boost：最愛成員包含某人時，稀有度提高
        const bo = b.boost, priority = bo && bo.ifFave && user.fave.includes(bo.ifFave) ? bo.priority : b.priority;
        got.push({ ...b, name, priority });
      }
    }
    return got.sort((a, b) => b.priority - a.priority);
  }

  // 全勤類只算「已經舉行」的場次，未來場次不影響
  function isPast(e) {
    const t = new Date(); t.setHours(0, 0, 0, 0);
    return new Date(e.date + 'T00:00:00') <= t;
  }

  return { compute };
})();
