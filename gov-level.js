/* מנוע רמות ונקודות ללימוד שפה (v0.47). בלי DOM. מופעים: GOV_LEVEL (פורטוגזית), GOV_LEVEL_EN (אנגלית). שמירה: gov_level / gov_level_en.
   כל פעילות לימוד מוסיפה נקודות לכל מיומנות (האזנה/דיבור/קריאה/כתיבה), עם תקרה יומית. הרמה = הרמה הגבוהה מבין (אישור מבחן, רמת הנקודות), ובפורטוגזית גם מוגבלת לפי אוצר המילים שנלמד.
   זו הערכה פנימית ולא תעודה: המבחנים קצרים (טעות של כ-רמה אחת), התוכן נכתב על ידי Claude ולא נבדק על ידי דובר שפת אם. */
(function () {
  'use strict';
  const G = window.GOV, DATE_RE = /^\d{4}-\d{2}-\d{2}$/, SK = ['listen', 'speak', 'read', 'write'], LVN = ['', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2'], XP_AT = [0, 100, 400, 1000, 2200, 4000, 7000], DAY_CAP = 300, PASS = 75, SEC_MIN = 55;
  const ci = (v, a, b, d) => { v = Number(v); return Number.isInteger(v) && v >= a && v <= b ? v : d; };
  const CAT_LV = { gr: 1, ai: 1, tr: 1, ho: 1, fo: 1, di: 1, sh: 1, he: 2, nu: 1, ti: 1, ap: 2, ct: 2, na: 2, fa: 2, te: 2, ad: 2, ve: 2, sl: 3, mine: 2, bs: 1, vc: 1, cs: 1, bd: 1, hm: 1, cl: 1, fv: 1, an: 2, oc: 2, sc: 2, dr: 2, qt: 1, cn: 3, fe: 2, kn: 1, mo: 2, pe: 2, pl: 2, tl: 2, ev: 2, v2: 3, ab: 3, op: 3, ur: 3, wk: 3, ne: 4, sd: 3, tv: 3, cr: 3, ed: 4, ar: 3, cm: 3, rl: 3, bu: 4, es: 3, rp: 3, ix: 4, gm: 4, ad1: 3, ad2: 3, ad3: 4, ad4: 3, ad5: 3 };
  function make(LANG, KEY, LANGNAME) {
    const api = { SK, LVN, XP_AT, PASS, SEC_MIN, LANG, rnd: Math.random }, today = () => G.localDate();
    const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(api.rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    function clean(o) {
      o = o && typeof o === 'object' && !Array.isArray(o) ? o : {}; const xp = {}, cert = {}; SK.forEach(k => { xp[k] = ci(o.xp && o.xp[k], 0, 1e7, 0); cert[k] = ci(o.cert && o.cert[k], 0, 6, 0); });
      const days = {}; if (o.days && typeof o.days === 'object') Object.keys(o.days).filter(d => DATE_RE.test(d)).sort().slice(-120).forEach(d => { days[d] = {}; SK.forEach(k => { days[d][k] = ci(o.days[d] && o.days[d][k], 0, 5000, 0); }); });
      const src = {}; if (o.src && typeof o.src === 'object') Object.keys(o.src).slice(0, 30).forEach(k => { if (/^[a-z]{2,12}$/.test(k)) src[k] = ci(o.src[k], 0, 1e7, 0); });
      const tests = (Array.isArray(o.tests) ? o.tests : []).filter(t => t && DATE_RE.test(t.date)).slice(-60).map(t => ({ date: t.date, lv: ci(t.lv, 1, 6, 1), kind: t.kind === 'place' ? 'place' : 'promo', score: ci(t.score, 0, 100, 0), pass: t.pass === true, sec: ['vocab', 'grammar', 'read', 'listen', 'write'].reduce((r, k) => { if (t.sec && t.sec[k] != null) r[k] = ci(t.sec[k], 0, 100, 0); return r; }, {}) }));
      const sn = o.snap && typeof o.snap === 'object' ? o.snap : null, snap = sn ? { lv: SK.reduce((r, k) => { r[k] = ci(sn.lv && sn.lv[k], 0, 6, 0); return r; }, {}), overall: Math.max(0, Math.min(6, Number(sn.overall) || 0)), date: DATE_RE.test(sn.date) ? sn.date : '' } : null;
      return { v: 1, xp, cert, days, src, tests, sync: o.sync !== false, placed: o.placed === true, snap };
    }
    let cache = null; const state = () => cache || (cache = clean(G.rd(KEY, {}))), save = () => { G.wr(KEY, cache); return true; };
    api.reload = () => { cache = null; return state(); }; api.state = state; api.clean = clean; api.setSync = b => { state().sync = !!b; save(); };
    const xpLevel = x => { let l = 0; XP_AT.forEach((n, i) => { if (i > 0 && x >= n) l = i; }); return l; };
    api.xpLevel = xpLevel;
    // כיסוי אוצר המילים (פורטוגזית בלבד): רמה מקסימלית שנתמכת בפועל בידע
    api.wordLv = w => ci(w.lv, 1, 6, 0) || CAT_LV[w.cat] || 2;
    api.vocabCoverage = () => {
      if (LANG !== 'pt' || !window.GOV_VOCAB) return { level: 6, rows: [], na: true }; const V = window.GOV_VOCAB, by = {}, kn = {}; V.words().forEach(w => { const l = Math.min(6, api.wordLv(w)), s = V.stat(w.id); by[l] = (by[l] || 0) + 1; if (s && s.b >= 3) kn[l] = (kn[l] || 0) + 1; });
      const rows = []; let tb = 0, tk = 0, level = 0; for (let l = 1; l <= 6; l++) { tb += by[l] || 0; tk += kn[l] || 0; if (!(by[l] || 0)) { rows.push({ lv: l, total: 0, known: 0, cumShare: 0 }); continue; } const share = tb ? tk / tb : 0; rows.push({ lv: l, total: by[l], known: kn[l] || 0, cumShare: Math.round(share * 100) }); if (share >= 0.7 && tk >= 20 * l && level === l - 1) level = l; }
      return { level, rows };
    };
    api.skillLevel = k => { const s = state(), x = s.xp[k], xl = xpLevel(x), cap = LANG === 'pt' ? Math.min(6, api.vocabCoverage().level + 1) : 6, lv = Math.max(s.cert[k], Math.min(xl, cap)); return { lv, name: LVN[lv] || '—', xp: Math.round(x), xpLv: xl, cert: s.cert[k], capped: xl > lv && lv < xl }; };
    api.levels = () => { const r = {}; SK.forEach(k => { r[k] = api.skillLevel(k); }); const avg = SK.reduce((a, k) => a + r[k].lv, 0) / SK.length, ov = Math.floor(avg + 0.25); return { skills: r, overall: Math.round(avg * 10) / 10, overallLv: ov, name: LVN[ov] || '—' }; };
    api.award = (skills, pts, src) => {
      skills = [].concat(skills).filter(k => SK.includes(k)); pts = Number(pts); if (!skills.length || !(pts > 0)) return 0; const s = state(), t = today(), d = s.days[t] || (s.days[t] = {}); let given = 0;
      skills.forEach(k => { const room = Math.max(0, DAY_CAP - (d[k] || 0)), a = Math.min(room, pts / skills.length * (skills.length > 1 ? 1.3 : 1)); d[k] = (d[k] || 0) + a; s.xp[k] += a; given += a; });
      if (src) s.src[src] = Math.round((s.src[src] || 0) + given); const ks = Object.keys(s.days).sort(); if (ks.length > 120) ks.slice(0, ks.length - 120).forEach(k => delete s.days[k]); api.snapshot(); save(); try { api.syncLang(); } catch (e) { } return Math.round(given * 10) / 10;
    };
    const dayXp = d => { const s = state(); return s.days[d] ? SK.reduce((a, k) => a + (s.days[d][k] || 0), 0) : 0; };
    api.todayXp = () => Math.round(dayXp(today()));
    api.streak = () => { const t = today(); let n = 0, d = dayXp(t) > 0 ? t : G.addDays(t, -1); while (dayXp(d) > 0) { n++; d = G.addDays(d, -1); } return n; };
    api.weekXp = () => { let n = 0; for (let i = 0; i < 7; i++) n += dayXp(G.addDays(today(), -i)); return Math.round(n); };
    api.snapshot = () => { const L = api.levels(), lv = {}; SK.forEach(k => { lv[k] = L.skills[k].lv; }); state().snap = { lv, overall: L.overall, date: today() }; };
    api.syncLang = () => {
      const s = state(); if (!s.sync || !G.langs) return false; const lg = G.langs.all().find(l => l.name === LANGNAME && !l.archived); if (!lg) return false; const L = api.levels(); let ch = false;
      SK.forEach(k => { const lv = Math.min(6, L.skills[k].lv); if (lv > (lg.levels && lg.levels[k] || 0)) { G.langs.setLevel(lg.id, k, lv); ch = true; } }); return ch;
    };
    // ---------- מבחנים ----------
    const GR = () => (window.GOV_GRAM && window.GOV_GRAM.LESSONS) || [], lvI = x => ({ A1: 1, A2: 2, B1: 3, B2: 4, C1: 5, C2: 6 }[x] || 1);
    function build(lv, o) {
      if (LANG === 'en') return window.GOV_EN.build(lv, o, api);
      o = o || {}; lv = ci(lv, 1, 6, 1); const V = window.GOV_VOCAB, mini = !!o.mini, n = mini ? { v: 3, g: 3, l: 1, w: 1, r: 0 } : { v: 8, g: 8, l: 3, w: 3, r: 1 }, secs = [];
      const ws = V.words().filter(w => !w.custom && Math.min(6, api.wordLv(w)) <= lv && Math.min(6, api.wordLv(w)) >= Math.max(1, lv - 1)), pool = shuffle(ws.length >= 8 ? ws : V.words());
      secs.push({ id: 'vocab', items: pool.slice(0, n.v).map((w, i) => { if (i % 2) { const op = shuffle([w].concat(shuffle(V.words().filter(x => x.id !== w.id && x.he !== w.he)).slice(0, 3))); return { t: 'mc', prompt: w.pt, say: w.pt, options: op.map(x => x.he), correct: op.indexOf(w), why: w.pt + ' = ' + w.he }; } return { t: 'type', prompt: w.he, accept: [w.pt].concat(w.pp ? [w.pp] : []), lang: 'pt' }; }) });
      const gl = GR().filter(x => lvI(x.lv) === lv || lvI(x.lv) === lv - 1), gq = shuffle([].concat(...gl.map(x => x.q))).slice(0, n.g);
      secs.push({ id: 'grammar', items: gq.map((q, i) => { if (i % 2) { const op = shuffle([q[1]].concat(q[2])); return { t: 'mc', prompt: q[0], options: op, correct: op.indexOf(q[1]), why: q[3] }; } return { t: 'type', prompt: q[0], accept: [q[1]], lang: 'pt' }; }) });
      const ss = shuffle(V.sents()).slice(0, n.l + n.w); secs.push({ id: 'listen', items: ss.slice(0, n.l).map(s => ({ t: 'dict', say: s.pt, accept: [s.pt].concat(s.alts || []), lang: 'pt' })) });
      secs.push({ id: 'write', items: ss.slice(n.l, n.l + n.w).map(s => ({ t: 'tr', prompt: s.he, accept: [s.pt].concat(s.alts || []), lang: 'pt' })) });
      if (n.r) { const lvs = LVN[lv], A = (window.GOV_ARTICLES || []).filter(a => lvI(a.level) <= lv), a = shuffle(A.filter(x => lvI(x.level) === lv).concat(A)).slice(0, 1)[0]; if (a && lv >= 2) { const text = a.p.map(p => p.pt).join(' '), pairs = a.p.slice(0, 3); secs.push({ id: 'read', article: a.id, items: [{ t: 'text', pt: text.slice(0, 700) }].concat(pairs.map((p, i) => { const op = shuffle([p.he].concat(shuffle(a.p.filter(x => x !== p).map(x => x.he)).slice(0, 3))); return op.length >= 3 ? { t: 'mc', prompt: p.pt, options: op, correct: op.indexOf(p.he), why: p.he } : null; }).filter(Boolean)) }); } }
      return { lv, name: LVN[lv], mini, strict: lv >= 5, lang: 'pt', sections: secs.filter(s => s.items.length) };
    }
    api.build = build;
    const nrm = (s, lang) => { s = String(s || '').toLowerCase().trim(); if (lang !== 'he') s = s.replace(/[’`]/g, "'").replace(/[.,!?;:"()¿¡]/g, ' ').replace(/\s+/g, ' ').trim(); return s; };
    const strip = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '');
    function tf1(text, acc, lang) { const T = nrm(text, lang).split(' ').filter(Boolean); if (!T.length) return 0; let best = 0; [].concat(acc).forEach(a => { const A = nrm(a, lang).split(' ').filter(Boolean), used = A.map(() => false); let n = 0; T.forEach(t => { const j = A.findIndex((x, k) => !used[k] && (x === t || strip(x) === strip(t))); if (j >= 0) { used[j] = true; n++; } }); const p = n / T.length, r = n / (A.length || 1), f = n ? 2 * p * r / (p + r) : 0; if (f > best) best = f; }); return Math.round(best * 100); }
    api.sentScore = tf1;
    api.gradeItem = (it, ans) => { if (it.t === 'text') return null; if (it.t === 'mc') return ans === it.correct ? 1 : 0; const v = nrm(ans, it.lang); if (!v) return 0; if (it.t === 'type') { const ok = [].concat(it.accept).some(a => nrm(a, it.lang) === v || strip(nrm(a, it.lang)) === strip(v)); return ok ? 1 : 0; } return Math.max(0, Math.min(1, (tf1(ans, it.accept, it.lang) - 30) / 60)); };
    api.finish = (test, answers) => {
      const sec = {}; let tot = 0, cnt = 0; test.sections.forEach(s => { let sc = 0, n = 0; s.items.forEach((it, i) => { const g = api.gradeItem(it, answers[s.id + ':' + i]); if (g != null) { sc += g; n++; } }); if (n) { sec[s.id] = Math.round(sc / n * 100); tot += sc; cnt += n; } });
      const score = cnt ? Math.round(tot / cnt * 100) : 0, need = test.mini ? 60 : test.strict ? 80 : PASS, weak = Object.keys(sec).filter(k => sec[k] < SEC_MIN), pass = score >= need && !weak.length, st = state();
      st.tests.push({ date: today(), lv: test.lv, kind: test.mini ? 'place' : 'promo', score, pass, sec }); st.tests = st.tests.slice(-60); const certified = [];
      if (pass && !test.mini) { const map = { listen: 'listen', read: 'read', write: 'write', grammar: 'write', vocab: 'read' }; Object.keys(sec).forEach(k => { const sk = map[k]; if (sk && sec[k] >= SEC_MIN && st.cert[sk] < test.lv) { st.cert[sk] = test.lv; certified.push(sk); } }); if (st.xp.speak >= XP_AT[test.lv - 1] && st.cert.speak < test.lv) { st.cert.speak = test.lv; certified.push('speak'); } }
      api.snapshot(); save(); api.award(['read', 'write', 'listen'], Math.round(score / 4), 'test'); try { api.syncLang(); } catch (e) { } return { score, pass, need, sec, weak, certified: Array.from(new Set(certified)), lv: test.lv };
    };
    api.placement = results => { let lv = 0; results.forEach(r => { if (r.score >= 60 && !r.weak.length) lv = Math.max(lv, r.lv); }); return lv; };
    api.applyPlacement = lv => { lv = ci(lv, 0, 6, 0); const s = state(); SK.forEach(k => { if (lv > s.cert[k]) s.cert[k] = lv; if (s.xp[k] < XP_AT[lv]) s.xp[k] = XP_AT[lv]; }); s.placed = true; api.snapshot(); save(); try { api.syncLang(); } catch (e) { } return api.levels(); };
    api.testHistory = () => state().tests.slice().reverse();
    api.canTest = lv => lv <= Math.min(6, api.levels().overallLv + 1) || lv <= 1;
    return api;
  }
  window.GOV_LEVEL = make('pt', 'level', 'פורטוגזית'); window.GOV_LEVEL_EN = make('en', 'level_en', 'אנגלית');
  const orig = window.GOV_LEVEL.build; window.GOV_LEVEL.make = make;
  window.GOV.langLevel = key => { const L = key === 'en' ? window.GOV_LEVEL_EN : window.GOV_LEVEL, s = L.state(); if (!s.snap && !Object.values(s.xp).some(x => x > 0)) return null; const lv = L.levels(); return { name: lv.name, overall: lv.overall, streak: L.streak(), todayXp: L.todayXp(), weekXp: L.weekXp(), tests: s.tests.length, passed: s.tests.filter(t => t.pass).length, skills: SK.reduce((r, k) => { r[k] = lv.skills[k].lv; return r; }, {}) }; };
})();
