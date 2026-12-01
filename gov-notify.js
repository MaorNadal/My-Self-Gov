/* ממשל אישי - התראות מקומיות (v0.44). חשוב: עובד רק כשהאפליקציה פתוחה (או ברקע של הדפדפן), לא כשהיא סגורה.
   אין שרת ואין Push. ב-iOS Safari התראות דורשות אפליקציה מותקנת במסך הבית (גרסה 16.4 ומעלה) והתמיכה מוגבלת. */
(function () {
    'use strict';
    const G = window.GOV, KEY = 'gov_notify'; if (!G) return;
    const rd = () => { try { const v = JSON.parse(localStorage.getItem(KEY) || 'null'); return v && typeof v === 'object' ? v : {}; } catch (e) { return {}; } };
    const wr = o => { try { localStorage.setItem(KEY, JSON.stringify(o)); return true; } catch (e) { return false; } };
    const get = () => { const o = rd(); return { on: o.on === true, lead: [5, 10, 15, 30, 60].includes(o.lead) ? o.lead : 10, fired: o.fired && typeof o.fired === 'object' ? o.fired : {} }; };
    const set = patch => { const o = get(); if ('on' in patch) o.on = patch.on === true; if ('lead' in patch && [5, 10, 15, 30, 60].includes(patch.lead)) o.lead = patch.lead; return wr(o); };
    const mins = t => { const m = /^(\d{1,2}):(\d{2})$/.exec(t || ''); return m ? Number(m[1]) * 60 + Number(m[2]) : null; };
    const supported = () => typeof Notification !== 'undefined';
    // פריטים שמועדם בעוד 0..lead דקות היום ושעוד לא הותראו. טהור (מקבל "עכשיו"), לכן ניתן לבדיקה.
    function due(now) { now = now || new Date(); const td = G.localDate(now), cur = now.getHours() * 60 + now.getMinutes(), st = get(), out = [];
        const chk = (key, title, t) => { const m = mins(t); if (m == null || st.fired[key] === td) return; const d = m - cur; if (d >= 0 && d <= st.lead) out.push({ key, title, time: t, inMin: d }); };
        G.tasks.all().forEach(x => { if (!x.done && !x.cancelled && x.due === td) chk('t:' + x.id, x.text, x.time); });
        G.events.all().forEach(x => { if (x.date === td) chk('e:' + x.id, x.title, x.start); });
        G.routines.forDay(td).forEach(x => { if (!x.done) chk('r:' + x.r.id, x.r.text, x.r.time); });
        return out; }
    function mark(keys) { const o = get(), td = G.localDate(); keys.forEach(k => { o.fired[k] = td; }); Object.keys(o.fired).forEach(k => { if (o.fired[k] !== td) delete o.fired[k]; }); wr(o); }
    async function show(it) { const en = document.documentElement.lang === 'en', body = (en ? 'In ' : 'בעוד ') + it.inMin + (en ? ' min, at ' : ' דקות, ב-') + it.time;
        try { const reg = navigator.serviceWorker && (await navigator.serviceWorker.getRegistration()); if (reg && reg.showNotification) { await reg.showNotification(it.title, { body, tag: it.key }); return true; } } catch (e) {}
        try { new Notification(it.title, { body, tag: it.key }); return true; } catch (e) { return false; } }
    async function tick() { const st = get(); if (!st.on || !supported() || Notification.permission !== 'granted') return 0; const l = due(); const done = []; for (const it of l) if (await show(it)) done.push(it.key); if (done.length) mark(done); return done.length; }
    async function enable() { if (!supported()) return { ok: false, error: 'הדפדפן הזה לא תומך בהתראות.' }; let p = Notification.permission; if (p === 'default') p = await Notification.requestPermission(); if (p !== 'granted') return { ok: false, error: 'ההרשאה להתראות לא ניתנה.' }; set({ on: true }); tick(); return { ok: true }; }
    function disable() { set({ on: false }); return true; }
    setInterval(tick, 60000); setTimeout(tick, 3000);
    window.GOVNOTIFY = { get, set, due, mark, tick, enable, disable, supported };
})();
