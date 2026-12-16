/* זמנים נוספים לפעלים בפורטוגזית ברזילאית (v0.60.46): condicional, presente do subjuntivo, futuro do subjuntivo.
   הצורות נגזרות מהטבלאות הקיימות (מקור, גוף ראשון בהווה, עבר פשוט ברבים) ולא נכתבות ידנית, ולכן יוצאי דופן מוגדרים במפורש.
   נכתב על ידי Claude ולא נבדק על ידי דובר שפת אם. */
(function () {
    'use strict';
    const g = window.GOV_GRAM; if (!g || g._t2) return; g._t2 = true;
    const SUBJ_IRR = { ser: ['seja', 'seja', 'sejamos', 'sejam'], estar: ['esteja', 'esteja', 'estejamos', 'estejam'], ir: ['vá', 'vá', 'vamos', 'vão'], dar: ['dê', 'dê', 'demos', 'deem'], saber: ['saiba', 'saiba', 'saibamos', 'saibam'] };
    const COND_ST = { dizer: 'dir', fazer: 'far', trazer: 'trar' };
    function subj(v) {
        if (SUBJ_IRR[v.inf]) return SUBJ_IRR[v.inf];
        const st = v.pres[0].slice(0, -1);
        if (/ar$/.test(v.inf)) { const s = /g$/.test(st) ? st + 'u' : /c$/.test(st) ? st.slice(0, -1) + 'qu' : /ç$/.test(st) ? st.slice(0, -1) + 'c' : st; return [s + 'e', s + 'e', s + 'emos', s + 'em']; }
        return [st + 'a', st + 'a', st + 'amos', st + 'am'];
    }
    function cond(v) { const b = COND_ST[v.inf] || v.inf.replace('ô', 'o'); return ['ia', 'ia', 'íamos', 'iam'].map(x => b + x); }
    function fsub(v) { const st = v.perf[3].replace(/ram$/, '').replace(/í$/, 'i'); return [st + 'r', st + 'r', st + 'rmos', st + 'rem']; }
    const PART_IRR = { fazer: 'feito', dizer: 'dito', ver: 'visto', vir: 'vindo', pôr: 'posto', abrir: 'aberto', escrever: 'escrito', ganhar: 'ganhado', pagar: 'pago', sair: 'saído', cair: 'caído', ouvir: 'ouvido' };
    function nonfin(v) { const i = v.inf, e = i.slice(-2);
        const ger = i === 'pôr' ? 'pondo' : i.slice(0, -1) + (e === 'ar' ? 'ando' : e === 'er' ? 'endo' : 'indo').slice(1);
        const part = PART_IRR[i] || (i.slice(0, -2) + (e === 'ar' ? 'ado' : 'ido'));
        return { ger: i === 'vir' ? 'vindo' : ger, part }; }
    const base = Object.fromEntries(g.VERBS.map(v => [v.inf, v]));
    g.VERBS.forEach(v => {
        if (/ que$/.test(v.inf)) { const b = base[v.inf.replace(/ que$/, '')]; if (!b) return; Object.assign(v, nonfin(b), { ger: nonfin(b).ger + ' que', part: nonfin(b).part + ' que' }); v.cond = cond(b).map(x => x + ' que'); v.conj = subj(b).map(x => x + ' que'); v.fsub = fsub(b).map(x => x + ' que'); return; }
        Object.assign(v, nonfin(v)); v.cond = cond(v); v.conj = subj(v); v.fsub = fsub(v);
    });
    g.TENSES.push(['cond', 'condicional: הייתי עושה (eu falaria)'], ['conj', 'סובג׳קטיב הווה: que eu fale'], ['fsub', 'סובג׳קטיב עתידי: quando eu falar']);
})();
