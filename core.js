/* Ruby 重要的小夥伴 — 共用：編碼、計算、結果呈現 */
(function () {
  const CG = window.CG;

  CG.esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* JSON <-> 網址安全字串（支援中文） */
  CG.encode = obj => {
    const bytes = new TextEncoder().encode(JSON.stringify(obj));
    let bin = ''; bytes.forEach(b => { bin += String.fromCharCode(b); });
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  };
  CG.decode = str => {
    try {
      const b64 = str.replace(/-/g, '+').replace(/_/g, '/');
      const bin = atob(b64 + '==='.slice((b64.length + 3) % 4));
      const bytes = Uint8Array.from(bin, c => c.charCodeAt(0));
      return JSON.parse(new TextDecoder().decode(bytes));
    } catch (e) { return null; }
  };
  /* 結果連結用：壓縮後再編碼（開頭 ~），長文字工具的連結會短很多 */
  const b64u = bytes => { let bin = ''; bytes.forEach(b => { bin += String.fromCharCode(b); }); return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  const unb64u = str => { const b = str.replace(/-/g, '+').replace(/_/g, '/'); return Uint8Array.from(atob(b + '==='.slice((b.length + 3) % 4)), c => c.charCodeAt(0)); };
  const pipe = async (bytes, T) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new T('deflate-raw'))).arrayBuffer());
  CG.pack = async obj => {
    if (!window.CompressionStream) return CG.encode(obj);
    try { return '~' + b64u(await pipe(new TextEncoder().encode(JSON.stringify(obj)), CompressionStream)); } catch (x) { return CG.encode(obj); }
  };
  CG.unpack = async str => {
    if (!str) return null;
    if (str[0] !== '~') return CG.decode(str);
    try { return JSON.parse(new TextDecoder().decode(await pipe(unb64u(str.slice(1)), DecompressionStream))); } catch (x) { return null; }
  };
  CG.LINK_RE = /[?&#]r=([A-Za-z0-9_~-]+)/g;
  CG.rid = (n = 8) => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => 'abcdefghjkmnpqrstuvwxyz23456789'[b % 31]).join('');

  // 個資遮蔽：諮詢師頁預設打 *，按「顯示個資」才看得到完整內容
  CG.maskPII = false;
  CG.maskName = v => { v = String(v || '').trim(); if (!v) return ''; const a = [...v]; return a.length < 2 ? '*' : a[0] + '*'.repeat(Math.min(a.length - 1, 3)); };
  CG.maskContact = v => { v = String(v || '').trim(); if (!v) return ''; const dg = v.replace(/\D/g, '');
    if (dg.length >= 8 && dg.length >= v.replace(/[\s()+-]/g, '').length - 1) return dg.slice(0, 2) + '*'.repeat(Math.max(dg.length - 5, 3)) + dg.slice(-3);
    const a = [...v.split('@')[0]]; return a.slice(0, 2).join('') + '***'; };
  CG.pn = v => CG.maskPII ? CG.maskName(v) : (v || '');
  CG.pc = v => CG.maskPII ? CG.maskContact(v) : (v || '');
  // 多個工具的版權註記合併成一行（報告用）
  CG.creditFor = ts => {
    const names = [...new Set(ts.filter(t => CG.CREDIT[t]).map(t => t === 'jobs' ? '職游旅人卡' : (CG.CREDIT[t].match(/「([^」]+)」/) || [])[1]).filter(Boolean))];
    if (!names.length) return '';
    return `此頁內容參照 © 2026 職游創新職涯發展與諮詢：職涯助人者的成長導航！所發行之${names.map(n => n === '職游旅人卡' ? n : '「' + n + '」').join('、')}，如需商業使用，請洽光徑股份有限公司．統一編號: 91077870${ts.includes('growth') ? '（「外語能力」為另外新增）' : ''}`;
  };
  CG.fmtDate = ts => { const d = new Date(ts); return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}`; };

  /* ---------- 計算 ---------- */
  const vname = id => (CG.VALUES[id] || {}).name || '';
  const iname = id => (CG.INV_BY[id] || {}).title || '';
  const langTxt = d => d.lang && d.grow && d.grow.includes(CG.INV_LANG.id) ? `［${d.lang.name || '外語'}${d.lang.skills && d.lang.skills.length ? ' ' + d.lang.skills.join('') : ''}］` : '';
  // 價值卡：依滿足度由低到高（最值得在 1-1 聊的排前面）
  // 職能卡的各組：網站的 1-1 帶法用 use/grow；現場翻牌整理的舊紀錄可能有 str/weak
  // 價值卡分三層的舊紀錄（現場翻牌：在意／看情境／沒那麼在意）
  const VAL_TIERS = [['sel', '相對在意'], ['mid', '也在意，特定情境可以放下'], ['low', '相對沒那麼在意']];
  const INV_PARTS = [['use', '擅長、也想多用'], ['str', '強項'], ['weak', '弱項'], ['grow', '想提升']];
  CG.valuesBySat = d => d.sat ? d.sel.slice().sort((a, b) => (d.sat[a] || 0) - (d.sat[b] || 0)) : d.sel.slice();

  CG.summary = (tool, d) => {
    if (!d) return '';
    if (tool === 'values' && d.groups) return d.groups.map(g => `${g.label}：` + g.ids.map(vname).join('、')).join('｜');
    if (tool === 'values') return d.sat ? '最在乎的價值（目前工作滿足度 1–10）：' + CG.valuesBySat(d).map(id => `${vname(id)} ${d.sat[id] || '-'}`).join('、') : d.mid || d.low ? VAL_TIERS.filter(([k]) => d[k] && d[k].length).map(([k, l]) => `${l}：` + d[k].map(vname).join('、')).join('｜') : '最重要的價值：' + d.sel.map(vname).join('、');
    if (tool === 'inventory') return INV_PARTS.filter(([k]) => d[k] && d[k].length).map(([k, l]) => `${l}：` + d[k].map(iname).join('、') + (k === 'grow' ? langTxt(d) : '')).join('｜') + (d.where ? `｜想練習的地方：${d.where}` : '');
    if (tool === 'growth') return d.items.map(it => `${iname(it.id)}（${CG.GROW_LV[it.lv]}）` + (it.id === CG.INV_LANG.id && d.lang && (d.lang.name || d.lang.skills.length) ? `［${[d.lang.name, d.lang.skills.join('、')].filter(Boolean).join(' ')}］` : '') + (it.note ? `：${it.note}` : '')).join('｜');
    if (tool === 'balance') return CG.BALANCE.map((n, i) => `${n} ${d.now[i]}${Array.isArray(d.ideal) ? '→' + d.ideal[i] : ''}`).join('，') + (d.focus && d.focus.length ? '｜想先調整：' + d.focus.map(i => CG.BALANCE[i]).join('、') : '');
    return '';
  };

  /* 給 1-1 教練紀錄用的 Markdown（放進「1-1 教練／牌卡紀錄」資料夾） */
  CG.toMarkdown = (who, r) => {
    const d = r.d, T = CG.TOOLS[r.t], L = [`# ${T.name}｜${who}｜${CG.fmtDate(r.at)}`, ''];
    if (r.t === 'values' && d.groups) {
      d.groups.forEach(g => L.push(`**${g.label}**`, ...g.ids.map(id => `- ${vname(id)}`), ''));
    } else if (r.t === 'values' && !d.sat && (d.mid || d.low)) {
      VAL_TIERS.filter(([k]) => d[k] && d[k].length).forEach(([k, l]) => L.push(`**${l}**`, ...d[k].map(id => `- ${vname(id)}`), ''));
    } else if (r.t === 'values' && !d.sat) {
      L.push('**最重要的價值**', ...d.sel.map(id => `- ${vname(id)}`));
    } else if (r.t === 'values') {
      L.push('| 價值 | 目前工作滿足度（1–10） |', '|---|---|');
      CG.valuesBySat(d).forEach(id => L.push(`| ${vname(id)} | ${d.sat[id] || '-'} |`));
      const low = CG.valuesBySat(d)[0];
      if (low) L.push('', `1-1 可以從「${vname(low)}」聊起：什麼會讓它多 1 分？`);
    } else if (r.t === 'inventory') {
      INV_PARTS.filter(([k]) => d[k] && d[k].length).forEach(([k, l]) => L.push(`**${l}**`, ...d[k].map(id => `- ${iname(id)}${k === 'grow' && id === CG.INV_LANG.id ? langTxt(d) : ''}`), ''));
      if (d.where) L.push('', `**想練習的地方**：${d.where}`);
    } else if (r.t === 'growth') {
      L.push('| 想提升的職能 | 有多想（1–5） | 想法 |', '|---|---|---|');
      d.items.forEach(it => L.push(`| ${iname(it.id)}${it.id === CG.INV_LANG.id && d.lang && (d.lang.name || d.lang.skills.length) ? `（${[d.lang.name, d.lang.skills.join('、')].filter(Boolean).join(' ')}）` : ''} | ${it.lv} ${CG.GROW_LV[it.lv]} | ${(it.note || '').replace(/\|/g, '／')} |`));
    } else if (r.t === 'balance') {
      L.push('| 面向 | 現在 | 理想 |', '|---|---|---|');
      CG.BALANCE.forEach((n, i) => L.push(`| ${n} | ${d.now[i]} | ${Array.isArray(d.ideal) ? d.ideal[i] : ''} |`));
      if (d.focus && d.focus.length) L.push('', `**想先調整**：${d.focus.map(i => CG.BALANCE[i]).join('、')}`);
      if (d.fnote) L.push('', `> ${d.fnote}`);
    }
    if (d.notes && d.notes.length) L.push('', '**1-1 整理**', ...d.notes.map(x => `- ${x}`));
    if (d.memo) L.push('', `**原始紀錄**：${d.memo}`);
    if (r.note) L.push('', `**同仁想說的話**：${r.note}`);
    L.push('', '—', '自願參加・不用於考核', CG.CREDIT[r.t] ? CG.CREDIT[r.t] : '');
    return L.join('\n').trim() + '\n';
  };


  /* ---------- 圖表 ---------- */
  CG.radar = (series, labels, size = 300) => {
    const n = labels.length, c = size / 2, R = size / 2 - 66;
    const pt = (i, v) => { const a = -Math.PI / 2 + i * 2 * Math.PI / n; const r = R * v / 10; return [c + r * Math.cos(a), c + r * Math.sin(a)]; };
    let g = '';
    [2, 4, 6, 8, 10].forEach(v => { g += `<polygon points="${labels.map((_, i) => pt(i, v).join(',')).join(' ')}" fill="none" stroke="#EDE3D0" stroke-width="1"/>`; });
    labels.forEach((l, i) => {
      const [x, y] = pt(i, 10); g += `<line x1="${c}" y1="${c}" x2="${x}" y2="${y}" stroke="#EDE3D0"/>`;
      const [lx, ly] = pt(i, 12.6);
      g += `<text x="${lx}" y="${ly}" font-size="12" fill="#6B5D55" text-anchor="middle" dominant-baseline="middle">${CG.esc(l)}</text>`;
    });
    series.forEach(s => {
      g += `<polygon points="${s.vals.map((v, i) => pt(i, v).join(',')).join(' ')}" fill="${s.fill}" fill-opacity="${s.op || .45}" stroke="${s.stroke}" stroke-width="2" ${s.dash ? 'stroke-dasharray="5 4"' : ''} stroke-linejoin="round"/>`;
      s.vals.forEach((v, i) => { const [x, y] = pt(i, v); g += `<circle cx="${x}" cy="${y}" r="3" fill="${s.stroke}"/>`; });
    });
    return `<svg viewBox="0 0 ${size} ${size}" class="radar" role="img" aria-label="生命平衡輪">${g}</svg>`;
  };

  CG.meter = (label, v) => `<div class="meter"><span>${CG.esc(label)}</span><i><b style="width:${v * 10}%"></b></i><em>${v}</em></div>`;

  /* ---------- 結果作品 ---------- */
  CG.renderResult = r => {
    const e = CG.esc, t = CG.TOOLS[r.t], d = r.d;
    let body = '';
    if (r.t === 'values' && d.groups) {
      const cls = ['t3', 't2', 't2', 't1'];
      body = d.groups.map((g, i) => `<section class="tier ${g.tier || cls[Math.min(i, 3)]}"><div class="tier-hd"><b>${e(g.label)}</b><i></i></div><div class="tier-bd"><div class="row wrap">${g.ids.map(id => { const v = CG.VALUES[id]; return `<span class="chip ${g.tier === 't1' ? 'white' : 'bg-' + v.bg}">${e(v.name)}</span>`; }).join('')}</div></div></section>`).join('');
    } else if (r.t === 'values' && !d.sat && (d.mid || d.low)) {
      const tierCls = { sel: 't3', mid: 't2', low: 't1' };
      body = VAL_TIERS.filter(([k]) => d[k] && d[k].length).map(([k, l]) => `<section class="tier ${tierCls[k]}"><div class="tier-hd"><b>${l}</b><i></i></div><div class="tier-bd"><div class="row wrap">${d[k].map(id => { const v = CG.VALUES[id]; return `<span class="chip ${k === 'low' ? 'white' : 'bg-' + v.bg}">${e(v.name)}</span>`; }).join('')}</div></div></section>`).join('');
    } else if (r.t === 'values' && !d.sat) {
      body = `<p class="sec">最重要的 ${d.sel.length} 個價值</p><div class="row wrap">${d.sel.map(id => { const v = CG.VALUES[id]; return `<span class="chip bg-${v.bg}">${e(v.name)}</span>`; }).join('')}</div>`;
    } else if (r.t === 'values') {
      body = `<p class="sec">最在乎的 ${d.sel.length} 個價值</p><p class="tiny muted" style="margin:-4px 0 10px">目前工作的滿足度（1–10）</p>
        <div class="stack">${CG.valuesBySat(d).map(id => { const v = CG.VALUES[id]; return `<div class="satrow"><span class="chip bg-${v.bg}">${e(v.name)}</span>${CG.meter('', d.sat[id] || 0)}</div>`; }).join('')}</div>`;
    } else if (r.t === 'inventory') {
      const card = (id, grow) => { const c = CG.INV_BY[id], gm = CG.INV_GROUPS.find(x => x[0] === c.g);
        return `<div class="icard ${grow ? 'weak' : 'bg-' + gm[2]}"><div class="row"><b class="grow">${e(c.title)}</b><span class="tiny muted">${gm[1]}</span></div>
          <div class="small muted">${e(c.desc[0])}</div>
          ${grow && c.id === CG.INV_LANG.id && d.lang ? `<div class="small" style="margin-top:4px">${e(d.lang.name || '外語')}${d.lang.skills && d.lang.skills.length ? '・' + d.lang.skills.join('、') : ''}</div>` : ''}</div>`; };
      const tierOf = { use: 't3', str: 't3', weak: 't1', grow: 't2' };
      body = INV_PARTS.filter(([k]) => d[k] && d[k].length).map(([k, l]) => `<section class="tier ${tierOf[k]}"><div class="tier-hd"><b>${l}</b><i></i></div><div class="tier-bd">${d[k].map(id => card(id, k === 'grow' || k === 'weak')).join('')}</div></section>`).join('')
        + (d.where ? `<p class="sec mt">想練習的地方</p><p class="quote">${e(d.where)}</p>` : '');
    } else if (r.t === 'growth') {
      body = `<p class="sec">最想提升的 ${d.items.length} 個</p><div class="stack">${d.items.map(it => { const c = CG.INV_BY[it.id], gm = CG.INV_GROUPS.find(x => x[0] === c.g);
        return `<div class="gres"><div class="row"><b class="grow serif" style="font-size:19px">${e(c.title)}</b><span class="tiny muted">${gm[1]}</span></div>
          <div class="lvdots" aria-label="${CG.GROW_LV[it.lv]}">${[1, 2, 3, 4, 5].map(k => `<i class="${k <= it.lv ? 'on' : ''}"></i>`).join('')}<span>${CG.GROW_LV[it.lv]}</span></div>
          ${it.id === CG.INV_LANG.id && d.lang && (d.lang.name || d.lang.skills.length) ? `<p class="small" style="margin:6px 0 0">${e(d.lang.name || '外語')}${d.lang.skills.length ? '・想加強 ' + d.lang.skills.join('、') : ''}</p>` : ''}
          ${it.note ? `<p class="quote small" style="margin-top:8px">${e(it.note)}</p>` : ''}</div>`; }).join('')}</div>`;
    } else if (r.t === 'balance') {
      const hasI = Array.isArray(d.ideal);
      body = `${CG.radar(hasI ? [{ vals: d.ideal, fill: '#F7EDCF', stroke: '#C2A878', dash: 1, op: .5 }, { vals: d.now, fill: '#E3EADD', stroke: '#4F6652', op: .7 }] : [{ vals: d.now, fill: '#E3EADD', stroke: '#4F6652', op: .7 }], CG.BALANCE)}
        <div class="legend"><span><i style="background:#4F6652"></i>現在</span>${hasI ? '<span><i style="background:#C2A878"></i>理想</span>' : ''}</div>
        <table class="gap"><thead><tr><th>面向</th><th>現在</th>${hasI ? '<th>理想</th><th>差距</th>' : ''}</tr></thead><tbody>
        ${CG.BALANCE.map((n, i) => { const g = hasI ? d.ideal[i] - d.now[i] : 0; return `<tr class="${d.focus && d.focus.includes(i) ? 'focus' : ''}"><td>${n}</td><td>${d.now[i]}</td>${hasI ? `<td>${d.ideal[i]}</td><td><b>${g > 0 ? '+' + g : g}</b></td>` : ''}</tr>`; }).join('')}
        </tbody></table>
        ${d.focus && d.focus.length ? `<p class="sec mt">最想先調整</p><div class="row wrap">${d.focus.map(i => `<span class="chip">${CG.BALANCE[i]}</span>`).join('')}</div>` : ''}
        ${d.fnote ? `<p class="quote">${e(d.fnote)}</p>` : ''}`;
    }
    return `<article class="work">
      <div class="work-hd bg-${t.color}">
        <div class="tiny muted">${e(CG.pn(r.n))}${r.at ? '・' + CG.fmtDate(r.at) : ''}${r.self ? '・Ruby 整理' : ''}</div>
        <h2 class="serif">${t.name}</h2>
      </div>
      <div class="work-bd">${body}${d.notes && d.notes.length ? `<p class="sec mt">1-1 整理</p><ul class="notes small">${d.notes.map(x => `<li>${e(x)}</li>`).join('')}</ul>` : ''}${d.memo ? `<p class="sec mt">原始紀錄</p><p class="quote small">${e(d.memo)}</p>` : ''}${r.photos && r.photos.length ? `<p class="sec mt">原始照片</p><div class="photos">${r.photos.map(src => `<img src="${e(src)}" alt="${t.name}原始照片" loading="lazy">`).join('')}</div>` : ''}${r.note ? `<p class="sec mt">想說的話</p><p class="quote">${e(r.note)}</p>` : ''}</div>
      <div class="work-ft tiny muted serif">${r.by ? e(r.by) + ' ・ ' : ''}${e(CG.SITE.title)}</div>
    </article>`;
  };

  CG.FLOURISH = '<svg class="flourish" width="120" height="14" viewBox="0 0 120 14" aria-hidden="true"><path d="M2 7c18-8 30 8 48 0s30-8 48 0 14 4 20 0" fill="none" stroke="#C2A878" stroke-width="1.2" stroke-linecap="round"/><circle cx="60" cy="7" r="2.2" fill="#9C5B55"/></svg>';
})();
/* 頁內確認視窗（取代 confirm） */
window.CG.ask = (title, msg, ok) => new Promise(res => {
  const e = window.CG.esc, w = document.createElement('div');
  w.innerHTML = `<button class="scrim" aria-label="取消" style="z-index:60"></button><div class="sheet" role="alertdialog" style="z-index:61">
    <h3>${e(title)}</h3>${msg ? `<p class="muted small">${e(msg)}</p>` : ''}
    <div class="row mt"><button class="btn white grow" data-a="0">取消</button><button class="btn solid grow" data-a="1">${e(ok || '確定')}</button></div></div>`;
  document.body.appendChild(w);
  const done = v => { w.remove(); res(v); };
  w.querySelector('.scrim').onclick = () => done(false);
  w.querySelectorAll('[data-a]').forEach(b => b.onclick = () => done(b.dataset.a === '1'));
});
