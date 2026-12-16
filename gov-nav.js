/* ממשל אישי - ניווט משותף, עיצוב משותף ושער נעילה אופציונלי. דף חדש מוסיפים כאן פעם אחת. */
(function () {
    'use strict';
    const G = window.GOV;
    const PAGES = [
        { file: 'today.html', icon: '☀️', title: 'היום', desc: 'מסך אחד למה שחייב לקרות היום: פעולות, משימות, איחורים ואירועים.' },
        { file: 'search.html', icon: '🔎', title: 'חיפוש', desc: 'חיפוש מקומי בכל המערכת: הבטחות, משימות, סוגיות, עמדות, מקרים ועוד.' },
        { file: 'habits.html', icon: '🔁', title: 'הרגלים', desc: 'סימון יומי, רצפים ואחוזי עקביות. בלי שיפוט.' },
        { file: 'data.html', icon: '📤', title: 'ייצוא וייבוא', desc: 'CSV של משימות, הרגלים ואירועים, וייבוא משימות ולוח שנה (ICS).' },
        { file: 'backup.html', icon: '🛡️', title: 'גיבוי והתראות', desc: 'גיבוי מוצפן בסיסמה לקובץ והתראות מקומיות לפני משימות ואירועים.' },
        { file: 'partner.html', icon: '🤝', title: 'שותף אחריות', desc: 'סיכום שבועי שאתם בוחרים מה בו ושולחים בעצמכם.' },
        { file: 'council.html', icon: '🧑‍⚖️', title: 'מועצה מייעצת', desc: 'שאלה אחת מכמה זוויות: יועצים אמיתיים ועדשות AI, קול מתנגד ומה יצא בפועל.' },
        { file: 'year.html', icon: '📅', title: 'שנת ממשל', desc: 'סיכום שנתי: ציונים, הבטחות, החלטות, מועצה והרגלים. מחושב בקוד, להדפסה.' },
        { file: 'health.html', icon: '🩺', title: 'בדיקת בריאות', desc: 'מה במערכת נשחק: משימות בלי תיק, הבטחות תקועות, הרגלים רדומים, החלטות לבדיקה. ספירה בלבד.' },
        { file: 'week.html', icon: '🗓️', title: 'סקירה שבועית', desc: 'סקירה מודרכת של 5 דקות: מה הושלם, מה נתקע, מה לוקחים ומה עדיפויות השבוע הבא.' },
        { file: 'log.html', icon: '🌡️', title: 'יומן יומי', desc: 'מצב רוח, אנרגיה ושינה ביומן של 10 שניות, וקשרים רק ממדגם מספיק.' },
        { file: 'nutrition.html', icon: '🍗', title: 'תזונה', desc: 'יעד קלוריות וחלבון, רישום ארוחות, ציון קרבה ליעד, מגמה ולוח חודשי. ייבוא מ-QB.' },
        { file: 'goals.html', icon: '📈', title: 'יעדים מספריים', desc: 'יעד עם מספר פתיחה, יעד ומדידות, והערכת קצב כשיש מספיק נתונים.' },
        { file: 'budget.html', icon: '💼', title: 'הוצאות לפי תיק', desc: 'מיפוי קטגוריות הוצאה לתיקי הממשל והשוואה לשעות מתועדות.' },
        { file: 'printweek.html', icon: '🖨️', title: 'שבוע להדפסה', desc: 'אירועים, משימות ושגרות של השבוע על דף אחד, עם תיבות סימון.' },
        { file: 'insights.html', icon: '🔍', title: 'תובנות ואמינות', desc: 'תובנות שבועיות, הצהרה מול התנהגות וביקורת הציון. מחושב בקוד, בלי AI.' },
        { file: 'analyst.html', icon: '🧠', title: 'ניתוח וכיול', desc: 'קשרים בין שינה, מצב רוח, אימון והרגלים, וכיול ההתראות. חישוב בקוד, בלי AI.' },
        { file: 'book.html', icon: '📖', title: 'ספר הממשלה', desc: 'סיכום חודש להדפסה או לשמירה כ-PDF.' },
        { file: 'index.html', icon: '🏠', title: 'לוח בקרה', desc: 'היום, החודש והסוגיות שעל הפרק במקום אחד.' },
        { file: 'calendar.html', icon: '📅', title: 'לוח שנה ואימונים', desc: 'לוח חודשי לאירועים ולאימונים: בוחרים אימונים, מתכננים ליום, מסמנים בוצע ועוקבים אחרי הרצף.' },
        { file: 'schedule.html', icon: '🗓️', title: 'לוח זמן', desc: 'יומן זמן ממשלתי, ניצול זמן ופגישות.', sections: [['sch-today', 'היום'], ['sch-pie', 'חלוקת זמן'], ['sch-events', 'פגישות']] },
        { file: 'plan.html', icon: '🗺️', title: 'תכנון שבועי', desc: 'בלוקי זמן מראש, יעד שעות לתיק והשוואה לביצוע בפועל.', sections: [['pl-grid', 'השבוע'], ['pl-cmp', 'תכנון מול ביצוע'], ['pl-tg', 'יעדי שעות'], ['pl-alloc', 'עדיפויות בין תיקים']] },
        { file: 'media.html', icon: '🗞️', title: 'חדר חדשות', desc: 'גיליון יומי בשלושה קווי עריכה (מקורב, ביקורתי, עובדות), בריף בוקר וערב, מדד אמינות וארכיון. הכול מנתוני אמת.' },
        { file: 'campaign.html', icon: '🗳️', title: 'מרכז הבחירות', desc: 'מד אמון, סקר שבועי מחושב, מסרי קמפיין ועימות בין מפלגות (AI אופציונלי). הדמיה, לא ציבור אמיתי.' },
        { file: 'street.html', icon: '🗣️', title: 'הרחוב', desc: 'רשת חברתית מדומה: דמויות מגיבות לאירועי היום מהנתונים, טרנדים ומד רעש. הדמיה בלבד.' },
        { file: 'press.html', icon: '📰', title: 'עיתונות', desc: 'עיתון שבועי מנתוני אמת ומסיבת עיתונאים עם שאלות קשות.', sections: [['pr-paper', 'העיתון'], ['pr-conf', 'מסיבת עיתונאים'], ['pr-hist', 'היסטוריה']] },
        { file: 'elections.html', icon: '🏛️', title: 'מפלגות ובחירות', desc: 'מפלגות פנימיות עם מצע, בחירות לחודש הבא והפיכת הזוכה לדוקטרינה.', sections: [['e-parties', 'מפלגות'], ['e-open', 'בחירות חדשות'], ['e-list', 'בחירות']] },
        { file: 'parliament.html', icon: '📜', title: 'פרלמנט והצעות חוק', desc: 'חוקים שאני מחייב את עצמי בהם: הצעה, יתרונות וחסרונות, התנגדויות והכרעה.', sections: [['pa-new', 'הצעה חדשה'], ['pa-list', 'הצעות החוק']] },
        { file: 'cases.html', icon: '🧾', title: 'יומן מקרים', desc: 'מקרים שקרו ואיזו תכונה הם חושפים. דירוג תכונה רק אחרי מספר מקרים.', sections: [['ca-sum', 'תכונות'], ['ca-sug', 'הצעות'], ['ca-add', 'מקרה חדש'], ['ca-list', 'המקרים']] },
        { file: 'voice.html', icon: '🎙️', title: 'הקלטות קול', desc: 'נאומים והבטחות בקול. נשמרים רק במכשיר, עם ייצוא וטעינה בין מכשירים.', sections: [['vo-rec', 'הקלטה'], ['vo-imp', 'טעינה'], ['vo-list', 'ההקלטות']] },
        { file: 'opinion.html', icon: '📣', title: 'דעת קהל', desc: 'שש דמויות מדומות מגיבות לכותרות השבוע. לא ציבור אמיתי, לא משפיע על הציון.', sections: [['op-run', 'מדידה'], ['op-list', 'מדידות']] },
        { file: 'vote.html', icon: '🗳️', title: 'משאל עם והצבעות', desc: 'שאלות להכרעה, קולות אמיתיים ופאנל מדומה. קלט לדיון, לא החלטה.', sections: [['v-new', 'משאל חדש'], ['v-list', 'משאלים']] },
        { file: 'trends.html', icon: '📈', title: 'מגמות והתקדמות', desc: 'הבטחות מכריעות מול הזמן, מגמת הציון, שבועות אחרונים ומצב התיקים.', sections: [['tr-key', 'הבטחות מכריעות'], ['tr-score', 'מגמת ציון'], ['tr-week', 'שבועות'], ['tr-pf', 'תיקים']] },
        { file: 'stances.html', icon: '🧭', title: 'העדפות ועמדות', desc: 'מה אני חושב ומעדיף בכל תחום, ואיך זה משתנה.', sections: [['st-sum', 'סיכום'], ['st-list', 'עמדות'], ['st-chg', 'שינויי דעה'], ['st-chk', 'בדיקת סתירות']] },
        { file: 'tasks.html', icon: '☑️', title: 'משימות', desc: 'כל המשימות, משימות עצמאיות והיסטוריית מה שהושלם.', sections: [['tk-add', 'משימה חדשה'], ['tk-list', 'הרשימה']] },
        { file: 'wish.html', icon: '🎞️', title: 'רשימה צדדית', desc: 'רצונות לזמן הפנוי (סרטים, טיולים, מקומות...), מחוץ לסדר העדיפויות ולציון.', sections: [['w-add', 'הוספה'], ['w-list', 'הרשימות']] },
        { file: 'promises.html', icon: '📜', title: 'הבטחות', desc: 'הבטחות הממשלה לחודש, עדיפויות והתקדמות.', sections: [['promises-add', 'הבטחה חדשה'], ['promises-list', 'רשימת ההבטחות']] },
        { file: 'portfolios.html', icon: '🗂️', title: 'תיקי ממשלה', desc: 'תחומי החיים, השרים, הסוגיות והרעיונות.', sections: [['portfolios-grid', 'התיקים'], ['portfolio-detail', 'פירוט תיק']] },
        { file: 'issues.html', icon: '🔥', title: 'סוגיות', desc: 'סוגיות על הפרק, חומרה וקישור להבטחות ולמשימות.', sections: [['iss-list', 'הסוגיות'], ['iss-detail', 'פירוט']] },
        { file: 'operations.html', icon: '🚀', title: 'מבצעים ורפורמות', desc: 'יחידות גדולות עם שלבים, שמאגדות סוגיות והבטחות. משקל כפול בציון.', sections: [['op-add', 'מבצע חדש'], ['op-list', 'המבצעים'], ['op-detail', 'פירוט']] },
        { file: 'player.html', icon: '🪪', title: 'כרטיס אישי וקו"ח', desc: 'דירוג יכולות לכל תחום, אישיות וקורות חיים מתפתחים בציר זמן.', sections: [['pl-hero', 'הכרטיס'], ['pl-domains', 'תחומים'], ['pl-traits', 'אישיות'], ['pl-cv', 'קורות חיים']] },
        { file: 'career.html', icon: '🧭', title: 'סימולטור קריירה', desc: 'מטרה, דרישות, פער מול הכרטיס האישי, מסלול ותאריך משוער.', sections: [['list', 'מטרות'], ['detail', 'סימולציה']] },
        { file: 'lesson.html', icon: '📘', title: 'שיעור שפה', desc: 'שיעור של כ-15 דקות לפי הרמה: חימום, כלל חדש, מילים עם אסוציאציה, תרגול, האזנה, דיבור וכתיבה עם ציון. פורטוגזית ואנגלית.' },
        { file: 'methods.html', icon: '🧰', title: 'שיטות לימוד', desc: 'תרגולים לכל מיומנות: הכתבה, שיקוף, תרגום בעל פה, דקה על נושא, סידור משפט, השלמת מילה וכתיבה חופשית, בפורטוגזית ובאנגלית. מזין את הרמה האוטומטית.' },
        { file: 'vocab-en.html', icon: '📖', title: 'אוצר מילים באנגלית', desc: 'עיון וחיפוש בכל הביטויים והמילים המתקדמים באנגלית: לפי קבוצה ורמה, עם הקראה ורשימה אישית מסומנת.' },
        { file: 'tutor.html', icon: '🧑‍🏫', title: 'מורה פרטי', desc: 'צ\'אט חופשי עם מורה של Gemini באנגלית (ובפורטוגזית) ברמה שלך. תיקון אחרי כל הודעה, יומן טעויות ותרגול הטעויות. מזין את רמת הכתיבה.' },
        { file: 'write.html', icon: '✍️', title: 'כתיבה עם ציון', desc: 'כתיבת סיפורים, מכתבים וחוות דעת בפורטוגזית ובאנגלית. Gemini נותן ציון מורכב מדקדוק, אוצר מילים, מבנה, עמידה במשימה וכתיב, עם תיקונים וגרסה משופרת. מזין את רמת הכתיבה.' },
        { file: 'grammar.html', icon: '🧩', title: 'דקדוק והטיות', desc: 'אלפבית וצלילים, הטיות של כ-70 פעלים בפורטוגזית ב-4 זמנים עם תרגול בהקלדה, וכללי דקדוק A1-C1 עם תרגול. מזין את רמת הכתיבה.' },
        { file: 'level.html', icon: '🏅', title: 'רמה ומבחנים', desc: 'רמת CEFR אוטומטית לכל מיומנות, נקודות, מיון ומבחני עליית רמה. פורטוגזית ואנגלית (B2 ומעלה).' },
        { file: 'lang.html', icon: '🗣️', title: 'לימוד שפות', desc: 'רמת CEFR לכל מיומנות, יעד, יומן לימוד, רצף, קצב שבועי ותחזית סיום.', sections: [['list', 'שפות'], ['detail', 'פירוט']] },
        { file: 'vocab.html', icon: '🇧🇷', title: 'פורטוגזית', desc: 'מילים עם הקראה, מבחנים, תרגול רציף ותרגום משפטים לטיול.' },
        { file: 'talk.html', icon: '🎭', title: 'שיחה עם דמויות', desc: 'שיחה אמיתית בפורטוגזית בסיטואציות מגוונות, לפחות שתי דקות, עם פידבק.' },
        { file: 'boost.html', icon: '🚀', title: 'מאיץ שפה', desc: 'כיול ביטחון, מוקשים, דיבור וציון, וכיסוי מילים בטקסט.' },
        { file: 'articles.html', icon: '📰', title: 'קריאה בפורטוגזית', desc: 'מאמרים קצרים עם תרגום מילה בלחיצה ושאלות הבנה.' },
        { file: 'lab.html', icon: '🧪', title: 'מעבדת למידה', desc: 'בניית משפטים, השלמת מילה והכתבה: שלוש טכניקות שליפה פעילה.' },
        { file: 'quiz.html', icon: '📝', title: 'שאלונים', desc: 'שאלון אישיות קצר, ושאלוני רפלקציה שה-AI מייצר ומנתח.', sections: [['list', 'שאלונים'], ['detail', 'פירוט']] },
        { file: 'central.html', icon: '🎯', title: 'השאלון המרכזי', desc: 'שאלון רב-שיטתי ליסודות: בחר הכי/הכי פחות, תדירות, הכרעות, תרחישים, רגיל מול לחץ, עם בדיקות אמינות.' },
        { file: 'elements.html', icon: '🔥', title: 'ארבעת היסודות', desc: 'שאלון של 200 היגדים: אחוזי אש, מים, אדמה ואוויר, והיסוד המרכזי.', sections: [['app', 'השאלון והתוצאה']] },
        { file: 'cabinet.html', icon: '🏛️', title: 'קבינט', desc: 'החלטות מרכזיות, אפשרויות, השפעה על הבטחות ואמנות, ובדיקת תוצאה בדיעבד.', sections: [['cabinet-new', 'נושא חדש'], ['cabinet-list', 'כל ההחלטות'], ['cabinet-detail', 'דיון'], ['cabinet-insight', 'איכות החלטות']] },
        { file: 'treaties.html', icon: '🤝', title: 'יחסי חוץ', desc: 'אמנות והסכמים עם אנשים, קבוצות וגופים, ומחיר הפרה.', sections: [['treaties-overview', 'תמונת מצב'], ['treaties-form', 'אמנה חדשה'], ['treaties-list', 'לפי צד']] },
        { file: 'people.html', icon: '👥', title: 'יחסים', desc: 'אנשים, יומן יחסים, אינדקס קרבה ואמנות לכל אדם.', sections: [['people-overview', 'תמונת מצב'], ['people-list', 'אנשים'], ['people-detail', 'פירוט']] },
        { file: 'ministers.html', icon: '🎖️', title: 'שרים והיסטוריה', desc: 'שרים, דירוג, דפי שר והיסטוריית ממשלות.', sections: [['min-list', 'השרים'], ['min-history', 'היסטוריית ממשלות'], ['min-diff', 'קושי משרדים']] },
        { file: 'live.html', icon: '📡', title: 'דשבורד חי', desc: 'מסך חי עם גרפים: ציון, הבטחות, משימות, זמן, הוצאות, נסיעה והישגים.' },
        { file: 'money.html', icon: '💰', title: 'מעקב הוצאות', desc: 'הוצאות חודשיות, תקציב, קצב והוצאות נסיעה מסונכרנות.' },
        { file: 'trip.html', icon: '✈️', title: 'נסיעה לחו"ל', desc: 'ספירה לאחור, מוכנות, מידע על היעד, שפה ומעקב הוצאות.' },
        { file: 'wins.html', icon: '🏆', title: 'הישגי הממשלה', desc: 'הישגים מעבר להבטחות ולסוגיות, כבונוס שקוף לציון.' },
        { file: 'review.html', icon: '📊', title: 'ציון חודשי', desc: 'ציון הממשלה, הערכה עצמית והיסטוריית ממשלות.', sections: [['review-current', 'החודש'], ['review-progress', 'במה התקדמתי'], ['review-history', 'היסטוריית ממשלות']] }
    ];
    window.GOV_SITE = { PAGES };
    const cur = location.pathname.split('/').pop() || 'index.html';
    const page = PAGES.find(p => p.file === cur);

    // תפריט מקובץ: כפתורים שנפתחים (קבוצה = כפתור). דף חדש מוסיפים ל-PAGES ולקבוצה המתאימה כאן.
    const GROUPS = [
        { id: 'home', icon: '🏠', title: 'בית', files: ['index.html', 'today.html', 'week.html', 'printweek.html', 'health.html', 'habits.html', 'log.html', 'goals.html', 'nutrition.html', 'search.html', 'live.html'] },
        { id: 'today', icon: '🗓️', title: 'היום והזמן', files: ['calendar.html', 'schedule.html', 'plan.html', 'tasks.html', 'wish.html'] },
        { id: 'goals', icon: '🎯', title: 'יעדים', files: ['promises.html', 'issues.html', 'operations.html', 'portfolios.html'] },
        { id: 'gov', icon: '🏛️', title: 'ממשל', files: ['cabinet.html', 'treaties.html', 'people.html', 'ministers.html', 'council.html', 'media.html', 'street.html', 'campaign.html', 'press.html', 'vote.html', 'elections.html', 'parliament.html', 'voice.html', 'opinion.html'] },
        { id: 'me', icon: '🪪', title: 'אני', files: ['player.html', 'backup.html', 'data.html', 'cases.html', 'stances.html', 'career.html', 'lesson.html', 'level.html', 'grammar.html', 'write.html', 'tutor.html', 'vocab-en.html', 'methods.html', 'lang.html', 'vocab.html', 'boost.html', 'talk.html', 'articles.html', 'lab.html', 'quiz.html', 'elements.html', 'central.html'] },
        { id: 'life', icon: '🧭', title: 'חיים', files: ['money.html', 'budget.html', 'trip.html'] },
        { id: 'score', icon: '📊', title: 'ציון והישגים', files: ['review.html', 'trends.html', 'insights.html', 'analyst.html', 'book.html', 'year.html', 'partner.html', 'wins.html'] }
    ];
    const pg = f => PAGES.find(x => x.file === f);
    const itemHtml = p => `<a href="${p.file}" class="gn-item${p.file === cur ? ' on' : ''}"><span class="gn-ic">${p.icon}</span><span><b>${p.title}</b><small>${p.desc}</small></span></a>`;
    const links = GROUPS.map(g => {
        const ps = g.files.map(pg).filter(Boolean); if (!ps.length) return '';
        if (ps.length === 1) { const p = ps[0]; return `<a href="${p.file}" class="gn-btn${p.file === cur ? ' on' : ''}">${p.icon} ${g.id === 'score' ? 'ציון וסיכום' : p.title}</a>`; }
        const here = ps.some(p => p.file === cur);
        return `<div class="gn-grp"><button type="button" class="gn-btn${here ? ' on' : ''}" aria-haspopup="true" aria-expanded="false" data-gn="${g.id}">${g.icon} ${g.title} <span class="gn-car">▾</span></button><div class="gn-panel" role="menu" id="gn-${g.id}" hidden>${ps.map(itemHtml).join('')}</div></div>`;
    }).join('');
    const lockBtn = G.lock.isSet() ? `<button type="button" onclick="GOV.lock.lockNow()" class="px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 hover:border-amber-400 text-slate-300 transition" title="נעל עכשיו">🔒</button>` : '';
    let html = `<nav class="sticky top-0 z-50 bg-slate-900/95 backdrop-blur border-b border-slate-800 px-4 py-3 shadow-xl">
        <div class="max-w-6xl mx-auto flex flex-wrap justify-between items-center gap-3">
            <a href="index.html" class="flex items-center gap-3"><span class="text-3xl">🏛️</span><span><span class="font-black text-xl tracking-wider text-amber-400 block leading-none">ממשל אישי</span>
            <span class="inline-flex mt-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/40">${page ? page.icon + ' ' + page.title : ''}</span></span></a>
            <div class="flex flex-wrap items-center gap-2 text-xs md:text-sm font-semibold">${links}${lockBtn}</div>
        </div></nav>`;
    if (page && page.sections) html += `<div class="no-print max-w-6xl mx-auto px-4 pt-4 flex flex-wrap gap-2 text-xs font-semibold">${page.sections.map(s => `<a href="#${s[0]}" class="px-3 py-1.5 rounded-full bg-slate-800 hover:bg-amber-600 text-slate-200 border border-slate-700 transition">${s[1]}</a>`).join('')}</div>`;

    const st = document.createElement('style');
    st.textContent = `section[id]{scroll-margin-top:5rem}
.g-card{min-width:0;overflow-wrap:anywhere}.g-card img,.g-card svg,.g-card canvas{max-width:100%}
textarea.g-inp,input.g-inp,select.g-inp{max-width:100%;box-sizing:border-box}
body{overflow-x:clip}
@media(max-width:640px){.g-btn{min-height:40px;padding:8px 12px}.g-inp{font-size:16px}.g-card{padding:12px;border-radius:14px}
/* שורות עם כותרת + תגית + טקסט משני: בטלפון הכותרת לא נדחסת לאות בשורה, השורה יורדת לשורה נוספת */
.flex.items-center:not(.g-nowrap){flex-wrap:wrap}.flex>.flex-1{min-width:7.5em}}
.g-card{background:#1e293b80;border:1px solid #334155;border-radius:18px;padding:16px}
.g-lab{display:block;color:#94a3b8;font-size:12px}
.g-inp{width:100%;margin-top:3px;background:#020617;border:1px solid #475569;border-radius:9px;padding:7px 9px;color:#fff;font-size:13px;font-family:inherit}
.g-inp:focus{outline:none;border-color:#fbbf24}
.g-btn{background:#1e293b;border:1px solid #475569;border-radius:9px;padding:6px 12px;color:#e2e8f0;cursor:pointer;font-size:12px;font-weight:700}
.g-btn:hover{border-color:#fbbf24}.g-btn:disabled{opacity:.5;cursor:not-allowed}
.g-btn.pri{background:#b45309;border-color:#fbbf24;color:#fff}.g-btn.ok{background:#047857;border-color:#34d399;color:#fff}.g-btn.red{background:#7f1d1d;border-color:#f87171;color:#fff}
.g-bar{height:8px;border-radius:999px;background:#0f172a;overflow:hidden}.g-bar>i{display:block;height:100%;border-radius:999px}
.g-chip{display:inline-block;font-size:10px;font-weight:800;padding:1px 9px;border-radius:999px;border:1px solid}
.gn-btn{display:inline-flex;align-items:center;gap:4px;padding:6px 12px;border-radius:10px;background:#1e293b;color:#e2e8f0;border:1px solid transparent;font-weight:700;cursor:pointer;font-family:inherit;font-size:inherit;transition:.15s}
.gn-btn:hover,.gn-btn[aria-expanded=true]{background:#334155;border-color:#fbbf24}.gn-btn.on{background:#b45309;color:#fff}.gn-car{font-size:10px;opacity:.8;transition:transform .15s}.gn-btn[aria-expanded=true] .gn-car{transform:rotate(180deg)}
.gn-grp{position:relative}.gn-panel{position:absolute;top:calc(100% + 8px);right:0;z-index:60;width:300px;background:#0f172a;border:1px solid #475569;border-radius:14px;padding:6px;box-shadow:0 18px 40px #000a}
.gn-panel[hidden]{display:none}.gn-item{display:flex;gap:10px;align-items:flex-start;padding:8px 10px;border-radius:10px;color:#e2e8f0;text-decoration:none}.gn-item:hover{background:#1e293b}.gn-item.on{background:#b4530933}
.gn-item b{display:block;font-size:13px}.gn-item small{display:block;color:#94a3b8;font-size:11px;font-weight:400;line-height:1.35;margin-top:1px}.gn-ic{font-size:18px;line-height:1.2}
@media (max-width:640px){.gn-grp{position:static}.gn-panel{position:fixed;right:12px;left:12px;top:64px;width:auto;max-height:70vh;overflow:auto}}
/* ---- שכבת עיצוב רוחבית (v0.60.46): גרדיאנטים, צללים, מיקוד נגיש ומעברים חלקים. בלי הנפשת כניסה לכרטיסים כדי שרענון חלקי לא יהבהב ---- */
html{scroll-behavior:smooth}
body{background-image:radial-gradient(1100px 480px at 88% -8%,rgba(245,158,11,.10),transparent 60%),radial-gradient(900px 480px at -8% 8%,rgba(99,102,241,.09),transparent 55%);background-attachment:fixed}
.g-card{background:linear-gradient(160deg,rgba(30,41,59,.66),rgba(15,23,42,.58));box-shadow:0 10px 26px -16px rgba(0,0,0,.75),inset 0 1px 0 rgba(255,255,255,.04);transition:border-color .2s,box-shadow .2s}
.g-card:hover{border-color:#475569}
.g-btn{transition:transform .08s,border-color .15s,background .15s,box-shadow .15s}
.g-btn:hover:not(:disabled){background:#273449;box-shadow:0 0 0 3px rgba(251,191,36,.12)}
.g-btn:active:not(:disabled){transform:translateY(1px) scale(.98)}
.g-btn.pri{background:linear-gradient(135deg,#d97706,#b45309);box-shadow:0 8px 18px -10px rgba(245,158,11,.8)}
.g-btn.ok{background:linear-gradient(135deg,#059669,#047857)}.g-btn.red{background:linear-gradient(135deg,#991b1b,#7f1d1d)}
.g-btn.pri:hover:not(:disabled){background:linear-gradient(135deg,#f59e0b,#c2610c)}.g-btn.ok:hover:not(:disabled){background:linear-gradient(135deg,#10b981,#059669)}
.g-inp{transition:border-color .15s,box-shadow .15s}.g-inp:focus{box-shadow:0 0 0 3px rgba(251,191,36,.18)}
:where(a,button,input,select,textarea,summary,[tabindex]):focus-visible{outline:2px solid #fbbf24;outline-offset:2px}
.g-bar>i{transition:width .6s cubic-bezier(.2,.8,.2,1)}
.g-chip{backdrop-filter:blur(2px)}
nav{backdrop-filter:blur(10px)}
::selection{background:rgba(251,191,36,.35)}
*{scrollbar-color:#475569 transparent;scrollbar-width:thin}
@media (prefers-reduced-motion:reduce){html{scroll-behavior:auto}*,*::before,*::after{transition-duration:.01ms!important;animation-duration:.01ms!important}}
@media print{nav,.no-print,button{display:none!important}body{background:#fff!important;color:#000!important}}`;
    document.head.appendChild(st);
    document.currentScript.insertAdjacentHTML('beforebegin', html);
    (function navMenus() {   // פתיחה/סגירה: לחיצה על כפתור, לחיצה בחוץ, Esc. כפתור אחד פתוח בכל רגע
        const closeAll = (except) => document.querySelectorAll('.gn-btn[data-gn]').forEach(b => { if (b !== except) { b.setAttribute('aria-expanded', 'false'); const p = document.getElementById('gn-' + b.dataset.gn); if (p) p.hidden = true; } });
        document.addEventListener('click', ev => { const b = ev.target.closest && ev.target.closest('.gn-btn[data-gn]'); if (b) { const open = b.getAttribute('aria-expanded') !== 'true'; closeAll(b); b.setAttribute('aria-expanded', String(open)); document.getElementById('gn-' + b.dataset.gn).hidden = !open; return; } if (!(ev.target.closest && ev.target.closest('.gn-panel'))) closeAll(); });
        document.addEventListener('keydown', ev => { if (ev.key === 'Escape') closeAll(); });
    })();

    // ---- אפליקציה (PWA, v0.22): manifest, אייקונים, Service Worker, כפתור התקנה ----
    (function pwa() {
        try {
            const h = document.head, add = (tag, a) => { const e = document.createElement(tag); Object.keys(a).forEach(k => e.setAttribute(k, a[k])); h.appendChild(e); };
            if (!document.querySelector('link[rel=manifest]')) add('link', { rel: 'manifest', href: 'manifest.json' });
            window.GOV_PWA_DIAG = async () => { const r = [], t = async (name, f) => { try { r.push([name, await f()]); } catch (e) { r.push([name, 'נכשל: ' + (e && e.message || e)]); } }; const okf = async u => { const x = await fetch(u, { cache: 'no-store' }); if (!x.ok) throw new Error('HTTP ' + x.status); return x; };
                await t('כתובת https', async () => (location.protocol === 'https:' || location.hostname === 'localhost') ? 'תקין' : 'נכשל: האתר לא ב-https (' + location.protocol + ')');
                let man = null; await t('קובץ manifest.json', async () => { const x = await okf('manifest.json'); man = await x.json(); return 'נמצא (' + (x.headers.get('content-type') || '?') + ')'; });
                if (man) { for (const i of (man.icons || [])) await t('אייקון ' + i.sizes, async () => { const x = await okf(i.src); const b = await x.blob(); if (!/image\/png/.test(b.type)) throw new Error('סוג קובץ ' + b.type); return 'תקין'; }); await t('שדות חובה', async () => (man.name && man.start_url && man.display && (man.icons || []).some(i => /192/.test(i.sizes)) && (man.icons || []).some(i => /512/.test(i.sizes))) ? 'תקין' : 'נכשל: חסר שם/כתובת התחלה/אייקון 192 או 512'); await t('start_url נגיש', async () => { await okf(man.start_url); return 'תקין'; }); }
                await t('Service Worker', async () => { const g = await navigator.serviceWorker.getRegistration(); return g ? 'רשום (' + (g.active ? 'פעיל' : 'ממתין') + ')' : 'נכשל: לא רשום (פתח את האתר שוב אחרי הטעינה הראשונה)'; });
                return r; };
            add('link', { rel: 'icon', type: 'image/png', href: 'icon-192.png' }); add('link', { rel: 'apple-touch-icon', href: 'apple-touch-icon.png' });
            add('meta', { name: 'theme-color', content: '#0f172a' }); add('meta', { name: 'mobile-web-app-capable', content: 'yes' }); add('meta', { name: 'apple-mobile-web-app-capable', content: 'yes' }); add('meta', { name: 'apple-mobile-web-app-title', content: 'ממשל אישי' });
            let dip = null;
            window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); dip = e; window.dispatchEvent(new Event('gov:pwa')); });
            window.addEventListener('appinstalled', () => { dip = null; window.dispatchEvent(new Event('gov:pwa')); });
            const standalone = () => (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
            window.GOV_PWA = { canInstall: () => !!dip, installed: standalone, ios: () => /iphone|ipad|ipod/i.test(navigator.userAgent), install: async () => { if (!dip) return false; dip.prompt(); const r = await dip.userChoice.catch(() => null); dip = null; window.dispatchEvent(new Event('gov:pwa')); return !!(r && r.outcome === 'accepted'); },
                sw: () => navigator.serviceWorker && navigator.serviceWorker.controller ? 'active' : 'none' };
            if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) window.addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(() => {}); });
        } catch (e) {}
    })();

    // אם נטען gov-core.js ישן (מטמון, או קובץ שלא הועלה): מציגים הודעה ברורה במקום דף ריק
    if (!window.GOV || window.GOV.VERSION !== '0.60.46') { window.addEventListener('DOMContentLoaded', () => { document.body.insertAdjacentHTML('afterbegin', '<div style="position:sticky;top:0;z-index:2000;background:#7f1d1d;color:#fff;padding:10px 14px;font:14px Rubik,sans-serif;direction:rtl;text-align:right">⚠️ גרסאות הקבצים לא תואמות (נטען gov-core.js ' + ((window.GOV && window.GOV.VERSION) || 'ישן') + ', נדרש 0.60.46). פתרון: ודא שהעלית את כל הקבצים מה-zip (בעיקר gov-core.js) ל-GitHub, המתן דקה-שתיים, ורענן בלי מטמון (באנדרואיד: הגדרות הדפדפן ← נקה נתוני אתר מטמון בלבד, לא "נתוני אתר" כי זה ימחק את הנתונים!).</div>'); }); }
    document.write('<script src="gov-vault.js?v=0.60.46"><\/script>');   // כספת המפתחות (נטענת לפני הסנכרון וה-AI)
    document.write('<script src="gov-sync.js?v=0.60.46"><\/script>');
    document.write('<script src="gov-autotrack.js?v=0.60.46"><\/script>');   // מעקב אוטומטי מדדים -> הבטחות/סוגיות/משימות
    document.write('<script src="gov-ai.js?v=0.60.46"><\/script>');
    document.write('<script src="gov-review.js?v=0.60.46"><\/script>');    // הערכת ביטול (סוגיות והבטחות)    // שכבת AI משותפת (מפתח Gemini של המשתמש)    // סנכרון לענן: נטען סינכרונית בכל דף, כדי שכל שמירה תופעל אוטומטית


    // מכשיר חדש: קישור חיבור (#setup=...) או gov-config.enc.json. מזינים סיסמה: מפענחים, קובעים אותה כסיסמת כניסה, שומרים את הכתובת והמפתח בכספת ומושכים נתונים.
    (async function newDeviceSetup() {
        try {
            if (document.readyState === 'loading') await new Promise(r => window.addEventListener('DOMContentLoaded', r));
            const V = window.GOV_VAULT, S = window.GOV_SYNC;
            if (!V || !S || !V.supported() || G.lock.isSet() || V.exists()) return;
            let obj = S.parseLink(location.hash);
            if (!obj) { try { const r = await fetch('gov-config.enc.json', { cache: 'no-store' }); if (r.ok) obj = await r.json(); } catch (e) {} }
            if (!obj || !obj.ct) return;
            document.body.insertAdjacentHTML('afterbegin', `<div id="govSetup" style="position:fixed;inset:0;z-index:1001;background:#020617;display:flex;align-items:center;justify-content:center;padding:16px"><form id="govSetupForm" style="width:100%;max-width:340px;text-align:center"><div style="font-size:48px">🏛️</div><div style="font-weight:900;font-size:20px;color:#fbbf24;margin-bottom:6px">חיבור מכשיר חדש</div><div style="font-size:12px;color:#94a3b8;margin-bottom:12px">הזן את סיסמת הממשלה. המערכת תתחבר לענן, תמשוך את הנתונים ותשמור את המפתחות מוצפנים במכשיר הזה.</div><input id="govSetupPw" type="password" autocomplete="current-password" placeholder="סיסמה" class="g-inp" style="text-align:center;font-size:16px"><button class="g-btn pri" style="width:100%;margin-top:10px;padding:9px">התחבר</button><button type="button" id="govSetupSkip" class="g-btn" style="width:100%;margin-top:6px">דלג (התחל בלי ענן)</button><div id="govSetupMsg" style="color:#f87171;font-size:12px;margin-top:8px;min-height:1rem"></div></form></div>`);
            const msg = t => { document.getElementById('govSetupMsg').textContent = t; };
            document.getElementById('govSetupSkip').onclick = () => { document.getElementById('govSetup').remove(); history.replaceState(null, '', location.pathname); };
            document.getElementById('govSetupForm').addEventListener('submit', async ev => {
                ev.preventDefault(); const pw = document.getElementById('govSetupPw').value; msg('מתחבר…');
                const d = await S.importConfig(pw, obj); if (!d.ok) { msg(d.error); return; }
                if (!(await G.lock.set(pw)) || !(await V.unlock(pw))) { msg('לא ניתן היה להגדיר סיסמה בדפדפן הזה.'); return; }
                const sv = await S.setConfig({ url: d.url, token: d.token, auto: true }); if (!sv.ok) { msg(sv.error); return; }
                const pl = await S.pull(); if (pl.state === 'error') msg('החיבור נשמר, אך המשיכה נכשלה: ' + (pl.msg || ''));
                history.replaceState(null, '', location.pathname); location.reload();
            });
        } catch (e) {}
    })();

    // סשן "פתוח" בלי כספת פתוחה (למשל אחרי נעילה אוטומטית): חוזרים למסך הסיסמה
    window.addEventListener('gov:vault', () => { const V = window.GOV_VAULT; if (V && V.supported() && G.lock.isSet() && G.lock.unlocked() && !V.isOpen() && !document.getElementById('govSetup')) { try { sessionStorage.removeItem('gov_unlocked'); } catch (e) {} location.reload(); } });

    if (!G.lock.unlocked()) {
        document.body.insertAdjacentHTML('afterbegin', `<div id="govGate" style="position:fixed;inset:0;z-index:1000;background:#020617;display:flex;align-items:center;justify-content:center;padding:16px">
            <form id="govGateForm" style="width:100%;max-width:320px;text-align:center"><div style="font-size:48px">🏛️</div><div style="font-weight:900;font-size:22px;color:#fbbf24;margin-bottom:14px">ממשל אישי</div>
            <input id="govPin" type="password" autocomplete="current-password" placeholder="סיסמה" class="g-inp" style="text-align:center;font-size:16px">
            <button class="g-btn pri" style="width:100%;margin-top:10px;padding:9px">כניסה</button><div id="govGateMsg" style="color:#f87171;font-size:12px;margin-top:8px;min-height:1rem"></div></form></div>`);
        const f = document.getElementById('govGateForm'); document.getElementById('govPin').focus();
        f.addEventListener('submit', async ev => {
            ev.preventDefault();
            const pw = document.getElementById('govPin').value;
            if (await G.lock.check(pw)) { if (window.GOV_VAULT) { await GOV_VAULT.unlock(pw); await GOV_VAULT.migrate(); } document.getElementById('govGate').remove(); }
            else { document.getElementById('govGateMsg').textContent = 'סיסמה שגויה.'; document.getElementById('govPin').value = ''; }
        });
    }
})();

/* GOV_REC: טופס תדירות משותף (ימים בשבוע / כל N ימים-שבועות / כל N חודשים) לאמנות. form(px, {rec,days}, optional) ו-read(px) -> {error} | {rec, days} */
window.GOV_REC = (function () {
    const G = window.GOV, h = G.esc, $ = id => document.getElementById(id);
    const kinds = opt => (opt ? '<option value="none">ללא</option>' : '') + Object.entries(G.routines.REC_KINDS).map(([k, l]) => `<option value="${k}">${l}</option>`).join('');
    function form(px, v, opt) {
        const rec = v.rec || { kind: 'weekdays', n: 2, unit: 'week', dom: 1, anchor: G.localDate() }, days = v.days || [], k = rec.kind === 'weekdays' && opt && !days.length ? 'none' : rec.kind, anc = rec.anchor || G.localDate();
        return `<div class="space-y-1.5"><label class="text-[10px] text-slate-400">תדירות${opt ? ' (אופציונלי)' : ''}<select id="${px}Kind" class="g-inp" style="margin:0" onchange="GOV_REC.kind('${px}')">${kinds(opt).replace(`value="${k}"`, `value="${k}" selected`)}</select></label>
            <div id="${px}W" style="display:${k === 'weekdays' ? '' : 'none'}" class="flex flex-wrap gap-1">${G.DOW.map((d, i) => `<label class="text-xs px-2 py-1 rounded-lg border border-slate-600 cursor-pointer"><input type="checkbox" class="${px}Day accent-amber-400" value="${i}" ${days.includes(i) ? 'checked' : ''}> ${d}׳</label>`).join('')}</div>
            <div id="${px}I" style="display:${k === 'interval' ? '' : 'none'}" class="grid grid-cols-3 gap-2 items-end"><label class="text-[10px] text-slate-400">כל<input id="${px}N" type="number" min="1" max="90" class="g-inp" style="margin:0" value="${rec.kind === 'interval' ? rec.n : 2}"></label>
                <label class="text-[10px] text-slate-400">יחידה<select id="${px}U" class="g-inp" style="margin:0"><option value="day"${rec.kind === 'interval' && rec.unit === 'day' ? ' selected' : ''}>ימים</option><option value="week"${rec.kind !== 'interval' || rec.unit === 'week' ? ' selected' : ''}>שבועות</option></select></label>
                <label class="text-[10px] text-slate-400">החל מתאריך<input id="${px}A" type="date" class="g-inp" style="margin:0" value="${h(anc)}"></label></div>
            <div id="${px}M" style="display:${k === 'monthly' ? '' : 'none'}" class="grid grid-cols-3 gap-2 items-end"><label class="text-[10px] text-slate-400">כל (חודשים)<input id="${px}Mn" type="number" min="1" max="12" class="g-inp" style="margin:0" value="${rec.kind === 'monthly' ? rec.n : 1}"></label>
                <label class="text-[10px] text-slate-400">ביום בחודש<input id="${px}D" type="number" min="1" max="31" class="g-inp" style="margin:0" value="${rec.dom || 1}"></label>
                <label class="text-[10px] text-slate-400">החל מחודש<input id="${px}Ma" type="month" class="g-inp" style="margin:0" value="${h(anc.slice(0, 7))}"></label></div></div>`;
    }
    function kind(px) { const k = $(px + 'Kind').value; $(px + 'W').style.display = k === 'weekdays' ? '' : 'none'; $(px + 'I').style.display = k === 'interval' ? '' : 'none'; $(px + 'M').style.display = k === 'monthly' ? '' : 'none'; }
    function read(px) {
        const k = $(px + 'Kind').value; if (k === 'none') return { rec: { kind: 'weekdays' }, days: [] };
        if (k === 'weekdays') return { rec: { kind: 'weekdays' }, days: [...document.querySelectorAll('.' + px + 'Day:checked')].map(c => Number(c.value)) };
        if (k === 'interval') { const n = Number($(px + 'N').value); if (!(n >= 1 && n <= 90) || !$(px + 'A').value) return { error: 'הזן מספר בין 1 ל-90 ותאריך התחלה.' }; return { rec: { kind: k, n, unit: $(px + 'U').value, anchor: $(px + 'A').value }, days: [] }; }
        const n = Number($(px + 'Mn').value), d = Number($(px + 'D').value); if (!(n >= 1 && n <= 12) || !(d >= 1 && d <= 31) || !$(px + 'Ma').value) return { error: 'הזן כל כמה חודשים, יום בחודש (1-31) וחודש התחלה.' };
        return { rec: { kind: k, n, dom: d, anchor: $(px + 'Ma').value + '-01' }, days: [] };
    }
    return { form, kind, read };
})();

// טעינת מעבר השפה (v0.38): נטען בכל דף דרך gov-nav.js כדי לא לערוך כל דף
(function () { try { const s = document.createElement('script'); s.src = 'gov-i18n.js?v=0.60.46'; (document.head || document.documentElement).appendChild(s); } catch (e) {} })();

// ריבוי בעברית (v0.60.46): "1 משימות" -> "משימה אחת". פועל רק בעברית, על צמתי טקסט, כדי לא לערוך כל דף.
(function () {
    try { if (localStorage.getItem('gov_lang') === 'en') return; } catch (e) { }
    const W = { 'משימות': 'משימה אחת', 'הבטחות': 'הבטחה אחת', 'סוגיות': 'סוגיה אחת', 'שלבים': 'שלב אחד', 'ימים': 'יום אחד', 'שעות': 'שעה אחת', 'דקות': 'דקה אחת', 'תוצאות': 'תוצאה אחת', 'מילים': 'מילה אחת', 'שאלות': 'שאלה אחת', 'פעמים': 'פעם אחת', 'חודשים': 'חודש אחד', 'שבועות': 'שבוע אחד', 'שנים': 'שנה אחת', 'ישיבות': 'ישיבה אחת', 'החלטות': 'החלטה אחת', 'הצעות': 'הצעה אחת', 'אירועים': 'אירוע אחד', 'פגישות': 'פגישה אחת', 'מפלגות': 'מפלגה אחת', 'בחירות': 'בחירה אחת', 'טעויות': 'טעות אחת', 'משפטים': 'משפט אחד', 'קולות': 'קול אחד' };
    const RE = new RegExp('(^|[^\\d/.:%\\-])(ב-|ל-|מ-)?1 (' + Object.keys(W).join('|') + ')(?![א-ת])', 'g');
    const fix = t => t.replace(RE, (m, a, p, w) => a + (p ? p.slice(0, -1) : '') + W[w]);
    function walk(n) { if (n.nodeType === 3) { const v = n.nodeValue; if (v && v.indexOf('1 ') >= 0) { const f = fix(v); if (f !== v) n.nodeValue = f; } return; } if (n.nodeType !== 1 || /^(SCRIPT|STYLE|TEXTAREA|INPUT)$/.test(n.tagName) || n.hasAttribute('data-notr')) return; for (let c = n.firstChild; c; c = c.nextSibling) walk(c); }
    let busy = false, tm = 0;
    const run = () => { if (!document.body) return; busy = true; try { walk(document.body); } catch (e) { } busy = false; };
    const start = () => { run(); try { new MutationObserver(() => { if (busy) return; clearTimeout(tm); tm = setTimeout(run, 60); }).observe(document.body, { childList: true, subtree: true, characterData: true }); } catch (e) { } };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();

// גרסאות מקומיות אוטומטיות (v0.61): טוען את gov-backup.js בכל דף כדי שהצילום היומי יפעל בלי קשר לדף שנפתח
(function () { try { if (window.GOVBACKUP || document.querySelector('script[src^="gov-backup.js"]')) return; const s = document.createElement('script'); s.src = 'gov-backup.js?v=0.60.46'; (document.head || document.documentElement).appendChild(s); } catch (e) { } })();

// חדר חדשות (v0.60.46): טוען את gov-media.js בכל דף כדי שצילום הציון היומי יפעל בלי קשר לדף שנפתח
(function () { try { if (window.GOVMEDIA || document.querySelector('script[src^="gov-media.js"]')) return; const s = document.createElement('script'); s.src = 'gov-media.js?v=0.60.46'; (document.head || document.documentElement).appendChild(s); } catch (e) { } })();
