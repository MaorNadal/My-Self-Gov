/* ממשל אישי - חדר חדשות (v0.60.46): גיליון יומי מנתוני אמת בשלושה קווי עריכה, בריף בוקר וערב, מדד אמינות וארכיון.
   כל התוכן נבנה בקוד מהנתונים (ללא AI): אין שום עובדה שלא קיימת במערכת. הטון (הכותרת / המבקר) הוא ניסוח בלבד, והנתון תמיד כתוב כפי שהוא.
   נכתב על ידי Claude, בעברית ובאנגלית (בחירה לפי gov_lang). לא נבדק על קוראים אנושיים. */
(function () {
    'use strict';
    const G = window.GOV; if (!G || window.GOVMEDIA) return;
    const KEY = 'media', MAXDAYS = 400;
    const EN = (() => { try { return localStorage.getItem('gov_lang') === 'en'; } catch (e) { return false; } })();
    const OUTLETS = [
        { id: 'pro', he: 'הכותרת', en: 'The Headline', tag: { he: 'מקורב לממשלה', en: 'Pro-government' }, color: '#38bdf8' },
        { id: 'crit', he: 'המבקר', en: 'The Critic', tag: { he: 'ביקורתי', en: 'Critical' }, color: '#f87171' },
        { id: 'fact', he: 'הנתון', en: 'The Figure', tag: { he: 'עובדות בלבד', en: 'Facts only' }, color: '#a3e635' }
    ];
    const hash = s => { let h = 2166136261; s = String(s); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
    const pick = (arr, seed) => arr[hash(seed) % arr.length];
    const str = (v, n) => String(v == null ? '' : v).slice(0, n);
    const DATE = /^\d{4}-\d\d-\d\d$/;
    const clean = v => {
        const o = v && typeof v === 'object' && !Array.isArray(v) ? v : {}, c = o.cfg && typeof o.cfg === 'object' ? o.cfg : {}, days = {};
        const d0 = o.days && typeof o.days === 'object' ? o.days : {};
        Object.keys(d0).filter(k => DATE.test(k)).sort().slice(-MAXDAYS).forEach(k => {
            const d = d0[k] && typeof d0[k] === 'object' ? d0[k] : {}, cl = {};
            OUTLETS.forEach(ou => { const x = d.claims && d.claims[ou.id]; if (x === 'up' || x === 'down' || x === 'flat') cl[ou.id] = x; });
            days[k] = { score: d.score == null || !isFinite(Number(d.score)) ? null : Math.max(0, Math.min(100, Math.round(Number(d.score)))), goal: str(d.goal, 300), ans: str(d.ans, 800), claims: cl };
        });
        const inv = {}, i0 = o.inv && typeof o.inv === 'object' && !Array.isArray(o.inv) ? o.inv : {};
        Object.keys(i0).filter(k => /^[a-z]+:[\w:-]{1,60}$/.test(k)).slice(-150).forEach(k => { const x = i0[k] && typeof i0[k] === 'object' ? i0[k] : {}; inv[k] = { first: DATE.test(x.first || '') ? x.first : '', resp: str(x.resp, 800), at: DATE.test(x.at || '') ? x.at : '', he: str(x.he, 300), en: str(x.en, 300), ask: str(x.ask, 300), askEn: str(x.askEn, 300) }; });
        return { cfg: { on: c.on !== false, int: [1, 2, 3].includes(c.int) ? c.int : 2 }, days, inv };
    };
    let ST = clean(G.rd(KEY, {})); const save = () => { ST = clean(ST); G.wr(KEY, ST); };
    const day = d => ST.days[d] || (ST.days[d] = { score: null, goal: '', ans: '', claims: {} });
    function snap() { // מצלם את הציון החי של היום (מתעדכן במהלך היום; הערך האחרון נשאר)
        const td = G.localDate(), sc = G.score(G.monthOf(td)); if (!sc || sc.total == null) return null;
        day(td).score = Math.round(sc.total); save(); return day(td).score;
    }
    const lastBefore = d => { const k = Object.keys(ST.days).filter(x => x < d && ST.days[x].score != null).sort().pop(); return k ? { d: k, score: ST.days[k].score } : null; };
    function slope3(d) { const ks = Object.keys(ST.days).filter(x => x <= d && ST.days[x].score != null).sort().slice(-4); if (ks.length < 2) return 0; return (ST.days[ks[ks.length - 1]].score - ST.days[ks[0]].score) / (ks.length - 1); }
    // ---- תבניות. כל תבנית: [לפני, אחרי] (הכותרת העובדתית מהמערכת מוצגת באמצע, כך שהתרגום שלה נשאר תקין)
    const T = {
        pro: {
            good: [[['בשורה: ', ''], ['Good news: ', '']], [['', ' — הממשלה ממשיכה להתקדם'], ['', ' — the government keeps moving']], [['יום טוב לממשלה: ', ''], ['A good day for the government: ', '']]],
            bad: [[['אתגר ביום: ', ', והצוות בוחן צעדים'], ['Challenge today: ', ', the team is reviewing steps']], [['', ' — נערכים לתיקון'], ['', ' — preparing to fix it']], [['למרות הקשיים: ', ''], ['Despite the difficulties: ', '']]],
            neutral: [[['מהמעקב: ', ''], ['From the tracker: ', '']]],
            quiet: [['יום שקט בממשלה: העבודה נמשכת מאחורי הקלעים', 'A quiet day in the government: work continues behind the scenes']],
            frame: { bad: [['בטיפול: ', ''], ['Being handled: ', '']], good: [['', ''], ['', '']], neutral: [['', ''], ['', '']] }
        },
        crit: {
            bad: [[['כשל: ', ''], ['Failure: ', '']], [['שוב: ', ''], ['Again: ', '']], [['', ' — וזו לא הפעם הראשונה'], ['', ' — and not for the first time']]],
            good: [[['', ' — אבל זה לא מספיק'], ['', ' — but it is not enough']], [['אחרי ההשהיות: ', ''], ['After the delays: ', '']], [['', ', כך לפחות הוצהר'], ['', ', at least that is what was declared']]],
            neutral: [[['ללא מסקנות: ', ''], ['No conclusions yet: ', '']]],
            quiet: [['יום ללא תוצאות: האם זה שקט או קיפאון?', 'A day without results: is it calm or stagnation?']],
            frame: { bad: [['', ''], ['', '']], good: [['אך: ', ''], ['But: ', '']], neutral: [['', ''], ['', '']] }
        },
        fact: {
            good: [[['', ''], ['', '']]], bad: [[['', ''], ['', '']]], neutral: [[['', ''], ['', '']]],
            quiet: [['אין אירועים מדווחים ביום הזה', 'No reported events on this day']],
            frame: { bad: [['', ''], ['', '']], good: [['', ''], ['', '']], neutral: [['', ''], ['', '']] }
        }
    };
    function build(date) {
        date = DATE.test(date || '') ? date : G.localDate();
        const e = G.press.edition(date, 1), items = e.items.filter(x => !/^ציון הממשלה החי/.test(x.h) && !/שעות נרשמו/.test(x.h));
        const quiet = !items.length, prev = lastBefore(date), cur = ST.days[date] && ST.days[date].score != null ? ST.days[date].score : (date === G.localDate() ? snap() : null);
        const delta = cur != null && prev ? cur - prev.score : null;
        const pickRole = (ou) => { // בחירת כתבת המפתח לכל כלי תקשורת
            const good = items.filter(x => x.tone === 'good'), bad = items.filter(x => x.tone === 'bad');
            if (ou === 'pro') return good[0] || items[0]; if (ou === 'crit') return bad[0] || items[0]; return items[0];
        };
        const outlets = OUTLETS.map(ou => {
            const tpl = T[ou.id], lead = pickRole(ou.id);
            let headline;
            if (quiet) headline = { quiet: true, text: tpl.quiet[hash(date + ou.id) % tpl.quiet.length][EN ? 1 : 0] };
            else {
                const list = tpl[lead.tone] || tpl.neutral, k = ST.cfg.int === 1 ? 0 : ST.cfg.int === 3 ? list.length - 1 : hash(date + ou.id + lead.h) % list.length, p = list[k][EN ? 1 : 0];
                headline = { pre: p[0], h: lead.h, post: p[1], sub: lead.sub, tone: lead.tone };
            }
            const rest = items.filter(x => x !== lead).slice(0, 3).map(x => { const f = tpl.frame[x.tone] || tpl.frame.neutral; return { pre: f[EN ? 1 : 0][0], h: x.h, sub: x.sub, tone: x.tone }; });
            // טענת מגמה למחר (נשמרת פעם אחת ליום; לא ניתן לשנותה אחרי שנשמרה)
            const sl = slope3(date); let dir;
            if (ou.id === 'pro') dir = delta != null && delta <= -3 ? 'flat' : 'up'; else if (ou.id === 'crit') dir = delta != null && delta >= 3 ? 'flat' : 'down'; else dir = sl >= 1 ? 'up' : sl <= -1 ? 'down' : 'flat';
            return { id: ou.id, name: ou[EN ? 'en' : 'he'], tag: ou.tag[EN ? 'en' : 'he'], color: ou.color, headline, stories: rest, claim: dir };
        });
        return { date, quiet, score: cur, prevScore: prev ? prev.score : null, delta, stats: e.stats, outlets };
    }
    // טענות נשמרות רק לתאריך של היום או עבר שעדיין לא נשמרו (כדי שלא ישתנו בדיעבד)
    function commit(date) { const b = build(date), d = day(date); let ch = false; b.outlets.forEach(o => { if (!d.claims[o.id]) { d.claims[o.id] = o.claim; ch = true; } }); if (ch) save(); return b; }
    function credibility() {
        const res = {}; OUTLETS.forEach(o => { res[o.id] = { n: 0, hit: 0 }; });
        const ks = Object.keys(ST.days).sort();
        ks.forEach((k, i) => { const nx = ST.days[ks[i + 1]]; const a = ST.days[k]; if (!nx || a.score == null || nx.score == null || ks[i + 1] !== G.addDays(k, 1)) return; const dl = nx.score - a.score, act = dl >= 1 ? 'up' : dl <= -1 ? 'down' : 'flat'; OUTLETS.forEach(o => { const c = a.claims[o.id]; if (!c) return; res[o.id].n++; if (c === act) res[o.id].hit++; }); });
        OUTLETS.forEach(o => { const r = res[o.id]; r.rate = r.n >= 5 ? Math.round(r.hit / r.n * 100) : null; });
        return res;
    }
    function morning(date) {
        date = DATE.test(date || '') ? date : G.localDate(); const mk = G.monthOf(date);
        const due = G.tasks.all().filter(t => !t.cancelled && !t.done && !t.expired && t.due === date), late = G.tasks.all().filter(t => !t.cancelled && !t.done && !t.expired && t.due && t.due < date);
        const P = G.promises.all().filter(p => p.month === mk && p.status !== 'dropped'), dom = Number(date.slice(8)), dim = G.daysInMonth(mk);
        const lag = P.filter(p => ['open', 'progress'].includes(p.status) && p.progress < (dom / dim) * 100 - 25);
        const iss = G.issues.all().filter(i => i.status === 'open' || i.status === 'handling');
        return { date, due: due.slice(0, 6).map(t => t.text), dueN: due.length, lateN: late.length, lag: lag.slice(0, 4).map(p => ({ text: p.text, progress: p.progress })), lagN: lag.length, issN: iss.length, goal: day(date).goal };
    }
    function evening(date) {
        date = DATE.test(date || '') ? date : G.localDate(); const b = build(date), e = G.press.edition(date, 1), mk = G.monthOf(date);
        const missed = e.stats.missed, P = G.promises.all().filter(p => p.month === mk && p.status !== 'dropped'), dom = Number(date.slice(8)), dim = G.daysInMonth(mk);
        const lag = P.filter(p => ['open', 'progress'].includes(p.status) && p.progress < (dom / dim) * 100 - 25);
        let q;
        if (missed > 0) q = { k: 'missed', n: missed }; else if (lag.length) q = { k: 'lag', text: lag[0].text, progress: lag[0].progress }; else if (e.stats.done === 0) q = { k: 'none' }; else q = { k: 'green' };
        return { date, score: b.score, delta: b.delta, done: e.stats.done, missed, late: e.stats.late, hours: e.stats.hours, q, ans: day(date).ans };
    }

    // ---------- תחקירים (v0.60.46): דפוסים שמזוהים בקוד מהנתונים, עם דרישת תגובה ----------
    const L2 = (he, en) => ({ he, en });
    function detect(date) {
        date = DATE.test(date || '') ? date : G.localDate(); const out = [], mk = G.monthOf(date), dom = Number(date.slice(8)), dim = G.daysInMonth(mk), wk = mk + '-w' + Math.floor((dom - 1) / 7);
        const T = G.tasks.all(), pName = pid => { const p = G.portfolios.get ? G.portfolios.get(pid) : null; return p ? p.name : ''; };
        // 1. תיק עם 2+ משימות שהוחמצו בשבוע האחרון
        const by = {}; T.filter(t => !t.done && t.due && t.due < date && t.due >= G.addDays(date, -6) && t.pid).forEach(t => { (by[t.pid] = by[t.pid] || []).push(t); });
        Object.keys(by).filter(k => by[k].length >= 2).forEach(k => { const n = by[k].length, nm = pName(k) || '—'; out.push({ id: 'ptf:' + k + ':' + wk, kind: 'ptf', sev: n >= 4 ? 3 : 2, text: L2('שבוע קשה בתיק "' + nm + '": ' + n + ' משימות לא בוצעו ועבר מועדן', 'A hard week in the "' + nm + '" portfolio: ' + n + ' tasks are past due and not done'), ask: L2('מה קרה בתיק "' + nm + '", ומה יקרה השבוע כדי לסגור את הפער?', 'What happened in the "' + nm + '" portfolio, and what will you do this week to close the gap?') }); });
        // 2. הבטחה בלי שום התקדמות אחרי אמצע החודש
        G.promises.all().filter(p => p.month === mk && ['open', 'progress'].includes(p.status) && p.progress === 0 && dom / dim >= 0.5).forEach(p => out.push({ id: 'zero:' + p.id, kind: 'zero', sev: p.priority === 1 ? 3 : 2, text: L2('ההבטחה "' + p.text + '" עדיין על 0% אחרי חצי חודש', 'The promise "' + p.text + '" is still at 0% after half a month'), ask: L2('למה אין התקדמות בהבטחה "' + p.text + '", ואם לא תתקדם, האם נכון להסיר אותה?', 'Why is there no progress on "' + p.text + '", and if it will not move, should it be dropped?') }));
        // 3. סוגיה פתוחה 14+ ימים בלי שום משימה
        G.issues.all().filter(i => (i.status === 'open' || i.status === 'handling') && i.created && (Date.parse(date) - Date.parse(i.created)) / 86400000 >= 14 && !T.some(t => t.issueId === i.id)).forEach(i => out.push({ id: 'stale:' + i.id, kind: 'stale', sev: i.severity >= 3 ? 3 : 2, text: L2('הסוגיה "' + i.title + '" פתוחה יותר משבועיים, בלי אף משימה', 'The issue "' + i.title + '" has been open for more than two weeks with no task at all'), ask: L2('מה הצעד הראשון בסוגיה "' + i.title + '", ומתי?', 'What is the first step on "' + i.title + '", and when?') }));
        // 4. שלושה ימים רצופים בלי משימה שהושלמה, כשיש משימות פתוחות
        const doneOn = d => T.some(t => t.done && t.doneAt === d), openDue = T.filter(t => !t.done && t.due && t.due <= date).length;
        if (!doneOn(G.addDays(date, -1)) && !doneOn(G.addDays(date, -2)) && !doneOn(G.addDays(date, -3)) && openDue >= 2) out.push({ id: 'streak:' + wk, kind: 'streak', sev: 2, text: L2('שלושה ימים רצופים בלי משימה שהושלמה, ויש ' + openDue + ' משימות פתוחות שהמועד שלהן הגיע', 'Three days in a row without a completed task, with ' + openDue + ' open tasks that are due'), ask: L2('מה עצר את העבודה בשלושת הימים האחרונים?', 'What has stalled the work over the last three days?') });
        return out.sort((a, b) => b.sev - a.sev);
    }
    function investigations(date) { // רשימה: זוהו עכשיו + כאלה שכבר נשמרו (נענו) ; כל אחת עם סטטוס
        date = DATE.test(date || '') ? date : G.localDate(); const now = detect(date), seen = ST.inv, ids = new Set(now.map(x => x.id)), res = [];
        now.forEach(x => { const r = seen[x.id]; res.push({ id: x.id, kind: x.kind, sev: x.sev, text: x.text, ask: x.ask, active: true, resp: r ? r.resp : '', at: r ? r.at : '' }); });
        Object.keys(seen).filter(k => !ids.has(k) && seen[k].resp).forEach(k => res.push({ id: k, kind: k.split(':')[0], sev: 1, text: L2(seen[k].he, seen[k].en), ask: L2(seen[k].ask, seen[k].askEn), active: false, resp: seen[k].resp, at: seen[k].at }));
        return res;
    }
    function register(date) { // רושם תחקירים חדשים כדי שאפשר יהיה למדוד תגובה (נקרא בעת פתיחת הדף)
        let ch = false; detect(date).forEach(x => { if (!ST.inv[x.id]) { ST.inv[x.id] = { first: G.localDate(), resp: '', at: '', he: x.text.he, en: x.text.en, ask: x.ask.he, askEn: x.ask.en }; ch = true; } }); if (ch) save(); return ch;
    }
    function respond(id, text) { if (!ST.inv[id]) return { ok: false, error: EN ? 'Investigation not found.' : 'התחקיר לא נמצא.' }; text = str(text, 800).trim(); if (text.length < 10) return { ok: false, error: EN ? 'A response needs at least 10 characters.' : 'תגובה דורשת לפחות 10 תווים.' }; ST.inv[id].resp = text; ST.inv[id].at = G.localDate(); save(); return { ok: true }; }
    function pressTrust() { const l = Object.values(ST.inv); const n = l.length, a = l.filter(x => x.resp).length; return { n, answered: a, rate: n >= 3 ? Math.round(a / n * 100) : null }; }
    // ---------- מבזקים ----------
    function flash(date) {
        date = DATE.test(date || '') ? date : G.localDate(); const out = [], cur = ST.days[date] && ST.days[date].score != null ? ST.days[date].score : null, prev = lastBefore(date);
        if (cur != null && prev) { const d = cur - prev.score; if (d >= 5) out.push({ k: 'jump', tone: 'good', text: L2('מבזק: הציון זינק ב-' + d + ' נקודות מאז ' + prev.d, 'Flash: the score jumped ' + d + ' points since ' + prev.d) }); if (d <= -5) out.push({ k: 'drop', tone: 'bad', text: L2('מבזק: הציון צנח ב-' + (-d) + ' נקודות מאז ' + prev.d, 'Flash: the score fell ' + (-d) + ' points since ' + prev.d) }); [70, 50].forEach(m => { if (prev.score >= m && cur < m) out.push({ k: 'below' + m, tone: 'bad', text: L2('מבזק: הציון ירד מתחת ל-' + m, 'Flash: the score fell below ' + m) }); if (prev.score < m && cur >= m) out.push({ k: 'above' + m, tone: 'good', text: L2('מבזק: הציון חצה את ה-' + m, 'Flash: the score crossed ' + m) }); }); }
        const T = G.tasks.all(); let streak = 0; for (let i = 0; i < 30; i++) { const d = G.addDays(date, -i); if (T.some(t => t.done && t.doneAt === d)) streak++; else if (i === 0) continue; else break; }
        if (streak >= 5) out.push({ k: 'streak', tone: 'good', text: L2('מבזק: ' + streak + ' ימים רצופים עם משימות שהושלמו', 'Flash: ' + streak + ' consecutive days with completed tasks') });
        const act = detect(date).filter(x => x.sev >= 3); if (act.length) out.push({ k: 'inv', tone: 'bad', text: L2('מבזק: ' + act.length + ' תחקירים חמורים ממתינים לתגובתך', 'Flash: ' + act.length + ' serious investigations await your response') });
        return out;
    }
    function setGoal(date, text) { if (!DATE.test(date || '')) return { ok: false }; day(date).goal = str(text, 300); save(); return { ok: true }; }
    function answer(date, text) { if (!DATE.test(date || '')) return { ok: false }; text = str(text, 800).trim(); if (text.length < 5) return { ok: false, error: EN ? 'Write at least 5 characters.' : 'כתוב לפחות 5 תווים.' }; day(date).ans = text; save(); return { ok: true }; }
    function setCfg(p) { p = p || {}; if ('int' in p) ST.cfg.int = p.int; if ('on' in p) ST.cfg.on = !!p.on; save(); return ST.cfg; }
    const archive = () => Object.keys(ST.days).sort().reverse().map(k => ({ date: k, score: ST.days[k].score, goal: ST.days[k].goal, ans: ST.days[k].ans, claims: ST.days[k].claims }));
    window.GOVMEDIA = { detect, investigations, register, respond, pressTrust, flash, build, commit, morning, evening, credibility, setGoal, answer, setCfg, cfg: () => ST.cfg, snap, archive, OUTLETS, state: () => ST, reload: () => { ST = clean(G.rd(KEY, {})); } };

    // כרטיס "חדשות היום" בדף הבית (v0.60.46)
    function homeCard() {
        try {
            if (!/(^|\/)(index\.html)?$/.test(location.pathname) && !/index\.html$/.test(location.pathname)) return; const host = document.getElementById('elBanner'); if (!host || document.getElementById('mediaCard')) return;
            const td = G.localDate(), b = build(td), f = b.outlets.find(o => o.id === 'fact'), fl = flash(td), inv = detect(td).length, open = investigations(td).filter(x => x.active && !x.resp).length;
            const sec = document.createElement('section'); sec.id = 'mediaCard'; sec.className = 'g-card';
            const e = x => String(x).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
            sec.innerHTML = '<div class="flex items-center justify-between mb-1"><b class="text-white" data-notr>' + (EN ? '🗞️ Today in the news' : '🗞️ חדשות היום') + '</b><a href="media.html" class="text-xs text-sky-300 underline" data-notr>' + (EN ? 'Newsroom' : 'חדר החדשות') + '</a></div>'
                + (f.headline.quiet ? '<div class="text-sm text-slate-200" data-notr>' + e(f.headline.text) + '</div>' : '<div class="text-sm text-slate-100"><span>' + e(f.headline.h) + '</span></div>')
                + fl.slice(0, 2).map(x => '<div class="text-xs mt-1 ' + (x.tone === 'good' ? 'text-emerald-300' : 'text-red-300') + '" data-notr>' + e(x.text[EN ? 'en' : 'he']) + '</div>').join('')
                + (open ? '<div class="text-xs mt-1 text-amber-300" data-notr>' + (EN ? '🔎 ' + open + ' investigations await your response' : '🔎 ' + open + ' תחקירים ממתינים לתגובתך') + '</div>' : '');
            host.parentNode.insertBefore(sec, host);
        } catch (e) { }
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', homeCard); else setTimeout(homeCard, 0);
    try { setTimeout(() => { if (ST.cfg.on) snap(); }, 5000); } catch (e) { }
})();
