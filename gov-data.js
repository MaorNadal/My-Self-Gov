/* ממשל אישי - ייצוא/ייבוא CSV וייבוא ICS (v0.45). הכול מקומי. תוכן שמיובא הוא נתונים בלבד, עובר אותם מנקים כמו קלט רגיל. */
(function () {
    'use strict';
    const G = window.GOV; if (!G) return;
    const MAX = 500;
    // תא שמתחיל ב- = + - @ עלול להתפרש כנוסחה באקסל (CSV injection): מקדימים גרש. מספרים שליליים לגיטימיים לא נוגעים (אין כאלה בייצוא כאן).
    const cell = v => { let s = String(v == null ? '' : v); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
    const toCsv = rows => '﻿' + rows.map(r => r.map(cell).join(',')).join('\r\n');
    function parseCsv(text) {
        text = String(text || '').replace(/^﻿/, ''); const rows = []; let row = [], f = '', q = false;
        for (let i = 0; i < text.length; i++) { const c = text[i];
            if (q) { if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
            else if (c === '"') q = true; else if (c === ',') { row.push(f); f = ''; } else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(f); f = ''; if (row.some(x => x !== '')) rows.push(row); row = []; } else f += c; }
        row.push(f); if (row.some(x => x !== '')) rows.push(row); return rows;
    }
    const unq = s => String(s == null ? '' : s).replace(/^'(?=[=+\-@])/, '');   // מבטל את הגרש שהוספנו בייצוא
    const exportTasks = () => toCsv([['text', 'due', 'time', 'done', 'doneAt', 'portfolio', 'created']].concat(G.tasks.all().map(t => { const p = t.pid && G.portfolios.get(t.pid); return [t.text, t.due, t.time, t.done ? 'yes' : '', t.doneAt, p ? p.name : '', t.created]; })));
    const exportHabits = () => toCsv([['habit', 'date']].concat(G.habits.all().flatMap(x => x.days.map(d => [x.name, d]))));
    const exportEvents = () => toCsv([['title', 'date', 'start', 'end', 'place']].concat(G.events.all().map(e => [e.title, e.date, e.start, e.end, e.place])));
    // ייבוא משימות: עמודת text חובה; due ו-time אופציונליים (פורמט YYYY-MM-DD ו-HH:MM). שורה בלי טקסט או עם תאריך לא תקין בפורמט נספרת כ-bad ולא נכנסת. כפילות = אותו טקסט ואותו יעד.
    function planTasks(text) {
        const rows = parseCsv(text); if (rows.length < 2) return { ok: false, error: 'הקובץ ריק או בלי שורות נתונים.' };
        const hd = rows[0].map(x => String(x).trim().toLowerCase()), ix = k => hd.indexOf(k); if (ix('text') < 0) return { ok: false, error: 'חסרה עמודת text בשורה הראשונה.' };
        const have = new Set(G.tasks.all().map(t => t.text + '|' + t.due)), items = []; let dup = 0, bad = 0;
        rows.slice(1, MAX + 1).forEach(r => { const t = unq(r[ix('text')]).trim().slice(0, 200), due = ix('due') >= 0 ? String(r[ix('due')] || '').trim() : '', tm = ix('time') >= 0 ? String(r[ix('time')] || '').trim() : '';
            if (t.length < 2 || (due && !G.DATE_RE.test(due)) || (tm && !/^([01]?\d|2[0-3]):[0-5]\d$/.test(tm))) { bad++; return; } const k = t + '|' + due; if (have.has(k)) { dup++; return; } have.add(k); items.push({ text: t, due, time: tm }); });
        return { ok: true, items, dup, bad, truncated: rows.length - 1 > MAX };
    }
    const applyTasks = plan => { let n = 0; plan.items.forEach(x => { if (G.tasks.save(x)) n++; }); return n; };
    // ICS: אין תמיכה באירועים חוזרים (RRULE): נספרים ומדווחים ולא נכנסים. Z (UTC) מומר לשעון מקומי.
    function parseIcs(text) {
        const lines = String(text || '').replace(/\r\n?/g, '\n').replace(/\n[ \t]/g, '').split('\n'), ev = []; let cur = null;
        const unesc = s => String(s || '').replace(/\\n/gi, ' ').replace(/\\([,;\\])/g, '$1');
        const dt = v => { const m = /^(\d{4})(\d\d)(\d\d)(?:T(\d\d)(\d\d)(\d\d)?(Z)?)?$/.exec(String(v || '').trim()); if (!m) return null; if (m[4] == null) return { date: m[1] + '-' + m[2] + '-' + m[3], time: '' };
            if (m[7]) { const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5])); return { date: G.localDate(d), time: String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0') }; } return { date: m[1] + '-' + m[2] + '-' + m[3], time: m[4] + ':' + m[5] }; };
        lines.forEach(l => { if (l === 'BEGIN:VEVENT') cur = { rec: false }; else if (l === 'END:VEVENT') { if (cur) ev.push(cur); cur = null; } else if (cur) { const i = l.indexOf(':'); if (i < 0) return; const name = l.slice(0, i).split(';')[0].toUpperCase(), val = l.slice(i + 1);
            if (name === 'SUMMARY') cur.title = unesc(val).trim().slice(0, 140); else if (name === 'DTSTART') cur.s = dt(val); else if (name === 'DTEND') cur.e = dt(val); else if (name === 'LOCATION') cur.place = unesc(val).trim().slice(0, 100); else if (name === 'RRULE') cur.rec = true; } });
        const have = new Set(G.events.all().map(e => e.title + '|' + e.date + '|' + e.start)), items = []; let dup = 0, bad = 0, rec = 0;
        ev.slice(0, MAX * 2).forEach(e => { if (e.rec) { rec++; return; } if (!e.title || e.title.length < 2 || !e.s || !G.DATE_RE.test(e.s.date)) { bad++; return; } const k = e.title + '|' + e.s.date + '|' + e.s.time; if (have.has(k)) { dup++; return; } have.add(k);
            items.push({ title: e.title, date: e.s.date, start: e.s.time, end: e.e && e.e.date === e.s.date ? e.e.time : '', place: e.place || '' }); });
        return { ok: true, items: items.slice(0, MAX), dup, bad, rec, truncated: items.length > MAX, total: ev.length };
    }
    const applyIcs = plan => { let n = 0; plan.items.forEach(x => { if (G.events.save(x)) n++; }); return n; };
    window.GOVDATA = { toCsv, parseCsv, exportTasks, exportHabits, exportEvents, planTasks, applyTasks, parseIcs, applyIcs, MAX };
})();
