/* ממשל אישי - תובנות, עקביות, ביקורת ציון, חיפוש (v0.43). הכול מחושב מהנתונים בקוד, בלי AI.
   כלל: כל תובנה נושאת גודל מדגם (n); מתחת לסף לא מדווחים. אלה עובדות על הנתונים שרשמת, לא פרשנות של כוונות. */
(function () {
    'use strict';
    const G = window.GOV, add = G.addDays, inR = (d, a, b) => d && d >= a && d <= b;
    const pn = id => { const p = G.portfolios.get(id); return p ? p.name : 'ללא תיק'; };
    const MIN_N = 3;

    // ---- 1. תובנות שבועיות: השבוע מול השבוע שלפניו ----
    function weekly(to) {
        to = G.DATE_RE.test(to || '') ? to : G.localDate(); const c0 = add(to, -6), p1 = add(to, -7), p0 = add(to, -13);
        const tasks = G.tasks.all().filter(t => t.done && t.doneAt), tl = G.timelog.all();
        const cnt = (a, b) => { const m = {}; tasks.filter(t => inR(t.doneAt, a, b)).forEach(t => { const k = t.pid || ''; m[k] = (m[k] || 0) + 1; }); return m; };
        const mins = (a, b) => { const m = {}; tl.filter(x => inR(x.date, a, b)).forEach(x => { const k = x.pid || ''; m[k] = (m[k] || 0) + x.mins; }); return m; };
        const tc = cnt(c0, to), tp = cnt(p0, p1), mc = mins(c0, to), mp = mins(p0, p1), sum = o => Object.values(o).reduce((a, b) => a + b, 0);
        const T = { done: sum(tc), donePrev: sum(tp), mins: sum(mc), minsPrev: sum(mp) }, out = [];
        if (T.done + T.donePrev + T.mins + T.minsPrev < 5) return { from: c0, to, totals: T, insights: [{ k: 'sparse', n: T.done + T.mins, text: 'אין מספיק פעילות רשומה בשבועיים האחרונים כדי להסיק משהו. זה בפני עצמו נתון.' }] };
        if (T.done + T.donePrev >= MIN_N) out.push({ k: 'tasks', n: T.done + T.donePrev, text: 'בוצעו ' + T.done + ' משימות השבוע מול ' + T.donePrev + ' בשבוע שלפניו' + (T.done > T.donePrev ? ' (עלייה)' : T.done < T.donePrev ? ' (ירידה)' : ' (ללא שינוי)') + '.' });
        const keys = Array.from(new Set(Object.keys(tc).concat(Object.keys(tp)))).filter(k => k); let best = null, worst = null;
        keys.forEach(k => { const d = (tc[k] || 0) - (tp[k] || 0), n = (tc[k] || 0) + (tp[k] || 0); if (n >= MIN_N) { if (!best || d > best.d) best = { k, d, n }; if (!worst || d < worst.d) worst = { k, d, n }; } });
        if (best && best.d >= 2) out.push({ k: 'gain', n: best.n, text: 'הכי התקדם: ' + pn(best.k) + ' (' + (tc[best.k] || 0) + ' משימות השבוע מול ' + (tp[best.k] || 0) + ').' });
        if (worst && worst.d <= -2) out.push({ k: 'drop', n: worst.n, text: 'הכי ירד: ' + pn(worst.k) + ' (' + (tc[worst.k] || 0) + ' משימות השבוע מול ' + (tp[worst.k] || 0) + ').' });
        if (T.mins + T.minsPrev >= 120) out.push({ k: 'time', n: T.mins + T.minsPrev, text: 'זמן מתועד: ' + Math.round(T.mins / 6) / 10 + ' שעות השבוע מול ' + Math.round(T.minsPrev / 6) / 10 + ' בשבוע שלפניו.' });
        // תיק עם הבטחות פתוחות החודש ואפס פעילות ב-14 הימים
        const mk = G.monthOf(to), idle = G.portfolios.all().filter(p => { const op = G.promises.all().filter(x => x.month === mk && x.pid === p.id && x.status === 'open'); return op.length && !(tc[p.id] || 0) && !(tp[p.id] || 0) && !(mc[p.id] || 0) && !(mp[p.id] || 0); });
        if (idle.length) out.push({ k: 'idle', n: idle.length, text: 'בתיקים ' + idle.map(p => p.name).join(', ') + ' יש הבטחות פתוחות החודש, ואין בהם משימה שהושלמה ולא זמן מתועד ב-14 הימים האחרונים.' });
        return { from: c0, to, totals: T, insights: out.length ? out : [{ k: 'flat', n: T.done, text: 'אין שינוי בולט בין השבועות.' }] };
    }

    // ---- 2. עקביות בין מה שהצהרת למה שנעשה ----
    function consistency() {
        const flags = [], al = G.plan.allocation(0);
        if (al.enough) al.rows.forEach(r => {
            if (r.flag === 'neglected') flags.push({ k: 'neglected', pid: r.pid, text: 'הגדרת את ' + r.name + ' כחשוב (' + r.importance + '/5), אבל רק ' + r.actualShare + '% מהזמן שתועד ב-28 הימים האחרונים הלך אליו (ציפייה: כ-' + r.share + '%).' });
            if (r.flag === 'overweight') flags.push({ k: 'overweight', pid: r.pid, text: 'הגדרת את ' + r.name + ' כפחות חשוב (' + r.importance + '/5), אבל ' + r.actualShare + '% מהזמן המתועד הלך אליו (ציפייה: כ-' + r.share + '%).' });
        });
        const mk = G.monthOf(G.localDate()), act = G.promises.all().filter(p => p.month === mk && p.status !== 'dropped'), dec = act.filter(p => p.priority === 3), reg = act.filter(p => p.priority < 3);
        const av = l => l.reduce((a, p) => a + (p.status === 'done' ? 100 : p.progress), 0) / l.length;
        if (dec.length >= 2 && reg.length >= 2) { const a = av(dec), b = av(reg); if (a < b - 10) flags.push({ k: 'decisive', text: 'ההבטחות שסימנת "מכריעות" מתקדמות פחות (ממוצע ' + Math.round(a) + '%) מההבטחות הרגילות (' + Math.round(b) + '%). שים לב: זה לא אומר שטעית, אולי הסימון לא מעודכן.' }); }
        const td = G.localDate(), since = add(td, -14), tl = G.timelog.all().filter(x => x.date >= since), tk = G.tasks.all();
        const idle = dec.filter(p => p.status === 'open' && !tl.some(x => x.promiseId === p.id) && !tk.some(t => t.done && t.doneAt >= since && (t.promiseIds || []).includes(p.id)));
        idle.forEach(p => flags.push({ k: 'idle', id: p.id, text: 'הבטחה מכריעה בלי פעילות ב-14 הימים האחרונים (אין זמן מתועד ואין משימה שהושלמה): "' + p.text.slice(0, 70) + '".' }));
        return { flags, enough: al.enough, decisiveN: dec.length, regularN: reg.length };
    }

    // ---- 3. ביקורת הציון: כמה הוא רגיש להנחות המשקל ----
    function sensitivity(mk) {
        mk = G.MONTH_RE.test(mk || '') ? mk : G.monthOf(G.localDate()); const s = G.score(mk), ps = s.parts.filter(p => p.v != null);
        if (s.baseTotal == null || ps.length < 2) return { mk, ok: false, why: 'צריך לפחות שני רכיבים עם נתונים.' };
        const tot = (list, w) => { const t = list.reduce((a, p) => a + w(p), 0); return t ? Math.round(list.reduce((a, p) => a + w(p) * p.v, 0) / t) : null; }, base = s.baseTotal, nm = { promises: 'ביצוע הבטחות', daily: 'עקביות יומית', self: 'הערכה עצמית', issues: 'סוגיות ומבצעים', learn: 'יציבות בלימוד', tasks: 'ביצוע משימות', plan: 'עמידה בתכנון' };
        const rows = [{ label: 'משקלים אחידים (כל רכיב שווה)', total: tot(ps, () => 1) }];
        ps.forEach(p => { const rest = ps.filter(x => x !== p); if (rest.length) rows.push({ label: 'בלי ' + (nm[p.id] || p.id), total: tot(rest, x => x.w) }); });
        const nonSelf = ps.filter(p => p.id !== 'self'); if (nonSelf.length && nonSelf.length < ps.length) rows.push({ label: 'רק רכיבים אובייקטיביים', total: tot(nonSelf, x => x.w) });
        rows.forEach(r => { r.delta = r.total == null ? null : r.total - base; });
        const vals = rows.map(r => r.total).filter(x => x != null).concat([base]), min = Math.min(...vals), max = Math.max(...vals);
        return { mk, ok: true, base, rows, min, max, spread: max - min, sensitive: max - min >= 10 };
    }

    // ---- 4. חיפוש גלובלי: על שדות הטקסט של כל האוספים ----
    const SRC = [['promises', 'promises.html', '🤝', 'הבטחה'], ['tasks', 'tasks.html', '✅', 'משימה'], ['issues', 'issues.html', '🔥', 'סוגיה'], ['stances', 'stances.html', '🧭', 'עמדה'], ['cases', 'cases.html', '🧾', 'מקרה'], ['speeches', 'voice.html', '🎙️', 'נאום'], ['decisions', 'cabinet.html', '🏛️', 'החלטה'], ['bills', 'parliament.html', '📜', 'חוק'], ['people', 'people.html', '👥', 'אדם'], ['treaties', 'treaties.html', '🤝', 'אמנה'], ['ideas', 'portfolios.html', '💡', 'רעיון'], ['wins', 'wins.html', '🏆', 'הישג'], ['ops', 'operations.html', '🧩', 'מבצע'], ['events', 'schedule.html', '📅', 'אירוע'], ['wish', 'wish.html', '🎞️', 'רשימה צדדית']];
    const strs = (o, depth) => { let a = []; if (o == null || depth > 2) return a; if (typeof o === 'string') return [o]; if (Array.isArray(o)) { o.forEach(x => { a = a.concat(strs(x, depth + 1)); }); return a; } if (typeof o === 'object') Object.keys(o).forEach(k => { if (/(^|[a-z])id$|Id$|^(at|date|created|color)$/i.test(k) || /^\d{4}-/.test(String(o[k]))) return; a = a.concat(strs(o[k], depth + 1)); }); return a; };
    function search(q, limit) {
        q = String(q || '').trim().toLowerCase(); if (q.length < 2) return { q, results: [], total: 0 }; const res = [];
        SRC.forEach(([key, file, icon, label]) => { const src = G[key]; if (!src || typeof src.all !== 'function') return; let list = []; try { list = src.all(); } catch (e) {} if (!Array.isArray(list)) return;
            list.forEach(it => { const ss = strs(it, 0), hit = ss.find(s => s.toLowerCase().includes(q)); if (hit) { const title = it.text || it.name || it.title || it.q || it.question || ss[0] || ''; const i = hit.toLowerCase().indexOf(q); res.push({ key, file, icon, label, title: String(title).slice(0, 90), snippet: hit.length > 120 ? (i > 30 ? '…' : '') + hit.slice(Math.max(0, i - 30), i + 90) + '…' : hit }); } }); });
        return { q, total: res.length, results: res.slice(0, limit || 60) };
    }

    // ---- 5. בדיקת בריאות נתונים (v0.45): מה במערכת נשחק ודורש תחזוקה. ספירה בלבד, בלי ציון ובלי פרשנות ----
    function health() {
        const td = G.localDate(), mk = G.monthOf(td), out = [], tasks = G.tasks.all(), openT = tasks.filter(t => !t.done && !t.cancelled && !t.expired);
        const age = d => Math.round((new Date(td + 'T00:00:00') - new Date(d + 'T00:00:00')) / 864e5);
        const push = (k, items, text, href) => { if (items.length) out.push({ k, n: items.length, text: text(items.length), href, sample: items.slice(0, 3).map(x => x.label) }); };
        push('nopid', openT.filter(t => !t.pid).map(t => ({ label: t.text })), n => n + ' משימות פתוחות בלי תיק.', 'tasks.html');
        push('overdue', openT.filter(t => t.due && t.due < td && age(t.due) >= 7).map(t => ({ label: t.text })), n => n + ' משימות באיחור של שבוע ומעלה. כדאי להשלים, לדחות או לסגור ללא השלמה.', 'tasks.html');
        const linked = new Set(); tasks.filter(t => !t.cancelled).forEach(t => (t.promiseIds || []).forEach(id => linked.add(id)));
        const prom = G.promises.all().filter(p => p.month === mk && p.status === 'open');
        push('notask', prom.filter(p => !linked.has(p.id) && age(p.created) >= 7).map(p => ({ label: p.text })), n => n + ' הבטחות פתוחות החודש בלי אף משימה מקושרת, מעל שבוע מיצירתן.', 'promises.html');
        push('stuck', prom.filter(p => p.progress === 0 && age(p.created) >= 14).map(p => ({ label: p.text })), n => n + ' הבטחות פתוחות החודש עם 0% התקדמות, מעל שבועיים מיצירתן.', 'promises.html');
        push('habit', G.habits.all().filter(x => !x.paused && age(x.created) >= 14 && !x.days.some(d => age(d) <= 13)).map(x => ({ label: x.name })), n => n + ' הרגלים בלי סימון ב-14 הימים האחרונים. אפשר להשהות, למחוק או לחדש.', 'habits.html');
        push('review', G.decisions.all().filter(d => d.status === 'decided' && !d.reviewedAt && d.reviewAt && d.reviewAt <= td).map(d => ({ label: d.title })), n => n + ' החלטות שהגיע מועד הבדיקה בדיעבד שלהן.', 'cabinet.html');
        push('olddec', G.decisions.all().filter(d => d.status === 'open' && age(d.created) >= 30).map(d => ({ label: d.title })), n => n + ' החלטות פתוחות בקבינט מעל 30 יום.', 'cabinet.html');
        push('issue', G.issues.all().filter(i => ['open', 'handling'].includes(i.status) && i.kind === 'issue' && age(i.created) >= 30).map(i => ({ label: i.title })), n => n + ' סוגיות פתוחות מעל 30 יום.', 'issues.html');
        push('council', G.council.sessions().filter(s => s.followed && !s.outcome && s.decision && age(s.date) >= 30).map(s => ({ label: s.question })), n => n + ' החלטות מועצה בלי תוצאה רשומה אחרי 30 יום.', 'council.html');
        const stages = []; G.ops.all().filter(o => o.status === 'active').forEach(o => o.stages.forEach(st => { if (!st.done && st.due && st.due < td) stages.push({ label: o.title + ': ' + st.text }); }));
        push('stage', stages, n => n + ' שלבים במבצעים פעילים שמועדם עבר ולא הושלמו.', 'operations.html');
        return { date: td, items: out, total: out.reduce((a, x) => a + x.n, 0) };
    }

    // ---- 6. סקירה שבועית: שבוע מתחיל ביום ראשון. נשמר רק מה שהמשתמש כתב ----
    const WK = 'gov_weeks';
    const weekStart = ds => { const d = new Date((G.DATE_RE.test(ds || '') ? ds : G.localDate()) + 'T00:00:00'); return add(G.localDate(d), -d.getDay()); };
    const wkAll = () => { try { const v = JSON.parse(localStorage.getItem(WK) || '{}'); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; } catch (e) { return {}; } };
    const wkClean = o => { o = o && typeof o === 'object' ? o : {}; const t = (v, n) => String(v == null ? '' : v).trim().slice(0, n); return { wins: t(o.wins, 600), stuck: t(o.stuck, 600), lesson: t(o.lesson, 600), next: (Array.isArray(o.next) ? o.next : []).map(x => t(x, 160)).filter(Boolean).slice(0, 3), savedAt: G.DATE_RE.test(o.savedAt || '') ? o.savedAt : '' }; };
    const week = { start: weekStart, get: ws => wkClean(wkAll()[ws]), save(ws, o) { if (!G.DATE_RE.test(ws || '')) return false; const all = wkAll(), c = wkClean(o); c.savedAt = G.localDate(); all[ws] = c; const keys = Object.keys(all).sort().slice(-60); const out = {}; keys.forEach(k => { out[k] = all[k]; }); try { localStorage.setItem(WK, JSON.stringify(out)); return true; } catch (e) { return false; } }, list: () => Object.keys(wkAll()).sort().reverse().map(k => Object.assign({ ws: k }, wkClean(wkAll()[k]))) };
    window.GOVINS = { weekly, consistency, sensitivity, search, SRC, health, week };
})();
