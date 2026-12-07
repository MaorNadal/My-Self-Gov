/* מאיץ שפה (v0.46): ארבע שיטות מבוססות מחקר מעל מאגר הפורטוגזית. בלי DOM כדי שאפשר לבדוק.
   1) כיול ביטחון: מצהירים "בטוח/מנחש" לפני התשובה. טעות בביטחון גבוה (אפקט ה-hypercorrection) מורידה את המילה לקופסה 0 והופכת אותה ל"מוקש" לתרגול חוזר; ניחוש נכון לא מקדם קופסה (אולי מזל).
   2) כיסוי מילים בטקסט: איזה אחוז מהמילים בטקסט כבר למדת. מחקר קריאה (Nation ואחרים) מצביע על כ-95%-98% כיסוי להבנה נוחה, ולכן הטקסט המומלץ הוא הקרוב ל-93%-95% (ללא הטיות פועל, ולכן הערך מוערך נמוך מהאמיתי).
   3) דיבור וציון: זיהוי דיבור של הדפדפן (פורטוגזית ברזילאית), השוואת מה שנשמע למשפט. שירות הזיהוי של Chrome שולח אודיו לשרתי גוגל; לא נעשה שימוש בו בלי הסכמה מפורשת בדף.
   4) תוכנית יומית של כ-10 דקות. אין כאן הוכחה שהשילוב הזה "הכי מהיר", זו תבנית סבירה של שליפה, מרווחים וקלט מובן. */
(function () {
    'use strict';
    const G = window.GOV, V = window.GOV_VOCAB, KEY = 'boost', DATE_RE = /^\d{4}-\d{2}-\d{2}$/, ID_RE = /^[a-z0-9]{2,24}$/;
    const ci = (v, a, b, d) => { v = Number(v); return Number.isInteger(v) && v >= a && v <= b ? v : d; };
    const today = () => G.localDate();
    function clean(o) {
        o = o && typeof o === 'object' && !Array.isArray(o) ? o : {}; const c = o.cal && typeof o.cal === 'object' ? o.cal : {};
        const mines = (Array.isArray(o.mines) ? o.mines : []).filter(m => m && ID_RE.test(String(m.id))).slice(0, 300).map(m => ({ id: m.id, need: ci(m.need, 0, 2, 2), at: DATE_RE.test(m.at) ? m.at : '' }));
        const speak = (Array.isArray(o.speak) ? o.speak : []).filter(x => x && DATE_RE.test(x.date) && ID_RE.test(String(x.id))).slice(-300).map(x => ({ date: x.date, id: x.id, score: ci(x.score, 0, 100, 0) }));
        const days = {}; if (o.days && typeof o.days === 'object') Object.keys(o.days).slice(-400).forEach(k => { if (DATE_RE.test(k)) days[k] = { cal: ci(o.days[k].cal, 0, 9999, 0), speak: ci(o.days[k].speak, 0, 9999, 0), mine: ci(o.days[k].mine, 0, 9999, 0), ctx: ci(o.days[k].ctx, 0, 9999, 0), conf: ci(o.days[k].conf, 0, 9999, 0) }; });
        const conf = (Array.isArray(o.conf) ? o.conf : []).filter(x => x && ID_RE.test(String(x.a)) && ID_RE.test(String(x.b)) && x.a !== x.b).slice(0, 200).map(x => ({ a: x.a, b: x.b, n: ci(x.n, 1, 99, 1), last: DATE_RE.test(x.last) ? x.last : '' }));
        return { v: 1, conf, cal: { sureOk: ci(c.sureOk, 0, 1e6, 0), sureBad: ci(c.sureBad, 0, 1e6, 0), guessOk: ci(c.guessOk, 0, 1e6, 0), guessBad: ci(c.guessBad, 0, 1e6, 0) }, mines, speak, days, consent: o.consent === true };
    }
    let cache = null; const st = () => cache || (cache = clean(G.rd(KEY, {}))); const save = () => G.wr(KEY, cache);
    const B = { clean, state: st, reload: () => { cache = null; return st(); }, reset: () => { cache = clean({ consent: st().consent }); save(); } };
    const bump = (k) => { const d = today(), s = st(); s.days[d] = s.days[d] || { cal: 0, speak: 0, mine: 0, ctx: 0, conf: 0 }; s.days[d][k]++; };

    // ---------- כיול ביטחון ----------
    B.pickCal = () => { const s = st(), mine = s.mines.filter(m => m.need > 0 && V.byId(m.id)); if (mine.length && V.rnd() < 0.35) return mine[Math.floor(V.rnd() * mine.length)].id; return V.pickPractice(); };
    // sure: true/false, ok: האם נכון. מחזיר {kind}: mine | shaky | solid | miss
    B.answerCal = (id, sure, ok, pickedId) => {
        if (!V.byId(id)) return null; const s = st(), c = s.cal; sure = !!sure; ok = !!ok;
        if (sure) ok ? c.sureOk++ : c.sureBad++; else ok ? c.guessOk++ : c.guessBad++;
        let kind;
        if (sure && !ok) { V.answerWord(id, false); V.setBox(id, 0); let m = s.mines.find(x => x.id === id); if (!m) { m = { id, need: 2, at: today() }; s.mines.unshift(m); s.mines = s.mines.slice(0, 300); } else { m.need = 2; m.at = today(); } kind = 'mine'; }
        else if (!sure && ok) { kind = 'shaky'; /* לא מקדמים קופסה: ייתכן מזל */ if (!V.stat(id)) V.setBox(id, 1); }
        else if (sure && ok) { V.answerWord(id, true); const m = s.mines.find(x => x.id === id); if (m) m.need = Math.max(0, m.need - 1); kind = 'solid'; }
        else { V.answerWord(id, false); kind = 'miss'; }
        if (!ok && pickedId && pickedId !== id && V.byId(pickedId)) B.noteConf(id, pickedId);
        bump('cal'); save(); return { kind };
    };
    // תרגול מוקשים: הקלדה נכונה מורידה need; need=0 מסיר
    B.answerMine = (id, ok) => { const s = st(), m = s.mines.find(x => x.id === id); if (!m) return null; if (ok) { m.need = Math.max(0, m.need - 1); } else m.need = 2; if (m.need === 0) s.mines = s.mines.filter(x => x.id !== id); bump('mine'); V.answerWord(id, !!ok); save(); return { left: m.need }; };
    B.activeMines = () => st().mines.filter(m => m.need > 0 && V.byId(m.id));
    B.calStats = () => { const c = st().cal, hi = c.sureOk + c.sureBad, lo = c.guessOk + c.guessBad, n = hi + lo; const pct = (a, b) => b ? Math.round(a / b * 100) : null; const sureAcc = pct(c.sureOk, hi), guessAcc = pct(c.guessOk, lo);
        let verdict = 'חסרים נתונים (צריך לפחות 10 תשובות "בטוח" ו-5 "מנחש").'; if (hi >= 10 && lo >= 5) { if (sureAcc >= 90 && guessAcc <= 70) verdict = 'כיול טוב: כשאתה בטוח אתה בדרך כלל צודק, וכשאתה מנחש באמת פחות.'; else if (sureAcc < 75) verdict = 'ביטחון עודף: אתה "בטוח" ועדיין טועה לא מעט. המוקשים הם המילים החשובות ביותר לתרגול.'; else verdict = 'כיול סביר, יש מקום לשיפור.'; } else if (hi >= 10 && sureAcc < 75) verdict = 'נראה ביטחון עודף (עדיין מעט נתוני ניחוש).';
        return { n, hi, lo, sureAcc, guessAcc, verdict, mines: B.activeMines().length }; };


    // ---------- זוגות מבלבלים: כשבוחרים במסיח, הזוג נרשם; תרגול ניגודי של שניים מול שניים ----------
    const pairKey = (a, b) => a < b ? [a, b] : [b, a];
    B.noteConf = (a, b) => { const s = st(), k = pairKey(a, b); let x = s.conf.find(c => c.a === k[0] && c.b === k[1]); if (x) { x.n = Math.min(99, x.n + 1); x.last = today(); } else { s.conf.unshift({ a: k[0], b: k[1], n: 1, last: today() }); s.conf = s.conf.slice(0, 200); } };
    B.confPairs = () => st().conf.filter(c => V.byId(c.a) && V.byId(c.b)).sort((x, y) => y.n - x.n || (y.last || '').localeCompare(x.last || ''));
    B.confQuestion = () => { const l = B.confPairs().slice(0, 12); if (!l.length) return null; const c = l[Math.floor(V.rnd() * l.length)], A = V.byId(c.a), Bw = V.byId(c.b), askA = V.rnd() < 0.5, t = askA ? A : Bw, o = askA ? Bw : A, opts = [{ id: t.id, text: V.ptOf(t) }, { id: o.id, text: V.ptOf(o) }]; if (V.rnd() < 0.5) opts.reverse(); return { pair: c, id: t.id, other: o.id, prompt: t.he, say: V.ptOf(t), options: opts, correct: opts.findIndex(x => x.id === t.id), contrast: { a: { pt: V.ptOf(A), he: A.he }, b: { pt: V.ptOf(Bw), he: Bw.he } } }; };
    B.answerConf = (q, pickedIdx) => { const s = st(), ok = pickedIdx === q.correct, c = s.conf.find(x => x.a === q.pair.a && x.b === q.pair.b); V.answerWord(q.id, ok); if (c) { if (ok) { c.n -= 1; if (c.n <= 0) s.conf = s.conf.filter(x => x !== c); } else { c.n = Math.min(99, c.n + 1); c.last = today(); } } bump('conf'); save(); return { ok, left: c && c.n > 0 ? c.n : 0 }; };

    // ---------- השלמה בהקשר: משפט אמיתי מתוך סיפור, מילה שלמדת נעלמת, 4 אפשרויות ----------
    const strip = t => String(t).replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
    B.clozeQuestion = () => {
        const L = V.learned(), A = window.GOV_ARTICLES || []; if (L.length < 8 || !A.length) return null;
        const single = new Map(); L.forEach(w => { const p = String(w.pt).split(' / ')[0].replace(/\.\.\./g, '').trim(); if (p && !/\s/.test(p) && p.length >= 3) single.set(noAcc(p.toLowerCase()), { id: w.id, pt: p, he: w.he }); });
        if (single.size < 6) return null; const pool = [...single.values()];
        const arts = A.slice().sort(() => V.rnd() - 0.5);
        for (const a of arts) { const ps = a.p.map((p, i) => ({ p, i })).sort(() => V.rnd() - 0.5);
            for (const { p, i } of ps) { const sents = p.pt.split(/(?<=[.!?])\s+/).filter(x => { const n = x.split(/\s+/).length; return n >= 5 && n <= 18; }).sort(() => V.rnd() - 0.5);
                for (const sn of sents) { const words = sn.split(/\s+/), idxs = words.map((w, k) => k).filter(k => { const z = single.get(noAcc(strip(words[k]).toLowerCase())); return z && k > 0 && !/^\d/.test(words[k]); }); if (!idxs.length) continue;
                    const k = idxs[Math.floor(V.rnd() * idxs.length)], target = single.get(noAcc(strip(words[k]).toLowerCase())), shown = strip(words[k]);
                    const dist = pool.filter(x => x.id !== target.id && noAcc(x.pt.toLowerCase()) !== noAcc(shown.toLowerCase())).sort(() => V.rnd() - 0.5).slice(0, 3); if (dist.length < 3) continue;
                    const opts = dist.map(x => ({ id: x.id, text: x.pt })).concat([{ id: target.id, text: shown }]).sort(() => V.rnd() - 0.5);
                    const pre = words.slice(0, k).join(' '), post = words.slice(k + 1).join(' ');
                    const lead = words[k].match(/^[^\p{L}\p{N}]*/u)[0], tail = words[k].match(/[^\p{L}\p{N}]*$/u)[0];
                    return { id: target.id, answer: shown, before: pre + (pre ? ' ' : '') + lead, after: tail + (post ? ' ' : '') + post, options: opts, correct: opts.findIndex(o => o.id === target.id), art: a.title.pt, he: p.he, he1: target.he }; } } }
        return null;
    };
    B.answerCloze = (q, pickedIdx) => { const ok = pickedIdx === q.correct; V.answerWord(q.id, ok); bump('ctx'); save(); return { ok }; };

    // ---------- כיסוי מילים ----------
    const noAcc = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '');
    const tok = s => noAcc(String(s).toLowerCase()).replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(Boolean);
    const FUNC = new Set('a o as os um uma de do da dos das em no na nos nas e que se por para com ao aos mais mas ou eu ele ela nao sim ja la ali aqui muito ser'.split(' '));
    B.knownSet = () => { const set = new Set(); V.learned().forEach(w => [w.pt, w.pp].filter(Boolean).forEach(p => String(p).split(' / ').forEach(x => tok(x).forEach(t => set.add(t))))); return set; };
    // טוקנים של כל הטקסט, מדלגים על מספרים; מילות פונקציה נספרות כידועות (כי אינן נושאות את הקושי)
    B.coverage = (art, known) => {
        known = known || B.knownSet(); let n = 0, k = 0; const unk = {};
        art.p.forEach(p => tok(p.pt).forEach(t => { if (/^\d+$/.test(t)) return; n++; if (FUNC.has(t) || known.has(t)) k++; else unk[t] = (unk[t] || 0) + 1; }));
        return { n, known: k, pct: n ? Math.round(k / n * 1000) / 10 : 0, unknown: Object.keys(unk).sort((a, b) => unk[b] - unk[a]) };
    };
    B.band = p => p >= 98 ? 'קל מדי' : p >= 90 ? 'אזור אידיאלי' : p >= 80 ? 'מאתגר' : 'קשה כרגע';
    B.rankTexts = () => { const known = B.knownSet(), A = window.GOV_ARTICLES || []; return A.map(a => Object.assign({ a }, B.coverage(a, known))).sort((x, y) => Math.abs(x.pct - 94) - Math.abs(y.pct - 94)); };

    // ---------- דיבור ----------
    B.speakScore = (target, heard) => {
        const t = tok(target), h = tok(heard); if (!t.length) return { score: 0, missed: [], extra: [] };
        const cnt = a => a.reduce((m, x) => (m[x] = (m[x] || 0) + 1, m), {}), ct = cnt(t), ch = cnt(h); let hit = 0; const missed = [];
        Object.keys(ct).forEach(k => { const m = Math.min(ct[k], ch[k] || 0); hit += m; for (let i = m; i < ct[k]; i++) missed.push(k); });
        const extra = []; Object.keys(ch).forEach(k => { for (let i = Math.min(ch[k], ct[k] || 0); i < ch[k]; i++) extra.push(k); });
        const p = h.length ? hit / h.length : 0, r = hit / t.length, f = p + r ? 2 * p * r / (p + r) : 0; return { score: Math.round(f * 100), missed, extra };
    };
    B.srSupported = () => typeof window !== 'undefined' && !!(window.SpeechRecognition || window.webkitSpeechRecognition);
    B.setConsent = v => { st().consent = !!v; save(); };
    B.recordSpeak = (id, score) => { if (!V.sById(id)) return null; const s = st(); s.speak.push({ date: today(), id, score: ci(Math.round(score), 0, 100, 0) }); s.speak = s.speak.slice(-300); V.answerSent(id, score >= 80); bump('speak'); save(); return true; };
    B.speakStats = () => { const s = st().speak, last = s.slice(-20), avg = a => a.length ? Math.round(a.reduce((n, x) => n + x.score, 0) / a.length) : null; return { n: s.length, avgAll: avg(s), avgLast: avg(last), first: avg(s.slice(0, 10)) }; };

    // ---------- תוכנית יומית ----------
    B.plan = () => {
        const t = today(), s = V.state(), all = V.words(), due = all.filter(w => s.w[w.id] && s.w[w.id].at && s.w[w.id].due && s.w[w.id].due <= t).length, learned = V.learned().length, mines = B.activeMines().length, d = st().days[t] || { cal: 0, speak: 0, mine: 0, ctx: 0, conf: 0 };
        const best = learned >= 20 ? B.rankTexts()[0] : null;
        const items = [];
        items.push({ k: 'review', icon: '🔁', text: due ? `חזרה על ${Math.min(due, 10)} מילים שהגיע זמנן (${due} ממתינות)` : 'אין מילים שממתינות לחזרה', href: 'vocab.html', done: due === 0 });
        items.push({ k: 'cal', icon: '🎯', text: `10 שאלות כיול ביטחון (${Math.min(10, d.cal)}/10 היום)`, href: 'boost.html#cal', done: d.cal >= 10 });
        if (mines) items.push({ k: 'mine', icon: '💣', text: `תרגול מוקשים (${mines} מילים שטעית בהן בביטחון)`, href: 'boost.html#mines', done: d.mine >= Math.min(5, mines) });
        const nc = B.confPairs().length; if (nc) items.push({ k: 'conf', icon: '🔀', text: `זוגות מבלבלים (${nc} זוגות שמתבלבל ביניהם)`, href: 'boost.html#conf', done: d.conf >= Math.min(5, nc) });
        if (learned >= 8) items.push({ k: 'ctx', icon: '🧩', text: `5 משפטי השלמה בהקשר (${Math.min(5, d.ctx)}/5 היום)`, href: 'boost.html#ctx', done: d.ctx >= 5 });
        items.push({ k: 'new', icon: '📖', text: 'קבוצה קטנה של מילים חדשות (5 עד 8)', href: 'vocab.html', done: false });
        items.push({ k: 'speak', icon: '🎤', text: `לומר בקול 3 משפטים (${Math.min(3, d.speak)}/3 היום)`, href: 'boost.html#speak', done: d.speak >= 3 });
        items.push({ k: 'read', icon: '📰', text: best ? `לקרוא "${best.a.title.pt}" (כיסוי ${best.pct}%, ${B.band(best.pct)})` : 'ללמוד לפחות 20 מילים כדי לקבל טקסט מומלץ', href: 'boost.html#text', done: false });
        return { items, due, learned, mines };
    };
    window.GOV_BOOST = B;
})();
