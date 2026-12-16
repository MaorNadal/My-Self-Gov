/* ממשל אישי - ליבה משותפת לכל הדפים: אחסון, תאריכים, ישויות, ציון חודשי, נעילה וגיבוי.
   כל המפתחות ב-localStorage מתחילים ב-gov_ . אין תלות בשרת. כל הקריאות מנקות ומאמתות נתונים (נתונים פגומים או מיובאים לא שוברים את הדפים). */
(function () {
    'use strict';
    const PREFIX = 'gov_';
    const HEB_MONTHS = ['ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני', 'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר'];
    const DATE_RE = /^\d{4}-\d{2}-\d{2}$/, MONTH_RE = /^\d{4}-\d{2}$/;
    const MIN_PROMISES = 3, MIN_DAILY_DAYS = 5;                 // ספי נתונים מינימליים לפני שניתן ציון
    const W = { promises: 60, daily: 25, self: 15 }, ISSUES_SHARE = 20, LEARN_SHARE = 10, TASKS_SHARE = 12, PLAN_SHARE = 8, MIN_TASKS = 4, MIN_PLAN_MINS = 300, FULL_TASKS = 10, FULL_PLAN_MINS = 600, OPS_WEIGHT = 2;   // כשיש סוגיות ארוכות טווח הן 20% מהציון והשאר שומרים על היחס ביניהם (48/20/12/20); בלעדיהן 60/25/15. תמיד סכום 100
    const SECRET_KEYS = [PREFIX + 'lock', PREFIX + 'sync', PREFIX + 'ai', PREFIX + 'vault'];   // לעולם לא מיוצאים, לא מיובאים ולא מסונכרנים (נעילה, הגדרות ענן, מפתח Gemini)            // משקלי הציון החודשי

    const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const uid = () => 'g' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
    const pad = n => String(n).padStart(2, '0');
    const str = (v, n) => String(v == null ? '' : v).trim().slice(0, n);
    // תצוגת טקסט חופשי: שומרת ירידות שורה ורווחים כפולים (בלי להפעיל HTML)
    const nl = v => esc(v).replace(/\r?\n/g, '<br>').replace(/ {2}/g, ' &nbsp;');
    const clampInt = (v, lo, hi, d) => { const n = Math.round(Number(v)); return isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d; };

    // ---------- אחסון ----------
    function rd(k, fb) { try { const v = JSON.parse(localStorage.getItem(PREFIX + k)); return v === null || v === undefined ? fb : v; } catch (e) { return fb; } }
    const changed = () => { try { window.dispatchEvent(new Event('gov:changed')); } catch (e) {} };   // מפעיל סנכרון אוטומטי לענן (gov-sync.js)
    function wr(k, v) { try { localStorage.setItem(PREFIX + k, JSON.stringify(v)); changed(); return true; } catch (e) { alert('השמירה נכשלה: האחסון בדפדפן מלא או חסום.'); return false; } }
    function del(k) { try { localStorage.removeItem(PREFIX + k); changed(); } catch (e) {} }
    function keysWith(prefix) { const out = []; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith(PREFIX + prefix)) out.push(k.slice(PREFIX.length)); } } catch (e) {} return out; }

    // ---------- תאריכים ----------
    function localDate(d) { d = d || new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
    const monthOf = ds => String(ds).slice(0, 7);
    function addDays(ds, n) { const [y, m, d] = ds.split('-').map(Number); return localDate(new Date(y, m - 1, d + n)); }
    function addMonths(mk, n) { const [y, m] = mk.split('-').map(Number); const dt = new Date(y, m - 1 + n, 1); return dt.getFullYear() + '-' + pad(dt.getMonth() + 1); }
    function monthLabel(mk) { const [y, m] = mk.split('-').map(Number); return HEB_MONTHS[m - 1] + ' ' + y; }
    function daysInMonth(mk) { const [y, m] = mk.split('-').map(Number); return new Date(y, m, 0).getDate(); }

    // ---------- מטא ----------
    const STATUS = {
        open: { l: 'טרם התחילה', c: '#94a3b8' }, progress: { l: 'בביצוע', c: '#38bdf8' }, done: { l: 'בוצעה', c: '#34d399' },
        failed: { l: 'לא בוצעה', c: '#f87171' }, expired: { l: 'פגה תוקף', c: '#fbbf24' }, dropped: { l: 'הוסרה בנימוק', c: '#a78bfa' }
    };
    const PRIORITY = { 1: 'נמוכה', 2: 'רגילה', 3: 'מכרעת' };
    function gradeFor(v) {   // אותה סקאלה כמו ב-QB Master Class
        const T = [[95, 'A+', '#34d399'], [90, 'A', '#34d399'], [85, 'A-', '#4ade80'], [80, 'B+', '#a3e635'], [75, 'B', '#a3e635'], [70, 'B-', '#facc15'], [65, 'C+', '#facc15'], [60, 'C', '#fb923c'], [55, 'C-', '#fb923c'], [50, 'D+', '#f87171'], [45, 'D', '#f87171'], [40, 'D-', '#f87171']];
        const x = Math.max(0, Math.min(100, v)), hit = T.find(t => x >= t[0]);
        return hit ? { l: hit[1], c: hit[2] } : { l: 'F', c: '#ef4444' };
    }

    // ---------- אוספים כלליים (רשימה של אובייקטים עם id) ----------
    function collection(key, clean) {
        const all = () => { const v = rd(key, []); return Array.isArray(v) ? v.filter(x => x && typeof x === 'object' && !Array.isArray(x)).map(clean) : []; };
        return {
            all,
            get: id => all().find(x => x.id === id) || null,
            save(item) { const c = clean(item), l = all(), i = l.findIndex(x => x.id === c.id); if (i >= 0) l[i] = c; else l.push(c); return wr(key, l) ? c : null; },
            remove(id) { return wr(key, all().filter(x => x.id !== id)); }
        };
    }
    const base = o => (o && typeof o === 'object' && !Array.isArray(o)) ? o : {};
    const dateOr = (v, d) => DATE_RE.test(v || '') ? v : d;

    const portfolios = collection('portfolios', p => { const o = base(p); return { id: str(o.id, 40) || uid(), name: str(o.name, 40) || 'תיק חדש', icon: str(o.icon, 8) || '📁', minister: str(o.minister, 40), style: str(o.style, 60), mission: str(o.mission, 500), importance: clampInt(o.importance, 1, 5, 3), builtin: o.builtin === true }; });
    // קריטריון הצלחה מובנה להבטחה: ספירה מול יעד (10 ספרים), או חזרתיות (כל 21 יום). none = ידני/משימות.
    const cleanCrit = v => { const o = base(v), type = ['count', 'recurring'].includes(o.type) ? o.type : 'none';
        return { type, target: clampInt(o.target, 1, 100000, 1), unit: str(o.unit, 20), every: clampInt(o.every, 1, 365, 7), base: clampInt(o.base, 0, 100000, 0), prevLast: dateOr(o.prevLast, ''),   // base = הספירה שהצטברה בחודשים קודמים (גלגול); prevLast = הביצוע האחרון בחודש קודם
            log: (Array.isArray(o.log) ? o.log : []).slice(-400).map(x => { const q = base(x); return Object.assign({ at: dateOr(q.at, localDate()), value: clampInt(q.value, 1, 100000, 1) }, q.auto === true ? { auto: true } : {}); }) }; };
    // הערכת ביטול: ביטול אינו בהכרח שלילי. סולם 1-5: 1 שגויה ומזיקה ... 3 ניטרלית ... 5 נכונה ומועילה מאוד. by: pm (ראש הממשלה = המשתמש) או ai
    const DROP_SCALE = { 1: { l: 'שגויה ומזיקה', c: '#f87171' }, 2: { l: 'כנראה שגויה', c: '#fb923c' }, 3: { l: 'ניטרלית / לא ברור', c: '#fbbf24' }, 4: { l: 'נכונה', c: '#a3e635' }, 5: { l: 'נכונה ומועילה מאוד', c: '#34d399' } };
    const DROP_MIN = 40, DROP_CATS = { solved: 'הבעיה נפתרה מעצמה', irrelevant: 'איבדה רלוונטיות', priorities: 'שינוי סדרי עדיפויות', impossible: 'לא ניתנת לביצוע', other: 'אחר' };
    const cleanRestores = v => (Array.isArray(v) ? v : []).slice(-20).map(x => { const q = base(x); return { at: dateOr(q.at, localDate()), note: str(q.note, 600) }; });
    const cleanReviews = v => (Array.isArray(v) ? v : []).slice(-20).map(x => { const q = base(x); return { at: dateOr(q.at, localDate()), by: q.by === 'ai' ? 'ai' : 'pm', rating: clampInt(q.rating, 1, 5, 3), note: str(q.note, 1500), model: str(q.model, 60) }; });
    function addReview(entity, col, o) {
        if (!entity) return ERR0('הפריט לא נמצא.'); if (entity.status !== 'dropped') return ERR0('אפשר להעריך רק פריט שבוטל.');
        o = base(o); const by = o.by === 'ai' ? 'ai' : 'pm', rating = clampInt(o.rating, 1, 5, 0), note = str(o.note, 1500);
        if (!rating) return ERR0('בחר דירוג בסולם 1-5.'); if (by === 'pm' && note.length < 10) return ERR0('הערכה דורשת נימוק (לפחות 10 תווים): למה ההחלטה נכונה או שגויה לאור מה שקרה.');
        entity.reviews = (entity.reviews || []).concat([{ at: localDate(), by, rating, note, model: by === 'ai' ? str(o.model, 60) : '' }]); return col.save(entity) ? { ok: true } : ERR0('השמירה נכשלה.');
    }
    const promises = collection('promises', p => {
        const o = base(p), status = STATUS[o.status] ? o.status : 'open';
        return { id: str(o.id, 40) || uid(), month: MONTH_RE.test(o.month || '') ? o.month : monthOf(localDate()), pid: str(o.pid, 40), text: str(o.text, 300), why: str(o.why, 300), measure: str(o.measure, 300),
            priority: clampInt(o.priority, 1, 3, 2), status, crit: cleanCrit(o.crit), progress: status === 'done' ? 100 : clampInt(o.progress, 0, 100, 0), created: dateOr(o.created, localDate()), doneAt: dateOr(o.doneAt, ''), dropReason: str(o.dropReason, 400), dropCat: DROP_CATS[o.dropCat] ? o.dropCat : '', droppedAt: dateOr(o.droppedAt, ''), dropIssueId: str(o.dropIssueId, 40), restores: cleanRestores(o.restores), reviews: cleanReviews(o.reviews), carried: o.carried === true, expiredAt: dateOr(o.expiredAt, ''), expiredNote: str(o.expiredNote, 300) };
    });
    function critStatus(p) {
        const c = p.crit; if (!c || c.type === 'none') return null; const td = localDate();
        if (c.type === 'count') { const month = c.log.reduce((a, x) => a + x.value, 0), total = c.base + month; return { type: 'count', total, month, base: c.base, target: c.target, unit: c.unit, pct: Math.min(100, Math.round(total / c.target * 100)) }; }
        const inM = c.log.filter(x => x.at.slice(0, 7) === p.month), dates = [...new Set(inM.map(x => x.at))].sort(), expected = Math.ceil(daysInMonth(p.month) / c.every), last = c.log.length ? c.log.map(x => x.at).sort().pop() : (c.prevLast || '');
        const next = last ? addDays(last, c.every) : (p.created > p.month + '-01' ? p.created : p.month + '-01');
        return { type: 'recurring', done: dates.length, expected, every: c.every, last, next, due: td >= next && p.month === monthOf(td), overdue: td > next && p.month === monthOf(td), pct: Math.min(100, Math.round(dates.length / expected * 100)) };
    }
    // ---------- עזרי חזרתיות וזמן ----------
    const DOW = ['א', 'ב', 'ג', 'ד', 'ה', 'ו', 'ש'];                       // 0 = יום ראשון
    const dowOf = ds => new Date(ds + 'T00:00:00').getDay();
    const cleanDays = v => [...new Set((Array.isArray(v) ? v : []).map(Number).filter(n => Number.isInteger(n) && n >= 0 && n <= 6))].sort();
    const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/, timeOr = (v, d) => TIME_RE.test(v || '') ? v : d;
    const toMin = t => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
    const idList = (v, n) => [...new Set((Array.isArray(v) ? v : []).map(x => str(x, 40)).filter(Boolean))].slice(0, n);
    const ERR0 = m => ({ ok: false, error: m });

    // ---------- סוגיות: עולות על הפרק, מקושרות להבטחות ולמשימות, ונסגרות רק בנימוק ----------
    const ISSUE_STATUS = { open: { l: 'עומדת על הפרק', c: '#fbbf24' }, handling: { l: 'בטיפול', c: '#38bdf8' }, resolved: { l: 'נסגרה', c: '#34d399' } , dropped: { l: 'בוטלה', c: '#a78bfa' } };
    const HORIZON = { month: 'חודשית', half: 'חצי שנתית', year: 'שנתית', date: 'עד תאריך יעד', ongoing: 'קבועה (ללא יעד)' };
    const issuesCol = collection('issues', p => { const o = base(p); return { id: str(o.id, 40) || uid(), title: str(o.title, 200), pid: str(o.pid, 40), severity: clampInt(o.severity, 1, 3, 2), status: ISSUE_STATUS[o.status] ? o.status : 'open',
        detail: str(o.detail, 1500), promiseIds: idList(o.promiseIds, 10), created: dateOr(o.created, localDate()), resolvedAt: dateOr(o.resolvedAt, ''), note: str(o.note, 800),
        dropReason: str(o.dropReason, 400), dropCat: DROP_CATS[o.dropCat] ? o.dropCat : '', droppedAt: dateOr(o.droppedAt, ''), restores: cleanRestores(o.restores), reviews: cleanReviews(o.reviews), kind: o.kind === 'distraction' ? 'distraction' : 'issue', horizon: HORIZON[o.horizon] ? o.horizon : 'month', target: dateOr(o.target, '') }; });
    const issues = {
        all: issuesCol.all, get: issuesCol.get,
        save(item) {
            const ex = item && item.id ? issuesCol.get(item.id) : null; if (ex && (ex.status === 'resolved' || ex.status === 'dropped')) return null;
            const o = Object.assign({}, item), created = (ex && ex.created) || localDate();
            if (o.horizon === 'half') o.target = addDays(created, 182); else if (o.horizon === 'year') o.target = addDays(created, 365); else if (o.horizon === 'month' || !HORIZON[o.horizon]) { o.horizon = 'month'; o.target = ''; }
            else if (o.horizon === 'ongoing') o.target = '';
            else if (o.horizon === 'date' && !(DATE_RE.test(o.target || '') && o.target > created)) return null;   // תאריך יעד חייב להיות אחרי יצירת הסוגיה
            return issuesCol.save(o);
        },
        allTasks(id) { const x = issuesCol.get(id); if (!x) return []; const seen = new Set(), out = []; liveTasks().forEach(t => { if ((t.issueId === id || t.promiseIds.some(p => x.promiseIds.includes(p))) && !seen.has(t.id)) { seen.add(t.id); out.push(t); } }); return out; },
        closeOpenTasks(id, reason) { const x = issuesCol.get(id); if (!x) return ERR0('הסוגיה לא נמצאה.'); reason = str(reason, 300); if (reason.length < 10) return ERR0('סגירה ללא השלמה דורשת נימוק של 10 תווים לפחות.'); let n = 0; issues.allTasks(id).filter(t => !t.done).forEach(t => { if (tasks.closeNoCompletion(t.id, 'נסגרה בלי השלמה עם סגירת הסוגיה "' + x.title + '": ' + reason).ok) n++; }); return { ok: true, n }; },
        progress(id) { const ts = issues.allTasks(id), d = ts.filter(t => t.done).length; return { n: ts.length, done: d, pct: ts.length ? Math.round(d / ts.length * 100) : null }; },
        remove(id) { tasks.all().filter(t => t.issueId === id).forEach(t => { t.issueId = ''; tasksCol.save(t); }); return issuesCol.remove(id); },
        setStatus(id, st) { const x = issuesCol.get(id); if (!x || x.status === 'resolved' || x.status === 'dropped' || !['open', 'handling'].includes(st)) return false; x.status = st; return !!issuesCol.save(x); },
        link(id, promiseId, on) { const x = issuesCol.get(id); if (!x || x.status === 'resolved' || x.status === 'dropped') return false; x.promiseIds = on ? x.promiseIds.concat([promiseId]) : x.promiseIds.filter(v => v !== promiseId); return !!issuesCol.save(x); },
        resolve(id, note, date) {
            const x = issuesCol.get(id); if (!x) return ERR0('הסוגיה לא נמצאה.'); if (x.status === 'resolved') return ERR0('הסוגיה כבר נסגרה.'); if (x.status === 'dropped') return ERR0('הסוגיה בוטלה.');
            if (date != null && date !== '') { if (!DATE_RE.test(date) || date > localDate() || date < x.created) return ERR0('תאריך הסיום חייב להיות בין יצירת הסוגיה (' + x.created + ') להיום.'); if (review.isClosed(monthOf(date))) return ERR0('החודש של התאריך הזה כבר נסגר.'); }
            note = str(note, 400); if (note.length < 10) return ERR0('סגירת סוגיה דורשת תיעוד: מה טופל ואיך (לפחות 10 תווים).');
            tasks.sweepOrphans(); const openT = issues.allTasks(id).filter(t => !t.done).length; if (openT) return ERR0('יש ' + openT + ' משימות פתוחות בסוגיה (כולל משימות של הבטחות מקושרות). השלם אותן, נתק אותן, או סגור אותן ללא השלמה עם נימוק (כפתור בדף הסוגיה).');
            x.status = 'resolved'; x.resolvedAt = date || localDate(); x.note = note; return issuesCol.save(x) ? { ok: true } : ERR0('השמירה נכשלה.');
        },
        dropEffects(id) {   // תצוגה מקדימה: מה יבוטל איתה (לא משנה דבר)
            const x = issuesCol.get(id); if (!x) return { promises: [], tasks: [] };
            const ps = x.promiseIds.map(pid => promises.get(pid)).filter(p => p && ['open', 'progress'].includes(p.status) && !review.isClosed(p.month) && !issuesCol.all().some(i => i.id !== id && ['open', 'handling'].includes(i.status) && i.promiseIds.includes(p.id)));
            return { promises: ps, tasks: cancelOrphans({ issueId: id, promiseIds: ps.map(p => p.id) }, '', true) };
        },
        drop(id, reason, cat) {   // ביטול סוגיה: החלטה מנומקת (סיבה + נימוק של 40 תווים לפחות), לא מחיקה. נשמרת בהיסטוריה. מחיקה (remove) היא הדרך היחידה להעלים סוגיה (נפתחה בטעות)
            const x = issuesCol.get(id); if (!x) return ERR0('הסוגיה לא נמצאה.'); if (x.status === 'resolved') return ERR0('סוגיה שנסגרה לא מבטלים.'); if (x.status === 'dropped') return ERR0('הסוגיה כבר בוטלה.');
            if (!DROP_CATS[cat]) return ERR0('בחר סיבת ביטול.'); reason = str(reason, 400); if (reason.length < DROP_MIN) return ERR0('ביטול דורש נימוק של לפחות ' + DROP_MIN + ' תווים (כמה מילים על מה קרה ולמה מוותרים). אם נפתחה בטעות, מחק אותה.');
            const fx = issues.dropEffects(id), cut = fx.promises.map(p => p.id);
            x.status = 'dropped'; x.droppedAt = localDate(); x.dropReason = reason; x.dropCat = cat; if (!issuesCol.save(x)) return ERR0('השמירה נכשלה.');
            // מדורג: הבטחות פתוחות שקושרו לסוגיה (ושאינן קשורות גם לסוגיה פעילה אחרת, ובחודש שלא נסגר) מבוטלות אוטומטית; ומשימות שנשארו בלי שום שיוך פעיל מסומנות כמבוטלות (לא נמחקות)
            fx.promises.forEach(p => { p.status = 'dropped'; p.droppedAt = localDate(); p.dropIssueId = id; p.dropCat = cat; p.dropReason = 'בוטלה אוטומטית עקב ביטול הסוגיה "' + x.title + '". הנימוק וההערכה בדף הסוגיה.'; promises.save(p); });
            const nt = cancelOrphans({ issueId: id, promiseIds: cut }, 'בוטלה עם הסוגיה "' + x.title + '"');
            return { ok: true, promises: cut.length, tasks: nt };
        },
        restore(id, note) {   // ביטול הביטול: מחזיר את הסוגיה, את ההבטחות והמשימות שבוטלו איתה (ההיסטוריה וההערכות נשמרות ביומן)
            const x = issuesCol.get(id); if (!x || x.status !== 'dropped') return ERR0('אפשר לשחזר רק סוגיה שבוטלה.'); note = str(note, 600); if (note.length < 20) return ERR0('שחזור דורש נימוק (לפחות 20 תווים): מה השתנה ולמה הסוגיה חוזרת.');
            const ps = promises.all().filter(p => p.dropIssueId === id && p.status === 'dropped' && !review.isClosed(p.month));
            x.restores = x.restores.concat([{ at: localDate(), note: note + ' (בוטלה ב-' + x.droppedAt + (DROP_CATS[x.dropCat] ? ', סיבה: ' + DROP_CATS[x.dropCat] : '') + ': ' + x.dropReason + ')' }]);
            x.status = 'open'; x.droppedAt = ''; x.dropReason = ''; x.dropCat = ''; if (!issuesCol.save(x)) return ERR0('השמירה נכשלה.');
            ps.forEach(p => { p.status = 'open'; p.dropIssueId = ''; p.dropReason = ''; p.dropCat = ''; p.droppedAt = ''; promises.save(p); });
            const ids = ['issue:' + id].concat(ps.map(p => 'promise:' + p.id)); let nt = 0;
            tasksCol.all().filter(t => t.cancelled && ids.includes(t.cancelRef)).forEach(t => { t.cancelled = false; t.cancelledAt = ''; t.cancelReason = ''; t.cancelRef = ''; tasksCol.save(t); nt++; });
            ps.forEach(p => syncPromise(p.id)); return { ok: true, promises: ps.length, tasks: nt };
        },
        review(id, o) { return addReview(issuesCol.get(id), issuesCol, o); }
    };
    const ideas = collection('ideas', p => { const o = base(p); return { id: str(o.id, 40) || uid(), pid: str(o.pid, 40), text: str(o.text, 300), status: ['new', 'adopted', 'rejected'].includes(o.status) ? o.status : 'new', created: dateOr(o.created, localDate()) }; });

    // משימות יומיות: מפתח לכל תאריך
    const daily = {
        get(ds) { const v = rd('daily_' + ds, []); return Array.isArray(v) ? v.filter(x => x && typeof x === 'object' && x.text).map(x => ({ id: str(x.id, 40) || uid(), text: str(x.text, 200), done: x.done === true, pid: str(x.pid, 40) })) : []; },
        set(ds, list) { if (!DATE_RE.test(ds)) return false; if (!list.length) { del('daily_' + ds); return true; } return wr('daily_' + ds, list); }
    };

    // ממשלה חודשית (ראש ממשלה + דוקטרינה)
    const METHODS = { self: 'מינוי עצמי', election: 'בחירות (משאל)', rotation: 'רוטציה', inherited: 'המשכיות מהממשלה הקודמת', other: 'אחר' };
    const cleanTerm = v => { const o = base(v); return { kind: ['self', 'real', 'fictional'].includes(o.kind) ? o.kind : 'self', name: str(o.name, 60), doctrine: str(o.doctrine, 500), created: dateOr(o.created, ''), method: METHODS[o.method] ? o.method : 'self', startAt: dtOr(o.startAt, ''), endAt: dtOr(o.endAt, '') }; };
    const term = { get(mk) { const v = rd('term_' + mk, null); if (!v || typeof v !== 'object') return null; const c = cleanTerm(v), d = termDefaults(mk, c.created); return Object.assign(c, { startAt: c.startAt || d.startAt, endAt: c.endAt || d.endAt }); },
        set(mk, o) { if (!MONTH_RE.test(mk)) return false; const c = cleanTerm(o); if (!c.created) c.created = localDate(); const d = termDefaults(mk, c.created); if (!c.startAt) c.startAt = c.created === localDate() ? localDate() + 'T' + pad(new Date().getHours()) + ':' + pad(new Date().getMinutes()) + ':00' : d.startAt; if (!c.endAt) c.endAt = d.endAt; if (c.endAt <= c.startAt) return false; return wr('term_' + mk, c); },
        state: (now) => termState(now), METHODS };

    // סיכום והערכה חודשית (כולל "סגירת חודש" שמקפיאה צילום מצב)
    function cleanSnap(s) {
        if (!s || typeof s !== 'object') return null;
        return {
            total: (s.total == null || !isFinite(s.total)) ? null : clampInt(s.total, 0, 100, null),
            base: (s.base == null || !isFinite(s.base)) ? null : clampInt(s.base, 0, 100, null), bonus: (s.bonus == null || !isFinite(s.bonus)) ? 0 : Math.max(0, Math.min(8, Math.round(Number(s.bonus) * 10) / 10)),
            parts: (Array.isArray(s.parts) ? s.parts : []).slice(0, 10).map(p => ({ id: str(p && p.id, 20), v: (p && p.v != null && isFinite(p.v)) ? clampInt(p.v, 0, 100, null) : null, w: clampInt(p && p.w, 0, 100, 0) })),
            promises: (Array.isArray(s.promises) ? s.promises : []).slice(0, 200).map(p => ({ text: str(p && p.text, 300), status: STATUS[p && p.status] ? p.status : 'open', progress: clampInt(p && p.progress, 0, 100, 0), priority: clampInt(p && p.priority, 1, 3, 2), pid: str(p && p.pid, 40), dropReason: str(p && p.dropReason, 300) })),
            pm: str(s.pm, 80), dropped: clampInt(s.dropped, 0, 500, 0)
        };
    }
    const cleanReview = v => {
        const o = base(v);
        return { selfScore: (o.selfScore == null || o.selfScore === '') ? null : clampInt(o.selfScore, 0, 100, null), well: str(o.well, 800), bad: str(o.bad, 800), lessons: str(o.lessons, 800), closed: o.closed === true, closedAt: dateOr(o.closedAt, ''), snapshot: cleanSnap(o.snapshot) };
    };
    const review = {
        get: mk => cleanReview(rd('review_' + mk, null)),
        set: (mk, o) => MONTH_RE.test(mk) && wr('review_' + mk, cleanReview(o)),
        isClosed: mk => cleanReview(rd('review_' + mk, null)).closed,
        closedMonths: () => keysWith('review_').map(k => k.slice(7)).filter(m => MONTH_RE.test(m) && cleanReview(rd('review_' + m, null)).closed).sort()
    };
    const profile = { get() { const o = base(rd('profile', {})); return { name: str(o.name, 40) }; }, set(o) { return wr('profile', { name: str(base(o).name, 40) }); } };


    // ---------- יחסי חוץ ואמנות ----------
    // אמנה = התחייבות הדדית עם אדם / קבוצה / גוף. אמנה שנסגרה (קוימה/הופרה/הסתיימה) נעולה: זה תיעוד, לא טיוטה.
    const TREATY_STATUS = { active: { l: 'בתוקף', c: '#38bdf8' }, fulfilled: { l: 'קוימה', c: '#34d399' }, breached: { l: 'הופרה', c: '#f87171' }, ended: { l: 'הסתיימה', c: '#94a3b8' } };
    const PARTY_KIND = { person: { l: 'אדם', i: '👤' }, group: { l: 'קבוצה', i: '👥' }, org: { l: 'גוף / ארגון', i: '🏢' } };
    const LEVEL = { 1: 'נמוך', 2: 'בינוני', 3: 'גבוה' };
    // ---------- אנשים וקשרים ----------
    // אינדקס קרבה = 50 + Σ(השפעת אירוע × 4 × דעיכה), דעיכה בחצי-חיים של 180 יום, חסום ל-0..100. מוצג רק מ-3 אירועים (דירוג רק אחרי מספר מקרים).
    // זה יומן חד-צדדי של המשתמש: הוא אינו מודד מה האדם השני מרגיש.
    const REL = { partner: { l: 'בן/בת זוג', i: '💞' }, family: { l: 'משפחה', i: '🏠' }, friend: { l: 'חבר/ה', i: '🤝' }, colleague: { l: 'עבודה', i: '💼' }, mentor: { l: 'מנטור/ית', i: '🎓' }, other: { l: 'אחר', i: '👤' } };
    const MIN_EVENTS = 3, HALF_LIFE_DAYS = 180, EVENT_K = 2.5;   // סולם השפעה 1-5 חיובי/שלילי: 5×2.5 = 12.5 (כמו 3×4 בעבר)
    const cleanNotes = v => (Array.isArray(v) ? v : []).slice(-5).map(x => { const o = base(x); return { at: dateOr(o.at, localDate()), text: str(o.text, 1800), by: str(o.by, 40) }; }).filter(x => x.text);
    const peopleCol = collection('people', p => { const o = base(p), r = Number(o.rhythmDays); return {
        id: str(o.id, 40) || uid(), name: str(o.name, 40), relation: REL[o.relation] ? o.relation : 'other', notes: str(o.notes, 400),
        rhythmDays: (o.rhythmDays != null && o.rhythmDays !== '' && isFinite(r) && r >= 1) ? clampInt(r, 1, 365, null) : null,
        created: dateOr(o.created, localDate()), archived: o.archived === true, aiNotes: cleanNotes(o.aiNotes) }; });
    const relEvCol = collection('relevents', p => { const o = base(p); return { id: str(o.id, 40) || uid(), personId: str(o.personId, 40), date: dateOr(o.date, localDate()), text: str(o.text, 300), impact: clampInt(o.impact, -5, 5, 0), treatyId: str(o.treatyId, 40), auto: o.auto === true }; });
    const people = {
        all: peopleCol.all, get: peopleCol.get, save: peopleCol.save,
        remove(id) { wr('relevents', relEvCol.all().filter(e => e.personId !== id)); return peopleCol.remove(id); }   // האמנות נשארות (עם שם הצד), רק האירועים של האדם נמחקים
    };
    const relEvents = {
        all: relEvCol.all, get: relEvCol.get, save: relEvCol.save,
        remove(id) { const e = relEvCol.get(id); if (e && e.auto) return false; return relEvCol.remove(id); }   // אירוע אוטומטי משקף רישום אמנה ונעול
    };
    const dayDiff = (a, b) => Math.round((Date.parse(a) - Date.parse(b)) / 864e5);
    function closenessAt(evs, asOf) { let sum = 0; evs.forEach(e => { if (e.date > asOf) return; sum += e.impact * EVENT_K * Math.pow(0.5, Math.max(0, dayDiff(asOf, e.date)) / HALF_LIFE_DAYS); }); return Math.max(0, Math.min(100, Math.round(50 + sum))); }
    function closeness(pid) {
        const evs = relEvCol.all().filter(e => e.personId === pid).sort((a, b) => a.date.localeCompare(b.date)), n = evs.length, today = localDate();
        const dates = [...new Set(evs.map(e => e.date))].filter(d => evs.filter(e => e.date <= d).length >= MIN_EVENTS);
        return { n, min: MIN_EVENTS, score: n >= MIN_EVENTS ? closenessAt(evs, today) : null, trend: dates.map(d => ({ date: d, score: closenessAt(evs, d) })),
            lastContact: n ? evs[n - 1].date : '', positive: evs.filter(e => e.impact > 0).length, negative: evs.filter(e => e.impact < 0).length };
    }
    function contactStatus(p) {
        const last = relEvCol.all().filter(e => e.personId === p.id).reduce((m, e) => e.date > m ? e.date : m, ''), days = dayDiff(localDate(), last || p.created);
        return { last, days, rhythm: p.rhythmDays, overdue: !!(p.rhythmDays && !p.archived && days > p.rhythmDays) };
    }
    const relationAlerts = () => peopleCol.all().map(p => ({ p, s: contactStatus(p) })).filter(x => x.s.overdue);

    // ---------- יחסי חוץ ואמנות (מתועדות בכל מצב) ----------
    // לכל אמנה יומן append-only: יצירה, עדכוני התקדמות (עם אחוז), עריכות (מה השתנה), סגירה (קוימה/הופרה/הסתיימה) והערות, גם אחרי הסגירה.
    // אין פעולה שמוחקת או משנה רשומת יומן. אמנה שנסגרה נעולה לעריכה, אך ממשיכה לקבל הערות (למשל "היחסים התאוששו").
    const LOG_KINDS = ['created', 'update', 'edited', 'closed', 'note'];
    const cleanLog = v => (Array.isArray(v) ? v : []).slice(-300).map(x => { const o = base(x); return { id: str(o.id, 40) || uid(), at: dateOr(o.at, localDate()), kind: LOG_KINDS.includes(o.kind) ? o.kind : 'note', text: str(o.text, 300),
        progress: (o.progress == null || o.progress === '' || !isFinite(o.progress)) ? null : clampInt(o.progress, 0, 100, null), status: TREATY_STATUS[o.status] ? o.status : '' }; });
    const cleanTreaty = p => { const o = base(p); return {
        id: str(o.id, 40) || uid(), party: str(o.party, 60), personId: str(o.personId, 40), kind: PARTY_KIND[o.kind] ? o.kind : 'person', title: str(o.title, 140), terms: str(o.terms, 600),
        cost: str(o.cost, 300), costLevel: clampInt(o.costLevel, 1, 3, 2), status: TREATY_STATUS[o.status] ? o.status : 'active', due: dateOr(o.due, ''), pid: str(o.pid, 40),
        progress: clampInt(o.progress, 0, 100, 0), created: dateOr(o.created, localDate()), closedAt: dateOr(o.closedAt, ''), note: str(o.note, 400), log: cleanLog(o.log),
        recur: cleanDays(o.recur), rec: cleanRec(o.rec, dateOr(o.created, localDate())), checks: [...new Set((Array.isArray(o.checks) ? o.checks : []).filter(d => DATE_RE.test(d || '')))].sort().slice(-400) }; };
    const treatyCol = collection('treaties', cleanTreaty);
    // מחויבות קבועה של אמנה: ימים בשבוע (recur) או חזרתיות כללית (rec: כל N ימים/שבועות/חודשים); אותו מנגנון כמו בשגרות
    const tHas = t => t.rec.kind !== 'weekdays' || t.recur.length > 0;
    const tOn = (t, ds) => t.rec.kind === 'weekdays' ? t.recur.includes(dowOf(ds)) : routines.recOn({ rec: t.rec, days: [] }, ds);
    const tLabel = t => t.rec.kind === 'weekdays' ? dayLbl(t.recur) : routines.recLabel({ rec: t.rec, days: [] });
    const EDIT_LABELS = { party: 'הצד', personId: 'הקישור לאדם', kind: 'סוג הצד', title: 'הכותרת', terms: 'התנאים', cost: 'מחיר ההפרה', costLevel: 'חומרת ההפרה', due: 'המועד', pid: 'התיק', recur: 'התדירות' };
    const ERR = m => ({ ok: false, error: m });
    function treatyTimeline(t) {
        const log = t.log.slice();
        if (!log.some(x => x.kind === 'created')) log.unshift({ id: 'syn-c', at: t.created, kind: 'created', text: 'נוצרה אמנה מול ' + t.party, progress: null, status: '', synthetic: true });
        if (t.status !== 'active' && !log.some(x => x.kind === 'closed')) log.push({ id: 'syn-x', at: t.closedAt || t.created, kind: 'closed', text: t.note || '', progress: null, status: t.status, synthetic: true });
        return log.sort((a, b) => a.at.localeCompare(b.at));
    }
    const treaties = {
        all: treatyCol.all, get: treatyCol.get,
        save(item) {
            const ex = item && item.id ? treatyCol.get(item.id) : null;
            if (ex && ex.status !== 'active') return null;
            const nx = Object.assign({}, item, { status: 'active' }), c = cleanTreaty(nx);
            if (!ex) nx.log = [{ kind: 'created', at: localDate(), text: 'נוצרה אמנה מול ' + c.party + (c.due ? ' (מועד ' + c.due + ')' : ''), progress: c.progress }];
            else {
                nx.log = ex.log.slice(); nx.progress = ex.progress; nx.checks = ex.checks;          // התקדמות משתנה רק דרך addUpdate, כדי שכל שינוי יתועד
                const sig = (o, f) => f === 'recur' ? JSON.stringify([o.recur, o.rec ? [o.rec.kind, o.rec.n, o.rec.unit, o.rec.dom, o.rec.anchor] : null]) : String(o[f]);
                const ch = Object.keys(EDIT_LABELS).filter(f => sig(ex, f) !== sig(c, f));
                if (ch.length) nx.log.push({ kind: 'edited', at: localDate(), text: 'עודכנו: ' + ch.map(f => EDIT_LABELS[f]).join(', ') + (ch.includes('due') ? ` (מועד: ${ex.due || 'ללא'} ← ${c.due || 'ללא'})` : '') + (ch.includes('costLevel') ? ` (חומרת הפרה: ${LEVEL[ex.costLevel]} ← ${LEVEL[c.costLevel]})` : '') });
            }
            return treatyCol.save(nx);
        },
        remove(id) { const ex = treatyCol.get(id); if (ex && ex.status !== 'active') return false; return treatyCol.remove(id); },
        addTask(id, o) {   // משימה מתוך אמנה: חד-פעמית (עם תאריך ושעה), או קבועה (ימים בשבוע + שעה)
            const t = treatyCol.get(id); if (!t || t.status !== 'active') return ERR('אפשר להוסיף משימות רק לאמנה בתוקף.'); o = base(o);
            const text = str(o.text, 200); if (text.length < 2) return ERR('נסח את המשימה (לפחות 2 תווים).');
            const days = cleanDays(o.days), rec = o.rec && o.rec.kind && o.rec.kind !== 'weekdays' ? cleanRec(o.rec, localDate()) : null; let made;
            if (rec) made = routines.save({ text, pid: o.pid || t.pid, rec, time: o.time, treatyId: id });
            else if (days.length) made = routines.save({ text, pid: o.pid || t.pid, days, time: o.time, treatyId: id });
            else { if (!DATE_RE.test(o.due || '')) return ERR('בחר תאריך למשימה, או ימים לשגרה קבועה.'); made = tasks.save({ text, pid: o.pid || t.pid, due: o.due, time: o.time, treatyId: id }); }
            if (!made) return ERR('השמירה נכשלה.');
            t.log = t.log.concat([{ kind: 'note', at: localDate(), text: 'נוצרה ' + ((rec || days.length) ? 'משימה קבועה (' + (rec ? routines.recLabel({ rec, days: [] }) : dayLbl(days)) + (timeOr(o.time, '') ? ' ' + o.time : '') + ')' : 'משימה (' + o.due + (timeOr(o.time, '') ? ' ' + o.time : '') + ')') + ': ' + text }]);
            return treatyCol.save(t) ? { ok: true } : ERR('השמירה נכשלה.');
        },
        dueOn: ds => treatyCol.all().filter(t => t.status === 'active' && tOn(t, ds) && t.created <= ds),
        hasRec: t => tHas(t), recLabel: t => tLabel(t), recOn: tOn,
        check(id, ds) {   // סימון ביצוע של מחויבות קבועה: היום או עד 7 ימים אחורה, ורק ביום שבו היא חלה
            const t = treatyCol.get(id); if (!t || t.status !== 'active') return ERR('האמנה לא פעילה.');
            if (!DATE_RE.test(ds || '') || ds > localDate() || ds < addDays(localDate(), -7)) return ERR('אפשר לסמן היום או עד 7 ימים אחורה.');
            if (!tOn(t, ds)) return ERR('המחויבות לא חלה ביום הזה.');
            t.checks = t.checks.includes(ds) ? t.checks.filter(x => x !== ds) : t.checks.concat([ds]); return treatyCol.save(t) ? { ok: true } : ERR('השמירה נכשלה.');
        },
        compliance(t) {
            if (!tHas(t)) return null; const end = t.closedAt || localDate(), y = addDays(localDate(), -1); let sched = 0, done = 0;
            for (let d = t.created; d <= end; d = addDays(d, 1)) { if (!tOn(t, d)) continue; const ok = t.checks.includes(d); if (d <= y || ok) { sched++; if (ok) done++; } }
            return { scheduled: sched, done, pct: sched >= 3 ? Math.round(done / sched * 100) : null };
        },
        addUpdate(id, text, progress) {
            const t = treatyCol.get(id); if (!t) return ERR('האמנה לא נמצאה.');
            if (t.status !== 'active') return ERR('אמנה שנסגרה אינה מקבלת עדכוני התקדמות. אפשר להוסיף הערה.');
            text = str(text, 300); if (text.length < 3) return ERR('תאר את העדכון (לפחות 3 תווים).');
            const pr = (progress == null || progress === '') ? t.progress : clampInt(progress, 0, 100, t.progress);
            t.progress = pr; t.log = t.log.concat([{ kind: 'update', at: localDate(), text, progress: pr }]);
            return treatyCol.save(t) ? { ok: true } : ERR('השמירה נכשלה.');
        },
        addNote(id, text) {
            const t = treatyCol.get(id); if (!t) return ERR('האמנה לא נמצאה.');
            text = str(text, 300); if (text.length < 3) return ERR('כתוב הערה (לפחות 3 תווים).');
            t.log = t.log.concat([{ kind: 'note', at: localDate(), text }]);
            return treatyCol.save(t) ? { ok: true } : ERR('השמירה נכשלה.');
        },
        close(id, status, note) {
            const t = treatyCol.get(id); if (!t) return ERR('האמנה לא נמצאה.');
            if (t.status !== 'active') return ERR('האמנה כבר נסגרה ואי אפשר לשנות אותה.');
            if (!['fulfilled', 'breached', 'ended'].includes(status)) return ERR('סטטוס לא חוקי.');
            note = str(note, 400);
            if (status === 'breached' && note.length < 10) return ERR('הפרת אמנה דורשת תיעוד: מה קרה ולמה (לפחות 10 תווים).');
            t.status = status; t.closedAt = localDate(); t.note = note; if (status === 'fulfilled') t.progress = 100;
            t.log = t.log.concat([{ kind: 'closed', at: localDate(), text: note, status, progress: t.progress }]);
            if (!treatyCol.save(t)) return ERR('השמירה נכשלה.');
            routines.all().filter(r => r.treatyId === id && !r.endedAt).forEach(r => routines.stop(r.id, 'האמנה נסגרה'));
            // אירוע אוטומטי ביומן היחסים של האדם המקושר: הפרה פוגעת בקרבה לפי חומרתה, קיום תורם פחות (קיום הוא ברירת המחדל הצפויה).
            let eventAdded = false;
            if (t.personId && peopleCol.get(t.personId) && (status === 'breached' || status === 'fulfilled')) {
                eventAdded = !!relEvCol.save({ personId: t.personId, date: localDate(), treatyId: t.id, auto: true, impact: status === 'breached' ? -[0, 2, 3, 5][t.costLevel] : [0, 1, 2, 3][t.costLevel], text: `אמנה "${t.title}" ${status === 'breached' ? 'הופרה' : 'קוימה'}` });
            }
            return { ok: true, eventAdded };
        }
    };

    // ---------- קבינט: החלטות ----------
    // זרימה: פתוחה לדיון → הוכרעה (נעולה, עם נימוק ותאריך בדיקה) → נבדקה בדיעבד (פעם אחת, לא ניתנת לשכתוב) | בוטלה (בנימוק).
    // בדיקה בדיעבד מפרידה בין "איכות ההחלטה לפי מה שידעת" לבין "איך זה יצא": תוצאה רעה אינה הוכחה להחלטה גרועה, ולהפך.
    const DECISION_STATUS = { open: { l: 'פתוחה לדיון', c: '#fbbf24' }, decided: { l: 'הוכרעה', c: '#34d399' }, revoked: { l: 'בוטלה', c: '#a78bfa' } };
    const cleanImpact = i => { const o = base(i); return { kind: o.kind === 'treaty' ? 'treaty' : 'promise', ref: str(o.ref, 40), effect: o.effect === 'harms' ? 'harms' : 'supports' }; };
    const cleanOption = v => { const o = base(v); return { id: str(o.id, 40) || uid(), text: str(o.text, 200), pros: str(o.pros, 300), cons: str(o.cons, 300), impacts: (Array.isArray(o.impacts) ? o.impacts : []).slice(0, 12).map(cleanImpact).filter(i => i.ref) }; };
    const cleanRating = v => (v == null || v === '' || !isFinite(v)) ? null : clampInt(v, 1, 5, null);
    // צילום מצב של ההשפעה בשעת ההכרעה: נשמר כדי שהתצוגה לא תשתנה בדיעבד כשאמנה נסגרת או הבטחה מושלמת.
    const cleanSnapshot = v => (Array.isArray(v) ? v : []).slice(0, 6).map(x => { const o = base(x); return { optionId: str(o.optionId, 40), supports: clampInt(o.supports, 0, 99, 0), harms: clampInt(o.harms, 0, 99, 0), treatyCost: clampInt(o.treatyCost, 0, 999, 0), promiseCost: clampInt(o.promiseCost, 0, 999, 0),
        items: (Array.isArray(o.items) ? o.items : []).slice(0, 12).map(i => { const q = base(i); return { kind: q.kind === 'treaty' ? 'treaty' : 'promise', effect: q.effect === 'harms' ? 'harms' : 'supports', label: str(q.label, 160), counts: q.counts === true, level: clampInt(q.level, 0, 3, 0), cost: str(q.cost, 300), missing: q.missing === true }; }) }; }).filter(x => x.optionId);
    const cleanDecision = p => {
        const o = base(p), options = (Array.isArray(o.options) ? o.options : []).slice(0, 6).map(cleanOption).filter(x => x.text);
        return { id: str(o.id, 40) || uid(), title: str(o.title, 160), context: str(o.context, 800), assume: str(o.assume, 600), changeMind: str(o.changeMind, 600), pid: str(o.pid, 40), status: DECISION_STATUS[o.status] ? o.status : 'open',
            created: dateOr(o.created, localDate()), decidedAt: dateOr(o.decidedAt, ''), reviewAt: dateOr(o.reviewAt, ''), options, chosen: options.some(x => x.id === o.chosen) ? o.chosen : '',
            rationale: str(o.rationale, 800), doubts: str(o.doubts, 600), revokeReason: str(o.revokeReason, 300),
            outcome: str(o.outcome, 800), outcomeRating: cleanRating(o.outcomeRating), processRating: cleanRating(o.processRating), reviewedAt: dateOr(o.reviewedAt, ''),
            impactSnapshot: cleanSnapshot(o.impactSnapshot), aiNotes: cleanNotes(o.aiNotes) };
    };
    const decCol = collection('decisions', cleanDecision);
    const decisions = {
        all: decCol.all, get: decCol.get,
        save(item) { const ex = item && item.id ? decCol.get(item.id) : null; if (ex && ex.status !== 'open') return null; return decCol.save(item); },
        remove(id) { const ex = decCol.get(id); if (ex && ex.status === 'decided') return false; return decCol.remove(id); },
        decide(id, chosen, rationale, doubts, reviewAt) {
            const d = decCol.get(id); if (!d) return { ok: false, error: 'ההחלטה לא נמצאה.' };
            if (d.status !== 'open') return { ok: false, error: 'ההחלטה כבר אינה פתוחה.' };
            if (d.options.length < 2) return { ok: false, error: 'החלטה דורשת לפחות שתי אפשרויות. בלי אלטרנטיבה אין החלטה.' };
            if (!d.options.some(x => x.id === chosen)) return { ok: false, error: 'לא נבחרה אפשרות.' };
            if (str(rationale, 800).length < 15) return { ok: false, error: 'הנימוק קצר מדי (לפחות 15 תווים).' };
            if (!DATE_RE.test(reviewAt || '') || reviewAt <= localDate()) return { ok: false, error: 'תאריך הבדיקה בדיעבד חייב להיות עתידי.' };
            d.status = 'decided'; d.chosen = chosen; d.rationale = rationale; d.doubts = doubts; d.reviewAt = reviewAt; d.decidedAt = localDate();
            d.impactSnapshot = d.options.map(o => { const q = optionImpact(o); return { optionId: o.id, supports: q.supports, harms: q.harms, treatyCost: q.treatyCost, promiseCost: q.promiseCost, items: q.items }; });
            return decCol.save(d) ? { ok: true } : { ok: false, error: 'השמירה נכשלה.' };
        },
        revoke(id, reason) {
            const d = decCol.get(id); if (!d) return { ok: false, error: 'ההחלטה לא נמצאה.' };
            if (d.status !== 'decided') return { ok: false, error: 'אפשר לבטל רק החלטה שהוכרעה.' };
            if (d.reviewedAt) return { ok: false, error: 'החלטה שנבדקה בדיעבד אינה ניתנת לביטול.' };
            if (str(reason, 300).length < 10) return { ok: false, error: 'ביטול החלטה דורש נימוק (לפחות 10 תווים).' };
            d.status = 'revoked'; d.revokeReason = reason;
            return decCol.save(d) ? { ok: true } : { ok: false, error: 'השמירה נכשלה.' };
        },
        addAiNote(id, text, by) {
            const d = decCol.get(id); if (!d) return ERR('ההחלטה לא נמצאה.');
            if (d.status !== 'open') return ERR('אפשר לצרף ייעוץ רק להחלטה פתוחה.');
            text = str(text, 1800); if (text.length < 20) return ERR('התשובה קצרה מדי.');
            d.aiNotes = d.aiNotes.concat([{ at: localDate(), text, by: str(by, 40) }]).slice(-5);
            return decCol.save(d) ? { ok: true } : ERR('השמירה נכשלה.');
        },
        review(id, o) {
            const d = decCol.get(id); if (!d) return { ok: false, error: 'ההחלטה לא נמצאה.' };
            if (d.status !== 'decided') return { ok: false, error: 'אפשר לבדוק בדיעבד רק החלטה שהוכרעה.' };
            if (d.reviewedAt) return { ok: false, error: 'ההחלטה כבר נבדקה. בדיקה בדיעבד נעשית פעם אחת, כדי שלא ישוכתב.' };
            if (d.reviewAt > localDate()) return { ok: false, error: 'עוד לא הגיע מועד הבדיקה (' + d.reviewAt + ').' };
            o = base(o);
            if (str(o.outcome, 800).length < 10) return { ok: false, error: 'תאר מה קרה בפועל (לפחות 10 תווים).' };
            const oR = cleanRating(o.outcomeRating), pR = cleanRating(o.processRating);
            if (oR == null || pR == null) return { ok: false, error: 'יש לדרג גם את התוצאה וגם את איכות התהליך (1-5).' };
            d.outcome = o.outcome; d.outcomeRating = oR; d.processRating = pR; d.reviewedAt = localDate();
            return decCol.save(d) ? { ok: true } : { ok: false, error: 'השמירה נכשלה.' };
        }
    };

    // ---------- מחיר הפרה / השפעה של אפשרות ----------
    // אינדיקציה שקופה, לא המלצה: כמה הבטחות/אמנות פעילות האפשרות מקדמת או פוגעת בהן, וסכום "חומרת ההפרה" (1-3 לכל אמנה שנפגעת).
    // רק פריטים שעדיין רלוונטיים נספרים: אמנה בתוקף, או הבטחה שטרם בוצעה/נכשלה/הוסרה.
    function impactItem(i) {
        i = cleanImpact(i);
        if (i.kind === 'treaty') {
            const t = treatyCol.get(i.ref); if (!t) return { kind: 'treaty', effect: i.effect, label: '(אמנה שנמחקה)', missing: true, counts: false, level: 0, cost: '' };
            return { kind: 'treaty', effect: i.effect, label: t.party + ': ' + t.title, missing: false, counts: t.status === 'active', level: t.costLevel, cost: t.cost };
        }
        const p = promises.get(i.ref); if (!p) return { kind: 'promise', effect: i.effect, label: '(הבטחה שנמחקה)', missing: true, counts: false, level: 0, cost: '' };
        return { kind: 'promise', effect: i.effect, label: p.text, missing: false, counts: p.status === 'open' || p.status === 'progress', level: p.priority, cost: '' };
    }
    function optionImpact(opt) {
        const items = ((opt && opt.impacts) || []).map(impactItem), live = items.filter(x => x.counts);
        return { items, supports: live.filter(x => x.effect === 'supports').length, harms: live.filter(x => x.effect === 'harms').length,
            treatyCost: live.filter(x => x.effect === 'harms' && x.kind === 'treaty').reduce((n, x) => n + x.level, 0),
            promiseCost: live.filter(x => x.effect === 'harms' && x.kind === 'promise').reduce((n, x) => n + x.level, 0) };
    }

    // ---------- ציון חודשי ----------
    // 60% ביצוע הבטחות (משוקלל לפי עדיפות) • 25% עקביות יומית • 15% הערכה עצמית.
    // רכיב בלי מספיק נתונים לא נספר (והמשקלים מנורמלים). בלי רכיב אובייקטיבי אחד לפחות אין ציון כלל.
    // סוגיות ארוכות טווח (חצי שנתית/שנתית/עד תאריך): ציון קצב = אחוז משימות שבוצעו ביחס לחלק הזמן שחלף עד תאריך היעד. נדרשות 3 משימות לפחות.
    function issuesScore(mk) {
        const t = localDate(), endM = mk + '-' + pad(daysInMonth(mk)), asOf = t < endM ? t : endM; let sw = 0, sum = 0;
        issuesCol.all().filter(i => i.kind === 'issue' && i.horizon !== 'month' && (i.target || i.horizon === 'ongoing') && i.created <= asOf && i.status !== 'dropped' && (i.status !== 'resolved' || (i.resolvedAt && i.resolvedAt.slice(0, 7) >= mk))).forEach(i => {
            let v, conf = 1; if (i.status === 'resolved') v = !i.target || i.resolvedAt <= i.target ? 100 : 70;
            else if (i.horizon === 'ongoing') {   // קבועה: אין יעד ולכן אין "קצב". נמדדת לפי המשימות הרלוונטיות לחודש: שמועדן בחודש, שבוצעו בו, או שפתוחות ובאיחור
                const rel = issues.allTasks(i.id).filter(t => (t.due || t.created).slice(0, 7) === mk || (t.done && (t.doneAt || '').slice(0, 7) === mk) || (!t.done && t.due && t.due < asOf)); if (rel.length < 1) return; v = Math.round(rel.filter(t => t.done).length / rel.length * 100); conf = Math.min(1, rel.length / 3); }   // גם משימה אחת בחודש נספרת, במשקל יחסי (עד 3 משימות = משקל מלא)
            else { const p = issues.progress(i.id); if (p.n < 3 || dayDiff(asOf, i.created) < 14) return;   // סוגיה חדשה (פחות מ-14 יום) עדיין לא נמדדת: אחרת היא מקבלת 100 "בחינם" בתחילת הדרך
                const span = Math.max(1, dayDiff(i.target, i.created)), exp = Math.min(1, Math.max(0, dayDiff(asOf, i.created) / span));
                v = asOf >= i.target ? p.pct : exp <= 0.05 ? 100 : Math.min(100, Math.round(p.pct / (exp * 100) * 100)); }
            sw += i.severity * conf; sum += i.severity * conf * v; });
        // מבצעים ורפורמות: יחידה גבוהה מסוגיה. משקל = 2 × חשיבות (2/4/6) לעומת חומרת סוגיה (1/2/3). נמדדים לפי שלבים שבוצעו
        opsCol.all().filter(op => op.status !== 'dropped' && op.created <= asOf && (op.status !== 'done' || (op.doneAt && op.doneAt.slice(0, 7) >= mk))).forEach(op => {
            let v, conf = 1; const w0 = OPS_WEIGHT * op.importance;
            if (op.status === 'done') v = !op.target || op.doneAt <= op.target ? 100 : 70;
            else { const n = op.stages.length, pct = n ? op.stages.filter(s => s.done).length / n * 100 : 0, age = dayDiff(asOf, op.created); if (n < 2 || age < 14) return;
                if (op.target) { const span = Math.max(1, dayDiff(op.target, op.created)), exp = Math.min(1, Math.max(0, age / span)); v = asOf >= op.target ? Math.round(pct) : exp <= 0.05 ? 100 : Math.min(100, Math.round(pct / (exp * 100) * 100)); }
                else { v = Math.round(pct); conf = Math.min(1, age / 30); } }   // בלי יעד: האחוז שהושלם, ובמשקל עולה עם הגיל (30 יום = מלא)
            sw += w0 * conf; sum += w0 * conf * v; });
        return sw ? Math.round(sum / sw) : null;
    }
    // ---------- הישגי הממשלה (מעבר להבטחות ולסוגיות) ----------
    // הישג שלא היה בהבטחה או בסוגיה: יוזמה, הצלחה לא מתוכננת, טיפול במשבר, שיפור שהושג בפועל. נותן בונוס לציון החודשי:
    // קטן 1, בינוני 2.5, גדול 4 נקודות, תקרה חודשית 8 נקודות, ולא יותר משלושה הישגים נספרים בשבוע. נדרש תיאור של 15 תווים לפחות ותיעוד "מה השגתי בפועל".
    // הבונוס מתווסף לציון הבסיס (עד 100) ומוצג בנפרד, כדי שיהיה שקוף מה ציון הבסיס ומה הבונוס.
    const WIN_KINDS = { beyond: 'מעבר להבטחה (עשיתי יותר ממה שהבטחתי)', unplanned: 'הצלחה לא מתוכננת (הזדמנות שנוצלה)', crisis: 'טיפול במשבר או בעיה שלא הייתה בסוגיות', initiative: 'יוזמה חדשה שהשפיעה בפועל' }, WIN_PTS = { 1: 1, 2: 2.5, 3: 4 }, WIN_CAP = 8, WIN_WEEK = 3;
    const winsCol = collection('wins', p => { const o = base(p), k = WIN_KINDS[o.kind] ? o.kind : 'beyond', sz = [1, 2, 3].includes(Number(o.size)) ? Number(o.size) : 1; return { id: str(o.id, 40) || uid(), text: str(o.text, 200), kind: k, size: sz, date: dateOr(o.date, localDate()), pid: str(o.pid, 40), proof: str(o.proof, 300), promiseId: str(o.promiseId, 40), issueId: str(o.issueId, 40), created: dateOr(o.created, localDate()) }; });
    const weekKey = d => { const t = new Date(d + 'T12:00:00Z'), day = (t.getUTCDay() + 6) % 7; t.setUTCDate(t.getUTCDate() - day); return t.toISOString().slice(0, 10); };
    function winsBonus(mk) {
        const l = winsCol.all().filter(w => w.date.slice(0, 7) === mk).sort((a, b) => a.date.localeCompare(b.date) || a.created.localeCompare(b.created)), wk = {}; let pts = 0, counted = 0, skipped = 0;
        l.forEach(w => { const k = weekKey(w.date); wk[k] = (wk[k] || 0) + 1; if (wk[k] > WIN_WEEK) { skipped++; return; } pts += WIN_PTS[w.size]; counted++; });
        return { pts: Math.min(WIN_CAP, Math.round(pts * 10) / 10), raw: pts, n: l.length, counted, skipped, capped: pts > WIN_CAP, cap: WIN_CAP };
    }
    const wins = {
        KINDS: WIN_KINDS, PTS: WIN_PTS, CAP: WIN_CAP, WEEK: WIN_WEEK, all: () => winsCol.all().sort((a, b) => b.date.localeCompare(a.date)), get: winsCol.get, bonus: winsBonus,
        add(o) { o = base(o); const text = str(o.text, 200), proof = str(o.proof, 300); if (text.length < 15) return ERR0('תאר את ההישג (לפחות 15 תווים).'); if (proof.length < 15) return ERR0('כתוב מה בפועל הושג ואיך אפשר לראות את זה (לפחות 15 תווים). בלי זה אין בונוס.'); if (!WIN_KINDS[o.kind]) return ERR0('בחר סוג הישג.'); if (![1, 2, 3].includes(Number(o.size))) return ERR0('בחר גודל.'); if (dateOr(o.date, '') > localDate()) return ERR0('אי אפשר לרשום הישג עתידי.'); const r = winsCol.save(Object.assign({}, o, { text, proof })); return r ? { ok: true, win: r } : ERR0('השמירה נכשלה.'); },
        remove: id => winsCol.remove(id)
    };
    // ביצוע משימות עם יעד בחודש (v0.27): משימה שבוצעה בזמן = 1, באיחור = 1 פחות 0.1 לכל יום איחור (לא פחות מ-0.5), משימה שלא בוצעה ועבר מועדה = 0, ומשימה שפג תוקפה ולא בוצעה = 0 (החמצה). משימות פתוחות שמועדן לא עבר לא נספרות. מינימום 4 משימות מוכרעות. משימה בהבטחה נספרת גם בהתקדמות ההבטחה (כפל מכוון: ביצוע הוא הדבר עצמו).
    // v0.29: משימות שמקושרות להבטחה לא נספרות כאן (הן כבר משפיעות דרך התקדמות ההבטחה) - מונע ספירה כפולה
    function tasksScore(mk) {
        const td = localDate(); let sum = 0, n = 0, missed = 0, expired = 0, late = 0;
        tasksCol.all().filter(t => !t.cancelled && t.due && t.due.slice(0, 7) === mk && !(t.promiseIds && t.promiseIds.length)).forEach(t => {
            if (t.done) { const dl = t.doneAt && t.doneAt > t.due ? Math.round((new Date(t.doneAt + 'T12:00:00Z') - new Date(t.due + 'T12:00:00Z')) / 864e5) : 0; sum += dl > 0 ? Math.max(.5, 1 - .1 * dl) : 1; n++; if (dl > 0) late++; }
            else if (t.expired) { n++; missed++; expired++; }
            else if (t.due < td) { n++; missed++; }
        });
        return n >= MIN_TASKS ? { v: Math.round(sum / n * 100), n, missed, expired, late, scale: Math.min(1, n / FULL_TASKS) } : null;
    }
    // עמידה בתכנון השבועי (v0.27): דקות בלוקים שהסתיימו וכוסו ביומן הזמן. מינימום 300 דקות מתוכננות שהסתיימו בחודש.
    function planScore(mk) {
        try { let planned = 0, covered = 0; const seen = new Set(); let d = mk + '-01'; const end = mk + '-' + pad(daysInMonth(mk));
            for (let i = 0; i < 6; i++, d = addDays(d, 7)) { const ws = plan.weekStart(d); if (seen.has(ws) || ws > end) continue; seen.add(ws); plan.compare(ws).blocks.filter(b => b.date.slice(0, 7) === mk && b.state && b.state !== 'future').forEach(b => { planned += b.mins; covered += b.covered || 0; }); }
            return planned >= MIN_PLAN_MINS ? { v: Math.round(covered / planned * 100), planned, covered, scale: Math.min(1, planned / FULL_PLAN_MINS) } : null; } catch (e) { return null; }
    }
    function score(mk) {
        const all = promises.all().filter(p => p.month === mk), active = all.filter(p => p.status !== 'dropped');
        const PW = { 1: 1, 2: 2, 3: 3 };
        let tw = 0, sum = 0;
        // ספירה לפי תאריך השלמה: הבטחה שהושלמה אחרי סוף החודש שלה לא נחשבת כהושלמה בחודש הזה (0 עד שהושלמה),
        // וגם נספרת כהישג מלא בחודש שבו הושלמה בפועל (ראו lateDone למטה). הערה: אין היסטוריית התקדמות לפי תאריך, לכן "לא הושלמה" = 0 ולא האחוז שהיה אז.
        active.forEach(p => { const w = PW[p.priority] || 2, later = p.status === 'done' && p.doneAt && p.doneAt.slice(0, 7) > mk; tw += w; sum += w * (later ? 0 : p.status === 'done' ? 100 : p.status === 'failed' ? 0 : p.progress); });
        const lateDone = promises.all().filter(p => p.month < mk && p.status === 'done' && p.doneAt && p.doneAt.slice(0, 7) === mk);
        const lateOk = active.length >= MIN_PROMISES && tw;
        if (lateOk) lateDone.forEach(p => { const w = PW[p.priority] || 2; tw += w; sum += w * 100; });
        const pr = active.length >= MIN_PROMISES && tw ? sum / tw : null;
        const n = daysInMonth(mk), t = localDate();
        let planned = 0, doneN = 0, days = 0, ratio = 0;
        for (let d = 1; d <= n; d++) {
            const ds = mk + '-' + pad(d); if (ds > t) break;
            const l = dayItems(ds); if (!l.length) continue;
            const dn = l.filter(x => x.done).length; days++; planned += l.length; doneN += dn; ratio += dn / l.length;
        }
        const dl = days >= MIN_DAILY_DAYS ? ratio / days * 100 : null;
        const rv = review.get(mk), self = rv.selfScore;
        const iv = issuesScore(mk), lv = learnScore(mk), tv = tasksScore(mk), pv = planScore(mk), k = (100 - (iv != null ? ISSUES_SHARE : 0) - (lv != null ? LEARN_SHARE : 0) - (tv ? TASKS_SHARE * tv.scale : 0) - (pv ? PLAN_SHARE * pv.scale : 0)) / 100;
        const nominal = [{ id: 'promises', w: W.promises * k, v: pr }, { id: 'daily', w: W.daily * k, v: dl }, { id: 'self', w: W.self * k, v: self }, { id: 'issues', w: iv != null ? ISSUES_SHARE : 0, v: iv }].concat(lv != null ? [{ id: 'learn', w: LEARN_SHARE, v: lv }] : []).concat(tv ? [{ id: 'tasks', w: TASKS_SHARE * tv.scale, v: tv.v }] : []).concat(pv ? [{ id: 'plan', w: PLAN_SHARE * pv.scale, v: pv.v }] : []);
        const have = nominal.filter(p => p.v != null), tW = have.reduce((a, p) => a + p.w, 0);   // רכיב חסר מוסר והמשקלים מנורמלים מחדש ל-100
        const parts = nominal.map(p => ({ id: p.id, v: p.v, w: p.v != null && tW ? Math.round(p.w / tW * 100) : (p.id === 'issues' ? ISSUES_SHARE : Math.round(p.w)) }));
        const baseTotal = have.some(p => p.id !== 'self') && tW ? Math.round(have.reduce((a, p) => a + p.w * p.v, 0) / tW) : null, wb = winsBonus(mk), la = langAdj(mk), ta = trainAdj(mk), total = baseTotal != null ? Math.max(0, Math.min(100, Math.round(baseTotal + wb.pts + la.pts + ta.pts))) : null;
        return { total, baseTotal, langAdj: la, trainAdj: ta, bonus: baseTotal != null ? Math.min(wb.pts, 100 - baseTotal) : 0, wins: wb, parts, tasksInfo: tv, planInfo: pv, promisesN: active.length, lateDoneN: lateOk ? lateDone.length : 0, droppedN: all.length - active.length, allN: all.length, doneN: active.filter(p => p.status === 'done').length, dailyDays: days, dailyPlanned: planned, dailyDone: doneN, min: { promises: MIN_PROMISES, daily: MIN_DAILY_DAYS } };
    }

    // ---------- נעילה (שער סיסמה בצד הלקוח בלבד: אינו הצפנה) ----------
    const ss = { get: k => { try { return sessionStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { sessionStorage.setItem(k, v); } catch (e) {} }, del: k => { try { sessionStorage.removeItem(k); } catch (e) {} } };
    const lock = {
        isSet: () => !!rd('lock', null),
        supported: () => !!(window.crypto && window.crypto.subtle),
        async hash(pin, salt) { const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(salt + ':' + pin)); return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join(''); },
        async set(pin) { if (!lock.supported()) return false; const salt = uid(); const ok = wr('lock', { salt, h: await lock.hash(pin, salt) }); if (ok) ss.set('gov_unlocked', '1'); return ok; },
        async check(pin) { const l = rd('lock', null); if (!l || !l.salt) return true; const ok = (await lock.hash(pin, l.salt)) === l.h; if (ok) ss.set('gov_unlocked', '1'); return ok; },
        unlocked: () => !rd('lock', null) || ss.get('gov_unlocked') === '1',
        remove() { del('lock'); ss.del('gov_unlocked'); },
        lockNow() { const V = window.GOV_VAULT; (V ? V.lock() : Promise.resolve()).then(() => { ss.del('gov_unlocked'); location.reload(); }); }
    };

    // ---------- משימות (מקושרות להבטחה ו/או סוגיה; התקדמות ההבטחה נגזרת מהן) ----------
    const tasksCol = collection('tasks', p => { const o = base(p), ids = idList([o.promiseId].concat(Array.isArray(o.promiseIds) ? o.promiseIds : []), 8), created = dateOr(o.created, localDate()), mode = o.mode === 'by' ? 'by' : 'on';
        return { id: str(o.id, 40) || uid(), text: str(o.text, 200), promiseId: ids[0] || '', promiseIds: ids, issueId: str(o.issueId, 40), pid: str(o.pid, 40),
            due: dateOr(o.due, ''), time: timeOr(o.time, ''), mode: mode === 'by' && dateOr(o.due, '') ? 'by' : 'on', from: dateOr(o.from, created),   // mode 'by': פתוחה לביצוע בכל יום בטווח from..due עד שתבוצע
            treatyId: str(o.treatyId, 40), pidAuto: o.pidAuto === true, done: o.done === true, doneAt: dateOr(o.doneAt, ''), created,
            cancelled: o.cancelled === true, cancelledAt: dateOr(o.cancelledAt, ''), cancelReason: str(o.cancelReason, 300), cancelRef: str(o.cancelRef, 60),
            expired: o.expired === true, expiredAt: dateOr(o.expiredAt, ''), expiredNote: str(o.expiredNote, 300), expiredState: o.expiredState === 'done' ? 'done' : (o.expired === true ? 'notdone' : '') }; });
    const liveTasks = () => tasksCol.all().filter(t => !t.cancelled && !(t.expired && !t.done));   // פגה תוקף ולא בוצעה: סגורה, לא פתוחה ולא באיחור
    // שיוך משימה למשרדים (תיקים): התיק של המשימה עצמה, תיקי כל ההבטחות שהיא מקושרת אליהן, תיק הסוגיה ותיק האמנה. משימה בכמה תיקים נרשמת בכולם.
    const taskPids = t => { const set = new Set(); if (t.pid) set.add(t.pid); (t.promiseIds || []).forEach(id => { const p = promises.get(id); if (p && p.pid) set.add(p.pid); }); if (t.issueId) { const i = issuesCol.get(t.issueId); if (i && i.pid) set.add(i.pid); } if (t.treatyId) { const tr = treatyCol.get(t.treatyId); if (tr && tr.pid) set.add(tr.pid); } return Array.from(set); };
    function cancelOrphans(o, reason, dry) {   // מסמן כמבוטלות (לא מוחק) משימות פתוחות שנשארו בלי שיוך פעיל אחרי ביטול סוגיה/הבטחה
        let n = 0; const gone = o.promiseIds || [], would = [];
        tasksCol.all().forEach(t => {
            if (t.done || t.cancelled) return;
            if (!((o.issueId && t.issueId === o.issueId) || t.promiseIds.some(p => gone.includes(p)))) return;
            const keepP = t.promiseIds.some(pid => { const p = promises.get(pid); return p && p.status !== 'dropped' && !gone.includes(pid); });
            const is = t.issueId && t.issueId !== o.issueId ? issuesCol.get(t.issueId) : null, keepI = !!(is && ['open', 'handling'].includes(is.status));
            if (keepP || keepI) return; if (dry) { would.push(t); return; } t.cancelled = true; t.cancelledAt = localDate(); t.cancelReason = str(reason, 300); t.cancelRef = o.issueId ? 'issue:' + o.issueId : 'promise:' + (gone[0] || ''); tasksCol.save(t); n++;
        }); return dry ? would : n;
    }
    function syncPromise(id) {   // התקדמות = אחוז משימות שבוצעו. לא נוגע בהבטחה שהוכרעה (בוצעה/נכשלה/הוסרה) או בחודש שנסגר.
        const p = id && promises.get(id); if (!p || ['done', 'failed', 'dropped', 'expired'].includes(p.status) || review.isClosed(p.month)) return;
        const ts = tasksCol.all().filter(t => !t.cancelled && t.promiseIds.includes(id)), cs = critStatus(p); if (!ts.length && !cs) return;
        const pr = ts.length ? Math.round(ts.filter(t => t.done).length / ts.length * 100) : cs.pct, st = pr > 0 ? 'progress' : 'open';   // משימות קודמות לקריטריון
        if (p.progress !== pr || p.status !== st) { p.progress = pr; p.status = st; promises.save(p); }
    }
    promises.logCrit = function (id, value, date) {
        const p = promises.get(id), td = localDate(); date = date || td; if (!p) return ERR0('ההבטחה לא נמצאה.'); if (review.isClosed(p.month)) return ERR0('החודש נסגר.');
        if (['done', 'failed', 'dropped', 'expired'].includes(p.status)) return ERR0('ההבטחה כבר הוכרעה.'); if (p.crit.type === 'none') return ERR0('להבטחה אין קריטריון הצלחה.');
        if (!DATE_RE.test(date) || date > td || date.slice(0, 7) !== p.month) return ERR0('תאריך לא חוקי.');
        const v = p.crit.type === 'recurring' ? 1 : clampInt(value, 1, 100000, 0); if (!v) return ERR0('הזן כמות חיובית.');
        if (p.crit.type === 'recurring' && p.crit.log.some(x => x.at === date)) return ERR0('כבר סומן ביצוע בתאריך הזה.');
        p.crit.log = p.crit.log.concat([{ at: date, value: v }]); promises.save(p); syncPromise(id); return { ok: true };
    };
    // מעקב אוטומטי (v0.60.46): החלפת רשומות הביצוע האוטומטיות של הבטחה (auto:true), בלי לגעת ברשומות ידניות. entries: [{at,value}]
    promises.setAuto = function (id, entries) {
        const p = promises.get(id), td = localDate(); if (!p || p.crit.type !== 'count' || review.isClosed(p.month) || ['done', 'failed', 'dropped', 'expired'].includes(p.status)) return false;
        const keep = p.crit.log.filter(x => !x.auto), add = (entries || []).filter(e => DATE_RE.test(e.at) && e.at <= td && e.at.slice(0, 7) === p.month && e.value >= 1).map(e => ({ at: e.at, value: Math.min(100000, Math.round(e.value)), auto: true }));
        const a = JSON.stringify(p.crit.log.filter(x => x.auto)), b = JSON.stringify(add); if (a === b) return true; p.crit.log = keep.concat(add); promises.save(p); syncPromise(id); return true;
    };
    // פקיעת תוקף של הבטחה: נסגרת על אחוז הביצוע שהיה בעת ההכרזה (לא 100%), משימותיה הפתוחות נסגרות כפגות תוקף ונשארות מוצגות בה, והיא נשמרת בהיסטוריה
    promises.expire = function (id, note) {
        const p = promises.get(id); if (!p) return ERR0('ההבטחה לא נמצאה.'); if (review.isClosed(p.month)) return ERR0('החודש נסגר.'); if (['done', 'failed', 'dropped', 'expired'].includes(p.status)) return ERR0('ההבטחה כבר הוכרעה.');
        const pct = p.progress, open = tasksCol.all().filter(t => !t.done && !t.cancelled && !t.expired && t.promiseIds.includes(id)).map(t => t.id);
        p.status = 'expired'; p.progress = pct; p.expiredAt = localDate(); p.expiredNote = str(note, 300); if (!promises.save(p)) return ERR0('השמירה נכשלה.');
        let n = 0; open.forEach(tid => { const t = tasksCol.get(tid); if (!t) return; t.expired = true; t.expiredAt = p.expiredAt; t.expiredNote = str('פגה תוקף יחד עם ההבטחה' + (note ? ': ' + note : ''), 300); t.expiredState = 'notdone'; tasksCol.save(t); n++; });
        return { ok: true, pct, closedTasks: n };
    };
    promises.dropEffects = function (id) { const p = promises.get(id); return { tasks: p ? cancelOrphans({ promiseIds: [id] }, '', true) : [] }; };
    promises.drop = function (id, reason, cat) {   // הסרה בנימוק (לא מחיקה): סיבה + 40 תווים לפחות; נשמרת בהיסטוריה ומקבלת הערכה בדיעבד
        const p = promises.get(id); if (!p) return ERR0('ההבטחה לא נמצאה.'); if (p.status === 'dropped') return ERR0('ההבטחה כבר הוסרה.'); if (review.isClosed(p.month)) return ERR0('החודש נסגר.');
        if (!DROP_CATS[cat]) return ERR0('בחר סיבת הסרה.'); reason = str(reason, 400); if (reason.length < DROP_MIN) return ERR0('הסרה דורשת נימוק של לפחות ' + DROP_MIN + ' תווים.');
        p.status = 'dropped'; p.dropReason = reason; p.dropCat = cat; p.droppedAt = localDate(); if (!promises.save(p)) return ERR0('השמירה נכשלה.');
        return { ok: true, tasks: cancelOrphans({ promiseIds: [id] }, 'בוטלה עם ההבטחה "' + p.text + '"') };
    };
    promises.restore = function (id, note) {
        const p = promises.get(id); if (!p || p.status !== 'dropped') return ERR0('אפשר לשחזר רק הבטחה שהוסרה.'); if (p.dropIssueId) return ERR0('הבטחה זו בוטלה אוטומטית עם סוגיה. שחזר את הסוגיה (היא תחזיר גם אותה).'); if (review.isClosed(p.month)) return ERR0('החודש נסגר.');
        note = str(note, 600); if (note.length < 20) return ERR0('שחזור דורש נימוק (לפחות 20 תווים).');
        p.restores = p.restores.concat([{ at: localDate(), note: note + ' (הוסרה ב-' + p.droppedAt + ': ' + p.dropReason + ')' }]); p.status = 'open'; p.dropReason = ''; p.dropCat = ''; p.droppedAt = ''; if (!promises.save(p)) return ERR0('השמירה נכשלה.');
        let nt = 0; tasksCol.all().filter(t => t.cancelled && t.cancelRef === 'promise:' + id).forEach(t => { t.cancelled = false; t.cancelledAt = ''; t.cancelReason = ''; t.cancelRef = ''; tasksCol.save(t); nt++; });
        syncPromise(id); return { ok: true, tasks: nt };
    };
    promises.review = function (id, o) { const p = promises.get(id); if (p && p.dropIssueId) return ERR0('הבטחה זו בוטלה אוטומטית עם סוגיה. ההערכה נעשית בדף הסוגיה.'); return addReview(p, promises, o); };   // מותר גם בחודש סגור: זו הערכה בדיעבד, לא שינוי בהבטחה
    promises.undoCrit = function (id) { const p = promises.get(id); if (!p || review.isClosed(p.month) || ['done', 'failed', 'dropped', 'expired'].includes(p.status) || !p.crit.log.length) return false; p.crit.log = p.crit.log.slice(0, -1); promises.save(p); syncPromise(id); return true; };
    const syncAll = (...lists) => [...new Set([].concat(...lists))].forEach(syncPromise);
    const tasks = {
        all: liveTasks, get: tasksCol.get, cancelled: () => tasksCol.all().filter(t => t.cancelled),
        // סגירה בלי השלמה, עם נימוק: המשימה נשמרת בהיסטוריה כ"בוטלה", לא נספרת כביצוע ולא כהחמצה (רק משימה שבוצעה נספרת)
        closeNoCompletion(id, reason) { const t = tasksCol.get(id); if (!t || t.done || t.cancelled) return ERR0('אפשר לסגור ללא השלמה רק משימה פתוחה.'); reason = str(reason, 300); if (reason.length < 10) return ERR0('סגירה ללא השלמה דורשת נימוק של 10 תווים לפחות.'); t.cancelled = true; t.cancelledAt = localDate(); t.cancelReason = reason; t.cancelRef = 'manual'; return tasksCol.save(t) ? { ok: true } : ERR0('השמירה נכשלה.'); },
        // הכרזת פקיעת תוקף: המשימה נסגרת לפי מצבה בעת ההכרזה. בוצעה: נשארת "בוצעה" ונספרת. לא בוצעה: נסגרת כ"פגה תוקף, לא בוצעה", לא באיחור ולא נספרת כביצוע. נשמרת בהיסטוריה. בלי נימוק חובה (לפעמים פשוט יש כאלה).
        expire(id, note) { const t = tasksCol.get(id); if (!t || t.cancelled || t.expired) return ERR0('המשימה כבר סגורה.'); t.expired = true; t.expiredAt = localDate(); t.expiredNote = str(note, 300); t.expiredState = t.done ? 'done' : 'notdone'; const c = tasksCol.save(t); syncAll(t.promiseIds); return c ? { ok: true, state: t.expiredState } : ERR0('השמירה נכשלה.'); },
        expireMany(ids, note) { let done = 0, notdone = 0; (ids || []).forEach(id => { const r = tasks.expire(id, note); if (r.ok) { if (r.state === 'done') done++; else notdone++; } }); return { ok: true, done, notdone }; },
        expiredList: () => tasksCol.all().filter(t => t.expired),
        // סוגיה או הבטחה שבוטלו בנימוק לא משאירות משימות פתוחות יתומות: משימה פתוחה שכל השיוכים שלה בוטלו נסגרת אוטומטית בלי השלמה, עם הנימוק של הביטול. מופעל בטעינה ובסגירת סוגיה. משימה שיש לה שיוך פעיל נשארת
        sweepOrphans() {
            let n = 0; tasksCol.all().forEach(t => {
                if (t.done || t.cancelled) return; const ps = (t.promiseIds || []).map(id => promises.get(id)).filter(Boolean), is = t.issueId ? issuesCol.get(t.issueId) : null; if (!ps.length && !is) return;
                if (ps.some(p => p.status !== 'dropped') || (is && is.status !== 'dropped')) return;
                const dp = ps[0], src = is || dp, why = is ? 'הסוגיה "' + is.title + '"' : 'ההבטחה "' + dp.text + '"', rs = (src.dropReason || '').slice(0, 140);
                t.cancelled = true; t.cancelledAt = localDate(); t.cancelReason = str('נסגרה בלי השלמה: ' + why + ' בוטלה בנימוק' + (rs ? ': ' + rs : '') + '.', 300); t.cancelRef = (is ? 'issue:' + is.id : 'promise:' + dp.id); tasksCol.save(t); n++;
            }); return n;
        },
        save(item) {
            const ex = item && item.id ? tasksCol.get(item.id) : null, o = Object.assign({}, item);
            if (o.mode === 'by') { if (!DATE_RE.test(o.due || '')) return null; const from = DATE_RE.test(o.from || '') ? o.from : ((ex && ex.from) || localDate()); if (from > o.due) return null; o.from = from; }
            if (ex && (ex.cancelled || ex.expired)) return null;   // משימה מבוטלת או שפג תוקפה נעולה
            if (ex && o.pid && o.pid !== ex.pid) o.pidAuto = false;
            const c = tasksCol.save(o); if (c) syncAll(c.promiseIds, ex ? ex.promiseIds : []); return c;
        },
        // משימות ללא שום שיוך למשרד (בהחלטת המשתמש לא משויכות אוטומטית: הוא מתבקש לשייך). v0.28
        unassigned: () => tasksCol.all().filter(t => !t.cancelled && !t.done && !(t.expired && !t.done) && !taskPids(t).length),
        assign(id, pid) { const t = tasksCol.get(id); if (!t || t.cancelled || t.expired) return ERR0('המשימה לא זמינה לשינוי.'); if (!portfolios.get(pid)) return ERR0('תיק לא קיים.'); t.pid = pid; t.pidAuto = false; return tasksCol.save(t) ? { ok: true } : ERR0('השמירה נכשלה.'); },
        // ביטול שיוך אוטומטי של v0.27: משימות ששויכו אוטומטית חוזרות להיות ממתינות לשיוך
        revertAuto() { let n = 0; tasksCol.all().forEach(t => { if (t.pidAuto) { t.pid = ''; t.pidAuto = false; tasksCol.save(t); n++; } }); return n; },
        remove(id) { const t = tasksCol.get(id), r = tasksCol.remove(id); if (t) syncAll(t.promiseIds); return r; },
        toggle(id) { const t = tasksCol.get(id); if (!t || t.cancelled || t.expired) return null; t.done = !t.done; t.doneAt = t.done ? localDate() : ''; const c = tasksCol.save(t); syncAll(t.promiseIds); return c; },
        link(id, promiseId, on) { const t = tasksCol.get(id); if (!t || t.cancelled || !promises.get(promiseId)) return false; const ids = on ? t.promiseIds.concat([promiseId]) : t.promiseIds.filter(v => v !== promiseId); t.promiseIds = ids; const c = tasksCol.save(t); syncAll([promiseId], t.promiseIds); return !!c; },
        forPromise: id => liveTasks().filter(t => t.promiseIds.includes(id)),
        closedForPromise: id => tasksCol.all().filter(t => t.expired && !t.done && !t.cancelled && t.promiseIds.includes(id)),   // נסגרו ללא השלמה (פג תוקף): ממשיכות להופיע בהבטחה, ונספרות בביצוע כלא בוצעו
        forIssue: id => liveTasks().filter(t => t.issueId === id),
        pids: taskPids,
        forPortfolio: pid => liveTasks().filter(t => taskPids(t).includes(pid))
    };

    // ---------- רשימה צדדית (רצונות לזמן הפנוי): סרטים, טיולים, מקומות... מחוץ לסדר העדיפויות. לא נכנסת לציון, לא מתערבבת עם משימות; כשמבצעים - מופיעה ברשימה נפרדת ב"פעולות היום" ----------
    const wishCol = collection('wish', p => { const o = base(p); return { id: str(o.id, 40) || uid(), cat: str(o.cat, 40) || 'כללי', text: str(o.text, 200), note: str(o.note, 300), done: o.done === true, doneAt: dateOr(o.doneAt, ''), created: dateOr(o.created, localDate()) }; });
    const wish = {
        all: wishCol.all, get: wishCol.get, remove: wishCol.remove,
        cats: () => [...new Set(wishCol.all().map(w => w.cat))].sort((a, b) => a.localeCompare(b, 'he')),
        save(item) { const o = base(item); if (str(o.text, 200).length < 2) return null; return wishCol.save(o); },
        toggle(id) { const w = wishCol.get(id); if (!w) return null; w.done = !w.done; w.doneAt = w.done ? localDate() : ''; return wishCol.save(w); },
        doneOn: d => wishCol.all().filter(w => w.done && w.doneAt === d)
    };
    promises.carry = function (id, toMonth) {   // גלגול: ההבטחה ממשיכה עם הספירה שהצטברה (base) ומוסיפה ספירה של החודש החדש; משימות פתוחות וסוגיות מקושרות עוברות איתה
        const p = promises.get(id); if (!p || !MONTH_RE.test(toMonth || '')) return null; const cs = critStatus(p), c = p.crit;
        const nc = c.type === 'count' ? { type: 'count', target: c.target, unit: c.unit, every: c.every, base: cs.total, log: [] } : c.type === 'recurring' ? { type: 'recurring', target: c.target, unit: c.unit, every: c.every, base: 0, prevLast: cs.last || c.prevLast || '', log: [] } : null;
        const n = promises.save({ month: toMonth, text: p.text, pid: p.pid, priority: p.priority, measure: p.measure, why: p.why, carried: true, crit: nc || undefined }); if (!n) return null;
        liveTasks().filter(t => !t.done && t.promiseIds.includes(id)).forEach(t => { t.promiseId = n.id; t.promiseIds = [n.id].concat(t.promiseIds); tasksCol.save(t); });
        issuesCol.all().filter(i => ['open', 'handling'].includes(i.status) && i.promiseIds.includes(id)).forEach(i => { i.promiseIds = i.promiseIds.concat([n.id]); issuesCol.save(i); });
        syncPromise(n.id); return n;
    };
    // ---------- שגרות (משימות בסיס): עוברות בירושה מממשלה לממשלה; שינוי בתדירות יוצר גרסה חדשה מהיום ----------
    // תדירות: weekdays = ימים קבועים בשבוע • interval = כל N ימים/שבועות מתאריך עוגן (שבועיים, שלושה שבועות...) • monthly = כל N חודשים ביום קבוע בחודש (נחתך לסוף חודש קצר)
    const REC_KINDS = { weekdays: 'ימים קבועים בשבוע', interval: 'כל N ימים / שבועות', monthly: 'כל N חודשים ביום קבוע' };
    const monthsBetween = (a, b) => (Number(b.slice(0, 4)) - Number(a.slice(0, 4))) * 12 + Number(b.slice(5, 7)) - Number(a.slice(5, 7));
    const cleanRec = (v, since) => { const o = base(v), kind = REC_KINDS[o.kind] ? o.kind : 'weekdays'; return { kind, n: clampInt(o.n, 1, kind === 'monthly' ? 12 : 90, 1), unit: o.unit === 'week' ? 'week' : 'day', dom: clampInt(o.dom, 1, 31, 1), anchor: dateOr(o.anchor, since) }; };
    const cleanRlog = v => (Array.isArray(v) ? v : []).slice(-60).map(x => { const o = base(x); return { at: dateOr(o.at, localDate()), text: str(o.text, 200) }; }).filter(x => x.text);
    const routinesCol = collection('routines', p => { const o = base(p), since = dateOr(o.since, localDate()); return { id: str(o.id, 40) || uid(), text: str(o.text, 200), pid: str(o.pid, 40), days: cleanDays(o.days), time: timeOr(o.time, ''), treatyId: str(o.treatyId, 40),
        rec: cleanRec(o.rec, since), since, endedAt: dateOr(o.endedAt, ''), log: cleanRlog(o.log) }; });
    const dayLbl = d => d.length === 7 ? 'כל יום' : d.length ? 'ימים ' + d.map(x => DOW[x]).join('׳, ') + '׳' : 'ללא ימים';
    const nWord = (n, one, two, many) => n === 1 ? one : n === 2 ? two : n + ' ' + many;
    function recLabel(r) {
        const c = r.rec;
        if (c.kind === 'interval') { if (c.unit === 'day' && c.n === 1) return 'כל יום'; return 'כל ' + (c.unit === 'week' ? nWord(c.n, 'שבוע', 'שבועיים', 'שבועות') : nWord(c.n, 'יום', 'יומיים', 'ימים')) + ' (החל מ-' + c.anchor + ')'; }
        if (c.kind === 'monthly') return 'כל ' + nWord(c.n, 'חודש', 'חודשיים', 'חודשים') + ' ביום ' + c.dom + ' בחודש' + (c.n > 1 ? ' (החל מ-' + c.anchor.slice(0, 7) + ')' : '');
        return dayLbl(r.days);
    }
    function recOn(r, ds) {   // האם השגרה אמורה להתקיים בתאריך הזה (לפי התדירות בלבד)
        const c = r.rec;
        if (c.kind === 'weekdays') return r.days.includes(dowOf(ds));
        if (ds < c.anchor) return false;
        if (c.kind === 'interval') { const step = c.n * (c.unit === 'week' ? 7 : 1); return dayDiff(ds, c.anchor) % step === 0; }
        const m = monthsBetween(c.anchor, ds); return m >= 0 && m % c.n === 0 && Number(ds.slice(8)) === Math.min(c.dom, daysInMonth(ds.slice(0, 7)));
    }
    const recSig = (rec, days) => JSON.stringify([rec.kind, rec.n, rec.unit, rec.dom, rec.anchor, rec.kind === 'weekdays' ? days : []]);
    const routines = {
        all: routinesCol.all, get: routinesCol.get, dayLabel: dayLbl, recLabel, recOn, REC_KINDS,
        active: () => routinesCol.all().filter(r => !r.endedAt),
        nextDue(r, from) { from = from || localDate(); for (let i = 0; i < 800; i++) { const d = addDays(from, i); if (r.endedAt && d > r.endedAt) return ''; if (d >= r.since && recOn(r, d)) return d; } return ''; },
        save(item) {
            const c = base(item), ex = c.id ? routinesCol.get(c.id) : null, days = cleanDays(c.days), text = str(c.text, 200), td = localDate();
            const rec = c.rec ? cleanRec(c.rec, td) : cleanRec({ kind: 'weekdays' }, td);
            if (text.length < 2 || (rec.kind === 'weekdays' && !days.length)) return null;
            const mk = { text, pid: c.pid, days: rec.kind === 'weekdays' ? days : [], time: c.time, rec };
            if (!ex) return routinesCol.save(Object.assign(mk, { treatyId: c.treatyId, since: td, log: [{ at: td, text: 'נקבעה שגרה: ' + recLabel(mk) + (timeOr(c.time, '') ? ' בשעה ' + c.time : '') }] }));
            if (ex.endedAt) return null;
            if (recSig(ex.rec, ex.days) !== recSig(rec, mk.days) && ex.since < td) {   // היסטוריה לא משוכתבת: הגרסה הישנה מסתיימת אתמול, וגרסה חדשה מתחילה היום
                ex.endedAt = addDays(td, -1); ex.log = ex.log.concat([{ at: td, text: 'הוחלפה בגרסה חדשה: ' + recLabel(mk) }]); routinesCol.save(ex);
                return routinesCol.save(Object.assign(mk, { treatyId: ex.treatyId, since: td, log: [{ at: td, text: 'המשך השגרה "' + ex.text + '": ' + recLabel(mk) }] }));
            }
            const ch = []; if (ex.text !== text) ch.push('הנוסח'); if (ex.pid !== str(c.pid, 40)) ch.push('התיק'); if (recSig(ex.rec, ex.days) !== recSig(rec, mk.days)) ch.push('התדירות'); if (ex.time !== timeOr(c.time, '')) ch.push('השעה');
            return routinesCol.save(Object.assign({}, ex, mk, { log: ch.length ? ex.log.concat([{ at: td, text: 'עודכנו: ' + ch.join(', ') }]) : ex.log }));
        },
        stop(id, reason) { const r = routinesCol.get(id); reason = str(reason, 200); if (!r || r.endedAt || reason.length < 5) return false; r.endedAt = localDate(); r.log = r.log.concat([{ at: localDate(), text: 'הופסקה: ' + reason }]); return !!routinesCol.save(r); },
        dueOn: ds => routinesCol.all().filter(r => r.since <= ds && (!r.endedAt || ds <= r.endedAt) && recOn(r, ds)),
        doneIds: ds => { const v = rd('rdone_' + ds, []); return Array.isArray(v) ? v.map(x => str(x, 40)) : []; },
        forDay(ds) { const d = routines.doneIds(ds); return routines.dueOn(ds).map(r => ({ r, done: d.includes(r.id) })); },
        setDone(ds, id, on) { if (!DATE_RE.test(ds) || ds > localDate()) return false; const d = routines.doneIds(ds).filter(x => x !== id); if (on) d.push(id); if (!d.length) { del('rdone_' + ds); return true; } return wr('rdone_' + ds, d); }
    };
    const dayItems = ds => daily.get(ds).concat(routines.forDay(ds).map(x => ({ done: x.done })));
    const dayStat = ds => { const l = DATE_RE.test(ds || '') ? dayItems(ds) : []; return { planned: l.length, done: l.filter(x => x.done).length }; };   // לאינפוגרפיקה (v0.60.46)   // לציון העקביות היומית

    // ---------- מבצעים ורפורמות: יחידה גבוהה מסוגיה, עם שלבים, שמאגדת סוגיות והבטחות. משקלה בציון 2 × חשיבות (ראו issuesScore) ----------
    const OP_STATUS = { active: { l: 'פעיל', c: '#38bdf8' }, done: { l: 'הושלם', c: '#34d399' }, dropped: { l: 'בוטל', c: '#a78bfa' } };
    const cleanStages = v => (Array.isArray(v) ? v : []).slice(0, 30).map(x => { const q = typeof x === 'string' ? { text: x } : base(x), done = q.done === true; return { id: str(q.id, 40) || uid(), text: str(q.text, 200), done, doneAt: done ? dateOr(q.doneAt, localDate()) : '', due: dateOr(q.due, '') }; }).filter(s2 => s2.text.length >= 2);
    const opsCol = collection('ops', p => { const o = base(p); return { id: str(o.id, 40) || uid(), title: str(o.title, 200), pid: str(o.pid, 40), importance: clampInt(o.importance, 1, 3, 2), why: str(o.why, 500), status: OP_STATUS[o.status] ? o.status : 'active',
        stages: cleanStages(o.stages), issueIds: idList(o.issueIds, 20), promiseIds: idList(o.promiseIds, 20), target: dateOr(o.target, ''), created: dateOr(o.created, localDate()), doneAt: dateOr(o.doneAt, ''), note: str(o.note, 800),
        dropReason: str(o.dropReason, 400), dropCat: DROP_CATS[o.dropCat] ? o.dropCat : '', droppedAt: dateOr(o.droppedAt, ''), restores: cleanRestores(o.restores), reviews: cleanReviews(o.reviews) }; });
    const ops = {
        all: opsCol.all, get: opsCol.get, STATUS: OP_STATUS, MIN_STAGES: 2, WEIGHT: OPS_WEIGHT,
        save(item) {
            const ex = item && item.id ? opsCol.get(item.id) : null; if (ex && ex.status !== 'active') return null;
            const o = Object.assign({}, ex || {}, item), created = (ex && ex.created) || localDate(); o.created = created;
            if (str(o.title, 200).length < 3) return null; if (cleanStages(o.stages).length < 2) return null;   // מבצע בלי שלבים הוא סוגיה
            if (o.target && !(DATE_RE.test(o.target) && o.target > created)) return null;
            o.status = 'active'; return opsCol.save(o);
        },
        remove: opsCol.remove,
        setStage(id, sid, on) { const x = opsCol.get(id); if (!x || x.status !== 'active') return false; const s2 = x.stages.find(q => q.id === sid); if (!s2) return false; s2.done = !!on; s2.doneAt = on ? localDate() : ''; return !!opsCol.save(x); },
        addStage(id, text, due) { const x = opsCol.get(id); if (!x || x.status !== 'active' || str(text, 200).length < 2 || x.stages.length >= 30) return false; x.stages = x.stages.concat([{ id: uid(), text, done: false, doneAt: '', due: due || '' }]); return !!opsCol.save(x); },
        link(id, kind, refId, on) {
            const x = opsCol.get(id); if (!x || x.status !== 'active' || !['issue', 'promise'].includes(kind)) return false; if (on && !(kind === 'issue' ? issuesCol.get(refId) : promises.get(refId))) return false;
            const f = kind === 'issue' ? 'issueIds' : 'promiseIds'; x[f] = on ? x[f].concat([refId]) : x[f].filter(v => v !== refId); return !!opsCol.save(x);
        },
        progress(id) {
            const x = opsCol.get(id); if (!x) return null; const d = x.stages.filter(s2 => s2.done).length, is = x.issueIds.map(i => issuesCol.get(i)).filter(Boolean), ps = x.promiseIds.map(i => promises.get(i)).filter(Boolean);
            return { n: x.stages.length, done: d, pct: x.stages.length ? Math.round(d / x.stages.length * 100) : 0, issues: is.length, issuesResolved: is.filter(i => i.status === 'resolved').length, promises: ps.length, promisesDone: ps.filter(p => p.status === 'done').length };
        },
        complete(id, note) {
            const x = opsCol.get(id); if (!x) return ERR0('המבצע לא נמצא.'); if (x.status !== 'active') return ERR0('המבצע כבר לא פעיל.');
            const left = x.stages.filter(s2 => !s2.done).length; if (left) return ERR0('נותרו ' + left + ' שלבים שלא בוצעו. השלם אותם או בטל את המבצע.');
            note = str(note, 400); if (note.length < 10) return ERR0('סגירת מבצע דורשת סיכום: מה הושג (לפחות 10 תווים).');
            x.status = 'done'; x.doneAt = localDate(); x.note = note; if (!opsCol.save(x)) return ERR0('השמירה נכשלה.');
            return { ok: true, openIssues: x.issueIds.map(i => issuesCol.get(i)).filter(i => i && ['open', 'handling'].includes(i.status)).length };
        },
        dropEffects(id) { const x = opsCol.get(id); return { issues: x ? x.issueIds.map(i => issuesCol.get(i)).filter(i => i && ['open', 'handling'].includes(i.status)) : [] }; },   // ביטול מבצע לא מבטל את הסוגיות וההבטחות שבו: יש להן חיים משלהן
        drop(id, reason, cat) {
            const x = opsCol.get(id); if (!x) return ERR0('המבצע לא נמצא.'); if (x.status === 'done') return ERR0('מבצע שהושלם לא מבטלים.'); if (x.status === 'dropped') return ERR0('המבצע כבר בוטל.');
            if (!DROP_CATS[cat]) return ERR0('בחר סיבת ביטול.'); reason = str(reason, 400); if (reason.length < DROP_MIN) return ERR0('ביטול דורש נימוק של לפחות ' + DROP_MIN + ' תווים. אם נפתח בטעות, מחק אותו.');
            x.status = 'dropped'; x.droppedAt = localDate(); x.dropReason = reason; x.dropCat = cat; return opsCol.save(x) ? { ok: true } : ERR0('השמירה נכשלה.');
        },
        restore(id, note) {
            const x = opsCol.get(id); if (!x || x.status !== 'dropped') return ERR0('אפשר לשחזר רק מבצע שבוטל.'); note = str(note, 600); if (note.length < 20) return ERR0('שחזור דורש נימוק (לפחות 20 תווים).');
            x.restores = x.restores.concat([{ at: localDate(), note: note + ' (בוטל ב-' + x.droppedAt + (DROP_CATS[x.dropCat] ? ', סיבה: ' + DROP_CATS[x.dropCat] : '') + ': ' + x.dropReason + ')' }]);
            x.status = 'active'; x.droppedAt = ''; x.dropReason = ''; x.dropCat = ''; return opsCol.save(x) ? { ok: true } : ERR0('השמירה נכשלה.');
        },
        review(id, o) { return addReview(opsCol.get(id), opsCol, o); }
    };

    // ---------- פגישות ואירועים ----------
    const eventsCol = collection('events', p => { const o = base(p); const st = timeOr(o.start, ''), en = timeOr(o.end, ''); return { id: str(o.id, 40) || uid(), title: str(o.title, 140), date: dateOr(o.date, localDate()),
        start: st, end: (st && en && toMin(en) > toMin(st)) ? en : '', place: str(o.place, 100), pid: str(o.pid, 40), personId: str(o.personId, 40), notes: str(o.notes, 400), done: o.done === true }; });
    const events = { all: eventsCol.all, get: eventsCol.get, remove: eventsCol.remove, save(item) { const o = base(item); if (str(o.title, 140).length < 2) return null; return eventsCol.save(item); },
        on: ds => eventsCol.all().filter(e => e.date === ds).sort((a, b) => (a.start || '99').localeCompare(b.start || '99')),
        upcoming: (from, to) => eventsCol.all().filter(e => e.date >= from && e.date <= to).sort((a, b) => a.date.localeCompare(b.date) || (a.start || '99').localeCompare(b.start || '99')) };

    // ---------- יומן ניצול זמן ----------
    const timeCol = collection('timelog', p => { const o = base(p), st = timeOr(o.start, '00:00'), en = timeOr(o.end, '00:00'); return { id: str(o.id, 40) || uid(), date: dateOr(o.date, localDate()), start: st, end: en, mins: Math.max(0, toMin(en) - toMin(st)),
        text: str(o.text, 140), pid: str(o.pid, 40), promiseId: str(o.promiseId, 40), taskId: str(o.taskId, 40), issueId: str(o.issueId, 40) }; });
    const timelog = {
        all: timeCol.all, get: timeCol.get, remove: timeCol.remove,
        on: ds => timeCol.all().filter(x => x.date === ds).sort((a, b) => a.start.localeCompare(b.start)),
        add(o) {   // אי אפשר לחפוף: אי אפשר להיות בשני מקומות בו-זמנית
            o = base(o); const st = o.start, en = o.end;
            if (!DATE_RE.test(o.date || '') || o.date > localDate()) return ERR0('תאריך לא חוקי (לא בעתיד).');
            if (!TIME_RE.test(st || '') || !TIME_RE.test(en || '') || toMin(en) <= toMin(st)) return ERR0('שעת סיום חייבת להיות אחרי שעת ההתחלה.');
            if (str(o.text, 140).length < 2) return ERR0('תאר מה עשית (לפחות 2 תווים).');
            if (o.issueId) { const di = issuesCol.get(o.issueId); if (!di || di.kind !== 'distraction') return ERR0('הסחה חייבת להיות מקושרת לסוגיה מסוג הסחה/פעולה פסולה.'); }
            const clash = timelog.on(o.date).find(x => toMin(st) < toMin(x.end) && toMin(en) > toMin(x.start)); if (clash) return ERR0('חפיפה עם "' + clash.text + '" (' + clash.start + '-' + clash.end + ').');
            const c = timeCol.save(o); return c ? { ok: true, item: c } : ERR0('השמירה נכשלה.');
        },
        distractions(from, to) {   // דקות לכל הסחה בטווח
            const m = {}; timeCol.all().filter(x => x.issueId && x.date >= from && x.date <= to).forEach(x => { const r = m[x.issueId] = m[x.issueId] || { mins: 0, n: 0, last: '' }; r.mins += x.mins; r.n++; if (x.date > r.last) r.last = x.date; }); return m;
        },
        lastDistraction: id => timeCol.all().filter(x => x.issueId === id).reduce((a, x) => x.date > a ? x.date : a, ''),
        byPortfolio(from, to) { const m = {}; timeCol.all().filter(x => x.date >= from && x.date <= to).forEach(x => { m[x.pid || ''] = (m[x.pid || ''] || 0) + x.mins; }); return m; }
    };

    // ---------- תכנון שבועי מראש (v0.25): בלוקי זמן עתידיים, יעדי שעות שבועיים לתיק, והשוואה ליומן הניצול בפועל ----------
    const planCol = collection('plan', p => { const o = base(p), st = timeOr(o.start, '09:00'), en = timeOr(o.end, '10:00'); return { id: str(o.id, 40) || uid(), date: dateOr(o.date, localDate()), start: st, end: en, mins: Math.max(0, toMin(en) - toMin(st)), text: str(o.text, 140), pid: str(o.pid, 40), taskId: str(o.taskId, 40), promiseId: str(o.promiseId, 40) }; });
    const weekStart = d => addDays(d, -(((new Date(d + 'T12:00:00Z')).getUTCDay() + 6) % 7));   // יום שני
    const overlap = (a1, a2, b1, b2) => Math.max(0, Math.min(a2, b2) - Math.max(a1, b1));
    const plan = {
        weekStart, all: planCol.all, get: planCol.get, remove: planCol.remove,
        on: ds => planCol.all().filter(x => x.date === ds).sort((a, b) => a.start.localeCompare(b.start)),
        week: ws => planCol.all().filter(x => x.date >= ws && x.date <= addDays(ws, 6)).sort((a, b) => a.date.localeCompare(b.date) || a.start.localeCompare(b.start)),
        add(o) {
            o = base(o); const st = o.start, en = o.end;
            if (!DATE_RE.test(o.date || '')) return ERR0('תאריך לא חוקי.');
            if (!TIME_RE.test(st || '') || !TIME_RE.test(en || '') || toMin(en) <= toMin(st)) return ERR0('שעת סיום חייבת להיות אחרי שעת ההתחלה.');
            if (str(o.text, 140).length < 2) return ERR0('תאר מה מתוכנן (לפחות 2 תווים).');
            const clash = plan.on(o.date).find(x => x.id !== o.id && toMin(st) < toMin(x.end) && toMin(en) > toMin(x.start)); if (clash) return ERR0('חפיפה עם "' + clash.text + '" (' + clash.start + '-' + clash.end + ').');
            const c = planCol.save(o); return c ? { ok: true, item: c } : ERR0('השמירה נכשלה.');
        },
        // הקצאה לפי חשיבות התיק (1-5): חלוקת תקציב שעות שבועי, מול היעד הנוכחי ומול מה שנרשם בפועל ב-28 הימים האחרונים
        allocation(budget) {
            budget = Math.min(112, Math.max(0, Number(budget) || 0)); const td = localDate(), act = timelog.byPortfolio(addDays(td, -27), td), tg = plan.targets(), ps = portfolios.all(), sumI = ps.reduce((a, p) => a + p.importance, 0) || 1, totA = ps.reduce((a, p) => a + (act[p.id] || 0), 0);
            const rows = ps.map(p => { const share = p.importance / sumI, aShare = totA ? (act[p.id] || 0) / totA : 0; return { pid: p.id, name: p.name, icon: p.icon, importance: p.importance, share: Math.round(share * 100), suggested: Math.round(budget * share * 4) / 4, target: tg[p.id] || 0, actualWeek: Math.round((act[p.id] || 0) / 60 / 4 * 10) / 10, actualShare: Math.round(aShare * 100),
                flag: totA >= 300 ? (p.importance >= 4 && aShare < share * 0.5 ? 'neglected' : p.importance <= 2 && aShare > share * 2 && aShare >= 0.15 ? 'overweight' : '') : '' }; });
            return { budget, rows, enough: totA >= 300, actualTotalWeek: Math.round(totA / 60 / 4 * 10) / 10 };
        },
        applyAllocation(budget) { budget = Number(budget); if (!Number.isFinite(budget) || budget < 1 || budget > 112) return ERR0('התקציב השבועי חייב להיות בין 1 ל-112 שעות.'); const a = plan.allocation(budget); let n = 0; a.rows.forEach(r => { if (plan.setTarget(r.pid, r.suggested).ok) n++; }); return { ok: true, n }; },
        targets: () => { const t = rd('plan_targets', {}); return t && typeof t === 'object' && !Array.isArray(t) ? t : {}; },
        setTarget(pid, hours) { const h = Number(hours); if (!Number.isFinite(h) || h < 0 || h > 112) return ERR0('יעד שעות שבועי חייב להיות בין 0 ל-112.'); const t = plan.targets(); if (h === 0) delete t[pid || '']; else t[pid || ''] = Math.round(h * 4) / 4; wr('plan_targets', t); return { ok: true }; },
        copyWeek(from, to) {   // מעתיק את בלוקי השבוע (בלי לדרוס): בלוק שמתנגש בקיים מדולג
            const f = weekStart(from), t = weekStart(to); if (f === t) return ERR0('שבוע המקור והיעד זהים.'); let n = 0, skipped = 0;
            plan.week(f).forEach(b => { const r = plan.add({ date: addDays(t, (new Date(b.date + 'T12:00:00Z') - new Date(f + 'T12:00:00Z')) / 864e5), start: b.start, end: b.end, text: b.text, pid: b.pid, taskId: b.taskId, promiseId: b.promiseId }); if (r.ok) n++; else skipped++; });
            return { ok: true, copied: n, skipped };
        },
        // השוואת תכנון מול ביצוע לשבוע: לכל בלוק שהסתיים, כמה מהזמן המתוכנן אכן נרשם ביומן הזמן (אותו תיק, או כל תיק אם לבלוק אין תיק). בלוקים עתידיים לא נספרים.
        compare(ws, now) {
            ws = weekStart(ws); const nowD = localDate(now || new Date()), nowT = (now || new Date()), nm = nowT.getHours() * 60 + nowT.getMinutes(), we = addDays(ws, 6);
            const blocks = plan.week(ws), logs = timeCol.all().filter(x => x.date >= ws && x.date <= we), per = {}, tg = plan.targets(); let plannedPast = 0, covered = 0;
            const row = pid => per[pid || ''] = per[pid || ''] || { pid: pid || '', planned: 0, actual: 0, target: Math.round((tg[pid || ''] || 0) * 60) };
            blocks.forEach(b => {
                const r = row(b.pid); r.planned += b.mins;
                const over = b.date < nowD || (b.date === nowD && toMin(b.end) <= nm), a1 = toMin(b.start), a2 = toMin(b.end);
                b.state = over ? '' : 'future';
                if (over) { const cov = logs.filter(l => l.date === b.date && (!b.pid || l.pid === b.pid)).reduce((n, l) => n + overlap(a1, a2, toMin(l.start), toMin(l.end)), 0), c = Math.min(cov, b.mins); plannedPast += b.mins; covered += c; b.covered = c; b.state = c >= b.mins * .8 ? 'done' : c > 0 ? 'partial' : 'missed'; }
            });
            logs.forEach(l => { row(l.pid).actual += l.mins; }); Object.keys(tg).forEach(p => row(p));
            return { weekStart: ws, blocks, rows: Object.values(per), plannedPast, covered, adherence: plannedPast ? Math.round(covered / plannedPast * 100) : null, totalPlanned: blocks.reduce((n, b) => n + b.mins, 0), totalActual: logs.reduce((n, l) => n + l.mins, 0), totalTarget: Object.values(tg).reduce((n, h) => n + h * 60, 0) };
        }
    };

    // ---------- הודעות שרי AI לראש הממשלה (v0.28): דו"ח מצב והמלצות לכל תיק. ההמלצות הן הצעות בלבד; המשימות נוצרות רק באישור המשתמש ----------
    const minMsgCol = collection('minmsgs', p => { const o = base(p), arr = (x, n, m) => (Array.isArray(x) ? x : []).map(v => str(v, m)).filter(Boolean).slice(0, n); return { id: str(o.id, 40) || uid(), mid: str(o.mid, 40), pid: str(o.pid, 40), mname: str(o.mname, 80), at: dateOr(o.at, localDate()), status: str(o.status, 400), wins: arr(o.wins, 5, 250), risks: arr(o.risks, 6, 250), recs: (Array.isArray(o.recs) ? o.recs : []).slice(0, 6).map(r => { r = base(r); return { action: str(r.action, 250), why: str(r.why, 300), task: str(r.task, 140), days: Math.min(120, Math.max(0, Math.round(Number(r.days)) || 7)), added: r.added === true }; }).filter(r => r.action || r.task), model: str(o.model, 60), rating: Math.min(5, Math.max(0, Math.round(Number(o.rating)) || 0)) }; });
    const minMsgs = {
        all: () => minMsgCol.all().sort((a, b) => b.at.localeCompare(a.at) || b.id.localeCompare(a.id)), get: minMsgCol.get, remove: minMsgCol.remove,
        forPid: pid => minMsgs.all().filter(m => m.pid === pid),
        add(o) { o = base(o); if (!str(o.status, 400) && !(o.recs || []).length) return ERR0('הדו"ח ריק.'); const all = minMsgCol.all(); if (all.length >= 200) { all.sort((a, b) => a.at.localeCompare(b.at)).slice(0, all.length - 199).forEach(m => minMsgCol.remove(m.id)); } const c = minMsgCol.save(Object.assign({}, o, { id: '', at: localDate() })); return c ? { ok: true, item: c } : ERR0('השמירה נכשלה.'); },
        rate(id, rating) { const m = minMsgCol.get(id); if (!m) return ERR0('הדו"ח לא נמצא.'); m.rating = Math.min(5, Math.max(0, Math.round(Number(rating)) || 0)); return minMsgCol.save(m) ? { ok: true } : ERR0('השמירה נכשלה.'); },
        // אישור המלצה: יוצר משימה בתיק של השר עם התאריך המוצע. נשמר סימון שהמלצה נוספה, כדי לא ליצור פעמיים.
        addTask(id, idx) { const m = minMsgCol.get(id); if (!m || !m.recs[idx]) return ERR0('ההמלצה לא נמצאה.'); const r = m.recs[idx]; if (r.added) return ERR0('המלצה זו כבר נוספה כמשימה.'); const text = (r.task || r.action).slice(0, 140); if (text.length < 2) return ERR0('אין טקסט משימה.'); const t = tasks.save({ text, pid: m.pid, due: addDays(localDate(), r.days) }); if (!t) return ERR0('יצירת המשימה נכשלה.'); r.added = true; minMsgCol.save(m); return { ok: true, task: t }; }
    };

    // ---------- העדפות ועמדות (v0.26): עמדה לכל נושא, עם היסטוריית שינויים מנומקת ובדיקה מחדש תקופתית ----------
    const STANCE_KINDS = { pref: 'העדפה', value: 'ערך', assume: 'הנחת יסוד', pos: 'עמדה' };
    const stanceCol = collection('stances', p => { const o = base(p); return { id: str(o.id, 40) || uid(), pid: str(o.pid, 40), kind: STANCE_KINDS[o.kind] ? o.kind : 'pref', topic: str(o.topic, 100), text: str(o.text, 1000), strength: Math.min(5, Math.max(1, Math.round(Number(o.strength)) || 3)), created: dateOr(o.created, localDate()), checked: dateOr(o.checked, localDate()), since: dateOr(o.since, dateOr(o.created, localDate())), hist: Array.isArray(o.hist) ? o.hist.slice(-1000).map(x => ({ at: dateOr(x && x.at, localDate()), from: dateOr(x && x.from, ''), text: str(x && x.text, 1000), strength: Math.min(5, Math.max(1, Math.round(Number(x && x.strength)) || 3)), why: str(x && x.why, 300) })) : [] }; });
    const stances = {
        KINDS: STANCE_KINDS, all: stanceCol.all, get: stanceCol.get, remove: stanceCol.remove,
        byPid: pid => stanceCol.all().filter(x => x.pid === pid),
        add(o) { o = base(o); if (str(o.topic, 100).length < 2) return ERR0('כתוב נושא (לפחות 2 תווים).'); if (str(o.text, 1000).length < 3) return ERR0('כתוב את העמדה (לפחות 3 תווים).'); const c = stanceCol.save(Object.assign({}, o, { id: '', created: localDate(), checked: localDate(), hist: [] })); return c ? { ok: true, item: c } : ERR0('השמירה נכשלה.'); },
        // עדכון עמדה: שינוי בטקסט או בעוצמה מחייב נימוק קצר, והגרסה הקודמת נשמרת בהיסטוריה. "אישרתי שנשארה" מעדכן רק את תאריך הבדיקה.
        change(id, o) {
            const x = stanceCol.get(id); if (!x) return ERR0('העמדה לא נמצאה.'); o = base(o); const nt = str(o.text, 1000), ns = Math.min(5, Math.max(1, Math.round(Number(o.strength)) || x.strength));
            if (nt.length < 3) return ERR0('כתוב את העמדה (לפחות 3 תווים).'); if (nt === x.text && ns === x.strength) return ERR0('לא השתנה כלום.');
            if (str(o.why, 300).length < 5) return ERR0('כתוב במה שינית את דעתך ולמה (לפחות 5 תווים). זה מה שמאפשר לראות שינוי לאורך זמן.');
            x.hist = (x.hist || []).concat([{ at: localDate(), from: x.since || x.created, text: x.text, strength: x.strength, why: str(o.why, 300) }]); x.since = localDate(); x.text = nt; x.strength = ns; x.checked = localDate(); if (o.topic && str(o.topic, 100).length >= 2) x.topic = str(o.topic, 100);
            return stanceCol.save(x) ? { ok: true } : ERR0('השמירה נכשלה.');
        },
        versions(id) { const x = stanceCol.get(id); if (!x) return []; const h = x.hist || []; return h.map((e, i) => ({ n: i + 1, from: e.from || '', to: e.at, text: e.text, strength: e.strength, why: e.why, current: false })).concat([{ n: h.length + 1, from: x.since || x.created, to: '', text: x.text, strength: x.strength, why: '', current: true }]); },   // כל הגרסאות שהוזנו, מהראשונה ועד הנוכחית
        confirm(id) { const x = stanceCol.get(id); if (!x) return ERR0('העמדה לא נמצאה.'); x.checked = localDate(); return stanceCol.save(x) ? { ok: true } : ERR0('השמירה נכשלה.'); },
        stale(days) { const lim = addDays(localDate(), -(days || 90)); return stanceCol.all().filter(x => x.checked <= lim).sort((a, b) => a.checked.localeCompare(b.checked)); },   // לבדיקה מחדש (הנחות יסוד וערכים נבדקים אותו סף)
        changes() { const out = []; stanceCol.all().forEach(x => (x.hist || []).forEach((h, i, arr) => out.push({ id: x.id, topic: x.topic, pid: x.pid, at: h.at, from: h.text, fromStrength: h.strength, to: i + 1 < arr.length ? arr[i + 1].text : x.text, toStrength: i + 1 < arr.length ? arr[i + 1].strength : x.strength, why: h.why }))); return out.sort((a, b) => b.at.localeCompare(a.at)); },
        stats() { const l = stanceCol.all(), by = {}; l.forEach(x => by[x.kind] = (by[x.kind] || 0) + 1); return { total: l.length, byKind: by, changed: l.filter(x => (x.hist || []).length).length, changes: l.reduce((n, x) => n + (x.hist || []).length, 0), stale: stances.stale(90).length, domains: new Set(l.map(x => x.pid)).size }; }
    };


    // ---------- בדיקת סתירות בין עמדות (v0.29): ה-AI מציע, הקוד מאמת מזהים, המשתמש מכריע ----------
    const SC_KINDS = { contradiction: 'סתירה', tension: 'מתח', drift: 'סחף' }, SC_STATES = { new: 'חדש', agreed: 'צודק, אטפל', dismissed: 'אין סתירה' };
    const scCol = collection('stancechecks', p => { const o = base(p); return { id: str(o.id, 40) || uid(), at: dateOr(o.at, localDate()), model: str(o.model, 60), n: clampInt(o.n, 0, 500, 0),
        findings: (Array.isArray(o.findings) ? o.findings : []).slice(0, 12).map(x => { x = base(x); return { a: str(x.a, 40), b: str(x.b, 40), kind: SC_KINDS[x.kind] ? x.kind : 'tension', why: str(x.why, 400), state: SC_STATES[x.state] ? x.state : 'new', note: str(x.note, 300), taskId: str(x.taskId, 40) }; }).filter(x => x.a && x.b && x.why) }; });
    stances.checks = {
        KINDS: SC_KINDS, STATES: SC_STATES, all: () => scCol.all().sort((a, b) => b.at.localeCompare(a.at) || b.id.localeCompare(a.id)), get: scCol.get, remove: scCol.remove,
        // טקסט לשליחה: עמדות כ-S1..Sn (בלי מזהים פנימיים), כולל שינוי הדעה האחרון כדי לזהות סחף
        input() { const l = stanceCol.all().slice(0, 60), map = {}; const text = l.map((x, i) => { const k = 'S' + (i + 1); map[k] = x.id; const last = (x.hist || [])[(x.hist || []).length - 1]; return k + ' [' + (STANCE_KINDS[x.kind] || x.kind) + '] תחום: ' + ((portfolios.get(x.pid) || {}).name || 'כללי') + ' | נושא: ' + x.topic + ' | עוצמה ' + x.strength + '/5 | מאז ' + (x.since || x.created) + '\n   עמדה: ' + x.text + (last ? '\n   לפני כן (' + last.at + '): ' + last.text + ' (נימוק לשינוי: ' + last.why + ')' : ''); }).join('\n'); return { text, map, n: l.length }; },
        // מקבל JSON {findings:[{a:"S1",b:"S3",kind,why}]}. ממצא עם מזהה שלא קיים, או זוג זהה, או עמדה מול עצמה - נזרק.
        add(map, j, model) { j = base(j); const seen = new Set(); let dropped = 0; const f = []; (Array.isArray(j.findings) ? j.findings : []).forEach(x => { x = base(x); const a = map[x.a], b = map[x.b], key = [a, b].sort().join('|'); if (!a || !b || a === b || seen.has(key) || str(x.why, 400).length < 5) { dropped++; return; } seen.add(key); f.push({ a, b, kind: x.kind, why: x.why }); });
            const c = scCol.save({ id: '', at: localDate(), model, n: Object.keys(map).length, findings: f }); if (!c) return ERR0('השמירה נכשלה.');
            const all = scCol.all(); if (all.length > 20) all.sort((p, q) => p.at.localeCompare(q.at)).slice(0, all.length - 20).forEach(m => scCol.remove(m.id)); return { ok: true, item: c, dropped }; },
        setState(id, idx, state, note) { const c = scCol.get(id); if (!c || !c.findings[idx]) return ERR0('הממצא לא נמצא.'); if (!SC_STATES[state]) return ERR0('מצב לא חוקי.'); c.findings[idx].state = state; c.findings[idx].note = str(note, 300); return scCol.save(c) ? { ok: true } : ERR0('השמירה נכשלה.'); },
        // משימה לבדיקה מחדש של העמדות הסותרות. רק אחרי "צודק, אטפל", פעם אחת לכל ממצא, באישור המשתמש בממשק.
        addTask(id, idx) { const c = scCol.get(id); if (!c || !c.findings[idx]) return ERR0('הממצא לא נמצא.'); const f = c.findings[idx]; if (f.state !== 'agreed') return ERR0('קודם סמן "צודק, אטפל".'); if (f.taskId && tasks.get(f.taskId)) return ERR0('כבר נוצרה משימה לממצא הזה.'); const A = stanceCol.get(f.a), B = stanceCol.get(f.b); if (!A || !B) return ERR0('אחת העמדות נמחקה.'); const t = tasks.save({ text: ('לבדוק מחדש: ' + A.topic + ' מול ' + B.topic).slice(0, 140), pid: A.pid || B.pid || '', due: addDays(localDate(), 7) }); if (!t) return ERR0('יצירת המשימה נכשלה.'); f.taskId = t.id; return scCol.save(c) ? { ok: true, task: t } : ERR0('השמירה נכשלה.'); },
        open: () => scCol.all().reduce((n, c) => n + c.findings.filter(f => f.state === 'new' && stanceCol.get(f.a) && stanceCol.get(f.b)).length, 0)
    };
    // ---------- כהונת הממשלה: מועד הקמה/סיום, דרך בחירה, וממשלת מעבר ----------
    const dtOr = (v, d) => /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/.test(v || '') ? v : d;
    function termDefaults(mk, created) { return { startAt: (created || mk + '-01') + 'T00:00:00', endAt: mk + '-' + pad(daysInMonth(mk)) + 'T23:59:59' }; }
    const termState = (now) => {
        const nowS = (now || new Date()); const ns = localDate(nowS) + 'T' + pad(nowS.getHours()) + ':' + pad(nowS.getMinutes()) + ':' + pad(nowS.getSeconds()), mk = monthOf(localDate(nowS));
        const cur = term.get(mk);
        if (cur) return { state: ns < cur.startAt ? 'pending' : ns <= cur.endAt ? 'active' : 'caretaker', mk, term: cur };
        const prev = keysWith('term_').map(k => k.slice(5)).filter(m => MONTH_RE.test(m) && m < mk).sort().pop();
        return prev ? { state: 'caretaker', mk: prev, term: term.get(prev) } : { state: 'none', mk, term: null };
    };

    // ---------- שרים: כהונות, פעילות, אישיות (בדיונית) וקושי משרד ----------
    const TRAITS = [['drive', 'נחישות'], ['creative', 'יצירתיות'], ['integrity', 'יושרה'], ['resilience', 'חוסן'], ['team', 'שיתוף פעולה']];
    function traitsOf(seed) { let a = (Number(seed) || 1) >>> 0; const r = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; const o = {}; TRAITS.forEach(([k]) => { o[k] = 1 + Math.floor(r() * 99); }); return o; }
    const minCol = collection('ministers', p => { const o = base(p); return { id: str(o.id, 40) || uid(), pid: str(o.pid, 40), name: str(o.name, 40), style: str(o.style, 60), from: dateOr(o.from, localDate()), to: dateOr(o.to, ''), seed: clampInt(o.seed, 1, 2147483646, 1 + Math.floor(Math.random() * 2147483000)) }; });
    const inRange = (d, m) => d && d >= m.from && d <= (m.to || '9999-12-31');
    const ministers = {
        all: minCol.all, get: minCol.get, traitsOf, TRAITS,
        ensure() {   // מסנכרן כהונות מול התיקים: החלפת שר סוגרת כהונה ופותחת חדשה
            const ps = portfolios.all(), td = localDate();
            minCol.all().filter(m => !m.to).forEach(m => { const p = ps.find(x => x.id === m.pid); if (!p || p.minister !== m.name) { m.to = td; minCol.save(m); } });
            ps.forEach(p => { if (p.minister && !minCol.all().some(m => m.pid === p.id && !m.to)) minCol.save({ pid: p.id, name: p.minister, style: p.style, from: td }); });
        },
        stats(m) {
            const end = m.to || localDate(), T = liveTasks(), proms = promises.all(), mine = t => taskPids(t).includes(m.pid);
            const td = T.filter(t => t.done && mine(t) && inRange(t.doneAt, m)).length, pd = proms.filter(p => p.pid === m.pid && p.status === 'done' && inRange(p.doneAt, m)).length;
            const ids = ideas.all().filter(i => i.pid === m.pid && inRange(i.created, m)), ia = ids.filter(i => i.status === 'adopted').length;
            const ds = decisions.all().filter(d => d.pid === m.pid && (inRange(d.created, m) || inRange(d.decidedAt, m))), rv = ds.filter(d => d.reviewedAt);
            const is = issues.all().filter(i => i.pid === m.pid && i.status === 'resolved' && inRange(i.resolvedAt, m)).length;
            const actions = td + pd + ids.length + ds.length + is, points = td + pd * 3 + ids.length * 0.5 + ia + ds.length * 1.5 + is * 2, days = Math.max(1, dayDiff(end, m.from) + 1);
            return { tasksDone: td, promisesDone: pd, ideas: ids.length, adopted: ia, decisions: ds.length, issuesResolved: is, actions, points: Math.round(points * 10) / 10, days,
                perMonth: actions >= 5 ? Math.round(points / Math.max(days, 7) * 30 * 10) / 10 : null,
                avgProcess: rv.length >= 2 ? Math.round(rv.reduce((a, d) => a + d.processRating, 0) / rv.length * 10) / 10 : null };
        },
        ranking() { return minCol.all().map(m => ({ m, s: ministers.stats(m) })).filter(x => x.s.perMonth != null).sort((a, b) => b.s.perMonth - a.s.perMonth); }
    };
    function difficulty(pid) {   // היוריסטיקה שקופה של "עומס ואתגר" בתיק (לא מדד מדעי)
        const is = issues.all().filter(i => i.pid === pid), proms = promises.all().filter(p => p.pid === pid && p.status !== 'dropped'), td = localDate();
        const openI = is.filter(i => i.status !== 'resolved' && i.status !== 'dropped').reduce((a, i) => a + i.severity, 0), failed = proms.filter(p => p.status === 'failed').length, activeP = proms.filter(p => !['done', 'failed', 'expired'].includes(p.status)).length;
        const overdue = liveTasks().filter(t => !t.done && t.due && t.due < td && taskPids(t).includes(pid)).length;
        const items = is.length + proms.length, load = openI + failed * 2 + activeP + overdue * 1.5;
        return { items, load: Math.round(load * 10) / 10, score: items >= 5 ? Math.max(1, Math.min(10, Math.round(1 + load * 9 / (load + 8)))) : null, openI, failed, activeP, overdue, doneRate: proms.length >= 3 ? Math.round(proms.filter(p => p.status === 'done').length / proms.length * 100) : null };
    }
    const lastPm = x => { const r = (x.reviews || []).filter(v => v.by === 'pm').pop(); return r ? r.rating : null; };
    function dropStats() {   // כמה ביטולים, כמה הוערכו, ומה הציון הממוצע של ראש הממשלה. ביטול טוב אינו כישלון
        const all = issuesCol.all().filter(i => i.status === 'dropped').map(i => ({ kind: 'issue', x: i })).concat(promises.all().filter(p => p.status === 'dropped').map(p => ({ kind: 'promise', x: p }))).concat(opsCol.all().filter(o => o.status === 'dropped').map(o => ({ kind: 'op', x: o })));
        const rated = all.map(a => lastPm(a.x)).filter(v => v != null);
        return { n: all.length, rated: rated.length, avg: rated.length >= 2 ? Math.round(rated.reduce((a, v) => a + v, 0) / rated.length * 10) / 10 : null, good: rated.filter(v => v >= 4).length, bad: rated.filter(v => v <= 2).length };
    }
    function historyItems() {   // כל מה שהושלם/הוכרע: לא נעלם, עובר להיסטוריה
        const out = [], eom = m => m + '-' + pad(daysInMonth(m));
        tasksCol.all().filter(t => t.done && !t.cancelled).forEach(t => out.push({ kind: 'task', id: t.id, text: t.text, at: t.doneAt || t.created, status: t.expired ? 'expired_done' : undefined, note: t.expired ? 'פג תוקף אחרי שבוצעה' + (t.expiredNote ? ': ' + t.expiredNote : '') : undefined, pid: t.pid || ((promises.get(t.promiseId) || {}).pid) || '', ref: t.promiseId || t.issueId || t.treatyId || '' }));
        winsCol.all().forEach(w => out.push({ kind: 'win', id: w.id, text: w.text, at: w.date, status: 'done', note: w.proof, pid: w.pid, ref: w.promiseId || w.issueId || '' }));
        tasksCol.all().filter(t => t.cancelled).forEach(t => out.push({ kind: 'task', id: t.id, text: t.text, at: t.cancelledAt || t.created, status: 'cancelled', note: t.cancelReason, pid: t.pid || ((promises.get(t.promiseId) || {}).pid) || '', ref: t.promiseId || t.issueId || '' }));
        tasksCol.all().filter(t => t.expired && !t.done && !t.cancelled).forEach(t => out.push({ kind: 'task', id: t.id, text: t.text, at: t.expiredAt || t.created, status: 'expired', note: 'פג תוקף, לא בוצעה' + (t.expiredNote ? ': ' + t.expiredNote : ''), pid: taskPids(t)[0] || '', ref: t.promiseId || t.issueId || '' }));
        wishCol.all().filter(w => w.done).forEach(w => out.push({ kind: 'wish', id: w.id, text: w.text, at: w.doneAt || w.created, note: w.cat }));
        promises.all().filter(p => ['done', 'failed', 'dropped', 'expired'].includes(p.status)).forEach(p => out.push({ kind: 'promise', id: p.id, text: p.text, at: p.status === 'expired' ? (p.expiredAt || eom(p.month)) : (p.doneAt || eom(p.month)), pid: p.pid, status: p.status, note: p.status === 'expired' ? 'פגה תוקף ב-' + p.progress + '% ביצוע' + (p.expiredNote ? ': ' + p.expiredNote : '') : p.dropReason, rating: p.status === 'dropped' ? lastPm(p) : null }));
        issuesCol.all().filter(i => i.status === 'resolved' || i.status === 'dropped').forEach(i => out.push({ kind: i.kind === 'distraction' ? 'distraction' : 'issue', id: i.id, text: i.title, status: i.status, rating: lastPm(i), at: (i.status === 'dropped' ? i.droppedAt : i.resolvedAt) || i.created, pid: i.pid, note: i.status === 'dropped' ? i.dropReason : i.note }));
        opsCol.all().filter(o => o.status !== 'active').forEach(o => out.push({ kind: 'op', id: o.id, text: o.title, status: o.status, rating: lastPm(o), at: (o.status === 'dropped' ? o.droppedAt : o.doneAt) || o.created, pid: o.pid, note: o.status === 'dropped' ? o.dropReason : o.note }));
        treatyCol.all().filter(t => t.status !== 'active').forEach(t => out.push({ kind: 'treaty', id: t.id, text: t.party + ': ' + t.title, at: t.closedAt || t.created, status: t.status, note: t.note }));
        return out.sort((a, b) => b.at.localeCompare(a.at));
    }
    const hashSeed = n => { let h = 2166136261; String(n).split('').forEach(c => { h = Math.imul(h ^ c.charCodeAt(0), 16777619); }); return (h >>> 0) % 2147483000 + 1; };
    function pmProfile(name) {   // פרופיל ראש ממשלה לפי שם: כהונות, ציונים, הבטחות, ואישיות דמיונית יציבה
        const hs = history().filter(x => x.pm === name), sc = hs.filter(x => x.closed && x.score != null).map(x => x.score);
        return { name, terms: hs.length, first: hs.length ? hs[hs.length - 1].mk : '', last: hs.length ? hs[0].mk : '', avg: sc.length ? Math.round(sc.reduce((a, v) => a + v, 0) / sc.length) : null, best: sc.length ? Math.max(...sc) : null, worst: sc.length ? Math.min(...sc) : null,
            done: hs.reduce((a, x) => a + x.done, 0), total: hs.reduce((a, x) => a + x.total, 0), traits: traitsOf(hashSeed(name)), history: hs };
    }
    function history() {   // כל הממשלות שהיו: ראש ממשלה, תאריכים, דרך בחירה, ציון, הישגים ושרים
        return keysWith('term_').map(k => k.slice(5)).filter(m => MONTH_RE.test(m)).sort().reverse().map(mk => {
            const t = term.get(mk), rv = review.get(mk), sn = rv.snapshot, ps = promises.all().filter(p => p.month === mk && p.status !== 'dropped'), sc = sn ? sn.total : (mk === monthOf(localDate()) ? score(mk).total : null);
            const a = mk + '-01', b = mk + '-' + pad(daysInMonth(mk));
            return { mk, term: t, pm: t.kind === 'self' ? (t.name || profile.get().name || 'אני') : (t.name || 'ללא שם'), closed: rv.closed, score: sc, done: ps.filter(p => p.status === 'done').length, total: ps.length, wins: ps.filter(p => p.status === 'done').map(p => p.text).slice(0, 5),
                ministers: minCol.all().filter(m => m.from <= b && (m.to || '9999-12-31') >= a) };
        });
    }

    // ---------- פרופיל יכולות: כרטיס אישי (דירוג לכל תחום + אישיות) וקורות חיים מתפתחים ----------
    // דירוג ברירת מחדל (auto) נגזר מהרשומות עצמן; אפשר לדרוס ידנית (manual) או לקבל הערכת AI (ai) לכל תחום בנפרד. הדירוג מבוסס על מה שהוזן ולכן סובייקטיבי: מדד הצהרתי, לא מבחן.
    const CAP_DOMAINS = {
        skills: { l: 'כישורים מקצועיים', ic: '🛠️', w: 3, c: '#38bdf8', hint: 'רמה: 1 מתחיל, 2 בסיסי, 3 מוכשר, 4 מומחה, 5 עילית' },
        experience: { l: 'ניסיון ותעסוקה', ic: '💼', w: 3, c: '#818cf8', hint: 'רמה: משקל התפקיד (1 קטן ... 5 בכיר/משמעותי מאוד)' },
        education: { l: 'השכלה ותארים', ic: '🎓', w: 2, c: '#a78bfa', hint: 'רמה: 1 תעודה, 2 לימודים/פרה-אקדמי, 3 תואר ראשון, 4 תואר שני, 5 דוקטורט ומעלה' },
        courses: { l: 'קורסים והכשרות', ic: '📚', w: 2, c: '#34d399', hint: 'רמה: עומק והיקף הקורס (1 הרצאה בודדת ... 5 הכשרה ממושכת ומקיפה)' },
        languages: { l: 'שפות', ic: '🗣️', w: 2, c: '#fbbf24', hint: 'רמה: 1 מבין מעט, 2 בסיסי, 3 שיחה שוטפת, 4 רהוט, 5 שפת אם/דובר מושלם' },
        certs: { l: 'רישיונות והסמכות', ic: '📜', w: 1, c: '#f472b6', hint: 'רמה: חשיבות ההסמכה. אפשר להגדיר תפוגה: הסמכה שפגה לא נספרת' },
        soft: { l: 'כישורים בין-אישיים', ic: '🤝', w: 2, c: '#fb923c', hint: 'הובלה, תקשורת, משא ומתן, הרצאות. רמה 1-5' },
        community: { l: 'קהילה והתנדבות', ic: '🌱', w: 1, c: '#4ade80', hint: 'רמה: היקף והשפעה (1 חד-פעמי ... 5 מחויבות ממושכת עם השפעה)' },
        achievements: { l: 'הישגים ופרסים', ic: '🏆', w: 1, c: '#facc15', hint: 'רמה: משקל ההישג (1 קטן ... 5 יוצא דופן)' },
        physical: { l: 'כושר ונתונים פיזיים', ic: '💪', w: 2, c: '#f87171', hint: 'מדידה עם ערך ויחידה (למשל "ריצת 5 ק״מ" 27 דקות). המדידה האחרונה בכל מדד נספרת; רמה 1-5 לפי הערכתך מול המטרה שלך' }
    };
    const CAP_TRAITS = { o: 'פתיחות וסקרנות', c: 'מצפוניות ומשמעת', e: 'מוחצנות', a: 'נעימות ושיתוף פעולה', s: 'יציבות רגשית' };
    const CAP_TIERS = [[85, 'עילית', '#facc15'], [70, 'מצטיין', '#34d399'], [55, 'מוצק', '#38bdf8'], [40, 'מתפתח', '#a78bfa'], [0, 'בתחילת הדרך', '#94a3b8']];
    const capTier = v => { const t = CAP_TIERS.find(x => v >= x[0]); return { l: t[1], c: t[2] }; };
    const numOrNull = v => (v === '' || v == null || !Number.isFinite(Number(v))) ? null : Number(v);
    const capsCol = collection('caps', p => { const o = base(p); return { id: str(o.id, 40) || uid(), domain: CAP_DOMAINS[o.domain] ? o.domain : 'skills', title: str(o.title, 160), org: str(o.org, 120), level: clampInt(o.level, 1, 5, 3),
        start: dateOr(o.start, ''), end: dateOr(o.end, ''), current: o.current === true, detail: str(o.detail, 600), hours: clampInt(o.hours, 0, 100000, 0), expires: dateOr(o.expires, ''), value: numOrNull(o.value), unit: str(o.unit, 20) }; });
    const cleanCapCfg = v => { const o = base(v), pick = (src, keys, f) => { const r = {}; Object.keys(base(src)).filter(k => keys.includes(k)).forEach(k => { const x = f(src[k]); if (x != null) r[k] = x; }); return r; };
        const rate = x => { const q = base(x), n = numOrNull(q.v); return n == null || n < 0 || n > 100 ? null : { v: Math.round(n), why: str(q.why, 400), at: dateOr(q.at, localDate()) }; }, dk = Object.keys(CAP_DOMAINS), tk = Object.keys(CAP_TRAITS);
        return { modes: pick(o.modes, dk, x => ['auto', 'manual', 'ai'].includes(x) ? x : null), manual: pick(o.manual, dk, x => { const n = numOrNull(x); return n == null || n < 0 || n > 100 ? null : Math.round(n); }), ai: pick(o.ai, dk, rate),
            traits: pick(o.traits, tk, x => { const n = numOrNull(x); return n == null || n < 0 || n > 100 ? null : Math.round(n); }), traitsAi: pick(o.traitsAi, tk, rate), summary: { text: str(base(o.summary).text, 900), at: dateOr(base(o.summary).at, '') } }; };
    const capCfg = () => cleanCapCfg(rd('capcfg', {})), capCfgSave = c => wr('capcfg', cleanCapCfg(c));
    const capItems = (d, asOf) => { let l = capsCol.all().filter(e => e.domain === d && (!e.start || e.start <= asOf));
        if (d === 'physical') { const m = {}; l.slice().sort((a, b) => (a.start || '').localeCompare(b.start || '')).forEach(e => { m[e.title.toLowerCase()] = e; }); l = Object.values(m); }
        return l; };
    const capEff = (e, asOf) => e.expires && e.expires < asOf ? 0 : e.end && !e.current && dayDiff(asOf, e.end) > 1826 ? e.level * 0.7 : e.level;   // הסמכה שפגה: 0; משהו שהסתיים לפני יותר מ-5 שנים: 70%
    function capAuto(d, asOf) {   // עומק (ממוצע 3 הרשומות החזקות) × רוחב (מגיע למלא בשלוש רשומות פעילות ומעלה)
        asOf = asOf || localDate(); const v = capItems(d, asOf).map(e => capEff(e, asOf)).filter(x => x > 0).sort((a, b) => b - a); if (!v.length) return null;
        const top = v.slice(0, 3), depth = top.reduce((a, b) => a + b, 0) / top.length / 5 * 100; return Math.round(depth * (0.6 + 0.4 * Math.min(1, v.length / 3)));
    }
    function capEffective(d) {
        const c = capCfg(), a = capAuto(d), m = c.modes[d] || 'auto';
        if (m === 'manual' && c.manual[d] != null) return { v: c.manual[d], src: 'manual', auto: a, mode: m };
        if (m === 'ai' && c.ai[d]) return { v: c.ai[d].v, src: 'ai', auto: a, mode: m, why: c.ai[d].why, at: c.ai[d].at };
        return { v: a, src: 'auto', auto: a, mode: m };
    }
    function capOverall(asOfAuto) {   // כמו OVR: ממוצע משוקלל של התחומים שיש בהם דירוג; דורש לפחות 3 תחומים
        const rows = Object.keys(CAP_DOMAINS).map(d => ({ d, v: asOfAuto ? capAuto(d, asOfAuto) : capEffective(d).v })).filter(x => x.v != null); if (rows.length < 3) return null;
        const tw = rows.reduce((a, x) => a + CAP_DOMAINS[x.d].w, 0); return Math.round(rows.reduce((a, x) => a + CAP_DOMAINS[x.d].w * x.v, 0) / tw);
    }
    function capSeries() {   // איך הדירוג הכולל גדל לאורך השנים (לפי נוסחת ברירת המחדל, על רשומות עם תאריך)
        const ys = capsCol.all().map(e => e.start && Number(e.start.slice(0, 4))).filter(Boolean), td = localDate(), y1 = Number(td.slice(0, 4)); if (!ys.length) return [];
        const out = []; for (let y = Math.min(...ys); y <= y1; y++) { const asOf = y === y1 ? td : y + '-12-31', v = capOverall(asOf); out.push({ label: String(y), v }); } return out;
    }
    function capTraits() {
        const c = capCfg(), parts = score(monthOf(localDate())).parts, pr = parts.find(x => x.id === 'promises'), dl = parts.find(x => x.id === 'daily'), av = [pr, dl].filter(x => x && x.v != null).map(x => x.v);
        const auto = { c: av.length ? Math.round(av.reduce((a, b) => a + b, 0) / av.length) : null };   // היחיד שאפשר לגזור מהתנהגות במערכת: ביצוע הבטחות ועקביות יומית
        return Object.keys(CAP_TRAITS).map(k => { const m = c.traits[k], a = c.traitsAi[k], x = auto[k]; return { k, l: CAP_TRAITS[k], v: m != null ? m : a ? a.v : x != null ? x : null, src: m != null ? 'manual' : a ? 'ai' : x != null ? 'auto' : null, manual: m, ai: a || null, auto: x == null ? null : x }; });
    }
    function capStats() {
        const E = capsCol.all(), td = localDate(), iv = E.filter(e => e.domain === 'experience' && e.start).map(e => [e.start, e.end && !e.current ? e.end : td]).sort((a, b) => a[0].localeCompare(b[0])); let days = 0, cs = null, ce = null;
        iv.forEach(([a, b]) => { if (cs === null) { cs = a; ce = b; } else if (a <= ce) { if (b > ce) ce = b; } else { days += dayDiff(ce, cs); cs = a; ce = b; } }); if (cs !== null) days += dayDiff(ce, cs);
        return { langs: E.filter(e => e.domain === 'languages').length, courseHours: E.filter(e => e.domain === 'courses').reduce((a, e) => a + e.hours, 0), expYears: Math.round(days / 365.25 * 10) / 10, certsActive: E.filter(e => e.domain === 'certs' && (!e.expires || e.expires >= td)).length, entries: E.length };
    }
    function capTimeline(withGov) {
        const l = capsCol.all().filter(e => e.domain !== 'physical').map(e => ({ id: e.id, domain: e.domain, title: e.title, org: e.org, start: e.start, end: e.end, current: e.current, level: e.level, detail: e.detail, hours: e.hours, expires: e.expires, gov: false }));
        if (withGov) ops.all().filter(o => o.status === 'done').forEach(o => l.push({ id: 'op_' + o.id, domain: 'achievements', title: 'מבצע שהושלם: ' + o.title, org: 'ממשל אישי', start: o.doneAt, end: '', current: false, level: o.importance + 2, detail: o.note, hours: 0, expires: '', gov: true }));
        return l.sort((a, b) => (b.start || '').localeCompare(a.start || ''));
    }
    function capAiData() {
        const L = ['פרופיל יכולות של המשתמש (רשומות לפי תחום):'], E = capsCol.all();
        Object.keys(CAP_DOMAINS).forEach(d => { const r = E.filter(e => e.domain === d); L.push(CAP_DOMAINS[d].l + ' (דירוג אוטומטי ' + (capAuto(d) == null ? 'אין' : capAuto(d)) + '): ' + (r.length ? r.slice(0, 25).map(e => e.title + (e.org ? ' (' + e.org + ')' : '') + ' רמה ' + e.level + (e.start ? ', ' + e.start.slice(0, 7) : '') + (e.end ? '-' + e.end.slice(0, 7) : e.current ? '-היום' : '') + (e.value != null ? ', ' + e.value + ' ' + e.unit : '') + (e.hours ? ', ' + e.hours + ' שעות' : '')).join('; ') : 'אין רשומות')); });
        const tr = capTraits(); L.push('אישיות (הערכה עצמית 0-100): ' + tr.map(t => t.l + ' ' + (t.manual != null ? t.manual : 'לא הוזן')).join(', ')); return L.join('\n');
    }
    function capApplyAi(j) {   // j: { domains: {key:{rating,why}}, traits: {key:{rating,why}}, summary }
        const c = capCfg(), td = localDate(), o = base(j); let n = 0;
        Object.entries(base(o.domains)).forEach(([k, x]) => { const r = numOrNull(base(x).rating); if (CAP_DOMAINS[k] && r != null && r >= 0 && r <= 100 && capItems(k, td).length) { c.ai[k] = { v: Math.round(r), why: str(base(x).why, 400), at: td }; n++; } });
        Object.entries(base(o.traits)).forEach(([k, x]) => { const r = numOrNull(base(x).rating); if (CAP_TRAITS[k] && r != null && r >= 0 && r <= 100) { c.traitsAi[k] = { v: Math.round(r), why: str(base(x).why, 400), at: td }; n++; } });
        if (str(o.summary, 900)) c.summary = { text: str(o.summary, 900), at: td };
        return n || c.summary.text ? (capCfgSave(c) ? { ok: true, n } : { ok: false }) : { ok: false };
    }
    const caps = {
        DOMAINS: CAP_DOMAINS, TRAITS: CAP_TRAITS, tier: capTier, all: capsCol.all, get: capsCol.get, remove: capsCol.remove, cfg: capCfg,
        save(item) { const c = base(item), d = CAP_DOMAINS[c.domain] ? c.domain : null; if (!d || str(c.title, 160).length < 2) return null; if (c.start && c.end && c.end < c.start) return null; if (d === 'physical' && numOrNull(c.value) == null) return null; return capsCol.save(c); },
        auto: capAuto, effective: capEffective, overall: () => capOverall(), series: capSeries, traits: capTraits, stats: capStats, timeline: capTimeline, aiData: capAiData, applyAi: capApplyAi,
        history: title => capsCol.all().filter(e => e.domain === 'physical' && e.title.toLowerCase() === String(title).toLowerCase()).sort((a, b) => (a.start || '').localeCompare(b.start || '')),
        setMode(d, m) { if (!CAP_DOMAINS[d] || !['auto', 'manual', 'ai'].includes(m)) return false; const c = capCfg(); c.modes[d] = m; return capCfgSave(c); },
        setManual(d, v) { const n = numOrNull(v); if (!CAP_DOMAINS[d] || n == null || n < 0 || n > 100) return false; const c = capCfg(); c.manual[d] = Math.round(n); c.modes[d] = 'manual'; return capCfgSave(c); },
        setTrait(k, v) { if (!CAP_TRAITS[k]) return false; const c = capCfg(), n = numOrNull(v); if (n == null) delete c.traits[k]; else if (n < 0 || n > 100) return false; else c.traits[k] = Math.round(n); return capCfgSave(c); }
    };

    // ---------- סימולטור קריירה ולימודים: מטרה = רשימת דרישות (תחום + שם + רמה נדרשת); הסימולטור משווה לפרופיל היכולות ומחשב מוכנות, פערים ומסלול ----------
    // v0.11: כמה מסלולים (תרחישים) למטרה עם השוואה ומסלול מרכזי; עלות לכל דרישה, נתוני שוק (שהמשתמש מזין או הערכת AI) ותשואה על ההשקעה.
    // הערכות הזמן הן היוריסטיקה גסה (שעות לרמה לפי תחום), לא תחזית. נתוני השוק הם קלט של המשתמש או הערכה כללית של מודל, לא נתון חי.
    const CAREER_KINDS = { career: 'קריירה / תפקיד', study: 'לימודים / תואר', job: 'משרה ספציפית', skill: 'מיומנות / שפה' };
    const HRS_PER_LEVEL = { skills: 120, experience: 300, education: 400, courses: 40, languages: 180, certs: 60, soft: 80, community: 50, achievements: 100, physical: 60 };
    const cleanReq = v => (Array.isArray(v) ? v : []).slice(0, 25).map(x => { const o = base(x); return { id: str(o.id, 40) || uid(), domain: CAP_DOMAINS[o.domain] ? o.domain : 'skills', title: str(o.title, 120), need: clampInt(o.need, 1, 5, 3), weight: clampInt(o.weight, 1, 3, 2), cost: clampInt(o.cost, 0, 10000000, 0) }; }).filter(r => r.title.length >= 2);
    const cleanScen = v => (Array.isArray(v) ? v : []).slice(0, 6).map(x => { const o = base(x); return { id: str(o.id, 40) || uid(), name: str(o.name, 60), hpw: clampInt(o.hpw, 1, 60, 5), order: o.order === 'easy' ? 'easy' : 'important', skip: idList(o.skip, 25), note: str(o.note, 300) }; }).filter(x => x.name.length >= 2);
    const cleanMarket = v => { const o = base(v), n = (x, lo, hi) => { const q = numOrNull(x); return q == null || q < lo || q > hi ? null : Math.round(q); };
        return { demand: n(o.demand, 1, 5), salaryNow: n(o.salaryNow, 0, 10000000), salaryTarget: n(o.salaryTarget, 0, 10000000), note: str(o.note, 400), source: str(o.source, 160), at: dateOr(o.at, '') }; };
    const cleanMarketAi = v => { const o = base(v); if (!Object.keys(o).length) return null; const n = (x, lo, hi) => { const q = numOrNull(x); return q == null || q < lo || q > hi ? null : Math.round(q); };
        return { demand: n(o.demand, 1, 5), salaryLow: n(o.salaryLow, 0, 10000000), salaryHigh: n(o.salaryHigh, 0, 10000000), skills: (Array.isArray(o.skills) ? o.skills : []).slice(0, 8).map(x => str(x, 60)).filter(Boolean), risks: str(o.risks, 400), paths: str(o.paths, 400), note: str(o.note, 500), at: dateOr(o.at, localDate()) }; };
    // v0.60.46: קישורים ממקורות (שהמשתמש הוסיף או ש-Gemini מצא) עם משקל 1-5, וניתוח קורות חיים: פריטי ניסיון עם דמיון לדרישה (0-1) ושנים; "שנים דומות" = סכום שנים*דמיון.
    const cleanUrl = u => { const t = String(u || '').trim().slice(0, 500); return /^https?:\/\/[^\s<>"']{4,}$/i.test(t) ? t : ''; };
    const cleanLinks = v => { const seen = new Set(); return (Array.isArray(v) ? v : []).slice(0, 30).map(x => { const o = base(x), url = cleanUrl(o.url); return { id: str(o.id, 40) || uid(), url, title: str(o.title, 140), note: str(o.note, 300), weight: clampInt(o.weight, 1, 5, 3), by: o.by === 'ai' ? 'ai' : 'user', use: o.use !== false, at: dateOr(o.at, localDate()) }; }).filter(x => x.url && !seen.has(x.url) && seen.add(x.url)); };
    const cleanCv = v => { const o = base(v); if (!o.items) return null; const items = (Array.isArray(o.items) ? o.items : []).slice(0, 30).map(x => { const q = base(x), yr = numOrNull(q.years), sm = numOrNull(q.similarity); return { role: str(q.role, 100), org: str(q.org, 100), domain: CAP_DOMAINS[q.domain] ? q.domain : 'experience', years: yr == null ? 0 : Math.max(0, Math.min(50, Math.round(yr * 10) / 10)), similarity: sm == null ? 0 : Math.max(0, Math.min(1, Math.round(sm * 20) / 20)), reqId: str(q.reqId, 40), reason: str(q.reason, 240) }; }).filter(x => x.role); return { at: dateOr(o.at, localDate()), src: o.src === 'file' ? 'file' : 'paste', items, note: str(o.note, 600) }; };
    const careersCol = collection('careers', p => { const o = base(p); return { id: str(o.id, 40) || uid(), title: str(o.title, 160), kind: CAREER_KINDS[o.kind] ? o.kind : 'career', why: str(o.why, 400), target: dateOr(o.target, ''), reqs: cleanReq(o.reqs), opId: str(o.opId, 40), created: dateOr(o.created, localDate()), ai: str(o.ai, 900),
        scenarios: cleanScen(o.scenarios), mainId: str(o.mainId, 40), market: cleanMarket(o.market), marketAi: cleanMarketAi(o.marketAi), links: cleanLinks(o.links), cv: cleanCv(o.cv) }; });
    function careerMatch(r) {   // הרשומה הטובה ביותר בתחום שהשם שלה תואם (הכלה דו-כיוונית, בלי רגישות לאותיות)
        const t = r.title.toLowerCase().trim(), td = localDate();
        const hit = capsCol.all().filter(e => e.domain === r.domain && e.title.trim() && (e.title.toLowerCase().includes(t) || t.includes(e.title.toLowerCase().trim()))).map(e => ({ e, v: capEff(e, td) })).sort((a, b) => b.v - a.v)[0];
        return hit && hit.v > 0 ? { id: hit.e.id, title: hit.e.title, level: Math.round(hit.v * 10) / 10 } : null;
    }
    function careerSim(id, hpw, order, skip) {
        const c = careersCol.get(id); if (!c) return null; hpw = Math.max(1, Math.min(60, Number(hpw) || 5)); order = order === 'easy' ? 'easy' : 'important'; skip = Array.isArray(skip) ? skip : [];
        const rows = c.reqs.map(r => { const m = careerMatch(r), cur = m ? m.level : 0, gap = Math.max(0, r.need - cur), hours = Math.round(gap * HRS_PER_LEVEL[r.domain]); return { req: r, match: m, cur, gap, hours, met: gap === 0, ratio: Math.min(1, cur / r.need), skipped: skip.includes(r.id) && gap > 0 }; });
        const tw = rows.reduce((a, x) => a + x.req.weight, 0), ratioOf = (x, after) => after && !x.skipped ? 1 : x.ratio, ready = tw ? Math.round(rows.reduce((a, x) => a + x.req.weight * x.ratio, 0) / tw * 100) : null, readyAfter = tw ? Math.round(rows.reduce((a, x) => a + x.req.weight * ratioOf(x, true), 0) / tw * 100) : null;
        const steps = rows.filter(x => !x.met && !x.skipped).sort((a, b) => order === 'easy' ? a.hours - b.hours : b.req.weight - a.req.weight || a.hours - b.hours);
        let acc = 0, cost = 0; steps.forEach(x => { acc += x.hours; cost += x.req.cost; x.cumHours = acc; x.eta = addDays(localDate(), Math.ceil(acc / hpw * 7)); });
        const total = acc, td = localDate(), etaAll = steps.length ? steps[steps.length - 1].eta : td, wk = c.target ? Math.max(0, dayDiff(c.target, td)) / 7 : null, mk = c.market, up = mk.salaryNow != null && mk.salaryTarget != null ? mk.salaryTarget - mk.salaryNow : null;
        return { career: c, rows, ready, readyAfter, steps, totalHours: total, cost, hpw, order, skip, eta: etaAll, weeks: Math.round(total / hpw * 10) / 10, feasible: c.target ? etaAll <= c.target : null, neededHpw: c.target && wk > 0 ? Math.ceil(total / wk * 10) / 10 : null,
            uplift: up, payback: up != null && up > 0 && cost > 0 ? Math.round(cost / up * 10) / 10 : null, strongest: rows.filter(x => x.match).sort((a, b) => b.ratio * b.req.weight - a.ratio * a.req.weight).slice(0, 3) };
    }
    const careers = {
        KINDS: CAREER_KINDS, HRS: HRS_PER_LEVEL, all: careersCol.all, get: careersCol.get, remove: careersCol.remove, sim: careerSim, match: careerMatch,
        save(item) { const c = base(item); if (str(c.title, 160).length < 3) return null; const ex = c.id ? careersCol.get(c.id) : null; if (c.target && !(DATE_RE.test(c.target) && c.target > localDate())) return null; return careersCol.save(Object.assign({}, ex || {}, c)); },
        mainOpts(id) { const c = careersCol.get(id); if (!c) return null; const m = c.scenarios.find(x => x.id === c.mainId); return m ? { hpw: m.hpw, order: m.order, skip: m.skip, name: m.name } : null; },
        addScenario(id, o) {   // שומר תרחיש (שעות בשבוע, סדר, דרישות שמוותרים עליהן). התרחיש הראשון הופך למרכזי
            const c = careersCol.get(id); o = base(o); if (!c) return ERR0('המטרה לא נמצאה.'); if (c.scenarios.length >= 6) return ERR0('עד 6 מסלולים למטרה.'); if (str(o.name, 60).length < 2) return ERR0('תן למסלול שם (לפחות 2 תווים).');
            if (c.scenarios.some(x => x.name === str(o.name, 60))) return ERR0('כבר יש מסלול בשם הזה.'); const sc = cleanScen([o])[0]; c.scenarios = c.scenarios.concat([sc]); if (!c.mainId) c.mainId = sc.id; return careersCol.save(c) ? { ok: true, id: sc.id } : ERR0('השמירה נכשלה.');
        },
        removeScenario(id, sid) { const c = careersCol.get(id); if (!c) return false; c.scenarios = c.scenarios.filter(x => x.id !== sid); if (c.mainId === sid) c.mainId = c.scenarios.length ? c.scenarios[0].id : ''; return !!careersCol.save(c); },
        setMain(id, sid) { const c = careersCol.get(id); if (!c || !c.scenarios.some(x => x.id === sid)) return false; c.mainId = sid; return !!careersCol.save(c); },
        compare(id) {   // כל התרחישים השמורים, זה לצד זה, עם תגיות "הכי מהיר / זול / מוכן" (עובדות, לא המלצה)
            const c = careersCol.get(id); if (!c) return null; const rows = c.scenarios.map(sc => ({ sc, main: sc.id === c.mainId, sim: careerSim(id, sc.hpw, sc.order, sc.skip) })); if (!rows.length) return { rows, tags: {} };
            const best = (f, lo) => { const v = rows.map(r => f(r.sim)).filter(x => x != null); if (v.length < 2) return null; const t = v.reduce((x, y) => (lo ? y < x : y > x) ? y : x); return rows.filter(r => f(r.sim) === t).map(r => r.sc.id); };
            return { rows, tags: { fastest: best(r => r.eta, true), cheapest: best(r => r.cost, true), readiest: best(r => r.readyAfter, false), shortest: best(r => r.totalHours, true) } };
        },
        linkSave(id, l) { const c = careersCol.get(id); if (!c) return { ok: false, error: 'המטרה לא נמצאה.' }; const url = cleanUrl(l && l.url); if (!url) return { ok: false, error: 'כתובת לא תקינה (חייבת להתחיל ב-http:// או https://).' }; const i = c.links.findIndex(x => x.url === url || (l.id && x.id === l.id)); const o = Object.assign({}, i >= 0 ? c.links[i] : {}, l, { url }); if (i >= 0) c.links[i] = o; else c.links.push(o); c.links = cleanLinks(c.links); return careersCol.save(c) ? { ok: true } : { ok: false, error: 'השמירה נכשלה (עד 30 קישורים).' }; },
        linkRemove(id, lid) { const c = careersCol.get(id); if (!c) return false; c.links = c.links.filter(x => x.id !== lid); return !!careersCol.save(c); },
        linksFor(id) { const c = careersCol.get(id); return c ? c.links.filter(x => x.use).sort((a, b) => b.weight - a.weight) : []; },
        applyCv(id, j, src) { const c = careersCol.get(id); if (!c) return { ok: false }; const ids = new Set(c.reqs.map(r => r.id)), o = base(j); const cv = cleanCv({ items: (Array.isArray(o.items) ? o.items : []).map(x => Object.assign({}, base(x), { reqId: ids.has(base(x).reqId) ? base(x).reqId : '' })), note: o.note, src, at: localDate() }); if (!cv || !cv.items.length) return { ok: false }; c.cv = cv; return careersCol.save(c) ? { ok: true, n: cv.items.length } : { ok: false }; },
        cvStats(id) { const c = careersCol.get(id); if (!c || !c.cv) return null; const by = {}; let all = 0; c.cv.items.forEach(x => { const y = Math.round(x.years * x.similarity * 10) / 10; all += y; if (x.reqId) by[x.reqId] = Math.round(((by[x.reqId] || 0) + y) * 10) / 10; }); return { similarYears: Math.round(all * 10) / 10, totalYears: Math.round(c.cv.items.reduce((a, x) => a + x.years, 0) * 10) / 10, byReq: by }; },
        clearCv(id) { const c = careersCol.get(id); if (!c) return false; c.cv = null; return !!careersCol.save(c); },
        setMarket(id, m) { const c = careersCol.get(id); if (!c) return false; const x = cleanMarket(Object.assign({}, m, { at: localDate() })); c.market = x; return !!careersCol.save(c); },
        applyAiMarket(id, j) { const c = careersCol.get(id), m = cleanMarketAi(Object.assign({}, base(j), { at: localDate() })); if (!c || !m || (m.demand == null && !m.skills.length && !m.note)) return { ok: false }; c.marketAi = m; return careersCol.save(c) ? { ok: true } : { ok: false }; },
        applyAiReqs(id, j) {   // j: { reqs:[{domain,title,need,weight}], note }
            const c = careersCol.get(id), o = base(j); if (!c) return { ok: false }; const add = cleanReq(o.reqs).filter(r => !c.reqs.some(q => q.domain === r.domain && q.title.toLowerCase() === r.title.toLowerCase())); if (!add.length) return { ok: false };
            c.reqs = c.reqs.concat(add).slice(0, 25); if (str(o.note, 900)) c.ai = str(o.note, 900); return careersCol.save(c) ? { ok: true, n: add.length } : { ok: false };
        },
        toOperation(id, hpw, order, skip) {   // הופך את המסלול (בהגדרות שניתנו, או במסלול המרכזי אם לא ניתנו) למבצע עם שלב לכל פער
            const mo = hpw == null ? careers.mainOpts(id) : null, s = mo ? careerSim(id, mo.hpw, mo.order, mo.skip) : careerSim(id, hpw, order, skip); if (!s) return ERR0('המטרה לא נמצאה.'); const c = s.career;
            if (c.opId && ops.get(c.opId) && ops.get(c.opId).status === 'active') return ERR0('כבר קיים מבצע פעיל למטרה הזו.');
            if (s.steps.length < 2) return ERR0('נדרשים לפחות 2 פערים כדי לבנות מבצע (אחרת זו משימה או סוגיה).');
            const o = ops.save({ title: 'מסלול: ' + c.title + (mo ? ' (' + mo.name + ')' : ''), importance: 2, why: 'נבנה מסימולטור הקריירה. ' + s.totalHours + ' שעות משוערות בקצב ' + s.hpw + ' שעות בשבוע.', target: c.target && c.target > s.eta ? c.target : (s.eta > localDate() ? s.eta : ''),
                stages: s.steps.map(x => ({ text: x.req.title + ': מרמה ' + x.cur + ' ל-' + x.req.need + ' (כ-' + x.hours + ' שעות)', due: x.eta })) });
            if (!o) return ERR0('יצירת המבצע נכשלה.'); c.opId = o.id; careersCol.save(c); return { ok: true, opId: o.id };
        }
    };

    // ---------- ניהול לימוד שפות (v0.12): רמת CEFR לכל מיומנות (הערכה עצמית), יעד, יומן לימוד, רצף, גרף שבועי, תחזית סיום וסנכרון לכרטיס האישי ----------
    // הרמות מוצהרות על ידי המשתמש (לא נמדדות). שעות הלימוד ביומן משמשות לקצב ולרצף, לא להעלאת רמה אוטומטית.
    // השעות להגעה לכל רמה הן כלל אצבע מקורב מהוראת שפות כללית, ומשתנות מאוד בין אנשים ושפות (שפה רחוקה לדובר שלה גם דורשת יותר).
    const CEFR = ['—', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2'], CEFR_CUM_HRS = [0, 90, 190, 340, 540, 740, 990], CEFR_CAP = [0, 1, 2, 3, 4, 4, 5];
    const LANG_SKILLS = { listen: 'האזנה', speak: 'דיבור', read: 'קריאה', write: 'כתיבה' };
    const LANG_ACT = Object.assign({}, LANG_SKILLS, { vocab: 'אוצר מילים', grammar: 'דקדוק', mixed: 'שילוב' });
    const lvMap = (v, d) => { const o = base(v), r = {}; Object.keys(LANG_SKILLS).forEach(k => { r[k] = clampInt(o[k], 0, 6, d); }); return r; };
    const cleanLang = p => { const o = base(p); return { id: str(o.id, 40) || uid(), name: str(o.name, 60), why: str(o.why, 300), target: dateOr(o.target, ''), weeklyMins: clampInt(o.weeklyMins, 0, 3000, 120),
        cur: lvMap(o.cur, 0), goal: lvMap(o.goal, 4), sync: o.sync !== false, capId: str(o.capId, 40), created: dateOr(o.created, localDate()), archived: o.archived === true,
        hist: (Array.isArray(o.hist) ? o.hist : []).slice(-300).map(x => { const q = base(x); return { date: dateOr(q.date, localDate()), skill: LANG_SKILLS[q.skill] ? q.skill : 'listen', level: clampInt(q.level, 0, 6, 0) }; }) }; };
    const langsCol = collection('langs', cleanLang);
    const langLogCol = collection('langlog', p => { const o = base(p); return { id: str(o.id, 40) || uid(), langId: str(o.langId, 40), date: dateOr(o.date, localDate()), mins: clampInt(o.mins, 1, 1440, 1), act: LANG_ACT[o.act] ? o.act : 'mixed', note: str(o.note, 200) }; });
    const dowSun = d => new Date(d + 'T00:00:00').getDay(), weekStartOf = d => addDays(d, -dowSun(d));
    const langOverall = c => { const v = Object.values(c.cur); return v.reduce((a, b) => a + b, 0) / v.length; };
    function langStats(id, asOf) {
        const c = langsCol.get(id); if (!c) return null; const td = asOf || localDate(), logs = langLogCol.all().filter(l => l.langId === id && l.date <= td), byDay = {}, byAct = {};
        logs.forEach(l => { byDay[l.date] = (byDay[l.date] || 0) + l.mins; byAct[l.act] = (byAct[l.act] || 0) + l.mins; });
        const total = logs.reduce((a, l) => a + l.mins, 0), days = Object.keys(byDay).sort(), first = days[0] || null, ws = weekStartOf(td);
        const weeks = []; for (let i = 7; i >= 0; i--) { const s = addDays(ws, -7 * i); let m = 0; for (let k = 0; k < 7; k++) m += byDay[addDays(s, k)] || 0; weeks.push({ start: s, mins: m, hit: c.weeklyMins > 0 && m >= c.weeklyMins }); }
        let streak = 0, d = byDay[td] ? td : addDays(td, -1); while (byDay[d]) { streak++; d = addDays(d, -1); }
        let longest = 0, run = 0, prev = null; days.forEach(x => { run = prev && dayDiff(x, prev) === 1 ? run + 1 : 1; prev = x; if (run > longest) longest = run; });
        const heat = []; for (let w = 11; w >= 0; w--) for (let k = 0; k < 7; k++) { const dt = addDays(ws, -7 * w + k); heat.push({ date: dt, mins: dt > td ? null : (byDay[dt] || 0) }); }
        const span = first ? Math.min(28, Math.max(7, dayDiff(td, first) + 1)) : 7, last28 = logs.filter(l => dayDiff(td, l.date) < 28).reduce((a, l) => a + l.mins, 0), avgWeek = Math.round(last28 / (span / 7));
        const remH = Object.keys(LANG_SKILLS).reduce((a, k) => a + Math.max(0, CEFR_CUM_HRS[c.goal[k]] - CEFR_CUM_HRS[c.cur[k]]) / 4, 0), basis = avgWeek > 0 ? 'actual' : 'planned', wm = avgWeek > 0 ? avgWeek : c.weeklyMins;
        const wks = remH > 0 && wm > 0 ? remH * 60 / wm : null, eta = remH === 0 ? td : wks == null ? null : addDays(td, Math.ceil(wks * 7)), left = c.target ? dayDiff(c.target, td) / 7 : null;
        return { lang: c, total, hours: Math.round(total / 6) / 10, byAct, weeks, thisWeek: weeks[7].mins, streak, longest, heat, avgWeek, basis, remHours: Math.round(remH), etaWeeks: wks == null ? null : Math.round(wks * 10) / 10, eta,
            feasible: c.target && eta ? eta <= c.target : null, neededWeek: c.target && left > 0 && remH > 0 ? Math.ceil(remH * 60 / left) : null, overall: langOverall(c), overallLv: Math.round(langOverall(c)), goalLv: Math.round(langOverall({ cur: c.goal })), today: byDay[td] || 0, first, loggedDays: days.length };
    }
    const langs = {
        CEFR, CUM_HRS: CEFR_CUM_HRS, SKILLS: LANG_SKILLS, ACT: LANG_ACT, all: () => langsCol.all().sort((a, b) => Number(a.archived) - Number(b.archived) || a.name.localeCompare(b.name, 'he')), get: langsCol.get, stats: langStats, overall: langOverall,
        save(item) {
            const o = base(item), name = str(o.name, 60); if (name.length < 2) return null; const ex = o.id ? langsCol.get(o.id) : null;
            if (langsCol.all().some(x => x.name.toLowerCase() === name.toLowerCase() && x.id !== (ex && ex.id))) return null;
            if (o.target && !(DATE_RE.test(o.target) && ((ex && ex.target === o.target) || o.target > localDate()))) return null;
            const c = cleanLang(Object.assign({}, ex || {}, o, { name, hist: ex ? ex.hist : [], capId: ex ? ex.capId : '', created: ex ? ex.created : localDate() })), td = localDate();
            Object.keys(LANG_SKILLS).forEach(k => { if (ex ? c.cur[k] !== ex.cur[k] : c.cur[k] > 0) c.hist.push({ date: td, skill: k, level: c.cur[k] }); }); c.hist = c.hist.slice(-300);
            const s = langsCol.save(c); if (!s) return null; langs.syncCaps(s.id); return langsCol.get(s.id);
        },
        setLevel(id, skill, lv) { const c = langsCol.get(id); if (!c || !LANG_SKILLS[skill] || !Number.isInteger(Number(lv)) || lv < 0 || lv > 6) return false; return !!langs.save(Object.assign({}, c, { cur: Object.assign({}, c.cur, { [skill]: Number(lv) }) })); },
        remove(id) { langLogCol.all().filter(l => l.langId === id).forEach(l => langLogCol.remove(l.id)); return langsCol.remove(id); },   // רשומת הכרטיס האישי נשארת (היסטוריה); אפשר למחוק אותה שם
        syncCaps(id) {   // רמה כוללת (ממוצע 4 המיומנויות, מעוגל) -> רשומה אחת בתחום "שפות" בכרטיס האישי. לא נוצרת רשומה כל עוד אין רמה בכלל
            const c = langsCol.get(id); if (!c || !c.sync) return null; const lv = CEFR_CAP[Math.round(langOverall(c))]; if (!lv) return null; const ex = c.capId ? caps.get(c.capId) : null, hrs = Math.round(langLogCol.all().filter(l => l.langId === id).reduce((a, l) => a + l.mins, 0) / 60);
            const e = caps.save(Object.assign({ start: c.created, org: '' }, ex || {}, { domain: 'languages', title: c.name, level: lv, current: true, hours: hrs, detail: 'מתעדכן אוטומטית ממודול לימוד השפות. רמה כוללת ' + CEFR[Math.round(langOverall(c))] + ' (הערכה עצמית).' }));
            if (e && e.id !== c.capId) { c.capId = e.id; langsCol.save(c); } return e || null;
        },
        log: {
            all: id => langLogCol.all().filter(l => !id || l.langId === id).sort((a, b) => b.date.localeCompare(a.date)),
            add(o) { o = base(o); if (!langsCol.get(o.langId)) return null; const m = Number(o.mins); if (!Number.isFinite(m) || m < 1 || m > 1440) return null; const d = dateOr(o.date, localDate()); if (d > localDate()) return null;
                const r = langLogCol.save({ langId: o.langId, date: d, mins: Math.round(m), act: o.act, note: o.note }); if (r) langs.syncCaps(o.langId); return r; },
            remove(id) { const l = langLogCol.get(id); const r = langLogCol.remove(id); if (l) langs.syncCaps(l.langId); return r; }
        },
        aiData(id) {   // בלי הערות חופשיות מהיומן (עלולות לכלול פרטים אישיים)
            const s = langStats(id); if (!s) return ''; const c = s.lang, ln = x => Object.keys(LANG_SKILLS).map(k => LANG_SKILLS[k] + ' ' + CEFR[x[k]]).join(', ');
            return 'שפה: ' + c.name + '\nרמה נוכחית (הערכה עצמית): ' + ln(c.cur) + '\nיעד: ' + ln(c.goal) + (c.target ? '\nתאריך יעד: ' + c.target : '') + '\nיעד שבועי: ' + c.weeklyMins + ' דקות; בפועל בממוצע 4 שבועות: ' + s.avgWeek + ' דקות בשבוע; רצף נוכחי: ' + s.streak + ' ימים; סך הכול ' + s.hours + ' שעות ב-' + s.loggedDays + ' ימי לימוד\nחלוקת זמן לפי פעילות (דקות): ' + (Object.entries(s.byAct).map(([k, v]) => LANG_ACT[k] + ' ' + v).join(', ') || 'אין'); }
    };

    // יציבות לימוד שפות לציון (v0.13): רק עקביות לאורך זמן נספרת. חלון של 8 שבועות מלאים (ראשון-שבת) שמסתיים בשבוע האחרון שהושלם עד סוף החודש.
    // שפה נכנסת רק אם מהשבוע הראשון שבו תועד לימוד עברו לפחות 6 שבועות בחלון, ולפחות 5 מהם עם לימוד כלשהו. הערך = ממוצע (מוגבל ל-100%) של מה שנלמד מול היעד השבועי.
    // רצף ימים לא נספר (קל לנפח אותו בדקה ביום). בלי שפה שעומדת בתנאים הרכיב לא קיים והמשקלים נשארים כמקודם.
    const LEARN_MIN_WEEKS = 6, LEARN_MIN_ACTIVE = 5;
    // ---------- בונוס/קנס לימוד שפה (v0.60.46): עד +4 לנפח לימוד אמיתי, עד -4 לאי-לימוד. תקף רק לשפה פעילה עם יעד שבועי ואחרי 14 ימי רישום ===
    // דקות = המקסימום בין דקות שנרשמו ביומן לבין הערכה אוטומטית מנקודות הלימוד (כ-4 נקודות לדקה, מגבלה: הערכה גסה).
    const LANG_AUTO_PTS_PER_MIN = 4;
    // מדיניות ציון החודש (v0.60.46): הממשלה בוחרת בכל חודש אם בונוס/קנס הלימוד פעיל (ברירת מחדל: כבוי, לא אוטומטי), כמה נקודות כל צד, על איזה חלון ימים ואחרי כמה ימי חסד.
    const POL_DEF = { lang: false, bonus: true, penalty: true, bonusMax: 4, penaltyMax: 4, win: 28, grace: 14, train: true, tBonus: true, tPenalty: true, tBonusMax: 3, tPenaltyMax: 3, tTarget: 3, tPhase: 'recomp', tWin: 28, tGrace: 14 };
    const cleanPol = v => { const o = base(v); return { lang: o.lang === true, bonus: o.bonus !== false, penalty: o.penalty !== false, bonusMax: clampInt(o.bonusMax, 0, 8, 4), penaltyMax: clampInt(o.penaltyMax, 0, 8, 4), win: clampInt(o.win, 7, 90, 28), grace: clampInt(o.grace, 0, 60, 14),
        // אימונים (v0.60.46): ברירת מחדל פעיל, אבל מדיניות ישנה ששמורה בלי השדות האלה נשארת כבויה, כדי לא לשנות חודשים קיימים
        train: o.train === undefined ? false : o.train === true, tBonus: o.tBonus !== false, tPenalty: o.tPenalty !== false, tBonusMax: clampInt(o.tBonusMax, 0, 8, 3), tPenaltyMax: clampInt(o.tPenaltyMax, 0, 8, 3), tTarget: clampInt(o.tTarget, 1, 5, 3), tPhase: ['mass', 'recomp', 'cut'].includes(o.tPhase) ? o.tPhase : 'recomp', tWin: clampInt(o.tWin, 14, 90, 28), tGrace: clampInt(o.tGrace, 0, 60, 14) }; };
    const policy = { DEF: POL_DEF, get(mk) { const own = rd('policy_' + mk, null); if (own) return cleanPol(own); const prev = keysWith('policy_').map(k => k.slice(7)).filter(m => MONTH_RE.test(m) && m < mk).sort().pop(); return cleanPol(prev ? rd('policy_' + prev, POL_DEF) : POL_DEF); }, own(mk) { return rd('policy_' + mk, null) != null; }, set(mk, v) { return wr('policy_' + mk, cleanPol(v)); }, copyFrom(mk) { return policy.set(mk, policy.get(addMonths(mk, -1))); } };
    // ---------- בונוס/קנס אימונים (v0.60.46): לפי ימים שבהם סומן "בוצע" מול יעד ימי אימון בשבוע, בחלון אחורה. ברירת מחדל פעיל ובחירת הממשלה לשנות.
    // תקף רק מחודש 2026-12 ואילך, ורק אחרי tGrace ימים מהיום הראשון שבו תועד אימון שבוצע (מי שלא מתעד אימונים לא נענש). ביטול בחודש = אין השפעה בכלל.
    const TRAIN_FROM = '2026-12';
    function trainAdj(mk) {
        const P = policy.get(mk), none = { pts: 0, days: 0, expected: 0, ratio: null, off: !P.train, why: P.train ? 'אין תיעוד אימונים' : 'כבוי בחודש הזה (בחירת הממשלה)' };
        if (!P.train) return none; if (mk < TRAIN_FROM) return Object.assign({}, none, { off: true, why: 'לפני תחילת המדד' });
        try {
            const all = rd('train', {}), done = Object.keys(all || {}).filter(d => DATE_RE.test(d) && Array.isArray(all[d]) && all[d].some(e => e && e.d === true)).sort();
            if (!done.length) return none;
            const td = localDate(), end = mk + '-' + pad(daysInMonth(mk)), cut = end < td ? end : td, from = addDays(cut, -(P.tWin - 1));
            const age = dayDiff(cut, done[0]); if (age < P.tGrace) return Object.assign({}, none, { why: 'התיעוד עוד צעיר מ-' + P.tGrace + ' ימים: אין בונוס או קנס' });
            const win = Math.min(P.tWin, age + 1), days = done.filter(d => d >= from && d <= cut).length, expected = Math.round(P.tTarget * win / 7 * 10) / 10, ratio = expected > 0 ? days / expected : 0; let pts = 0;
            if (expected >= 6 && ratio >= 0.7) pts = P.tBonus ? Math.round((ratio >= 1 ? 4 : ratio >= 0.85 ? 3 : 2) * P.tBonusMax / 4) : 0;
            else if (ratio < 0.7) pts = P.tPenalty ? Math.round((ratio < 0.25 ? -4 : ratio < 0.4 ? -3 : ratio < 0.55 ? -2 : -1) * P.tPenaltyMax / 4) : 0;
            return { pts, days, expected, ratio: Math.round(ratio * 100) / 100, why: pts > 0 ? 'עקביות אימונים' : pts < 0 ? 'פחות ימי אימון מהיעד' : 'בטווח הניטרלי' };
        } catch (e) { return none; }
    }
    function langAdj(mk) {
        const P = policy.get(mk), LANG_WIN = P.win, LANG_MIN_AGE = P.grace;
        const none = { pts: 0, mins: 0, expected: 0, ratio: null, off: !P.lang, why: P.lang ? 'אין שפה פעילה עם יעד שבועי' : 'כבוי בחודש הזה (בחירת הממשלה)' };
        if (!P.lang) return none;
        try {
            const td = localDate(), end = mk + '-' + pad(daysInMonth(mk)), cut = end < td ? end : td, from = addDays(cut, -(LANG_WIN - 1));
            const act = langsCol.all().filter(c => !c.archived && c.weeklyMins > 0); if (!act.length) return none;
            let mins = 0, expected = 0, n = 0, age = 0;
            act.forEach(c => {
                const a = Math.max(0, dayDiff(cut, String(c.created || td).slice(0, 10))); age = Math.max(age, a); if (a < LANG_MIN_AGE) return; const win = Math.min(LANG_WIN, a + 1);
                let logged = 0; langLogCol.all().filter(l => l.langId === c.id && l.date >= from && l.date <= cut).forEach(l => { logged += l.mins; });
                let auto = 0; const key = /פורטוג/.test(c.name) ? 'gov_level' : /אנגל|english/i.test(c.name) ? 'gov_level_en' : null;
                if (key) { try { const o = JSON.parse(localStorage.getItem(key) || '{}'), d = o.days || {}; Object.keys(d).forEach(k => { if (k >= from && k <= cut) Object.keys(d[k] || {}).forEach(s => { auto += Number(d[k][s]) || 0; }); }); } catch (e) { } }
                mins += Math.max(logged, Math.round(auto / LANG_AUTO_PTS_PER_MIN)); expected += c.weeklyMins * win / 7; n++;
            });
            if (!n) return Object.assign({}, none, { why: 'הלימוד עוד צעיר מ-' + LANG_MIN_AGE + ' ימים: אין בונוס או קנס' });
            const ratio = expected > 0 ? mins / expected : 0; let pts = 0;
            if (expected >= 300 && ratio >= 0.7) pts = P.bonus ? Math.round((ratio >= 1 ? 4 : ratio >= 0.85 ? 3 : 2) * P.bonusMax / 4) : 0;
            else if (ratio < 0.7) pts = P.penalty ? Math.round((ratio < 0.25 ? -4 : ratio < 0.4 ? -3 : ratio < 0.55 ? -2 : -1) * P.penaltyMax / 4) : 0;
            return { pts, mins: Math.round(mins), expected: Math.round(expected), ratio: Math.round(ratio * 100) / 100, why: pts > 0 ? 'נפח לימוד אמיתי' : pts < 0 ? 'לימוד נמוך מהיעד השבועי' : 'בטווח הניטרלי' };
        } catch (e) { return none; }
    }
    function learnScore(mk) {
        try {
            const td = localDate(), end = mk + '-' + pad(daysInMonth(mk)), cut = end < td ? end : td, w0 = weekStartOf(cut), last = addDays(w0, 6) <= cut ? w0 : addDays(w0, -7); let sum = 0, n = 0;
            langsCol.all().filter(c => !c.archived && c.weeklyMins > 0).forEach(c => {
                const by = {}; langLogCol.all().filter(l => l.langId === c.id && l.date <= cut).forEach(l => { const w = weekStartOf(l.date); by[w] = (by[w] || 0) + l.mins; }); const first = Object.keys(by).sort()[0]; if (!first) return;
                const win = []; for (let i = 7; i >= 0; i--) win.push(addDays(last, -7 * i)); const cnt = win.filter(w => w >= first && w <= last);
                if (cnt.length < LEARN_MIN_WEEKS || cnt.filter(w => by[w] > 0).length < LEARN_MIN_ACTIVE) return;
                sum += cnt.reduce((a, w) => a + Math.min(1, (by[w] || 0) / c.weeklyMins), 0) / cnt.length * 100; n++;
            });
            return n ? Math.round(sum / n) : null;
        } catch (e) { return null; }
    }

    // ---------- שאלונים (v0.13): (1) שאלון אישיות קצר וקבוע, בנוסח TIPI (10 היגדים, סולם 1-7), בלי AI; (2) שאלוני רפלקציה שה-AI מייצר לפי נושא והקשר המערכת ומנתח אחרי המענה ----------
    // כלי רפלקציה, לא אבחון. שאלון קצר מאוד פחות אמין משאלונים ארוכים, ותשובות עצמיות מוטות. התכונות מוחלות על הכרטיס האישי רק בלחיצה מפורשת.
    const TIPI = [['אני מוחצן/ת ונלהב/ת', 'e', 0], ['אני ביקורתי/ת ונוטה לריב', 'a', 1], ['אני אמין/ה ומשמעתי/ת', 'c', 0], ['אני נלחץ/ת או נסער/ת בקלות', 's', 1], ['אני פתוח/ה לחוויות חדשות ולרעיונות מורכבים', 'o', 0],
        ['אני מסוגר/ת ושקט/ה', 'e', 1], ['אני אמפתי/ת וחם/ה', 'a', 0], ['אני מבולגן/ת ופזור/ה', 'c', 1], ['אני רגוע/ה ויציב/ה רגשית', 's', 0], ['אני שמרן/ית ולא יצירתי/ת', 'o', 1]];
    const QUIZ_TOPICS = { month: 'רפלקציה על החודש האחרון', values: 'ערכים ועדיפויות בחיים', balance: 'איזון בין עבודה, משפחה ומנוחה', habits: 'הרגלים, ריכוז וניהול זמן', direction: 'כיוון מקצועי ולמידה' };
    const cleanQs = v => { const seen = new Set(); return (Array.isArray(v) ? v : []).slice(0, 12).map((x, i) => { const o = base(x), type = o.type === 'text' ? 'text' : 'scale', max = type === 'scale' ? (clampInt(o.max, 5, 7, 5)) : 0;
        return { id: str(o.id, 20) || 'q' + (i + 1), text: str(o.text, 220), type, min: type === 'scale' ? 1 : 0, max, lo: str(o.lo, 40), hi: str(o.hi, 40) }; }).filter(q => q.text.length >= 6 && !seen.has(q.text) && seen.add(q.text)).map((q, i) => Object.assign(q, { id: 'q' + (i + 1) })); };
    const quizCol = collection('quizzes', p => { const o = base(p), qs = cleanQs(o.questions), ans = {}, a = base(o.answers); qs.forEach(q => { const x = a[q.id]; if (q.type === 'text') { if (typeof x === 'string' && x.trim()) ans[q.id] = str(x, 600); } else if (Number.isInteger(Number(x)) && x !== '' && x !== null && Number(x) >= q.min && Number(x) <= q.max) ans[q.id] = Number(x); });
        const tr = base(o.traits), traits = {}; Object.keys(CAP_TRAITS).forEach(k => { const n = numOrNull(tr[k]); if (n != null && n >= 0 && n <= 100) traits[k] = Math.round(n); }); const r = base(o.result);
        return { id: str(o.id, 40) || uid(), kind: o.kind === 'tipi' ? 'tipi' : 'ai', title: str(o.title, 100), topic: str(o.topic, 160), created: dateOr(o.created, localDate()), questions: qs, answers: ans, done: o.done === true, doneAt: dateOr(o.doneAt, ''),
            traits: Object.keys(traits).length ? traits : null, applied: o.applied === true, result: str(r.text, 3000) ? { text: str(r.text, 3000), at: dateOr(r.at, localDate()) } : null }; });
    function tipiScore(ans) { const r = {}, by = {}; TIPI.forEach((t, i) => { const v = Number(ans['q' + (i + 1)]); if (!Number.isFinite(v)) return; (by[t[1]] = by[t[1]] || []).push(t[2] ? 8 - v : v); });
        Object.keys(by).forEach(k => { if (by[k].length === 2) r[k] = Math.round(((by[k][0] + by[k][1]) / 2 - 1) / 6 * 100); }); return r; }
    const quiz = {
        TIPI, TOPICS: QUIZ_TOPICS, all: () => quizCol.all().sort((a, b) => (b.created + b.id).localeCompare(a.created + a.id)), get: quizCol.get, remove: quizCol.remove, tipiScore,
        startTipi() { return quizCol.save({ kind: 'tipi', title: 'שאלון אישיות קצר', questions: TIPI.map(t => ({ text: t[0], type: 'scale', max: 7, lo: 'בכלל לא מתאים', hi: 'מתאים מאוד' })) }); },
        startAi(title, topic, j) { const qs = cleanQs(base(j).questions); if (qs.length < 4) return { ok: false, error: 'ה-AI לא החזיר לפחות 4 שאלות תקינות.' }; const q = quizCol.save({ kind: 'ai', title: str(title, 100) || 'שאלון רפלקציה', topic: str(topic, 160), questions: qs }); return q ? { ok: true, id: q.id, n: qs.length } : { ok: false, error: 'השמירה נכשלה.' }; },
        answer(id, qid, val) { const q = quizCol.get(id); if (!q || q.done) return false; const d = q.questions.find(x => x.id === qid); if (!d) return false;
            if (d.type === 'text') { if (typeof val !== 'string') return false; if (val.trim()) q.answers[qid] = val.trim(); else delete q.answers[qid]; } else { const n = Number(val); if (!Number.isInteger(n) || n < d.min || n > d.max) return false; q.answers[qid] = n; } return !!quizCol.save(q); },
        progress(id) { const q = quizCol.get(id); return q ? { n: Object.keys(q.answers).length, total: q.questions.length } : null; },
        finish(id) { const q = quizCol.get(id); if (!q || q.done) return { ok: false, error: 'השאלון לא נמצא או כבר הושלם.' }; const p = quiz.progress(id);
            if (q.kind === 'tipi' ? p.n < p.total : p.n < Math.ceil(p.total * 0.7)) return { ok: false, error: q.kind === 'tipi' ? 'צריך לענות על כל 10 ההיגדים.' : 'ענה לפחות על 70% מהשאלות.' };
            q.done = true; q.doneAt = localDate(); if (q.kind === 'tipi') q.traits = tipiScore(q.answers); return quizCol.save(q) ? { ok: true } : { ok: false, error: 'השמירה נכשלה.' }; },
        applyTraits(id) { const q = quizCol.get(id); if (!q || q.kind !== 'tipi' || !q.done || !q.traits) return false; Object.keys(q.traits).forEach(k => caps.setTrait(k, q.traits[k])); q.applied = true; return !!quizCol.save(q); },
        prevTipi(id) { const l = quiz.all().filter(x => x.kind === 'tipi' && x.done && x.id !== id); const q = quizCol.get(id); return l.filter(x => !q || x.doneAt <= (q.doneAt || '9999'))[0] || null; },
        setResult(id, text) { const q = quizCol.get(id); if (!q || !q.done || !str(text, 3000)) return false; q.result = { text: str(text, 3000), at: localDate() }; return !!quizCol.save(q); },
        aiData(id) { const q = quizCol.get(id); if (!q) return ''; return 'שאלון: ' + q.title + (q.topic ? ' (נושא: ' + q.topic + ')' : '') + '\n' + q.questions.map(d => '- ' + d.text + (d.type === 'scale' ? ' [סולם ' + d.min + '-' + d.max + (d.lo ? ', ' + d.min + '=' + d.lo + ', ' + d.max + '=' + d.hi : '') + ']' : '') + ': ' + (q.answers[d.id] == null ? '(לא נענתה)' : q.answers[d.id])).join('\n') + (q.traits ? '\nציוני תכונות מחושבים (0-100): ' + Object.keys(q.traits).map(k => CAP_TRAITS[k] + ' ' + q.traits[k]).join(', ') : ''); }
    };

    // ---------- "במה התקדמתי": סיכום עובדתי של מה שקרה בטווח (לא ציון). מקור אחד גם לדף הסיכום וגם ל-AI ----------
    function progressRange(from, to) {
        const td = localDate(), end = to < td ? to : td, inR = d => !!d && d >= from && d <= to, tp = t => taskPids(t)[0] || '';
        const T = tasksCol.all(), tDone = T.filter(t => t.done && !t.cancelled && inR(t.doneAt)), tCanc = T.filter(t => t.cancelled && inR(t.cancelledAt));
        const pDone = promises.all().filter(p => p.status === 'done' && inR(p.doneAt)), pDrop = promises.all().filter(p => p.status === 'dropped' && inR(p.droppedAt));
        const iRes = issuesCol.all().filter(i => i.status === 'resolved' && inR(i.resolvedAt)), iDrop = issuesCol.all().filter(i => i.status === 'dropped' && inR(i.droppedAt));
        const stages = []; opsCol.all().forEach(o => o.stages.forEach(q => { if (q.done && inR(q.doneAt)) stages.push({ op: o, s: q }); }));
        const oDone = opsCol.all().filter(o => o.status === 'done' && inR(o.doneAt)), id = ideas.all().filter(i => inR(i.created)), wDone = wishCol.all().filter(w => w.done && inR(w.doneAt));
        const dc = decisions.all().filter(d => inR(d.decidedAt)), mins = timeCol.all().filter(x => inR(x.date)).reduce((a, x) => a + x.mins, 0);
        let dPlan = 0, dDone = 0, rPlan = 0, rDone = 0;
        for (let ds = from, k = 0; ds <= end && k < 370; ds = addDays(ds, 1), k++) { const l = daily.get(ds); dPlan += l.length; dDone += l.filter(x => x.done).length; const r = routines.forDay(ds); rPlan += r.length; rDone += r.filter(x => x.done).length; }
        const byP = {}, bump = (pid, k) => { const r = byP[pid || ''] = byP[pid || ''] || { tasks: 0, promises: 0, issues: 0, stages: 0 }; r[k]++; };
        tDone.forEach(t => { const ps = taskPids(t); (ps.length ? ps : ['']).forEach(p => bump(p, 'tasks')); }); pDone.forEach(p => bump(p.pid, 'promises')); iRes.forEach(i => bump(i.pid, 'issues')); stages.forEach(x => bump(x.op.pid, 'stages'));
        const hl = [].concat(pDone.map(p => ({ kind: 'promise', text: p.text, at: p.doneAt })), oDone.map(o => ({ kind: 'op', text: o.title, at: o.doneAt })), stages.map(x => ({ kind: 'stage', text: x.op.title + ' › ' + x.s.text, at: x.s.doneAt })),
            iRes.map(i => ({ kind: 'issue', text: i.title, at: i.resolvedAt })), wDone.map(w => ({ kind: 'wish', text: w.text, at: w.doneAt }))).sort((a, b) => b.at.localeCompare(a.at));
        const winsR = winsCol.all().filter(w => inR(w.date)); return { from, to, wins: winsR, counts: { wins: winsR.length, tasks: tDone.length, tasksCancelled: tCanc.length, promises: pDone.length, promisesDropped: pDrop.length, issues: iRes.length, issuesDropped: iDrop.length, stages: stages.length, ops: oDone.length, ideas: id.length, adopted: id.filter(i => i.status === 'adopted').length, decisions: dc.length, wish: wDone.length, mins, dailyPlanned: dPlan, dailyDone: dDone, routinesPlanned: rPlan, routinesDone: rDone },
            byPortfolio: byP, highlights: hl.slice(0, 15) };
    }
    function progressSummary(mk) {
        if (!MONTH_RE.test(mk || '')) mk = monthOf(localDate());
        const cur = progressRange(mk + '-01', mk + '-' + pad(daysInMonth(mk))), pm = addMonths(mk, -1), prev = progressRange(pm + '-01', pm + '-' + pad(daysInMonth(pm))), delta = {};
        Object.keys(cur.counts).forEach(k => { delta[k] = cur.counts[k] - prev.counts[k]; });
        const act = promises.all().filter(p => p.month === mk && p.status !== 'dropped');
        return { mk, partial: mk === monthOf(localDate()), cur, prev, delta, active: { promises: act.length, avgProgress: act.length ? Math.round(act.reduce((a, p) => a + p.progress, 0) / act.length) : null, ops: opsCol.all().filter(o => o.status === 'active').length, openIssues: issuesCol.all().filter(i => ['open', 'handling'].includes(i.status) && i.kind === 'issue').length } };
    }

    // ---------- מעקב הרגלים (v0.44) ----------
    // הרגל = פעולה קטנה שחוזרת כל יום. "יציב" רק אחרי 66 ימים מההתחלה עם 80% ומעלה בטווח (66 ימים הוא חציון מחקר אחד על הרגלים, עם טווח רחב מאוד של 18 עד 254; זה סף שרירותי שלי ולא הוכחה).
    const HAB_DAYS = 66, HAB_RATE = 80;
    const habCol = collection('habits', p => { const o = base(p), seen = {}, days = (Array.isArray(o.days) ? o.days : []).filter(d => DATE_RE.test(d) && !seen[d] && (seen[d] = 1)).sort().slice(-800); return { id: str(o.id, 40) || uid(), name: str(o.name, 80), pid: str(o.pid, 40), created: dateOr(o.created, localDate()), days, paused: o.paused === true }; });
    const habits = {
        MIN_DAYS: HAB_DAYS, MIN_RATE: HAB_RATE, all: () => habCol.all().sort((a, b) => a.created.localeCompare(b.created) || a.id.localeCompare(b.id)), get: habCol.get, remove: habCol.remove,
        add(name, pid) { name = str(name, 80); if (name.length < 3) return ERR0('נסח את ההרגל (לפחות 3 תווים).'); if (habCol.all().some(h => h.name === name)) return ERR0('הרגל כזה כבר קיים.'); return { ok: true, item: habCol.save({ name, pid: pid || '' }) }; },
        toggle(id, ds) { const h = habCol.get(id); ds = ds || localDate(); if (!h || !DATE_RE.test(ds) || ds > localDate()) return null; h.days = h.days.includes(ds) ? h.days.filter(d => d !== ds) : h.days.concat(ds); return habCol.save(h); },
        setPaused(id, v) { const h = habCol.get(id); if (!h) return null; h.paused = v === true; return habCol.save(h); },
        // streak: ימים רצופים עד היום (או עד אתמול אם היום עוד לא סומן, כדי שלא יתאפס באמצע היום). best: הרצף הארוך ביותר. rate: אחוז ימים מסומנים מתוך N הימים האחרונים (לא לפני תחילת ההרגל).
        stats(h, today) { today = today || localDate(); const set = new Set(h.days); let st = 0, d = set.has(today) ? today : addDays(today, -1); while (set.has(d)) { st++; d = addDays(d, -1); }
            let best = 0, run = 0, prev = ''; h.days.forEach(x => { run = prev && addDays(prev, 1) === x ? run + 1 : 1; if (run > best) best = run; prev = x; });
            const span = (n) => { const from = addDays(today, -(n - 1)), start = from < h.created ? h.created : from; let len = 0, c = start; while (c <= today) { len++; c = addDays(c, 1); } return len ? Math.round(h.days.filter(x => x >= start && x <= today).length / len * 100) : 0; };
            const age = Math.round((new Date(today + 'T00:00:00') - new Date(h.created + 'T00:00:00')) / 864e5) + 1, rate66 = span(HAB_DAYS);
            return { streak: st, best, total: h.days.length, age, rate7: span(7), rate30: span(30), rate66, doneToday: set.has(today), stable: age >= HAB_DAYS && rate66 >= HAB_RATE }; }
    };

    // ---------- מועצה מייעצת (v0.44) ----------
    // מושבים: יועצים אמיתיים (kind 'human', את הדעה מקליד המשתמש) או עדשות AI (kind 'ai', הערכה של מודל). דעות AI אינן קולות עצמאיים: אותו מודל, ולכן הן קשורות זו לזו. לא משפיע על הציון.
    const CN_STANCES = { for: 'בעד', against: 'נגד', mixed: 'מעורב' }, CN_FOLLOW = { yes: 'פעלתי לפי המועצה', no: 'פעלתי נגד המועצה', partly: 'חלקית' }, CN_OUT = { good: 'טוב', mixed: 'מעורב', bad: 'רע' }, CN_MIN = 5;
    const seatCol = collection('council_seats', p => { const o = base(p); return { id: str(o.id, 40) || uid(), name: str(o.name, 60), lens: str(o.lens, 240), kind: o.kind === 'human' ? 'human' : 'ai', created: dateOr(o.created, localDate()) }; });
    const viewClean = v => { const o = base(v); return { seat: str(o.seat, 40), name: str(o.name, 60), kind: o.kind === 'human' ? 'human' : 'ai', stance: CN_STANCES[o.stance] ? o.stance : 'mixed', text: str(o.text, 1200) }; };
    const sesCol = collection('council_sessions', p => { const o = base(p); return { id: str(o.id, 40) || uid(), date: dateOr(o.date, localDate()), question: str(o.question, 200), context: str(o.context, 1500), decisionId: str(o.decisionId, 40), views: (Array.isArray(o.views) ? o.views : []).map(viewClean).filter(v => v.seat && v.text).slice(0, 12), decision: str(o.decision, 500), followed: CN_FOLLOW[o.followed] ? o.followed : '', outcome: CN_OUT[o.outcome] ? o.outcome : '', outcomeNote: str(o.outcomeNote, 400), outcomeAt: dateOr(o.outcomeAt, '') }; });
    const council = {
        STANCES: CN_STANCES, FOLLOW: CN_FOLLOW, OUTCOME: CN_OUT, MIN_N: CN_MIN, DEFAULT_LENSES: [['המבקר', 'מחפש את הכשל: מה הכי סביר שיישבר בתוכנית ומה לא נבדק.'], ['הטווח הארוך', 'שואל איך זה ייראה בעוד שנה ובעוד חמש שנים, ומה זה עושה לאפשרויות פתוחות.'], ['הערכים', 'בודק אם זה מתאים למה שהמשתמש כתב שחשוב לו, ומה מתפשר.'], ['הפרקטי', 'מה באמת ייעשה ביום-יום, בלי אידיאליזציה: זמן, אנרגיה, חיכוך.']],
        seats: () => seatCol.all().sort((a, b) => a.created.localeCompare(b.created) || a.id.localeCompare(b.id)), seat: seatCol.get, removeSeat: seatCol.remove,
        addSeat(name, lens, kind) { name = str(name, 60); if (name.length < 2) return ERR0('שם היועץ: לפחות 2 תווים.'); if (seatCol.all().some(x => x.name === name)) return ERR0('יועץ בשם הזה כבר קיים.'); if (seatCol.all().length >= 8) return ERR0('עד 8 יועצים.'); return { ok: true, item: seatCol.save({ name, lens, kind }) }; },
        addDefaults() { let n = 0; council.DEFAULT_LENSES.forEach(([nm, ln]) => { if (council.addSeat(nm, ln, 'ai').ok) n++; }); return n; },
        sessions: () => sesCol.all().sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id)), session: sesCol.get, removeSession: sesCol.remove,
        open(question, context, decisionId) { question = str(question, 200); if (question.length < 5) return ERR0('נסח את השאלה (לפחות 5 תווים).'); return { ok: true, item: sesCol.save({ question, context, decisionId }) }; },
        // מושב שנפתח מהחלטה בקבינט: אם כבר קיים מושב להחלטה הזו, מחזיר אותו (בלי כפילות). הרקע נבנה מהחלטה פתוחה בלבד.
        fromDecision(did) { const d = decisions.get(did); if (!d) return ERR0('ההחלטה לא נמצאה.'); const ex = sesCol.all().find(x => x.decisionId === did); if (ex) return { ok: true, item: ex, existing: true };
            const ctx = [d.context, d.options.length ? 'אפשרויות: ' + d.options.map((o, i) => (i + 1) + ') ' + o.text).join(' ; ') : ''].filter(Boolean).join('\n'); return council.open(d.title.length >= 5 ? d.title : 'החלטה: ' + d.title, ctx, did); },
        // דעה של יועץ אנושי שהמשתמש מקליד (מחליפה דעה קודמת של אותו מושב)
        setView(id, seatId, stance, text) { const s = sesCol.get(id), seat = seatCol.get(seatId); if (!s || !seat) return ERR0('לא נמצא.'); text = str(text, 1200); if (!text) return ERR0('כתוב את דעת היועץ.'); s.views = s.views.filter(v => v.seat !== seatId).concat({ seat: seatId, name: seat.name, kind: seat.kind, stance, text }); return { ok: true, item: sesCol.save(s) }; },
        // קלט מודל: JSON של [{seat: מספר סידורי 1..n בין מושבי ה-AI שנשלחו, stance, text}]. הקוד מאמת: מספר לא קיים או כפול נזרק, טקסט ריק נזרק. לא סומכים על המודל לגבי מזהים.
        applyAi(id, aiSeatIds, raw) { const s = sesCol.get(id); if (!s) return ERR0('לא נמצא.'); let arr; try { arr = typeof raw === 'string' ? JSON.parse(String(raw).replace(/^```(?:json)?\s*|\s*```$/g, '')) : raw; } catch (e) { return ERR0('תשובת המודל אינה JSON תקין.'); }
            if (arr && !Array.isArray(arr) && Array.isArray(arr.views)) arr = arr.views; if (!Array.isArray(arr)) return ERR0('תשובת המודל אינה רשימה.');
            const seen = {}, add = []; arr.forEach(x => { const o = base(x), n = Math.round(Number(o.seat)), sid = aiSeatIds[n - 1], seat = sid && seatCol.get(sid), text = str(o.text, 1200); if (!seat || seen[n] || !text) return; seen[n] = 1; add.push({ seat: sid, name: seat.name, kind: 'ai', stance: CN_STANCES[o.stance] ? o.stance : 'mixed', text }); });
            if (!add.length) return ERR0('המודל לא החזיר אף דעה תקינה.'); s.views = s.views.filter(v => v.kind !== 'ai' || !add.some(a => a.seat === v.seat)).concat(add); return { ok: true, item: sesCol.save(s), n: add.length }; },
        // סיכום מחושב: ספירה לפי עמדה, קול מתנגד (מיעוט), והאם יש רק קולות AI (תלויים זה בזה)
        summary(s) { const c = { for: 0, against: 0, mixed: 0 }; s.views.forEach(v => { c[v.stance]++; }); const n = s.views.length; let top = null; if (n) { const m = Math.max(c.for, c.against, c.mixed); const ks = Object.keys(c).filter(k => c[k] === m); top = ks.length === 1 ? ks[0] : null; }
            return { n, counts: c, majority: top, dissent: top ? s.views.filter(v => v.stance !== top && v.stance !== 'mixed') : [], onlyAi: n > 0 && s.views.every(v => v.kind === 'ai'), humans: s.views.filter(v => v.kind === 'human').length }; },
        decide(id, decision, followed) { const s = sesCol.get(id); if (!s) return ERR0('לא נמצא.'); decision = str(decision, 500); if (decision.length < 3) return ERR0('כתוב מה החלטת.'); if (!CN_FOLLOW[followed]) return ERR0('בחר אם פעלת לפי המועצה.'); s.decision = decision; s.followed = followed; return { ok: true, item: sesCol.save(s) }; },
        review(id, outcome, note) { const s = sesCol.get(id); if (!s || !s.followed) return ERR0('קודם רשום החלטה.'); if (!CN_OUT[outcome]) return ERR0('בחר תוצאה.'); s.outcome = outcome; s.outcomeNote = note; s.outcomeAt = localDate(); return { ok: true, item: sesCol.save(s) }; },
        // רשומה: איך יצאו החלטות שבהן פעלת לפי המועצה מול נגדה. מוצג רק מ-5 החלטות סגורות ומעלה בקבוצה, ועדיין זה סיפורים אישיים ולא ניסוי: הקשר סיבתי לא מוכח.
        record() { const l = sesCol.all().filter(s => s.followed && s.outcome), g = k => { const a = l.filter(s => (k === 'with' ? s.followed === 'yes' : s.followed === 'no')); return { n: a.length, good: a.filter(s => s.outcome === 'good').length, bad: a.filter(s => s.outcome === 'bad').length, enough: a.length >= CN_MIN }; }; return { closed: l.length, with: g('with'), against: g('no') }; }
    };

    // ---------- גיבוי ושחזור (הנעילה לעולם לא נכללת) ----------
    function exportAll() {
        const out = {};
        try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith(PREFIX) && !SECRET_KEYS.includes(k)) out[k] = localStorage.getItem(k); } } catch (e) {}
        if (!Object.keys(out).length) { alert('אין נתונים לגיבוי עדיין.'); return; }
        const url = URL.createObjectURL(new Blob([JSON.stringify(out, null, 2)], { type: 'application/json' }));
        const a = document.createElement('a'); a.href = url; a.download = 'gov_backup_' + localDate() + '.json'; a.click(); URL.revokeObjectURL(url);
    }
    function importAll(file, cb) {
        const r = new FileReader();
        r.onerror = () => cb(0, 'לא ניתן לקרוא את הקובץ.');
        r.onload = ev => {
            try {
                const data = JSON.parse(ev.target.result);
                if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('bad');
                let n = 0;
                Object.entries(data).forEach(([k, v]) => { if (k.startsWith(PREFIX) && !SECRET_KEYS.includes(k) && typeof v === 'string') { JSON.parse(v); localStorage.setItem(k, v); n++; } });
                if (n) changed();
                cb(n, n ? null : 'לא נמצאו נתוני ממשל אישי בקובץ.');
            } catch (e) { cb(0, 'קובץ לא תקין. ודא שזה קובץ גיבוי שיוצא מהמערכת.'); }
        };
        r.readAsText(file);
    }

    // ---------- תיקי ברירת מחדל ----------
    const DEFAULT_PORTFOLIOS = [
        ['finance', '💰', 'תיק האוצר', 'אריה קורן', 'שמרן ומדויק'], ['health', '💪', 'תיק הבריאות והספורט', 'נועה ברק', 'מעודדת אך דורשת'],
        ['education', '📚', 'תיק החינוך והלמידה', 'פרופ׳ שרה לביא', 'סקרנית ושיטתית'], ['career', '💼', 'תיק הקריירה והעבודה', 'יונתן שפירא', 'פרקטי ותחרותי'],
        ['society', '🤝', 'תיק היחסים והחברה', 'מיכל אדמון', 'אמפתית וישירה'], ['foreign', '🌐', 'תיק החוץ', 'השגריר דוד רום', 'דיפלומט זהיר'],
        ['style', '👔', 'תיק הסגנון והמראה', 'לילך אורן', 'מקפידה על פרטים'], ['time', '⏱️', 'תיק הזמן והארגון', 'עמית גל', 'קפדן'],
        ['mind', '🧠', 'תיק הנפש והרוח', 'ד״ר רות חן', 'רגועה ושואלת שאלות'], ['home', '🏠', 'תיק הבית והסביבה', 'אורי נחמיאס', 'מעשי']
    ];
    try { if (localStorage.getItem(PREFIX + 'portfolios') === null) wr('portfolios', DEFAULT_PORTFOLIOS.map(d => ({ id: d[0], icon: d[1], name: d[2], minister: d[3], style: d[4], mission: '', builtin: true }))); } catch (e) {}

    try { ministers.ensure(); } catch (e) {}


    /* מד אחוזים גרפי (טבעת SVG מונפשת). pct 0-100; opts: size (px), color, label (טקסט קטן מתחת למספר), w (עובי) */
    function gauge(pct, o) {
        o = o || {}; const p = Math.max(0, Math.min(100, Math.round(Number(pct) || 0))), size = o.size || 64, w = o.w || Math.max(5, Math.round(size / 8)), r = (size - w) / 2, C = 2 * Math.PI * r, off = C * (1 - p / 100);
        const col = o.color || (p >= 80 ? '#34d399' : p >= 50 ? '#fbbf24' : p >= 25 ? '#fb923c' : '#f87171'), id = 'gg' + Math.random().toString(36).slice(2, 8), fs = Math.round(size * (o.label ? 0.26 : 0.3));
        if (typeof document !== 'undefined' && !document.getElementById('gov-gauge-css')) { const st = document.createElement('style'); st.id = 'gov-gauge-css'; st.textContent = '@keyframes govg{from{stroke-dashoffset:var(--c)}}.govg-arc{animation:govg .9s cubic-bezier(.2,.8,.2,1)}@media (prefers-reduced-motion:reduce){.govg-arc{animation:none}}'; document.head.appendChild(st); }
        return `<svg role="img" aria-label="${p}%" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" style="flex:none;display:inline-block"><defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${col}" stop-opacity=".65"/><stop offset="1" stop-color="${col}"/></linearGradient></defs>`
            + `<circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="#334155" stroke-width="${w}" opacity=".6"/>`
            + (p > 0 ? `<circle class="govg-arc" cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="url(#${id})" stroke-width="${w}" stroke-linecap="round" stroke-dasharray="${C.toFixed(2)}" stroke-dashoffset="${off.toFixed(2)}" transform="rotate(-90 ${size / 2} ${size / 2})" style="--c:${C.toFixed(2)}"/>` : '')
            + `<text x="50%" y="${o.label ? '47%' : '50%'}" text-anchor="middle" dominant-baseline="central" fill="#f8fafc" font-weight="800" font-size="${fs}" font-family="Rubik,sans-serif">${p}<tspan font-size="${Math.round(fs * 0.6)}">%</tspan></text>`
            + (o.label ? `<text x="50%" y="70%" text-anchor="middle" dominant-baseline="central" fill="#94a3b8" font-size="${Math.round(size * 0.13)}" font-family="Rubik,sans-serif">${esc(o.label)}</text>` : '') + `</svg>`;
    }
    try { tasks.sweepOrphans(); tasks.revertAuto(); } catch (e) { /* לא חוסם טעינה */ }

    // ---------- עיתונות (v0.29): מהדורת עיתון מנתוני אמת + מסיבות עיתונאים (AI) ----------
    const pressCol = collection('pressconf', p => { const o = base(p); return { id: str(o.id, 40) || uid(), at: dateOr(o.at, localDate()), model: str(o.model, 60), summary: str(o.summary, 600), kind: o.kind === 'interview' ? 'interview' : 'conf', topic: str(o.topic, 100), style: ['friendly', 'neutral', 'hostile'].includes(o.style) ? o.style : 'neutral',
        items: (Array.isArray(o.items) ? o.items : []).slice(0, 8).map(x => { x = base(x); return { q: str(x.q, 300), tone: x.tone === 'hostile' ? 'hostile' : 'friendly', a: str(x.a, 1200), verdict: str(x.verdict, 350), quote: str(x.quote, 300), flag: ['ok', 'gap', 'contradiction'].includes(x.flag) ? x.flag : '' }; }).filter(x => x.q) }; });
    const normQ = t => String(t || '').replace(/\s+/g, ' ').trim();
    const press = {
        // מהדורה שבועית (7 ימים עד `to`) שנבנית רק מנתוני המערכת. בלי AI ובלי המצאות.
        edition(to, span) {
            span = span === 1 ? 1 : 7; const W = span === 1 ? 'היום' : 'השבוע'; to = dateOr(to, localDate()); const from = addDays(to, -(span - 1)), td = localDate(), mk = monthOf(to), inR = d => d && d >= from && d <= to, items = [];
            const T = tasksCol.all().filter(t => !t.cancelled), done = T.filter(t => t.done && inR(t.doneAt)), late = done.filter(t => t.due && t.doneAt > t.due);
            const missed = T.filter(t => !t.done && !t.expired && t.due && inR(t.due) && t.due < td), expired = T.filter(t => t.expired && !t.done && inR(t.expiredAt));
            const sc = score(mk), P = promises.all().filter(p => p.month === mk && p.status !== 'dropped'), I = issuesCol.all();
            const hrs = Math.round(Object.values(timelog.byPortfolio(from, to)).reduce((a, b) => a + b, 0) / 6) / 10;
            if (done.length) items.push({ tone: 'good', w: 40 + done.length, h: done.length === 1 ? 'משימה אחת הושלמה '+W : done.length + ' משימות הושלמו '+W, sub: late.length ? late.length + ' מהן באיחור.' : 'כולן במועדן או לפניו.' });
            if (missed.length) items.push({ tone: 'bad', w: 55 + missed.length * 2, h: missed.length + ' משימות הוחמצו '+W, sub: missed.slice(0, 3).map(t => '"' + t.text + '"').join(', ') + (missed.length > 3 ? ' ועוד.' : '.') });
            if (expired.length) items.push({ tone: 'bad', w: 50 + expired.length, h: expired.length + ' משימות הוכרזו כפגות תוקף', sub: 'נספרות כהחמצה בציון.' });
            const opened = I.filter(i => inR(i.created)), solved = I.filter(i => i.status === 'resolved' && inR(i.resolvedAt));
            if (opened.length) items.push({ tone: 'bad', w: 45 + opened.length * 3, h: opened.length === 1 ? 'סוגיה חדשה עלתה על הפרק' : opened.length + ' סוגיות חדשות על הפרק', sub: opened.slice(0, 3).map(i => '"' + i.title + '"').join(', ') + '.' });
            if (solved.length) items.push({ tone: 'good', w: 60 + solved.length * 3, h: solved.length === 1 ? 'סוגיה נפתרה' : solved.length + ' סוגיות נפתרו', sub: solved.slice(0, 3).map(i => '"' + i.title + '"').join(', ') + '.' });
            const dayOfM = Number(to.slice(8)), dim = daysInMonth(mk), stuck = P.filter(p => ['open', 'progress'].includes(p.status) && p.priority === 1 && p.progress < (dayOfM / dim) * 100 - 25);
            if (stuck.length) items.push({ tone: 'bad', w: 70, h: stuck.length === 1 ? 'הבטחה מכרעת מפגרת אחרי לוח הזמנים' : stuck.length + ' הבטחות מכריעות מפגרות', sub: stuck.slice(0, 3).map(p => '"' + p.text + '" (' + p.progress + '%)').join(', ') + '.' });
            const fin = P.filter(p => p.status === 'done'); if (fin.length) items.push({ tone: 'good', w: 35 + fin.length, h: fin.length + ' הבטחות החודש הושלמו', sub: 'מתוך ' + P.length + ' הבטחות פעילות.' });
            if (hrs > 0) items.push({ tone: 'neutral', w: 20, h: hrs + ' שעות נרשמו ביומן הזמן', sub: (span === 1 ? 'ביום הזה.' : 'בשבעת הימים האחרונים.') });
            if (sc.total != null) { const g = gradeFor(sc.total); items.push({ tone: sc.total >= 70 ? 'good' : sc.total < 50 ? 'bad' : 'neutral', w: 30, h: 'ציון הממשלה החי: ' + sc.total + ' (' + g.l + ')', sub: 'ציון חי, משתנה עד סגירת החודש.' }); }
            items.sort((a, b) => b.w - a.w);
            return { from, to, span, items, empty: !items.length, stats: { done: done.length, late: late.length, missed: missed.length, expired: expired.length, hours: hrs, score: sc.total } };
        },
        conf: {
            all: () => pressCol.all().sort((a, b) => b.at.localeCompare(a.at) || b.id.localeCompare(a.id)), get: pressCol.get, remove: pressCol.remove,
            add(o) { o = base(o); const items = (Array.isArray(o.items) ? o.items : []).filter(x => x && str(x.q, 300).length > 3).slice(0, 8); if (items.length < 1) return ERR0('אין שאלות.'); const all = pressCol.all(); if (all.length >= 60) all.sort((a, b) => a.at.localeCompare(b.at)).slice(0, all.length - 59).forEach(m => pressCol.remove(m.id)); const c = pressCol.save({ id: '', at: localDate(), model: o.model, kind: o.kind, topic: o.topic, style: o.style, items: items.map(x => ({ q: x.q, tone: x.tone })) }); return c ? { ok: true, item: c } : ERR0('השמירה נכשלה.'); },
            // ראיון: שאלת המשך אפשרית רק אחרי שהשאלה האחרונה נענתה, עד 8 שאלות
            followUp(id, q, tone) { const c = pressCol.get(id); if (!c) return ERR0('הראיון לא נמצא.'); if (c.kind !== 'interview') return ERR0('שאלות המשך רק בראיון.'); if (c.items.length >= 8) return ERR0('הראיון הגיע ל-8 שאלות.'); if (!c.items.length || !c.items[c.items.length - 1].a) return ERR0('ענה קודם על השאלה האחרונה.'); if (str(q, 300).length < 4) return ERR0('השאלה ריקה.'); c.items.push({ q: str(q, 300), tone: tone === 'hostile' ? 'hostile' : 'friendly', a: '', verdict: '', quote: '', flag: '' }); return pressCol.save(c) ? { ok: true } : ERR0('השמירה נכשלה.'); },
            answer(id, idx, text) { const c = pressCol.get(id); if (!c || !c.items[idx]) return ERR0('השאלה לא נמצאה.'); c.items[idx].a = str(text, 1200); c.items[idx].verdict = ''; c.items[idx].quote = ''; c.items[idx].flag = ''; return pressCol.save(c) ? { ok: true } : ERR0('השמירה נכשלה.'); },
            // ציטוט שה-AI "מצטט" חייב להופיע במילותיו של המשתמש. אחרת נמחק (כלל 5 בסעיף AI במסמך)
            applyReview(id, j) { const c = pressCol.get(id); if (!c) return ERR0('המסיבה לא נמצאה.'); j = base(j); let dropped = 0; (Array.isArray(j.items) ? j.items : []).forEach(r => { r = base(r); const i = Math.round(Number(r.i)); const it = c.items[i]; if (!it || !it.a) return; it.verdict = str(r.verdict, 350); it.flag = ['ok', 'gap', 'contradiction'].includes(r.flag) ? r.flag : ''; const q = normQ(r.quote); if (q && normQ(it.a).includes(q)) it.quote = q.slice(0, 300); else if (q) { dropped++; it.quote = ''; } }); c.summary = str(j.summary, 600); return pressCol.save(c) ? { ok: true, dropped } : ERR0('השמירה נכשלה.'); }
        }
    };
    // ---------- משאל עם והצבעות (v0.29): הצבעה היא קלט לדיון, לא החלטה ----------
    const refCol = collection('refs', p => { const o = base(p), opts = (Array.isArray(o.options) ? o.options : []).slice(0, 6).map((x, i) => { x = base(x); return { id: 'o' + i, text: str(x.text, 160) }; }).filter(x => x.text);
        const ids = opts.map(x => x.id), tally = {}; ids.forEach(k => { tally[k] = clampInt(base(o.tally)[k], 0, 99999, 0); });
        return { id: str(o.id, 40) || uid(), question: str(o.question, 300), kind: o.kind === 'system' ? 'system' : 'question', options: opts, tally, created: dateOr(o.created, localDate()), status: o.status === 'closed' ? 'closed' : 'open', decision: str(o.decision, 600), decidedAt: dateOr(o.decidedAt, ''), model: str(o.model, 60),
            panel: (Array.isArray(o.panel) ? o.panel : []).slice(0, 12).map(x => { x = base(x); return { persona: str(x.persona, 120), optId: ids.includes(x.optId) ? x.optId : '', reason: str(x.reason, 300) }; }).filter(x => x.persona && x.optId) }; });
    const refs = {
        all: () => refCol.all().sort((a, b) => b.created.localeCompare(a.created) || b.id.localeCompare(a.id)), get: refCol.get, remove: refCol.remove,
        create(o) { o = base(o); const opts = (Array.isArray(o.options) ? o.options : []).map(x => str(typeof x === 'string' ? x : base(x).text, 160)).filter(Boolean); if (str(o.question, 300).length < 4) return ERR0('כתוב שאלה (לפחות 4 תווים).'); if (opts.length < 2) return ERR0('צריך לפחות שתי אפשרויות.'); if (refCol.all().length >= 100) return ERR0('הגעת למגבלת 100 משאלים. מחק ישנים.'); const c = refCol.save({ id: '', question: o.question, kind: o.kind, options: opts.map(text => ({ text })), created: localDate() }); return c ? { ok: true, item: c } : ERR0('השמירה נכשלה.'); },
        vote(id, optId, delta) { const r = refCol.get(id); if (!r) return ERR0('המשאל לא נמצא.'); if (r.status === 'closed') return ERR0('המשאל סגור.'); if (!(optId in r.tally)) return ERR0('אפשרות לא קיימת.'); r.tally[optId] = Math.max(0, r.tally[optId] + (delta < 0 ? -1 : 1)); return refCol.save(r) ? { ok: true } : ERR0('השמירה נכשלה.'); },
        setPanel(id, panel, model) { const r = refCol.get(id); if (!r) return ERR0('המשאל לא נמצא.'); if (r.status === 'closed') return ERR0('המשאל סגור.'); r.panel = panel; r.model = model || ''; const c = refCol.save(r); return c && c.panel.length ? { ok: true, n: c.panel.length } : ERR0('לא התקבלו הצבעות תקינות.'); },
        close(id, decision) { const r = refCol.get(id); if (!r) return ERR0('המשאל לא נמצא.'); if (str(decision, 600).length < 3) return ERR0('כתוב מה החלטת בעקבות המשאל (ההצבעה היא קלט לדיון, ההחלטה שלך).'); r.status = 'closed'; r.decision = str(decision, 600); r.decidedAt = localDate(); return refCol.save(r) ? { ok: true } : ERR0('השמירה נכשלה.'); },
        reopen(id) { const r = refCol.get(id); if (!r) return ERR0('המשאל לא נמצא.'); r.status = 'open'; return refCol.save(r) ? { ok: true } : ERR0('השמירה נכשלה.'); },
        result(id) { const r = refCol.get(id); if (!r) return null; const cnt = {}; r.options.forEach(o => { cnt[o.id] = 0; }); r.panel.forEach(x => { cnt[x.optId]++; }); const mt = r.options.reduce((a, o) => a + r.tally[o.id], 0); return { manual: { counts: r.tally, total: mt }, panel: { counts: cnt, total: r.panel.length } }; }
    };

    // ---------- מפלגות ובחירות (v0.30): "מפלגה" = כיוון/קול פנימי עם מצע. הבחירה היא קלט, ההחלטה של המשתמש ----------
    const PARTY_SHAPES = ['circle', 'shield', 'hex', 'rounded', 'diamond', 'star'];
    const partyCol = collection('parties', p => { const o = base(p); return { id: str(o.id, 40) || uid(), name: str(o.name, 50), color: /^#[0-9a-fA-F]{6}$/.test(o.color || '') ? o.color : '#38bdf8', symbol: str(o.symbol, 4).replace(/[<>&"'`]/g, ''), shape: PARTY_SHAPES.includes(o.shape) ? o.shape : 'circle', platform: str(o.platform, 1500), stanceIds: idList(o.stanceIds, 10), props: (Array.isArray(o.props) ? o.props : []).slice(0, 6).map(x => { x = base(x); return { text: str(x.text, 200), pid: str(x.pid, 40), pri: clampInt(x.pri, 1, 3, 2) }; }).filter(x => x.text.length >= 3), created: dateOr(o.created, localDate()) }; });
    const parties = {
        all: () => partyCol.all().sort((a, b) => a.created.localeCompare(b.created) || a.id.localeCompare(b.id)), get: partyCol.get,
        remove(id) { if (electionCol.all().some(e => e.status === 'open' && e.partyIds.includes(id))) return ERR0('המפלגה משתתפת בבחירות פתוחות. סגור אותן קודם.'); return partyCol.remove(id) ? { ok: true } : ERR0('המחיקה נכשלה.'); },
        save(o) { o = base(o); if (str(o.name, 50).length < 2) return ERR0('כתוב שם למפלגה (לפחות 2 תווים).'); if (str(o.platform, 1500).length < 10) return ERR0('כתוב מצע (לפחות 10 תווים): מה המפלגה מבטיחה ומה היא מסרבת לעשות.'); if (!o.id && partyCol.all().length >= 12) return ERR0('עד 12 מפלגות.'); if (!o.id && partyCol.all().some(x => x.name === str(o.name, 50))) return ERR0('כבר יש מפלגה בשם הזה.'); const c = partyCol.save(o); return c ? { ok: true, item: c } : ERR0('השמירה נכשלה.'); }
    };
    const electionCol = collection('elections', p => { const o = base(p), pids = idList(o.partyIds, 12), tally = {}; pids.forEach(k => { tally[k] = clampInt(base(o.tally)[k], 0, 99999, 0); });
        return { id: str(o.id, 40) || uid(), mk: MONTH_RE.test(o.mk || '') ? o.mk : monthOf(localDate()), partyIds: pids, tally, status: o.status === 'closed' ? 'closed' : 'open', winnerId: pids.includes(o.winnerId) ? o.winnerId : '', decision: str(o.decision, 600), decidedAt: dateOr(o.decidedAt, ''), applied: o.applied === true, model: str(o.model, 60),
            snap: (Array.isArray(o.snap) ? o.snap : []).slice(0, 12).map(x => { x = base(x); return { id: str(x.id, 40), name: str(x.name, 50), platform: str(x.platform, 1500), color: /^#[0-9a-fA-F]{6}$/.test(x.color || '') ? x.color : '#38bdf8', symbol: str(x.symbol, 4).replace(/[<>&"'`]/g, ''), shape: PARTY_SHAPES.includes(x.shape) ? x.shape : 'circle', stances: (Array.isArray(x.stances) ? x.stances : []).slice(0, 10).map(v => str(v, 200)).filter(Boolean), props: (Array.isArray(x.props) ? x.props : []).slice(0, 6).map(r => { r = base(r); return { text: str(r.text, 200), pid: str(r.pid, 40), pri: clampInt(r.pri, 1, 3, 2), added: r.added === true, promiseId: str(r.promiseId, 40) }; }).filter(r => r.text) }; }),
            day: (() => { const d = base(o.day); return DATE_RE.test(d.date || '') && /^([01]\d|2[0-3]):[0-5]\d$/.test(d.open || '') && /^([01]\d|2[0-3]):[0-5]\d$/.test(d.close || '') && d.open < d.close ? { date: d.date, open: d.open, close: d.close } : null; })(),
            log: (Array.isArray(o.log) ? o.log : []).slice(-3000).map(x => { x = base(x); return { t: /^\d{4}-\d{2}-\d{2} ([01]\d|2[0-3]):[0-5]\d$/.test(x.t || '') ? x.t : '', p: pids.includes(x.p) ? x.p : '' }; }).filter(x => x.t && x.p),
            polls: (Array.isArray(o.polls) ? o.polls : []).slice(-12).map(x => { x = base(x); const sh = {}; pids.forEach(k => { const v = Number(base(x.shares)[k]); sh[k] = isFinite(v) ? Math.max(0, Math.min(100, Math.round(v * 10) / 10)) : 0; }); return { date: dateOr(x.date, localDate()), label: str(x.label, 40), kind: x.kind === 'panel' ? 'panel' : 'manual', n: clampInt(x.n, 0, 99999, 0), shares: sh }; }).filter(x => pids.some(k => x.shares[k] > 0)),
            panel: (Array.isArray(o.panel) ? o.panel : []).slice(0, 12).map(x => { x = base(x); return { persona: str(x.persona, 120), partyId: pids.includes(x.partyId) ? x.partyId : '', reason: str(x.reason, 300) }; }).filter(x => x.persona && x.partyId) }; });
    const elections = {
        all: () => electionCol.all().sort((a, b) => b.mk.localeCompare(a.mk) || b.id.localeCompare(a.id)), get: electionCol.get, forMonth: mk => electionCol.all().find(e => e.mk === mk) || null,
        remove: electionCol.remove,
        // פתיחת בחירות לחודש: חייבות 2-8 מפלגות. הצילום של המצעים נשמר, כך שעריכת מצע אחר כך לא משנה בחירות שכבר נערכו.
        open(mk, ids) { if (!MONTH_RE.test(mk)) return ERR0('חודש לא חוקי.'); if (elections.forMonth(mk)) return ERR0('כבר יש בחירות לחודש הזה.'); const ps = idList(ids, 8).map(partyCol.get).filter(Boolean); if (ps.length < 2) return ERR0('צריך לפחות שתי מפלגות.'); const c = electionCol.save({ id: '', mk, partyIds: ps.map(x => x.id), snap: ps.map(x => ({ id: x.id, name: x.name, platform: x.platform, color: x.color, symbol: x.symbol, shape: x.shape, props: x.props, stances: x.stanceIds.map(i => stanceCol.get(i)).filter(Boolean).map(t => t.topic + ': ' + t.text) })) }); return c ? { ok: true, item: c } : ERR0('השמירה נכשלה.'); },
        vote(id, partyId, delta) { const e = electionCol.get(id); if (!e) return ERR0('הבחירות לא נמצאו.'); if (e.status === 'closed') return ERR0('הבחירות סגורות.'); if (!(partyId in e.tally)) return ERR0('מפלגה לא קיימת בבחירות.'); const add = !(delta < 0);
            if (add) { const bs = elections.boxState(id); if (bs.state === 'before') return ERR0('הקלפי עוד לא נפתחה. היא נפתחת ב-' + bs.date + ' בשעה ' + bs.open + '.'); if (bs.state === 'after') return ERR0('הקלפי נסגרה (' + bs.date + ', ' + bs.open + '-' + bs.close + '). אפשר לסגור את הבחירות או לתקן יום בחירות.'); }
            e.tally[partyId] = Math.max(0, e.tally[partyId] + (add ? 1 : -1)); if (add) e.log.push({ t: elections.stamp(), p: partyId }); else { for (let i = e.log.length - 1; i >= 0; i--) if (e.log[i].p === partyId) { e.log.splice(i, 1); break; } } return electionCol.save(e) ? { ok: true } : ERR0('השמירה נכשלה.'); },
        setPanel(id, panel, model) { const e = electionCol.get(id); if (!e) return ERR0('הבחירות לא נמצאו.'); if (e.status === 'closed') return ERR0('הבחירות סגורות.'); e.panel = panel; e.model = model || ''; const c = electionCol.save(e); return c && c.panel.length ? { ok: true, n: c.panel.length } : ERR0('לא התקבלו הצבעות תקינות.'); },
        // סגירה: המשתמש בוחר זוכה (לא חייב להיות המוביל בספירה) וכותב החלטה
        close(id, winnerId, decision) { const e = electionCol.get(id); if (!e) return ERR0('הבחירות לא נמצאו.'); if (!e.partyIds.includes(winnerId)) return ERR0('בחר מפלגה שזכתה.'); if (str(decision, 600).length < 3) return ERR0('כתוב מה החלטת ולמה (ההצבעה היא קלט, ההחלטה שלך).'); e.status = 'closed'; e.winnerId = winnerId; e.decision = str(decision, 600); e.decidedAt = localDate(); return electionCol.save(e) ? { ok: true } : ERR0('השמירה נכשלה.'); },
        // הפיכת הזוכה לדוקטרינת החודש: דורש כהונה קיימת לחודש, ודורס את הדוקטרינה (הממשק מבקש אישור)
        apply(id) { const e = electionCol.get(id); if (!e || e.status !== 'closed' || !e.winnerId) return ERR0('אפשר להחיל רק בחירות סגורות עם זוכה.'); const t = term.get(e.mk); if (!t) return ERR0('אין ממשלה מוגדרת לחודש ' + e.mk + '. הגדר אותה בלוח הבקרה ואז החל.'); const w = e.snap.find(x => x.id === e.winnerId); if (!w) return ERR0('המצע של הזוכה לא נשמר.'); if (!term.set(e.mk, Object.assign({}, t, { method: 'election', doctrine: w.platform.slice(0, 500) }))) return ERR0('עדכון הכהונה נכשל.'); e.applied = true; electionCol.save(e); return { ok: true }; },
        // תזכורת: בשבוע האחרון של החודש, אם יש לפחות שתי מפלגות ועוד לא נפתחו בחירות לחודש הבא
        due(now) { const td = localDate(now), mk = monthOf(td), left = daysInMonth(mk) - Number(td.slice(8)), nx = addMonths(mk, 1); if (left > 6 || partyCol.all().length < 2 || elections.forMonth(nx)) return null; return { mk: nx, daysLeft: left + 1 }; },
        // הבטחה מוצעת מהמצע של הזוכה: נוצרת רק באישור המשתמש, פעם אחת, לחודש הבחירות (אם לא נסגר)
        // partyId (v0.40): ברירת מחדל הזוכה. מפלגה אחרת = אימוץ הצעה ממפלגה שהפסידה (ממשלת אחדות), נרשם באחריות כ"אומצה".
        addPromise(id, idx, partyId) { const e = electionCol.get(id); if (!e || e.status !== 'closed' || !e.winnerId) return ERR0('אפשר רק אחרי סגירת בחירות עם זוכה.'); const w = e.snap.find(x => x.id === (partyId || e.winnerId)), r = w && w.props[idx]; if (!r) return ERR0('ההצעה לא נמצאה.'); if (r.added) return ERR0('ההצעה כבר נוספה כהבטחה.'); if (review.isClosed(e.mk)) return ERR0('החודש ' + e.mk + ' נסגר.'); const pr = promises.save({ month: e.mk, text: r.text, pid: r.pid, priority: r.pri }); if (!pr) return ERR0('יצירת ההבטחה נכשלה.'); r.added = true; r.promiseId = pr.id; electionCol.save(e); return { ok: true, promise: pr }; },
        // אחריות (v0.38): מה קרה להצעות של הזוכה שהפכו להבטחות. נשענת על promiseId; הבטחה שנמחקה נספרת כ"נמחקה".
        accountability(id) { const e = electionCol.get(id); if (!e || e.status !== 'closed') return null; const w = e.snap.find(x => x.id === e.winnerId); if (!w) return null; const items = w.props.filter(r => r.added).map(r => { const p = r.promiseId ? promises.get(r.promiseId) : null; return { text: r.text, status: p ? p.status : (r.promiseId ? 'gone' : 'unknown'), progress: p ? p.progress : null }; }); const done = items.filter(x => x.status === 'done').length; const cross = []; e.snap.filter(x => x.id !== e.winnerId).forEach(x => x.props.filter(r => r.added).forEach(r => { const p = r.promiseId ? promises.get(r.promiseId) : null; cross.push({ party: x.name, text: r.text, status: p ? p.status : 'gone', progress: p ? p.progress : null }); }));
            return { total: w.props.length, added: items.length, done, gone: items.filter(x => x.status === 'gone').length, items, cross }; },
        // רקורד לכל מפלגה על פני בחירות סגורות (לפי שם, כי מפלגה יכולה להימחק). מדד שיעור קיום: בוצעו מתוך מה שנוסף כהבטחה. עד שיש הצעות שנוספו, null.
        record() { const m = {}; electionCol.all().filter(e => e.status === 'closed' && e.winnerId).forEach(e => { e.snap.forEach(x => { const r = m[x.name] = m[x.name] || { name: x.name, runs: 0, wins: 0, added: 0, done: 0, adopted: 0 }; r.runs++; if (x.id === e.winnerId) { r.wins++; x.props.filter(q => q.added).forEach(q => { const p = q.promiseId ? promises.get(q.promiseId) : null; r.added++; if (p && p.status === 'done') r.done++; }); } else x.props.filter(q => q.added).forEach(() => { r.adopted++; }); }); }); return Object.values(m).map(r => Object.assign(r, { rate: r.added ? Math.round(r.done / r.added * 100) : null })).sort((a, b) => b.wins - a.wins || b.runs - a.runs); },
        // התאמה לצורך (v0.40), היוריסטיקה: אילו מהצעות המפלגה מכוונות לתיקים שבהם ההבטחות החודשיות מתקדמות פחות מהממוצע (או שאין בהם הבטחות). לא חיזוי ולא המלצה להצבעה.
        fit(partyId, mk) { const pa = parties.get(partyId); if (!pa) return null; const ps = promises.all().filter(p => p.month === (mk || monthOf(localDate())) && p.status !== 'dropped'); if (!ps.length) return { fit: null, needed: 0, total: pa.props.length, lines: [], why: 'אין הבטחות בחודש כדי להשוות.' }; const avg = ps.reduce((a, p) => a + p.progress, 0) / ps.length, by = {}; ps.forEach(p => { (by[p.pid] = by[p.pid] || []).push(p.progress); });
            const lines = pa.props.map(r => { const a = by[r.pid] ? by[r.pid].reduce((x, y) => x + y, 0) / by[r.pid].length : null; return { text: r.text, pid: r.pid, pidAvg: a == null ? null : Math.round(a), needed: a == null || a < avg }; }); const needed = lines.filter(x => x.needed).length;
            return { fit: lines.length ? Math.round(needed / lines.length * 100) : null, needed, total: lines.length, avg: Math.round(avg), lines }; },
        result(id) { const e = electionCol.get(id); if (!e) return null; const pc = {}; e.partyIds.forEach(k => { pc[k] = 0; }); e.panel.forEach(x => { pc[x.partyId]++; }); const mt = e.partyIds.reduce((a, k) => a + e.tally[k], 0), mc = e.partyIds.map(k => e.tally[k]).sort((a, b) => b - a), margin = mt ? Math.round((mc[0] - (mc[1] || 0)) / mt * 100) : 0, lead = mt ? e.partyIds.slice().sort((a, b) => e.tally[b] - e.tally[a])[0] : '', pl = e.panel.length ? e.partyIds.slice().sort((a, b) => pc[b] - pc[a])[0] : '';
            // thin: מעט קולות או הפרש קטן, לא מובהק. panelAgrees: האם הפאנל המדומה והקולות האמיתיים מובילים לאותה מפלגה (רק כשיש את שניהם).
            return { manual: { counts: e.tally, total: mt, margin, thin: mt > 0 && (mt < 5 || margin < 10), lead }, panel: { counts: pc, total: e.panel.length, lead: pl }, panelAgrees: mt && e.panel.length ? lead === pl : null }; }
    };

    // ---------- בחירות: יום בחירות עם שעות, ספירה פתוחה, סקרים ושאלון אישי (v0.56) ----------
    // שעון ניתן להחלפה (בבדיקות). stamp: 'YYYY-MM-DD HH:MM' בזמן מקומי.
    elections.clock = () => new Date();
    elections.stamp = () => { const d = elections.clock(); return localDate(d) + ' ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
    // מצב הקלפי: none (לא הוגדר יום בחירות), before, open, after
    elections.boxState = function (id) { const e = electionCol.get(id); if (!e || !e.day) return { state: 'none' }; const n = elections.stamp(), a = e.day.date + ' ' + e.day.open, b = e.day.date + ' ' + e.day.close; return Object.assign({ state: n < a ? 'before' : n <= b ? 'open' : 'after' }, e.day); };
    elections.setDay = function (id, date, open, close) { const e = electionCol.get(id); if (!e) return ERR0('הבחירות לא נמצאו.'); if (e.status === 'closed') return ERR0('הבחירות סגורות.'); if (e.log.length) return ERR0('כבר נרשמו קולות עם שעה. אי אפשר לשנות את יום הבחירות.'); if (!DATE_RE.test(date || '') || !/^([01]\d|2[0-3]):[0-5]\d$/.test(open || '') || !/^([01]\d|2[0-3]):[0-5]\d$/.test(close || '')) return ERR0('תאריך או שעות לא חוקיים.'); if (!(open < close)) return ERR0('שעת הסגירה חייבת להיות אחרי שעת הפתיחה.'); e.day = { date, open, close }; return electionCol.save(e) ? { ok: true } : ERR0('השמירה נכשלה.'); };
    elections.clearDay = function (id) { const e = electionCol.get(id); if (!e) return ERR0('הבחירות לא נמצאו.'); e.day = null; return electionCol.save(e) ? { ok: true } : ERR0('השמירה נכשלה.'); };
    // ספירה פתוחה לאורך היום: לכל שעה, הקולות בשעה והצטברות. קולות שנרשמו לפני הוספת התכונה (בלי שעה) מוצגים בנפרד כ-untimed.
    elections.hourly = function (id) { const e = electionCol.get(id); if (!e) return null; const hrs = {}, tot = {}; e.partyIds.forEach(k => { tot[k] = 0; }); e.log.slice().sort((a, b) => a.t.localeCompare(b.t)).forEach(x => { const h = x.t.slice(0, 13); const r = hrs[h] = hrs[h] || { hour: h, counts: {} }; r.counts[x.p] = (r.counts[x.p] || 0) + 1; }); const rows = Object.keys(hrs).sort().map(h => { const r = hrs[h]; e.partyIds.forEach(k => { tot[k] += r.counts[k] || 0; }); return { hour: h, counts: Object.assign({}, r.counts), cum: Object.assign({}, tot), n: Object.values(r.counts).reduce((a, b) => a + b, 0) }; }); const timed = e.log.length, all = e.partyIds.reduce((a, k) => a + e.tally[k], 0); return { rows, timed, untimed: Math.max(0, all - timed), total: all }; };
    // סקר: אחוזים (או מספרים) לכל מפלגה; מנורמל ל-100. kind: manual (המשתמש) או panel (מהפאנל המדומה). רק בבחירות פתוחות.
    elections.addPoll = function (id, shares, label, kind, n) { const e = electionCol.get(id); if (!e) return ERR0('הבחירות לא נמצאו.'); if (e.status === 'closed') return ERR0('הבחירות סגורות.'); if (e.polls.length >= 12) return ERR0('עד 12 סקרים לבחירות.'); const raw = {}; let sum = 0; e.partyIds.forEach(k => { const v = Math.max(0, Number(base(shares)[k]) || 0); raw[k] = v; sum += v; }); if (sum <= 0) return ERR0('הזן לפחות מפלגה אחת עם ערך חיובי.'); const sh = {}; e.partyIds.forEach(k => { sh[k] = Math.round(raw[k] / sum * 1000) / 10; }); e.polls.push({ date: localDate(), label: str(label, 40), kind: kind === 'panel' ? 'panel' : 'manual', n: clampInt(n, 0, 99999, 0), shares: sh }); return electionCol.save(e) ? { ok: true } : ERR0('השמירה נכשלה.'); };
    elections.pollFromPanel = function (id) { const e = electionCol.get(id); if (!e || !e.panel.length) return ERR0('אין פאנל מדומה.'); const r = elections.result(id); return elections.addPoll(id, r.panel.counts, 'פאנל מדומה', 'panel', e.panel.length); };
    elections.removePoll = function (id, idx) { const e = electionCol.get(id); if (!e || e.status === 'closed' || !e.polls[idx]) return ERR0('הסקר לא נמצא.'); e.polls.splice(idx, 1); return electionCol.save(e) ? { ok: true } : ERR0('השמירה נכשלה.'); };
    // השוואת סקרים לתוצאה האמיתית (קולות שנספרו): סטייה לכל מפלגה, וממוצע סטיות מוחלטות (MAE). מעט קולות = גם "התוצאה" רועשת.
    elections.pollCheck = function (id) { const e = electionCol.get(id); if (!e) return null; const tot = e.partyIds.reduce((a, k) => a + e.tally[k], 0); if (!tot || !e.polls.length) return { ok: false, total: tot, polls: e.polls.length }; const actual = {}; e.partyIds.forEach(k => { actual[k] = Math.round(e.tally[k] / tot * 1000) / 10; }); const rows = e.polls.map(p => { const diffs = e.partyIds.map(k => ({ id: k, poll: p.shares[k] || 0, actual: actual[k], err: Math.round(((p.shares[k] || 0) - actual[k]) * 10) / 10 })); const mae = Math.round(diffs.reduce((a, d) => a + Math.abs(d.err), 0) / diffs.length * 10) / 10; const sp = diffs.slice().sort((a, b) => b.poll - a.poll), sa = diffs.slice().sort((a, b) => b.actual - a.actual), tieA = diffs.length > 1 && sa[0].actual === sa[1].actual, tieP = diffs.length > 1 && sp[0].poll === sp[1].poll; return { date: p.date, label: p.label, kind: p.kind, n: p.n, mae, diffs, leaderRight: tieA || tieP ? null : sp[0].id === sa[0].id }; }); return { ok: true, total: tot, thin: tot < 20, actual, rows }; };
    // שאלון אישי: משקל 0-5 לכל תיק (מה חשוב לי עכשיו בחיים) והערת כיוון. נשמר ב-gov_quiz. אינו מצביע במקומך.
    elections.quiz = {
        get() { const o = base(rd('quiz', {})), w = {}; portfolios.all().forEach(p => { w[p.id] = clampInt(base(o.w)[p.id], 0, 5, 0); }); return { w, note: str(o.note, 400), at: dateOr(o.at, '') }; },
        set(w, note) { const cur = {}; portfolios.all().forEach(p => { cur[p.id] = clampInt(base(w)[p.id], 0, 5, 0); }); wr('quiz', { w: cur, note: str(note, 400), at: localDate() }); return { ok: true }; }
    };
    // התאמה של מפלגה לשאלון: לכל תיק משוקלל, כיסוי = min(1, הצעות המפלגה בתיק / 2). 0-100. null אם אין משקלים או שאין הצעות במפלגה.
    elections.match = function (partyId, snapParty) { const pa = snapParty || parties.get(partyId); if (!pa) return null; const q = elections.quiz.get(), ids = Object.keys(q.w).filter(k => q.w[k] > 0); if (!ids.length) return { pct: null, why: 'מלא את השאלון כדי לראות התאמה.' }; if (!pa.props || !pa.props.length) return { pct: null, why: 'למפלגה אין הצעות מוגדרות.' }; const sumW = ids.reduce((a, k) => a + q.w[k], 0); const lines = ids.map(k => { const n = pa.props.filter(r => r.pid === k).length, c = Math.min(1, n / 2); return { pid: k, name: (portfolios.get(k) || {}).name || '', w: q.w[k], n, cover: c }; }); const pct = Math.round(lines.reduce((a, l) => a + l.w * l.cover, 0) / sumW * 100); return { pct, lines }; };

    // ---------- בחירות: מושבים, קואליציות ומגמות (v0.45) ----------
    // סימולציה אישית: הופכת קולות (אמיתיים של המשתמש / פאנל מדומה / שניהם) ל-120 מושבים בשיטה יחסית. אינה מייצגת ציבור ואינה תחזית.
    const SEAT_TOTAL = 120;
    elections.SEAT_TOTAL = SEAT_TOTAL; elections.THRESHOLDS = [0, 2, 3.25, 5]; elections.METHODS = { hamilton: 'שאריות גדולות (המילטון)', dhondt: 'דהונט' };
    // מקור הקולות: manual / panel / both. שיטה: hamilton / dhondt. אחוז חסימה: 0..10. מחזיר שורה לכל מפלגה: קולות, אחוז, עברה את החסימה, מושבים.
    elections.seats = function (id, opt) { const e = electionCol.get(id); if (!e) return null; opt = base(opt); const src = ['manual', 'panel', 'both'].includes(opt.source) ? opt.source : 'manual';
        const r = elections.result(id), votes = {}; e.partyIds.forEach(k => { votes[k] = (src !== 'panel' ? (r.manual.counts[k] || 0) : 0) + (src !== 'manual' ? (r.panel.counts[k] || 0) : 0); });
        return elections.seatsFromVotes(e.snap, e.partyIds, votes, Object.assign({}, opt, { source: src })); };
    // חישוב מושבים טהור מקולות נתונים (משמש גם את ספירת הקולות החיה, עם ספירה חלקית)
    elections.seatsFromVotes = function (snap, partyIds, votes, opt) { opt = base(opt); const src = ['manual', 'panel', 'both'].includes(opt.source) ? opt.source : 'manual', method = opt.method === 'dhondt' ? 'dhondt' : 'hamilton', th = Math.max(0, Math.min(10, Number(opt.threshold) || 0)), total = clampInt(opt.total, 3, 400, SEAT_TOTAL); const e = { snap, partyIds };
        const valid = e.partyIds.reduce((a, k) => a + votes[k], 0); const rows = e.snap.map(p => ({ id: p.id, name: p.name, color: p.color, symbol: p.symbol || '', shape: p.shape || 'circle', votes: votes[p.id] || 0, share: valid ? Math.round((votes[p.id] || 0) / valid * 1000) / 10 : 0, passed: valid > 0 && (votes[p.id] || 0) > 0 && (votes[p.id] || 0) / valid * 100 >= th, seats: 0 }));
        const pass = rows.filter(x => x.passed), pv = pass.reduce((a, x) => a + x.votes, 0); if (pv > 0) {
            if (method === 'dhondt') { for (let n = 0; n < total; n++) { let b = null, bq = -1; pass.forEach(x => { const q = x.votes / (x.seats + 1); if (q > bq || (q === bq && b && x.votes > b.votes)) { bq = q; b = x; } }); b.seats++; } }
            else { const q = pass.map(x => ({ x, f: x.votes * total / pv })); q.forEach(o => { o.x.seats = Math.floor(o.f); }); let left = total - pass.reduce((a, x) => a + x.seats, 0); q.sort((a, b) => (b.f - Math.floor(b.f)) - (a.f - Math.floor(a.f)) || b.x.votes - a.x.votes || a.x.id.localeCompare(b.x.id)); for (let i = 0; left > 0; i = (i + 1) % q.length, left--) q[i].x.seats++; } }
        return { source: src, method, threshold: th, total, valid, wasted: valid - pv, wastedPct: valid ? Math.round((valid - pv) / valid * 1000) / 10 : 0, rows, need: Math.floor(total / 2) + 1, thin: valid < 10 }; };
    // קואליציות: כל הצירופים של מפלגות עם מושבים (עד 8). מינימלית = בלי חבר מיותר. כוח (בנז'ף) = שיעור הצירופים המנצחים שבהם המפלגה מכרעת, מול חלקה במושבים.
    elections.coalitions = function (seatRows, need) { const ps = seatRows.filter(x => x.seats > 0).slice(0, 8), n = ps.length, minimal = []; const cnt = new Array(n).fill(0); let tot = 0;
        for (let m = 1; m < (1 << n); m++) { let s = 0; for (let i = 0; i < n; i++) if (m & (1 << i)) s += ps[i].seats; if (s < need) continue; let min = true; for (let i = 0; i < n; i++) if ((m & (1 << i)) && s - ps[i].seats >= need) { min = false; break; } for (let i = 0; i < n; i++) if ((m & (1 << i)) && s - ps[i].seats < need) { cnt[i]++; tot++; } if (min) minimal.push({ ids: ps.filter((x, i) => m & (1 << i)).map(x => x.id), seats: s, surplus: s - need }); }
        minimal.sort((a, b) => a.ids.length - b.ids.length || a.surplus - b.surplus); const all = ps.reduce((a, x) => a + x.seats, 0);
        return { need, minimal: minimal.slice(0, 6), minimalAll: minimal, minimalCount: minimal.length, power: ps.map((x, i) => ({ id: x.id, name: x.name, seats: x.seats, seatShare: all ? Math.round(x.seats / all * 1000) / 10 : 0, power: tot ? Math.round(cnt[i] / tot * 1000) / 10 : 0 })), single: ps.find(x => x.seats >= need) || null }; };
    // מגמות: אחוז כל מפלגה (לפי שם) בכל בחירות סגורות, מהישן לחדש. מקור: קולות אמיתיים אם יש, אחרת הפאנל. לא מעריך ציבור.
    elections.history = function () { const l = electionCol.all().filter(e => e.status === 'closed').sort((a, b) => a.mk.localeCompare(b.mk)), names = []; const pts = l.map(e => { const r = elections.result(e.id), useM = r.manual.total > 0, c = useM ? r.manual.counts : r.panel.counts, t = useM ? r.manual.total : r.panel.total, o = { mk: e.mk, src: useM ? 'manual' : 'panel', total: t, share: {} }; e.snap.forEach(p => { if (!names.includes(p.name)) names.push(p.name); o.share[p.name] = t ? Math.round((c[p.id] || 0) / t * 100) : null; }); return o; });
        return { points: pts, names, swing: pts.length >= 2 ? names.map(nm => ({ name: nm, from: pts[pts.length - 2].share[nm], to: pts[pts.length - 1].share[nm] })).filter(x => x.from != null && x.to != null).map(x => Object.assign(x, { d: x.to - x.from })) : [] }; };

    // מפת קרבה אידיאולוגית (v0.45): שני צירים שהמשתמש מגדיר (שם + שני קטבים) ומיקום 0-100 שהוא קובע לכל מפלגה. אלה הערכות שלו, לא מדידה. החישובים אריתמטיים בלבד.
    const MAPK = 'polmap', AX_DEF = { x: { name: 'אופק זמן', left: 'מיידי', right: 'ארוך טווח' }, y: { name: '', left: '', right: '' } };
    const axClean = a => { a = base(a); return { name: str(a.name, 30), left: str(a.left, 24), right: str(a.right, 24) }; };
    elections.polmap = {
        get() { const o = base(rd(MAPK, {})), pos = {}, pp = base(o.pos), ids = partyCol.all().map(p => p.id); ids.forEach(id => { const q = base(pp[id]); const x = Number(q.x), y = Number(q.y); const ok = v => Number.isFinite(v) && v >= 0 && v <= 100; if (ok(x) || ok(y)) pos[id] = { x: ok(x) ? Math.round(x) : null, y: ok(y) ? Math.round(y) : null }; });
            const ax = axClean(o.x), ay = axClean(o.y); return { x: ax.name ? ax : AX_DEF.x, y: ay.name ? ay : AX_DEF.y, yOn: !!ay.name, pos }; },
        setAxis(k, a) { if (k !== 'x' && k !== 'y') return false; const o = base(rd(MAPK, {})); o[k] = axClean(a); if (k === 'x' && !o.x.name) o.x = AX_DEF.x; o.pos = base(o.pos); return wr(MAPK, o); },
        setPos(pid, x, y) { if (!partyCol.get(pid)) return false; const o = base(rd(MAPK, {})); o.pos = base(o.pos); const n = v => (v === '' || v == null) ? null : Math.max(0, Math.min(100, Math.round(Number(v)))), nx = n(x), ny = n(y); o.pos[pid] = { x: Number.isFinite(nx) ? nx : null, y: Number.isFinite(ny) ? ny : null }; return wr(MAPK, o); }
    };
    // ניתוח מרחבי של חלוקת מושבים. מרחק בין מפלגות: על ציר X בלבד, או אוקלידי על שני הצירים כשכל המפלגות בקואליציה ממוקמות בשניהם. נדרש מיקום X לכל מפלגה עם מושבים.
    elections.spatial = function (seatRows, need, coalIds) { const M = elections.polmap.get(), ps = seatRows.filter(x => x.seats > 0); if (!ps.length) return null; const miss = ps.filter(x => !M.pos[x.id] || M.pos[x.id].x == null).map(x => x.name);
        if (miss.length) return { ok: false, missing: miss }; const use2 = M.yOn && ps.every(x => M.pos[x.id].y != null), P = id => M.pos[id], dist = (a, b) => use2 ? Math.hypot(P(a).x - P(b).x, P(a).y - P(b).y) : Math.abs(P(a).x - P(b).x);
        const diam = ids => { let d = 0; for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) d = Math.max(d, dist(ids[i], ids[j])); return Math.round(d); };
        const sorted = ps.slice().sort((a, b) => P(a.id).x - P(b.id).x || a.id.localeCompare(b.id)), tot = ps.reduce((a, x) => a + x.seats, 0); const at = n => { let c = 0; for (const x of sorted) { c += x.seats; if (c >= n) return x; } return null; }, m1 = at(Math.ceil(tot / 2)), m2 = tot % 2 === 0 ? at(tot / 2 + 1) : m1, medians = m1 && m2 && m1.id !== m2.id ? [m1, m2] : [m1], median = m1;
        // קואליציה מחוברת ממזערת על ציר X: רצף של מפלגות סמוכות בסדר השמאל-ימין, ללא דילוג. מינימלית: אם מסירים אחד הקצוות היא כבר לא מנצחת.
        const mcw = []; for (let i = 0; i < sorted.length; i++) { let s = 0; for (let j = i; j < sorted.length; j++) { s += sorted[j].seats; if (s >= need) { const ids = sorted.slice(i, j + 1).map(x => x.id), left = s - sorted[i].seats, right = s - sorted[j].seats; if (ids.length === 1 || (left < need && right < need)) mcw.push({ ids, seats: s, surplus: s - need, span: diam(ids) }); break; } } }
        const C = elections.coalitions(seatRows, need), tight = (C.minimalAll || []).map(m => Object.assign({ span: diam(m.ids) }, m)).sort((a, b) => a.span - b.span || a.ids.length - b.ids.length || a.surplus - b.surplus)[0] || null;
        let sel = null; if (coalIds && coalIds.length) { const ids = coalIds.filter(id => ps.some(x => x.id === id)), seats = ids.reduce((a, id) => a + ps.find(x => x.id === id).seats, 0), mean = seats ? ids.reduce((a, id) => a + ps.find(x => x.id === id).seats * P(id).x, 0) / seats : 0; sel = { ids, seats, span: diam(ids), meanX: Math.round(mean) }; }
        return { ok: true, use2, median, medians, mcw: mcw.sort((a, b) => a.span - b.span || a.surplus - b.surplus), tight, sel, axis: M }; };

    // טיוטת הסכם קואליציוני (v0.45): חלוקת תיקי הממשל בין מפלגות הקואליציה לפי חלקן במושבים (כלל גמסון, כאן היוריסטיקה חישובית) והעדפה לפי הצעות המפלגה לכל תיק.
    // quota = שאריות גדולות על מספר התיקים. שיבוץ חמדני: הזוג (מפלגה עם מכסה פנויה, תיק פנוי) עם הכי הרבה הצעות של המפלגה לתיק; שוויון/אפס נשבר לפי סדר התיקים. דטרמיניסטי.
    elections.agreement = function (id, coalIds, opt) { const e = electionCol.get(id); if (!e) return null; const S = elections.seats(id, opt), ids = (Array.isArray(coalIds) ? coalIds : []).filter(x => S.rows.some(r => r.id === x && r.seats > 0)); const seats = ids.reduce((a, x) => a + S.rows.find(r => r.id === x).seats, 0);
        if (!ids.length || seats < S.need) return { ok: false, error: ids.length ? 'לקואליציה שנבחרה אין רוב.' : 'בחר קואליציה.' }; const ports = portfolios.all(); if (!ports.length) return { ok: false, error: 'אין תיקי ממשל להקצאה.' };
        const q = ids.map(x => { const r = S.rows.find(y => y.id === x), f = r.seats * ports.length / seats; return { id: x, name: r.name, seats: r.seats, f, quota: Math.floor(f) }; }); let left = ports.length - q.reduce((a, x) => a + x.quota, 0);
        q.slice().sort((a, b) => (b.f - Math.floor(b.f)) - (a.f - Math.floor(a.f)) || b.seats - a.seats || a.id.localeCompare(b.id)).forEach(x => { if (left > 0) { x.quota++; left--; } });
        const props = (pid, port) => ((e.snap.find(x => x.id === pid) || {}).props || []).filter(p => p.pid === port); const free = ports.map(p => p.id), out = {}, rem = {}; q.forEach(x => { rem[x.id] = x.quota; });
        while (free.length && q.some(x => rem[x.id] > 0)) { let best = null; q.forEach(x => { if (rem[x.id] <= 0) return; free.forEach((pt, i) => { const sc = props(x.id, pt).length; if (!best || sc > best.sc || (sc === best.sc && (i < best.i || (i === best.i && x.seats > best.x.seats)))) best = { x, pt, i, sc }; }); }); if (!best) break; out[best.pt] = best.x.id; rem[best.x.id]--; free.splice(free.indexOf(best.pt), 1); }
        const rows = ports.map(p => { const pid = out[p.id], sc = pid ? props(pid, p.id) : []; return { portfolioId: p.id, portfolio: p.name, partyId: pid || '', party: pid ? (S.rows.find(r => r.id === pid) || {}).name : '', proposals: sc.map(x => x.text), preference: sc.length > 0 }; });
        return { ok: true, seats, need: S.need, quotas: q.map(x => ({ id: x.id, name: x.name, seats: x.seats, quota: x.quota })), rows, noPref: rows.filter(x => !x.preference).length }; };

    // ---------- תיקון ביצוע לפני סגירת חודש ----------
    // מטרה: ביצוע אמיתי שלא סומן בזמן (שגרה, הבטחה, סוגיה) ניתן לתיקון עד סגירת החודש, בתאריך האמיתי.
    // כל תיקון רטרואקטיבי (תאריך קודם להיום) נרשם ביומן תיקונים ('fixlog') ומוצג בגלוי: אין שכתוב שקט של ההיסטוריה.
    // חודש סגור נעול: אין תיקון בו (פתיחה מחדש דרך סיכום החודש בלבד).
    const fixLog = { all() { const v = rd('fixlog', []); return (Array.isArray(v) ? v : []).slice(-300).map(x => { const o = base(x); return { at: dateOr(o.at, localDate()), kind: str(o.kind, 12), ref: str(o.ref, 40), text: str(o.text, 200), date: dateOr(o.date, ''), on: o.on !== false }; }); },
        add(e) { const l = fixLog.all(); l.push(Object.assign({ at: localDate(), on: true }, e)); return wr('fixlog', l.slice(-300)); },
        forMonth(mk) { return fixLog.all().filter(x => (x.date || x.at).slice(0, 7) === mk); } };
    const monthfix = {
        log: fixLog,
        // שגרות: לכל שגרה, הימים בחודש שבהם היא חלה (עד היום) ואם סומנה
        routineGrid(mk) {
            if (!MONTH_RE.test(mk)) return { mk, days: [], rows: [], locked: false }; const td = localDate(), last = Math.min(daysInMonth(mk), mk === monthOf(td) ? Number(td.slice(8)) : 99), days = [];
            for (let i = 1; i <= last; i++) days.push(mk + '-' + pad(i)); if (mk > monthOf(td)) return { mk, days: [], rows: [], locked: false };
            const doneBy = {}; days.forEach(d => { doneBy[d] = routines.doneIds(d); });
            const rows = routinesCol.all().map(r => ({ r, cells: days.map(d => (r.since <= d && (!r.endedAt || d <= r.endedAt) && recOn(r, d)) ? { d, done: doneBy[d].includes(r.id) } : null) })).filter(x => x.cells.some(Boolean));
            return { mk, days, rows, locked: review.isClosed(mk) };
        },
        setRoutine(ds, id, on) {
            if (!DATE_RE.test(ds || '') || ds > localDate()) return ERR0('אפשר לסמן רק עד היום.'); if (review.isClosed(monthOf(ds))) return ERR0('החודש נסגר ונעול לשינויים.');
            const r = routinesCol.get(id); if (!r || !(r.since <= ds && (!r.endedAt || ds <= r.endedAt) && recOn(r, ds))) return ERR0('השגרה לא חלה ביום הזה.');
            if (!routines.setDone(ds, id, !!on)) return ERR0('השמירה נכשלה.'); if (ds < localDate()) fixLog.add({ kind: 'routine', ref: id, text: r.text, date: ds, on: !!on }); return { ok: true };
        },
        // הבטחות: סימון בוצעה בתאריך אמיתי, או ביטול סימון
        setPromise(id, done, date) {
            const p = promises.get(id); if (!p) return ERR0('ההבטחה לא נמצאה.'); if (review.isClosed(p.month)) return ERR0('החודש של ההבטחה נסגר ונעול לשינויים.');
            if (!['open', 'progress', 'done'].includes(p.status)) return ERR0('אפשר לתקן רק הבטחה פתוחה או שבוצעה.');
            if (done) {
                const d = date || localDate(); if (!DATE_RE.test(d) || d > localDate() || d < p.month + '-01') return ERR0('תאריך הביצוע חייב להיות מתחילת חודש ההבטחה (' + p.month + '-01) ועד היום.');
                const open = tasks.forPromise(id).filter(t => !t.done).length; if (open) return ERR0('יש ' + open + ' משימות פתוחות בהבטחה. סמן אותן כבוצעו (או סגור אותן) לפני שמסמנים אותה כבוצעה.');
                p.status = 'done'; p.progress = 100; p.doneAt = d;
            } else { if (p.status !== 'done') return ERR0('ההבטחה לא מסומנת כבוצעה.'); p.status = 'open'; p.progress = 0; p.doneAt = ''; }
            if (!promises.save(p)) return ERR0('השמירה נכשלה.'); if (!done || (p.doneAt && p.doneAt < localDate())) fixLog.add({ kind: 'promise', ref: id, text: p.text, date: done ? p.doneAt : localDate(), on: !!done }); return { ok: true };
        },
        // סוגיות: סגירה בתאריך אמיתי (עם תיעוד), או תיקון תאריך סיום של סוגיה שנסגרה בחודש פתוח
        resolveIssue(id, date, note) { const r = issues.resolve(id, note, date); if (r.ok) fixLog.add({ kind: 'issue', ref: id, text: (issuesCol.get(id) || {}).title || '', date: date || localDate(), on: true }); return r; },
        setIssueDate(id, date) {
            const x = issuesCol.get(id); if (!x || x.status !== 'resolved') return ERR0('אפשר לתקן תאריך רק לסוגיה שנסגרה.');
            if (!DATE_RE.test(date || '') || date > localDate() || date < x.created) return ERR0('התאריך חייב להיות בין יצירת הסוגיה (' + x.created + ') להיום.');
            if (review.isClosed(monthOf(x.resolvedAt)) || review.isClosed(monthOf(date))) return ERR0('אחד החודשים נסגר ונעול לשינויים.');
            const old = x.resolvedAt; x.resolvedAt = date; if (!issuesCol.save(x)) return ERR0('השמירה נכשלה.'); fixLog.add({ kind: 'issue', ref: id, text: x.title + ' (תאריך סיום ' + old + ' ← ' + date + ')', date, on: true }); return { ok: true };
        },
        // מה פתוח וניתן לתיקון בחודש: הבטחות החודש, וסוגיות שנוצרו עד סוף החודש ופתוחות או נסגרו בו
        items(mk) {
            const end = mk + '-' + pad(daysInMonth(mk));
            return { promises: promises.all().filter(p => p.month === mk && ['open', 'progress', 'done'].includes(p.status)),
                issues: issuesCol.all().filter(i => i.created <= end && ((['open', 'handling'].includes(i.status) && monthOf(localDate()) >= mk) || (i.status === 'resolved' && (i.resolvedAt || '').slice(0, 7) === mk))) };
        }
    };

    // ---------- פרלמנט והצעות חוק (v0.34): מפלגות מציעות, ראש הממשלה מציג יתרונות/חסרונות ועונה להתנגדויות ומכריע ----------
    const BILL_STATUS = { open: 'פתוחה לדיון', adopted: 'התקבלה', rejected: 'נדחתה', withdrawn: 'נמשכה' };
    const arrS = (x, n, m) => (Array.isArray(x) ? x : []).map(v => str(v, m)).filter(v => v.length >= 2).slice(0, n);
    const billCol = collection('bills', p => { const o = base(p); return { id: str(o.id, 40) || uid(), title: str(o.title, 120), text: str(o.text, 1200), source: o.source === 'ai' ? 'ai' : 'self', partyId: str(o.partyId, 40), partyName: str(o.partyName, 50), created: dateOr(o.created, localDate()),
        status: BILL_STATUS[o.status] ? o.status : 'open', log: (() => { const m = new Map(); (Array.isArray(o.log) ? o.log : []).forEach(x => { x = base(x); if (DATE_RE.test(x.date || '')) m.set(x.date, { date: x.date, kept: x.kept === true, note: str(x.note, 200) }); }); return [...m.values()].sort((a, b) => a.date.localeCompare(b.date)).slice(-400); })(), pros: arrS(o.pros, 8, 250), cons: arrS(o.cons, 8, 250), decision: str(o.decision, 600), decidedAt: dateOr(o.decidedAt, ''), promiseId: str(o.promiseId, 40), model: str(o.model, 60),
        objections: (Array.isArray(o.objections) ? o.objections : []).slice(0, 8).map(x => { x = base(x); return { by: str(x.by, 50), partyId: str(x.partyId, 40), text: str(x.text, 300), answer: str(x.answer, 400), ai: x.ai === true }; }).filter(x => x.by && x.text.length >= 3) }; });
    const bills = {
        STATUS: BILL_STATUS, all: () => billCol.all().sort((a, b) => b.created.localeCompare(a.created) || b.id.localeCompare(a.id)), get: billCol.get, remove: billCol.remove,
        create(o) { o = base(o); if (str(o.title, 120).length < 4) return ERR0('כתוב כותרת לחוק (לפחות 4 תווים).'); if (str(o.text, 1200).length < 10) return ERR0('נסח את החוק (לפחות 10 תווים): מה נאסר, מה מותר, ומה קורה כשמפרים אותו.'); if (billCol.all().length >= 100) return ERR0('הגעת למגבלת 100 הצעות חוק. מחק ישנות.'); const c = billCol.save({ id: '', title: o.title, text: o.text, source: o.source, partyId: o.partyId, partyName: o.partyName, model: o.model, created: localDate() }); return c ? { ok: true, item: c } : ERR0('השמירה נכשלה.'); },
        // הצעות מה-AI: לכל מפלגה אחת (P1..Pn), עד 6. הצעה עם מפלגה לא קיימת, כותרת קצרה או כפילות בכותרת נזרקת.
        addProposals(map, j, model) { j = base(j); const names = billCol.all().map(b => b.title); let n = 0, dropped = 0; const seenP = new Set(); (Array.isArray(j.bills) ? j.bills : []).forEach(x => { x = base(x); const pid = map[x.party], pt = pid && partyCol.get(pid); if (!pt || seenP.has(pid) || str(x.title, 120).length < 4 || str(x.text, 1200).length < 10 || names.includes(str(x.title, 120))) { dropped++; return; } const r = bills.create({ title: x.title, text: x.text, source: 'ai', partyId: pid, partyName: pt.name, model }); if (r.ok) { n++; seenP.add(pid); names.push(r.item.title); } else dropped++; }); return n ? { ok: true, n, dropped } : ERR0('לא התקבלו הצעות תקינות.'); },
        setField(id, f, list) { const b = billCol.get(id); if (!b) return ERR0('הצעת החוק לא נמצאה.'); if (b.status !== 'open') return ERR0('הדיון נסגר. פתח מחדש כדי לערוך.'); if (f !== 'pros' && f !== 'cons') return ERR0('שדה לא חוקי.'); b[f] = list; return billCol.save(b) ? { ok: true } : ERR0('השמירה נכשלה.'); },
        addObjection(id, by, text, partyId, ai) { const b = billCol.get(id); if (!b) return ERR0('הצעת החוק לא נמצאה.'); if (b.status !== 'open') return ERR0('הדיון נסגר.'); if (b.objections.length >= 8) return ERR0('עד 8 התנגדויות.'); if (str(by, 50).length < 1 || str(text, 300).length < 3) return ERR0('כתוב מי מתנגד ומה ההתנגדות.'); b.objections.push({ by, partyId: partyId || '', text, answer: '', ai: ai === true }); return billCol.save(b) ? { ok: true } : ERR0('השמירה נכשלה.'); },
        // התנגדויות מה-AI: רק ממפלגות אחרות מזו שהציעה, מפלגה לא קיימת נזרקת, בלי כפילות
        addAiObjections(id, map, j) { const b = billCol.get(id); if (!b) return ERR0('הצעת החוק לא נמצאה.'); j = base(j); let n = 0, dropped = 0; (Array.isArray(j.objections) ? j.objections : []).forEach(x => { x = base(x); const pid = map[x.party], pt = pid && partyCol.get(pid); if (!pt || pid === b.partyId || str(x.text, 300).length < 3 || b.objections.some(o => o.partyId === pid) || b.objections.length >= 8) { dropped++; return; } b.objections.push({ by: pt.name, partyId: pid, text: str(x.text, 300), answer: '', ai: true }); n++; }); if (!n) return ERR0('לא התקבלו התנגדויות תקינות.'); return billCol.save(b) ? { ok: true, n, dropped } : ERR0('השמירה נכשלה.'); },
        answer(id, idx, text) { const b = billCol.get(id); if (!b || !b.objections[idx]) return ERR0('ההתנגדות לא נמצאה.'); if (b.status !== 'open') return ERR0('הדיון נסגר.'); b.objections[idx].answer = str(text, 400); return billCol.save(b) ? { ok: true } : ERR0('השמירה נכשלה.'); },
        removeObjection(id, idx) { const b = billCol.get(id); if (!b || !b.objections[idx] || b.status !== 'open') return ERR0('אי אפשר להסיר.'); b.objections.splice(idx, 1); return billCol.save(b) ? { ok: true } : ERR0('השמירה נכשלה.'); },
        // קבלת חוק מחייבת שראש הממשלה הציג יתרון וחיסרון ועונה על כל התנגדות. דחייה או משיכה: מספיק נימוק.
        decide(id, status, reason) { const b = billCol.get(id); if (!b) return ERR0('הצעת החוק לא נמצאה.'); if (b.status !== 'open') return ERR0('כבר הוכרע. פתח מחדש כדי לשנות.'); if (!['adopted', 'rejected', 'withdrawn'].includes(status)) return ERR0('הכרעה לא חוקית.'); if (str(reason, 600).length < 3) return ERR0('כתוב את נימוק ההכרעה.');
            if (status === 'adopted') { if (!b.pros.length) return ERR0('לפני קבלה הצג לפחות יתרון אחד.'); if (!b.cons.length) return ERR0('לפני קבלה הצג לפחות חיסרון אחד.'); const open = b.objections.filter(o => !o.answer).length; if (open) return ERR0('יש ' + open + ' התנגדויות שלא נענו.'); }
            b.status = status; b.decision = str(reason, 600); b.decidedAt = localDate(); return billCol.save(b) ? { ok: true } : ERR0('השמירה נכשלה.'); },
        reopen(id) { const b = billCol.get(id); if (!b) return ERR0('הצעת החוק לא נמצאה.'); b.status = 'open'; b.decidedAt = ''; return billCol.save(b) ? { ok: true } : ERR0('השמירה נכשלה.'); },
        // חוק שהתקבל הופך להבטחה לחודש הנוכחי, באישור המשתמש, פעם אחת
        toPromise(id, pid) { const b = billCol.get(id); if (!b || b.status !== 'adopted') return ERR0('אפשר רק לחוק שהתקבל.'); if (b.promiseId && promises.get(b.promiseId)) return ERR0('כבר נוצרה הבטחה לחוק הזה.'); const mk = monthOf(localDate()); if (review.isClosed(mk)) return ERR0('החודש נסגר.'); const pr = promises.save({ month: mk, text: ('לקיים את החוק: ' + b.title).slice(0, 200), pid: pid || '', priority: 2 }); if (!pr) return ERR0('יצירת ההבטחה נכשלה.'); b.promiseId = pr.id; billCol.save(b); return { ok: true, promise: pr }; },
        // ---------- מעקב קיום (v0.35): לכל חוק שהתקבל, סימון יומי "קיימתי / הפרתי" ----------
        // יום שלא סומן אינו נחשב קיום ואינו נחשב הפרה: הוא מוצג בנפרד ("לא סומן"), כדי שלא לנפח את האחוז.
        mark(id, date, kept, note) { const b = billCol.get(id); if (!b || b.status !== 'adopted') return ERR0('אפשר לסמן רק חוק שהתקבל.'); if (!DATE_RE.test(date || '')) return ERR0('תאריך לא חוקי.'); if (date > localDate()) return ERR0('אי אפשר לסמן יום עתידי.'); if (date < b.decidedAt) return ERR0('החוק התקבל רק ב-' + b.decidedAt + '.'); if (kept !== true && kept !== false) return ERR0('בחר קיימתי או הפרתי.'); b.log = b.log.filter(x => x.date !== date).concat([{ date, kept, note: str(note, 200) }]); return billCol.save(b) ? { ok: true } : ERR0('השמירה נכשלה.'); },
        unmark(id, date) { const b = billCol.get(id); if (!b) return ERR0('הצעת החוק לא נמצאה.'); b.log = b.log.filter(x => x.date !== date); return billCol.save(b) ? { ok: true } : ERR0('השמירה נכשלה.'); },
        compliance(id, days) { const b = billCol.get(id); if (!b || b.status !== 'adopted') return null; days = Math.min(365, Math.max(1, days || 30)); const td = localDate(), from0 = addDays(td, -(days - 1)), from = from0 > b.decidedAt ? from0 : b.decidedAt;
            const span = Math.round((new Date(td + 'T12:00:00Z') - new Date(from + 'T12:00:00Z')) / 864e5) + 1, m = new Map(b.log.map(x => [x.date, x])); let kept = 0, broke = 0; const strip = [];
            for (let i = 0; i < span; i++) { const d = addDays(from, i), e = m.get(d); if (e) { if (e.kept) kept++; else broke++; } strip.push({ date: d, state: e ? (e.kept ? 'kept' : 'broke') : 'none' }); }
            let streak = 0; for (let i = strip.length - 1; i >= 0; i--) { if (strip[i].state === 'kept') streak++; else if (strip[i].state === 'none' && i === strip.length - 1) continue; else break; }
            const marked = kept + broke; return { span, kept, broke, marked, unmarked: span - marked, pct: marked ? Math.round(kept / marked * 100) : null, streak, strip, enoughData: marked >= 5 }; },
        pendingToday() { const td = localDate(); return billCol.all().filter(b => b.status === 'adopted' && b.decidedAt <= td && !b.log.some(x => x.date === td)); },
        stats() { const l = billCol.all(), c = {}; l.forEach(b => { c[b.status] = (c[b.status] || 0) + 1; }); return { total: l.length, byStatus: c, ai: l.filter(b => b.source === 'ai').length }; }
    };

    // ---------- יומן מקרים ותקריות (v0.35): מקרה = מה קרה, איזו תכונה התגלתה. דירוג תכונה רק אחרי סף מקרים ----------
    const CASE_TRAITS = { control: ['שליטה עצמית', 5], consistency: ['התמדה', 5], courage: ['אומץ', 4], honesty: ['כנות עם עצמי', 6], patience: ['סבלנות', 5], initiative: ['יוזמה', 5], focus: ['ריכוז', 5], planning: ['תכנון מראש', 5], resilience: ['חוסן אחרי כישלון', 5], empathy: ['הקשבה ואמפתיה', 5] };
    const CASE_OUT = { good: 'חיובי', mixed: 'מעורב', bad: 'שלילי' };
    const caseCol = collection('cases', p => { const o = base(p), a = o.ai && typeof o.ai === 'object' ? base(o.ai) : null; return { id: str(o.id, 40) || uid(), date: dateOr(o.date, localDate()), text: str(o.text, 1000), outcome: CASE_OUT[o.outcome] ? o.outcome : 'mixed', src: str(o.src, 80),
        traits: (Array.isArray(o.traits) ? o.traits : []).slice(0, 5).map(x => { x = base(x); return { id: CASE_TRAITS[x.id] ? x.id : '', self: clampInt(x.self, 1, 5, 3) }; }).filter(x => x.id).filter((x, i, arr) => arr.findIndex(y => y.id === x.id) === i),
        ai: a ? { at: dateOr(a.at, localDate()), model: str(a.model, 60), summary: str(a.summary, 400), items: (Array.isArray(a.items) ? a.items : []).slice(0, 5).map(x => { x = base(x); return { id: CASE_TRAITS[x.id] ? x.id : '', score: clampInt(x.score, 1, 5, 3), why: str(x.why, 300), quote: str(x.quote, 200) }; }).filter(x => x.id) } : null }; });
    const cases = {
        TRAITS: CASE_TRAITS, OUTCOMES: CASE_OUT, all: () => caseCol.all().sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id)), get: caseCol.get, remove: caseCol.remove,
        add(o) { o = base(o); const text = str(o.text, 1000); if (text.length < 10) return ERR0('תאר מה קרה (לפחות 10 תווים).'); const d = dateOr(o.date, ''); if (!d) return ERR0('תאריך לא חוקי.'); if (d > localDate()) return ERR0('אי אפשר לרשום מקרה עתידי.'); const tr = caseCol.save({ id: '', date: d, text, outcome: o.outcome, src: o.src, traits: o.traits }); if (!tr) return ERR0('השמירה נכשלה.'); if (!tr.traits.length) { caseCol.remove(tr.id); return ERR0('בחר לפחות תכונה אחת שהמקרה מגלה.'); }
            if (str(o.src, 80) && caseCol.all().filter(x => x.src === str(o.src, 80)).length > 1) { caseCol.remove(tr.id); return ERR0('המקרה הזה כבר נרשם.'); } const all = caseCol.all(); if (all.length > 300) all.sort((a, b) => a.date.localeCompare(b.date)).slice(0, all.length - 300).forEach(m => caseCol.remove(m.id)); return { ok: true, item: tr }; },
        // דירוג AI: רק תכונות מהרשימה, ציון 1-5. ציטוט שלא מופיע מילולית בטקסט המקרה נמחק (הנימוק נשאר). בלי תכונה תקינה - לא נשמר כלום.
        setAi(id, j, model) { const c = caseCol.get(id); if (!c) return ERR0('המקרה לא נמצא.'); j = base(j); let dropped = 0; const items = []; (Array.isArray(j.items) ? j.items : []).forEach(x => { x = base(x); if (!CASE_TRAITS[x.id] || items.some(y => y.id === x.id) || str(x.why, 300).length < 3) { dropped++; return; } const q = String(x.quote || '').replace(/\s+/g, ' ').trim(); let quote = ''; if (q) { if (c.text.replace(/\s+/g, ' ').includes(q)) quote = q; else dropped++; } items.push({ id: x.id, score: x.score, why: x.why, quote }); });
            if (!items.length) return ERR0('לא התקבל דירוג תקין.'); c.ai = { at: localDate(), model: model || '', summary: str(j.summary, 400), items: items.slice(0, 5) }; return caseCol.save(c) ? { ok: true, n: items.length, dropped } : ERR0('השמירה נכשלה.'); },
        clearAi(id) { const c = caseCol.get(id); if (!c) return ERR0('המקרה לא נמצא.'); c.ai = null; return caseCol.save(c) ? { ok: true } : ERR0('השמירה נכשלה.'); },
        // לכל תכונה: מספר מקרים, ממוצע עצמי, ממוצע AI, פער, והאם עבר הסף. מתחת לסף לא מוצג דירוג.
        traitStats() { const l = caseCol.all(); return Object.keys(CASE_TRAITS).map(id => { const th = CASE_TRAITS[id][1], sf = l.map(c => (c.traits.find(t => t.id === id) || {}).self).filter(Boolean), ai = l.map(c => c.ai && (c.ai.items.find(t => t.id === id) || {}).score).filter(Boolean), n = sf.length, avg = a => a.length ? Math.round(a.reduce((x, y) => x + y, 0) / a.length * 10) / 10 : null;
            return { id, name: CASE_TRAITS[id][0], threshold: th, n, enough: n >= th, remaining: Math.max(0, th - n), self: n >= th ? avg(sf) : null, ai: n >= th && ai.length >= Math.min(3, th) ? avg(ai) : null, aiN: ai.length, gap: n >= th && ai.length >= Math.min(3, th) ? Math.round((avg(sf) - avg(ai)) * 10) / 10 : null }; }); },
        // הצעות מקרים מנתוני המערכת עצמה (בלי AI): משימות שהוחמצו או פגו, הפרות חוק, רצפי קיום. רק 14 ימים אחרונים, ובלי מה שכבר נרשם.
        suggestions() { const td = localDate(), from = addDays(td, -13), have = new Set(caseCol.all().map(c => c.src).filter(Boolean)), out = [];
            tasksCol.all().filter(t => !t.cancelled && !t.done && t.due && t.due >= from && (t.expired ? (t.expiredAt >= from) : t.due < td)).slice(0, 8).forEach(t => out.push({ src: 'task:' + t.id, date: t.expired ? t.expiredAt : t.due, text: (t.expired ? 'משימה שהוכרזה כפגת תוקף בלי ביצוע: ' : 'לא עמדתי במועד של המשימה: ') + t.text, outcome: 'bad', traits: ['planning', 'consistency'] }));
            billCol.all().filter(b => b.status === 'adopted').forEach(b => { b.log.filter(x => !x.kept && x.date >= from).forEach(x => out.push({ src: 'law:' + b.id + ':' + x.date, date: x.date, text: 'הפרתי את החוק "' + b.title + '"' + (x.note ? ': ' + x.note : '.'), outcome: 'bad', traits: ['control', 'honesty'] })); const c = bills.compliance(b.id, 30); if (c && c.streak >= 7) out.push({ src: 'streak:' + b.id + ':' + Math.floor(c.streak / 7), date: td, text: 'קיימתי את החוק "' + b.title + '" ' + c.streak + ' ימים ברצף.', outcome: 'good', traits: ['control', 'consistency'] }); });
            return out.filter(x => !have.has(x.src)).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 10); }
    };

    // ---------- תמלילי נאומים (v0.36.1): הטקסט נשמר ומסתנכרן כמו שאר הנתונים. השמע עצמו נשאר במכשיר (GOVVOICE) ----------
    const speechCol = collection('speeches', p => { const o = base(p); return { id: str(o.id, 40) || uid(), kind: ['speech', 'promise', 'note'].includes(o.kind) ? o.kind : 'speech', title: str(o.title, 100), note: str(o.note, 5000), created: dateOr(o.created, localDate()), dur: clampInt(o.dur, 0, 300, 0), promiseText: str(o.promiseText, 200) }; });
    const speeches = {
        all: () => speechCol.all().sort((a, b) => b.created.localeCompare(a.created) || b.id.localeCompare(a.id)), get: speechCol.get, remove: speechCol.remove,
        save(o) { o = base(o); if (str(o.title, 100).length < 2) return ERR0('כותרת קצרה מדי.'); if (!o.id) return ERR0('חסר מזהה.'); if (!speechCol.get(o.id) && speechCol.all().length >= 200) return ERR0('הגעת למגבלת 200 נאומים. מחק ישנים.'); const c = speechCol.save(o); return c ? { ok: true, item: c } : ERR0('השמירה נכשלה.'); },
        // מיזוג בטעינה ממכשיר אחר: לא דורסים תמליל קיים בריק, ולא תמליל ארוך בקצר
        merge(o) { o = base(o); const cur = o.id && speechCol.get(o.id); if (!cur) return speeches.save(o); const note = str(o.note, 5000); if (note.length > cur.note.length) { cur.note = note; return speechCol.save(cur) ? { ok: true, item: cur } : ERR0('השמירה נכשלה.'); } return { ok: true, item: cur, kept: true }; }
    };
    // ---------- דעת קהל פיקטיבית (v0.36.1): 6 דמויות קבועות מגיבות לכותרות השבוע האחרון. תגובה חייבת להישען על כותרת אמיתית ----------
    const OP_PERSONAS = ['החסכן הזהיר', 'השאפתן', 'המתנגד הקבוע', 'התומך הנאמן', 'המשקיף הניטרלי', 'המבקר הענייני'];
    // מהחדש לישן; במקרה של אותו תאריך, מה שנשמר מאוחר יותר קודם (לפי סדר האחסון, לא לפי מזהה אקראי)
    function opSorted() { return opCol.all().map((x, j) => [x, j]).sort((a, b) => b[0].at.localeCompare(a[0].at) || b[1] - a[1]).map(x => x[0]); }
    const opCol = collection('opinion', p => { const o = base(p); return { id: str(o.id, 40) || uid(), at: dateOr(o.at, localDate()), model: str(o.model, 60), heads: (Array.isArray(o.heads) ? o.heads : []).slice(0, 14).map(x => str(x, 200)).filter(Boolean), avg: clampInt(o.avg, 0, 100, 0), score: o.score == null || o.score === '' ? null : clampInt(o.score, 0, 100, 0),
        voters: (Array.isArray(o.voters) ? o.voters : []).slice(0, 6).map(x => { x = base(x); return { persona: OP_PERSONAS.includes(x.persona) ? x.persona : '', approval: clampInt(x.approval, 0, 100, 50), ref: clampInt(x.ref, 0, 13, 0), comment: str(x.comment, 300) }; }).filter(x => x.persona && x.comment) }; });
    const opinion = {
        PERSONAS: OP_PERSONAS, all: opSorted, get: opCol.get, remove: opCol.remove,
        mood: v => v >= 70 ? 'אהדה' : v >= 40 ? 'מעורבת' : 'ביקורת',
        // קלט ל-AI: כותרות השבוע האחרון כ-H1..Hn וציון חי. בלי אירועים אין על מה להגיב.
        input() { const td = localDate(), e = press.edition(td, 7); if (e.empty) return null; const map = {}, lines = e.items.slice(0, 12).map((x, i) => { map['H' + (i + 1)] = i; return 'H' + (i + 1) + ': ' + x.h + ' - ' + x.sub; }); const sc = score(monthOf(td)); return { map, score: sc.total == null ? null : Math.round(sc.total), heads: e.items.slice(0, 12).map(x => x.h), text: 'תאריך: ' + td + '\nציון חי: ' + (sc.total == null ? 'אין מספיק נתונים' : sc.total + '/100') + '\n\nכותרות השבוע (העובדות היחידות שמותר להגיב עליהן):\n' + lines.join('\n') }; },
        // מקבל JSON {voters:[{persona, approval, ref:"H2", comment}]}. דמות שאינה ברשימה, כפולה, ללא כותרת אמיתית או בלי תגובה - נזרקת. הממוצע מחושב כאן, לא על ידי המודל.
        add(inp, j, model) { j = base(j); const seen = new Set(); let dropped = 0; const v = []; (Array.isArray(j.voters) ? j.voters : []).forEach(x => { x = base(x); const a = Number(x.approval); if (!OP_PERSONAS.includes(x.persona) || seen.has(x.persona) || !(x.ref in inp.map) || !Number.isFinite(a) || a < 0 || a > 100 || str(x.comment, 300).length < 3) { dropped++; return; } seen.add(x.persona); v.push({ persona: x.persona, approval: Math.round(a), ref: inp.map[x.ref], comment: x.comment }); });
            if (v.length < 3) return ERR0('התקבלו פחות משלוש תגובות תקינות (' + v.length + '). לא נשמר.'); const avg = Math.round(v.reduce((s2, x) => s2 + x.approval, 0) / v.length); const c = opCol.save({ id: '', at: localDate(), model, heads: inp.heads, avg, score: inp.score, voters: v }); if (!c) return ERR0('השמירה נכשלה.');
            const all = opCol.all(); if (all.length > 60) all.sort((a, b) => a.at.localeCompare(b.at)).slice(0, all.length - 60).forEach(m => opCol.remove(m.id)); return { ok: true, item: c, dropped }; },
        // בקרת איכות (v0.38): דגלים על מדידה, לא שינוי בציון. פער מהציון החי מעל 30 נקודות, אחידות חשודה (טווח קטן מ-10), או כל הדמויות באותו צד של 50.
        quality(m) { const f = [], a = m.voters.map(x => x.approval); if (m.score != null && Math.abs(m.avg - m.score) > 30) f.push({ k: 'gap', t: 'פער של ' + Math.abs(m.avg - m.score) + ' נקודות מול הציון החי (' + m.score + '). ייתכן שהמודל מגיב לניסוח הכותרות ולא לנתונים.' }); if (a.length >= 4 && Math.max(...a) - Math.min(...a) < 10) f.push({ k: 'flat', t: 'כל הדמויות כמעט זהות. שש דמויות עם ערכים שונים אמורות להתפזר; סביר שהמודל לא באמת הבדיל ביניהן.' }); // swing (v0.40.1): דמות שקפצה 40+ נקודות מול המדידה הקודמת בזמן שהממוצע כמעט לא זז (פחות מ-10) = רעש של מודל, לא תגובה לנתונים.
            const all = opSorted(), i = all.findIndex(x => x.id === m.id), pv = i >= 0 ? all[i + 1] : null; if (pv && Math.abs(m.avg - pv.avg) < 10) { const w = m.voters.filter(v => { const q = pv.voters.find(x => x.persona === v.persona); return q && Math.abs(v.approval - q.approval) >= 40; }).map(v => v.persona); if (w.length) f.push({ k: 'swing', t: 'הדמויות ' + w.join(', ') + ' קפצו 40 נקודות ויותר מהמדידה הקודמת, אבל הממוצע כמעט לא זז. סביר שזה רעש של המודל.' }); }
            return f; },
        // כיול (v0.40): הפער הממוצע בין דעת הקהל המדומה לציון החי, על מדידות שיש להן ציון. מתחת ל-3 מדידות: לא מדווח. bias חיובי = המודל נדיב מהנתונים.
        calibration() { const l = opCol.all().filter(m => m.score != null); if (l.length < 3) return { n: l.length, ok: false }; const d = l.map(m => m.avg - m.score); return { n: l.length, ok: true, bias: Math.round(d.reduce((x, y) => x + y, 0) / d.length), mad: Math.round(d.reduce((x, y) => x + Math.abs(y), 0) / d.length) }; },
        trend() { return opCol.all().sort((a, b) => a.at.localeCompare(b.at) || a.id.localeCompare(b.id)).slice(-24).map(x => ({ at: x.at, avg: x.avg, n: x.voters.length })); }
    };
    window.GOV = { dayStat, policy, council, habits, minMsgs, speeches, opinion, cases, bills, parties, elections, press, refs, stances, plan, wins, monthfix, VERSION: '0.60.46', esc, uid, pad, localDate, monthOf, addDays, addMonths, monthLabel, daysInMonth, HEB_MONTHS, DATE_RE, MONTH_RE, STATUS, PRIORITY, gradeFor, portfolios: Object.assign({}, portfolios, { save(p) { const r = portfolios.save(p); ministers.ensure(); return r; }, remove(id) { const r = portfolios.remove(id); ministers.ensure(); return r; } }), promises, ideas, daily, term, review, profile, score, lock, exportAll, importAll, rd, wr, TREATY_STATUS, PARTY_KIND, LEVEL, DECISION_STATUS, treaties, decisions, impactItem, optionImpact, nl, gauge, critStatus, wish, DROP_SCALE, dropStats, HORIZON, historyItems, pmProfile, tasks, routines, dayItems, issues: issues, ISSUE_STATUS, events, timelog, ministers, difficulty, history, METHODS, DOW, dowOf, cleanDays, people, relEvents, REL, closeness, contactStatus, relationAlerts, treatyTimeline, SECRET_KEYS, ops, caps, careers, langs, quiz, learnScore, LEARN_SHARE, DROP_CATS, DROP_MIN, progressRange, progressSummary };
})();
