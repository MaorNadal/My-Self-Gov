/* ממשל אישי - תזונה (v0.45): יעד יומי (Mifflin-St Jeor), רישום ארוחות, ציון יומי לפי קִרבה ליעד, ממוצעים ומגמה, לוח חודשי, וייבוא מגיבוי QB Master Class.
   כל הנתונים דיווח עצמי. הערכת AI (אופציונלית, דרך GOVAI.ask עם אישור) היא "הערכת מודל" בלבד ותמיד מסומנת. הנוסחאות הן הערכות מקובלות, לא ייעוץ תזונתי. */
(function () {
    'use strict';
    const G = window.GOV; if (!G) return;
    const str = (v, n) => String(v == null ? '' : v).trim().slice(0, n), rd = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v == null ? d : v; } catch (e) { return d; } }, wr = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };
    const int = (v, lo, hi) => { const n = Math.round(Number(String(v == null ? '' : v).replace(/,/g, ''))); return Number.isFinite(n) && n >= lo && n <= hi ? n : null; };
    const DK = 'gov_nutri_days', TK = 'gov_nutri_t', MAXDAYS = 1200;
    const GOALS = { bulk: 'בניית מסה', maintain: 'שמירה על משקל', cut: 'הפחתת שומן' }, ACT = { '1.375': 'אימונים 2-3 בשבוע', '1.55': 'אימונים 4-5 בשבוע', '1.725': 'אימונים כמעט יומיים', '1.9': 'עומס מאוד גבוה' };
    const cleanMeal = o => { o = o && typeof o === 'object' ? o : {}; const k = int(o.kcal != null ? o.kcal : o.calories, 0, 10000), p = int(o.protein, 0, 1000); if (k == null || p == null) return null; const t = /^\d{1,2}:\d{2}$/.test(String(o.time || '')) ? String(o.time) : ''; return { desc: str(o.desc, 160) || 'ארוחה', kcal: k, protein: p, time: t, manual: o.manual !== false && !o.ai, ai: o.ai === true }; };
    const allDays = () => { const v = rd(DK, {}); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; };
    const saveDays = all => { const keys = Object.keys(all).filter(k => G.DATE_RE.test(k)).sort().slice(-MAXDAYS), o = {}; keys.forEach(k => { if (Array.isArray(all[k]) && all[k].length) o[k] = all[k].slice(0, 40); }); return wr(DK, o); };
    const targets = {
        GOALS, ACT,
        get() { const t = rd(TK, {}); t.goal = GOALS[t.goal] ? t.goal : 'maintain'; const n = (k, lo, hi) => { const v = Number(t[k]); return Number.isFinite(v) && v >= lo && v <= hi ? v : null; }; return { weight: n('weight', 20, 300), height: n('height', 100, 250), age: n('age', 12, 100), sex: t.sex === 'female' ? 'female' : 'male', activity: ACT[String(t.activity)] ? String(t.activity) : '1.55', goal: t.goal, calories: int(t.calories, 500, 10000), protein: int(t.protein, 10, 600) }; },
        save(o) { const c = Object.assign(targets.get(), o || {}); return wr(TK, c); },
        // נוסחת Mifflin-St Jeor + מכפיל פעילות + התאמה למטרה. הערכה בלבד.
        calc(o) { const t = Object.assign(targets.get(), o || {}); if (!t.weight || !t.height || !t.age) return { ok: false, error: 'נדרשים משקל, גובה וגיל.' };
            const bmr = 10 * t.weight + 6.25 * t.height - 5 * t.age + (t.sex === 'male' ? 5 : -161), tdee = bmr * Number(t.activity), f = t.goal === 'bulk' ? [1.15, 2.0] : t.goal === 'cut' ? [0.82, 2.2] : [1, 1.8];
            const calories = Math.round(tdee * f[0]), protein = Math.round(t.weight * f[1]); return { ok: true, bmr: Math.round(bmr), tdee: Math.round(tdee), calories, protein, perKg: f[1], goal: t.goal }; }
    };
    // ---------- יומן משקל גוף (v0.60.46): משקל בוקר לפי תאריך, מגמה בשיפוע ליניארי ל-21 ימים והערכה מול שלב האימון ----------
    const BK = 'gov_bodyw', BMAX = 1500;
    const bw = {
        all() { const v = rd(BK, {}), o = {}; if (v && typeof v === 'object' && !Array.isArray(v)) Object.keys(v).forEach(k => { const n = Number(v[k]); if (G.DATE_RE.test(k) && Number.isFinite(n) && n >= 25 && n <= 350) o[k] = Math.round(n * 10) / 10; }); return o; },
        set(ds, kg) { const n = Number(String(kg).replace(',', '.')); if (!G.DATE_RE.test(ds || '') || ds > G.localDate() || !Number.isFinite(n) || n < 25 || n > 350) return { ok: false, error: 'bad' }; const a = bw.all(); a[ds] = Math.round(n * 10) / 10; const keys = Object.keys(a).sort().slice(-BMAX), o = {}; keys.forEach(k => o[k] = a[k]); wr(BK, o); if (G.changed) G.changed(); return { ok: true }; },
        remove(ds) { const a = bw.all(); delete a[ds]; wr(BK, a); if (G.changed) G.changed(); return { ok: true }; },
        series(n) { const a = bw.all(), from = G.addDays(G.localDate(), -(n || 60) + 1); return Object.keys(a).sort().filter(d => d >= from).map(d => ({ ds: d, kg: a[d] })); },
        // שיפוע ליניארי (ק"ג לשבוע) על 21 הימים האחרונים. דורש 4 שקילות לפחות על פני 10 ימים לפחות; אחרת null.
        trend() { const pts = bw.series(21); if (pts.length < 4) return null; const t0 = pts[0].ds, X = d => Math.round((Date.parse(d + 'T00:00:00Z') - Date.parse(t0 + 'T00:00:00Z')) / 86400000), span = X(pts[pts.length - 1].ds); if (span < 10) return null; const n = pts.length, xs = pts.map(p => X(p.ds)), ys = pts.map(p => p.kg), mx = xs.reduce((a, b) => a + b, 0) / n, my = ys.reduce((a, b) => a + b, 0) / n; let nu = 0, de = 0; for (let i = 0; i < n; i++) { nu += (xs[i] - mx) * (ys[i] - my); de += (xs[i] - mx) * (xs[i] - mx); } const perWeek = Math.round(nu / de * 7 * 100) / 100, cur = pts[pts.length - 1].kg; return { n, span, perWeek, pct: Math.round(perWeek / cur * 1000) / 10, cur }; },
        // טווחי קצב שבועי באחוזי משקל גוף לפי שלב; הערכה כללית, לא ייעוץ
        RANGES: { mass: [0.1, 0.35], recomp: [-0.25, 0.15], cut: [-1, -0.4] },
        advice(phase) { const t = bw.trend(), r = bw.RANGES[phase] || bw.RANGES.recomp; if (!t) return { ok: false }; const st = t.pct < r[0] ? 'low' : t.pct > r[1] ? 'high' : 'in', gap = st === 'low' ? r[0] - t.pct : st === 'high' ? t.pct - r[1] : 0, kcal = Math.min(250, Math.max(100, Math.round(gap / 100 * t.cur * 1100 / 50) * 50)); return Object.assign({ ok: true, state: st, range: r, kcal }, t); }
    };
    const meals = {
        day: ds => (allDays()[ds] || []).map(cleanMeal).filter(Boolean),
        add(ds, o) { if (!G.DATE_RE.test(ds || '') || ds > G.localDate()) return { ok: false, error: 'תאריך לא תקין (לא עתידי).' }; const m = cleanMeal(o); if (!m) return { ok: false, error: 'קלוריות (0 עד 10,000) וחלבון (0 עד 1,000) חייבים להיות מספרים.' };
            if (!m.time) { const t = new Date(); m.time = String(t.getHours()).padStart(2, '0') + ':' + String(t.getMinutes()).padStart(2, '0'); }
            const all = allDays(); all[ds] = (all[ds] || []).concat([m]); if ((all[ds] || []).length > 40) return { ok: false, error: 'עד 40 ארוחות ליום.' }; return saveDays(all) ? { ok: true } : { ok: false, error: 'השמירה נכשלה.' }; },
        remove(ds, i) { const all = allDays(), l = (all[ds] || []).slice(); if (i < 0 || i >= l.length) return false; l.splice(i, 1); all[ds] = l; if (!l.length) delete all[ds]; return saveDays(all); },
        clearDay(ds) { const all = allDays(); delete all[ds]; return saveDays(all); },
        dates: () => Object.keys(allDays()).filter(k => G.DATE_RE.test(k) && allDays()[k].length).sort()
    };
    const sums = ds => { const l = meals.day(ds); return { kcal: l.reduce((s, m) => s + m.kcal, 0), protein: l.reduce((s, m) => s + m.protein, 0), count: l.length }; };
    // ציון: קִרבה ליעד (100% = בדיוק ביעד; חריגה מעלה/מטה מורידה). בלי יעד או בלי ארוחות: אין ציון (ולא "כישלון").
    const gradeFor = v => v >= 95 ? ['A+', '#34d399'] : v >= 90 ? ['A', '#34d399'] : v >= 85 ? ['A-', '#4ade80'] : v >= 80 ? ['B+', '#a3e635'] : v >= 75 ? ['B', '#a3e635'] : v >= 70 ? ['B-', '#facc15'] : v >= 65 ? ['C+', '#facc15'] : v >= 60 ? ['C', '#fb923c'] : v >= 55 ? ['C-', '#fb923c'] : v >= 50 ? ['D+', '#f87171'] : v >= 40 ? ['D', '#f87171'] : ['F', '#ef4444'];
    const adh = (x, t) => Math.max(0, Math.min(100, 100 - Math.abs(x - t) / t * 100));
    function grade(ds) { const t = targets.get(); if (!t.calories || !t.protein) return null; const s = sums(ds); if (!s.count) return null; const c = adh(s.kcal, t.calories), p = adh(s.protein, t.protein), g = gradeFor((c + p) / 2); return { letter: g[0], color: g[1], calPct: Math.round(c), proPct: Math.round(p) }; }
    const avg = a => a.length ? Math.round(a.reduce((s, x) => s + x, 0) / a.length) : null;
    function range(from, to) { const days = meals.dates().filter(d => d >= from && d <= to); return { days: days.length, kcal: avg(days.map(d => sums(d).kcal)), protein: avg(days.map(d => sums(d).protein)) }; }
    function overall() { const t = targets.get(), days = meals.dates(); if (!days.length) return { days: 0, cal: null, pro: null }; if (!t.calories || !t.protein) return { days: days.length, cal: null, pro: null }; return { days: days.length, cal: avg(days.map(d => adh(sums(d).kcal, t.calories))), pro: avg(days.map(d => adh(sums(d).protein, t.protein))) }; }
    function trend(n) { const td = G.localDate(), out = { labels: [], kcal: [], protein: [] }; for (let i = n - 1; i >= 0; i--) { const d = G.addDays(td, -i), s = sums(d); out.labels.push(d); out.kcal.push(s.count ? s.kcal : null); out.protein.push(s.count ? s.protein : null); } return out; }
    // ייבוא מגיבוי QB Master Class (קובץ מאוחד או גיבוי תזונה): רק qbmc_meals_YYYY-MM-DD ו-qbmc_nutrition_targets. מפתחות אחרים, כולל מפתח API, נדחים. ימים קיימים לא נדרסים אלא אם replace.
    function importQb(text, opt) { opt = opt || {}; let data; try { data = JSON.parse(text); } catch (e) { return { ok: false, error: 'קובץ JSON לא תקין.' }; } if (!data || typeof data !== 'object' || Array.isArray(data)) return { ok: false, error: 'מבנה הקובץ לא מוכר.' };
        const all = allDays(), r = { ok: true, days: 0, meals: 0, skippedExisting: 0, bad: 0, targets: false };
        Object.keys(data).forEach(k => { const m = /^qbmc_meals_(\d{4}-\d{2}-\d{2})$/.exec(k); if (m) { const ds = m[1]; if (!G.DATE_RE.test(ds) || ds > G.localDate()) { r.bad++; return; } let arr; try { arr = typeof data[k] === 'string' ? JSON.parse(data[k]) : data[k]; } catch (e) { r.bad++; return; } if (!Array.isArray(arr)) { r.bad++; return; }
            const clean = arr.map(x => { const c = cleanMeal(Object.assign({}, x, { manual: x && x.manual === true })); return c; }).filter(Boolean); if (!clean.length) { r.bad++; return; } if (all[ds] && all[ds].length && !opt.replace) { r.skippedExisting++; return; } all[ds] = clean.slice(0, 40); r.days++; r.meals += clean.length; }
            else if (k === 'qbmc_nutrition_targets' && !(targets.get().calories) || (k === 'qbmc_nutrition_targets' && opt.replace)) { let t; try { t = typeof data[k] === 'string' ? JSON.parse(data[k]) : data[k]; } catch (e) { return; } if (t && typeof t === 'object') { targets.save({ weight: Number(t.weight) || null, height: Number(t.height) || null, age: Number(t.age) || null, sex: t.sex, activity: String(t.activity || '1.55'), goal: t.goal, calories: Number(t.calories) || null, protein: Number(t.protein) || null }); r.targets = true; } } });
        if (!saveDays(all)) return { ok: false, error: 'השמירה נכשלה (האחסון מלא?).' }; return r; }
    const exportJson = () => JSON.stringify({ kind: 'gov-nutrition', version: 1, targets: targets.get(), days: allDays() }, null, 1);
    // הערכת קלוריות וחלבון בעזרת AI: מסומן "הערכת מודל", נבדק בקוד (טווחים), ולא נשמר בלי אישור המשתמש
    async function aiEstimate(desc) { if (!window.GOVAI) return { ok: false, error: 'מודול ה-AI לא נטען.' }; const d = str(desc, 300); if (d.length < 3) return { ok: false, error: 'תאר את הארוחה (לפחות 3 תווים).' };
        const r = await window.GOVAI.ask({ title: 'הערכת קלוריות וחלבון', names: [], json: true, data: 'הארוחה: ' + d, task: 'הערך קלוריות וחלבון (גרם) בארוחה שבנתונים, לפי הכמויות שנכתבו. אם אין כמויות, הנח מנה סטנדרטית. החזר JSON בלבד: {"kcal": מספר, "protein": מספר}. אל תוסיף טקסט.' });
        if (!r.ok) return r; let j; try { const t = String(r.text), a = t.indexOf('{'), b = t.lastIndexOf('}'); j = JSON.parse(t.slice(a, b + 1)); } catch (e) { return { ok: false, error: 'התשובה לא הייתה קריאה.' }; }
        const k = int(j.kcal, 0, 5000), p = int(j.protein, 0, 400); if (k == null || p == null) return { ok: false, error: 'המודל החזיר ערכים לא סבירים. הזן ידנית.' }; return { ok: true, kcal: k, protein: p, model: r.model || '' }; }
    window.GOVNUT = { bw, targets, meals, sums, grade, range, overall, trend, importQb, exportJson, aiEstimate, GOALS, ACT };
})();
