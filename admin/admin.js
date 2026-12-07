/* Ruby 重要的小夥伴 — 管理頁
   資料的正本是 Ruby 電腦上的「1-1」資料夾（公司 Dropbox）：
   - <名字>.md：每位夥伴的 1-1 成長紀錄（夥伴清單就是這些檔案）
   - 牌卡紀錄/：工具結果的 .md
   - _網站資料（勿手動修改）.json：指派紀錄、稱呼與原始結果
   網站不連任何雲端，只透過 Chrome 的資料夾存取權讀寫這個資料夾；和「生涯探索」個案資料完全分開。 */
(function () {
  const CG = window.CG, e = CG.esc, $app = document.getElementById('app');
  const META_FILE = '_網站資料（勿手動修改）.json', CARD_DIR = '牌卡紀錄', SKIP = ['說明.md'];
  const OLD_KEY = 'rp-team-admin-v1'; // 第一版存在瀏覽器裡的資料，連結資料夾時搬過來
  const IC = {
    back: '<svg class="ic" viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>',
    next: '<svg class="ic" viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg>',
    plus: '<svg class="ic" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
    gear: '<svg class="ic" viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M12 3v2m0 14v2m9-9h-2M5 12H3m15.4-6.4L17 7M7 17l-1.4 1.4m12.8 0L17 17M7 7 5.6 5.6"/></svg>',
    folder: '<svg class="ic" viewBox="0 0 24 24"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>',
    sync: '<svg class="ic" viewBox="0 0 24 24"><path d="M20 11a8 8 0 0 0-14.3-4.9L4 8m0-4v4h4M4 13a8 8 0 0 0 14.3 4.9L20 16m0 4v-4h-4"/></svg>'
  };
  const SITE_DEF = location.origin + location.pathname.replace(/admin\/(index\.html)?$/, '');

  let dir = null, M = null, FILES = {}, sel = null, item = null, showAway = false;
  const mq = window.matchMedia('(min-width: 900px)'), wide = () => mq.matches;
  mq.addEventListener('change', () => dir && render());

  const toast = msg => { const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; document.body.appendChild(t); setTimeout(() => t.remove(), 2600); };
  const undoToast = (msg, undo) => { const t = document.createElement('div'); t.className = 'toast';
    t.innerHTML = `<span>${e(msg)}</span><button class="linkbtn toast-undo">復原</button>`; document.body.appendChild(t);
    t.querySelector('button').onclick = () => { t.remove(); undo(); }; setTimeout(() => t.remove(), 6000); };
  const on = (q, fn) => document.querySelectorAll(q).forEach(el => el.addEventListener('click', ev => fn(el, ev)));
  const sheet = html => { close(); const s = document.createElement('div'); s.id = 'sh';
    s.innerHTML = `<button class="scrim" aria-label="關閉"></button><div class="sheet" role="dialog">${html}</div>`;
    document.body.appendChild(s); s.querySelector('.scrim').onclick = close; return s; };
  const close = () => { const s = document.getElementById('sh'); if (s) s.remove(); };
  const copy = async txt => { try { await navigator.clipboard.writeText(txt); toast('已複製'); } catch (x) { toast('無法自動複製，請手動選取'); } };
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const ymd = ts => { const d = new Date(ts); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

  /* ---------- 資料夾存取（記住資料夾，下次只要按一下允許） ---------- */
  const idb = (mode, fn) => new Promise((res, rej) => {
    const r = indexedDB.open('rp-team', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('kv');
    r.onsuccess = () => { try { const tx = r.result.transaction('kv', mode), q = fn(tx.objectStore('kv')); tx.oncomplete = () => res(q && q.result); tx.onerror = () => rej(tx.error); } catch (x) { rej(x); } };
    r.onerror = () => rej(r.error);
  });
  const getSaved = () => idb('readonly', s => s.get('dir')).catch(() => null);
  const setSaved = h => idb('readwrite', s => s.put(h, 'dir')).catch(() => {});

  async function readText(name, sub) {
    try { const d = sub ? await dir.getDirectoryHandle(sub) : dir; return await (await (await d.getFileHandle(name)).getFile()).text(); } catch (x) { return null; }
  }
  async function writeText(name, text, sub) {
    const d = sub ? await dir.getDirectoryHandle(sub, { create: true }) : dir;
    const w = await (await d.getFileHandle(name, { create: true })).createWritable(); await w.write(text); await w.close();
  }
  async function removeFile(name, sub) { try { const d = sub ? await dir.getDirectoryHandle(sub) : dir; await d.removeEntry(name); } catch (x) {} }
  const saveMeta = () => writeText(META_FILE, JSON.stringify(M, null, 1));

  async function loadAll() {
    FILES = {};
    for await (const [name, h] of dir.entries()) {
      if (h.kind === 'file' && name.endsWith('.md') && !SKIP.includes(name) && !name.startsWith('_')) FILES[name.slice(0, -3)] = await (await h.getFile()).text();
    }
    try { M = JSON.parse(await readText(META_FILE) || 'null'); } catch (x) { M = null; }
    let dirty = false;
    if (!M) { M = { v: 1, settings: { name: CG.SITE.name, site: SITE_DEF }, people: {} }; dirty = true; }
    M.settings = Object.assign({ name: CG.SITE.name, site: SITE_DEF }, M.settings);
    // 第一版存在瀏覽器裡的夥伴（代號、稱呼、指派）搬進來；名字只寫名的（例如「Gina」）對到「Gina Lu」
    let old = null; try { old = JSON.parse(localStorage.getItem(OLD_KEY)); } catch (x) {}
    if (old && Array.isArray(old.people) && !M.migrated) {
      old.people.forEach(p => {
        const f = Object.keys(FILES).find(n => n === p.name) || Object.keys(FILES).find(n => n.split(' ')[0] === p.name);
        if (f && !M.people[f]) M.people[f] = { code: p.code, nick: p.nick || '', items: p.items || [] };
      });
      M.migrated = Date.now(); dirty = true;
    }
    const codes = new Set(Object.values(M.people).map(p => p.code));
    Object.keys(FILES).sort().forEach(n => {
      if (M.people[n]) return;
      let k = 1; while (codes.has('T' + String(k).padStart(2, '0'))) k++;
      const code = 'T' + String(k).padStart(2, '0'); codes.add(code);
      M.people[n] = { code, nick: n.split(' ')[0], items: [] }; dirty = true;
    });
    if (dirty) await saveMeta();
  }

  async function connect(pick) {
    try {
      let h = pick ? null : await getSaved();
      if (!h) { h = await window.showDirectoryPicker({ id: 'rp-1on1', mode: 'readwrite' }); await setSaved(h); }
      if ((await h.requestPermission({ mode: 'readwrite' })) !== 'granted') return toast('需要允許讀寫資料夾才能使用');
      dir = h; await loadAll(); render();
    } catch (x) { if (x.name !== 'AbortError') toast('沒有連上資料夾：' + (x.message || x.name)); }
  }
  async function boot() {
    if (!window.showDirectoryPicker) return gate('nosupport');
    const h = await getSaved();
    if (h && (await h.queryPermission({ mode: 'readwrite' })) === 'granted') { dir = h; await loadAll(); return render(); }
    gate(h ? 'again' : 'first', h && h.name);
  }
  function gate(kind, name) {
    $app.innerHTML = `<main class="screen"><section class="landing team-home"><p class="sec">1-1 ・ 管理頁</p>
      <h1 class="serif land-h">${e(CG.SITE.title)}</h1>${CG.FLOURISH}
      ${kind === 'nosupport' ? `<p class="mt">請用電腦版 Chrome 打開這一頁。</p>`
        : `<p class="muted small mt">${kind === 'again' ? `接續上次的「${e(name)}」資料夾。` : '選電腦上的「1-1」資料夾，紀錄都會直接存在那裡。'}</p>
        <div class="row wrap mt">${kind === 'again' ? `<button class="btn solid" id="again">${IC.folder}繼續使用</button><button class="btn white" id="pick">換資料夾</button>`
          : `<button class="btn solid" id="pick">${IC.folder}選擇 1-1 資料夾</button>`}</div>`}
      </section></main>`;
    const a = document.getElementById('again'), p = document.getElementById('pick');
    if (a) a.onclick = () => connect(false);
    if (p) p.onclick = () => connect(true);
  }

  /* ---------- 讀 md：每段紀錄是「### 日期｜主題」開頭 ---------- */
  function records(txt) {
    const body = (txt || '').replace(/<!--[\s\S]*?-->/g, '');
    const out = []; let cur = null, inRec = false;
    body.split('\n').forEach(l => {
      if (/^##\s/.test(l)) { inRec = /^##\s*紀錄/.test(l); cur = null; }
      else if (/^#\s/.test(l)) { inRec = false; cur = null; }
      else if (inRec && /^###\s/.test(l)) { cur = { title: l.replace(/^###\s*/, '').trim(), lines: [] }; out.push(cur); }
      else if (cur && l.trim()) cur.lines.push(l);
    });
    return out;
  }
  const lastFollow = txt => { for (const r of records(txt)) { const l = r.lines.find(x => /^-\s*下次追蹤[：:]/.test(x)); if (l) { const v = l.replace(/^-\s*下次追蹤[：:]\s*/, '').trim(); if (v) return { date: r.title.split('｜')[0], v }; } } return null; };
  const inl = s => e(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/^([^：<]{1,14})：/, '<b>$1</b>：');
  const recBody = r => r.lines.map(l => /^\s*-\s/.test(l)
    ? `<p class="${/^\s{2,}-/.test(l) ? 'sub' : ''}">${inl(l.replace(/^\s*-\s*/, ''))}</p>` : `<p>${inl(l)}</p>`).join('');
  // 每筆紀錄收合成一行（日期＋主題），點開才看內容；預設只打開最新一筆
  const recHTML = (r, open) => { const [d, ...t] = r.title.split('｜');
    return `<details class="rec" ${open ? 'open' : ''}><summary><span class="rec-d">${e(d)}</span><b class="rec-t">${e(t.join('｜') || '')}</b></summary><div class="small rec-b">${recBody(r)}</div></details>`; };

  /* ---------- 這次要談：1-1／考核前準備的議題（md 的「## 這次要談」，Ruby 或 Claude 都可以更新） ----------
     格式：
       - 日期：YYYY-MM-DD HH:MM｜場合
       - 目標：一句話          （議題前的「- 名稱：內容」都是提醒，目標會放最顯眼）
       1. 議題
          - 問：「要問的話」     → 一直看得到
          - 重點：要掌握的事     → 一直看得到
          - 背景：例子、數據     → 收起來，需要時再點開
     畫面一次只打開一個議題，勾掉就自動打開下一個。 */
  const AG_RE = /## 這次要談\n[\s\S]*?(?=\n## |$)/;
  const AGK = { 問: 'ask', 先問: 'ask', 問她: 'ask', 重點: 'key', 背景: 'bg' };
  function subOf(l) {
    const m = /^([^：:「]{1,4})[：:]\s*(.*)$/.exec(l);
    if (m && AGK[m[1]]) return { k: AGK[m[1]], v: m[2] };
    return /^「/.test(l) ? { k: 'ask', v: l } : { k: 'key', v: l };
  }
  function parseLines(L) {
    let date = '', occ = ''; const notes = [], topics = [];
    L.forEach(l => {
      if (!topics.length && /^-\s/.test(l)) {
        const h = /^-\s*([^：:]{1,8})[：:]\s*(.*)$/.exec(l.trim());
        if (h && h[1] === '日期') { const [d, ...o] = h[2].split(/[｜|]/); date = d.trim(); occ = o.join('｜').trim(); return; }
        if (h) { notes.push({ k: h[1].trim(), v: h[2].trim() }); return; }
      }
      if (/^\s*[-*]\s/.test(l) && topics.length) topics[topics.length - 1].sub.push(subOf(l.replace(/^\s*[-*]\s*/, '').trim()));
      else topics.push({ t: l.replace(/^\s*(\d+[.、)]|[-*])\s*/, '').trim(), sub: [] });
    });
    return { date, occ, notes, topics };
  }
  function parseAgenda(txt) {
    const m = AG_RE.exec(txt || ''); if (!m) return null;
    const a = parseLines(m[0].replace(/<!--[\s\S]*?-->/g, '').split('\n').slice(1).filter(l => l.trim()));
    return a.topics.length || a.occ || a.notes.length ? a : null;
  }
  const KNAME = { ask: '問', key: '重點', bg: '背景' };
  const agendaText = a => a ? [...a.notes.map(x => `- ${x.k}：${x.v}`), ...a.topics.map(x => [x.t, ...x.sub.map(y => `- ${KNAME[y.k]}：${y.v}`)].join('\n'))].join('\n') : '';
  function agendaSec(date, occ, raw) {
    const a = parseLines(raw.split('\n').map(l => l.trimEnd()).filter(l => l.trim()));
    if (!a.topics.length && !a.notes.length && !occ) return '';
    return `## 這次要談\n<!-- 1-1 或考核前準備的議題；Ruby 或 Claude 更新。議題下用「- 問：」「- 重點：」「- 背景：」，畫面只常駐顯示問和重點 -->\n- 日期：${date || today()}${occ ? '｜' + occ : ''}\n`
      + a.notes.map(x => `- ${x.k}：${x.v}\n`).join('')
      + a.topics.map((x, i) => `${i + 1}. ${x.t}${x.sub.map(y => `\n   - ${KNAME[y.k]}：${y.v}`).join('')}`).join('\n') + '\n\n';
  }
  async function writeAgenda(n, sec) {
    const cur = await readText(n + '.md'); if (cur == null) return;
    let t = cur.replace(/## 這次要談\n[\s\S]*?(?:\n(?=## )|$)/, '');
    if (sec) { const k = t.search(/^## /m); t = k < 0 ? t + '\n' + sec : t.slice(0, k) + sec + t.slice(k); }
    if (t !== cur) { await writeText(n + '.md', t); FILES[n] = t; }
  }
  const AGS = {}; // 畫面上的勾選與目前打開的議題（只記在這次瀏覽，不寫進檔案）
  function agendaHTML(n) {
    const a = parseAgenda(FILES[n]);
    if (!a) return `<section class="agenda empty"><span class="tiny muted">這次要談</span><button class="linkbtn" data-ag>＋ 準備議題</button></section>`;
    const st = AGS[n] || (AGS[n] = { done: [], open: 0 });
    const goal = a.notes.find(x => x.k === '目標'), others = a.notes.filter(x => x !== goal);
    return `<section class="agenda"><div class="row"><div class="grow"><span class="tiny muted">${a.date ? e(md(a.date)) : '這次要談'}</span>${a.occ ? `<b class="ag-occ">${e(a.occ)}</b>` : ''}</div>
        <button class="linkbtn" data-ag>編輯</button></div>
      ${goal ? `<p class="ag-goal">${inl(goal.v)}</p>` : ''}
      ${others.length ? `<details class="ag-notes"><summary class="tiny muted">提醒自己</summary>${others.map(x => `<p class="tiny">${e(x.k)}：${inl(x.v)}</p>`).join('')}</details>` : ''}
      <ol class="ag-list">${a.topics.map((x, i) => { const on = st.open === i, done = st.done.includes(i);
        const bg = x.sub.filter(y => y.k === 'bg');
        return `<li class="ag-t ${on ? 'on' : ''} ${done ? 'done' : ''}">
          <div class="ag-h"><input type="checkbox" data-agck="${i}" ${done ? 'checked' : ''} aria-label="談完這一題"><button class="ag-title" data-agop="${i}"><span class="ag-n">${i + 1}</span>${inl(x.t)}</button></div>
          ${on ? `<div class="ag-b">${x.sub.filter(y => y.k !== 'bg').map(y => y.k === 'ask' ? `<p class="ag-ask">${inl(y.v)}</p>` : `<p class="ag-key">${inl(y.v)}</p>`).join('')}
            ${bg.length ? `<details class="ag-bg"><summary class="tiny muted">背景</summary><ul>${bg.map(y => `<li>${inl(y.v)}</li>`).join('')}</ul></details>` : ''}</div>` : ''}</li>`; }).join('')}</ol>
      <div class="row wrap ag-done"><button class="btn white" data-agend>談完了</button><button class="linkbtn" data-agrec>記一筆</button></div></section>`;
  }

  // 在「## 紀錄」底下（範本註解之後）插入新的一段，新的放最上面；寫入前先重讀檔案，不蓋掉別處的修改
  async function insertEntry(name, block) {
    const cur = await readText(name + '.md');
    let t = cur == null ? `# ${name}｜1-1 成長紀錄\n\n## 紀錄\n` : cur;
    const L = t.split('\n'); let i = L.findIndex(l => /^##\s*紀錄/.test(l));
    if (i < 0) { L.push('', '## 紀錄'); i = L.length - 1; }
    let j = i + 1;
    while (j < L.length && !L[j].trim()) j++;
    if (j < L.length && L[j].trim().startsWith('<!--')) { while (j < L.length && !L[j].includes('-->')) j++; j++; while (j < L.length && !L[j].trim()) j++; }
    L.splice(j, 0, ...block.trimEnd().split('\n'), '');
    // 插入點前留一個空行
    if (j > 0 && L[j - 1].trim()) L.splice(j, 0, '');
    t = L.join('\n');
    await writeText(name + '.md', t); FILES[name] = t;
  }
  async function removeEntry(name, id) {
    const cur = await readText(name + '.md'); if (cur == null) return;
    const L = cur.split('\n'), k = L.findIndex(l => l.includes(`<!-- rp:${id} -->`)); if (k < 0) return;
    let s = k; while (s > 0 && !/^###\s/.test(L[s])) s--;
    let n = k + 1; while (n < L.length && !L[n].trim()) n++;
    L.splice(s, n - s); const t = L.join('\n');
    await writeText(name + '.md', t); FILES[name] = t;
  }


  /* ---------- 職等主軸（依《ViewSonic 職級職能表》）與評等 ---------- */
  const GR = {
    P11: ['把交辦的工作做好', ['品質導向', '持續改善', '計劃與組織']],
    P12: ['獨立把自己的工作做好、判斷問題', ['品質導向', '持續改善', '計劃與組織', '問題分析與判斷']],
    P21: ['跨團隊合作，和別人一起把事做成', ['建立夥伴關係', '指導', '溝通協調']],
    P22: ['讓別人認同、願意一起往前', ['建立夥伴關係', '指導', '溝通協調', '贏得認同', '影響力']],
    P31: ['看懂市場、創造商業價值與創新', ['市場敏銳度', '拓展商業價值', '創新']],
    P32: ['經營外部合作，擴大影響', ['市場敏銳度', '拓展商業價值', '創新', '經營外部夥伴關係']],
    L11: ['開始帶人：建立關係、指導與影響', ['建立夥伴關係', '指導', '溝通協調', '贏得認同', '影響力']],
    L12: ['帶團隊：授權並領導團隊', ['建立夥伴關係', '指導', '溝通協調', '贏得認同', '影響力', '授權予責', '領導團隊']],
    L21: ['帶部門：把策略落地、發展人才', ['客戶導向', '策略執行力', '指導與發展人才', '驅動成果', '追求高標', '談判力']],
    L22: ['訂策略方向、驅動創新', ['客戶導向', '策略執行力', '指導與發展人才', '驅動成果', '追求高標', '談判力', '制定策略方向', '驅動創新']],
    L31: ['經營事業：市場、決策與組織人才', ['經營外部夥伴關係', '營運決策', '創業家精神', '市場敏銳度', '培育組織人才']],
    L32: ['帶領組織變革', ['經營外部夥伴關係', '營運決策', '創業家精神', '市場敏銳度', '培育組織人才', '變革領導']]
  };
  // VISTA 2026 新版職能（HR Playbooks › Competency）：職務職能依職務別、領導職能依 L 層級
  const FN = {
    '產品管理': ['影響力', '市場洞察', '計劃與組織', '問題分析與解決', '策略思考'],
    '設計與內容': ['有影響力的溝通', '創新', '衝突管理', '品質導向', '策略思考']
  };
  const LD = {
    1: ['培育人才', '推動團隊執行', '擁抱變革與創新', '提升團隊效能', '善用團隊資源'],
    2: ['建立成功機制', '打造人才濟濟的團隊', '整合跨功能資源', '領導變革與轉型', '優化功能績效'],
    3: ['建立組織變革能力', '建立人才梯隊', '創造組織綜效', '設計未來營運模式', '極大化組織影響力']
  };
  const parseFn = txt => { const m = /職務別：(產品管理|設計與內容)/.exec(txt || ''); return m ? m[1] : ''; };
  const ldOf = g => /^L\d/.test(g || '') ? +g[1] : 0;
  const RATINGS = ['O', 'E', 'S', 'PS', 'I', 'U'];
  const nextGrade = g => { const m = /^([A-Z])(\d)(\d)$/.exec(g || ''); if (!m) return null;
    const n = m[3] === '1' ? `${m[1]}${m[2]}2` : `${m[1]}${+m[2] + 1}1`; return GR[n] ? n : null; };
  const promoRule = g => { const lv = +g[1], sub = g[2];
    return { yrs: lv >= 3 ? 3 : 2, perf: sub === '1' && lv >= 2 ? 'O、E' : 'O、E、S' }; };
  const parseGrade = txt => { const m = /目前職等：([A-Z]\d{2})/.exec(txt || ''); return m ? m[1] : ''; };
  const parseRatings = txt => { const sec = /## 評等\n([\s\S]*?)(?:\n\n|\n(?=## )|$)/.exec(txt || ''); if (!sec) return [];
    return sec[1].split('\n').map(l => /^-\s*(\d{4})：(O|E|S|PS|I|U)(?:（(.*)）)?/.exec(l)).filter(Boolean).map(m => ({ y: m[1], r: m[2], note: m[3] || '' })); };
  const chips = (arr, hi = []) => arr.map(c => `<span class="axchip ${hi.includes(c) ? 'new' : ''}">${e(c)}</span>`).join('');

  function growHTML(n) {
    const g = parseGrade(FILES[n]), fn = parseFn(FILES[n]), rs = parseRatings(FILES[n]).slice().sort((a, b) => a.y.localeCompare(b.y));
    if (!g && !fn && !rs.length) return '';
    const ng = nextGrade(g), cur = GR[g], nx = ng && GR[ng], rule = ng && promoRule(ng), lv = ldOf(g);
    const col = (t, arr, hi) => `<div><p class="tiny muted">${t}</p><div class="row wrap">${chips(arr, hi)}</div></div>`;
    return `<section class="growbox">
      ${g || fn ? `<div class="gb-head">${g ? `<span class="tiny muted">職等</span><b class="gb-g">${e(g)}</b>${ng ? `<span class="gb-arrow">→</span><b class="gb-g next">${ng}</b><span class="tiny muted">停年 ${rule.yrs} 年・前一年績效 ${rule.perf}</span>` : ''}` : ''}${fn ? `<span class="fnchip">${e(fn)}</span>` : ''}</div>` : ''}
      ${fn || lv ? `<div class="gb-axis">
        ${lv ? col(`領導職能・L${lv}`, LD[lv]) : ''}${lv && LD[lv + 1] ? col(`下一層級・L${lv + 1}`, LD[lv + 1], LD[lv + 1]) : ''}
        ${fn ? col('職務職能', FN[fn]) : ''}</div>` : ''}
      ${cur ? `<details class="gb-old"><summary class="tiny muted">晉升門檻參考（2024 職級職能表）</summary><div class="gb-axis"><div><p class="tiny muted">目前主軸</p><p class="gb-theme">${e(cur[0])}</p><div class="row wrap">${chips(cur[1])}</div></div>
        ${nx ? `<div><p class="tiny muted">下一階核心能力</p><p class="gb-theme">${e(nx[0])}</p><div class="row wrap">${chips(nx[1], nx[1].filter(c => !cur[1].includes(c)))}</div></div>` : ''}</div></details>` : ''}
      ${rs.length ? `<div class="gb-rate"><span class="tiny muted">評等</span>${rs.map(x => `<span class="ratechip r-${x.r}" title="${e(x.note)}"><small>${x.y}</small>${x.r}</span>`).join('<span class="gb-sep">›</span>')}</div>` : ''}
    </section>`;
  }

  // 在 .md 寫「## 職等」「## 評等」兩段（coach 讀的也是這兩段）
  function gradeSec(g, d, fn) {
    if (!g && !fn) return '';
    const cur = GR[g], ng = nextGrade(g), nx = ng && GR[ng], rule = ng && promoRule(ng), lv = ldOf(g);
    let t = '## 職等\n';
    if (g) t += `- 目前職等：${g}（${d}）\n`;
    if (fn) t += `- 職務別：${fn}\n`;
    if (ng) t += `- 下一職等：${ng}｜前職等最低停年 ${rule.yrs} 年｜前一年度績效 ${rule.perf}\n`;
    t += '- 【VISTA 2026 新版職能】\n';
    if (lv) t += `- 領導職能（L${lv}）：${LD[lv].join('、')}\n` + (LD[lv + 1] ? `- 下一層級領導職能（L${lv + 1}）：${LD[lv + 1].join('、')}\n` : '');
    if (fn) t += `- 職務職能（${fn}）：${FN[fn].join('、')}\n`;
    if (!lv && !fn) t += '- 職務別未填\n';
    if (cur) t += `- 【晉升門檻參考：2024 職級職能表】\n- 目前主軸：${cur[0]}——${cur[1].join('、')}\n` + (nx ? `- 下一階核心能力：${nx[0]}——${nx[1].join('、')}（新增：${nx[1].filter(c => !cur[1].includes(c)).join('、') || '無'}）\n` : '');
    return t + '- 細節見 `_公司職等職級與晉升.md`\n\n';
  }
  async function writeGrowth(n, g, rs, fn) {
    const cur = await readText(n + '.md'); if (cur == null) return;
    const old = /目前職等：[A-Z]\d{2}（([^）]*)）/.exec(cur);
    const d = old && parseGrade(cur) === g ? old[1] : today0() + ' 更新';
    let t = cur.replace(/## 職等\n[\s\S]*?\n\n(?=## )/, '').replace(/## 評等\n[\s\S]*?\n\n(?=## )/, '');
    const rsec = rs.length ? `## 評等\n${rs.slice().sort((a, b) => b.y.localeCompare(a.y)).map(x => `- ${x.y}：${x.r}${x.note ? '（' + x.note + '）' : ''}`).join('\n')}\n\n` : '';
    const k = t.search(/^## 紀錄/m), add = gradeSec(g, d, fn) + rsec;
    t = k < 0 ? t + '\n' + add : t.slice(0, k) + add + t.slice(k);
    if (t !== cur) { await writeText(n + '.md', t); FILES[n] = t; }
  }

  /* ---------- 版面 ---------- */
  const people = () => Object.keys(FILES).sort((a, b) => a.localeCompare(b));
  const P = n => M.people[n];
  const newOnes = n => P(n).items.filter(i => i.result && !i.seen).length;
  const siteBase = () => { let s = M.settings.site.trim(); if (!s.endsWith('/') && !s.endsWith('.html')) s += '/'; return s; };
  const link = (n, it, self) => {
    const p = P(n), T = CG.TOOLS[it.t], o = { id: it.id, cn: p.code, t: it.t };
    if (p.nick) o.n = p.nick;
    if (it.m && it.m.trim() !== T.msg.trim()) o.m = it.m;
    if (self) o.self = 1;
    if (!o.m && !o.self) return siteBase() + '#k=' + [o.t, o.cn, o.id, '', o.n || ''].map(x => encodeURIComponent(x).replace(/\./g, '%2E')).join('.');
    return siteBase() + '#c=' + CG.encode(o);
  };
  const go = (n, it = null) => { sel = n; item = it; render(); window.scrollTo(0, 0); };
  // 暫時轉出：到了轉出日期就移到「暫時轉出」分組，資料都留著
  const today0 = () => new Date().toISOString().slice(0, 10);
  const isAway = n => { const p = P(n); return !!(p && p.awayFrom && p.awayFrom <= today0()); };
  const awaySoon = n => { const p = P(n); return !!(p && p.awayFrom && p.awayFrom > today0()); };
  const md = s => s.replace(/(\d{4})-(\d{2})-(\d{2})/, (x, y, m, d) => `${y}/${+m}/${+d}`);

  function render() {
    if (sel && !FILES.hasOwnProperty(sel)) { sel = null; item = null; }
    if (sel && item && !item.seen) { item.seen = true; saveMeta(); }
    let main, bottom = '';
    if (sel && item) main = resultHTML(sel, item);
    else if (sel) { main = detailHTML(sel); if (!wide()) bottom = `<button class="btn white grow" data-assign>${IC.plus}指派工具</button><button class="btn solid grow" data-rec>${IC.plus}1-1 紀錄</button>`; }
    else main = listHTML();
    $app.innerHTML = `<main class="screen ${wide() ? 'wide' : ''}">${main}</main>${bottom ? `<div class="bottom"><div class="bottom-in">${bottom}</div></div>` : ''}`;
    bind();
  }

  const ROLE = { '產品管理': 'PM', '設計與內容': '設計' };
  function tileHTML(n) {
    const r = records(FILES[n])[0], p = P(n);
    const sub = isAway(n) ? `${md(p.awayFrom)} 轉出${p.awayNote ? '・' + e(p.awayNote) : ''}` : r ? '上次 ' + e(r.title.split('｜')[0]) : '還沒有紀錄';
    const g = parseGrade(FILES[n]);
    return `<button class="ptile ${isAway(n) ? 'away' : ''}" data-c="${e(n)}"><span class="caseav serif">${e([...n][0])}</span>
      <span class="grow"><b>${e(n)}</b>${g ? `<span class="tiny muted">　${g}</span>` : ''}<br><span class="tiny muted">${sub}</span>
      <span class="row wrap ptags">${parseAgenda(FILES[n]) ? '<span class="chip bg-sky">有議題</span>' : ''}${awaySoon(n) ? `<span class="chip white">${md(p.awayFrom).slice(5)} 轉出</span>` : ''}${newOnes(n) ? '<span class="chip bg-sage">新結果</span>' : ''}</span></span></button>`;
  }

  function listHTML() {
    const act = people().filter(n => !isAway(n)), away = people().filter(isAway);
    const groups = [...Object.keys(ROLE).map(f => [ROLE[f], act.filter(n => parseFn(FILES[n]) === f)]), ['未分類', act.filter(n => !ROLE[parseFn(FILES[n])])]].filter(([, l]) => l.length);
    return `<div class="row"><div class="grow"><p class="sec" style="margin:0">1-1 ・ 管理頁</p>
        <h1 class="serif" style="font-size:32px">${e(CG.SITE.title)}</h1></div>
        <button class="back" data-reload aria-label="重新讀取資料夾" title="重新讀取資料夾" style="margin:0 2px 0 0">${IC.sync}</button>
        <button class="back" data-set aria-label="設定" style="margin:0">${IC.gear}</button></div>${CG.FLOURISH}
      <div class="row wrap" style="margin-top:12px"><button class="btn white" data-imp>貼上結果連結</button><button class="btn white" data-add>${IC.plus}新增夥伴</button></div>
      ${groups.map(([lab, l]) => `<p class="sec rolehd">${lab}<span class="tiny">　${l.length}</span></p><div class="ptiles">${l.map(tileHTML).join('')}</div>`).join('')
        || '<div class="card center mt" style="padding:30px">資料夾裡還沒有夥伴的 .md 檔</div>'}
      ${away.length ? `<button class="grouphd" data-away aria-expanded="${showAway}">${showAway ? '▾' : '▸'} 暫時轉出（${away.length}）</button>
        ${showAway ? `<div class="ptiles">${away.map(tileHTML).join('')}</div>` : ''}` : ''}
      <p class="center tiny muted mt">${IC.folder} ${e(dir.name)}</p>`;
  }

  function detailHTML(n) {
    const p = P(n), recs = records(FILES[n]), f = lastFollow(FILES[n]);
    const items = p.items.slice().sort((a, b) => b.at - a.at);
    const recsH = `<p class="sec mt">1-1 紀錄${recs.length ? `<span class="tiny muted">　${recs.length} 筆</span>` : ''}</p>
      ${recs.length ? recs.map((r, i) => { const y = r.title.slice(0, 4), py = i ? recs[i - 1].title.slice(0, 4) : '';
          return `${/^\d{4}$/.test(y) && y !== py && i ? `<p class="yearhd">${y}</p>` : ''}${recHTML(r, i === 0)}`; }).join('')
        : '<div class="card center" style="padding:26px">還沒有紀錄</div>'}`;
    const toolsH = items.length ? `<p class="sec mt">工具</p><div class="itemgrid">${items.map(it => { const T = CG.TOOLS[it.t]; return `
        <button class="listrow" data-i="${e(it.id)}"><i class="dot bg-${T.color}"></i>
          <span class="grow"><b>${T.name}</b><br><span class="tiny muted">${it.result ? '完成 ' + CG.fmtDate(it.result.at) : '指派 ' + CG.fmtDate(it.at)}</span></span>
          <span class="chip ${it.result ? (it.seen ? 'bg-sage' : 'bg-butter') : 'white'}">${it.result ? (it.seen ? '已完成' : '新結果') : '等待中'}</span></button>`; }).join('')}</div>` : '';
    const followH = f ? `<div class="followbox"><span class="tiny muted">上次約好要追蹤・${e(f.date)}</span><p>${e(f.v)}</p></div>` : '';
    return `<button class="back" data-home>${IC.back}${e(CG.SITE.title)}</button>
      ${isAway(n) || awaySoon(n) ? `<p class="awaynote">${awaySoon(n) ? `${md(p.awayFrom)} 起暫時轉出` : `${md(p.awayFrom)} 起暫時轉出，紀錄都留著`}${p.awayNote ? '・' + e(p.awayNote) : ''}</p>` : ''}
      <div class="row"><div class="grow"><h1 class="serif" style="font-size:32px">${e(n)}</h1></div>
        <button class="linkbtn" data-edit>編輯</button>${wide() ? `<button class="btn white" data-assign>${IC.plus}指派工具</button><button class="btn solid" data-rec>${IC.plus}1-1 紀錄</button>` : ''}</div>
      ${wide() ? `<div class="pcols"><div>${agendaHTML(n)}${followH}${recsH}</div><div>${growHTML(n)}${toolsH}</div></div>`
        : `${agendaHTML(n)}${followH}${growHTML(n)}${toolsH}${recsH}`}`;
  }

  function resultHTML(n, it) {
    const r = it.result;
    return `<button class="back" data-detail>${IC.back}${e(n)}</button>
      <div class="resplit wide1"><div><div class="frame">${CG.renderResult(Object.assign({}, r, { n }))}</div>${CG.CREDIT[r.t] ? `<p class="credit">${e(CG.CREDIT[r.t])}</p>` : ''}</div>
      <div>${r.ok ? `<p class="tiny muted" style="margin:0 0 12px">✓ ${CG.fmtDate(r.ok)} 看過說明，自願參加</p>` : ''}<p class="sec">文字摘要</p><p class="quote small">${e(CG.summary(r.t, r.d))}</p>
      ${r.note ? `<p class="sec mt">想說的話</p><p class="quote small">${e(r.note)}</p>` : ''}
      ${it.file ? `<p class="tiny muted mt">${IC.folder} 已存在「${CARD_DIR}」，也記進 ${e(n)} 的 1-1 紀錄。</p>` : ''}
      <div class="row wrap mt noprint"><button class="btn white" data-cs>複製摘要</button><button class="btn white" data-pr>列印 / PDF</button></div>
      <p class="mt noprint"><button class="linkbtn" data-delr style="color:var(--accent)">刪除這筆結果</button></p></div></div>`;
  }

  function bind() {
    on('[data-c]', el => go(el.dataset.c));
    on('[data-imp]', importSheet);
    on('[data-add]', addPerson);
    on('[data-set]', settings);
    on('[data-away]', () => { showAway = !showAway; render(); });
    on('[data-reload]', async () => { await loadAll(); render(); toast('已重新讀取資料夾'); });
    on('[data-home]', () => go(null));
    on('[data-detail]', () => go(sel));
    if (!sel) return;
    const n = sel, p = P(n);
    on('[data-edit]', () => edit(n));
    on('[data-assign]', () => assign(n));
    on('[data-rec]', () => recForm(n));
    on('[data-ag]', () => agendaSheet(n));
    on('[data-agrec]', () => recForm(n, parseAgenda(FILES[n])));
    on('[data-agop]', el => { const st = AGS[n], i = +el.dataset.agop; st.open = st.open === i ? -1 : i; render(); });
    document.querySelectorAll('[data-agck]').forEach(el => el.addEventListener('change', () => {
      const st = AGS[n], i = +el.dataset.agck, tot = parseAgenda(FILES[n]).topics.length;
      st.done = el.checked ? [...st.done, i] : st.done.filter(x => x !== i);
      if (el.checked) { let k = i + 1; while (k < tot && st.done.includes(k)) k++; st.open = k < tot ? k : -1; }
      render();
    }));
    on('[data-agend]', async () => { delete AGS[n];
      const m = AG_RE.exec(FILES[n]), old = m ? m[0].trimEnd() + '\n\n' : '';
      await writeAgenda(n, ''); render();
      undoToast('議題已收起', async () => { await writeAgenda(n, old); render(); });
    });
    on('[data-i]', el => { const it = p.items.find(i => i.id === el.dataset.i); it.result ? go(n, it) : linkSheet(n, it); });
    if (item) {
      const r = item.result;
      on('[data-cs]', () => copy(`${n} ${CG.TOOLS[r.t].name}（${CG.fmtDate(r.at)}）\n${CG.summary(r.t, r.d)}${r.note ? '\n想說的話：' + r.note : ''}`));
      on('[data-pr]', () => window.print());
      on('[data-delr]', async () => {
        if (!await CG.ask('刪除這筆結果？', '牌卡紀錄的檔案和 1-1 紀錄裡的那一段也會一起刪除。同仁想撤回時用這個。', '刪除')) return;
        await removeEntry(n, item.id); if (item.file) await removeFile(item.file, CARD_DIR);
        delete item.result; delete item.file; item.seen = false; await saveMeta(); go(n);
      });
    }
  }

  /* ---------- 1-1 紀錄（寫進 <名字>.md） ---------- */
  function agendaSheet(n) {
    const a = parseAgenda(FILES[n]);
    const s = sheet(`<h3>${e(n)}・這次要談</h3>
      <div class="row"><div style="flex:0 0 170px"><label class="lab" for="agd">日期</label><input class="field" id="agd" value="${e(a && a.date || today())}" placeholder="2026-12-10 14:00"></div>
        <div class="grow"><label class="lab" for="ago">場合</label><input class="field" id="ago" value="${e(a && a.occ || '')}" placeholder="例如 1-1、年終考核"></div></div>
      <label class="lab mt" for="agt">議題</label><textarea class="field" id="agt" style="min-height:200px" placeholder="一行一個議題，下面用：\n- 問：要問的話\n- 重點：要掌握的事\n- 背景：例子、數據（平常收起來）">${e(agendaText(a))}</textarea>
      <div class="row mt"><button class="btn solid grow" id="ok">存進 ${e(n)}.md</button>${a ? '<button class="btn white" id="clr">清空</button>' : ''}</div>`);
    s.querySelector('#ok').onclick = async () => { await writeAgenda(n, agendaSec(s.querySelector('#agd').value, s.querySelector('#ago').value.trim(), s.querySelector('#agt').value)); close(); render(); toast('已更新'); };
    const c = s.querySelector('#clr'); if (c) c.onclick = async () => { await writeAgenda(n, ''); close(); render(); };
  }

  function recForm(n, ag) {
    const f = lastFollow(FILES[n]);
    const s = sheet(`<h3>${e(n)}・新的 1-1 紀錄</h3>
      ${f ? `<p class="tiny muted" style="margin:0 0 8px">上次的下次追蹤：${e(f.v)}</p>` : ''}
      <div class="row"><div style="flex:0 0 170px"><label class="lab" for="rd">日期</label><input class="field" type="date" id="rd" value="${today()}"></div>
        <div class="grow"><label class="lab" for="rt">主題</label><input class="field" id="rt" placeholder="例如 工作量、職涯方向" value="${e(ag && ag.occ || '')}"></div></div>
      <label class="lab mt" for="rf">焦點</label><textarea class="field" id="rf" style="min-height:60px">${e(ag ? ag.topics.map(x => x.t).join('；') : '')}</textarea>
      <label class="lab mt" for="rs">對方說</label><textarea class="field" id="rs" style="min-height:90px" placeholder="對方自己說的話、可觀察的狀況"></textarea>
      <label class="lab mt" for="rc">共識／約定</label><textarea class="field" id="rc" style="min-height:60px"></textarea>
      <label class="lab mt" for="ra">對方承諾的行動與期限</label><textarea class="field" id="ra" style="min-height:60px"></textarea>
      <label class="lab mt" for="rn">下次追蹤</label><textarea class="field" id="rn" style="min-height:50px"></textarea>
      <p class="tiny muted mt">只寫可觀察的行為、對方說的話和雙方的約定。</p>
      ${ag ? '<label class="row tiny mt"><input type="checkbox" id="agclr" checked>存好後清空「這次要談」</label>' : ''}
      <button class="btn solid block mt" id="ok">存進 ${e(n)}.md</button>`);
    s.querySelector('#ok').onclick = async ev => {
      const v = id => s.querySelector('#' + id).value.trim().replace(/\n+/g, ' ');
      const d = s.querySelector('#rd').value || today(), t = v('rt');
      const rows = [['焦點', v('rf')], ['對方說', v('rs')], ['共識', v('rc')], ['對方承諾的行動與期限', v('ra')], ['下次追蹤', v('rn')]].filter(([, x]) => x);
      if (!rows.length) return toast('還沒有寫任何內容');
      ev.currentTarget.disabled = true;
      try { await insertEntry(n, [`### ${d}${t ? '｜' + t : ''}`, ...rows.map(([k, x]) => `- ${k}：${x}`)].join('\n'));
        const ac = s.querySelector('#agclr'); if (ac && ac.checked) await writeAgenda(n, ''); close(); render(); toast(`已存進 ${n}.md`); }
      catch (x) { ev.currentTarget.disabled = false; toast('沒有存成功：' + (x.message || x.name)); }
    };
  }

  /* ---------- 夥伴 ---------- */
  function addPerson() {
    const s = sheet(`<h3>新增夥伴</h3><label class="lab" for="nm">名字（會成為檔名）</label><input class="field" id="nm" placeholder="例如 Chin Li">
      <button class="btn solid block mt" id="ok">建立</button>`);
    s.querySelector('#ok').onclick = async () => {
      const n = s.querySelector('#nm').value.trim().replace(/[\/\\:*?"<>|]/g, '');
      if (!n) return toast('請填名字');
      if (FILES.hasOwnProperty(n)) return toast('已經有這位夥伴了');
      await writeText(n + '.md', `# ${n}｜1-1 成長紀錄\n\n> 只寫可觀察的行為、對方自己說的話和雙方的約定；不寫人格推論、健康或家庭細節。\n\n## 紀錄\n`);
      await loadAll(); close(); go(n);
    };
  }
  // 在 .md 的「## 狀態」寫一行管理狀態（沒有轉出就拿掉這一段）
  async function writeStatus(n) {
    const p = P(n), cur = await readText(n + '.md'); if (cur == null) return;
    let t = cur.replace(/## 狀態\n[\s\S]*?\n\n(?=## )/, '');
    if (p.awayFrom) {
      const sec = `## 狀態\n- 管理狀態：${p.awayFrom} 起暫時轉出，不由 Ruby 管理${p.awayNote ? '（' + p.awayNote + '）' : ''}；紀錄保留\n\n`;
      const k = t.search(/^## (職等|紀錄)/m); t = k < 0 ? t + '\n' + sec : t.slice(0, k) + sec + t.slice(k);
    }
    if (t !== cur) { await writeText(n + '.md', t); FILES[n] = t; }
  }
  const rateRow = x => `<div class="row rrow"><input class="field" style="flex:0 0 90px" inputmode="numeric" maxlength="4" value="${e(x.y)}" aria-label="年度">
    <select class="field" style="flex:0 0 90px" aria-label="評等">${RATINGS.map(r => `<option ${r === x.r ? 'selected' : ''}>${r}</option>`).join('')}</select>
    <input class="field grow" value="${e(x.note)}" placeholder="備註（可不填）" aria-label="備註"></div>`;
  function edit(n) {
    const p = P(n);
    const s = sheet(`<h3>${e(n)}</h3>
      <label class="lab" for="nk">同仁看到的稱呼（可不填）</label><input class="field" id="nk" value="${e(p.nick || '')}">
      <p class="tiny muted" style="margin:4px 0 0">稱呼會放在連結裡；不填就只用代號。</p>
      <p class="sec mt">職等與評等</p>
      <label class="lab" for="gd">目前職等</label><select class="field" id="gd"><option value="">未填</option>${Object.keys(GR).map(k => `<option ${k === parseGrade(FILES[n]) ? 'selected' : ''}>${k}</option>`).join('')}</select>
      <label class="lab" for="fn">職務別</label><select class="field" id="fn"><option value="">未填</option>${Object.keys(FN).map(k => `<option ${k === parseFn(FILES[n]) ? 'selected' : ''}>${k}</option>`).join('')}</select>
      <div id="rts">${parseRatings(FILES[n]).map(x => rateRow(x)).join('')}</div>
      <button class="linkbtn" id="addr">＋ 加一年的評等</button>
      <p class="sec mt">暫時轉出</p>
      <div class="row"><div style="flex:0 0 170px"><label class="lab" for="af">轉出日期</label><input class="field" type="date" id="af" value="${e(p.awayFrom || '')}"></div>
        <div class="grow"><label class="lab" for="an">備註</label><input class="field" id="an" value="${e(p.awayNote || '')}" placeholder="例如 可能 2027 Q3 回來"></div></div>
      <p class="tiny muted" style="margin:4px 0 0">到了轉出日期會移到「暫時轉出」，紀錄都留著。</p>
      ${p.awayFrom ? '<p><button class="linkbtn" id="back">回到我的夥伴（清除轉出）</button></p>' : ''}
      <button class="btn solid block mt" id="ok">儲存</button>`);
    s.querySelector('#addr').onclick = () => s.querySelector('#rts').insertAdjacentHTML('beforeend', rateRow({ y: String(new Date().getFullYear()), r: 'S', note: '' }));
    const readGrowth = () => [...s.querySelectorAll('.rrow')].map(r => { const [y, sel, nt] = r.querySelectorAll('input, select');
      return { y: y.value.trim(), r: sel.value, note: nt.value.trim() }; }).filter(x => /^\d{4}$/.test(x.y));
    const done = async () => { await saveMeta(); await writeStatus(n); await writeGrowth(n, s.querySelector('#gd').value, readGrowth(), s.querySelector('#fn').value); close(); render(); };
    s.querySelector('#ok').onclick = async () => {
      p.nick = s.querySelector('#nk').value.trim();
      p.awayFrom = s.querySelector('#af').value || undefined; p.awayNote = p.awayFrom ? s.querySelector('#an').value.trim() : undefined;
      await done();
    };
    const bk = s.querySelector('#back'); if (bk) bk.onclick = async () => { delete p.awayFrom; delete p.awayNote; await done(); toast(`${n} 回到我的夥伴`); };
  }

  function assign(n) {
    let t = Object.keys(CG.TOOLS)[0];
    const s = sheet(`<h3>指派工具給 ${e(n)}</h3>
      <div class="grid g2">${Object.entries(CG.TOOLS).map(([k, T]) => `<button class="tile bg-${T.color} ${k === t ? 'on' : ''}" data-t="${k}"><b>${T.name}</b><span>${T.sub}</span></button>`).join('')}</div>
      <label class="lab mt" for="mm">給同仁的話</label><textarea class="field" id="mm" style="min-height:120px">${e(CG.TOOLS[t].msg)}</textarea>
      <button class="btn solid block mt" id="ok">產生連結</button>`);
    s.querySelectorAll('[data-t]').forEach(b => b.onclick = () => {
      const mm = s.querySelector('#mm'); if (mm.value === CG.TOOLS[t].msg) mm.value = CG.TOOLS[b.dataset.t].msg;
      t = b.dataset.t; s.querySelectorAll('[data-t]').forEach(x => x.classList.toggle('on', x === b));
    });
    s.querySelector('#ok').onclick = async () => {
      const it = { id: CG.rid(), t, m: s.querySelector('#mm').value.trim(), at: Date.now() };
      P(n).items.push(it); await saveMeta(); go(n); linkSheet(n, it);
    };
  }
  function linkSheet(n, it) {
    const p = P(n), u = link(n, it), T = CG.TOOLS[it.t];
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
    s.querySelector('#self').onclick = () => { const w = window.open(link(n, it, true), '_blank'); if (!w) toast('瀏覽器擋住了新分頁，請允許彈出視窗'); close(); };
    s.querySelector('#del').onclick = async () => { if (await CG.ask('刪除這筆指派？', '', '刪除')) { p.items = p.items.filter(x => x !== it); await saveMeta(); close(); go(n); } };
  }

  /* ---------- 匯入結果：存原始結果、寫牌卡紀錄、記進 1-1 紀錄 ---------- */
  async function addResult(r) {
    if (!r || !r.t || !CG.TOOLS[r.t]) return 'bad';
    const n = Object.keys(M.people).find(k => M.people[k].items.some(i => i.id === r.id)) || Object.keys(M.people).find(k => M.people[k].code === r.cn);
    if (!n || !FILES.hasOwnProperty(n)) return 'unknown'; // 只收這頁指派出去的結果
    const p = P(n); let it = p.items.find(i => i.id === r.id);
    if (!it) { it = { id: r.id || CG.rid(), t: r.t, m: '', at: r.at }; p.items.push(it); }
    if (it.result && it.result.at >= r.at && (it.result.note || '') === (r.note || '')) return 'same';
    if (it.result) await removeEntry(n, it.id);
    const T = CG.TOOLS[r.t], file = `${n}-${T.name}-${ymd(r.at).replace(/-/g, '')}.md`;
    await writeText(file, CG.toMarkdown(n, r), CARD_DIR);
    await insertEntry(n, [`### ${ymd(r.at)}｜${T.name}（網站結果）`, `- 結果：${CG.summary(r.t, r.d)}`, ...(r.note ? [`- 對方想說的話：${r.note}`] : []), `- 檔案：${CARD_DIR}/${file}`, `<!-- rp:${it.id} -->`].join('\n'));
    it.result = r; it.file = file; it.seen = false; return 'new';
  }
  window.addEventListener('message', async ev => {
    const m = ev.data; if (!m || m.type !== 'rp-result' || !m.r || !dir) return;
    if (await addResult(m.r) === 'new') { await saveMeta(); render(); toast('已存進 1-1 資料夾'); }
  });
  function importSheet() {
    const s = sheet(`<h3>貼上結果連結</h3><p class="muted small">同仁用 Teams 傳來的連結，可一次貼多個。</p>
      <textarea class="field" id="tx" placeholder="https://…#r=…"></textarea><button class="btn solid block mt" id="ok">匯入</button>`);
    s.querySelector('#ok').onclick = async () => {
      const rs = (await Promise.all((s.querySelector('#tx').value.match(CG.LINK_RE) || []).map(m => CG.unpack(m.replace(/^[?&#]r=/, ''))))).filter(Boolean);
      if (!rs.length) return toast('沒有找到結果連結');
      const res = []; for (const r of rs) res.push(await addResult(r));
      const nn = res.filter(x => x === 'new').length, u = res.filter(x => x === 'unknown').length;
      await saveMeta(); close(); render();
      toast(u ? `有 ${u} 筆不是從這頁指派的，沒有匯入` : nn ? `匯入 ${nn} 筆新結果，已存進 1-1 資料夾` : '這些結果都已經有了');
    };
  }

  function settings() {
    const st = M.settings;
    const s = sheet(`<h3>設定</h3>
      <label class="lab" for="nm">你的稱呼（同仁會看到）</label><input class="field" id="nm" value="${e(st.name)}">
      <label class="lab mt" for="si">同仁網站網址</label><input class="field" id="si" value="${e(st.site)}">
      <p class="tiny muted mt">${IC.folder} 目前的資料夾：${e(dir.name)}</p>
      <div class="row wrap"><button class="btn white" id="sw">換資料夾</button></div>
      <button class="btn solid block mt" id="ok">儲存</button>`);
    s.querySelector('#sw').onclick = () => { close(); connect(true); };
    s.querySelector('#ok').onclick = async () => {
      Object.assign(st, { name: s.querySelector('#nm').value.trim() || CG.SITE.name, site: s.querySelector('#si').value.trim() || SITE_DEF });
      await saveMeta(); close(); render(); toast('已儲存');
    };
  }

  // 回到這個分頁時自動重讀，資料夾裡在別處改過的紀錄會出現
  window.addEventListener('focus', async () => { if (dir && !document.getElementById('sh')) { try { await loadAll(); render(); } catch (x) {} } });
  boot();
})();
