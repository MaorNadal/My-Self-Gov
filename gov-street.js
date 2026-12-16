/* ממשל אישי - "הרחוב" (v0.60.46): רשת חברתית מדומה. דמויות קבועות ומדומות מגיבות לאירועי היום מהנתונים.
   הכול נבנה בקוד (ללא AI); מספרי הלייקים והשיתופים הם הדמיה דטרמיניסטית. אין כאן אנשים אמיתיים ואין ציבור אמיתי: זה קריאת מצב מנוסחת, לא מדידה.
   נכתב על ידי Claude, בעברית ובאנגלית. */
(function () {
    'use strict';
    const G = window.GOV, M = window.GOVMEDIA; if (!G || !M || window.GOVSTREET) return;
    const EN = (() => { try { return localStorage.getItem('gov_lang') === 'en'; } catch (e) { return false; } })();
    const KEY = 'street', DATE = /^\d{4}-\d\d-\d\d$/;
    const hash = s => { let h = 2166136261; s = String(s); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
    const P = [
        { id: 'sup', handle: 'dana_supporter', he: 'דנה, תומכת', en: 'Dana, supporter', e: '🙌', reach: 120, t: { good: [['יש! ', ' — ככה עובדים 👏'], ['Yes! ', ' — that is how it is done 👏']], bad: [['נכון, ', ', אבל תראו כמה כבר הושג'], ['True, ', ', but look at how much has already been achieved']], neutral: [['', ' — ממשיכים'], ['', ' — moving on']], quiet: ['יום שקט = עבודה שקטה 🤫', 'A quiet day = quiet work 🤫'], re: ['בדיוק! 👏', 'Exactly! 👏'] } },
        { id: 'crit', handle: 'yossi_critic', he: 'יוסי, מבקר', en: 'Yossi, critic', e: '😠', reach: 150, t: { good: [['', ' — ומה עם כל השאר?'], ['', ' — and what about everything else?']], bad: [['שוב: ', '. זה כבר לא מפתיע'], ['Again: ', '. This is no longer surprising']], neutral: [['', ' — וזה כל מה שיש?'], ['', ' — is that all there is?']], quiet: ['אין חדשות. גם זה חדשות.', 'No news. That is news too.'], re: ['מילים יפות. נראה מעשים.', 'Nice words. Show me actions.'] } },
        { id: 'cyn', handle: 'the_cynic', he: 'הציניקן', en: 'The Cynic', e: '😏', reach: 90, t: { good: [['', ' — נחכה ונראה כמה זה יחזיק'], ['', ' — let us see how long it lasts']], bad: [['', ' — ברור, מי היה מאמין'], ['', ' — of course, who would have thought']], neutral: [['', ' 🙄'], ['', ' 🙄']], quiet: ['כמה שקט... חשוד.', 'So quiet... suspicious.'], re: ['בטח, בטח.', 'Sure, sure.'] } },
        { id: 'jour', handle: 'adi_reporter', he: 'עדי, עיתונאית', en: 'Adi, reporter', e: '🎙️', reach: 200, t: { good: [['עדכון: ', ''], ['Update: ', '']], bad: [['נמשך המעקב: ', ''], ['Still following: ', '']], neutral: [['בשטח: ', ''], ['On the ground: ', '']], quiet: ['יום שקט, אין מה לדווח. נחכה למחר.', 'A quiet day, nothing to report. We will wait for tomorrow.'], re: ['תודה על התגובה, נמשיך לעקוב.', 'Thanks for the response, we will keep following.'] } },
        { id: 'exp', handle: 'prof_noy', he: 'פרופ׳ נוי', en: 'Prof. Noy', e: '🎓', reach: 110, t: { good: [['נתון חיובי: ', '. כדאי לבדוק אם זו מגמה ולא מקרה'], ['A positive figure: ', '. Worth checking whether it is a trend and not a fluke']], bad: [['חשוב לבחון את הסיבות: ', ''], ['Worth examining the causes: ', '']], neutral: [['', '. יש להמתין לנתונים נוספים'], ['', '. More data is needed']], quiet: ['אין מספיק נתונים ליום הזה.', 'Not enough data for this day.'], re: ['נקודה מעניינת.', 'An interesting point.'] } },
        { id: 'tired', handle: 'tired_citizen', he: 'אזרח עייף', en: 'Tired Citizen', e: '😮‍💨', reach: 60, t: { good: [['', ' — טוב, לפחות משהו'], ['', ' — well, at least something']], bad: [['', ' — רק שיסתדר כבר'], ['', ' — just let it sort itself out already']], neutral: [['', ''], ['', '']], quiet: ['סוף סוף יום רגוע.', 'Finally a calm day.'], re: ['אמן.', 'Amen.'] } },
        { id: 'opp', handle: 'the_opposition', he: 'האופוזיציה', en: 'The Opposition', e: '🛑', reach: 130, t: { good: [['', ' — צעד קטן, ויש עוד הרבה לעשות'], ['', ' — a small step, and much remains to be done']], bad: [['הוכחה נוספת: ', ''], ['More proof: ', '']], neutral: [['', ' — דורשים הסבר'], ['', ' — we demand an explanation']], quiet: ['יום ריק, ממשלה ריקה?', 'An empty day, an empty government?'], re: ['לא משכנע.', 'Not convincing.'] } },
        { id: 'und', handle: 'undecided', he: 'מתלבט', en: 'Undecided', e: '🤔', reach: 70, t: { good: [['', ' — אולי באמת יש התקדמות?'], ['', ' — maybe there really is progress?']], bad: [['', ' — מתחיל לדאוג'], ['', ' — starting to worry']], neutral: [['', ' — מעניין'], ['', ' — interesting']], quiet: ['אין שינוי. לא יודע מה לחשוב.', 'No change. I do not know what to think.'], re: ['חשבתי על זה, נשמע הגיוני.', 'I thought about it, sounds reasonable.'] } }
    ];
    const byId = Object.fromEntries(P.map(p => [p.id, p]));
    const clean = v => {
        const o = v && typeof v === 'object' && !Array.isArray(v) ? v : {}, likes = {}, rep = {};
        Object.keys(o.likes && typeof o.likes === 'object' ? o.likes : {}).filter(k => /^\d{4}-\d\d-\d\d:[a-z]+:\d{1,2}$/.test(k)).slice(-600).forEach(k => { likes[k] = 1; });
        const r0 = o.replies && typeof o.replies === 'object' ? o.replies : {};
        Object.keys(r0).filter(k => DATE.test(k)).sort().slice(-120).forEach(k => { rep[k] = (Array.isArray(r0[k]) ? r0[k] : []).slice(0, 30).map(x => ({ pid: /^\d{4}-\d\d-\d\d:[a-z]+:\d{1,2}$/.test((x || {}).pid) ? x.pid : '', text: String((x || {}).text || '').slice(0, 200) })).filter(x => x.pid && x.text); });
        return { likes, replies: rep };
    };
    let ST = clean(G.rd(KEY, {})); const save = () => { ST = clean(ST); G.wr(KEY, ST); };
    const items = date => G.press.edition(date, 1).items.filter(x => !/^ציון הממשלה החי/.test(x.h) && !/שעות נרשמו/.test(x.h));
    const cat = h => /משימ/.test(h) ? ['#משימות', '#tasks'] : /הבטח/.test(h) ? ['#הבטחות', '#promises'] : /סוגי/.test(h) ? ['#סוגיות', '#issues'] : ['#ממשל', '#government'];
    function feed(date) {
        date = DATE.test(date || '') ? date : G.localDate(); const it = items(date).slice(0, 3), posts = [];
        const mk = (p, pre, h, post, w, tone, i) => {
            const id = date + ':' + p.id + ':' + i, r = (hash(id + 'r') % 1000) / 1000, mins = 7 * 60 + hash(id + 't') % 840, likes = Math.round(p.reach * (0.4 + (w || 20) / 100) * (0.5 + r)) + (ST.likes[id] ? 1 : 0), shares = Math.round(likes / (4 + hash(id + 's') % 4));
            return { id, who: p.id, name: p[EN ? 'en' : 'he'], handle: '@' + p.handle, e: p.e, pre, h, post, tone, likes, shares, liked: !!ST.likes[id], time: String(Math.floor(mins / 60)).padStart(2, '0') + ':' + String(mins % 60).padStart(2, '0'), replies: (ST.replies[date] || []).filter(x => x.pid === id).map(x => ({ text: x.text, re: p.t.re[EN ? 1 : 0] })) };
        };
        if (!it.length) { const ids = P.map(p => p.id).sort((a, b) => hash(date + a) - hash(date + b)).slice(0, 4); ids.forEach((pid, i) => { const p = byId[pid]; posts.push(mk(p, p.t.quiet[EN ? 1 : 0], '', '', 10, 'neutral', i)); }); }
        else it.forEach((x, k) => { const order = P.filter(p => p.id !== 'sup' && p.id !== 'crit').sort((a, b) => hash(date + x.h + a.id) - hash(date + x.h + b.id)).slice(0, 2), who = [byId.sup, byId.crit].concat(order);
            who.forEach(p => { const arr = p.t[x.tone] || p.t.neutral, pr = arr[EN ? 1 : 0]; posts.push(mk(p, pr[0], x.h, pr[1], x.w, x.tone, k * 10 + P.indexOf(p))); }); });
        posts.sort((a, b) => b.time.localeCompare(a.time)); return posts;
    }
    function trends(date) {
        date = DATE.test(date || '') ? date : G.localDate(); const out = {}, add = (t, w) => { const k = t[EN ? 1 : 0]; out[k] = (out[k] || 0) + w; };
        items(date).forEach(x => add(cat(x.h), x.w)); G.tasks.all().filter(t => !t.done && t.due && t.due < date && t.due >= G.addDays(date, -6) && t.pid).forEach(t => { const p = G.portfolios.get(t.pid); if (p) add(['#' + p.name.replace(/\s+/g, '_'), '#' + p.name.replace(/\s+/g, '_')], 12); });
        return Object.keys(out).map(k => ({ tag: k, n: Math.round(out[k] * (6 + hash(date + k) % 5)) })).sort((a, b) => b.n - a.n).slice(0, 5);
    }
    function noise(date) { // 0..100: כמה "סוער" ברחוב. נגזר מהחומרה של הנתונים, לא מדידה
        date = DATE.test(date || '') ? date : G.localDate(); const bad = items(date).filter(x => x.tone === 'bad').reduce((a, x) => a + x.w, 0), inv = M.detect(date).length, fl = M.flash(date).filter(x => x.tone === 'bad').length;
        const v = Math.max(0, Math.min(100, Math.round(bad / 2 + inv * 10 + fl * 12))); return { v, label: v >= 60 ? ['סוער', 'Stormy'] : v >= 30 ? ['מתוח', 'Tense'] : ['רגוע', 'Calm'], key: v >= 60 ? 'storm' : v >= 30 ? 'tense' : 'calm' };
    }
    function mood(date) { const f = feed(date), g = f.filter(x => x.tone === 'good').length, b = f.filter(x => x.tone === 'bad').length; return { good: g, bad: b, total: f.length }; }
    function like(id) { if (!/^\d{4}-\d\d-\d\d:[a-z]+:\d{1,2}$/.test(id || '')) return { ok: false }; if (ST.likes[id]) delete ST.likes[id]; else ST.likes[id] = 1; save(); return { ok: true, liked: !!ST.likes[id] }; }
    function reply(date, pid, text) { if (!DATE.test(date || '')) return { ok: false }; text = String(text || '').trim().slice(0, 200); if (text.length < 3) return { ok: false, error: EN ? 'Write at least 3 characters.' : 'כתוב לפחות 3 תווים.' }; const l = ST.replies[date] || (ST.replies[date] = []); if (l.length >= 30) return { ok: false, error: EN ? 'Daily reply limit reached (30).' : 'הגעת למגבלת 30 תגובות ליום.' }; l.push({ pid, text }); save(); return { ok: true }; }
    window.GOVSTREET = { feed, trends, noise, mood, like, reply, PERSONAS: P, state: () => ST, reload: () => { ST = clean(G.rd(KEY, {})); } };
})();
