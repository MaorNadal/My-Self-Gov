/* הטיות פעלים בפורטוגזית ברזילאית (v0.60.46): מרחיב את GOV_GRAM.VERBS. 4 זמנים × 4 גופים (eu, você/ele/ela, nós, vocês/eles).
   פעלים רגילים נבנים לפי תבנית, ושינויי כתיב והטיות לא רגילות מוגדרים במפורש. נכתב על ידי Claude ולא נבדק על ידי דובר שפת אם. */
(function () {
    'use strict';
    const g = window.GOV_GRAM; if (!g) return;
    const T = {
        ar: { pres: ['o', 'a', 'amos', 'am'], perf: ['ei', 'ou', 'amos', 'aram'], imp: ['ava', 'ava', 'ávamos', 'avam'] },
        er: { pres: ['o', 'e', 'emos', 'em'], perf: ['i', 'eu', 'emos', 'eram'], imp: ['ia', 'ia', 'íamos', 'iam'] },
        ir: { pres: ['o', 'e', 'imos', 'em'], perf: ['i', 'iu', 'imos', 'iram'], imp: ['ia', 'ia', 'íamos', 'iam'] }
    }, FUT = ['ei', 'á', 'emos', 'ão'];
    // [inf, עברית, אי-סדירות (אופציונלי): { pres, perf, imp, fut } כמערכים מלאים, או { perf1: 'cheguei', pres1: 'peço' }]
    const REG = [
        ['morar', 'לגור'], ['trabalhar', 'לעבוד'], ['comprar', 'לקנות'], ['chegar', 'להגיע', { perf1: 'cheguei', pres1: 'chego' }], ['começar', 'להתחיל', { perf1: 'comecei' }], ['pagar', 'לשלם', { perf1: 'paguei' }],
        ['jogar', 'לשחק', { perf1: 'joguei' }], ['ficar', 'להישאר', { perf1: 'fiquei' }], ['precisar', 'להצטרך'], ['gostar', 'לאהוב (לחבב)'], ['levar', 'לקחת (להוביל)'], ['esperar', 'לחכות'], ['andar', 'ללכת (ברגל)'], ['pegar', 'לתפוס, לקחת', { perf1: 'peguei' }],
        ['voltar', 'לחזור'], ['deixar', 'להשאיר, לאפשר'], ['achar', 'למצוא, לחשוב'], ['usar', 'להשתמש'], ['tomar', 'לקחת, לשתות'], ['encontrar', 'למצוא, לפגוש'], ['mostrar', 'להראות'], ['ligar', 'להתקשר, להדליק', { perf1: 'liguei' }], ['pensar', 'לחשוב'], ['passar', 'לעבור'], ['acordar', 'להתעורר'], ['lavar', 'לשטוף'], ['ajudar', 'לעזור'], ['cozinhar', 'לבשל'],
        ['beber', 'לשתות'], ['aprender', 'ללמוד'], ['vender', 'למכור'], ['receber', 'לקבל'], ['escrever', 'לכתוב'], ['perder', 'לאבד', { pres1: 'perco' }], ['entender', 'להבין'], ['escolher', 'לבחור'], ['conhecer', 'להכיר', { pres1: 'conheço' }], ['correr', 'לרוץ'], ['esquecer', 'לשכוח', { pres1: 'esqueço' }],
        ['partir', 'לעזוב, לצאת'], ['abrir', 'לפתוח'], ['decidir', 'להחליט'], ['assistir', 'לצפות'], ['dormir', 'לישון', { pres: ['durmo', 'dorme', 'dormimos', 'dormem'] }], ['pedir', 'לבקש, להזמין', { pres: ['peço', 'pede', 'pedimos', 'pedem'] }], ['sentir', 'להרגיש', { pres: ['sinto', 'sente', 'sentimos', 'sentem'] }], ['seguir', 'לעקוב, להמשיך', { pres: ['sigo', 'segue', 'seguimos', 'seguem'] }], ['ouvir', 'לשמוע', { pres: ['ouço', 'ouve', 'ouvimos', 'ouvem'] }]
    ];
    REG.push(
        ['lembrar', 'לזכור, להזכיר'], ['parar', 'לעצור'], ['procurar', 'לחפש'], ['tentar', 'לנסות'], ['mudar', 'לשנות, לעבור דירה'], ['viajar', 'לנסוע לטיול'], ['continuar', 'להמשיך'], ['chamar', 'לקרוא (בשם), להזמין'],
        ['perguntar', 'לשאול'], ['responder', 'לענות'], ['estudar', 'ללמוד (להתכונן)'], ['treinar', 'להתאמן'], ['caminhar', 'לצעוד, ללכת'], ['descansar', 'לנוח'], ['dançar', 'לרקוד', { perf1: 'dancei', pres1: 'danço' }],
        ['tocar', 'לנגן, לגעת', { perf1: 'toquei', pres1: 'toco' }], ['explicar', 'להסביר', { perf1: 'expliquei', pres1: 'explico' }], ['buscar', 'לחפש, להביא', { perf1: 'busquei', pres1: 'busco' }], ['cantar', 'לשיר'], ['nadar', 'לשחות'],
        ['cuidar', 'לטפל'], ['ganhar', 'להרוויח, לנצח'], ['gastar', 'להוציא (כסף), לבזבז'], ['guardar', 'לשמור, לאחסן'], ['limpar', 'לנקות'], ['jantar', 'לאכול ארוחת ערב'], ['almoçar', 'לאכול ארוחת צהריים', { perf1: 'almocei', pres1: 'almoço' }],
        ['organizar', 'לארגן'], ['reservar', 'להזמין מקום, לשריין'], ['visitar', 'לבקר'], ['entrar', 'להיכנס'], ['parecer', 'להיראות, להידמות', { pres1: 'pareço' }], ['crescer', 'לגדול', { pres1: 'cresço' }],
        ['prometer', 'להבטיח'], ['vencer', 'לנצח', { pres1: 'venço' }], ['oferecer', 'להציע', { pres1: 'ofereço' }], ['merecer', 'לזכות, להגיע ל', { pres1: 'mereço' }], ['subir', 'לעלות'], ['cumprir', 'לקיים, לעמוד ב'],
        ['dividir', 'לחלק'], ['discutir', 'להתווכח, לדון'], ['permitir', 'לאפשר'], ['garantir', 'להבטיח, לערוב'], ['dirigir', 'לנהוג', { pres1: 'dirijo' }], ['fugir', 'לברוח', { pres: ['fujo', 'foge', 'fugimos', 'fogem'] }],
        ['repetir', 'לחזור על', { pres: ['repito', 'repete', 'repetimos', 'repetem'] }], ['preferir', 'להעדיף', { pres: ['prefiro', 'prefere', 'preferimos', 'preferem'] }], ['servir', 'להגיש, לשמש', { pres: ['sirvo', 'serve', 'servimos', 'servem'] }],
        ['vestir', 'ללבוש', { pres: ['visto', 'veste', 'vestimos', 'vestem'] }], ['mentir', 'לשקר', { pres: ['minto', 'mente', 'mentimos', 'mentem'] }], ['conseguir', 'להצליח, להשיג', { pres: ['consigo', 'consegue', 'conseguimos', 'conseguem'] }]
    );
    const IRR = [
        { inf: 'dizer', he: 'לומר', pres: ['digo', 'diz', 'dizemos', 'dizem'], perf: ['disse', 'disse', 'dissemos', 'disseram'], imp: ['dizia', 'dizia', 'dizíamos', 'diziam'], fut: ['direi', 'dirá', 'diremos', 'dirão'] },
        { inf: 'ver', he: 'לראות', pres: ['vejo', 'vê', 'vemos', 'veem'], perf: ['vi', 'viu', 'vimos', 'viram'], imp: ['via', 'via', 'víamos', 'viam'], fut: ['verei', 'verá', 'veremos', 'verão'] },
        { inf: 'dar', he: 'לתת', pres: ['dou', 'dá', 'damos', 'dão'], perf: ['dei', 'deu', 'demos', 'deram'], imp: ['dava', 'dava', 'dávamos', 'davam'], fut: ['darei', 'dará', 'daremos', 'darão'] },
        { inf: 'saber', he: 'לדעת', pres: ['sei', 'sabe', 'sabemos', 'sabem'], perf: ['soube', 'soube', 'soubemos', 'souberam'], imp: ['sabia', 'sabia', 'sabíamos', 'sabiam'], fut: ['saberei', 'saberá', 'saberemos', 'saberão'] },
        { inf: 'vir', he: 'לבוא', pres: ['venho', 'vem', 'vimos', 'vêm'], perf: ['vim', 'veio', 'viemos', 'vieram'], imp: ['vinha', 'vinha', 'vínhamos', 'vinham'], fut: ['virei', 'virá', 'viremos', 'virão'] },
        { inf: 'pôr', he: 'לשים', pres: ['ponho', 'põe', 'pomos', 'põem'], perf: ['pus', 'pôs', 'pusemos', 'puseram'], imp: ['punha', 'punha', 'púnhamos', 'punham'], fut: ['porei', 'porá', 'poremos', 'porão'] },
        { inf: 'trazer', he: 'להביא', pres: ['trago', 'traz', 'trazemos', 'trazem'], perf: ['trouxe', 'trouxe', 'trouxemos', 'trouxeram'], imp: ['trazia', 'trazia', 'trazíamos', 'traziam'], fut: ['trarei', 'trará', 'traremos', 'trarão'] },
        { inf: 'sair', he: 'לצאת', pres: ['saio', 'sai', 'saímos', 'saem'], perf: ['saí', 'saiu', 'saímos', 'saíram'], imp: ['saía', 'saía', 'saíamos', 'saíam'], fut: ['sairei', 'sairá', 'sairemos', 'sairão'] },
        { inf: 'ler', he: 'לקרוא', pres: ['leio', 'lê', 'lemos', 'leem'], perf: ['li', 'leu', 'lemos', 'leram'], imp: ['lia', 'lia', 'líamos', 'liam'], fut: ['lerei', 'lerá', 'leremos', 'lerão'] },
        { inf: 'cair', he: 'ליפול', pres: ['caio', 'cai', 'caímos', 'caem'], perf: ['caí', 'caiu', 'caímos', 'caíram'], imp: ['caía', 'caía', 'caíamos', 'caíam'], fut: ['cairei', 'cairá', 'cairemos', 'cairão'] },
        { inf: 'rir', he: 'לצחוק', pres: ['rio', 'ri', 'rimos', 'riem'], perf: ['ri', 'riu', 'rimos', 'riram'], imp: ['ria', 'ria', 'ríamos', 'riam'], fut: ['rirei', 'rirá', 'riremos', 'rirão'] },
        { inf: 'medir', he: 'למדוד', pres: ['meço', 'mede', 'medimos', 'medem'], perf: ['medi', 'mediu', 'medimos', 'mediram'], imp: ['media', 'media', 'medíamos', 'mediam'], fut: ['medirei', 'medirá', 'mediremos', 'medirão'] },
        { inf: 'ter que', he: 'להיות חייב (ter que + מקור)', pres: ['tenho que', 'tem que', 'temos que', 'têm que'], perf: ['tive que', 'teve que', 'tivemos que', 'tiveram que'], imp: ['tinha que', 'tinha que', 'tínhamos que', 'tinham que'], fut: ['terei que', 'terá que', 'teremos que', 'terão que'] }
    ];
    const have = new Set(g.VERBS.map(v => v.inf));
    REG.forEach(r => {
        const inf = r[0], k = inf.endsWith('ar') ? 'ar' : inf.endsWith('er') ? 'er' : 'ir', st = inf.slice(0, -2), o = r[2] || {}, t = T[k]; if (have.has(inf)) return;
        const mk = (tn) => o[tn] || t[tn].map(e => st + e); const pres = mk('pres').slice(), perf = mk('perf').slice();
        if (o.pres1) pres[0] = o.pres1; if (o.perf1) perf[0] = o.perf1;
        g.VERBS.push({ inf, he: r[1], pres, perf, imp: t.imp.map(e => st + e), fut: FUT.map(e => inf + e).map((x, i) => i === 1 ? inf + 'á' : x) });
    });
    IRR.forEach(v => { if (!have.has(v.inf)) g.VERBS.push(v); });
})();
