/* ממשל אישי - מעקב אוטומטי (v0.60.46): חיבור מדדים מכל תחום (לימוד שפה, תזונה, הרגלים, יומן לימוד) להבטחות, לסוגיות ולמשימות.
   מדד = ערך יומי שמחושב מהנתונים הקיימים. הבטחה עם מעקב מקבלת רשומות ביצוע אוטומטיות (auto:true) בכל טעינת עמוד, ורשומות ידניות לא נמחקות.
   לסוגיה ולמשימה נוצר קישור ומוצג התקדמות המדד, בלי עדכון אוטומטי של הסטטוס שלהן (ההכרעה נשארת שלך). הערכים הם דיווח עצמי או הערכה אוטומטית. */
(function () {
    'use strict';
    const G = window.GOV; if (!G || G.autotrack) return;
    const KEY = 'gov_tracks', esc = G.esc || (s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])));
    const rd = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v == null ? d : v; } catch (e) { return d; } };
    const all = () => { const v = rd(KEY, []); return Array.isArray(v) ? v.filter(t => t && typeof t === 'object' && /^[a-z0-9_-]{4,40}$/.test(t.id)) : []; };
    const saveAll = l => { try { localStorage.setItem(KEY, JSON.stringify(l.slice(-200))); if (G.changed) G.changed(); return true; } catch (e) { return false; } };
    const xpDay = (key, d) => { const o = rd(key, {}), x = o && o.days && o.days[d]; return x ? Object.keys(x).reduce((a, k) => a + (Number(x[k]) || 0), 0) : 0; };
    const REG = {
        'lang.pt.days': { label: 'ימי לימוד פורטוגזית (אוטומטי)', unit: 'ימים', daily: d => xpDay('gov_level', d) > 0 ? 1 : 0 },
        'lang.pt.xp': { label: 'נקודות לימוד פורטוגזית', unit: 'נק׳', daily: d => xpDay('gov_level', d) },
        'lang.en.days': { label: 'ימי לימוד אנגלית (אוטומטי)', unit: 'ימים', daily: d => xpDay('gov_level_en', d) > 0 ? 1 : 0 },
        'lang.en.xp': { label: 'נקודות לימוד אנגלית', unit: 'נק׳', daily: d => xpDay('gov_level_en', d) },
        'lang.mins': { label: 'דקות לימוד שפות שנרשמו ביומן', unit: 'דק׳', daily: d => { try { return G.langs.log.all().filter(l => l.date === d).reduce((a, l) => a + l.mins, 0); } catch (e) { return 0; } } },
        'train.days': { label: 'ימים שהתאמנתי (סומן בוצע)', unit: 'ימים', daily: d => { const o = rd('gov_train', {}); return o && Array.isArray(o[d]) && o[d].some(e => e && e.d === true) ? 1 : 0; } },
        'nutri.days': { label: 'ימים שרשמתי תזונה', unit: 'ימים', daily: d => { const o = rd('gov_nutri_days', {}); return o && Array.isArray(o[d]) && o[d].length ? 1 : 0; } }
    };
    const dyn = key => { const m = /^hab:([a-z0-9_-]+)$/.exec(key); if (!m) return null; const h = G.habits && G.habits.get(m[1]); return h ? { label: 'הרגל: ' + h.name, unit: 'ימים', daily: d => (h.days || []).includes(d) ? 1 : 0 } : null; };
    const metric = key => REG[key] || dyn(key);
    const metrics = () => Object.keys(REG).map(k => ({ key: k, label: REG[k].label, unit: REG[k].unit })).concat((G.habits ? G.habits.all() : []).filter(h => !h.paused).map(h => ({ key: 'hab:' + h.id, label: 'הרגל: ' + h.name, unit: 'ימים' })));
    const monthDays = mk => { const out = [], td = G.localDate(), [y, m] = mk.split('-').map(Number), n = new Date(y, m, 0).getDate(); for (let i = 1; i <= n; i++) { const d = mk + '-' + String(i).padStart(2, '0'); if (d <= td) out.push(d); } return out; };
    const daily = (key, mk) => { const m = metric(key); if (!m) return []; return monthDays(mk).map(d => ({ at: d, value: Math.round(Number(m.daily(d)) || 0) })).filter(e => e.value >= 1); };
    const progress = t => { const m = metric(t.metric); if (!m) return null; const v = daily(t.metric, t.month).reduce((a, e) => a + e.value, 0); return { value: v, target: t.target, pct: t.target ? Math.min(100, Math.round(v / t.target * 100)) : 0, unit: t.unit || m.unit, label: m.label }; };
    const monthEnd = mk => { const [y, m] = mk.split('-').map(Number); return mk + '-' + String(new Date(y, m, 0).getDate()).padStart(2, '0'); };
    function create(o) {
        o = o || {}; const m = metric(o.metric), kind = ['promise', 'issue', 'task'].includes(o.kind) ? o.kind : 'promise', title = String(o.title || '').trim().slice(0, 200), target = Math.round(Number(o.target)), mk = G.localDate().slice(0, 7);
        if (!m) return { ok: false, error: 'מדד לא מוכר.' }; if (title.length < 3) return { ok: false, error: 'נסח כותרת (לפחות 3 תווים).' }; if (!(target >= 1 && target <= 100000)) return { ok: false, error: 'הזן יעד חיובי.' };
        const why = 'מעקב אוטומטי: ' + m.label + ', יעד ' + target + ' ' + m.unit + ' עד סוף החודש.'; let ref = null;
        if (kind === 'promise') ref = G.promises.save({ text: title, month: mk, why, crit: { type: 'count', target, unit: m.unit, every: 7, base: 0, log: [] } });
        else if (kind === 'issue') ref = G.issues.save({ title, severity: 2, horizon: 'month', detail: why });
        else ref = G.tasks.save({ text: title, mode: 'by', due: monthEnd(mk), note: why });
        if (!ref) return { ok: false, error: 'היצירה נכשלה (בדוק את החודש והנתונים).' };
        const t = { id: 't' + Math.random().toString(36).slice(2, 10), metric: o.metric, kind, refId: ref.id, month: mk, target, unit: m.unit, title, created: G.localDate() }, l = all(); l.push(t); saveAll(l); syncAll(); return { ok: true, track: t, ref };
    }
    function syncAll() {
        let n = 0; all().filter(t => t.kind === 'promise').forEach(t => { try { if (G.promises.setAuto(t.refId, daily(t.metric, t.month))) n++; } catch (e) { } }); return n;
    }
    const remove = id => saveAll(all().filter(t => t.id !== id));
    const KN = { promise: 'הבטחה', issue: 'סוגיה', task: 'משימה' }, KP = { promise: 'promises.html', issue: 'issues.html', task: 'tasks.html' };
    function panel(el) {
        if (!el) return; const l = all().filter(t => metric(t.metric));
        el.innerHTML = l.length ? l.slice().reverse().map(t => { const p = progress(t); return `<div class="mb-2"><div class="flex items-center gap-2 text-xs"><span class="flex-1" dir="auto">${esc(t.title)} <a href="${KP[t.kind]}" class="text-sky-300">(${KN[t.kind]})</a></span><b>${p.value}/${p.target} ${esc(p.unit)}</b><button class="text-rose-300" onclick="GOV.autotrack.remove('${t.id}');GOV.autotrack.panel(this.closest('[data-atp]'))" title="הסר מעקב (הפריט עצמו נשאר)">✕</button></div><div style="height:8px;border-radius:99px;background:#1e293b;overflow:hidden;margin-top:3px"><i style="display:block;height:100%;width:${p.pct}%;background:${p.pct >= 100 ? '#34d399' : '#38bdf8'}"></i></div><div class="text-[10px] text-slate-500">${esc(p.label)} · ${t.month}</div></div>`; }).join('') : '<div class="text-xs text-slate-500">עוד אין מעקבים אוטומטיים. הכפתור "🎯 צור מעקב" יוצר הבטחה, סוגיה או משימה שמתעדכנת מהנתונים.</div>';
        el.setAttribute('data-atp', '1');
    }
    function dialog(pre) {
        pre = pre || {}; const d = document.createElement('div'); d.style.cssText = 'position:fixed;inset:0;z-index:2000;background:#020617cc;display:flex;align-items:center;justify-content:center;padding:14px';
        const ms = metrics(), sel = pre.metric && metric(pre.metric) ? pre.metric : ms[0].key;
        d.innerHTML = `<div class="g-card" style="max-width:460px;width:100%;background:#0f172a;border-color:#38bdf8" role="dialog" aria-modal="true"><h3 style="font-weight:900;color:#38bdf8">🎯 צור מעקב אוטומטי</h3><p style="font-size:12px;color:#94a3b8;margin:6px 0">יוצר פריט במערכת שמתעדכן מהנתונים הקיימים. בהבטחה ההתקדמות מתעדכנת לבד. בסוגיה ובמשימה מוצגת ההתקדמות, וההכרעה נשארת שלך.</p>
        <label class="g-lab">מה לעקוב<select id="atM" class="g-inp">${ms.map(m => `<option value="${esc(m.key)}" ${m.key === sel ? 'selected' : ''}>${esc(m.label)}</option>`).join('')}</select></label>
        <label class="g-lab">סוג<select id="atK" class="g-inp"><option value="promise">הבטחה לחודש (מתעדכנת אוטומטית)</option><option value="issue">סוגיה לטיפול</option><option value="task">משימה עד סוף החודש</option></select></label>
        <label class="g-lab">כותרת<input id="atT" class="g-inp" value="${esc(pre.title || '')}" maxlength="200"></label>
        <label class="g-lab">יעד לחודש<input id="atG" type="number" min="1" class="g-inp" value="${esc(pre.target || 20)}"></label><div id="atE" style="color:#fca5a5;font-size:12px;margin-top:6px"></div>
        <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:10px"><button class="g-btn" id="atN">ביטול</button><button class="g-btn pri" id="atY">צור</button></div></div>`;
        document.body.appendChild(d); d.querySelector('#atN').onclick = () => d.remove();
        d.querySelector('#atY').onclick = () => { const r = create({ metric: d.querySelector('#atM').value, kind: d.querySelector('#atK').value, title: d.querySelector('#atT').value, target: d.querySelector('#atG').value }); if (!r.ok) { d.querySelector('#atE').textContent = r.error; return; } d.remove(); document.querySelectorAll('[data-atp]').forEach(panel); if (pre.done) pre.done(r); };
        return d;
    }
    G.autotrack = { metrics, metric, register: (k, m) => { if (/^[a-z0-9._-]{3,40}$/.test(k) && m && typeof m.daily === 'function') REG[k] = { label: String(m.label || k), unit: String(m.unit || ''), daily: m.daily }; }, daily, progress, create, syncAll, remove, all, panel, dialog };
    document.addEventListener('DOMContentLoaded', () => { try { if (all().length) syncAll(); document.querySelectorAll('[data-atp]').forEach(panel); } catch (e) { } });
})();
