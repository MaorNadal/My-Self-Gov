/* ממשל אישי - יומן יומי (מצב רוח, אנרגיה, שינה), יעדים מספריים ותקציב לפי תיק (v0.45). הכול דיווח עצמי; קשרים מוצגים רק ממדגם מספיק ותמיד כ"קשר ולא סיבה". */
(function () {
    'use strict';
    const G = window.GOV; if (!G) return;
    const str = (v, n) => String(v == null ? '' : v).trim().slice(0, n), num = (v, lo, hi) => { if (v === '' || v == null) return null; const n = Number(v); return Number.isFinite(n) && n >= lo && n <= hi ? n : null; };
    const rd = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v == null ? d : v; } catch (e) { return d; } }, wr = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };
    const MIN_CORR = 30;
    // ---- יומן יומי ----
    const cleanDay = o => { o = o && typeof o === 'object' ? o : {}; const i = (v, a, b) => { const n = num(v, a, b); return n == null ? null : Math.round(n); }, sl = num(o.sleep, 0, 16); return { mood: i(o.mood, 1, 5), energy: i(o.energy, 1, 5), sleep: sl == null ? null : Math.round(sl * 2) / 2 }; };
    const logAll = () => { const v = rd('gov_dlog', {}); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; };
    const mean = a => a.reduce((s, x) => s + x, 0) / a.length;
    function pearson(x, y) { const n = x.length; if (n < 3) return null; const mx = mean(x), my = mean(y); let sxy = 0, sxx = 0, syy = 0; for (let i = 0; i < n; i++) { sxy += (x[i] - mx) * (y[i] - my); sxx += (x[i] - mx) ** 2; syy += (y[i] - my) ** 2; } return sxx && syy ? sxy / Math.sqrt(sxx * syy) : null; }
    const label = r => { const a = Math.abs(r); return a < 0.2 ? 'אין קשר ברור' : a < 0.4 ? 'קשר חלש' : a < 0.6 ? 'קשר בינוני' : 'קשר חזק'; };
    const log = {
        MIN_CORR,
        get: ds => { const v = logAll()[ds]; return v ? cleanDay(v) : null; },
        set(ds, o) { if (!G.DATE_RE.test(ds || '') || ds > G.localDate()) return { ok: false, error: 'תאריך לא תקין (לא עתידי).' }; const c = cleanDay(o); if (c.mood == null && c.energy == null && c.sleep == null) return { ok: false, error: 'מלא לפחות שדה אחד.' };
            const all = logAll(); all[ds] = c; const keys = Object.keys(all).sort().slice(-800), out = {}; keys.forEach(k => { out[k] = all[k]; }); return wr('gov_dlog', out) ? { ok: true } : { ok: false, error: 'השמירה נכשלה.' }; },
        remove(ds) { const all = logAll(); delete all[ds]; return wr('gov_dlog', all); },
        days: () => Object.keys(logAll()).filter(k => G.DATE_RE.test(k)).sort(),
        avg(n) { const td = G.localDate(), from = G.addDays(td, -(n - 1)), o = {}; ['mood', 'energy', 'sleep'].forEach(k => { const v = log.days().filter(d => d >= from && d <= td).map(d => log.get(d)[k]).filter(x => x != null); o[k] = v.length ? { avg: Math.round(mean(v) * 10) / 10, n: v.length } : null; }); return o; },
        corr() { const mins = {}; G.timelog.all().forEach(t => { mins[t.date] = (mins[t.date] || 0) + t.mins; });
            const defs = [['sleep-energy', 'שעות שינה ואנרגיה', d => d.sleep, d => d.energy], ['sleep-mood', 'שעות שינה ומצב רוח', d => d.sleep, d => d.mood], ['mood-energy', 'מצב רוח ואנרגיה', d => d.mood, d => d.energy]];
            const res = defs.map(([id, lb, fx, fy]) => { const ds = log.days().map(d => log.get(d)).filter(d => fx(d) != null && fy(d) != null), n = ds.length, r = n >= 3 ? pearson(ds.map(fx), ds.map(fy)) : null; return { id, label: lb, n, enough: n >= MIN_CORR && r != null, r: r == null ? null : Math.round(r * 100) / 100, text: n >= MIN_CORR && r != null ? label(r) : null }; });
            const ds2 = log.days().filter(d => log.get(d).mood != null && mins[d] != null); const r2 = ds2.length >= 3 ? pearson(ds2.map(d => mins[d]), ds2.map(d => log.get(d).mood)) : null; res.push({ id: 'work-mood', label: 'דקות עבודה מתועדות ומצב רוח', n: ds2.length, enough: ds2.length >= MIN_CORR && r2 != null, r: r2 == null ? null : Math.round(r2 * 100) / 100, text: ds2.length >= MIN_CORR && r2 != null ? label(r2) : null }); return res; }
    };
    // ---- יעדים מספריים ----
    const cleanGoal = p => { const o = p && typeof p === 'object' ? p : {}, seen = {}, ent = (Array.isArray(o.entries) ? o.entries : []).map(e => ({ date: e && G.DATE_RE.test(e.date || '') ? e.date : '', value: num(e && e.value, -1e9, 1e9) })).filter(e => e.date && e.value != null && !seen[e.date] && (seen[e.date] = 1)).sort((a, b) => a.date.localeCompare(b.date)).slice(-400);
        const st = num(o.start, -1e9, 1e9), tg = num(o.target, -1e9, 1e9), sd = G.DATE_RE.test(o.startDate || '') ? o.startDate : G.localDate(); return { id: str(o.id, 40) || G.uid(), name: str(o.name, 80), unit: str(o.unit, 16), start: st == null ? 0 : st, target: tg == null ? 0 : tg, startDate: sd, targetDate: G.DATE_RE.test(o.targetDate || '') && o.targetDate > sd ? o.targetDate : '', entries: ent, done: o.done === true }; };
    const goalsAll = () => (Array.isArray(rd('gov_ngoals', [])) ? rd('gov_ngoals', []) : []).map(cleanGoal).filter(g => g.name);
    const goals = {
        MIN_ENTRIES: 3, MIN_SPAN: 7, all: goalsAll, get: id => goalsAll().find(g => g.id === id) || null,
        add(o) { o = o && typeof o === 'object' ? o : {}; const name = str(o.name, 80), st = num(o.start, -1e9, 1e9), tg = num(o.target, -1e9, 1e9); if (name.length < 2) return { ok: false, error: 'שם היעד: לפחות 2 תווים.' }; if (st == null || tg == null) return { ok: false, error: 'נקודת פתיחה ויעד חייבים להיות מספרים.' }; if (st === tg) return { ok: false, error: 'היעד זהה לנקודת הפתיחה.' }; if (goalsAll().length >= 30) return { ok: false, error: 'עד 30 יעדים.' };
            if (o.targetDate && G.DATE_RE.test(o.targetDate) && o.targetDate <= (G.DATE_RE.test(o.startDate || '') ? o.startDate : G.localDate())) return { ok: false, error: 'תאריך היעד חייב להיות אחרי תאריך ההתחלה.' }; const g = cleanGoal(Object.assign({}, o, { id: '' })); const l = goalsAll(); l.push(g); return wr('gov_ngoals', l) ? { ok: true, item: g } : { ok: false, error: 'השמירה נכשלה.' }; },
        entry(id, date, value) { const l = goalsAll(), g = l.find(x => x.id === id); if (!g) return { ok: false, error: 'לא נמצא.' }; const v = num(value, -1e9, 1e9); if (v == null) return { ok: false, error: 'ערך לא תקין.' }; if (!G.DATE_RE.test(date || '') || date > G.localDate()) return { ok: false, error: 'תאריך לא תקין.' };
            g.entries = g.entries.filter(e => e.date !== date).concat({ date, value: v }); return wr('gov_ngoals', l.map(x => x.id === id ? cleanGoal(g) : x)) ? { ok: true } : { ok: false, error: 'השמירה נכשלה.' }; },
        remove: id => wr('gov_ngoals', goalsAll().filter(g => g.id !== id)),
        // התקדמות = (אחרון - פתיחה) / (יעד - פתיחה). קצב מוערך רק מ-3 מדידות לפחות ושבוע לפחות בין הראשונה לאחרונה; אחרת "אין מספיק נתונים". הערכת הקצב ליניארית: ההנחה ששיפור שווה בכל יום, שלא תמיד נכונה (משקל, למשל).
        status(g, today) { today = today || G.localDate(); const last = g.entries[g.entries.length - 1]; if (!last) return { pct: null, state: 'none' }; const pct = Math.round((last.value - g.start) / (g.target - g.start) * 100), reached = g.target > g.start ? last.value >= g.target : last.value <= g.target;
            const span = Math.round((new Date(last.date + 'T00:00:00') - new Date(g.entries[0].date + 'T00:00:00')) / 864e5); if (reached) return { pct: Math.min(pct, 100), state: 'reached', last };
            if (!g.targetDate || g.entries.length < goals.MIN_ENTRIES || span < goals.MIN_SPAN) return { pct, state: 'unknown', last };
            const tot = Math.round((new Date(g.targetDate + 'T00:00:00') - new Date(g.startDate + 'T00:00:00')) / 864e5), el = Math.min(tot, Math.max(0, Math.round((new Date(today + 'T00:00:00') - new Date(g.startDate + 'T00:00:00')) / 864e5))), exp = Math.round(el / tot * 100), d = pct - exp;
            return { pct, expected: exp, state: today > g.targetDate ? 'late' : d > 10 ? 'ahead' : d < -10 ? 'behind' : 'on', last }; }
    };
    // ---- תקציב לפי תיק: מיפוי קטגוריות הוצאה לתיקים (קובע המשתמש). לא נוגע ברשומות ההוצאות ===
    const MAPK = 'gov_budgetmap', budget = {
        map: () => { const m = rd(MAPK, {}), o = {}; if (m && typeof m === 'object') Object.keys(m).forEach(k => { if (typeof m[k] === 'string' && G.portfolios.get(m[k])) o[k] = m[k]; }); return o; },
        setMap(cat, pid) { const m = budget.map(); if (pid) m[cat] = pid; else delete m[cat]; return wr(MAPK, m); },
        month(mk) { const M = window.GOV_MONEY && window.GOV_MONEY.money; if (!M) return { ok: false }; const map = budget.map(), by = {}, hours = G.timelog.byPortfolio(mk + '-01', mk + '-31'); let un = 0, tot = 0;
            M.month(mk).filter(e => !e.tripId).forEach(e => { tot += e.amount; const pid = map[e.cat]; if (pid) by[pid] = (by[pid] || 0) + e.amount; else un += e.amount; }); const rows = Object.keys(by).map(pid => ({ pid, name: (G.portfolios.get(pid) || {}).name || pid, amount: Math.round(by[pid] * 100) / 100, hours: Math.round((hours[pid] || 0) / 6) / 10 })).sort((a, b) => b.amount - a.amount); return { ok: true, mk, rows, unmapped: Math.round(un * 100) / 100, total: Math.round(tot * 100) / 100 }; }
    };
    window.GOVTRACK = { log, goals, budget };
})();
