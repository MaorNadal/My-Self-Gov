/* נושאי כתיבה (v0.60.28): פורטוגזית A1-B2 ואנגלית B2-C2. נכתב על ידי Claude. שדות: lv (1-6), type, he (ההוראה בעברית), min (מינימום מילים), words (מילים מומלצות לשימוש, אופציונלי). */
window.GOV_WRITE = {
    TYPES: { story: 'סיפור', email: 'מכתב / מייל', opinion: 'חוות דעת', describe: 'תיאור', dialog: 'דיאלוג', report: 'דוח / סיכום' },
    pt: [
        { lv: 1, type: 'describe', min: 25, he: 'הציגו את עצמכם: שם, מאיפה אתם, גיל, מה אתם עושים ומה אתם אוהבים.', words: ['meu nome é', 'moro em', 'gosto de'] },
        { lv: 1, type: 'describe', min: 25, he: 'תארו את הבית או הדירה שלכם: אילו חדרים יש ומה יש בהם.', words: ['casa', 'quarto', 'cozinha', 'tem'] },
        { lv: 1, type: 'describe', min: 25, he: 'תארו את סדר היום שלכם מהבוקר עד הערב.', words: ['de manhã', 'depois', 'à noite'] },
        { lv: 1, type: 'dialog', min: 30, he: 'כתבו שיחה קצרה במסעדה: אתם מזמינים אוכל ושותים, והמלצר עונה.', words: ['quero', 'por favor', 'a conta'] },
        { lv: 2, type: 'email', min: 45, he: 'כתבו מייל לחבר בברזיל: ספרו שאתם מגיעים לביקור בעוד חודש, מתי, ומה אתם רוצים לעשות.', words: ['vou chegar', 'queria', 'vamos'] },
        { lv: 2, type: 'story', min: 50, he: 'ספרו מה עשיתם בסוף השבוע שעבר (עבר).', words: ['fui', 'comi', 'encontrei', 'foi'] },
        { lv: 2, type: 'email', min: 45, he: 'כתבו הודעה למלון: אתם רוצים לשנות את תאריכי ההזמנה ולבקש חדר שקט.', words: ['reserva', 'gostaria', 'quarto'] },
        { lv: 2, type: 'describe', min: 45, he: 'תארו אדם שאתם אוהבים: איך הוא נראה, מה אופיו ומה אתם עושים יחד.', words: ['ele é', 'ela tem', 'a gente'] },
        { lv: 3, type: 'story', min: 80, he: 'ספרו על טיול בלתי נשכח: מה קרה, מה היה מפתיע, ומה למדתם (עבר פשוט ועבר מתמשך).', words: ['quando', 'estava', 'de repente'] },
        { lv: 3, type: 'opinion', min: 80, he: 'האם עדיף לגור בעיר או בכפר? כתבו את דעתכם עם שני נימוקים לפחות.', words: ['acho que', 'por um lado', 'por outro lado'] },
        { lv: 3, type: 'email', min: 80, he: 'כתבו תלונה מנומסת לחברת תעופה על מזוודה שהתעכבה, ובקשו פיצוי.', words: ['infelizmente', 'gostaria de', 'solicitar'] },
        { lv: 3, type: 'dialog', min: 80, he: 'כתבו שיחה בין תייר לשוטר שמסביר איך להגיע לתחנת הרכבת.', words: ['vire à', 'siga em frente', 'fica'] },
        { lv: 4, type: 'opinion', min: 120, he: 'האם עבודה מהבית עדיפה על עבודה במשרד? נמקו, התייחסו לטענה הנגדית ותנו מסקנה.', words: ['embora', 'além disso', 'em conclusão'] },
        { lv: 4, type: 'story', min: 130, he: 'המשיכו את הסיפור: "Quando abri a porta, percebi que alguém tinha entrado na casa..."', words: ['tinha', 'de repente', 'ninguém'] },
        { lv: 4, type: 'report', min: 120, he: 'סכמו שבוע עבודה: מה הושג, מה נתקע, ומה התוכנית לשבוע הבא.', words: ['consegui', 'ficou pendente', 'na próxima semana'] },
        { lv: 4, type: 'email', min: 110, he: 'כתבו מייל רשמי להצעת עבודה: הציגו ניסיון והסבירו למה אתם מתאימים.', words: ['venho por meio desta', 'experiência', 'atenciosamente'] }
    ],
    en: [
        { lv: 4, type: 'opinion', min: 150, he: 'Some people say remote work harms team culture. To what extent do you agree? Give reasons and examples.', words: ['on the one hand', 'nevertheless', 'to a large extent'] },
        { lv: 4, type: 'email', min: 130, he: 'Write a formal email to a landlord about a recurring problem (heating, noise) and propose a solution and a deadline.', words: ['I am writing to', 'would be grateful', 'at your earliest convenience'] },
        { lv: 4, type: 'story', min: 160, he: 'Write a short story that begins: "The last train had already left when I realised I had forgotten my wallet."', words: ['by the time', 'hardly', 'as it turned out'] },
        { lv: 4, type: 'report', min: 150, he: 'Summarise the pros and cons of introducing a four-day working week in your company, and recommend a decision.', words: ['whereas', 'consequently', 'I would recommend'] },
        { lv: 5, type: 'opinion', min: 220, he: 'Should governments regulate the use of AI in hiring? Present both sides and defend a position.', words: ['arguably', 'it is widely believed', 'whereas'] },
        { lv: 5, type: 'describe', min: 180, he: 'Describe a place that changed the way you think. Use vivid detail and reflect on why it mattered.', words: ['reminiscent of', 'strikingly', 'it dawned on me'] },
        { lv: 5, type: 'email', min: 170, he: 'Write a cover letter for a senior role: highlight two achievements, address a gap in your CV, and close confidently.', words: ['I am confident that', 'proven track record', 'I would welcome'] },
        { lv: 5, type: 'story', min: 220, he: 'Write the opening scene of a story told in the first person by someone who cannot be trusted.', words: ['I swear', 'to be perfectly honest', 'or so I thought'] },
        { lv: 5, type: 'report', min: 200, he: 'You led a project that missed its deadline. Write the post-mortem: causes, impact, lessons, and next steps.', words: ['root cause', 'in hindsight', 'moving forward'] },
        { lv: 6, type: 'opinion', min: 280, he: 'Is it ethical to prioritise economic growth over environmental protection? Construct a nuanced, well-structured argument with a counter-argument and rebuttal.', words: ['notwithstanding', 'it could be argued', 'ultimately'] },
        { lv: 6, type: 'describe', min: 240, he: 'Describe a complex idea from your field to an intelligent outsider, using analogy and avoiding jargon.', words: ['in essence', 'akin to', 'to put it simply'] },
        { lv: 6, type: 'story', min: 280, he: 'Write a short story in which the setting is a character. Vary sentence length and register on purpose.', words: ['looming', 'whispered', 'for what felt like'] }
    ]
};
