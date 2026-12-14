/* Ruby 重要的小夥伴 — 同事端（和「生涯探索」個案版完全分開） */
(function () {
  const CG = window.CG, e = CG.esc, $app = document.getElementById('app');
  const KEY = 'rp-team-client-v1'; // 和個案版（cg-client-v1）不同的儲存位置
  const IC = {
    back: '<svg class="ic" viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>',
    next: '<svg class="ic" viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg>',
    up: '<svg class="ic" viewBox="0 0 24 24"><path d="M6 14l6-6 6 6"/></svg>',
    heart: '<svg class="ic" viewBox="0 0 24 24"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/></svg>',
    check: '<svg class="ic" viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    send: '<svg class="ic" viewBox="0 0 24 24"><path d="M4 12l16-8-6 16-3-6.5z"/></svg>',
    save: '<svg class="ic" viewBox="0 0 24 24"><path d="M12 4v11m-5-5l5 5 5-5M5 20h14"/></svg>',
    lock: '<svg class="ic" viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="9" rx="3"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>'
  };

  /* ---------- 儲存 ---------- */
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || { s: {} }; } catch (x) { return { s: {} }; } };
  const store = load();
  if (!store.s || typeof store.s !== 'object') store.s = {};
  const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (x) { } };

  let S = null; // 目前的練習 { cs, prog, result, sent }
  const save = () => { if (S) { store.s[S.cs.id] = S; persist(); } };

  const toast = msg => { const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; document.body.appendChild(t); setTimeout(() => t.remove(), 2400); };
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const byRaw = () => S.cs.by || CG.SITE.name;
  const by = () => e(byRaw());
  const view = (html, bottom = '') => {
    const cr = S && CG.CREDIT[S.cs.t] ? `<p class="credit">${e(CG.CREDIT[S.cs.t])}</p>` : '';
    $app.innerHTML = `<main class="screen">${html}${cr}</main>${bottom ? `<div class="bottom"><div class="bottom-in">${bottom}</div></div>` : ''}`;
    window.scrollTo(0, 0);
  };
  const on = (sel, fn) => document.querySelectorAll(sel).forEach(el => el.addEventListener('click', ev => fn(el, ev)));
  const backBtn = (label = '上一步') => `<button class="back" data-back>${IC.back}${label}</button>`;
  const keepScroll = fn => { const y = window.scrollY; fn(); window.scrollTo(0, y); };
  const privacy = () => `<p class="privacy">${IC.lock}<span>你的回答只存在這台裝置上，按「傳給 ${by()}」才會送出，不會公開。</span></p>`;

  /* ---------- 進入點 ---------- */
  const BAD = '這個連結好像不完整，請再跟 Ruby.K 確認一次。';
  function start() {
    const p = new URLSearchParams(location.search.slice(1) || location.hash.slice(1));
    if (p.get('r')) { CG.unpack(p.get('r')).then(r => r && CG.TOOLS[r.t] ? showShared(r) : home(BAD)); return; }
    if (p.get('c') || p.get('k')) {
      let cs;
      if (p.get('k')) {
        const raw = (location.hash.match(/[#&]k=([^&]*)/) || location.search.match(/[?&]k=([^&]*)/) || [])[1] || '';
        const [t, cn, id, s, ...n] = raw.split('.').map(x => { try { return decodeURIComponent(x); } catch (z) { return x; } });
        cs = id && t ? { id, cn, t, n: n.join('.') || undefined } : null;
      } else cs = CG.decode(p.get('c'));
      if (!cs || !CG.TOOLS[cs.t]) return home(BAD);
      cs.by = cs.by || CG.SITE.name;
      S = store.s[cs.id] || { cs, prog: null, result: null, sent: null };
      S.cs = cs; save();
      return S.result ? done() : (S.prog ? run() : welcome());
    }
    home();
  }

  function home(err) {
    const W = CG.SITE;
    view(`${err ? `<div class="card" style="margin-bottom:18px">${e(err)}</div>` : ''}
      <section class="landing team-home">
        <p class="sec">1-1 ・ ${e(W.name)}</p>
        <h1 class="serif land-h">${e(W.title)}</h1><p class="land-tag serif">${e(W.tagline)}</p>${CG.FLOURISH}
        <div class="row wrap mt">${Object.values(CG.TOOLS).map(T => `<span class="chip bg-${T.color}">${T.name}</span>`).join('')}</div>
        <p class="muted small mt">收到 ${e(W.name)} 傳的連結了嗎？直接打開那個連結就可以開始。</p>
      </section>`);
  }

  function welcome() {
    const t = CG.TOOLS[S.cs.t];
    view(`<div class="hello split"><div class="split-a"><p class="sec">${e(CG.SITE.title)}</p>
      <h1 class="serif">${S.cs.n ? e(S.cs.n) + '，你好' : '你好'}</h1>${CG.FLOURISH}
      <section class="toolart bg-${t.color}"><i class="cut"></i><i class="cut2"></i>
        <p class="tiny muted" style="margin:0">這次的練習</p>
        <h2 class="serif">${t.name}</h2><p class="small muted" style="margin:2px 0 0">${t.sub}・約 ${t.min} 分鐘</p></section></div>
      <div class="split-b"><div class="letter"><p style="margin:0;white-space:pre-wrap">${e(S.cs.m || t.msg)}</p>
        <p class="tiny muted" style="margin:10px 0 0;text-align:right">— ${by()}</p></div>
      <ul class="tconsent">${CG.CONSENT.map(([h, x]) => `<li><b>${e(h)}</b><span>${e(x)}</span></li>`).join('')}</ul>
      <p class="tiny muted">做到一半離開也沒關係，下次打開同一個連結會接著做。</p>
      <label class="checkrow okrow"><input type="checkbox" id="okc"> ${e(CG.CONSENT_OK)}</label>
      <button class="btn solid block deskonly" data-go>開始</button></div></div>`,
      `<button class="btn solid block" data-go>開始</button>`);
    const ok = () => document.getElementById('okc').checked;
    const sync = () => document.querySelectorAll('[data-go]').forEach(b => { b.disabled = !ok(); b.setAttribute('aria-disabled', !ok()); });
    document.getElementById('okc').addEventListener('change', sync); sync();
    on('[data-go]', () => { if (!ok()) return; S.ok = Date.now(); S.prog = initProg(S.cs.t); save(); run(); });
    document.body.classList.add('has-desk-cta');
  }

  function initProg(t) {
    if (t === 'values') return { i: 0, sel: [], sat: {}, phase: 'pick', mode: 'card', seq: shuffle(Object.keys(CG.VALUES).map(Number)) };
    if (t === 'growth') return { phase: 'pick', sel: [], lv: {}, note: {}, lang: { name: '', skills: [] } };
    if (t === 'balance') return { now: CG.BALANCE.map(() => 5), ideal: null, phase: 'now', focus: [], fnote: '' };
    if (t === 'inventory') return { i: 0, use: [], grow: [], mode: 'card', phase: 'pick', lang: { name: '', skills: [] }, where: '', seq: shuffle(CG.INV.map(c => c.id).concat(CG.INV_LANG.id)) };
  }

  const run = () => { document.body.classList.remove('has-desk-cta'); ({ values, balance, inventory, growth })[S.cs.t](); };

  function finish(d) {
    S.result = { v: 1, id: S.cs.id, cn: S.cs.cn, n: S.cs.n, by: S.cs.by, t: S.cs.t, at: Date.now(), d };
    if (S.ok) S.result.ok = S.ok;
    if (S.cs.self) S.result.self = 1;
    save();
    // Ruby 自己填（1-1 現場一起翻牌）：直接存回打開這頁的管理頁
    if (S.cs.self && window.opener) {
      try { window.opener.postMessage({ type: 'rp-result', r: S.result }, '*'); S.sent = Date.now(); save(); setTimeout(() => toast('已存回管理頁，可以關閉這個分頁'), 300); } catch (x) { }
    }
    done();
  }

  /* ---------- 價值導航卡（1-1 帶法：選 5 張，再評目前工作的滿足度） ---------- */
  const VN = 5;
  function values() {
    const P = S.prog;
    if (P.phase === 'score') return valuesScore();
    const full = P.sel.length >= VN, ok = P.sel.length === VN;
    const head = `<div class="row"><span class="grow sec" style="margin:0">價值導航卡</span><span class="count"><b>1</b> / 2</span></div>
      <h2 class="serif" style="font-size:28px">工作中最在乎的 ${VN} 個</h2>
      <div class="tabs" style="margin-top:12px"><button class="tab ${P.mode === 'card' ? 'on' : ''}" data-mode="card">一張一張看</button><button class="tab ${P.mode === 'grid' ? 'on' : ''}" data-mode="grid">全部攤開</button></div>`;
    const bottom = `<span class="count grow">已選 <b>${P.sel.length}</b> / ${VN}</span>
      <button class="btn solid" id="fin" ${ok ? '' : 'disabled'}>下一步</button>`;
    let body = '';
    if (P.mode === 'card') {
      if (P.i >= P.seq.length) {
        body = `<div class="card center mt" style="padding:34px 20px"><div class="done-ic">${IC.check}</div>
          <h2 class="serif" style="font-size:26px">全部看完了</h2><p class="muted small">可以到「全部攤開」再調整。</p></div>`;
      } else {
        const v = CG.VALUES[P.seq[P.i]], liked = P.sel.includes(v.id);
        body = `<p class="count mt" style="margin-bottom:8px">第 ${P.i + 1} / ${P.seq.length} 張</p>
          <div class="split"><section class="bigcard jobcard split-a bg-${v.bg}"><i class="cut"></i>
            <div class="gname">${e(v.gname)}</div><h2 class="vtext">${e(v.name)}</h2></section>
          <div class="split-b"><div class="pickrow"><button class="btn white" data-skip>沒那麼重要</button>
            <button class="btn ${liked ? 'solid' : 'white'}" data-like ${full && !liked ? 'disabled' : ''}>${IC.heart}在乎</button></div>
          <div class="navs">${P.i > 0 ? backBtn('上一張') : '<span></span>'}</div>
          ${full && !liked ? `<p class="center tiny muted">已選滿 ${VN} 個，可到「全部攤開」替換。</p>` : ''}</div></div>`;
      }
    } else {
      body = groupedGrid(id => { const o = P.sel.includes(id), v = CG.VALUES[id];
        return `<button class="tile vtile bg-${v.bg} ${o ? 'on' : ''}" data-t="${id}" aria-pressed="${o}">${e(v.name)}</button>`; });
    }
    view(head + body, bottom);
    on('[data-mode]', el => { P.mode = el.dataset.mode; save(); values(); });
    on('[data-skip]', () => { P.sel = P.sel.filter(x => x !== P.seq[P.i]); P.i++; save(); values(); });
    on('[data-like]', () => {
      const id = P.seq[P.i]; if (!P.sel.includes(id)) P.sel.push(id); P.i++; save(); values();
      if (P.sel.length === VN) toast(`選滿 ${VN} 個了，可以按「下一步」`);
    });
    on('[data-back]', () => { P.i--; save(); values(); });
    on('[data-t]', el => {
      const id = +el.dataset.t, n = P.sel.indexOf(id);
      if (n >= 0) P.sel.splice(n, 1); else if (P.sel.length < VN) P.sel.push(id); else return toast(`最多 ${VN} 個，先取消一個再選`);
      save(); keepScroll(values);
    });
    document.getElementById('fin').onclick = () => { P.phase = 'score'; save(); values(); };
  }
  function valuesScore() {
    const P = S.prog, ok = P.sel.every(id => P.sat[id]);
    view(`${backBtn()}<div class="row"><span class="grow sec" style="margin:0">價值導航卡</span><span class="count"><b>2</b> / 2</span></div>
      <h2 class="serif" style="font-size:28px">現在的工作，滿足了多少？</h2>
      <p class="muted small" style="margin:2px 0 0">1 是幾乎沒有，10 是非常滿足。</p>
      <div class="stack mt">${P.sel.map(id => { const v = CG.VALUES[id], x = P.sat[id] || 0; return `
        <section class="gcard"><span class="chip bg-${v.bg}">${e(v.name)}</span>
          <div class="scale10" role="group" aria-label="${e(v.name)}的滿足度">${Array.from({ length: 10 }, (_, k) => k + 1).map(k => `<button class="${k === x ? 'on' : ''}" data-sat="${id}" data-v="${k}" aria-pressed="${k === x}">${k}</button>`).join('')}</div></section>`; }).join('')}</div>`,
      `<span class="grow"></span><button class="btn solid" id="fin" ${ok ? '' : 'disabled'}>完成</button>`);
    on('[data-back]', () => { P.phase = 'pick'; save(); values(); });
    on('[data-sat]', el => { P.sat[el.dataset.sat] = +el.dataset.v; save(); keepScroll(valuesScore); });
    document.getElementById('fin').onclick = () => finish({ sel: P.sel.slice(), sat: Object.fromEntries(P.sel.map(id => [id, P.sat[id]])) });
  }
  // 價值卡依分類攤開
  const groupedGrid = tile => CG.VALUE_GROUPS.map(g => `<p class="groupname"><i class="bg-${g.bg}"></i>${g.name}</p><div class="grid">${g.items.map(x => tile(x[0])).join('')}</div>`).join('');

  /* ---------- 生命平衡輪 ---------- */
  function balance() {
    const P = S.prog;
    if (P.phase === 'focus') {
      view(`${backBtn()}<h2 class="serif" style="font-size:28px">最想先調整哪些？</h2>
        <p class="muted small">最多選 3 個。</p>
        <div class="row wrap mt">${CG.BALANCE.map((n, i) => `<button class="opt ${P.focus.includes(i) ? 'on' : ''}" data-f="${i}">${n}<span class="tiny muted"> ${P.now[i]}→${P.ideal[i]}</span></button>`).join('')}</div>
        <label class="lab mt" for="fn">想寫點什麼嗎？（可不填）</label>
        <textarea class="field" id="fn" placeholder="例如：為什麼想先從這裡開始">${e(P.fnote)}</textarea>`,
        `<button class="btn solid block" id="fin">完成</button>`);
      on('[data-back]', () => { P.phase = 'ideal'; save(); balance(); });
      on('[data-f]', el => {
        const i = +el.dataset.f, n = P.focus.indexOf(i);
        P.fnote = document.getElementById('fn').value;
        if (n >= 0) P.focus.splice(n, 1); else if (P.focus.length < 3) P.focus.push(i); else return toast('最多 3 個');
        save(); balance();
      });
      document.getElementById('fin').onclick = () => { P.fnote = document.getElementById('fn').value.trim(); finish({ now: P.now, ideal: P.ideal, focus: P.focus, fnote: P.fnote }); };
      return;
    }
    const isNow = P.phase === 'now', vals = isNow ? P.now : P.ideal;
    const chart = () => CG.radar(isNow ? [{ vals: P.now, fill: '#E3EADD', stroke: '#4F6652', op: .7 }]
      : [{ vals: P.ideal, fill: '#F7EDCF', stroke: '#C2A878', dash: 1, op: .55 }, { vals: P.now, fill: '#E3EADD', stroke: '#4F6652', op: .55 }], CG.BALANCE);
    view(`${isNow ? '' : backBtn()}<div class="row"><span class="grow sec" style="margin:0">生命平衡輪</span><span class="count"><b>${isNow ? 1 : 2}</b> / 2</span></div>
      <h2 class="serif" style="font-size:28px;margin-top:6px">${isNow ? '現在的滿意度' : '近期理想的樣子'}</h2>
      <p class="muted small" style="margin:2px 0 0">${isNow ? '0 是非常不滿意，10 是非常滿意。' : '半年內，你希望各面向到幾分？'}</p>
      <div class="split balance-split"><div class="split-a chartbox"><div id="chart">${chart()}</div>
      ${isNow ? '' : '<div class="legend"><span><i style="background:#4F6652"></i>現在</span><span><i style="background:#C2A878"></i>理想</span></div>'}</div>
      <div class="split-b stack sliders ${isNow ? '' : 'ideal'}">${CG.BALANCE.map((n, i) => `
        <div class="slide"><div class="hd"><label for="s${i}">${n}</label><span class="val" id="v${i}">${vals[i]}</span></div>
        ${slider('s' + i, vals[i], n, i)}</div>`).join('')}</div></div>`,
      `<button class="btn solid block" id="nx">${isNow ? '下一步：理想' : '下一步'}</button>`);
    document.querySelectorAll('input[type=range]').forEach(r => r.addEventListener('input', () => {
      const i = +r.dataset.i; vals[i] = +r.value; document.getElementById('v' + i).textContent = r.value;
      document.getElementById('chart').innerHTML = chart(); save();
    }));
    on('[data-back]', () => { P.phase = 'now'; save(); balance(); });
    document.getElementById('nx').onclick = () => {
      if (isNow) { P.phase = 'ideal'; if (!P.ideal) P.ideal = P.now.slice(); } else P.phase = 'focus';
      save(); balance();
    };
  }

  /* 有刻度的 0–10 滑桿 */
  function slider(id, v, label, i, cls = '') {
    return `<input type="range" id="${id}" min="0" max="10" step="1" value="${v}" data-i="${i}" aria-label="${e(label)}" class="${cls}">
      <div class="ticks" aria-hidden="true">${Array.from({ length: 11 }, (_, k) => `<span class="${k % 5 === 0 ? 'major' : ''}">${k}</span>`).join('')}</div>`;
  }

  /* ---------- 職能卡（1-1 帶法：擅長想多用、想提升各 2–3 張，含外語） ---------- */
  const IMIN = 2, IMAX = 3;
  const ILAB = { u: '擅長，想多用', g: '想提升' }, ISHORT = { u: '想多用', g: '想提升' };
  function inventory() {
    const P = S.prog;
    if (P.phase === 'more') return inventoryMore();
    const all = CG.INV.concat(CG.INV_LANG);
    const ok = P.use.length >= IMIN && P.grow.length >= IMIN;
    const state = id => P.use.includes(id) ? 'u' : P.grow.includes(id) ? 'g' : '';
    const setState = (id, st) => {
      const cur = st === 'u' ? P.use : st === 'g' ? P.grow : null;
      if (cur && !cur.includes(id) && cur.length >= IMAX) { toast(`${ILAB[st]}最多 ${IMAX} 個，先取消一個`); return false; }
      P.use = P.use.filter(x => x !== id); P.grow = P.grow.filter(x => x !== id);
      if (st === 'u') P.use.push(id); else if (st === 'g') P.grow.push(id);
      save(); return true;
    };
    const gm = c => CG.INV_GROUPS.find(x => x[0] === c.g);
    const head = `<div class="row"><span class="grow sec" style="margin:0">職能卡</span></div>
      <h2 class="serif" style="font-size:28px">想多用、想提升各 ${IMIN}–${IMAX} 個</h2>
      <p class="muted small" style="margin:2px 0 0">跟自己比就好，不用跟別人比。</p>
      <div class="tabs" style="margin-top:12px"><button class="tab ${P.mode === 'card' ? 'on' : ''}" data-mode="card">一張一張看</button><button class="tab ${P.mode === 'grid' ? 'on' : ''}" data-mode="grid">全部攤開</button></div>`;
    const bottom = `<span class="count grow">想多用 <b>${P.use.length}</b>　想提升 <b>${P.grow.length}</b><span class="tiny"> / 各 ${IMIN}–${IMAX}</span></span>
      <button class="btn solid" id="fin" ${ok ? '' : 'disabled'}>下一步</button>`;
    let body = '';
    if (P.mode === 'card') {
      if (P.i >= P.seq.length) body = `<div class="card center mt" style="padding:34px 20px"><div class="done-ic">${IC.check}</div>
          <h2 class="serif" style="font-size:26px">全部看完了</h2><p class="muted small">可以到「全部攤開」再調整。</p></div>`;
      else {
        const c = CG.INV_BY[P.seq[P.i]], st = state(c.id), g = gm(c);
        body = `<p class="count mt" style="margin-bottom:8px">第 ${P.i + 1} / ${P.seq.length} 張</p>
          <div class="split"><section class="bigcard invcard split-a bg-${g[2]}"><i class="cut"></i>
            <div class="gname">${g[1]}</div><h2 class="serif">${e(c.title)}</h2>
            <ul class="dlines">${c.desc.map(x => `<li>${e(x)}</li>`).join('')}</ul></section>
          <div class="split-b"><div class="choices">
            <button class="choice ${st === 'u' ? 'on' : ''}" data-st="u">${ILAB.u}</button>
            <button class="choice ${st === 'g' ? 'on' : ''}" data-st="g">${ILAB.g}</button>
            <button class="choice" data-st="">都不是，下一張</button></div>
          <div class="navs">${P.i > 0 ? backBtn('上一張') : '<span></span>'}<button class="linkbtn" data-info="${c.id}">更多內容</button></div></div></div>`;
      }
    } else {
      body = CG.INV_GROUPS.map(([k, n, bg]) => `<p class="groupname"><i class="bg-${bg}"></i>${n}</p><div class="grid jgrid">${all.filter(c => c.g === k).map(c => { const st = state(c.id); return `
        <div class="itile ${st ? 'on ' + (st === 'g' ? 'w' : 's') : ''}"><div class="it-top"><b>${e(c.title)}${c.extra ? '<span class="newtag">新增</span>' : ''}</b><button class="it-info" data-info="${c.id}">詳細</button></div>
          <p>${e(c.desc[0])}</p>
          <div class="seg2"><button class="${st === 'u' ? 'on' : ''}" data-set="${c.id}" data-v="u">${ISHORT.u}</button><button class="${st === 'g' ? 'on' : ''}" data-set="${c.id}" data-v="g">${ISHORT.g}</button></div></div>`; }).join('')}</div>`).join('');
    }
    view(head + body, bottom);
    on('[data-mode]', el => { P.mode = el.dataset.mode; save(); inventory(); });
    on('[data-st]', el => { const id = P.seq[P.i], v = el.dataset.st; if (v && state(id) === v) { setState(id, ''); return inventory(); } if (setState(id, v)) { P.i++; save(); setTimeout(inventory, 140); } });
    on('[data-back]', () => { P.i--; save(); inventory(); });
    on('[data-set]', el => { const id = +el.dataset.set, v = el.dataset.v; setState(id, state(id) === v ? '' : v); keepScroll(inventory); });
    on('[data-info]', el => {
      const c = CG.INV_BY[+el.dataset.info], g = gm(c);
      const s = sheet(`<p class="tiny muted" style="margin:0">${g[1]}</p><h3>${e(c.title)}</h3>
        <ul class="dlines">${c.desc.map(x => `<li>${e(x)}</li>`).join('')}</ul>
        <dl class="jdl"><div class="full"><dt>適合發揮的地方</dt><dd>${c.fit.map(e).join('｜')}</dd></div>
          <div class="full"><dt>想提升的話</dt><dd>${c.improve.map(x => e(x.replace(/^\d+\.\s*/, ''))).join('；')}</dd></div></dl>
        <div class="row mt"><button class="btn white grow" data-v="g">${ISHORT.g}</button><button class="btn solid grow" data-v="u">${ISHORT.u}</button></div>`);
      s.querySelectorAll('.sheet [data-v]').forEach(b => b.onclick = () => { setState(c.id, state(c.id) === b.dataset.v ? '' : b.dataset.v); close(); keepScroll(inventory); });
    });
    document.getElementById('fin').onclick = () => { P.phase = 'more'; save(); inventory(); };
  }
  function inventoryMore() {
    const P = S.prog, hasLang = P.grow.includes(CG.INV_LANG.id);
    view(`${backBtn()}<h2 class="serif" style="font-size:28px">想在哪裡練習？</h2>
      <p class="muted small" style="margin:2px 0 0">可不填，1-1 時我們一起想。</p>
      <div class="row wrap mt">${P.grow.map(id => `<span class="chip">${e(CG.INV_BY[id].title)}</span>`).join('')}</div>
      ${hasLang ? `<div class="langbox mt"><label class="lab" for="lg">哪一種語言？</label><input class="field" id="lg" value="${e(P.lang.name)}" placeholder="例如：英文、日文">
        <p class="lab" style="margin-top:12px">想加強哪些？</p><div class="row wrap">${CG.LANG_SKILLS.map(k => `<button class="opt ${P.lang.skills.includes(k) ? 'on' : ''}" data-sk="${k}">${k}</button>`).join('')}</div></div>` : ''}
      <textarea class="field mt" id="wh" placeholder="例如：下季的專案、某個會議">${e(P.where)}</textarea>`,
      `<button class="btn solid block" id="fin">完成</button>`);
    const keep = () => { P.where = document.getElementById('wh').value; const lg = document.getElementById('lg'); if (lg) P.lang.name = lg.value; save(); };
    document.querySelectorAll('textarea, #lg').forEach(t => t.addEventListener('input', keep));
    on('[data-sk]', el => { keep(); const k = el.dataset.sk, n = P.lang.skills.indexOf(k); if (n >= 0) P.lang.skills.splice(n, 1); else P.lang.skills.push(k); save(); keepScroll(inventoryMore); });
    on('[data-back]', () => { keep(); P.phase = 'pick'; save(); inventory(); });
    document.getElementById('fin').onclick = () => {
      keep();
      const d = { use: P.use.slice(), grow: P.grow.slice(), where: P.where.trim() };
      if (hasLang) d.lang = { name: P.lang.name.trim(), skills: CG.LANG_SKILLS.filter(k => P.lang.skills.includes(k)) };
      finish(d);
    };
  }

  /* ---------- 職能成長（最想提升的 1–5 個，含外語） ---------- */
  const GMAX = 5;
  function invInfoHTML(c) {
    return `<ul class="dlines">${c.desc.map(x => `<li>${e(x)}</li>`).join('')}</ul>
      <dl class="jdl"><div class="full"><dt>適合發揮的地方</dt><dd>${e(c.fit[0])}｜${e(c.fit[1])}</dd></div>
        <div class="full"><dt>想提升的話</dt><dd>${c.improve.map(x => e(x.replace(/^\d+\.\s*/, ''))).join('；')}</dd></div></dl>`;
  }
  function growth() {
    const P = S.prog;
    if (P.phase === 'rate') return growthRate();
    const all = CG.INV.concat(CG.INV_LANG);
    const toggle = id => { const n = P.sel.indexOf(id); if (n >= 0) P.sel.splice(n, 1); else if (P.sel.length < GMAX) P.sel.push(id); else { toast(`最多 ${GMAX} 個，先取消一個再選`); return false; } save(); return true; };
    view(`<div class="row"><span class="grow sec" style="margin:0">職能成長</span></div>
      <h2 class="serif" style="font-size:28px">最想提升的 1–${GMAX} 個</h2>
      <p class="muted small" style="margin:2px 0 0">不用管現在好不好，選你接下來最想加強的。</p>
      ${CG.INV_GROUPS.map(([k, n, bg]) => `<p class="groupname"><i class="bg-${bg}"></i>${n}</p><div class="grid jgrid">${all.filter(c => c.g === k).map(c => { const o = P.sel.includes(c.id); return `
        <div class="jtile ${o ? 'on' : ''}"><button class="jt-main" data-t="${c.id}" aria-pressed="${o}"><b>${e(c.title)}${c.extra ? '<span class="newtag">新增</span>' : ''}</b><span>${e(c.desc[0])}</span></button>
          <button class="jt-info" data-info="${c.id}" aria-label="${e(c.title)}的詳細內容">詳細</button></div>`; }).join('')}</div>`).join('')}`,
      `<span class="count grow">已選 <b>${P.sel.length}</b> / 1–${GMAX}</span><button class="btn solid" id="fin" ${P.sel.length ? '' : 'disabled'}>下一步</button>`);
    on('[data-t]', el => { if (toggle(+el.dataset.t)) keepScroll(growth); });
    on('[data-info]', el => {
      const c = CG.INV_BY[+el.dataset.info], on_ = P.sel.includes(c.id);
      const s = sheet(`<h3>${e(c.title)}</h3>${invInfoHTML(c)}<button class="btn ${on_ ? 'white' : 'solid'} block mt" id="tg">${on_ ? '取消選擇' : '想提升'}</button>`);
      s.querySelector('#tg').onclick = () => { if (toggle(c.id)) { close(); keepScroll(growth); } };
    });
    document.getElementById('fin').onclick = () => { P.phase = 'rate'; save(); growth(); };
  }
  function growthRate() {
    const P = S.prog, ok = P.sel.every(id => P.lv[id]);
    view(`${backBtn()}<h2 class="serif" style="font-size:28px">有多想提升？</h2>
      <p class="muted small" style="margin:2px 0 0">也可以寫下想怎麼做、需要什麼支持（可不填）。</p>
      <div class="stack mt">${P.sel.map(id => { const c = CG.INV_BY[id], v = P.lv[id] || 0; return `
        <section class="gcard"><b class="serif" style="font-size:20px">${e(c.title)}</b>
          <div class="lvl" role="group" aria-label="${e(c.title)}想提升的程度">${[1, 2, 3, 4, 5].map(k => `<button class="${k <= v ? 'fill' : ''} ${k === v ? 'on' : ''}" data-lv="${id}" data-v="${k}" aria-label="${CG.GROW_LV[k]}"><i></i><span>${CG.GROW_LV[k]}</span></button>`).join('')}</div>
          ${c.id === CG.INV_LANG.id ? `<div class="langbox"><label class="lab" for="lg">哪一種語言？</label><input class="field" id="lg" value="${e(P.lang.name)}" placeholder="例如：英文、日文">
            <p class="lab" style="margin-top:12px">想加強哪些？</p><div class="row wrap">${CG.LANG_SKILLS.map(k => `<button class="opt ${P.lang.skills.includes(k) ? 'on' : ''}" data-sk="${k}">${k}</button>`).join('')}</div></div>` : ''}
          <textarea class="field" data-note="${id}" placeholder="想怎麼提升、需要什麼支持？" style="margin-top:12px;min-height:72px">${e(P.note[id] || '')}</textarea></section>`; }).join('')}</div>`,
      `<span class="grow"></span><button class="btn solid" id="fin" ${ok ? '' : 'disabled'}>完成</button>`);
    const keep = () => { document.querySelectorAll('[data-note]').forEach(t => { P.note[t.dataset.note] = t.value; }); const lg = document.getElementById('lg'); if (lg) P.lang.name = lg.value; save(); };
    document.querySelectorAll('textarea, #lg').forEach(t => t.addEventListener('input', keep));
    on('[data-lv]', el => { keep(); P.lv[el.dataset.lv] = +el.dataset.v; save(); keepScroll(growthRate); });
    on('[data-sk]', el => { keep(); const k = el.dataset.sk, n = P.lang.skills.indexOf(k); if (n >= 0) P.lang.skills.splice(n, 1); else P.lang.skills.push(k); save(); keepScroll(growthRate); });
    on('[data-back]', () => { keep(); P.phase = 'pick'; save(); growth(); });
    document.getElementById('fin').onclick = () => {
      keep();
      const items = P.sel.map(id => ({ id, lv: P.lv[id], note: (P.note[id] || '').trim() })).sort((a, b) => b.lv - a.lv);
      const d = { items };
      if (P.sel.includes(CG.INV_LANG.id)) d.lang = { name: P.lang.name.trim(), skills: CG.LANG_SKILLS.filter(k => P.lang.skills.includes(k)) };
      finish(d);
    };
  }

  /* ---------- 完成 / 結果 ---------- */
  const resultLink = async r => location.origin + location.pathname + '#r=' + await CG.pack(r);

  function done() {
    const r = S.result;
    if (!r.by) r.by = S.cs.by;
    view(`<div class="noprint donehead"><div class="done-ic">${IC.check}</div>
        <h1 class="serif center" style="font-size:30px">完成了，謝謝你</h1>
        <p class="center muted small">這是你的結果，可以存下來，也可以傳給${by()}。</p></div>
      <div class="split donesplit"><div class="split-a"><div class="frame" id="work">${CG.renderResult(r)}</div></div>
      <div class="split-b noprint">
        ${S.sent ? `<p class="sentnote small muted">${IC.check} 已傳給${by()}・${CG.fmtDate(S.sent)}</p>`
        : `<label class="lab" for="note">想對${by()}說的話（可不填）</label>
        <textarea class="field" id="note" placeholder="做的時候有什麼感覺或發現？">${e(r.note || '')}</textarea>`}
        ${privacy()}
        <div class="stack deskonly mt"><button class="btn solid block" data-sd>${IC.send}${S.sent ? '再傳一次' : '傳給' + by()}</button><button class="btn white block" data-sv>${IC.save}存下來</button></div>
        <p class="center"><button class="linkbtn" id="redo">重新做一次</button></p>
      </div></div>`,
      `<button class="btn white" data-sv>${IC.save}存下來</button><button class="btn solid grow" data-sd>${IC.send}${S.sent ? '再傳一次' : '傳給' + by()}</button>`);
    document.body.classList.add('has-desk-cta');
    const keepNote = () => { const n = document.getElementById('note'); if (n) { r.note = n.value.trim(); save(); } };
    const n = document.getElementById('note'); if (n) n.addEventListener('input', keepNote);
    on('[data-sv]', () => { keepNote(); saveSheet(r); });
    on('[data-sd]', () => { keepNote(); sendSheet(r); });
    document.getElementById('redo').onclick = async () => {
      if (!await CG.ask('要重新做一次嗎？', '目前的結果會被取代。', '重新做')) return;
      S.result = null; S.sent = null; S.prog = initProg(S.cs.t); save(); run();
    };
  }

  function sheet(html) {
    close();
    const s = document.createElement('div'); s.id = 'sh';
    s.innerHTML = `<button class="scrim" aria-label="關閉"></button><div class="sheet" role="dialog">${html}</div>`;
    document.body.appendChild(s); s.querySelector('.scrim').onclick = close;
    return s;
  }
  const close = () => { const s = document.getElementById('sh'); if (s) s.remove(); };

  async function copy(txt) {
    try { await navigator.clipboard.writeText(txt); toast('已複製'); }
    catch (x) { toast('無法自動複製，請長按連結複製'); }
  }

  // 用 Teams 私訊傳回結果（連結裡就是結果，不經過任何伺服器）
  async function sendSheet(r) {
    const link = await resultLink(r), T = CG.TOOLS[r.t], to = CG.SITE.teams;
    const msg = `${byRaw()}，這是我的「${T.name}」結果：\n${link}`;
    const teams = to ? `https://teams.microsoft.com/l/chat/0/0?users=${encodeURIComponent(to)}&message=${encodeURIComponent(msg)}` : '';
    const s = sheet(`<h3>傳給${by()}</h3><p class="muted small">複製下面的訊息，在 Teams 私訊貼給${by()}就好。</p>
      <div class="stack mt"><button class="btn solid block" id="cm">複製訊息</button>
      ${teams ? `<a class="btn white block" href="${e(teams)}" target="_blank" rel="noopener">開啟 Teams 私訊</a>` : ''}</div>
      <p class="tiny muted mt">連結裡就是你的結果，請只傳給${by()}。</p>`);
    const mark = () => { S.sent = Date.now(); save(); setTimeout(done, 400); };
    s.querySelector('#cm').onclick = () => { copy(msg); mark(); };
    const a = s.querySelector('a.btn'); if (a) a.addEventListener('click', mark);
  }

  function saveSheet(r) {
    const s = sheet(`<h3>存下來</h3><div class="stack">
      <button class="btn solid block" id="img">存成圖片</button>
      <button class="btn white block" id="pdf">存成 PDF</button>
      <button class="btn white block" id="lk">複製結果連結</button></div>
      <p class="tiny muted mt">這台裝置也會自動保留，之後打開同一個連結就看得到。</p>`);
    s.querySelector('#pdf').onclick = () => { close(); setTimeout(() => window.print(), 200); };
    s.querySelector('#lk').onclick = async () => copy(await resultLink(r));
    s.querySelector('#img').onclick = async ev => {
      const b = ev.currentTarget; b.innerHTML = '<span class="spin"></span>'; b.disabled = true;
      try { await saveImage(r); close(); } catch (x) { b.textContent = '存成圖片'; b.disabled = false; toast('圖片沒有存成功，可以改用 PDF'); }
    };
  }

  function loadScript(src) {
    return new Promise((res, rej) => { if (window.html2canvas) return res(); const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
  }
  async function saveImage(r) {
    await loadScript('https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js');
    await document.fonts.ready;
    const canvas = await window.html2canvas(document.getElementById('work'), { scale: 2, backgroundColor: '#FFFDF8', useCORS: true });
    const name = `${CG.SITE.title}-${CG.TOOLS[r.t].name}-${CG.fmtDate(r.at).replace(/\//g, '')}.png`;
    const blob = await new Promise(res => canvas.toBlob(res, 'image/png'));
    const file = new File([blob], name, { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [file] }) && /iPhone|iPad|Android/i.test(navigator.userAgent)) {
      try { await navigator.share({ files: [file] }); return; } catch (x) { if (x.name === 'AbortError') return; }
    }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }

  /* 結果連結（唯讀） */
  function showShared(r) {
    S = { cs: { id: r.id, t: r.t, n: r.n, by: r.by }, result: r };
    // 只有用過管理頁的這台電腦（Ruby）會看到「存進 1-1 資料夾」
    let mine = false; try { mine = localStorage.getItem('rp-team-admin-device') === '1'; } catch (x) {}
    const toAdmin = 'admin/' + location.hash;
    view(`<p class="sec">${e(CG.SITE.title)}</p><div class="sharedwrap"><div class="frame" id="work">${CG.renderResult(r)}</div></div>`,
      `${mine ? `<a class="btn solid grow" href="${e(toAdmin)}">存進 1-1 資料夾</a>` : ''}<button class="btn white grow" id="sv">${IC.save}存下來</button>`);
    document.getElementById('sv').onclick = () => saveSheet(r);
  }

  // 同一個分頁打開另一條連結時（只換了 # 後面），重新載入對應畫面
  window.addEventListener('hashchange', () => { close(); S = null; document.body.classList.remove('has-desk-cta'); start(); });
  start();
})();
