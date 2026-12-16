/* ממשל אישי - מרכז הבחירות (v0.60.46): מד אמון, סקר שבועי מחושב, קמפיין ועימות AI אופציונלי.
   הכול הדמיה: הסקר הוא נוסחה שקופה על הנתונים שלך, לא ציבור אמיתי ולא חיזוי. נכתב על ידי Claude. */
(function () {
    'use strict';
    const G = window.GOV; if (!G || window.GOVCAMP) return;
    const KEY = 'camp', DATE = /^\d{4}-\d\d-\d\d$/;
    const hash = s => { let h = 2166136261; s = String(s); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const clean = v => {
        const o = v && typeof v === 'object' && !Array.isArray(v) ? v : {}, days = {}, polls = {};
        const d0 = o.days && typeof o.days === 'object' ? o.days : {};
        Object.keys(d0).filter(k => DATE.test(k)).sort().slice(-90).forEach(k => { days[k] = clamp(Math.round(Number(d0[k]) || 0), 0, 100); });
        const p0 = o.polls && typeof o.polls === 'object' ? o.polls : {};
        Object.keys(p0).filter(k => DATE.test(k)).sort().slice(-26).forEach(k => {
            const x = p0[k] || {}, sh = {}; Object.keys(x.shares && typeof x.shares === 'object' ? x.shares : {}).slice(0, 12).forEach(id => { sh[String(id).slice(0, 40)] = clamp(Math.round(Number(x.shares[id]) || 0), 0, 100); });
            polls[k] = { shares: sh, und: clamp(Math.round(Number(x.und) || 0), 0, 100), trust: clamp(Math.round(Number(x.trust) || 0), 0, 100) };
        });
        const d = o.debate && typeof o.debate === 'object' ? o.debate : null;
        return { days, polls, debate: d && Array.isArray(d.rounds) ? { at: String(d.at || '').slice(0, 10), rounds: d.rounds.slice(0, 8).map(r => ({ who: String((r || {}).who || '').slice(0, 40), text: String((r || {}).text || '').slice(0, 400) })).filter(r => r.text) } : null };
    };
    let ST = clean(G.rd(KEY, {})); const save = () => { ST = clean(ST); G.wr(KEY, ST); };
    const weekKey = date => { const d = new Date(date + 'T12:00:00'), dow = (d.getDay() + 6) % 7; return G.addDays(date, -dow); };   // יום שני
    // מד אמון: ממוצע משוקלל של ארבעה מרכיבים גלויים. מרכיב בלי נתונים לא נספר (המשקלים מנורמלים).
    function trust(date) {
        date = DATE.test(date || '') ? date : G.localDate(); const mk = G.monthOf(date), parts = [];
        let sc = null; try { sc = G.score(mk).total; } catch (e) { }
        parts.push({ id: 'score', he: 'ציון הממשלה החודשי', en: 'Monthly government score', w: 40, v: sc == null ? null : clamp(Math.round(sc), 0, 100) });
        const P = G.promises.all().filter(p => p.month === mk && p.status !== 'dropped');
        const exp = Number(date.slice(8)) / G.daysInMonth(mk) * 100;
        parts.push({ id: 'prom', he: 'התקדמות הבטחות מול הלו"ז', en: 'Promise progress vs. schedule', w: 25, v: P.length ? clamp(Math.round(100 - Math.max(0, exp - P.reduce((a, p) => a + (p.status === 'done' ? 100 : p.progress), 0) / P.length) * 1.5), 0, 100) : null });
        const from = G.addDays(date, -6), T = G.tasks.all().filter(t => !t.cancelled && t.due && t.due >= from && t.due <= date && (t.done || t.due < date));
        parts.push({ id: 'disc', he: 'עמידה במשימות (7 ימים)', en: 'Task discipline (7 days)', w: 20, v: T.length >= 3 ? Math.round(T.filter(t => t.done).length / T.length * 100) : null });
        let pt = null; try { pt = window.GOVMEDIA ? window.GOVMEDIA.pressTrust().rate : null; } catch (e) { }
        parts.push({ id: 'resp', he: 'מענה לתחקירי העיתונות', en: 'Responses to press investigations', w: 15, v: pt });
        const ok = parts.filter(p => p.v != null), tw = ok.reduce((a, p) => a + p.w, 0);
        const v = tw ? Math.round(ok.reduce((a, p) => a + p.v * p.w, 0) / tw) : null;
        const prev = ST.days[G.addDays(date, -3)];
        return { v, parts, coverage: tw, trend3: v != null && prev != null ? v - prev : null };
    }
    // סקר "אם הבחירות היו היום": משקל כל מפלגה = 10 + התאמה לצרכי החודש (ברירת מחדל 50 כשאין נתון), + סטייה דטרמיניסטית ±3; מתלבטים: 8%–28% לפי רמת האמון.
    function pollNow(date) {
        date = DATE.test(date || '') ? date : G.localDate(); const ps = G.parties.all();
        if (ps.length < 2) return { ok: false, error: 'צריך לפחות שתי מפלגות כדי להפיק סקר.' };
        const t = trust(date), mk = G.elections.due(new Date(date + 'T12:00:00')) ? G.elections.due(new Date(date + 'T12:00:00')).mk : G.monthOf(date), wk = weekKey(date);
        const w = ps.map(p => { let f = null; try { const r = G.elections.fit(p.id, mk); f = r && r.fit != null ? Number(r.fit) : null; } catch (e) { } return { p, f, w: 10 + (f == null ? 50 : clamp(f, 0, 100)) + (hash(wk + p.id) % 7) - 3 }; });
        const und = t.v == null ? 18 : clamp(Math.round(28 - t.v * 0.2), 8, 28), tot = w.reduce((a, x) => a + x.w, 0), shares = {};
        let used = 0; w.forEach((x, i) => { const s = i === w.length - 1 ? 100 - und - used : Math.round(x.w / tot * (100 - und)); shares[x.p.id] = Math.max(0, s); used += Math.max(0, s); });
        return { ok: true, week: wk, shares, und, trust: t.v == null ? 0 : t.v, mk, fits: Object.fromEntries(w.map(x => [x.p.id, x.f])) };
    }
    function commit(date) {   // שומר מד אמון יומי וסקר שבועי; סקר של שבוע שחלף לא משתנה בדיעבד
        date = DATE.test(date || '') ? date : G.localDate(); let ch = false; const t = trust(date);
        if (t.v != null && ST.days[date] !== t.v) { ST.days[date] = t.v; ch = true; }
        const p = pollNow(date); if (p.ok && !ST.polls[p.week]) { ST.polls[p.week] = { shares: p.shares, und: p.und, trust: p.trust }; ch = true; }
        if (ch) save(); return { trust: t, poll: p };
    }
    const history = () => Object.keys(ST.polls).sort().map(k => Object.assign({ week: k }, ST.polls[k]));
    // קמפיין: משפטי מסר מורכבים מהמצע וההצעות של המפלגה ומההתאמה לנתונים (ללא AI)
    function campaign(partyId) {
        const p = G.parties.get(partyId); if (!p) return null; let f = null; try { const d = G.elections.due(new Date()), r = G.elections.fit(partyId, d ? d.mk : G.monthOf(G.localDate())); f = r && r.fit != null ? Math.round(r.fit) : null; } catch (e) { }
        const props = (p.props || []).filter(x => x.text).slice(0, 3).map(x => x.text);
        return { id: p.id, name: p.name, fit: f, props, slogan: p.name + ' — ' + (props[0] || String(p.platform || '').split(/[.\n]/)[0].slice(0, 80)) };
    }
    async function debate(a, b) {
        if (!window.GOVAI) return { ok: false, error: 'AI לא זמין.' };
        const A = G.parties.get(a), B = G.parties.get(b); if (!A || !B || a === b) return { ok: false, error: 'בחר שתי מפלגות שונות.' };
        const t = trust(), dl = x => x.name + ': ' + String(x.platform || '').slice(0, 400) + ' | הצעות: ' + (x.props || []).map(y => y.text).join('; ');
        const data = 'מד אמון: ' + (t.v == null ? 'אין נתון' : t.v) + '\nמרכיבים: ' + t.parts.map(p => p.he + '=' + (p.v == null ? 'אין' : p.v)).join(', ') + '\n\nמפלגה א: ' + dl(A) + '\nמפלגה ב: ' + dl(B);
        const r = await window.GOVAI.ask({ title: 'עימות בחירות', names: [G.profile.get().name], json: true, temperature: 0.7, data, task: 'כתוב עימות קצר בעברית בין שתי המפלגות: 6 תורות (א, ב לסירוגין), כל תור עד 2 משפטים. הטיעונים חייבים להישען רק על המצע וההצעות ועל מד האמון שניתנו; אל תמציא עובדות או נתונים, ושתי הצדדים מקבלים אותו משקל. החזר JSON בלבד: {"rounds":[{"who":"A|B","text":"..."}]}' });
        if (!r.ok) return { ok: false, cancelled: !!r.cancelled, error: r.error || 'נכשל' };
        let j = null; try { j = JSON.parse(String(r.text).replace(/^```(?:json)?|```$/g, '').trim()); } catch (e) { }
        if (!j || !Array.isArray(j.rounds) || !j.rounds.length) return { ok: false, error: 'ה-AI לא החזיר עימות תקין.' };
        ST.debate = { at: G.localDate(), rounds: j.rounds.map(x => ({ who: x && x.who === 'B' ? B.name : A.name, text: String((x || {}).text || '') })) }; save(); return { ok: true, debate: ST.debate };
    }
    window.GOVCAMP = { trust, pollNow, commit, history, campaign, debate, weekKey, state: () => ST, reload: () => { ST = clean(G.rd(KEY, {})); } };
})();
