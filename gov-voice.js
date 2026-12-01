/* הקלטות קול (v0.36): נאומים והבטחות. נשמרות רק ב-IndexedDB של המכשיר הזה, לא בענן, לא בגיבוי ולא בייצוא הרגיל.
   מעבר בין מכשירים: ייצוא לקובץ .govrec (JSON עם השמע ב-base64) וטעינה במכשיר השני, או הורדת קובץ השמע עצמו. */
(function () {
    'use strict';
    const DB = 'gov_voice', ST = 'rec', MAX_N = 40, MAX_BYTES = 25 * 1024 * 1024, MAX_SEC = 300;
    const MIMES = ['audio/webm', 'audio/mp4', 'audio/ogg', 'audio/mpeg', 'audio/wav', 'audio/x-wav', 'audio/x-m4a', 'audio/aac'];
    const KINDS = { speech: 'נאום', promise: 'הבטחה', note: 'הערה' };
    const err = m => ({ ok: false, error: m }), str = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').trim().slice(0, n);
    const baseMime = t => String(t || '').split(';')[0].trim().toLowerCase();
    const ext = m => ({ 'audio/webm': 'webm', 'audio/mp4': 'm4a', 'audio/x-m4a': 'm4a', 'audio/ogg': 'ogg', 'audio/mpeg': 'mp3', 'audio/wav': 'wav', 'audio/x-wav': 'wav', 'audio/aac': 'aac' }[m] || 'bin');
    const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
    const newId = () => 'v' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
    let dbp = null;
    function open() { if (dbp) return dbp; dbp = new Promise((res, rej) => { if (!window.indexedDB) return rej(new Error('IndexedDB לא זמין')); const q = indexedDB.open(DB, 1); q.onupgradeneeded = () => { q.result.createObjectStore(ST, { keyPath: 'id' }); }; q.onsuccess = () => res(q.result); q.onerror = () => { dbp = null; rej(q.error || new Error('פתיחת המאגר נכשלה')); }; }); return dbp; }
    const tx = async (mode, fn) => { const db = await open(); return new Promise((res, rej) => { const t = db.transaction(ST, mode), s = t.objectStore(ST); let out; const r = fn(s); if (r) r.onsuccess = () => { out = r.result; }; t.oncomplete = () => res(out); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error || new Error('העסקה בוטלה')); }); };
    const clean = o => ({ id: str(o.id, 40), kind: KINDS[o.kind] ? o.kind : 'speech', title: str(o.title, 100), note: str(o.note, 5000), created: /^\d{4}-\d{2}-\d{2}$/.test(o.created || '') ? o.created : today(), dur: Math.min(MAX_SEC, Math.max(0, Math.round(Number(o.dur) || 0))), mime: baseMime(o.mime), size: Number(o.size) || 0, enc: o.enc === true, promiseId: str(o.promiseId, 40), promiseText: str(o.promiseText, 200) });
    async function all() { const l = await tx('readonly', s => s.getAll()); return (l || []).map(r => { const m = clean(r); return m; }).sort((a, b) => b.created.localeCompare(a.created) || b.id.localeCompare(a.id)); }
    // הצפנה במכשיר (v0.39): AES-GCM עם מפתח נתונים אקראי (DEK) שנשמר בכספת (מוצפן בסיסמת הכניסה). המפתח לא בענן ולא בגיבוי.
    // DEK ולא הסיסמה עצמה, כדי שהחלפת סיסמה (rekey) לא תשבור הקלטות קיימות. בלי סיסמה/כספת פתוחה: נשמר גלוי, והדף אומר זאת.
    const V = () => window.GOV_VAULT, u8b64 = u => { let b = ''; u.forEach(x => { b += String.fromCharCode(x); }); return btoa(b); }, b64u8 = t => Uint8Array.from(atob(t), c => c.charCodeAt(0));
    async function vaultReady() { const v = V(); if (!v || !v.exists()) return false; if (v.isOpen()) return true; await Promise.race([v.ready, new Promise(r => setTimeout(r, 1500))]); return v.isOpen(); }
    let dekP = null, dekFor = null;
    async function dek() {
        if (!(await vaultReady()) || !(window.crypto && crypto.subtle)) return null; if (dekP && dekFor === V().get) return dekP;
        dekP = (async () => { let it = V().get('rec.dek'); if (!it || !it.k) { const k = crypto.getRandomValues(new Uint8Array(32)); const r = await V().set('rec.dek', { k: u8b64(k) }); if (!r.ok) return null; it = { k: u8b64(k) }; } return crypto.subtle.importKey('raw', b64u8(it.k), 'AES-GCM', false, ['encrypt', 'decrypt']); })(); dekFor = V().get; return dekP;
    }
    async function encBlob(blob, key) { const iv = crypto.getRandomValues(new Uint8Array(12)), ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, await blob.arrayBuffer()); return { iv, ct }; }
    async function raw(id) { const r = await tx('readonly', s => s.get(id)); return r || null; }
    async function get(id) {
        const r = await raw(id); if (!r) return null; if (!r.enc) return r; const key = await dek(); if (!key) return Object.assign({}, r, { blob: null, locked: true });
        try { const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: r.iv }, key, r.ct); return Object.assign({}, r, { blob: new Blob([pt], { type: r.mime }), ct: undefined, iv: undefined }); } catch (e) { return Object.assign({}, r, { blob: null, locked: true }); }
    }
    // הצפנת הקלטות קיימות שנשמרו גלויות. מחזיר כמה הוצפנו וכמה נכשלו.
    async function encryptAll() { const key = await dek(); if (!key) return err('צריך סיסמת כניסה פתוחה (בהגדרות בלוח הבקרה) כדי להצפין.'); const l = (await tx('readonly', s => s.getAll())) || []; let n = 0, bad = 0;
        for (const r of l) { if (r.enc || !r.blob) continue; try { const e = await encBlob(r.blob, key); const nr = Object.assign({}, r, { enc: true, iv: e.iv, ct: e.ct }); delete nr.blob; await tx('readwrite', s => s.put(nr)); n++; } catch (x) { bad++; } } return { ok: true, n, bad }; }
    async function status() { const l = (await tx('readonly', s => s.getAll())) || [], k = await dek(); return { total: l.length, enc: l.filter(r => r.enc).length, plain: l.filter(r => !r.enc).length, vault: !!(V() && V().exists()), open: !!k }; }
    async function add(o) {
        if (!o || !o.blob || !(o.blob.size > 0)) return err('אין שמע לשמירה.'); const mime = baseMime(o.mime || o.blob.type); if (!MIMES.includes(mime)) return err('סוג שמע לא נתמך: ' + (mime || 'לא ידוע') + '.');
        if (o.blob.size > MAX_BYTES) return err('הקובץ גדול מדי (עד 25MB).'); const title = str(o.title, 100); if (title.length < 2) return err('כתוב כותרת (לפחות 2 תווים).');
        const n = (await tx('readonly', s => s.count())) || 0; if (n >= MAX_N) return err('הגעת למגבלת ' + MAX_N + ' הקלטות. מחק ישנות או ייצא אותן קודם.');
        const m = clean(Object.assign({}, o, { title, mime, size: o.blob.size, id: o.id || newId() })); if (await get(m.id)) return err('ההקלטה הזו כבר קיימת במכשיר.');
        try { const key = await dek(); if (key) { const e = await encBlob(o.blob, key); m.enc = true; await tx('readwrite', s => s.add(Object.assign({}, m, { iv: e.iv, ct: e.ct }))); } else await tx('readwrite', s => s.add(Object.assign({}, m, { enc: false, blob: o.blob }))); } catch (e) { return err('השמירה נכשלה (ייתכן שאין מקום או שהדפדפן חוסם אחסון).'); } return { ok: true, item: m };
    }
    async function update(id, patch) { const r = await raw(id); if (!r) return err('ההקלטה לא נמצאה.'); const t = str(patch.title, 100); if (patch.title !== undefined && t.length < 2) return err('כותרת קצרה מדי.'); if (patch.title !== undefined) r.title = t; if (patch.note !== undefined) r.note = str(patch.note, 5000); await tx('readwrite', s => s.put(r)); return { ok: true }; }
    async function remove(id) { await tx('readwrite', s => s.delete(id)); return { ok: true }; }
    const b64 = blob => new Promise((res, rej) => { const f = new FileReader(); f.onload = () => res(String(f.result).split(',')[1] || ''); f.onerror = () => rej(f.error); f.readAsDataURL(blob); });
    async function exportFile(id) { const r = await get(id); if (!r || !r.blob) return null; const m = clean(r); return { name: 'govrec-' + m.created + '-' + m.id + '.govrec', blob: new Blob([JSON.stringify({ format: 'govrec', v: 1, id: m.id, kind: m.kind, title: m.title, note: m.note, created: m.created, dur: m.dur, mime: m.mime, size: r.blob.size, promiseText: m.promiseText, data: await b64(r.blob) })], { type: 'application/json' }) }; }
    async function audioFile(id) { const r = await get(id); if (!r || !r.blob) return null; const m = clean(r); return { name: 'recording-' + m.created + '-' + m.id.slice(-4) + '.' + ext(m.mime), blob: r.blob }; }   // שם ASCII בכוונה: חלק מהדפדפנים והמכשירים מקלקלים שמות בעברית
    // טעינה: קובץ .govrec (כל המטא-דאטה) או קובץ שמע רגיל (כותרת משם הקובץ). כל קלט מאומת ונדחה אם הוא לא תקין.
    async function importFile(file) {
        if (!file) return err('לא נבחר קובץ.'); if (file.size > MAX_BYTES * 1.4) return err('הקובץ גדול מדי.');
        // לפי הסיומת קודם: דפדפנים מדווחים על webm של שמע כ-video/webm
        const isRec = /\.govrec$|\.json$/i.test(file.name || '') || baseMime(file.type) === 'application/json';
        if (!isRec) { const byExt = { webm: 'audio/webm', m4a: 'audio/mp4', mp4: 'audio/mp4', mp3: 'audio/mpeg', ogg: 'audio/ogg', oga: 'audio/ogg', wav: 'audio/wav', aac: 'audio/aac' }[(String(file.name).split('.').pop() || '').toLowerCase()], mime = byExt || baseMime(file.type); return add({ blob: file.slice(0, file.size, mime), mime, title: str(String(file.name).replace(/\.[^.]+$/, ''), 100) || 'הקלטה', kind: 'speech' }); }
        let j; try { j = JSON.parse(await file.text()); } catch (e) { return err('הקובץ אינו קובץ הקלטה תקין.'); }
        if (!j || j.format !== 'govrec' || j.v !== 1 || typeof j.data !== 'string') return err('הקובץ אינו קובץ הקלטה של המערכת.'); const mime = baseMime(j.mime); if (!MIMES.includes(mime)) return err('סוג שמע לא נתמך בקובץ.');
        if (j.data.length > MAX_BYTES * 1.4) return err('ההקלטה בקובץ גדולה מדי.'); let bin; try { bin = atob(j.data); } catch (e) { return err('נתוני השמע בקובץ פגומים.'); } if (bin.length < 100) return err('נתוני השמע בקובץ קצרים מדי.'); if (Number(j.size) && Math.abs(bin.length - Number(j.size)) > 4) return err('גודל השמע לא תואם לכתוב בקובץ. הקובץ פגום או נחתך.');
        const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
        return add({ blob: new Blob([u], { type: mime }), mime, title: j.title, note: j.note, kind: j.kind, created: j.created, dur: j.dur, id: /^[\w-]{3,40}$/.test(j.id || '') ? j.id : '', promiseText: j.promiseText });
    }
    const supported = () => !!(window.MediaRecorder && navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
    const pickMime = () => ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'].find(t => window.MediaRecorder && MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(t)) || '';
    async function usage() { try { const e = navigator.storage && navigator.storage.estimate ? await navigator.storage.estimate() : null; return e ? { used: e.usage || 0, quota: e.quota || 0 } : null; } catch (e) { return null; } }
    async function persist() { try { return navigator.storage && navigator.storage.persist ? await navigator.storage.persist() : false; } catch (e) { return false; } }
    window.GOVVOICE = { KINDS, MAX_N, MAX_BYTES, MAX_SEC, MIMES, all, get, add, update, remove, encryptAll, status, exportFile, audioFile, importFile, supported, pickMime, usage, persist };
})();
