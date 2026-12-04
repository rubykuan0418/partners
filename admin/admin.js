/* Ruby 重要的小夥伴 — 管理頁（資料只存在這個瀏覽器；不連任何雲端，和「生涯探索」個案資料完全分開） */
(function () {
  const CG = window.CG, e = CG.esc, $app = document.getElementById('app');
  const KEY = 'rp-team-admin-v1'; // 和個案版（cg-counselor-v1）不同的儲存位置
  const IC = {
    back: '<svg class="ic" viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>',
    next: '<svg class="ic" viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg>',
    plus: '<svg class="ic" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
    gear: '<svg class="ic" viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M12 3v2m0 14v2m9-9h-2M5 12H3m15.4-6.4L17 7M7 17l-1.4 1.4m12.8 0L17 17M7 7 5.6 5.6"/></svg>'
  };
  const SITE_DEF = location.origin + location.pathname.replace(/admin\/(index\.html)?$/, '');
  const DEF = { settings: { name: CG.SITE.name, site: SITE_DEF }, people: [] };
  let D;
  try { D = JSON.parse(localStorage.getItem(KEY)) || structuredClone(DEF); } catch (x) { D = structuredClone(DEF); }
  D.settings = Object.assign({}, DEF.settings, D.settings);
  D.people = D.people || [];
  const save = () => { D.updated = Date.now(); try { localStorage.setItem(KEY, JSON.stringify(D)); } catch (x) { toast('瀏覽器無法儲存，請先備份資料'); } };

  let sel = null, item = null;
  const mq = window.matchMedia('(min-width: 900px)'), wide = () => mq.matches;
  mq.addEventListener('change', () => render());

  const toast = msg => { const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; document.body.appendChild(t); setTimeout(() => t.remove(), 2400); };
  const on = (q, fn) => document.querySelectorAll(q).forEach(el => el.addEventListener('click', ev => fn(el, ev)));
  const sheet = html => { close(); const s = document.createElement('div'); s.id = 'sh';
    s.innerHTML = `<button class="scrim" aria-label="關閉"></button><div class="sheet" role="dialog">${html}</div>`;
    document.body.appendChild(s); s.querySelector('.scrim').onclick = close; return s; };
  const close = () => { const s = document.getElementById('sh'); if (s) s.remove(); };
  const copy = async txt => { try { await navigator.clipboard.writeText(txt); toast('已複製'); } catch (x) { toast('無法自動複製，請手動選取'); } };
  const stamp = () => { const d = new Date(); return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`; };
  const dl = (name, text, type) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); };
  const safe = s => String(s || '').replace(/[^\p{L}\p{N} ._-]/gu, '').trim() || '同仁';

  const find = code => D.people.find(p => p.code === code);
  const who = p => p.name || p.code;
  const newOnes = p => p.items.filter(i => i.result && !i.seen).length;
  const lastAt = p => Math.max(p.created || 0, ...p.items.map(i => (i.result && i.result.at) || i.at || 0));
  const go = (code, it = null) => { sel = code; item = it; render(); window.scrollTo(0, 0); };
  const siteBase = () => { let s = D.settings.site.trim(); if (!s.endsWith('/') && !s.endsWith('.html')) s += '/'; return s; };
  // 連結只帶代號、工具、編號和稱呼（若有填）；結果傳回時也只帶這些
  const link = (p, it, self) => {
    const T = CG.TOOLS[it.t], o = { id: it.id, cn: p.code, t: it.t };
    if (p.nick) o.n = p.nick;
    if (it.m && it.m.trim() !== T.msg.trim()) o.m = it.m;
    if (self) o.self = 1;
    if (!o.m && !o.self) return siteBase() + '#k=' + [o.t, o.cn, o.id, '', o.n || ''].map(x => encodeURIComponent(x).replace(/\./g, '%2E')).join('.');
    return siteBase() + '#c=' + CG.encode(o);
  };

  /* ---------- 版面 ---------- */
  function render() {
    if (sel && !find(sel)) { sel = null; item = null; }
    const p = sel && find(sel);
    if (p && item && !item.seen) { item.seen = true; save(); }
    let main, bottom = '';
    if (wide()) {
      const right = !p ? `<div class="pane-empty"><p class="serif" style="font-size:24px">選一位夥伴</p><p class="muted small">或按「新增夥伴」開始。</p></div>`
        : item ? resultHTML(p, item) : detailHTML(p);
      main = `<div class="panes"><aside class="pane-l">${listHTML()}</aside><section class="pane-r">${right}</section></div>`;
    } else if (p && item) main = resultHTML(p, item);
    else if (p) { main = detailHTML(p); bottom = `<button class="btn solid block" data-assign>${IC.plus}指派工具</button>`; }
    else { main = listHTML(); bottom = `<button class="btn solid block" data-add>${IC.plus}新增夥伴</button>`; }
    $app.innerHTML = `<main class="screen ${wide() ? 'wide' : ''}">${main}</main>${bottom ? `<div class="bottom"><div class="bottom-in">${bottom}</div></div>` : ''}`;
    bind();
  }

  function listHTML() {
    const ps = D.people.slice().sort((a, b) => (newOnes(b) > 0) - (newOnes(a) > 0) || who(a).localeCompare(who(b)));
    const stale = D.people.length && (!D.backupAt || Date.now() - D.backupAt > 14 * 864e5);
    return `<div class="row"><div class="grow"><p class="sec" style="margin:0">1-1 ・ 管理頁</p>
        <h1 class="serif" style="font-size:32px">${e(CG.SITE.title)}</h1></div>
        <button class="back" data-set aria-label="設定" style="margin:0">${IC.gear}</button></div>${CG.FLOURISH}
      <div class="row wrap" style="margin-top:12px">
        ${wide() ? `<button class="btn solid" data-add>${IC.plus}新增夥伴</button>` : ''}
        <button class="btn white" data-imp>貼上結果連結</button></div>
      <div class="mt">${ps.length ? ps.map(p => {
        const done = p.items.filter(i => i.result).length, wait = p.items.length - done;
        return `<button class="listrow ${p.code === sel ? 'cur' : ''}" data-c="${e(p.code)}"><span class="caseav serif">${e([...who(p)][0] || '?')}</span>
          <span class="grow"><b>${e(who(p))}</b><br><span class="tiny muted">${p.items.length ? `完成 ${done}${wait ? `・等待 ${wait}` : ''}` : '尚未指派'}</span></span>
          ${newOnes(p) ? '<span class="chip bg-sage">新結果</span>' : ''}${IC.next}</button>`; }).join('')
        : `<div class="card center" style="padding:30px">還沒有夥伴</div>`}</div>
      ${stale ? `<p class="center small mt backupnote">${D.backupAt ? '超過兩週沒備份了' : '還沒備份過'}，記得存一份到公司 OneDrive</p>` : ''}
      <p class="center mt"><button class="linkbtn" data-bk>備份與還原</button></p>`;
  }

  function detailHTML(p) {
    const items = p.items.slice().sort((a, b) => b.at - a.at), done = items.filter(i => i.result);
    return `${wide() ? '' : `<button class="back" data-home>${IC.back}${e(CG.SITE.title)}</button>`}
      <div class="row"><div class="grow"><h1 class="serif" style="font-size:32px">${e(who(p))}</h1></div>
        <button class="linkbtn" data-edit>編輯</button>${wide() ? `<button class="btn solid" data-assign>${IC.plus}指派工具</button>` : ''}</div>
      ${p.note ? `<p class="quote" style="margin-top:10px">${e(p.note)}</p>` : ''}
      ${done.length ? `<div class="row wrap mt"><button class="btn white" data-md>下載 1-1 紀錄</button></div>` : ''}
      <p class="sec mt">指派紀錄</p>
      ${items.length ? `<div class="itemgrid">${items.map(it => { const T = CG.TOOLS[it.t]; return `
        <button class="listrow" data-i="${e(it.id)}"><i class="dot bg-${T.color}"></i>
          <span class="grow"><b>${T.name}</b><br><span class="tiny muted">${it.result ? '完成 ' + CG.fmtDate(it.result.at) : '指派 ' + CG.fmtDate(it.at)}</span></span>
          <span class="chip ${it.result ? (it.seen ? 'bg-sage' : 'bg-butter') : 'white'}">${it.result ? (it.seen ? '已完成' : '新結果') : '等待中'}</span></button>`; }).join('')}</div>`
        : '<div class="card center" style="padding:26px">還沒有指派工具</div>'}`;
  }

  function resultHTML(p, it) {
    const r = it.result;
    return `<button class="back" data-detail>${IC.back}${e(who(p))}</button>
      <div class="resplit wide1"><div><div class="frame">${CG.renderResult(Object.assign({}, r, { n: who(p) }))}</div>${CG.CREDIT[r.t] ? `<p class="credit">${e(CG.CREDIT[r.t])}</p>` : ''}</div>
      <div>${r.ok ? `<p class="tiny muted" style="margin:0 0 12px">✓ ${CG.fmtDate(r.ok)} 看過說明，自願參加</p>` : ''}<p class="sec">文字摘要</p><p class="quote small">${e(CG.summary(r.t, r.d))}</p>
      ${r.note ? `<p class="sec mt">想說的話</p><p class="quote small">${e(r.note)}</p>` : ''}
      <div class="row wrap mt noprint"><button class="btn solid" data-md1>下載 1-1 紀錄</button><button class="btn white" data-cs>複製摘要</button><button class="btn white" data-pr>列印 / PDF</button></div>
      <p class="tiny muted mt">下載的檔案放進「1-1 教練／牌卡紀錄」，準備 1-1 時就讀得到。</p>
      <p class="mt noprint"><button class="linkbtn" data-delr style="color:var(--accent)">刪除這筆結果</button></p></div></div>`;
  }

  const mdName = (p, extra) => `${safe(who(p))}-${extra}-${stamp()}.md`;
  function bind() {
    const p = sel && find(sel);
    on('[data-c]', el => go(el.dataset.c));
    on('[data-add]', () => edit());
    on('[data-imp]', importSheet);
    on('[data-set]', settings);
    on('[data-bk]', backup);
    on('[data-home]', () => go(null));
    on('[data-detail]', () => go(sel));
    if (!p) return;
    on('[data-edit]', () => edit(p));
    on('[data-assign]', () => assign(p));
    on('[data-i]', el => { const it = p.items.find(i => i.id === el.dataset.i); it.result ? go(p.code, it) : linkSheet(p, it); });
    on('[data-md]', () => {
      const rs = p.items.filter(i => i.result).sort((a, b) => a.result.at - b.result.at);
      dl(mdName(p, '牌卡紀錄'), rs.map(i => CG.toMarkdown(who(p), i.result)).join('\n\n'), 'text/markdown;charset=utf-8');
    });
    if (item) {
      const r = item.result;
      on('[data-md1]', () => dl(mdName(p, CG.TOOLS[r.t].name), CG.toMarkdown(who(p), r), 'text/markdown;charset=utf-8'));
      on('[data-cs]', () => copy(`${who(p)} ${CG.TOOLS[r.t].name}（${CG.fmtDate(r.at)}）\n${CG.summary(r.t, r.d)}${r.note ? '\n想說的話：' + r.note : ''}`));
      on('[data-pr]', () => window.print());
      on('[data-delr]', async () => { if (await CG.ask('刪除這筆結果？', '同仁想撤回時也用這個。', '刪除')) { delete item.result; item.seen = false; save(); go(p.code); } });
    }
  }

  /* ---------- 夥伴 ---------- */
  const nextCode = () => { let n = D.people.length + 1; while (find('T' + String(n).padStart(2, '0'))) n++; return 'T' + String(n).padStart(2, '0'); };
  function edit(p) {
    const s = sheet(`<h3>${p ? '編輯夥伴' : '新增夥伴'}</h3>
      <label class="lab" for="nm">名字（只在這頁看得到）</label><input class="field" id="nm" value="${e(p ? p.name : '')}" placeholder="例如 Chin Li">
      <label class="lab mt" for="nk">同仁看到的稱呼（可不填）</label><input class="field" id="nk" value="${e(p && p.nick || '')}" placeholder="例如 Chin">
      <p class="tiny muted" style="margin:4px 0 0">稱呼會放在連結裡；不填就只用代號。</p>
      <label class="lab mt" for="nt">備註（只有你看得到）</label><textarea class="field" id="nt">${e(p ? p.note : '')}</textarea>
      <button class="btn solid block mt" id="ok">儲存</button>
      ${p ? '<p class="center"><button class="linkbtn" id="del" style="color:var(--accent)">刪除這位夥伴的資料</button></p>' : ''}`);
    s.querySelector('#ok').onclick = () => {
      const name = s.querySelector('#nm').value.trim(), nick = s.querySelector('#nk').value.trim(), note = s.querySelector('#nt').value.trim();
      if (!name) return toast('請填名字');
      if (p) Object.assign(p, { name, nick, note });
      else { p = { code: nextCode(), name, nick, note, created: Date.now(), items: [] }; D.people.push(p); }
      save(); close(); go(p.code);
    };
    const del = s.querySelector('#del');
    if (del) del.onclick = async () => {
      if (await CG.ask(`刪除 ${who(p)} 的資料？`, '所有指派和結果都會一起刪除，無法復原。', '刪除')) { D.people = D.people.filter(x => x !== p); save(); close(); go(null); }
    };
  }

  function assign(p) {
    let t = Object.keys(CG.TOOLS)[0];
    const s = sheet(`<h3>指派工具給 ${e(who(p))}</h3>
      <div class="grid g2">${Object.entries(CG.TOOLS).map(([k, T]) => `<button class="tile bg-${T.color} ${k === t ? 'on' : ''}" data-t="${k}"><b>${T.name}</b><span>${T.sub}</span></button>`).join('')}</div>
      <label class="lab mt" for="mm">給同仁的話</label><textarea class="field" id="mm" style="min-height:120px">${e(CG.TOOLS[t].msg)}</textarea>
      <button class="btn solid block mt" id="ok">產生連結</button>`);
    s.querySelectorAll('[data-t]').forEach(b => b.onclick = () => {
      const mm = s.querySelector('#mm'); if (mm.value === CG.TOOLS[t].msg) mm.value = CG.TOOLS[b.dataset.t].msg;
      t = b.dataset.t; s.querySelectorAll('[data-t]').forEach(x => x.classList.toggle('on', x === b));
    });
    s.querySelector('#ok').onclick = () => {
      const it = { id: CG.rid(), t, m: s.querySelector('#mm').value.trim(), at: Date.now() };
      p.items.push(it); save(); go(p.code); linkSheet(p, it);
    };
  }

  function linkSheet(p, it) {
    const u = link(p, it), T = CG.TOOLS[it.t];
    const msg = `${p.nick ? p.nick + '，' : ''}想邀請你試試「${T.name}」，大約 ${T.min} 分鐘，我們 1-1 時一起聊。完全自願，不用於考核，不想做也沒關係：\n${u}`;
    const s = sheet(`<h3>${T.name}的連結</h3>
      <p class="tiny muted linkbox">${e(u)}</p>
      <div class="stack mt"><button class="btn solid block" id="cm">複製訊息（貼到 Teams 私訊）</button>
        <button class="btn white block" id="cl">只複製連結</button>
        <button class="btn white block" id="self">1-1 現場一起做（由我打開）</button>
        <a class="btn white block" href="${e(u)}" target="_blank" rel="noopener">預覽同仁畫面</a></div>
      <p class="center"><button class="linkbtn" id="del" style="color:var(--accent)">刪除這筆指派</button></p>`);
    s.querySelector('#cm').onclick = () => copy(msg);
    s.querySelector('#cl').onclick = () => copy(u);
    s.querySelector('#self').onclick = () => { const w = window.open(link(p, it, true), '_blank'); if (!w) toast('瀏覽器擋住了新分頁，請允許彈出視窗'); close(); };
    s.querySelector('#del').onclick = async () => { if (await CG.ask('刪除這筆指派？', '', '刪除')) { p.items = p.items.filter(x => x !== it); save(); close(); go(p.code); } };
  }

  /* ---------- 匯入結果 ---------- */
  function addResult(r) {
    if (!r || !r.t || !CG.TOOLS[r.t]) return 'bad';
    const p = (r.id && D.people.find(x => x.items.some(i => i.id === r.id))) || find(r.cn);
    if (!p) return 'unknown'; // 只收這頁指派出去的結果，不會自動建立陌生的人
    let it = p.items.find(i => i.id === r.id);
    if (!it) { it = { id: r.id || CG.rid(), t: r.t, m: '', at: r.at }; p.items.push(it); }
    if (it.result && it.result.at >= r.at && (it.result.note || '') === (r.note || '')) return 'same';
    it.result = r; it.seen = false; return 'new';
  }
  window.addEventListener('message', ev => {
    const m = ev.data; if (!m || m.type !== 'rp-result' || !m.r) return;
    if (addResult(m.r) === 'new') { save(); render(); toast('已存進紀錄'); }
  });
  function importSheet() {
    const s = sheet(`<h3>貼上結果連結</h3><p class="muted small">同仁用 Teams 傳來的連結，可一次貼多個。</p>
      <textarea class="field" id="tx" placeholder="https://…#r=…"></textarea><button class="btn solid block mt" id="ok">匯入</button>`);
    s.querySelector('#ok').onclick = async () => {
      const rs = (await Promise.all((s.querySelector('#tx').value.match(CG.LINK_RE) || []).map(m => CG.unpack(m.replace(/^[?&#]r=/, ''))))).filter(Boolean);
      if (!rs.length) return toast('沒有找到結果連結');
      const res = rs.map(addResult), n = res.filter(x => x === 'new').length, u = res.filter(x => x === 'unknown').length;
      save(); close(); render();
      toast(u ? `有 ${u} 筆不是從這頁指派的，沒有匯入` : n ? `匯入 ${n} 筆新結果` : '這些結果都已經有了');
    };
  }

  /* ---------- 設定 / 備份 ---------- */
  function settings() {
    const st = D.settings;
    const s = sheet(`<h3>設定</h3>
      <label class="lab" for="nm">你的稱呼（同仁會看到）</label><input class="field" id="nm" value="${e(st.name)}">
      <label class="lab mt" for="si">同仁網站網址</label><input class="field" id="si" value="${e(st.site)}">
      <button class="btn solid block mt" id="ok">儲存</button>`);
    s.querySelector('#ok').onclick = () => {
      Object.assign(st, { name: s.querySelector('#nm').value.trim() || CG.SITE.name, site: s.querySelector('#si').value.trim() || DEF.settings.site });
      save(); close(); render(); toast('已儲存');
    };
  }
  function backup() {
    const s = sheet(`<h3>備份與還原</h3><p class="muted small">資料只存在這個瀏覽器。請把備份檔存到公司 OneDrive，不要放私人雲端。</p>
      <div class="stack"><button class="btn solid block" id="ex">下載備份檔</button>
      <label class="btn white block" for="fi">從備份檔還原</label><input type="file" id="fi" accept=".json,application/json" hidden></div>`);
    s.querySelector('#ex').onclick = () => { D.backupAt = Date.now(); save(); dl(`小夥伴備份-${stamp()}.json`, JSON.stringify(Object.assign({ type: 'rp-team' }, D), null, 1), 'application/json'); close(); render(); };
    s.querySelector('#fi').onchange = async ev => {
      try {
        const j = JSON.parse(await ev.target.files[0].text());
        if (j.type !== 'rp-team' || !Array.isArray(j.people)) throw 0; // 個案版的備份檔不能還原到這裡
        if (!await CG.ask('用備份檔取代目前資料？', '目前的資料會被取代。', '還原')) return;
        delete j.type; D = j; D.settings = Object.assign({}, DEF.settings, D.settings); save(); close(); go(null); toast('已還原');
      } catch (x) { toast('這不是「Ruby 重要的小夥伴」的備份檔'); }
    };
  }

  render();
})();
