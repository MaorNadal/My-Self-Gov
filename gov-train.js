/* ממשל אישי - אימונים (v0.60.46): בחירה, תכנון, סימון ומעקב אחרי אימונים לפי תאריך, מותאם מאפליקציית QB Master Class. window.GOVTRAIN.
   מפתח אחד: gov_train = { "YYYY-MM-DD": [ { id, k: 'ex'|'dr'|'cu', r: מזהה בספרייה, n: שם (לאימון חופשי), m: דקות, d: בוצע } ] }. הכול דיווח עצמי.
   אפשר לתכנן תאריכים עתידיים, אבל אי אפשר לסמן "בוצע" ליום שעוד לא הגיע. התוכן הכללי אינו ייעוץ רפואי או מקצועי. */
(function () {
    'use strict';
    const G = window.GOV, DATA = window.GOV_TRAIN_DATA; if (!G || !DATA) return;
    const KEY = 'train', MAXDAYS = 1500, MAXDAY = 30;
    const str = (v, n) => String(v == null ? '' : v).trim().slice(0, n);
    const lang = () => { try { return localStorage.getItem('gov_lang') === 'en' ? 'en' : 'he'; } catch (e) { return 'he'; } };
    const PR = {}; DATA.programs.forEach(x => PR[x.id] = x);
    const DR = {}, EX = {}; DATA.drills.forEach(x => DR[x.id] = x); DATA.ex.forEach(x => EX[x.id] = x);
    const load = () => { const v = G.rd(KEY, {}); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; };
    const save = o => { const keys = Object.keys(o).filter(k => G.DATE_RE.test(k)).sort().slice(-MAXDAYS), r = {}; keys.forEach(k => { if (Array.isArray(o[k]) && o[k].length) r[k] = o[k].slice(0, MAXDAY); }); return G.wr(KEY, r); };
    // סטים (v0.60.46): [{w: משקל בק"ג 0-500 (0 = משקל גוף), r: חזרות 1-100}], עד 12 סטים לתרגיל ביום.
    // סט: w משקל נוסף בק"ג (0 = משקל גוף), r חזרות, t שניות (לתרגילים נמדדי זמן כמו פלאנק). חייבים חזרות או זמן.
    const cleanSets = a => (Array.isArray(a) ? a : []).slice(0, 12).map(x => { const w = Math.round(Number(x && x.w) * 4) / 4, r = Math.round(Number(x && x.r)) || 0, t = Math.round(Number(x && x.t)) || 0; if (!(Number.isFinite(w) && w >= 0 && w <= 500 && r >= 0 && r <= 200 && t >= 0 && t <= 3600 && (r >= 1 || t >= 1))) return null; const o = { w, r }; if (t > 0) o.t = t; return o; }).filter(Boolean);
    const clean = e => { if (!e || typeof e !== 'object') return null; const k = e.k === 'ex' || e.k === 'dr' ? e.k : 'cu', r = str(e.r, 20); if (k === 'ex' && !EX[r]) return null; if (k === 'dr' && !DR[r]) return null; const n = k === 'cu' ? str(e.n, 80) : ''; if (k === 'cu' && n.length < 2) return null;
        const m = Math.round(Number(e.m)); const o = { id: str(e.id, 30) || G.uid(), k, r: k === 'cu' ? '' : r, n, m: Number.isFinite(m) && m > 0 && m <= 600 ? m : 0, d: e.d === true };
        if (e.s === 1) o.s = 1; const st = cleanSets(e.sets); if (st.length) o.sets = st; return o; };
    const day = ds => (load()[ds] || []).map(clean).filter(Boolean);
    function name(e, l) { l = l || lang(); if (e.k === 'ex') return EX[e.r].en && l === 'en' ? EX[e.r].en.name : EX[e.r].he.name; if (e.k === 'dr') return DR[e.r].name; return l === 'en' && e.n === api.CARDIO.he ? api.CARDIO.en : e.n; }
    function mutate(ds, fn) { if (!G.DATE_RE.test(ds)) return { ok: false, error: 'bad date' }; const all = load(), list = (all[ds] || []).map(clean).filter(Boolean); const r = fn(list); all[ds] = list; save(all); if (G.changed) G.changed(); return r || { ok: true }; }
    const has = (list, k, r) => list.some(x => x.k === k && x.r === r);
    // מיפוי תרגילי התוכנית האישית (mine) ו-QB לקבוצת השריר העיקרית. חימומים, זריקות, קפיצות, סופרסט זרועות ושיקום לא ממופים
    const MUMAP = (() => { const o = {}, put = (m, ids) => ids.split(' ').forEach(i => { o[i] = m; });
        put('chest', 'mine1e1 mine1e2 mine1e3 mine1e4 mine5e1 d1e1 d4e1'); put('triceps', 'mine1e5 mine1e6 mine1e7 mine4e6 mine5e5 d4e5'); put('back', 'mine2e1 mine2e2 mine2e3 mine2e4 mine5e2 d1e2 d4e2');
        put('biceps', 'mine2e5 mine2e6 mine2e7 mine4e5 mine5e4 d4e4'); put('quads', 'mine3e1 mine3e2 mine3e3 mine3e4 mine6e3 d2e1 d2e3 d5e1'); put('ham', 'mine3e5 mine6e1 mine6e2 d2e2 d5e2'); put('calves', 'mine3e6 mine6e4 d2e4');
        put('shoulders', 'mine4e1 mine4e2 mine4e3 mine4e4 mine5e3 d1e3 d4e3'); put('forearms', 'mine4e7 mine5e6 d1e5 d1e6 d4e6'); put('core', 'mine6e5 mine6e6 d2e5 d5e4');
        for (let i = 1; i <= 8; i++) put('chest', 'bw1e' + i); for (let i = 1; i <= 6; i++) put('core', 'bw2e' + i); for (let i = 1; i <= 8; i++) put('core', 'bw3e' + i); return o; })();
    // תרומה משנית: שכיבות סמיכה מעמיסות גם טריצפס וכתפיים (חצי סט לכל סט, שיטת "סטים אפקטיביים"); פלאנק מעמיס גם כתפיים וישבן קלות
    const SECOND = (() => { const o = {}; ['bw1e1', 'bw1e2', 'bw1e3', 'bw1e5', 'bw1e6', 'bw1e8'].forEach(i => { o[i] = [['triceps', .5], ['shoulders', .5]]; }); o.bw1e4 = [['triceps', 1], ['shoulders', .5]]; o.bw1e7 = [['shoulders', 1], ['triceps', .5]]; ['bw2e1', 'bw2e2', 'bw2e4', 'bw2e5', 'bw2e6'].forEach(i => { o[i] = [['shoulders', .25]]; }); o.bw2e4 = [['shoulders', .25], ['ham', .5]]; return o; })();
    const api = {
        DATA, lang, DR, EX, PR, day, name, all: load,
        L: (he, en) => lang() === 'en' ? en : he,
        tx: o => o[lang()] || o.he,
        add(ds, o) { return mutate(ds, list => { const e = clean(Object.assign({}, o, { id: '', d: false })); if (!e) return { ok: false, error: 'invalid' }; if (e.k !== 'cu' && has(list, e.k, e.r)) return { ok: false, error: 'dup' }; if (list.length >= MAXDAY) return { ok: false, error: 'full' }; list.push(e); return { ok: true, id: e.id }; }); },
        addPlanDay(ds, prog, n) { const ids = DATA.ex.filter(x => x.p === prog && x.day === String(n)).map(x => x.id); let added = 0; ids.forEach(r => { if (api.add(ds, { k: 'ex', r }).ok) added++; }); return { ok: true, added, total: ids.length }; },
        toggle(ds, id) { if (ds > G.localDate()) return { ok: false, error: 'future' }; return mutate(ds, list => { const e = list.find(x => x.id === id); if (!e) return { ok: false, error: 'missing' }; e.d = !e.d; return { ok: true, done: e.d }; }); },
        setMins(ds, id, m) { return mutate(ds, list => { const e = list.find(x => x.id === id); if (!e) return { ok: false }; const v = Math.round(Number(m)); e.m = Number.isFinite(v) && v > 0 && v <= 600 ? v : 0; return { ok: true }; }); },
        remove(ds, id) { return mutate(ds, list => { const i = list.findIndex(x => x.id === id); if (i >= 0) list.splice(i, 1); return { ok: true }; }); },
        // ספירה לפריט בספרייה: כמה פעמים סומן כבוצע ומתי לאחרונה
        stats(k, r) { let count = 0, last = '', planned = ''; const all = load(), td = G.localDate(); Object.keys(all).sort().forEach(ds => (all[ds] || []).forEach(x => { if (x && x.k === k && x.r === r) { if (x.d) { count++; last = ds; } else if (ds >= td && !planned) planned = ds; } })); return { count, last, planned }; },
        month(vm) { const all = load(), td = G.localDate(); let days = 0, done = 0, planned = 0, mins = 0; Object.keys(all).forEach(ds => { if (ds.slice(0, 7) !== vm) return; const l = (all[ds] || []).map(clean).filter(Boolean), dn = l.filter(x => x.d); if (dn.length) days++; done += dn.length; planned += l.length - dn.length; mins += dn.reduce((a, x) => a + x.m, 0); }); return { days, done, planned, mins }; },
        doneDay: ds => day(ds).some(x => x.d),
        // רצף: ימים רצופים שבהם סומן לפחות פריט אחד, עד היום (אם היום עוד ריק, הרצף של אתמול עדיין נספר)
        streak() { const all = load(); let d = G.localDate(); const has1 = x => (all[x] || []).some(e => e && e.d === true); if (!has1(d)) d = G.addDays(d, -1); let n = 0; while (has1(d) && n < 4000) { n++; d = G.addDays(d, -1); } return n; },
        weekDays(ds) { const td = ds || G.localDate(); let n = 0; for (let i = 0; i < 7; i++) if (api.doneDay(G.addDays(td, -i))) n++; return n; },

        // ייבוא מגיבוי QB Master Class (קובץ מאוחד או גיבוי האימונים/הלוח): קורא רק qbmc_drill_log, qbmc_workout_log ו-qbmc_cal_YYYY-MM-DD. כל השאר, כולל מפתחות API, נדחה.
        // כל ביצוע עבר נכנס כ"בוצע". תאריכים עתידיים או לא תקינים מדולגים. אין כפילות: פריט שכבר קיים ביום לא נוסף שוב.
        importQb(text) {
            let data; try { data = JSON.parse(text); } catch (e) { return { ok: false, error: 'bad' }; }
            if (!data || typeof data !== 'object' || Array.isArray(data)) return { ok: false, error: 'bad' };
            const obj = v => { try { const o = typeof v === 'string' ? JSON.parse(v) : v; return o && typeof o === 'object' ? o : null; } catch (e) { return null; } };
            const td = G.localDate(), all = load(), r = { drills: 0, exercises: 0, chips: 0, skipped: 0 }, byDrill = {}; DATA.drills.forEach(d => byDrill[d.name] = d.id);
            const put = (ds, e) => { if (!G.DATE_RE.test(ds) || ds > td) { r.skipped++; return false; } const list = (all[ds] || []).map(clean).filter(Boolean); if (list.length >= MAXDAY) { r.skipped++; return false; } const c = clean(Object.assign({}, e, { id: '', d: true })); if (!c) { r.skipped++; return false; } if (c.k !== 'cu' && list.some(x => x.k === c.k && x.r === c.r)) { r.skipped++; return false; } if (c.k === 'cu' && list.some(x => x.k === 'cu' && x.n === c.n)) { r.skipped++; return false; } list.push(c); all[ds] = list; return true; };
            const dl = obj(data.qbmc_drill_log); if (dl) Object.keys(dl).forEach(nm => { if (!byDrill[nm] || !Array.isArray(dl[nm])) return; dl[nm].forEach(ds => { if (typeof ds === 'string' && put(ds, { k: 'dr', r: byDrill[nm] })) r.drills++; }); });
            const wl = obj(data.qbmc_workout_log); const hadEx = new Set();
            if (wl) Object.keys(wl).forEach(id => { const e = wl[id]; if (!EX[id] || !e || !Array.isArray(e.dates)) return; e.dates.forEach(ds => { if (typeof ds !== 'string') return; hadEx.add(ds); if (put(ds, { k: 'ex', r: id })) r.exercises++; }); });
            const CH = { d1: 'יום 1: Upper Body (נפח)', d2: 'יום 2: Lower Body & Core', d3: 'יום 3: זריקות QB בשדה', d4: 'יום 4: Upper Body (היפרטרופיה)', d5: 'יום 5: Lower Body (מתפרץ)', d6: 'יום 6: התאוששות פעילה', special: 'אימון מיוחד', special_throw: 'אימון זריקות מיוחד', group: 'אימון קבוצתי', towel: 'Towel Drill', footwork: 'עבודת רגליים', iq: 'זמן Football IQ', measure: 'בדיקת מדדים אישית' };
            Object.keys(data).forEach(k => { const m = /^qbmc_cal_(\d{4}-\d{2}-\d{2})$/.exec(k); if (!m) return; const arr = (() => { try { const v = typeof data[k] === 'string' ? JSON.parse(data[k]) : data[k]; return Array.isArray(v) ? v : []; } catch (e) { return []; } })();
                arr.forEach(id => { if (typeof id !== 'string' || !CH[id]) return; if (/^d[1-6]$/.test(id) && hadEx.has(m[1])) return; if (put(m[1], { k: 'cu', n: CH[id] })) r.chips++; }); });
            if (!(r.drills + r.exercises + r.chips)) return Object.assign({ ok: false, error: 'none' }, r);
            save(all); if (G.changed) G.changed(); return Object.assign({ ok: true }, r);
        },
        exportJson() { return JSON.stringify({ gov_train: load() }, null, 2); },

        // כרטיס "אימונים להיום" לדף היום ולדשבורד. הדף שמציג אותו מגדיר trTg(id) שקורא ל-GOVTRAIN.toggle(היום, id) ומצייר מחדש.
        widgetHtml() {
            const td = G.localDate(), l = day(td), esc = G.esc, L = api.L, dn = l.filter(x => x.d).length, st = api.streak(), m = api.month(G.monthOf(td));
            const rows = l.map(e => `<label class="flex items-center gap-2 text-sm mt-2 ${e.d ? 'text-slate-500 line-through' : 'text-slate-100'}"><input type="checkbox" ${e.d ? 'checked' : ''} onchange="trTg('${esc(e.id)}')"><span class="flex-1" dir="auto">${esc(name(e))}</span>${e.m ? `<span class="text-[11px] text-slate-500">${e.m} ${L('דק׳', 'min')}</span>` : ''}</label>`).join('');
            return `<div class="flex flex-wrap items-center justify-between gap-2"><h2 class="font-bold text-white text-sm">🏋️ ${L('אימונים להיום', 'Training today')} <span class="text-slate-500 text-xs">(${dn}/${l.length})</span></h2><a href="calendar.html" class="text-xs text-sky-300">${L('ללוח השנה והאימונים', 'To the calendar and training')}</a></div>
                <div class="flex flex-wrap gap-3 text-[11px] text-slate-400 mt-1"><span>🔥 ${L('רצף', 'Streak')}: <b class="text-emerald-300">${st}</b></span><span>${L('7 ימים אחרונים', 'Last 7 days')}: <b class="text-sky-300">${api.weekDays()}/7</b></span><span>${L('החודש', 'This month')}: <b class="text-fuchsia-300">${m.days}</b> ${L('ימי אימון', 'training days')}</span></div>
                ${rows || `<div class="text-xs text-slate-500 mt-2">${L('אין אימונים מתוכננים להיום. אפשר לתכנן בלוח השנה.', 'No training planned for today. You can plan it in the calendar.')}</div>`}`;
        },

        // ---------- מעקב סטים (v0.60.46) ----------
        setSets(ds, id, sets) { return mutate(ds, list => { const e = list.find(x => x.id === id); if (!e) return { ok: false, error: 'missing' }; const st = cleanSets(sets); if (st.length) e.sets = st; else delete e.sets; if (st.length && ds <= G.localDate()) e.d = true; return { ok: true, n: st.length }; }); },
        e1rm: x => x.t && !x.r ? x.t : x.w > 0 ? Math.round(x.w * (1 + x.r / 30) * 10) / 10 : x.r,
        // מפעמים קודמות: [{ds, sets}] מהחדש לישן, לפני התאריך
        history(k, r, before, limit) { const all = load(), out = []; Object.keys(all).sort().reverse().forEach(ds => { if (ds >= before || out.length >= (limit || 5)) return; (all[ds] || []).forEach(x => { const c = clean(x); if (c && c.k === k && c.r === r && c.sets) out.push({ ds, sets: c.sets }); }); }); return out; },
        best(k, r) { let b = null; const all = load(); Object.keys(all).forEach(ds => (all[ds] || []).forEach(x => { const c = clean(x); if (!c || c.k !== k || c.r !== r || !c.sets) return; c.sets.forEach(st => { const v = api.e1rm(st); if (!b || v > b.e1 || (v === b.e1 && ds > b.ds)) b = { w: st.w, r: st.r, e1: v, ds }; }); })); return b; },
        // טווח חזרות וסטים מתוך התיאור של התרגיל ("4 סטים × 5-8 חזרות"); null אם אין
        range(r) { const x = EX[r]; if (!x) return null; const m = /(\d+) סטים × (\d+)(?:-(\d+))? (חזרות|שניות)/.exec(x.he.detail); return m ? { sets: +m[1], lo: +m[2], hi: +(m[3] || m[2]), unit: m[4] === 'שניות' ? 's' : 'r' } : null; },
        isTimed(r) { return !!(EX[r] && EX[r].t === 1); },
        // המלצה לפעם הבאה: התקדמות כפולה. כל הסטים בטווח העליון (וכל הסטים המתוכננים) -> מעלים משקל; אחרת אותו משקל ועוד חזרה.
        suggest(r, before) { const h = api.history('ex', r, before || (G.localDate() + '~'), 1)[0], rg = api.range(r); if (!h || !rg) return null;
            if (rg.unit === 's') { const ts = h.sets.map(x => x.t || 0).filter(Boolean); if (!ts.length) return null; const mn = Math.min.apply(null, ts); return mn >= rg.hi ? { w: 0, r: 0, t: rg.hi + 5, he: `כל הסטים בטווח העליון (${rg.hi} שניות). נסה ${rg.hi + 5} שניות או גרסה קשה יותר.`, en: `Every set reached the top of the range (${rg.hi} s). Try ${rg.hi + 5} s or a harder variation.` } : { w: 0, r: 0, t: Math.max(mn + 5, rg.lo), he: `נסה להוסיף כ-5 שניות לכל סט (בפעם הקודמת הקצר ביותר היה ${mn} שניות, יעד ${rg.hi}).`, en: `Try adding about 5 seconds to every set (last time the shortest was ${mn} s, target ${rg.hi}).` }; } const top = Math.max.apply(null, h.sets.map(x => x.w)), at = h.sets.filter(x => x.w === top), min = Math.min.apply(null, at.map(x => x.r));
            const lower = /Squat|Deadlift|Leg Press|Hip Thrust|Lunge/i.test(EX[r].en.name), inc = top === 0 ? 0 : lower ? 5 : 2.5;
            if (at.length >= Math.min(rg.sets, 3) && min >= rg.hi) return top === 0 ? { w: 0, r: rg.hi + 1, he: `כל הסטים בטווח העליון. נסה ${rg.hi + 1} חזרות, או הוסף משקל.`, en: `All sets at the top of the range. Try ${rg.hi + 1} reps, or add weight.` } : { w: top + inc, r: rg.lo, he: `כל הסטים בטווח העליון. עלה ל-${top + inc} ק"ג וחזור ל-${rg.lo}+ חזרות.`, en: `All sets at the top of the range. Go up to ${top + inc} kg and aim for ${rg.lo}+ reps.` };
            if (min >= rg.lo) return { w: top, r: min + 1, he: `אותו משקל (${top} ק"ג), נסה להוסיף חזרה בכל סט (יעד ${rg.hi}).`, en: `Same weight (${top} kg), try to add a rep on every set (target ${rg.hi}).` };
            return { w: top, r: rg.lo, he: `אותו משקל (${top} ק"ג) עד שכל הסטים ב-${rg.lo}+ חזרות.`, en: `Same weight (${top} kg) until every set reaches ${rg.lo}+ reps.` }; },
        // ---------- מתכנן אימונים (v0.60.46) ----------
        // התבניות בנויות מתרגילי התוכנית האישית (mine). 1-5 אימונים בשבוע; ימי השבוע (0=ראשון) קבועים כדי לשמור יום מנוחה בין אימונים כשאפשר.
        TEMPLATES: {
            1: [{ dow: 1, he: 'גוף מלא', en: 'Full body', ids: ['7e1', '1e2', '2e1', '3e1', '4e3', '5e1', '9e5'] }],
            2: [{ dow: 0, he: 'גוף עליון', en: 'Upper body', ids: ['1e2', '2e1', '3e1', '1e1', '2e5', '4e1', '5e1'] }, { dow: 3, he: 'גוף תחתון', en: 'Lower body', ids: ['7e1', '8e1', '7e3', '8e2', '9e1', '9e5'] }],
            3: [{ dow: 0, he: 'גוף עליון: חזה וגב', en: 'Upper body: chest and back', ids: ['1e2', '2e1', '1e1', '2e5', '3e3', '5e4', '4e3'] }, { dow: 2, he: 'גוף תחתון', en: 'Lower body', ids: ['7e1', '8e1', '7e4', '8e2', '9e1', '9e5'] }, { dow: 4, he: 'כתפיים וזרועות', en: 'Shoulders and arms', ids: ['3e1', '3e3', '3e5', '4e1', '5e1', '4e5', '5e2', '6e1'] }],
            4: [{ dow: 0, he: 'גוף עליון A: חזה וגב', en: 'Upper A: chest and back', ids: ['1e2', '2e3', '3e1', '2e4', '5e3', '4e3'] }, { dow: 1, he: 'גוף תחתון A: ארבע-ראשי', en: 'Lower A: quads', ids: ['7e1', '7e3', '7e5', '8e2', '9e1', '9e5'] }, { dow: 3, he: 'גוף עליון B: כתפיים וזרועות', en: 'Upper B: shoulders and arms', ids: ['1e1', '2e5', '3e3', '3e5', '4e1', '5e1', '4e5', '5e4'] }, { dow: 4, he: 'גוף תחתון B: שרשרת אחורית', en: 'Lower B: posterior chain', ids: ['8e1', '7e2', '8e4', '7e4', '9e2', '9e4'] }],
            5: [{ dow: 0, he: 'חזה וטריצפס', en: 'Chest and triceps', ids: ['1e2', '1e1', '1e3', '1e5', '5e1', '5e2', '5e4'] }, { dow: 1, he: 'גב וביצפס', en: 'Back and biceps', ids: ['2e1', '2e3', '2e5', '2e6', '4e1', '4e2', '4e5'] }, { dow: 2, he: 'רגליים: ארבע-ראשי', en: 'Legs: quads', ids: ['7e1', '7e2', '7e4', '7e5', '9e1', '9e5'] }, { dow: 3, he: 'כתפיים וזרועות', en: 'Shoulders and arms', ids: ['3e1', '3e3', '3e5', '3e6', '4e4', '5e6', '6e1'] }, { dow: 4, he: 'רגליים: שרשרת אחורית וליבה', en: 'Legs: posterior chain and core', ids: ['8e1', '8e4', '8e2', '8e5', '9e2', '9e4'] }]
        },
        PHASES: { mass: { he: 'מסה', en: 'Mass' }, recomp: { he: 'הרכב גוף (מסה לתוך חיטוב)', en: 'Recomposition (growing into definition)' }, cut: { he: 'חיטוב', en: 'Cut' } },
        CARDIO: { he: 'קרדיו קל (הליכה מהירה או אופניים)', en: 'Easy cardio (brisk walk or bike)' },
        weekPlan(freq) { const f = Math.max(1, Math.min(5, Math.round(Number(freq)) || 3)); return (api.TEMPLATES[f] || api.TEMPLATES[3]).map(t => ({ dow: t.dow, he: t.he, en: t.en, ids: t.ids.map(i => 'pro' + i) })); },
        // מוסיף ליומן את האימונים המתוכננים לטווח תאריכים לפי יעד האימונים והשלב במדיניות של כל חודש. opt.replace: קודם מנקה מתוכנן שלא בוצע (שנוצר ע"י המתכנן) מהיום והלאה.
        applyPlan(from, to, opt) {
            opt = opt || {}; let added = 0, removed = 0; const td = G.localDate(); if (!G.DATE_RE.test(from) || !G.DATE_RE.test(to) || to < from || G.addDays(from, 100) < to) return { ok: false, error: 'range' };
            if (opt.replace) { const all = load(); Object.keys(all).forEach(ds => { if (ds < from || ds > to || ds < td) return; const l = (all[ds] || []).map(clean).filter(Boolean), keep = l.filter(x => !(x.s === 1 && !x.d && !x.sets)); removed += l.length - keep.length; all[ds] = keep; }); save(all); }
            for (let ds = from; ds <= to; ds = G.addDays(ds, 1)) {
                const P = G.policy.get(G.monthOf(ds));
                const dow = new Date(Number(ds.slice(0, 4)), Number(ds.slice(5, 7)) - 1, Number(ds.slice(8))).getDay(), plan = api.weekPlan(P.tTarget), ses = plan.find(x => x.dow === dow);
                if (ses) ses.ids.forEach(r => { const all = load(), list = (all[ds] || []).map(clean).filter(Boolean); if (list.length >= MAXDAY || has(list, 'ex', r)) return; list.push(Object.assign(clean({ k: 'ex', r }), { s: 1 })); all[ds] = list; save(all); added++; });
                else if ((P.tPhase === 'cut' || P.tPhase === 'recomp') && [2, 5].includes(dow) && !plan.some(x => x.dow === dow)) { const all = load(), list = (all[ds] || []).map(clean).filter(Boolean), nm = api.CARDIO.he; if (!list.some(x => x.k === 'cu' && x.n === nm) && list.length < MAXDAY && !list.some(x => x.k === 'ex')) { list.push({ id: G.uid(), k: 'cu', r: '', n: nm, m: 25, d: false, s: 1 }); all[ds] = list; save(all); added++; } }
            }
            return { ok: true, added, removed };
        },
        // ---------- מפת שרירים (v0.60.46): סטים שבועיים לכל קבוצת שריר. ממופים רק תרגילי ספריית pro ----------
        MUSCLES: { chest: ['חזה', 'Chest'], back: ['גב', 'Back'], shoulders: ['כתפיים', 'Shoulders'], biceps: ['ביצפס', 'Biceps'], triceps: ['טריצפס', 'Triceps'], forearms: ['אמות', 'Forearms'], quads: ['ארבע-ראשי', 'Quads'], ham: ['ירך אחורית וישבן', 'Hamstrings and glutes'], calves: ['תאומים', 'Calves'], core: ['ליבה', 'Core'] },
        muscleOf(r) { r = String(r || ''); const m = /^pro(\d)e(\d)$/.exec(r); if (m) { const d = +m[1], e = +m[2]; return ['chest', 'back', 'shoulders', 'biceps', 'triceps', 'forearms', 'quads', 'ham'][d - 1] || (e <= 3 ? 'calves' : 'core'); } return MUMAP[r] || null; },
        // כל השרירים שתרגיל מעמיס: [[שריר, משקל]], הראשי במשקל 1
        muscleShares(r) { const m = api.muscleOf(r); return m ? [[m, 1]].concat(SECOND[r] || []) : []; },
        // start: תאריך ראשון של השבוע (יום ראשון). מחזיר {muscle: {done, planned}}: סטים שבוצעו (מתועדים, או לפי התוכנית אם סומן בוצע בלי סטים) וסטים מתוכננים שעוד לא בוצעו
        weekSets(start) { const o = {}; Object.keys(api.MUSCLES).forEach(k => o[k] = { done: 0, planned: 0 }); for (let i = 0; i < 7; i++) { const ds = G.addDays(start, i); api.day(ds).forEach(e => { if (e.k !== 'ex') return; const sh = api.muscleShares(e.r); if (!sh.length) return; const rg = api.range(e.r), n = e.sets && e.sets.length ? e.sets.length : (rg ? rg.sets : 3); sh.forEach(([mu, wt]) => { if (e.d) o[mu].done += n * wt; else o[mu].planned += n * wt; }); }); } Object.keys(o).forEach(k => { o[k].done = Math.round(o[k].done * 10) / 10; o[k].planned = Math.round(o[k].planned * 10) / 10; }); return o; },
        // נפח שבועי מתועד לכל שריר: סטים, חזרות, שניות ומשקל כולל (טון), רק מסטים שתועדו בפועל. תרומה משנית נספרת רק לסטים
        weekVol(start) { const o = {}; Object.keys(api.MUSCLES).forEach(k => o[k] = { sets: 0, reps: 0, sec: 0, ton: 0, ex: {} }); for (let i = 0; i < 7; i++) { const ds = G.addDays(start, i); api.day(ds).forEach(e => { if (e.k !== 'ex' || !e.d || !e.sets) return; const sh = api.muscleShares(e.r); sh.forEach(([mu, wt], idx) => { const v = o[mu]; v.sets += e.sets.length * wt; if (idx === 0) { e.sets.forEach(st => { v.reps += st.r; v.sec += st.t || 0; v.ton += (st.w || 0) * st.r; }); const x = v.ex[e.r] = v.ex[e.r] || { sets: 0, reps: 0, sec: 0 }; x.sets += e.sets.length; e.sets.forEach(st => { x.reps += st.r; x.sec += st.t || 0; }); } }); }); } Object.keys(o).forEach(k => { o[k].sets = Math.round(o[k].sets * 10) / 10; o[k].ton = Math.round(o[k].ton); }); return o; },
        // ---------- החלפת תרגיל והתקדמות (v0.60.46) ----------
        // חלופות לאותה קבוצת שריר: תרגילים אחרים מספריית pro (או מאותה תוכנית ויום)
        alternatives(r) { const x = EX[r]; if (!x) return []; const p = x.p === 'pro' ? 'pro' : x.p; return DATA.ex.filter(y => y.p === p && y.day === x.day && y.id !== r).map(y => y.id); },
        swap(ds, id, nr) { return mutate(ds, list => { const e = list.find(x => x.id === id); if (!e || e.k !== 'ex' || !EX[nr] || !EX[e.r]) return { ok: false, error: 'missing' }; if (has(list, 'ex', nr)) return { ok: false, error: 'dup' }; e.r = nr; delete e.sets; e.d = false; return { ok: true }; }); },
        // רשימת תרגילים שיש להם סטים מתועדים, עם מספר אימונים והשיא
        loggedRefs() { const all = load(), m = {}; Object.keys(all).forEach(ds => (all[ds] || []).forEach(x => { const c = clean(x); if (c && c.k === 'ex' && c.sets && EX[c.r]) m[c.r] = (m[c.r] || 0) + 1; })); return Object.keys(m).map(r => ({ r, n: m[r] })).sort((a, b) => b.n - a.n); },
        // נקודה לכל אימון: שיא 1RM משוער, נפח (משקל×חזרות) והסט הטוב ביותר
        progress(r) { const all = load(), pts = []; Object.keys(all).sort().forEach(ds => (all[ds] || []).forEach(x => { const c = clean(x); if (!c || c.k !== 'ex' || c.r !== r || !c.sets) return; let best = null, vol = 0; c.sets.forEach(st => { const v = api.e1rm(st); if (!best || v > best.e1) best = { w: st.w, r: st.r, t: st.t, e1: v }; vol += st.t && !st.r ? st.t : (st.w || 0) * st.r; }); pts.push({ ds, e1: best.e1, w: best.w, r: best.r, t: best.t || 0, vol: Math.round(vol), sets: c.sets.length }); })); return pts; },
        // גרף SVG פנימי (ללא ספריות). pts מ-progress
        chartSvg(pts, label) { if (!pts || pts.length < 2) return ''; const W = 320, H = 110, pd = 22, ys = pts.map(p => p.e1), mn = Math.min.apply(null, ys), mx = Math.max.apply(null, ys), rg = mx - mn || 1, X = i => pd + i * (W - 2 * pd) / (pts.length - 1), Y = v => H - pd - (v - mn) * (H - 2 * pd) / rg;
            const d = pts.map((p, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(p.e1).toFixed(1)).join(' '), dots = pts.map((p, i) => `<circle cx="${X(i).toFixed(1)}" cy="${Y(p.e1).toFixed(1)}" r="3" fill="#38bdf8"><title>${G.esc(p.ds)}: ${p.e1}</title></circle>`).join('');
            return `<svg viewBox="0 0 ${W} ${H}" class="w-full max-w-md" role="img" aria-label="${G.esc(label || '')}" direction="ltr"><path d="${d}" fill="none" stroke="#38bdf8" stroke-width="2"/>${dots}<text x="4" y="${Y(mx) + 4}" font-size="9" fill="#94a3b8">${mx}</text><text x="4" y="${Y(mn) + 4}" font-size="9" fill="#94a3b8">${mn}</text><text x="${pd}" y="${H - 4}" font-size="9" fill="#94a3b8">${G.esc(pts[0].ds.slice(5))}</text><text x="${W - pd}" y="${H - 4}" font-size="9" fill="#94a3b8" text-anchor="end">${G.esc(pts[pts.length - 1].ds.slice(5))}</text></svg>`; },
        // כל מופעי הימים (לחישוב צבעים בלוח)
        daySummary(ds) { const l = day(ds); return { total: l.length, done: l.filter(x => x.d).length }; }
    };
    window.GOVTRAIN = api;
})();
