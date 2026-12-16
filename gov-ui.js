/* רכיבי אינפוגרפיקה אינטראקטיביים (v0.60.46): מד-רדאר, מפת חום שנתית, ספירה מונפשת וחלונית מידע. SVG ו-CSS בלבד, בלי ספריות ובלי רשת.
   כל ההנפשות נעצרות כשהמשתמש ביקש "הפחתת תנועה" במערכת ההפעלה. מזהי CSS עם הקידומת gu-. */
(function () {
    'use strict';
    const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const lang = () => { try { return localStorage.getItem('gov_lang') === 'en' ? 'en' : 'he'; } catch (e) { return 'he'; } };
    const L = (he, en) => lang() === 'en' ? en : he;
    const css = `
.gu-wrap{position:relative}
.gu-card{background:linear-gradient(145deg,rgba(30,41,59,.9),rgba(15,23,42,.9));border:1px solid rgba(148,163,184,.18);border-radius:1.1rem;padding:1rem;box-shadow:0 10px 30px -12px rgba(0,0,0,.6);}
.gu-anim .gu-card{animation:gu-in .5s ease both}
.gu-title{display:flex;align-items:center;gap:.5rem;font-weight:800;color:#fff;font-size:.9rem}
.gu-title i{font-style:normal;display:inline-grid;place-items:center;width:1.8rem;height:1.8rem;border-radius:.6rem;background:linear-gradient(135deg,#f59e0b,#ec4899);font-size:.95rem}
.gu-sub{font-size:.7rem;color:#94a3b8}
.gu-radar{width:100%;max-width:340px;height:auto;display:block;margin:0 auto;overflow:visible}
.gu-grid{fill:none;stroke:rgba(148,163,184,.22);stroke-width:1}
.gu-axis{stroke:rgba(148,163,184,.18);stroke-width:1}
.gu-poly{fill:url(#gu-g);fill-opacity:.55;stroke:#fbbf24;stroke-width:2;stroke-linejoin:round;transform-origin:center;transform-box:fill-box}
.gu-anim .gu-poly{animation:gu-grow .9s cubic-bezier(.2,.8,.2,1) both}
.gu-dot{fill:#fff;stroke:#f59e0b;stroke-width:2.5;cursor:pointer;transition:r .15s}
.gu-dot:hover,.gu-dot:focus{r:7;outline:none}
.gu-lab{fill:#cbd5e1;font-size:10.5px;text-anchor:middle;cursor:default}
.gu-lab.na{fill:#64748b}
.gu-cell{cursor:pointer;transition:transform .12s,filter .12s;transform-box:fill-box;transform-origin:center}
.gu-cell:hover,.gu-cell:focus{transform:scale(1.6);filter:brightness(1.35);outline:none}
.gu-scroll{overflow-x:auto;direction:ltr;padding-bottom:.25rem;scrollbar-width:thin}
.gu-heat{width:100%;min-width:620px;height:auto;display:block;direction:ltr}
.gu-mon{fill:#94a3b8;font-size:9px}
.gu-leg{display:flex;align-items:center;gap:.25rem;font-size:.65rem;color:#94a3b8;justify-content:flex-end;margin-top:.35rem}
.gu-leg b{display:inline-block;width:.75rem;height:.75rem;border-radius:3px}
.gu-tip{position:fixed;z-index:60;pointer-events:none;background:#0b1220;color:#e2e8f0;border:1px solid rgba(251,191,36,.45);border-radius:.6rem;padding:.35rem .6rem;font-size:.72rem;box-shadow:0 8px 24px rgba(0,0,0,.55);max-width:14rem;opacity:0;transform:translateY(4px);transition:opacity .12s,transform .12s}
.gu-tip.on{opacity:1;transform:none}
.gu-ring text{pointer-events:none}.gu-ring{width:100%;max-width:170px;height:auto;display:block;margin:0 auto}.gu-seg{cursor:pointer;transition:stroke-width .15s;}
.gu-anim .gu-seg{animation:gu-fade .8s ease both}.gu-seg:hover,.gu-seg:focus{stroke-width:20;outline:none}
.gu-cols{width:100%;height:auto;display:block}.gu-col{cursor:pointer;transform-box:fill-box;transform-origin:bottom;transition:filter .12s}
.gu-anim .gu-col{animation:gu-rise .6s cubic-bezier(.2,.8,.2,1) both}.gu-col:hover,.gu-col:focus{filter:brightness(1.3);outline:none}
@keyframes gu-fade{from{opacity:0}to{opacity:1}}@keyframes gu-rise{from{transform:scaleY(0)}to{transform:scaleY(1)}}
.gu-bodies{display:flex;justify-content:center;gap:1.2rem}.gu-bodies figure{margin:0;text-align:center}.gu-bodies figcaption{font-size:.65rem;color:#94a3b8}.gu-body{width:110px;max-width:100%;height:auto;display:block}.gu-zone{cursor:pointer;transition:filter .12s,transform .12s;transform-box:fill-box;transform-origin:center}.gu-zone:hover,.gu-zone:focus{filter:brightness(1.35);outline:none;transform:scale(1.07)}
.gu-hero{display:grid;grid-template-columns:auto 1fr;gap:1.2rem;align-items:center;padding:1.1rem;border-radius:1.4rem;background:radial-gradient(600px 220px at 15% 0%,rgba(245,158,11,.16),transparent 70%),linear-gradient(145deg,rgba(30,41,59,.92),rgba(15,23,42,.92));border:1px solid rgba(251,191,36,.25);box-shadow:0 18px 40px -22px rgba(0,0,0,.8)}
.gu-hring{width:170px;height:170px;position:relative}.gu-hring svg{width:100%;height:100%;transform:rotate(-90deg)}
.gu-hring .arc{transition:stroke-dashoffset 1.3s cubic-bezier(.2,.8,.2,1)}
.gu-hring .mid{position:absolute;inset:0;display:grid;place-content:center;text-align:center}
.gu-hring .mid b{font-size:2.6rem;font-weight:900;line-height:1;color:#fff}.gu-hring .mid em{font-style:normal;font-weight:900;font-size:1.1rem}.gu-hring .mid small{font-size:.65rem;color:#94a3b8}
.gu-tiles{display:grid;grid-template-columns:repeat(2,1fr);gap:.6rem}
.gu-tile{display:block;text-decoration:none;border-radius:1rem;padding:.7rem .8rem;background:rgba(15,23,42,.7);border:1px solid rgba(148,163,184,.16);transition:transform .15s,border-color .15s,box-shadow .15s;color:#e2e8f0}
.gu-tile:hover,.gu-tile:focus-visible{transform:translateY(-2px);border-color:var(--tc,#fbbf24);box-shadow:0 10px 22px -14px var(--tc,#fbbf24)}
.gu-tile .t{display:flex;align-items:center;gap:.4rem;font-size:.7rem;color:#94a3b8}.gu-tile .t i{font-style:normal;font-size:1rem}
.gu-tile .v{font-size:1.45rem;font-weight:900;color:#fff;margin:.15rem 0 .3rem}.gu-tile .v span{font-size:.8rem;color:#94a3b8;font-weight:700}
.gu-tile .bar{height:5px;border-radius:99px;background:#0f172a;overflow:hidden}.gu-tile .bar i{display:block;height:100%;border-radius:99px;background:var(--tc,#fbbf24);transition:width 1s cubic-bezier(.2,.8,.2,1)}
@media (max-width:640px){.gu-hero{grid-template-columns:1fr;justify-items:center;text-align:center}.gu-tiles{width:100%}.gu-hring{width:150px;height:150px}}
.gu-hb{display:grid;grid-template-columns:minmax(90px,auto) 1fr auto;gap:.3rem .6rem;align-items:center;font-size:.72rem;color:#cbd5e1}
.gu-hb .tr{height:9px;border-radius:99px;background:#1e293b;overflow:hidden;display:flex}.gu-hb .tr i{display:block;height:100%;transition:width .9s cubic-bezier(.2,.8,.2,1)}
.gu-hb .nm{white-space:nowrap}.gu-hb .nu{color:#94a3b8;font-variant-numeric:tabular-nums}.gu-hbr{display:contents;cursor:default}.gu-hbr:hover .tr{box-shadow:0 0 0 1px #fbbf24}
.gu-bloom{width:100%;max-width:360px;display:block;margin:0 auto}.gu-bloom .gh{fill:rgba(148,163,184,.07);stroke:rgba(148,163,184,.18);stroke-width:.6}
.gu-bloom .pl{transition:transform .25s,filter .25s;transform-origin:150px 150px;cursor:pointer}.gu-bloom .pl:hover,.gu-bloom .pl:focus{transform:scale(1.045);filter:brightness(1.25);outline:none}
.gu-bloom .ms{pointer-events:none}.gu-bloom text{fill:#e2e8f0;font-weight:900;text-anchor:middle}
html.gu-anim .gu-bloom .pl{animation:gu-bl 1s cubic-bezier(.2,.8,.2,1) both}@keyframes gu-bl{from{transform:scale(.2);opacity:0}to{transform:scale(1);opacity:1}}
@media (prefers-reduced-motion:reduce){html.gu-anim .gu-bloom .pl{animation:none}}
.gu-clock{width:100%;max-width:340px;display:block;margin:0 auto}.gu-clock .rg{fill:none;stroke:rgba(148,163,184,.12);stroke-width:1}
.gu-clock .arc{fill:none;stroke-linecap:butt;cursor:pointer;transition:stroke-width .15s,filter .15s}.gu-clock .arc:hover,.gu-clock .arc:focus{stroke-width:11;filter:brightness(1.3);outline:none}
.gu-clock .tk{fill:#64748b;font-size:7px;font-weight:700;text-anchor:middle}.gu-clock .ct{fill:#fff;text-anchor:middle;font-weight:900}
html.gu-anim .gu-clock .arc{animation:gu-ck .9s ease both}@keyframes gu-ck{from{opacity:0}to{opacity:1}}
@media (prefers-reduced-motion:reduce){html.gu-anim .gu-clock .arc{animation:none}}
.gu-tl{display:block;height:auto}.gu-tl .ln{fill:none;stroke:url(#gu-tg);stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round}.gu-tl .ar{fill:url(#gu-ta);opacity:.35}
.gu-tl .nd{cursor:pointer;transition:r .15s,filter .15s}.gu-tl .nd:hover,.gu-tl .nd:focus{r:8;filter:brightness(1.3);outline:none}.gu-tl text{fill:#94a3b8;font-size:8px;text-anchor:middle}.gu-tl .gr{stroke:rgba(148,163,184,.14);stroke-dasharray:3 3}
html.gu-anim .gu-tl .ln{stroke-dasharray:1200;stroke-dashoffset:1200;animation:gu-ln 1.4s ease forwards}@keyframes gu-ln{to{stroke-dashoffset:0}}
@media (prefers-reduced-motion:reduce){html.gu-anim .gu-tl .ln{animation:none;stroke-dasharray:none}}
.gu-stats{display:grid;grid-template-columns:repeat(3,1fr);gap:.5rem;margin-top:.7rem}
.gu-stat{text-align:center;border-radius:.8rem;padding:.5rem .25rem;background:rgba(15,23,42,.7);border:1px solid rgba(148,163,184,.14)}
.gu-stat b{display:block;font-size:1.25rem;font-weight:900;background:linear-gradient(135deg,#fbbf24,#f472b6);-webkit-background-clip:text;background-clip:text;color:transparent}
.gu-stat span{font-size:.65rem;color:#94a3b8}
@keyframes gu-in{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
@keyframes gu-grow{from{opacity:0;transform:scale(.2)}to{opacity:1;transform:scale(1)}}
.gu-duel{display:grid;gap:.35rem;margin-top:.45rem}.gu-dr{display:grid;grid-template-columns:5.5rem 1fr 2.2rem;align-items:center;gap:.5rem;font-size:.7rem;color:#cbd5e1}
.gu-dt{height:.7rem;border-radius:.4rem;background:#1e293b;overflow:hidden}.gu-db{display:block;height:100%;width:var(--w);border-radius:.4rem}.gu-db.a{background:linear-gradient(90deg,#38bdf8,#34d399)}.gu-db.b{background:#64748b}
.gu-anim .gu-db{animation:gu-w .8s cubic-bezier(.2,.8,.2,1) both}@keyframes gu-w{from{width:0}}
.gu-badge{display:inline-block;font-size:.7rem;font-weight:800;border-radius:999px;padding:.05rem .55rem;margin-top:.3rem}.gu-badge.up{background:rgba(52,211,153,.15);color:#34d399}.gu-badge.down{background:rgba(251,191,36,.15);color:#fbbf24}
.gu-sc{width:100%;height:auto;max-height:230px}.gu-pt{fill:#38bdf8;fill-opacity:.45;stroke:#38bdf8;stroke-width:1}.gu-pt:hover,.gu-pt:focus{fill-opacity:1;outline:none}.gu-trend{stroke:#fbbf24;stroke-width:2;stroke-dasharray:5 4;fill:none}.gu-ax{fill:#94a3b8;font-size:8px}
.gu-rib{height:auto;min-width:560px;width:100%}.gu-rc{cursor:default}.gu-rc:hover,.gu-rc:focus{outline:none;filter:brightness(1.3)}.gu-sl{fill:none;stroke:#e2e8f0;stroke-width:1.6;stroke-linejoin:round}.gu-ref{stroke:rgba(148,163,184,.5);stroke-dasharray:3 3}
.gu-mx{display:grid;gap:3px;align-items:stretch;font-size:.68rem;color:#cbd5e1}.gu-mh{text-align:center;font-weight:800;padding:.2rem .1rem;border-bottom:3px solid var(--c,#38bdf8);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.gu-ml{display:flex;flex-direction:column;justify-content:center;padding:.15rem .3rem;min-height:2.1rem}.gu-ml i{display:block;height:3px;border-radius:2px;margin-top:2px;background:linear-gradient(90deg,#fbbf24,#f472b6);width:var(--w)}
.gu-mc{display:flex;align-items:center;justify-content:center;border-radius:.45rem;min-height:2.1rem;font-weight:900;cursor:default}.gu-mc.fit{background:linear-gradient(135deg,#059669,#34d399);color:#022c22}.gu-mc.partial{background:linear-gradient(135deg,#b45309,#fbbf24);color:#451a03}.gu-mc.conflict{background:linear-gradient(135deg,#b91c1c,#f87171);color:#450a0a}.gu-mc.none{background:#1e293b;color:#475569}.gu-mc:hover,.gu-mc:focus{outline:none;filter:brightness(1.25)}
.gu-anim .gu-mc{animation:gu-grow .45s ease both}
.gu-vs{display:flex;height:.8rem;border-radius:.5rem;overflow:hidden;background:#1e293b;gap:2px}.gu-vs b{display:block;height:100%;min-width:4px;transition:filter .2s}.gu-vs b:hover{filter:brightness(1.3)}.gu-anim .gu-vs b{animation:gu-w .8s cubic-bezier(.2,.8,.2,1) both}
.gu-vb{display:inline-block;border-radius:999px;padding:.02rem .5rem;font-size:.65rem;font-weight:800;color:#0f172a}
@media (prefers-reduced-motion:reduce){.gu-mc,.gu-vs b{animation:none}.gu-db{animation:none}.gu-card,.gu-poly,.gu-seg,.gu-col{animation:none}.gu-cell,.gu-tip{transition:none}}`;
    function inject() { if (document.getElementById('gu-css')) return; const de = document.documentElement; de.classList.add('gu-anim'); setTimeout(() => de.classList.remove('gu-anim'), 1200); const st = document.createElement('style'); st.id = 'gu-css'; st.textContent = css; document.head.appendChild(st); }
    // ---------- חלונית מידע משותפת ----------
    let tip = null, cur = null;
    function tipEl() { if (tip && document.body.contains(tip)) return tip; tip = document.createElement('div'); tip.className = 'gu-tip'; tip.setAttribute('role', 'tooltip'); document.body.appendChild(tip); return tip; }
    function showTip(html, x, y) { const t = tipEl(); t.innerHTML = html; t.classList.add('on'); const w = t.offsetWidth, h = t.offsetHeight; t.style.left = Math.max(6, Math.min(window.innerWidth - w - 6, x - w / 2)) + 'px'; t.style.top = Math.max(6, y - h - 12) + 'px'; }
    function hideTip() { if (tip) tip.classList.remove('on'); }
    // חיבור אירועים לכל אלמנט עם data-tip בתוך root (עכבר, מגע ומקלדת)
    function bind(root, onPick) {
        if (!root || root._gu) return; root._gu = true;
        const at = (e, el) => { cur = el; const r = el.getBoundingClientRect(); showTip(el.getAttribute('data-tip'), r.left + r.width / 2, r.top); };
        root.addEventListener('mouseover', e => { const el = e.target.closest('[data-tip]'); if (el && root.contains(el)) at(e, el); });
        root.addEventListener('mouseout', e => { if (e.target.closest('[data-tip]')) hideTip(); });
        root.addEventListener('focusin', e => { const el = e.target.closest('[data-tip]'); if (el) at(e, el); });
        root.addEventListener('focusout', hideTip);
        root.addEventListener('click', e => { const el = e.target.closest('[data-tip]'); if (!el) return; at(e, el); if (onPick && el.getAttribute('data-pick')) onPick(el.getAttribute('data-pick')); });
        if (!bind._s) { bind._s = true; document.addEventListener('scroll', () => { if (cur && document.body.contains(cur) && (cur.matches(':hover') || cur === document.activeElement)) { const r = cur.getBoundingClientRect(); showTip(cur.getAttribute('data-tip'), r.left + r.width / 2, r.top); } else hideTip(); }, { passive: true }); }
    }
    // ---------- רדאר ----------
    // items: [{l: תווית, v: 0-100 או null, t?: טקסט נוסף לחלונית}]
    function radar(items, o) {
        o = o || {}; const S = 300, cx = S / 2, cy = S / 2 + 4, R = 100, n = items.length; if (n < 3) return '';
        const P = (i, r) => { const a = -Math.PI / 2 + i * 2 * Math.PI / n; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; };
        const rings = [25, 50, 75, 100].map(p => `<polygon class="gu-grid" points="${items.map((_, i) => P(i, R * p / 100).map(x => x.toFixed(1)).join(',')).join(' ')}"/>`).join('');
        const axes = items.map((_, i) => { const p = P(i, R); return `<line class="gu-axis" x1="${cx}" y1="${cy}" x2="${p[0].toFixed(1)}" y2="${p[1].toFixed(1)}"/>`; }).join('');
        const pts = items.map((it, i) => P(i, R * Math.max(0, Math.min(100, it.v == null ? 0 : it.v)) / 100));
        const poly = `<polygon class="gu-poly" points="${pts.map(p => p.map(x => x.toFixed(1)).join(',')).join(' ')}"/>`;
        const dots = items.map((it, i) => { const p = pts[i], tip = '<b>' + esc(it.l) + '</b><br>' + (it.v == null ? L('אין עדיין מספיק נתונים', 'Not enough data yet') : Math.round(it.v) + ' / 100') + (it.t ? '<br><span style="color:#94a3b8">' + esc(it.t) + '</span>' : ''); return it.v == null ? '' : `<circle class="gu-dot" cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="4.5" tabindex="0" data-tip="${esc(tip)}" ${o.pick ? 'data-pick="' + esc(it.id || it.l) + '"' : ''}/>`; }).join('');
        const labs = items.map((it, i) => { const p = P(i, R + 22); return `<text class="gu-lab ${it.v == null ? 'na' : ''}" x="${p[0].toFixed(1)}" y="${(p[1] + 3).toFixed(1)}" data-tip="${esc('<b>' + esc(it.l) + '</b><br>' + (it.v == null ? L('אין עדיין מספיק נתונים', 'Not enough data yet') : Math.round(it.v) + ' / 100'))}">${esc(it.l)}</text>`; }).join('');
        return `<svg class="gu-radar" viewBox="0 0 ${S} ${S + 10}" role="img" aria-label="${esc(o.label || '')}"><defs><radialGradient id="gu-g"><stop offset="0" stop-color="#f472b6"/><stop offset="1" stop-color="#f59e0b"/></radialGradient></defs>${rings}${axes}${poly}${dots}${labs}</svg>`;
    }
    // ---------- מפת חום שנתית ----------
    // data: {YYYY-MM-DD: {v: 0..1 או null, t: טקסט}}; מציג 53 שבועות עד היום. שבוע מתחיל ביום ראשון.
    const SC = ['#1e293b', '#3f3a1c', '#7c5a0e', '#d98a0a', '#fbbf24'];
    function heat(data, o) {
        o = o || {}; const today = o.today, CS = 11, GAP = 3, W = 53, d0 = new Date(today + 'T00:00:00Z'); d0.setUTCDate(d0.getUTCDate() - d0.getUTCDay() - 52 * 7);
        const fmt = d => d.toISOString().slice(0, 10), mon = L(['ינו׳', 'פבר׳', 'מרץ', 'אפר׳', 'מאי', 'יוני', 'יולי', 'אוג׳', 'ספט׳', 'אוק׳', 'נוב׳', 'דצמ׳'], ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']);
        let cells = '', labs = '', last = -1, n = 0, act = 0;
        for (let w = 0; w < W; w++) for (let d = 0; d < 7; d++) {
            const dt = new Date(d0.getTime() + (w * 7 + d) * 86400000), ds = fmt(dt); if (ds > today) continue; n++;
            const x = w * (CS + GAP), y = 12 + d * (CS + GAP), e = data[ds], v = e && e.v != null ? e.v : null, lvl = v == null ? 0 : v >= 0.999 ? 4 : v >= 0.66 ? 3 : v >= 0.33 ? 2 : 1; if (v != null && v > 0) act++;
            if (d === 0 && dt.getUTCMonth() !== last && dt.getUTCDate() <= 7) { last = dt.getUTCMonth(); labs += `<text class="gu-mon" x="${x}" y="8">${esc(mon[last])}</text>`; }
            const tip = '<b>' + esc(ds) + '</b><br>' + (e && e.t ? esc(e.t) : L('אין רישום', 'No entries'));
            cells += `<rect class="gu-cell" x="${x}" y="${y}" width="${CS}" height="${CS}" rx="2.5" fill="${SC[lvl]}" tabindex="${lvl ? 0 : -1}" data-tip="${esc(tip)}" ${o.pick ? 'data-pick="' + ds + '"' : ''}/>`;
        }
        const wd = W * (CS + GAP), ht = 12 + 7 * (CS + GAP);
        return { svg: `<div class="gu-scroll"><svg class="gu-heat" viewBox="0 0 ${wd} ${ht}" role="img" aria-label="${esc(o.label || '')}">${labs}${cells}</svg></div>`, days: n, active: act };
    }
    function legend() { return `<div class="gu-leg"><span>${L('פחות', 'Less')}</span>${SC.map(c => `<b style="background:${c}"></b>`).join('')}<span>${L('יותר', 'More')}</span></div>`; }
    // ---------- טבעת מקטעים (חלוקה לשלושה חלקים ומספר במרכז) ----------
    // parts: [{l, v, c}]
    function ring(parts, o) {
        o = o || {}; const S = 160, R = 58, W = 16, C = 2 * Math.PI * R, tot = parts.reduce((a, p) => a + Math.max(0, p.v), 0) || 1; let off = 0, segs = '';
        parts.forEach(p => { if (p.v <= 0) return; const len = Math.max(3.5, p.v / tot * C), gap = len > 6 ? 3 : 0, tip = '<b>' + esc(p.l) + '</b><br>' + p.v.toLocaleString(lang() === 'en' ? 'en-US' : 'he-IL') + ' (' + Math.round(p.v / tot * 100) + '%)';
            segs += `<circle class="gu-seg" cx="80" cy="80" r="${R}" fill="none" stroke="${p.c}" stroke-width="${W}" stroke-linecap="butt" stroke-dasharray="${Math.max(0, len - gap).toFixed(2)} ${C.toFixed(2)}" stroke-dashoffset="${(-off).toFixed(2)}" transform="rotate(-90 80 80)" tabindex="0" data-tip="${esc(tip)}"/>`; off += len; });
        return `<svg viewBox="0 0 ${S} ${S}" class="gu-ring" role="img" aria-label="${esc(o.label || '')}"><circle cx="80" cy="80" r="${R}" fill="none" stroke="#1e293b" stroke-width="${W}"/>${segs}<text x="80" y="${o.sub ? 78 : 86}" text-anchor="middle" fill="#fff" font-size="26" font-weight="900" class="gu-ring-n" data-n="${esc(o.center == null ? '' : o.center)}">${esc(o.center == null ? '' : o.center)}</text>${o.sub ? `<text x="80" y="98" text-anchor="middle" fill="#94a3b8" font-size="10">${esc(o.sub)}</text>` : ''}</svg>`;
    }
    // ---------- עמודות (פעילות לפי יום) ----------
    // data: [{l: תווית ציר, v: מספר, tip: טקסט}]
    function columns(data, o) {
        o = o || {}; const W = 320, H = 120, pd = 18, n = data.length, mx = Math.max(1, ...data.map(d => d.v)), bw = (W - 2 * 6) / n; let out = '';
        data.forEach((d, i) => { const h = Math.max(d.v > 0 ? 3 : 0, d.v / mx * (H - pd - 14)), x = 6 + i * bw, y = H - pd - h; out += `<rect class="gu-col" x="${(x + bw * 0.15).toFixed(1)}" y="${y.toFixed(1)}" width="${(bw * 0.7).toFixed(1)}" height="${h.toFixed(1)}" rx="3" fill="${d.v > 0 ? 'url(#gu-cg)' : '#1e293b'}" style="animation-delay:${(i * 30)}ms" tabindex="0" data-tip="${esc('<b>' + esc(d.l) + '</b><br>' + (d.tip || d.v))}"/>`; if (n <= 16 || i % 2 === 0) out += `<text x="${(x + bw / 2).toFixed(1)}" y="${H - 4}" text-anchor="middle" font-size="8.5" fill="#94a3b8">${esc(d.l)}</text>`; });
        return `<svg viewBox="0 0 ${W} ${H}" class="gu-cols" role="img" aria-label="${esc(o.label || '')}"><defs><linearGradient id="gu-cg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fbbf24"/><stop offset="1" stop-color="#ec4899"/></linearGradient></defs><line x1="6" y1="${H - pd}" x2="${W - 6}" y2="${H - pd}" stroke="rgba(148,163,184,.25)"/>${out}</svg>`;
    }
    // ---------- דמות גוף (מפת שרירים): חזית וגב. vals: {muscle: {v: מספר סטים, c: צבע, tip}}; zones סטטי ----------
    const Z = { front: [['shoulders', 'c', 36, 50, 10, 10], ['shoulders', 'c', 84, 50, 10, 10], ['chest', 'r', 43, 42, 34, 22], ['core', 'r', 47, 68, 26, 38], ['biceps', 'e', 25, 72, 7, 16], ['biceps', 'e', 95, 72, 7, 16], ['forearms', 'e', 19, 106, 6, 16], ['forearms', 'e', 101, 106, 6, 16], ['quads', 'e', 49, 148, 11, 30], ['quads', 'e', 71, 148, 11, 30], ['calves', 'e', 47, 196, 8, 20], ['calves', 'e', 73, 196, 8, 20]],
        back: [['shoulders', 'c', 36, 50, 10, 10], ['shoulders', 'c', 84, 50, 10, 10], ['back', 'r', 42, 42, 36, 44], ['triceps', 'e', 25, 72, 7, 16], ['triceps', 'e', 95, 72, 7, 16], ['forearms', 'e', 19, 106, 6, 16], ['forearms', 'e', 101, 106, 6, 16], ['ham', 'r', 43, 104, 34, 20], ['ham', 'e', 49, 148, 10, 22], ['ham', 'e', 71, 148, 10, 22], ['calves', 'e', 47, 196, 8, 20], ['calves', 'e', 73, 196, 8, 20]] };
    function body(vals, o) {
        o = o || {}; const mk = side => { let out = '<circle cx="60" cy="20" r="12" fill="#1e293b" stroke="#334155"/><rect x="54" y="30" width="12" height="8" fill="#1e293b"/>' + (side === 'back' ? '' : ''); Z[side].forEach(z => { const v = vals[z[0]] || { c: '#1e293b', tip: '' }; const at = `class="gu-zone" fill="${v.c}" stroke="#0b1220" stroke-width="1.5" tabindex="0" data-tip="${esc(v.tip)}"`;
            out += z[1] === 'c' ? `<circle cx="${z[2]}" cy="${z[3]}" r="${z[4]}" ${at}/>` : z[1] === 'r' ? `<rect x="${z[2]}" y="${z[3]}" width="${z[4]}" height="${z[5]}" rx="8" ${at}/>` : `<ellipse cx="${z[2]}" cy="${z[3]}" rx="${z[4]}" ry="${z[5]}" ${at}/>`; });
            return `<svg viewBox="0 0 120 222" class="gu-body" role="img" aria-label="${esc((side === 'front' ? o.front : o.back) || '')}">${out}</svg>`; };
        return `<div class="gu-bodies"><figure>${mk('front')}<figcaption>${esc(o.frontCap || '')}</figcaption></figure><figure>${mk('back')}<figcaption>${esc(o.backCap || '')}</figcaption></figure></div>`;
    }

    // ---------- דו-קרב עם/בלי: שני פסים מול קנה מידה משותף ושבב הפרש ----------
    // o: {a:{v,n,l}, b:{v,n,l}, max, label}
    function duel(o) {
        const mx = o.max || Math.max(o.a.v, o.b.v, 1), d = Math.round((o.a.v - o.b.v) * 10) / 10, row = (x, c) => `<div class="gu-dr"><span>${esc(x.l)} <small>(${x.n})</small></span><div class="gu-dt" data-tip="${esc('<b>' + x.l + '</b><br>' + x.v + ' / ' + mx)}"><i class="gu-db ${c}" style="--w:${Math.min(100, Math.max(2, x.v / mx * 100)).toFixed(1)}%"></i></div><b>${x.v}</b></div>`;
        return `<div class="gu-duel" role="img" aria-label="${esc(o.label || '')}">${row(o.a, 'a')}${row(o.b, 'b')}</div><span class="gu-badge ${d >= 0 ? 'up' : 'down'}"><bdi dir="ltr">${d >= 0 ? '+' : ''}${d}</bdi></span>`;
    }
    // ---------- פיזור עם קו מגמה (ריבועים פחותים) ----------
    // pts: [[x,y]], o: {xmin,xmax,ymin,ymax,xl,yl,label}
    function scatter(pts, o) {
        o = o || {}; const W = 320, H = 190, l = 30, b = 24, t = 8, r = 8, n = pts.length; if (!n) return '';
        const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), x0 = o.xmin != null ? o.xmin : Math.min(...xs), x1 = o.xmax != null ? o.xmax : Math.max(...xs), y0 = o.ymin != null ? o.ymin : Math.min(...ys), y1 = o.ymax != null ? o.ymax : Math.max(...ys);
        const X = v => l + (v - x0) / ((x1 - x0) || 1) * (W - l - r), Y = v => H - b - (v - y0) / ((y1 - y0) || 1) * (H - b - t);
        const mx = xs.reduce((a, c) => a + c, 0) / n, my = ys.reduce((a, c) => a + c, 0) / n; let sxy = 0, sxx = 0; pts.forEach(p => { sxy += (p[0] - mx) * (p[1] - my); sxx += (p[0] - mx) ** 2; }); const k = sxx ? sxy / sxx : 0, c0 = my - k * mx;
        const ax = `<line x1="${l}" y1="${H - b}" x2="${W - r}" y2="${H - b}" stroke="rgba(148,163,184,.3)"/><line x1="${l}" y1="${t}" x2="${l}" y2="${H - b}" stroke="rgba(148,163,184,.3)"/>` + [x0, x1].map(v => `<text class="gu-ax" x="${X(v).toFixed(1)}" y="${H - b + 11}" text-anchor="middle">${Math.round(v * 10) / 10}</text>`).join('') + [y0, y1].map(v => `<text class="gu-ax" x="${l - 4}" y="${(Y(v) + 3).toFixed(1)}" text-anchor="end">${Math.round(v * 10) / 10}</text>`).join('') + `<text class="gu-ax" x="${(l + W - r) / 2}" y="${H - 3}" text-anchor="middle">${esc(o.xl || '')}</text><text class="gu-ax" x="6" y="${t + 4}">${esc(o.yl || '')}</text>`;
        const dots = pts.map(p => `<circle class="gu-pt" cx="${X(p[0]).toFixed(1)}" cy="${Y(p[1]).toFixed(1)}" r="4" tabindex="0" data-tip="${esc((o.xl || 'x') + ': ' + p[0] + '<br>' + (o.yl || 'y') + ': ' + p[1])}"/>`).join('');
        const ya = Math.min(y1, Math.max(y0, c0 + k * x0)), yb = Math.min(y1, Math.max(y0, c0 + k * x1));
        return `<svg viewBox="0 0 ${W} ${H}" class="gu-sc" role="img" aria-label="${esc(o.label || '')}">${ax}${dots}<line class="gu-trend" x1="${X(x0).toFixed(1)}" y1="${Y(ya).toFixed(1)}" x2="${X(x1).toFixed(1)}" y2="${Y(yb).toFixed(1)}"/></svg>`;
    }
    // ---------- סרט הימים: צבע = מצב רוח, קו = שעות שינה, נקודה = אימון ----------
    // rows: [{ds, mood, sleep, trained}]
    function ribbon(rows, o) {
        o = o || {}; const n = rows.length, cw = 18, W = n * cw + 24, H = 118, MC = ['#ef4444', '#f97316', '#fbbf24', '#84cc16', '#34d399'], S0 = 3, S1 = 10, sy = v => 96 - (Math.min(S1, Math.max(S0, v)) - S0) / (S1 - S0) * 52;
        let cells = '', dots = '', pts = [], segs = []; rows.forEach((r, i) => { const x = 12 + i * cw, tip = '<b>' + esc(r.ds) + '</b><br>' + L('מצב רוח', 'Mood') + ': ' + (r.mood == null ? '–' : r.mood) + '<br>' + L('שינה', 'Sleep') + ': ' + (r.sleep == null ? '–' : r.sleep) + '<br>' + L('אימון', 'Workout') + ': ' + (r.trained ? '✔' : '–');
            cells += `<rect class="gu-rc" x="${x}" y="22" width="${cw - 3}" height="${r.mood == null ? 6 : 12 + r.mood * 2}" rx="3" fill="${r.mood == null ? '#1e293b' : MC[r.mood - 1]}" tabindex="0" data-tip="${esc(tip)}"/>`; if (r.trained) dots += `<circle cx="${x + (cw - 3) / 2}" cy="10" r="4" fill="#fbbf24"/>`;
            if (r.sleep != null) pts.push([x + (cw - 3) / 2, sy(r.sleep)]); else { if (pts.length) segs.push(pts); pts = []; } }); if (pts.length) segs.push(pts);
        const line = segs.map(g => g.length > 1 ? `<polyline class="gu-sl" points="${g.map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ')}"/>` : `<circle cx="${g[0][0]}" cy="${g[0][1]}" r="2.5" fill="#e2e8f0"/>`).join('');
        return `<div class="gu-scroll"><svg viewBox="0 0 ${W} ${H}" class="gu-rib" role="img" aria-label="${esc(o.label || '')}"><line class="gu-ref" x1="8" y1="${sy(7).toFixed(1)}" x2="${W - 8}" y2="${sy(7).toFixed(1)}"/><text class="gu-ax" x="${W - 8}" y="${(sy(7) - 3).toFixed(1)}" text-anchor="end">7h</text>${cells}${dots}${line}</svg></div>`;
    }

    // ---------- מטריצת כיסוי: שורות = צרכים, עמודות = מפלגות ----------
    // o: {rows:[{l, v(0-1)}], cols:[{l, c}], cells[r][c]: {k:'fit'|'partial'|'conflict'|'none', tip}, label}
    function matrix(o) {
        const n = o.cols.length, g = `grid-template-columns:minmax(5.5rem,1.4fr) repeat(${n},minmax(2.2rem,1fr))`, ic = { fit: '✔', partial: '◐', conflict: '⚠', none: '' };
        let h = `<div class="gu-mx" style="${g}" role="img" aria-label="${esc(o.label || '')}"><div></div>` + o.cols.map(c => `<div class="gu-mh" style="--c:${esc(c.c)}" title="${esc(c.l)}">${esc(c.l)}</div>`).join('');
        o.rows.forEach((r, i) => { h += `<div class="gu-ml"><span>${esc(r.l)}</span><i style="--w:${Math.round(Math.max(0.04, r.v) * 100)}%"></i></div>` + o.cells[i].map((c, j) => `<div class="gu-mc ${c.k}" style="animation-delay:${(i * 40 + j * 30)}ms" tabindex="0" data-tip="${esc(c.tip || '')}">${ic[c.k] || ''}</div>`).join(''); });
        return h + '</div>';
    }
    // ---------- פס מקוטע (חלוקה לפי מקטעים) ----------
    function vstrip(parts, o) { const tot = parts.reduce((a, p) => a + Math.max(0, p.v), 0) || 1; return `<div class="gu-vs" role="img" aria-label="${esc((o && o.label) || '')}">` + parts.filter(p => p.v > 0).map(p => `<b style="width:${(p.v / tot * 100).toFixed(1)}%;background:${p.c}" tabindex="0" data-tip="${esc('<b>' + p.l + '</b><br>' + p.v)}"></b>`).join('') + '</div>'; }
    // ---------- ספירה מונפשת ----------
    function countUp(el, to, ms) { if (!el) return; to = Number(to) || 0; if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) { el.textContent = Math.round(to); return; } const t0 = performance.now(); (function f(t) { const k = Math.min(1, (t - t0) / (ms || 800)), e = 1 - Math.pow(1 - k, 3); el.textContent = Math.round(to * e); if (k < 1) requestAnimationFrame(f); })(t0); }
    function endScroll(root) { if (root) root.querySelectorAll('.gu-scroll').forEach(e => { e.scrollLeft = e.scrollWidth; }); }
    // ---------- פתיח דף הבית: טבעת ציון גדולה ואריחים חיים ----------
    // ring: {v: 0..100 או null, letter, color, cap}; tiles: [{href, icon, label, n, of, pct, color, sub}]
    function hero(ring, tiles) {
        const C = 2 * Math.PI * 70, v = ring.v == null ? 0 : Math.max(0, Math.min(100, ring.v)), col = ring.color || '#fbbf24';
        const svg = `<svg viewBox="0 0 170 170" aria-hidden="true"><circle cx="85" cy="85" r="70" fill="none" stroke="#0f172a" stroke-width="14"/><circle class="arc" cx="85" cy="85" r="70" fill="none" stroke="${col}" stroke-width="14" stroke-linecap="round" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${C.toFixed(1)}" data-off="${(C * (1 - v / 100)).toFixed(1)}"/></svg>`;
        const mid = ring.v == null ? `<div class="mid"><small>${esc(ring.cap)}</small><b style="font-size:1rem;color:#94a3b8">${esc(L('אין עדיין נתונים', 'No data yet'))}</b></div>` : `<div class="mid"><b data-n="${Math.round(v)}">0</b><em style="color:${col}">${esc(ring.letter)}</em><small>${esc(ring.cap)}</small></div>`;
        const tl = tiles.map(t => `<a class="gu-tile" href="${esc(t.href)}" style="--tc:${t.color || '#fbbf24'}"><div class="t"><i>${t.icon}</i>${esc(t.label)}</div><div class="v"><span data-n="${t.n}">0</span>${t.of != null ? `<span> / ${t.of}</span>` : ''}</div><div class="bar"><i style="width:0" data-w="${Math.max(0, Math.min(100, t.pct || 0))}"></i></div>${t.sub ? `<div style="font-size:.62rem;color:#64748b;margin-top:.25rem">${esc(t.sub)}</div>` : ''}</a>`).join('');
        return `<div class="gu-hero"><div class="gu-hring" role="img" aria-label="${esc(ring.cap + ' ' + (ring.v == null ? '' : Math.round(v)))}">${svg}${mid}</div><div class="gu-tiles">${tl}</div></div>`;
    }
    // מפעיל את ההנפשות של hero אחרי שהוכנס ל-DOM
    function heroGo(root) { if (!root) return; const red = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
        requestAnimationFrame(() => { root.querySelectorAll('.arc').forEach(a => { a.style.strokeDashoffset = a.getAttribute('data-off'); }); root.querySelectorAll('.bar i').forEach(b => { b.style.width = b.getAttribute('data-w') + '%'; }); });
        root.querySelectorAll('[data-n]').forEach(e => countUp(e, e.getAttribute('data-n'), red ? 0 : 1000)); }
    // ---------- עמודות אופקיות מוערמות: rows [{l, parts:[{v,c,t}], total, num, tip}] ----------
    function hbars(rows, o) {
        o = o || {}; return `<div class="gu-hb" role="list" aria-label="${esc(o.label || '')}">` + rows.map(r => { const tot = Math.max(1, r.total || r.parts.reduce((a, p) => a + p.v, 0));
            return `<div class="gu-hbr" role="listitem"><span class="nm">${esc(r.l)}</span><span class="tr" tabindex="0" data-tip="${esc(r.tip || '')}">${r.parts.map(p => `<i style="width:${(p.v / tot * 100).toFixed(1)}%;background:${p.c}"></i>`).join('')}</span><span class="nu">${esc(r.num || '')}</span></div>`; }).join('') + '</div>';
    }
    // ---------- "פריחה": תרשים ורדים רדיאלי. items [{l, total, a (נלמדו), b (נשלטות), c, tip, id}] ----------
    // כל עלה-כותרת = נושא. הצל האפור = גודל הנושא (יחסי לגדול ביותר), הצבעוני = שיעור הנלמדות, הליבה הבהירה = נשלטות.
    function bloom(items, o) {
        o = o || {}; const n = items.length; if (n < 3) return ''; const cx = 150, cy = 150, R0 = 26, R1 = o.labels ? 118 : 128, mxT = Math.max(1, ...items.map(i => i.total)), step = 2 * Math.PI / n, gap = Math.min(0.05, step * 0.12);
        const pt = (r, a) => [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
        const wedge = (r, i) => { const a0 = -Math.PI / 2 + i * step + gap, a1 = -Math.PI / 2 + (i + 1) * step - gap, p0 = pt(R0, a0), p1 = pt(r, a0), p2 = pt(r, a1), p3 = pt(R0, a1); return `M${p0[0].toFixed(1)} ${p0[1].toFixed(1)}L${p1[0].toFixed(1)} ${p1[1].toFixed(1)}A${r.toFixed(1)} ${r.toFixed(1)} 0 0 1 ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}L${p3[0].toFixed(1)} ${p3[1].toFixed(1)}A${R0} ${R0} 0 0 0 ${p0[0].toFixed(1)} ${p0[1].toFixed(1)}Z`; };
        let g = '', f = '', m = '';
        items.forEach((it, i) => { const rT = R0 + (R1 - R0) * Math.sqrt(it.total / mxT), fa = it.total ? it.a / it.total : 0, fb = it.total ? it.b / it.total : 0, rA = R0 + (rT - R0) * fa, rB = R0 + (rT - R0) * fb;
            g += `<path class="gh" d="${wedge(rT, i)}"/>`;
            f += `<path class="pl" tabindex="0" role="button" d="${wedge(Math.max(R0 + 1.5, rA), i)}" fill="${it.c || '#fbbf24'}" fill-opacity="${it.a ? .85 : .12}" data-tip="${esc(it.tip || it.l)}" ${o.click ? `onclick="${o.click}('${esc(it.id)}')" onkeydown="if(event.key==='Enter')${o.click}('${esc(it.id)}')"` : ''}/>`;
            if (it.b) m += `<path class="ms" d="${wedge(Math.max(R0 + 1.5, rB), i)}" fill="#fff" fill-opacity=".55"/>`; });
        let lb = ''; if (o.labels) items.forEach((it, i) => { if (!it.s) return; const am = -Math.PI / 2 + (i + .5) * step, p = pt(R1 + 11, am); lb += `<text x="${p[0].toFixed(1)}" y="${(p[1] + 2.5).toFixed(1)}" font-size="7.5" style="fill:#94a3b8">${esc(it.s)}</text>`; });
        return `<svg class="gu-bloom" viewBox="0 0 300 300" role="img" aria-label="${esc(o.label || '')}">${lb}${g}${f}${m}<circle cx="150" cy="150" r="${R0 - 3}" fill="#0f172a" stroke="rgba(251,191,36,.35)"/><text x="150" y="${o.sub ? 151 : 156}" font-size="15">${esc(o.center || '')}</text>${o.sub ? `<text x="150" y="164" font-size="6.5" style="fill:#94a3b8;font-weight:700">${esc(o.sub)}</text>` : ''}</svg>`;
    }
    // ---------- שעון טבעות: כל טבעת = יום (הישן בפנים, היום בחוץ), 24 שעות סביב, חצות למעלה. rows [{l, segs:[{s,e,c,tip}]}] (s,e בדקות) ----------
    function clock(rows, o) {
        o = o || {}; const n = rows.length; if (!n) return ''; const cx = 150, cy = 150, r0 = 44, r1 = 128, sw = Math.min(9, (r1 - r0) / n - 2);
        const ang = m => -Math.PI / 2 + m / 1440 * 2 * Math.PI, pt = (r, a) => [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
        let g = '', a = '';
        rows.forEach((row, i) => { const r = r0 + (r1 - r0) * (n === 1 ? 1 : i / (n - 1)); g += `<circle class="rg" cx="${cx}" cy="${cy}" r="${r.toFixed(1)}"/>`;
            (row.segs || []).forEach(s => { const e = Math.min(1439.5, s.e), st = Math.max(0, s.s); if (e <= st) return; const p0 = pt(r, ang(st)), p1 = pt(r, ang(e)), big = (e - st) > 720 ? 1 : 0;
                a += `<path class="arc" tabindex="0" d="M${p0[0].toFixed(1)} ${p0[1].toFixed(1)}A${r.toFixed(1)} ${r.toFixed(1)} 0 ${big} 1 ${p1[0].toFixed(1)} ${p1[1].toFixed(1)}" stroke="${s.c}" stroke-width="${sw.toFixed(1)}" data-tip="${esc('<b>' + row.l + '</b><br>' + (s.tip || ''))}"/>`; }); });
        const tk = [0, 6, 12, 18].map(h => { const p = pt(r1 + 13, ang(h * 60)); return `<text class="tk" x="${p[0].toFixed(1)}" y="${(p[1] + 2.5).toFixed(1)}">${String(h).padStart(2, '0')}:00</text>`; }).join('');
        return `<svg class="gu-clock" viewBox="0 0 300 300" role="img" aria-label="${esc(o.label || '')}">${g}${a}${tk}<text class="ct" x="150" y="${o.sub ? 148 : 155}" font-size="22">${esc(o.center || '')}</text>${o.sub ? `<text class="ct" x="150" y="162" font-size="7.5" style="fill:#94a3b8">${esc(o.sub)}</text>` : ''}</svg>`;
    }
    // ---------- ציר זמן: קו ציונים עם נקודות צבעוניות. items [{l, v (0..100 או null), c, tip}] ----------
    function timeline(items, o) {
        o = o || {}; const n = items.length; if (!n) return ''; const step = 48, W = Math.max(300, n * step + 24), H = 130, top = 16, bot = 100, x = i => 24 + i * step, y = v => bot - v / 100 * (bot - top);
        const pts = items.map((it, i) => it.v == null ? null : [x(i), y(it.v)]); let d = '', a = '', seg = [];
        const flush = () => { if (seg.length > 1) { d += 'M' + seg.map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L'); a += 'M' + seg[0][0].toFixed(1) + ' ' + bot + 'L' + seg.map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L') + 'L' + seg[seg.length - 1][0].toFixed(1) + ' ' + bot + 'Z'; } seg = []; };
        pts.forEach(p => { if (p) seg.push(p); else flush(); }); flush();
        const grid = [25, 50, 75].map(v => `<line class="gr" x1="10" x2="${W - 10}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}"/><text x="8" y="${(y(v) - 2).toFixed(1)}" style="text-anchor:start;font-size:6px">${v}</text>`).join('');
        const nodes = items.map((it, i) => pts[i] ? `<circle class="nd" tabindex="0" cx="${pts[i][0].toFixed(1)}" cy="${pts[i][1].toFixed(1)}" r="5.5" fill="${it.c || '#fbbf24'}" stroke="#0f172a" stroke-width="2" data-tip="${esc(it.tip || it.l)}"/>` : `<circle class="nd" tabindex="0" cx="${x(i)}" cy="${bot}" r="3.5" fill="#475569" data-tip="${esc(it.tip || it.l)}"/>`).join('');
        const labs = items.map((it, i) => `<text x="${x(i)}" y="${H - 14}">${esc(it.l)}</text>${it.s ? `<text x="${x(i)}" y="${H - 5}" style="font-size:6.5px">${esc(it.s)}</text>` : ''}`).join('');
        return `<div class="gu-scroll" data-end="1"><svg class="gu-tl" viewBox="0 0 ${W} ${H}" style="min-width:${W}px;width:100%" role="img" aria-label="${esc(o.label || '')}"><defs><linearGradient id="gu-tg" x1="0" x2="1"><stop offset="0" stop-color="#38bdf8"/><stop offset="1" stop-color="#fbbf24"/></linearGradient><linearGradient id="gu-ta" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fbbf24"/><stop offset="1" stop-color="#fbbf24" stop-opacity="0"/></linearGradient></defs>${grid}<path class="ar" d="${a}"/><path class="ln" d="${d}"/>${nodes}${labs}</svg></div>`;
    }
    window.GOVUI = { matrix, vstrip, duel, scatter, ribbon, timeline, clock, bloom, hbars, hero, heroGo, body, ring, columns, endScroll, inject, radar, heat, legend, bind, countUp, showTip, hideTip, esc, L, SC };
})();
