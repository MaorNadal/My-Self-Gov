/* ממשל אישי - גיבוי מוצפן לקובץ (v0.44). AES-GCM-256, מפתח מסיסמה ב-PBKDF2-SHA256 (600,000 סבבים). הסיסמה לא נשמרת בשום מקום.
   שכחת סיסמה = הגיבוי אבוד. סודות (נעילה, מפתח AI, כתובת הענן, כספת) אינם נכללים, בדיוק כמו בגיבוי הרגיל. */
(function () {
    'use strict';
    const G = window.GOV, META = 'gov_backup', ITER = 600000, SKIP = ['gov_lock', 'gov_sync', 'gov_ai', 'gov_vault', 'gov_lang', 'gov_backup', 'gov_notify', 'gov_alertsnooze', 'gov_aian', 'gov_platai']; if (!G) return;
    const b64 = u => { let s = ''; u.forEach(x => { s += String.fromCharCode(x); }); return btoa(s); }, unb = t => Uint8Array.from(atob(t), c => c.charCodeAt(0));
    const meta = () => { try { const v = JSON.parse(localStorage.getItem(META) || 'null'); return { last: v && /^\d{4}-\d\d-\d\d$/.test(v.last) ? v.last : '', days: v && [7, 14, 30].includes(v.days) ? v.days : 7, snapOff: !!(v && v.snapOff), snapDay: v && /^\d{4}-\d\d-\d\d$/.test(v.snapDay) ? v.snapDay : '' }; } catch (e) { return { last: '', days: 7, snapOff: false, snapDay: '' }; } };
    const setMeta = p => { const m = Object.assign(meta(), p); try { localStorage.setItem(META, JSON.stringify(m)); } catch (e) {} return m; };
    function collect() { const o = {}; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith('gov_') && !SKIP.includes(k)) o[k] = localStorage.getItem(k); } } catch (e) {} return o; }
    async function key(pw, salt, usage) { const km = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveKey']); return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: ITER, hash: 'SHA-256' }, km, { name: 'AES-GCM', length: 256 }, false, usage); }
    async function make(pw, asBlob) {
        if (String(pw || '').length < 8) return { ok: false, error: 'סיסמת גיבוי: לפחות 8 תווים.' }; const data = collect(); if (!Object.keys(data).length) return { ok: false, error: 'אין נתונים לגיבוי עדיין.' };
        const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12)), ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await key(pw, salt, ['encrypt']), new TextEncoder().encode(JSON.stringify(data)));
        const file = { format: 'gov-enc-backup', v: 1, kdf: 'PBKDF2-SHA256', iter: ITER, salt: b64(salt), iv: b64(iv), ct: b64(new Uint8Array(ct)), keys: Object.keys(data).length }, blob = new Blob([JSON.stringify(file)], { type: 'application/json' });
        setMeta({ last: G.localDate() }); if (asBlob) return { ok: true, blob, keys: file.keys };
        const a = document.createElement('a'), u = URL.createObjectURL(blob); a.href = u; a.download = 'gov-backup-enc-' + G.localDate() + '.govbak'; a.click(); setTimeout(() => URL.revokeObjectURL(u), 2000); return { ok: true, keys: file.keys };
    }
    // שחזור: מפענח, ואז עובר דרך importAll הרגיל (אותן בדיקות תקינות, אותו סינון סודות). כותב מעל מפתחות קיימים עם אותו שם.
    async function restore(file, pw) {
        let f; try { f = JSON.parse(await file.text()); } catch (e) { return { ok: false, error: 'הקובץ אינו קובץ גיבוי מוצפן תקין.' }; }
        if (!f || f.format !== 'gov-enc-backup' || f.v !== 1 || !f.salt || !f.iv || !f.ct) return { ok: false, error: 'הקובץ אינו קובץ גיבוי מוצפן של המערכת.' };
        let pt; try { pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb(f.iv) }, await key(String(pw || ''), unb(f.salt), ['decrypt']), unb(f.ct)); } catch (e) { return { ok: false, error: 'סיסמה שגויה או קובץ פגום.' }; }
        const before = collect();   // צילום מצב לפני השחזור, בזיכרון בלבד (לא נשמר בדיסק), לביטול השחזור
        return new Promise(res => G.importAll(new Blob([pt]), (n, err) => { if (err) return res({ ok: false, error: err }); undoSnap = before; res({ ok: true, n, canUndo: true }); }));
    }
    let undoSnap = null;
    // ביטול שחזור אחרון: מחזיר את המצב שלפניו. זמין רק עד סגירת הדף. מפתחות שנוצרו בשחזור נמחקים מקומית; אם הסנכרון לענן פעיל, מחיקה אינה מועברת לענן ועלולה לחזור משם.
    function undo() { if (!undoSnap) return Promise.resolve({ ok: false, error: 'אין שחזור לבטל.' }); const snap = undoSnap; const now = collect(); Object.keys(now).forEach(k => { if (!(k in snap)) { try { localStorage.removeItem(k); } catch (e) {} } });
        return new Promise(res => G.importAll(new Blob([JSON.stringify(snap)]), (n, err) => { if (err) return res({ ok: false, error: err }); undoSnap = null; res({ ok: true, n }); })); }
    const canUndo = () => !!undoSnap;
    // תזכורת: אם יש נתונים ולא נעשה גיבוי מוצפן ב-N ימים (ברירת מחדל 7). לא מייצרת גיבוי לבד: זה דורש סיסמה ממך.
    function due() { const m = meta(); if (!Object.keys(collect()).length) return { due: false, last: m.last, days: m.days }; if (!m.last) return { due: true, never: true, last: '', days: m.days }; const age = Math.round((new Date(G.localDate() + 'T00:00:00') - new Date(m.last + 'T00:00:00')) / 864e5); return { due: age >= m.days, age, last: m.last, days: m.days }; }

    // ---------- גרסאות מקומיות אוטומטיות (v0.61): "מכונת זמן" במכשיר ----------
    // צילום אוטומטי של כל הנתונים (ללא סודות) פעם ביום לכל היותר, ב-IndexedDB של הדפדפן. נשמרים הצילומים של 14 הימים האחרונים (אחד ליום)
    // ועוד אחד לכל שבוע עד 8 שבועות. מגן מפני טעויות (מחיקה, שחזור שגוי) אך לא מאובדן המכשיר: בשביל זה יש גיבוי מוצפן לקובץ או ענן.
    const DB = 'gov_snaps', STORE = 's', DAILY = 14, WEEKLY = 8, MAXLAB = 60;
    const openDb = () => new Promise((res, rej) => { try { const q = indexedDB.open(DB, 1); q.onupgradeneeded = () => q.result.createObjectStore(STORE, { keyPath: 'id' }); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); } catch (e) { rej(e); } });
    const tx = async (mode, fn) => { const db = await openDb(); return new Promise((res, rej) => { const t = db.transaction(STORE, mode), st = t.objectStore(STORE); let out; try { out = fn(st); } catch (e) { rej(e); return; } t.oncomplete = () => { db.close(); res(out && out.result !== undefined ? out.result : out); }; t.onerror = () => { db.close(); rej(t.error); }; }); };
    const hash = str => { let h = 5381; for (let i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) | 0; return String(h) + ':' + str.length; };
    const dd = d => new Date(d + 'T00:00:00'), dayN = d => Math.round(dd(d).getTime() / 86400000);
    // חישוב מי נשאר: pure, נבדק בנפרד. ids בפורמט "YYYY-MM-DD HH:MM:SS.mmm". נשמר האחרון בכל יום; ימים ישנים מ-14 ימים: האחרון בכל שבוע (עד 8 שבועות).
    function keepSet(ids, today) {
        const byDay = {}; ids.slice().sort().forEach(i => { byDay[i.slice(0, 10)] = i; });
        const keep = new Set(), weeks = {}, tn = dayN(today);
        Object.keys(byDay).sort().forEach(d => { const age = tn - dayN(d); if (age < 0) { keep.add(byDay[d]); return; } if (age < DAILY) keep.add(byDay[d]); else if (age < DAILY + WEEKLY * 7) weeks[Math.floor(age / 7)] = byDay[d]; });
        Object.keys(weeks).forEach(w => keep.add(weeks[w])); return keep;
    }
    async function snapList() { const all = await tx('readonly', st => st.getAll()); return all.map(r => ({ id: r.id, at: r.at, keys: r.keys, bytes: r.bytes, label: r.label || '', hash: r.hash })).sort((a, b) => b.id.localeCompare(a.id)); }
    async function snapTake(force, label) {
        const data = collect(), keys = Object.keys(data).length; if (!keys) return { ok: false, error: 'אין נתונים לצילום.' };
        const json = JSON.stringify(data), h = hash(json), list = await snapList();
        if (!force && list[0] && list[0].hash === h) return { ok: true, skipped: true };
        const now = new Date(), pad = n => String(n).padStart(2, '0'), id = G.localDate() + ' ' + pad(now.getHours()) + ':' + pad(now.getMinutes()) + ':' + pad(now.getSeconds()) + '.' + String(now.getMilliseconds()).padStart(3, '0');
        await tx('readwrite', st => st.put({ id, at: Date.now(), keys, bytes: json.length, label: String(label || '').slice(0, 60), hash: h, json }));
        const all = await snapList(), keep = keepSet(all.filter(x => !x.label).map(x => x.id), G.localDate());
        for (const x of all) if (!x.label && !keep.has(x.id)) await tx('readwrite', st => st.delete(x.id));
        const lab = all.filter(x => x.label); for (const x of lab.slice(MAXLAB)) await tx('readwrite', st => st.delete(x.id));   // ידניות וגיבויי-ביטחון: לא נמחקות לפי גיל, רק לפי מספר (60 האחרונות)
        return { ok: true, id, keys };
    }
    async function snapRestore(id) {
        const rec = await tx('readonly', st => st.get(id)); if (!rec || !rec.json) return { ok: false, error: 'הצילום לא נמצא.' };
        const before = await snapTake(true, 'לפני שחזור ' + id.slice(0, 16)); if (!before.ok) return { ok: false, error: 'לא הצלחתי לשמור את המצב הנוכחי לפני השחזור, לכן לא שחזרתי.' };
        const snap = JSON.parse(rec.json), now = collect(); let removed = 0;
        Object.keys(now).forEach(k => { if (!(k in snap)) { try { localStorage.removeItem(k); removed++; } catch (e) { } } });
        return new Promise(res => G.importAll(new Blob([rec.json]), (n, err) => { if (err) return res({ ok: false, error: err }); res({ ok: true, n, removed, safety: before.id }); }));
    }
    async function snapClear() { await tx('readwrite', st => st.clear()); return { ok: true }; }
    async function snapRemove(id) { await tx('readwrite', st => st.delete(id)); return { ok: true }; }
    const snaps = { take: snapTake, list: snapList, restore: snapRestore, remove: snapRemove, clear: snapClear, keepSet };
    // צילום אוטומטי אחרי טעינת הדף (פעם ביום לכל היותר, רק אם הנתונים השתנו)
    try { if (typeof indexedDB !== 'undefined') setTimeout(() => { if (meta().snapOff || meta().snapDay === G.localDate()) return; snapTake(false).then(r => { if (r && r.ok) setMeta({ snapDay: G.localDate() }); }).catch(() => { }); }, 4000); } catch (e) { }
    window.GOVBACKUP = { make, restore, undo, canUndo, due, meta, setMeta, collect, SKIP, snaps };
})();
