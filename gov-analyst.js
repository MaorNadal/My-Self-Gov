/* ממשל אישי - מנתח הנתונים (v0.60.46). מחבר את מה שנרשם במקומות שונים (שינה, מצב רוח, אנרגיה, אימונים, הרגלים, ארוחות, יומן זמן) לטבלה יומית אחת ומחפש בה קשרים.
   שיטה: (1) השוואת ממוצעים "עם מול בלי" לפעולה כמו אימון או הרגל, מול מצב הרוח והאנרגיה באותו יום וביום שאחריו, עם מבחן Welch; (2) מתאם פירסון בין שעות שינה לבין מצב הרוח/אנרגיה (אותו יום והבא); (3) מגמה: 14 ימים אחרונים מול 14 שלפניהם; (4) כיסוי רישום.
   זה לא סיבתיות. מבחנים רבים רצים במקביל, ולכן הסף מחמיר (|t|>=2.5, לפחות 6 ימים בכל צד, הפרש של חצי נקודה) והממצא מוגדר "השערה לבדיקה". בלי AI, הכול חישוב בקוד. */
(function () {
    'use strict';
    const G = window.GOV; if (!G) return;
    const MIN_SIDE = 6, MIN_PAIRS = 14, T_MIN = 2.5, DIFF_MIN = 0.5, R_MIN = 0.3;
    const mean = a => a.reduce((s, x) => s + x, 0) / a.length;
    const sd = a => { const m = mean(a); return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / (a.length - 1)); };
    const r1 = x => Math.round(x * 10) / 10, r2 = x => Math.round(x * 100) / 100;
    function welch(a, b) { if (a.length < 2 || b.length < 2) return null; const va = sd(a) ** 2 / a.length, vb = sd(b) ** 2 / b.length, den = Math.sqrt(va + vb); if (!den) return null; return (mean(a) - mean(b)) / den; }
    function pearson(x, y) { const n = x.length; if (n < 3) return null; const mx = mean(x), my = mean(y); let sxy = 0, sxx = 0, syy = 0; for (let i = 0; i < n; i++) { sxy += (x[i] - mx) * (y[i] - my); sxx += (x[i] - mx) ** 2; syy += (y[i] - my) ** 2; } return sxx && syy ? sxy / Math.sqrt(sxx * syy) : null; }
    const mins = () => { const m = {}; try { G.timelog.all().forEach(t => { m[t.date] = (m[t.date] || 0) + (t.mins || 0); }); } catch (e) { /* אין */ } return m; };

    // טבלה יומית ל-n ימים אחרונים. null = לא נרשם (שונה מ-0 = נרשם שלא קרה).
    function table(n, today) {
        today = today || G.localDate(); n = n || 90; const L = window.GOVTRACK && GOVTRACK.log, T = window.GOVTRAIN, N = window.GOVNUT, tm = mins(), hs = G.habits.all().filter(h => !h.paused);
        const meals = N && N.meals && N.meals.dates ? new Set(N.meals.dates()) : new Set(), rows = [], logged = L ? new Set(L.days()) : new Set();
        for (let i = n - 1; i >= 0; i--) {
            const ds = G.addDays(today, -i), d = L ? L.get(ds) : null, o = { ds, mood: d ? d.mood : null, energy: d ? d.energy : null, sleep: d ? d.sleep : null, logged: logged.has(ds) };
            o.trained = T && T.doneDay ? (T.doneDay(ds) ? 1 : 0) : null; o.workMin = tm[ds] != null ? tm[ds] : null; o.meals = meals.size ? (meals.has(ds) ? 1 : 0) : null;
            o.habit = {}; hs.forEach(h => { if (h.created <= ds) o.habit[h.id] = h.days.includes(ds) ? 1 : 0; });
            rows.push(o);
        }
        return { rows, habits: hs.map(h => ({ id: h.id, name: h.name })) };
    }
    const nextOf = (rows, i, k) => (rows[i + 1] ? rows[i + 1][k] : null);

    function compare(rows, flagFn, outFn) { const a = [], b = []; rows.forEach((r, i) => { const f = flagFn(r), y = outFn(r, i); if (f == null || y == null) return; (f ? a : b).push(y); }); if (a.length < MIN_SIDE || b.length < MIN_SIDE) return null; const t = welch(a, b); if (t == null) return null; return { nWith: a.length, nWithout: b.length, withAvg: r1(mean(a)), withoutAvg: r1(mean(b)), diff: r2(mean(a) - mean(b)), t: r2(t) }; }

    function findings(opts) {
        const tb = table((opts && opts.days) || 90, opts && opts.today), rows = tb.rows, out = [], MOOD = 'mood', EN = 'energy';
        const outs = [[MOOD, 'מצב הרוח', 'mood', 0], [EN, 'האנרגיה', 'energy', 0], [MOOD, 'מצב הרוח למחרת', 'mood the next day', 1], [EN, 'האנרגיה למחרת', 'energy the next day', 1]];
        const acts = [['trained', 'ביום עם אימון', 'On days with a workout', r => r.trained]].concat(tb.habits.map(h => ['h:' + h.id, `ביום שסומן "${h.name}"`, `On days "${h.name}" was marked`, r => (h.id in r.habit ? r.habit[h.id] : null)])).concat([['meals', 'ביום שנרשמו ארוחות', 'On days meals were logged', r => r.meals]]);
        acts.forEach(([id, he, en, fx]) => outs.forEach(([k, ohe, oen, lag]) => {
            const c = compare(rows, fx, (r, i) => lag ? nextOf(rows, i, k) : r[k]); if (!c || Math.abs(c.diff) < DIFF_MIN || Math.abs(c.t) < T_MIN) return;
            const up = c.diff > 0; out.push({ id: id + '>' + k + lag, kind: 'diff', strength: Math.abs(c.t), data: c,
                he: `${he}, ${ohe} ${up ? 'גבוה' : 'נמוך'} יותר: ממוצע ${c.withAvg} לעומת ${c.withoutAvg} בלי (${c.nWith} ו-${c.nWithout} ימים).`,
                en: `${en}, ${oen} was ${up ? 'higher' : 'lower'}: average ${c.withAvg} vs ${c.withoutAvg} without (${c.nWith} and ${c.nWithout} days).` });
        }));
        [['sleep', 'שעות שינה', 'Hours of sleep']].forEach(([x, xhe, xen]) => outs.forEach(([k, ohe, oen, lag]) => {
            const xs = [], ys = []; rows.forEach((r, i) => { const y = lag ? nextOf(rows, i, k) : r[k]; if (r[x] != null && y != null) { xs.push(r[x]); ys.push(y); } }); if (xs.length < MIN_PAIRS) return; const r = pearson(xs, ys); if (r == null || Math.abs(r) < R_MIN) return;
            out.push({ id: x + '~' + k + lag, kind: 'corr', strength: Math.abs(r) * 5, data: { n: xs.length, r: r2(r), pts: xs.map((v, i) => [v, ys[i]]).slice(-120), xk: x, yk: k, lag }, he: `${xhe} ו${ohe}: קשר ${r > 0 ? 'חיובי' : 'שלילי'} ${Math.abs(r) < 0.5 ? 'בינוני' : 'חזק'} (r=${r2(r)}, ${xs.length} ימים).`, en: `${xen} and ${oen}: a ${Math.abs(r) < 0.5 ? 'moderate' : 'strong'} ${r > 0 ? 'positive' : 'negative'} relationship (r=${r2(r)}, ${xs.length} days).` });
        }));
        return out.sort((a, b) => b.strength - a.strength).slice(0, 8);
    }
    function trends(opts) {
        const tb = table(28, opts && opts.today), a = tb.rows.slice(0, 14), b = tb.rows.slice(14), o = [];
        [['mood', 'מצב הרוח', 'Mood', 0.3, 5], ['energy', 'האנרגיה', 'Energy', 0.3, 5], ['sleep', 'שעות השינה', 'Sleep hours', 0.4, 16]].forEach(([k, he, en, th]) => { const x = a.map(r => r[k]).filter(v => v != null), y = b.map(r => r[k]).filter(v => v != null); if (x.length < 5 || y.length < 5) return; const d = mean(y) - mean(x); o.push({ k, he, en, before: r1(mean(x)), now: r1(mean(y)), diff: r2(d), dir: Math.abs(d) < th ? 'flat' : d > 0 ? 'up' : 'down', nBefore: x.length, nNow: y.length }); });
        const tr = (rs) => { const v = rs.map(r => r.trained).filter(x => x != null); return v.length ? v.reduce((s, x) => s + x, 0) : null; }; const ta = tr(a), tbb = tr(b); if (ta != null && tbb != null) o.push({ k: 'trained', he: 'ימי אימון', en: 'Workout days', before: ta, now: tbb, diff: tbb - ta, dir: tbb === ta ? 'flat' : tbb > ta ? 'up' : 'down', nBefore: 14, nNow: 14 });
        return o;
    }
    function coverage(opts) {
        const rows = table(30, opts && opts.today).rows, c = f => rows.filter(f).length;
        return [['log', 'יומן יומי (מצב רוח, אנרגיה, שינה)', 'Daily log (mood, energy, sleep)', c(r => r.logged)], ['sleep', 'שעות שינה', 'Sleep hours', c(r => r.sleep != null)], ['train', 'אימון מתועד', 'Workout logged', c(r => r.trained === 1)], ['meals', 'ארוחות', 'Meals', c(r => r.meals === 1)], ['time', 'יומן זמן', 'Time log', c(r => r.workMin != null)]].map(([k, he, en, n]) => ({ k, he, en, days: n, of: 30 }));
    }
    function summary(opts) { const f = findings(opts), cv = coverage(opts), tr = trends(opts), days = cv[0].days; return { findings: f, coverage: cv, trends: tr, enough: days >= 14, days }; }
    window.GOVANALYST = { ribbonRows: (n, today) => table(n, today).rows.map(r => ({ ds: r.ds, mood: r.mood, sleep: r.sleep, trained: r.trained })), table, findings, trends, coverage, summary, MIN_SIDE, MIN_PAIRS, T_MIN, DIFF_MIN, R_MIN, welch, pearson };
})();
