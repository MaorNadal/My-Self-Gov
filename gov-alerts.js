/* ממשל אישי - התראות נתונים (v0.60.46). קורא את מה שנרשם במערכת ומתריע כשמשהו חסר או חריג: הרגלים (במיוחד היגיינה כמו מקלחת וצחצוח שיניים), שינה ומצב רוח, אימונים מול יעד, שקילה, תזונה, יומן זמן, משימות באיחור, קשרים והבטחות.
   כללי אצבע שקופים, לא אבחנה. התראה מתבססת רק על מה שנרשם: אם לא נרשם, המערכת לא יודעת אם זה קרה. דחייה ("הסתר להיום") נשמרת במכשיר בלבד (gov_alertsnooze). */
(function () {
    'use strict';
    const G = window.GOV; if (!G) return;
    const SK = 'gov_alertsnooze', HYG = /מקלח|צחצוח|שיניים|רחצה|היגיינה|shower|brush/i;
    const rd = () => { try { const v = JSON.parse(localStorage.getItem(SK) || '{}'); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; } catch (e) { return {}; } };
    const wr = o => { try { localStorage.setItem(SK, JSON.stringify(o)); } catch (e) { /* אחסון חסום */ } };
    const lang = () => { try { return localStorage.getItem('gov_lang') === 'en' ? 'en' : 'he'; } catch (e) { return 'he'; } };
    const dd = (a, b) => Math.round((new Date(b + 'T00:00:00Z') - new Date(a + 'T00:00:00Z')) / 864e5);
    const CK = 'gov_alertcfg';
    const DEF = { sleepAvg: 6, sleepLast: 5, moodMax: 2.5, hygHour: 18, habitGap: 2, streakHour: 21, logGap: 3, trainGap: 7, weightDays: 10, nutDays: 3, timeDays: 4, off: {} };
    const RANGE = { sleepAvg: [3, 9], sleepLast: [2, 8], moodMax: [1, 4], hygHour: [12, 23], habitGap: [1, 7], streakHour: [12, 23], logGap: [2, 14], trainGap: [3, 21], weightDays: [4, 60], nutDays: [2, 14], timeDays: [2, 14] };
    const CATS = ['hab', 'sleep', 'mood', 'loggap', 'train', 'weight', 'nut', 'time', 'tasks', 'rel', 'prom'];
    const catOf = id => { const c = String(id).split(':')[0]; return c === 'sleep1' ? 'sleep' : c; };
    function cfg() { let v = {}; try { v = JSON.parse(localStorage.getItem(CK) || '{}'); } catch (e) { v = {}; } if (!v || typeof v !== 'object' || Array.isArray(v)) v = {}; const o = Object.assign({}, DEF, { off: {} }); Object.keys(RANGE).forEach(k => { const n = Number(v[k]); if (v[k] != null && Number.isFinite(n) && n >= RANGE[k][0] && n <= RANGE[k][1]) o[k] = n; }); if (v.off && typeof v.off === 'object') CATS.forEach(c => { if (v.off[c] === true) o.off[c] = true; }); return o; }
    let C = DEF;
    const SEV = { high: 3, med: 2, low: 1 };
    const out = [];
    function add(id, sev, icon, he, en, href) { out.push({ id, sev, icon, he, en, href: href || '' }); }

    function habitAlerts(td, hour) {
        let hasHyg = false;
        G.habits.all().filter(h => !h.paused).forEach(h => {
            const hyg = HYG.test(h.name); if (hyg) hasHyg = true;
            if (h.created >= td) return;            // הרגל חדש מהיום
            const last = h.days.length ? h.days[h.days.length - 1] : '', done = last === td;
            if (done) return;
            const full = last ? dd(last, td) - 1 : dd(h.created, td);   // ימים מלאים (בלי היום) שלא סומנו
            if (full >= 1 && (hyg || full >= C.habitGap)) add('hab:' + h.id + ':gap:' + td, hyg ? 'high' : 'med', hyg ? '🚿' : '🔁', full === 1 ? `לא סומן "${h.name}" אתמול, וגם היום עדיין לא.` : `לא סומן "${h.name}" ${full} ימים רצופים.`, full === 1 ? `"${h.name}" was not marked yesterday, and not yet today.` : `"${h.name}" has not been marked for ${full} days in a row.`, 'habits.html');
            else if (full === 0 && hour >= (hyg ? C.hygHour : C.streakHour)) { const st = G.habits.stats(h, td); if (hyg || st.streak >= 3) add('hab:' + h.id + ':today:' + td, hyg ? 'med' : 'low', hyg ? '🚿' : '🔥', hyg ? `עדיין לא סומן "${h.name}" היום.` : `הרצף של "${h.name}" (${st.streak} ימים) בסכנה: עוד לא סומן היום.`, hyg ? `"${h.name}" is not marked yet today.` : `The ${st.streak}-day streak of "${h.name}" is at risk: not marked yet today.`, 'habits.html'); }
        });
        return hasHyg;
    }
    function bodyAlerts(td) {
        const T = window.GOVTRACK && window.GOVTRACK.log; if (!T) return;
        const days = []; for (let i = 0; i < 3; i++) { const d = T.get(G.addDays(td, -i)); if (d) days.push(d); }
        const sl = days.map(d => d.sleep).filter(v => v != null), mo = days.map(d => d.mood).filter(v => v != null), avg = a => a.reduce((x, y) => x + y, 0) / a.length;
        if (sl.length >= 2 && avg(sl) < C.sleepAvg) add('sleep:' + td, 'med', '😴', `ישנת בממוצע ${avg(sl).toFixed(1)} שעות בלילות האחרונים (מתחת ל-${C.sleepAvg}).`, `You averaged ${avg(sl).toFixed(1)} hours of sleep on recent nights (under ${C.sleepAvg}).`, 'log.html');
        else if (sl.length && days[0] && days[0].sleep != null && days[0].sleep < C.sleepLast) add('sleep1:' + td, 'low', '😴', `ישנת ${days[0].sleep} שעות הלילה האחרון.`, `You slept ${days[0].sleep} hours last night.`, 'log.html');
        if (mo.length >= 2 && avg(mo) <= C.moodMax) add('mood:' + td, 'med', '🫶', `מצב הרוח נמוך כמה ימים (ממוצע ${avg(mo).toFixed(1)} מתוך 5). אם זה נמשך, כדאי לדבר עם מישהו קרוב או עם איש מקצוע.`, `Your mood has been low for a few days (average ${avg(mo).toFixed(1)} of 5). If it continues, consider talking to someone close or a professional.`, 'log.html');
        let n30 = 0, recent = 0; for (let i = 0; i < 30; i++) if (T.get(G.addDays(td, -i))) { n30++; if (i < 3) recent++; }
        if (n30 >= 3 && (() => { for (let i = 0; i < C.logGap; i++) if (T.get(G.addDays(td, -i))) return false; return true; })()) add('loggap:' + td, 'low', '📓', `לא נרשם מצב רוח, אנרגיה ושינה ${C.logGap} ימים.`, `No mood, energy or sleep entries for ${C.logGap} days.`, 'log.html');
    }
    function trainAlerts(td) {
        const T = window.GOVTRAIN; if (!T || !T.day) return;
        let hist = 0, last = ''; for (let i = 0; i < 28; i++) { const d = G.addDays(td, -i); if (T.day(d).some(x => x.d)) { hist++; if (!last) last = d; } }
        if (hist < 2) return;
        const MK = G.monthOf(td), tg = (G.policy.get(MK) || {}).tTarget || 3, dow = new Date(td + 'T00:00:00Z').getUTCDay(), ws = G.addDays(td, -dow);
        let done = 0, todayDone = false; for (let i = 0; i <= dow; i++) { const d = G.addDays(ws, i); if (T.day(d).some(x => x.d)) { done++; if (d === td) todayDone = true; } }
        const remain = 6 - dow, possible = done + remain + (todayDone ? 0 : 1);
        if (possible < tg) add('train:week:' + ws, 'high', '🏋️', `אי אפשר כבר להגיע ליעד השבועי (${tg}): בוצעו ${done}, נשארו ${remain + (todayDone ? 0 : 1)} ימים.`, `The weekly target (${tg}) can no longer be reached: ${done} done, ${remain + (todayDone ? 0 : 1)} days left.`, 'calendar.html');
        else if (done < tg && possible === tg) add('train:tight:' + ws, 'med', '🏋️', `כדי לעמוד ביעד השבועי (${tg}) צריך אימון בכל יום שנותר. בוצעו ${done}.`, `To hit the weekly target (${tg}) you need a workout on every remaining day. ${done} done.`, 'calendar.html');
        const gap = last ? dd(last, td) : 0; if (gap >= C.trainGap) add('train:gap:' + td, 'low', '🏋️', `אין אימון מתועד ${gap} ימים.`, `No logged workout for ${gap} days.`, 'calendar.html');
    }
    function weightAlert(td) {
        const B = window.GOVNUT && window.GOVNUT.bw; if (!B) return; const a = B.all(), ks = Object.keys(a).sort(); if (ks.length < 3) return; const g = dd(ks[ks.length - 1], td);
        if (g >= C.weightDays) add('weight:' + ks[ks.length - 1], 'low', '⚖️', `לא נשקלת ${g} ימים (השקילה האחרונה ${ks[ks.length - 1]}).`, `No weigh-in for ${g} days (last one ${ks[ks.length - 1]}).`, 'calendar.html');
    }
    function nutAlert(td) {
        const N = window.GOVNUT && window.GOVNUT.meals; if (!N || !N.dates) return; const ds = N.dates().filter(d => d <= td).sort(), recent = ds.filter(d => dd(d, td) <= 30); if (recent.length < 5) return; const g = dd(ds[ds.length - 1], td);
        if (g >= C.nutDays) add('nut:' + ds[ds.length - 1], 'low', '🍽️', `לא תועדו ארוחות ${g} ימים.`, `No meals logged for ${g} days.`, 'nutrition.html');
    }
    function timeAlert(td) {
        const L = G.timelog && G.timelog.all ? G.timelog.all() : []; const ds = [...new Set(L.map(x => x.date))].sort(), recent = ds.filter(d => dd(d, td) <= 30 && d <= td); if (recent.length < 3) return; const g = dd(ds[ds.length - 1], td);
        if (g >= C.timeDays) add('time:' + ds[ds.length - 1], 'low', '⏱️', `לא נרשם זמן ביומן הזמן ${g} ימים.`, `No time logged in the time log for ${g} days.`, 'schedule.html');
    }
    function taskAlerts(td) {
        const od = G.tasks.all().filter(t => !t.done && t.due && t.due < td).length;
        if (od >= 1) add('tasks:' + td, od >= 5 ? 'high' : 'med', '⏰', od === 1 ? 'משימה אחת באיחור.' : `${od} משימות באיחור.`, od === 1 ? 'One task is overdue.' : `${od} tasks are overdue.`, 'tasks.html');
    }
    function relAlerts(td) {
        try { const r = G.relationAlerts ? G.relationAlerts() : []; if (r.length) add('rel:' + td, 'low', '👥', `${r.length} קשרים מעבר לקצב הקשר שהגדרת: ${r.slice(0, 3).map(x => x.p.name).join(', ')}${r.length > 3 ? '…' : ''}.`, `${r.length} relationships are past the contact rhythm you set: ${r.slice(0, 3).map(x => x.p.name).join(', ')}${r.length > 3 ? '…' : ''}.`, 'people.html'); } catch (e) { /* אין מודול קשרים */ }
    }
    function promiseAlert(td) {
        const MK = G.monthOf(td), day = Number(td.slice(8)), dim = G.daysInMonth(MK), ps = G.promises.all().filter(p => p.month === MK && p.status !== 'dropped');
        if (ps.length < 2 || day < 15) return; const avg = ps.reduce((a, p) => a + (p.progress || 0), 0) / ps.length, exp = day / dim * 100;
        if (avg < exp * 0.5) add('prom:' + MK, 'med', '📜', `ההבטחות מתקדמות לאט: ממוצע ${Math.round(avg)}% כשעבר ${Math.round(exp)}% מהחודש.`, `Promises are behind: average ${Math.round(avg)}% with ${Math.round(exp)}% of the month gone.`, 'promises.html');
    }
    const api = {
        HYG, SEV, DEF, RANGE, CATS,
        cfg,
        setCfg(o) { const c = cfg(), n = Object.assign({}, c, { off: Object.assign({}, c.off) }); Object.keys(RANGE).forEach(k => { if (o && o[k] != null) { const v = Number(o[k]); if (Number.isFinite(v)) n[k] = Math.min(RANGE[k][1], Math.max(RANGE[k][0], v)); } }); if (o && o.off) CATS.forEach(k => { if (k in o.off) { if (o.off[k]) n.off[k] = true; else delete n.off[k]; } }); try { localStorage.setItem(CK, JSON.stringify(n)); return true; } catch (e) { return false; } },
        resetCfg() { try { localStorage.removeItem(CK); } catch (e) { /* חסום */ } },
        // opts.now = {ds, hour} לבדיקות
        compute(opts) {
            out.length = 0; C = cfg(); const now = (opts && opts.now) || {}, td = now.ds || G.localDate(), hour = now.hour != null ? now.hour : new Date().getHours();
            const run = f => { try { f(); } catch (e) { /* מקור נתונים לא זמין */ } };
            let hasHyg = false; run(() => { hasHyg = habitAlerts(td, hour); }); [bodyAlerts, trainAlerts, weightAlert, nutAlert, timeAlert, taskAlerts, relAlerts, promiseAlert].forEach(f => run(() => f(td)));
            const sn = rd(), list = out.filter(a => !C.off[catOf(a.id)]).filter(a => !(sn[a.id] && sn[a.id] >= td)).sort((a, b) => SEV[b.sev] - SEV[a.sev]);
            return { list, hidden: out.filter(a => !C.off[catOf(a.id)]).length - list.length, hasHyg, td };
        },
        snooze(id, td) { const s = rd(), t = td || G.localDate(); s[id] = t; Object.keys(s).forEach(k => { if (dd(s[k], t) > 14) delete s[k]; }); wr(s); },
        // ציור כרטיס ההתראות לתוך אלמנט
        render(el, opts) {
            if (!el) return; const L = (h, e) => lang() === 'en' ? e : h, esc = x => String(x).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
            const r = api.compute(opts), col = { high: '#f87171', med: '#fbbf24', low: '#94a3b8' }; let h = '';
            if (!r.list.length) h = `<div class="g-card" style="border-color:rgba(52,211,153,.35)"><div class="text-sm font-bold text-emerald-300">✅ ${L('הכול תקין לפי מה שנרשם', 'All fine, based on what is logged')}</div><div class="text-xs text-slate-400 mt-1">${L('המערכת מתריעה רק על מה שנרשם. מה שלא נרשם, היא לא יכולה לדעת.', 'The system only alerts on what is logged. It cannot know about what is not.')}${r.hidden ? ' ' + L(`(${r.hidden} התראות מוסתרות להיום)`, `(${r.hidden} alerts hidden for today)`) : ''}</div></div>`;
            else h = `<div class="g-card"><div class="text-sm font-black text-white mb-2">🔔 ${L('התראות על הנתונים שלך', 'Alerts on your data')} (${r.list.length})</div>` + r.list.map(a => `<div class="flex items-start gap-2 py-2 border-t border-slate-700/40 first:border-0" style="border-inline-start:3px solid ${col[a.sev]};padding-inline-start:8px"><span class="text-lg">${a.icon}</span><div class="flex-1 text-sm text-slate-100">${esc(lang() === 'en' ? a.en : a.he)}${a.href ? ` <a href="${a.href}" class="text-sky-400 underline text-xs">${L('פתח', 'Open')}</a>` : ''}</div><button class="text-xs text-slate-500 hover:text-slate-300" data-alert-snooze="${esc(a.id)}">${L('הסתר להיום', 'Hide today')}</button></div>`).join('') + '</div>';
            if (!r.hasHyg && !(opts && opts.noPreset)) h += `<div class="g-card"><div class="text-sm text-slate-300">🚿 ${L('אין לך הרגלי היגיינה במעקב, ולכן אי אפשר להתריע אם דילגת על מקלחת. להוסיף הרגלים בסיסיים?', 'You track no hygiene habits, so the system cannot alert you about a skipped shower. Add basic habits?')}</div><button class="mt-2 px-3 py-1 rounded bg-sky-600 text-white text-sm" data-alert-basics="1">➕ ${L('הוסף מקלחת, צחצוח שיניים ושתיית מים', 'Add shower, tooth brushing and water')}</button></div>`;
            el.innerHTML = h;
            el.querySelectorAll('[data-alert-snooze]').forEach(b => b.addEventListener('click', () => { api.snooze(b.getAttribute('data-alert-snooze'), r.td); api.render(el, opts); }));
            el.querySelectorAll('[data-alert-basics]').forEach(b => b.addEventListener('click', () => { api.addBasics(); api.render(el, opts); }));
        },
        clearSnooze() { wr({}); },
        addBasics() { let n = 0; ['מקלחת', 'צחצוח שיניים', 'שתיית מים (8 כוסות)'].forEach(nm => { if (G.habits.add(nm).ok) n++; }); return n; }
    };
    window.GOVALERT = api;
})();
