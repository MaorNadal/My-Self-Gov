/* ממשל אישי - ניתוח מצעי מפלגות (v0.60.46). קורא כל סעיף במצע (הטקסט החופשי וההצעות המוגדרות) ובודק אותו מול הנתונים שלך:
   התיקים וחשיבותם, משקלי השאלון, סוגיות פתוחות, התקדמות ההבטחות החודש והעמדות שהצהרת עליהן.
   זו היוריסטיקה שקופה על התאמת מילים ונושאים, לא הבנת טקסט. סעיף שלא זוהה לאף תיק מסומן "לא נבדק" ולא מנוחש. "מפלגה" כאן היא כיוון פנימי שלך, לא מפלגה אמיתית.
   פסקי דין: fit (עונה על צורך), partial (תואם חלקית או צורך נמוך), limit (סעיף הגבלה: לא ניתן לדעת אוטומטית אם הוא תומך בך), conflict (מתנגש בעמדה שהצהרת עליה), unknown (לא זוהה). */
(function () {
    'use strict';
    const G = window.GOV; if (!G) return;
    const STOP = new Set('של את עם על לא כל אם גם זה זו זאת או אל הוא היא הם הן יהיה תהיה יהיו שלי שלך אני אנחנו כדי כמו יותר פחות מאוד רק עוד כבר אבל אין יש מה מי למה איך מן אשר תהיה לכל מכל שיהיה להיות עד חודש חודשי חודשית חודשים שבוע שבועי שבועות יום יומי ימים שנה פעם פעמים שעה שעות כל'.split(' '));
    const THEMES = { health: 'בריאות ספורט אימון אימונים לאמן להתאמן כושר שינה ישן ישנים לישון תזונה רופא ריצה לרוץ משקל שרירים אוכל לאכול הליכה מים', money: 'אוצר כסף תקציב חיסכון לחסוך חוסך הוצאות הכנסה חוב השקעה משכורת קניות', study: 'חינוך למידה לימוד ללמוד שפה פורטוגזית אנגלית קורס קריאה לקרוא ספר לימודים תרגול מילים', family: 'יחסים חברה משפחה חברים זוגיות הורים ילדים קשר חברה שיחה', career: 'קריירה עבודה לעבוד פרויקט עסק קידום מקצוע לקוחות', home: 'בית סביבה דירה ניקיון סדר תיקון רכב', mind: 'רוח רוגע מדיטציה לחץ נפש הרגלים תודעה פנאי תחביב מנוחה', time: 'זמן ארגון שגרה יומן פרודוקטיביות ריכוז משימות' };
    const REF = /(^|\s)(לא|בלי|ללא|נגד|מסרב|מסרבת|מסרבים|אסור|לעולם|אין|לעצור|להפסיק)(\s|$)/;
    // כיוון שלילי (עצירה, ביטול, הפחתה). "לא מוותר" הוא התחייבות חיובית ולכן "לא" לבדו לא נחשב.
    const NEG = /(^|\s)(בלי|ללא|נגד|מסרב|מסרבת|מסרבים|להפסיק|לעצור|לבטל|להפחית|לצמצם|אסור|לעולם לא)(\s|$)/;
    const FIN = { 'ך': 'כ', 'ם': 'מ', 'ן': 'נ', 'ף': 'פ', 'ץ': 'צ' };
    // שורש גס: בלי אותיות ו/י ובלי סיומת נ, כדי ש"חיסכון", "חוסך" ו"לחסוך" יזוהו כאותו נושא
    const rootKey = t => { let r = t.replace(/[ךםןףץ]/g, c => FIN[c]).replace(/[וי]/g, ''); if (r.length >= 4 && r.endsWith('נ')) r = r.slice(0, -1); return r.length >= 3 ? r : t; };
    const norm = s => String(s || '').replace(/[֑-ׇ]/g, '').replace(/["'״׳.,;:!?()\[\]{}\-–—•*\/\\]/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
    const stem = w => { if (w.length >= 4 && /^[ובלהמכש]/.test(w)) w = w.slice(1); if (w.length >= 5 && /^[ובלהמכש]/.test(w)) w = w.slice(1); if (w.length >= 5 && /(ים|ות)$/.test(w)) w = w.slice(0, -2); return w; };
    const tokens = s => { const o = new Set(); norm(s).split(' ').forEach(w => { if (w.length < 2 || STOP.has(w)) return; const t = stem(w); if (t.length >= 3 && !STOP.has(t)) o.add(rootKey(t)); }); return o; };
    const TS = {}; Object.keys(THEMES).forEach(k => { TS[k] = Array.from(tokens(THEMES[k])); });
    const themesOf = tok => { const o = new Set(); Object.keys(TS).forEach(k => { if (TS[k].some(kw => tok.has(kw) || (kw.length >= 4 && Array.from(tok).some(t => t.startsWith(kw))))) o.add(k); }); return o; };
    const inter = (a, b) => { let n = 0; a.forEach(x => { if (b.has(x)) n++; }); return n; };
    const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
    const FIT = 0.35, MID = 0.15;

    // פרופיל צורך לכל תיק, מחושב מהנתונים שלך
    function profiles(mk) {
        mk = mk || G.monthOf(G.localDate()); const q = G.elections.quiz.get(), anyQ = Object.keys(q.w).some(k => q.w[k] > 0);
        const prom = G.promises.all().filter(p => p.month === mk && p.status !== 'dropped'), iss = G.issues.all().filter(i => i.status === 'open' || i.status === 'handling'), tasks = G.tasks.all().filter(t => !t.done);
        return G.portfolios.all().map(p => {
            const ps = prom.filter(x => x.pid === p.id), is = iss.filter(x => x.pid === p.id), ts = tasks.filter(x => x.pid === p.id), imp = p.importance / 5, qw = anyQ ? q.w[p.id] / 5 : 0, sev = is.reduce((a, x) => a + (x.severity || 2), 0), avg = ps.length ? ps.reduce((a, x) => a + x.progress, 0) / ps.length : null;
            const need = clamp(0.35 * imp + 0.25 * qw + 0.2 * Math.min(1, sev / 4) + 0.2 * (avg == null ? 0 : (100 - avg) / 100), 0, 1);
            const itemTok = new Set(); ps.forEach(x => tokens(x.text).forEach(t => itemTok.add(t))); is.forEach(x => tokens(x.title).forEach(t => itemTok.add(t))); ts.slice(0, 40).forEach(x => tokens(x.text || x.title || '').forEach(t => itemTok.add(t)));
            const nameTok = tokens(p.name), missionTok = tokens(p.mission), th = themesOf(new Set([...nameTok, ...missionTok]));
            const why = []; if (p.importance >= 4) why.push({ he: `סימנת את התיק "${p.name}" כחשוב (${p.importance}/5)`, en: `You rated the "${p.name}" portfolio as important (${p.importance}/5)` }); if (qw >= 0.6) why.push({ he: `בשאלון נתת לו משקל ${q.w[p.id]}/5`, en: `In the questionnaire you gave it weight ${q.w[p.id]}/5` }); if (is.length) why.push({ he: `${is.length} סוגיות פתוחות בתיק`, en: `${is.length} open issues in the portfolio` }); if (avg != null && avg < 50) why.push({ he: `ההבטחות בתיק התקדמו ${Math.round(avg)}% החודש`, en: `Promises in this portfolio are at ${Math.round(avg)}% this month` });
            return { id: p.id, name: p.name, icon: p.icon, importance: p.importance, quizW: q.w[p.id], need: Math.round(need * 100) / 100, issuesOpen: is.length, issueTitles: is.map(x => x.title), promAvg: avg == null ? null : Math.round(avg), nProm: ps.length, why, nameTok, missionTok, itemTok, themes: th };
        });
    }
    function planksOf(party) {
        const out = [], seen = new Set(), add = (text, kind, pid) => { text = String(text || '').trim().slice(0, 300); const k = norm(text); if (text.length < 6 || seen.has(k)) return; seen.add(k); out.push({ text, kind, declared: pid || '' }); };
        String(party.platform || '').split(/[\n\r]+|•|[.!?;]+\s+|[.!?;]+$/).forEach(t => add(t, 'plank'));
        (party.props || []).forEach(r => add(r.text, 'prop', r.pid));
        return out;
    }
    function analyze(party, opts) {
        opts = opts || {}; const P = profiles(opts.mk), byId = {}; P.forEach(p => { byId[p.id] = p; });
        const stances = G.stances.all().map(s => ({ s, tok: tokens((s.topic || '') + ' ' + (s.text || '')), ref: NEG.test(norm(s.text)) }));
        const planks = planksOf(party).map(pl => {
            const tok = tokens(pl.text), th = themesOf(tok), refuse = REF.test(norm(pl.text)), neg = NEG.test(norm(pl.text)); let pid = pl.declared && byId[pl.declared] ? pl.declared : '', src = pid ? 'declared' : '';
            if (!pid) { let best = null, bs = 0; P.forEach(p => { const sc = 3 * inter(p.nameTok, tok) + 2 * inter(p.themes, th) + inter(new Set([...p.missionTok, ...p.itemTok]), tok); if (sc > bs || (sc === bs && best && p.need > best.need)) { if (sc >= 2) { best = p; bs = sc; } } }); if (best) { pid = best.id; src = 'matched'; } }
            const pr = pid ? byId[pid] : null, res = { text: pl.text, kind: pl.kind, pid, pname: pr ? pr.name : '', icon: pr ? pr.icon : '', src, refuse, need: pr ? pr.need : null, reasons: [], verdict: 'unknown', right: null, needed: null };
            if (!pr) { res.reasons.push({ he: 'הסעיף לא זוהה לאף תיק שלך, ולכן לא נבדק מול הנתונים. אפשר להגדיר אותו כהצעה עם תיק.', en: 'The plank did not match any of your portfolios, so it was not checked against your data. You can define it as a proposal with a portfolio.' }); return res; }
            let sup = null, con = null; stances.forEach(x => { if (x.s.pid !== pid) return; const c = inter(x.tok, tok); if (c < 1) return; if (x.ref === neg) sup = sup || x.s; else con = con || x.s; });
            if (con) { res.verdict = 'conflict'; res.reasons.push({ he: `הסעיף ${neg ? 'מסרב או עוצר דבר שהצהרת עליו' : 'נוגד עמדה שהצהרת עליה'}: "${con.topic}" (עוצמה ${con.strength}/5).`, en: `The plank ${neg ? 'refuses or stops something you took a stance on' : 'goes against a stance you declared'}: "${con.topic}" (strength ${con.strength}/5).` }); }
            else if (sup) { res.verdict = 'fit'; res.reasons.push({ he: `תואם לעמדה שלך: "${sup.topic}".`, en: `Matches your stance: "${sup.topic}".` }); }
            else if (refuse) { res.verdict = 'limit'; res.reasons.push({ he: 'סעיף הגבלה (מסרב או אוסר). המערכת לא יכולה לדעת אם הגבלה כזאת טובה לך; בדוק מול העמדות שלך.', en: 'A restriction plank (refuses or forbids). The system cannot tell whether such a restriction is good for you; check it against your stances.' }); }
            else if (pr.need >= FIT) { res.verdict = 'fit'; }
            else { res.verdict = 'partial'; res.reasons.push({ he: pr.need >= MID ? 'התיק חשוב במידה בינונית אצלך, בלי לחץ מיוחד בנתונים.' : 'הצורך שלך בתיק הזה נמוך לפי הנתונים.', en: pr.need >= MID ? 'The portfolio is of moderate importance to you, with no particular pressure in the data.' : 'Your need in this portfolio is low according to the data.' }); }
            if (res.verdict === 'fit' || res.verdict === 'partial') pr.why.forEach(w => res.reasons.push(w));
            res.right = res.verdict === 'fit' ? { he: `נכון: הסעיף נוגע בתיק "${pr.name}", שבו יש לך צורך ממשי.`, en: `Right: the plank touches the "${pr.name}" portfolio, where you have a real need.` } : null;
            const mis = pr.issueTitles.filter(t => inter(tokens(t), tok) === 0).slice(0, 2); const nd = []; if (mis.length) nd.push({ he: `סוגיות שהסעיף לא נוגע בהן: ${mis.map(x => '"' + x + '"').join(', ')}`, en: `Issues the plank does not touch: ${mis.map(x => '"' + x + '"').join(', ')}` }); if (pr.promAvg != null && pr.promAvg < 50) nd.push({ he: `ההבטחות בתיק מפגרות (${pr.promAvg}%), והסעיף לא כולל מנגנון ביצוע`, en: `Promises in this portfolio are lagging (${pr.promAvg}%), and the plank has no execution mechanism` });
            res.needed = nd.length ? nd : null; return res;
        });
        (party.stanceIds || []).map(i => G.stances.get(i)).filter(Boolean).forEach(s => planks.push({ text: s.topic + (s.text ? ': ' + s.text : ''), kind: 'stance', pid: s.pid, pname: (byId[s.pid] || {}).name || '', icon: (byId[s.pid] || {}).icon || '', src: 'declared', refuse: false, need: byId[s.pid] ? byId[s.pid].need : null, reasons: [{ he: 'המפלגה מאמצת עמדה שהצהרת עליה.', en: 'The party adopts a stance you declared.' }], verdict: 'fit', right: { he: 'נכון: זו עמדה שלך עצמך.', en: 'Right: this is your own stance.' }, needed: null }));
        const counts = { fit: 0, partial: 0, limit: 0, conflict: 0, unknown: 0 }; planks.forEach(p => { counts[p.verdict]++; });
        const cover = P.map(p => { const ps = planks.filter(x => x.pid === p.id), con = ps.some(x => x.verdict === 'conflict'); const c = con ? 0 : ps.some(x => x.verdict === 'fit') ? 1 : ps.some(x => x.verdict === 'partial' || x.verdict === 'limit') ? 0.5 : 0; return { pid: p.id, name: p.name, icon: p.icon, need: p.need, cover: c, conflict: con, n: ps.length, why: p.why }; });
        const rel = cover.filter(c => c.need >= MID), tot = rel.reduce((a, c) => a + c.need, 0), fitPct = tot ? Math.round(rel.reduce((a, c) => a + c.need * c.cover, 0) / tot * 100) : null;
        const uncovered = cover.filter(c => c.need >= FIT && c.cover === 0 && !c.conflict).sort((a, b) => b.need - a.need), conflicts = cover.filter(c => c.conflict);
        return { party: { id: party.id, name: party.name, color: party.color }, planks, counts, total: planks.length, cover, fitPct, uncovered, conflicts, unverifiedPct: planks.length ? Math.round(counts.unknown / planks.length * 100) : 0 };
    }
    function compare(opts) { const l = G.parties.all().map(p => analyze(p, opts)); return l.sort((a, b) => (b.fitPct == null ? -1 : b.fitPct) - (a.fitPct == null ? -1 : a.fitPct)); }
    // טקסט ל-Gemini (מוצג בחלון האישור לפני שליחה)
    function aiText(a, party) { const P = profiles(); return 'מצע המפלגה "' + party.name + '":\n' + (party.platform || '') + '\n\nהצעות מוגדרות:\n' + ((party.props || []).map(r => '- ' + r.text).join('\n') || 'אין') + '\n\nתוצאות הבדיקה בקוד (יוריסטיקה):\n' + a.planks.map(p => '- [' + p.verdict + '] ' + p.text + (p.pname ? ' (תיק: ' + p.pname + ')' : '')).join('\n') + '\n\nהצרכים שלי לפי הנתונים (תיק, צורך 0-1, חשיבות, סוגיות פתוחות, התקדמות הבטחות):\n' + P.map(p => `- ${p.name}: צורך ${p.need}, חשיבות ${p.importance}/5, סוגיות ${p.issuesOpen}${p.issueTitles.length ? ' (' + p.issueTitles.slice(0, 3).join('; ') + ')' : ''}, הבטחות ${p.promAvg == null ? 'אין' : p.promAvg + '%'}`).join('\n') + '\n\nהעמדות שהצהרתי עליהן:\n' + (G.stances.all().slice(0, 12).map(s => `- ${s.topic}: ${s.text}`).join('\n') || 'אין'); }
    window.GOVPLAT = { analyze, compare, profiles, planksOf, tokens, aiText, FIT, MID };
})();
