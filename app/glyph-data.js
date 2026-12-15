// 机构资料与本地字形练习分别维护。只在读者主动点击链接时离开本机。
(()=>{
'use strict';
const type={
 BookFace:['Fraktur 印刷体','UnifrakturMaguntia'],PenK:['Kurrent 手写体','Langula Kurrent'],PenS:['Sütterlin 手写体','Langula Sütterlin'],
 Antiqua:['古文排印','Junicode'],ItalicBook:['旧式斜体','IM FELL English Italic'],PenCall:['连笔示意','Great Vibes'],
 PenRu:['俄文连笔','Marck Script'],OldRu:['俄文斜体','Old Standard Italic'],KanaJP:['变体假名','NINJAL']
};
const latin=['ItalicBook','Antiqua','PenCall','BookFace'];
const deGroups=[
 ['长 s 与 f',['ſ','s','f','ſt','ft','st'],'长 ſ 与 f 形近。看横画是否穿过竖笔，再找同页的 f 对比。污损可能抹去横画。'],
 ['大写 K、R、N',['K','R','N'],'对照起笔和右腿。仔细看中部连接点、右上回环和两侧竖笔。'],
 ['大写 O 与 D',['O','D'],'找左侧竖笔和内侧装饰，再比同一字体的圆弧。'],
 ['小写 b 与 d',['b','d'],'观察上伸笔相对下方字腹的位置。连笔时别把前一个字母的收笔算进去。'],
 ['大写 E 与 G',['E','G'],'看右侧开口、内折和下端收笔。缺墨会让短笔消失。'],
 ['大写 W 与 M',['W','M'],'沿着笔画数峰谷，对照首笔和末笔的方向。'],
 ['小写 k 与 f',['k','f','ſ'],'看竖笔旁是否有分出的右腿。'],
 ['竖笔密集',['n','u','m','i','rn','nn','in'],'先找点和上方的弧线，再数短竖笔。注意 rn 与 m。'],
 ['小写 h 与 b、d 与 v',['h','b','l','d','v','e','c'],'检查下方回笔和上伸笔。缺墨会让 d 看似 v，尤其要留意反复出现的短词。'],
 ['连字与杂符',['ch','ck','ſch','tz','ß','ſz','ſs'],'尖括号或缺口可能来自误识。tz 与 ß 都可能成立，按原件选。'],
 ['字母与数字',['I','J','l','1','II','11','III','111','O','0','Z','2','3','7','4','ꝛc','1c'],'优先看目录层级、相邻卷次和同一栏的数字。'],
 ['其他大写',['V','B','U','A','S','F','P','T','C','H'],'参考同页重复的标题、人名与行首。专名保留异读。']
];
const data={
 deu:{name:'德语',label:'Deutsch',faces:['BookFace','PenK','PenS','Antiqua'],ocr:'deu_latf / fraktur / frk',note:'印刷体可用两套模型对读。Kurrent 与 Sütterlin 供手写辨读，需逐字核原件。',focus:deGroups,
 extra:'Ä ä Ö ö Ü ü ſ ß ẞ ch ck ſſ ſs ſz ſch ſp ſt th tz ff fi fl ꝛ',
 examples:[['Buſen','Busen','长 ſ 便读为 s'],['tröſten','trösten','留意 ſt 与 ft'],['beſtimmt','bestimmt','双写的 mm 需保留'],['für','für','真正的 f 保留'],['Fuß','Fuß','ß 与 ſ 分开辨认']],
 links:[['字母表','德国 BBF / DIPF · 莱比锡 Fraktur','https://bbf.dipf.de/de/aktuell/pdfs/leipziger-fraktur/%40%40download/file/Alphabet_Fraktur_2022_A4.pdf'],['手写字表','巴登-符腾堡州档案馆 · 16、19 世纪','https://www.landesarchiv-bw.de/sixcms/media.php/120/Deutsche_Schrift_nach_Alphabet.pdf'],['手写字表','北威州档案馆 · Kurrent 与 Sütterlin，40 页','https://www.archive.nrw.de/sites/default/files/media/files/Schu__lerbroschu__re.pdf#page=40'],['转写规范','OCR-D · 长 ſ 与特殊字母','https://ocr-d.de/de/gt-guidelines/trans/trFremdsprache.html'],['转写规范','OCR-D · 连字分级表','https://ocr-d.de/de/gt-guidelines/trans/trLigaturen2.html']]},
 lat:{name:'拉丁语',label:'Latina',faces:['Antiqua','ItalicBook','BookFace','PenCall'],ocr:'lat',note:'同一缩写可能有多种展开。先记录可见的横划、字母和上标，拟展开另作注记。',extra:'æ Æ œ Œ ſ ꝛ ꝑ ꝓ ꝯ ā ē ī ō ū ȳ ā m̄ n̄ ẽ ũ q̄',
 focus:[['p 的缩写',['p','ꝑ','ꝓ'],'区别下伸笔的横划与回环。缩写的展开要结合词形。'],['上横线',['a','ā','m','m̄','n','n̄','q','q̄'],'上横线可指省略，不能一律补成 n。'],['字母异形',['u','v','i','j','ſ','f','ꝛ','r'],'记录原拼写后再另做便读。']],
 examples:[['ꝑ','per / par','下伸笔带横划，依词义判断'],['ꝓ','pro','留意下部回环'],['ciuitas','civitas','克拉科夫练习的便读约定']],
 links:[['手稿实例','诺丁汉大学 · 中世纪字母与缩写','https://www.nottingham.ac.uk/manuscriptsandspecialcollections/researchguidance/medievaldocuments/letterformsandabbreviations.aspx'],['工具书','苏黎世大学 · Cappelli 在线缩写词典','https://www.adfontes.uzh.ch/en/ressourcen/abkuerzungen/cappelli-online/transcription/up'],['练习约定','克拉科夫国家档案馆 · 拉丁文转写','https://dawnepismo.ank.gov.pl/pl/cwiczenia-praktyczne/zasady-dokonywania-transkrypcji.html']]},
 ita:{name:'意大利语',label:'Italiano',faces:latin,ocr:'ita',note:'以《La Sfera》抄本和书信编辑说明为例。看清省写符号与笔画，再考虑展开。',extra:'à è é ì ò ó ù À È É Ì Ò Ù ſ ꝑ ꝯ n̄ qn̄ ij',
 focus:[['省写',['p','ꝑ','ꝯ','9','q','qn̄'],'9 形的记号可能是省写，先确认上下文。'],['行笔差异',['r','z','ſ','f','i','j','ij'],'同一抄写员也可能有两种 r 或 z。']],
 examples:[['ꝑ','per','《La Sfera》7v 叶的例子'],['qn̄','quando','上横线是省写线索'],['m.','Messer','仅为所引书信项目的处理']],
 links:[['手稿实例','堪萨斯大学 ·《La Sfera》7v、15r','https://blogs.lib.ku.edu/spencer/manuscript-of-the-month-to-transcribe-or-not-to-transcribe-that-is-not-the-question/'],['编辑说明','博洛尼亚大学 · 书信转写','https://vespasianodabisticciletters.unibo.it/nota_filologica.html'],['工具书','苏黎世大学 · Cappelli 在线缩写词典','https://www.adfontes.uzh.ch/en/ressourcen/abkuerzungen/cappelli-online/transcription/up']]},
 rus:{name:'俄语',label:'Русский',faces:['PenRu','OldRu'],ocr:'rus / cyrillic',note:'上行展示西里尔连笔或斜体。旧字母保留原编码，近似的拉丁字母不能代替。古代速写体请核对档案原图。',extra:'Ѣ ѣ І і Ѳ ѳ Ѵ ѵ Ъ ъ Ь ь Ё ё Й й',
 focus:[['易混连笔',['т','ш','и','п','м','л','д','г'],'斜体与正体差别明显。辨清笔画数与上下伸笔。'],['旧字母',['ѣ','е','і','и','ѳ','ф','ѵ','в'],'注意 ѳ 的编码是 U+0473。ѵ 的便读会受词义影响。'],['软硬符号',['ь','ъ','ы','б','в'],'区分词末的旧式 ъ 与词中仍有作用的 ъ。']],
 examples:[['ѣ','е','旧拼写对读'],['ѳ','ф','Ф 与 Ѳ 要分别录入'],['міръ','мир','保留与 миръ 的区别'],['съесть','съесть','词中的 ъ 不能删去']],
 links:[['正字法','堪萨斯大学 · 1917–1918 年拼写改革','https://olrc.ku.edu/russian_orthography'],['旧字母','康奈尔大学图书馆 · 帝俄文献','https://guides.library.cornell.edu/rarerus/language'],['速写体原件','俄科学院圣彼得堡历史研究所 · 文书与转写','https://gis.spbiiran.ru/cyrillic/cyrillic-alphabet-1217/acts/1886']]},
 fra:{name:'法语',label:'Français',faces:['PenCall','ItalicBook','Antiqua','BookFace'],ocr:'fra',note:'先看词尾上标，再判断是否为缩写。日期中的数字有时表示月份名称的音节。',extra:'À à Â â Æ æ Ç ç É é È è Ê ê Ë ë Î î Ï ï Ô ô Œ œ Ù ù Û û Ü ü Ÿ ÿ ſ',
 focus:[['字母与重音',['e','é','è','ê','ë','c','ç','œ','oe'],'重音、分音和软音符有时与上行笔画重叠。'],['词内字形',['ſ','f','s','u','v','n','m','r'],'先找同一页中明确的字母，比较收笔方向。']],
 examples:[['pns','présents','档案课程中的缩写骨架'],['8bre','octobre','旧日期的十月'],['9bre','novembre','旧日期的十一月']],
 links:[['档案课程','大西洋卢瓦尔省档案馆 · 缩写、上标与日期','https://archives.loire-atlantique.fr/upload/docs/application/pdf/2022-08/vademecum_paleographie_8.pdf#page=3'],['手写图例','Paleo-en-ligne · 字母辨析与词例','https://paleo-en-ligne.fr/course/view.php?id=138']]},
 nor:{name:'挪威语',label:'Norsk',faces:['BookFace','PenK','PenS','ItalicBook','Antiqua'],ocr:'nor',note:'先比对卑尔根市档案馆的哥特手写样本。德语手写字体在这里仅供比较。',extra:'Æ æ Ø ø Å å Aa aa Ö ö Ë ë ſ ß ij',
 focus:[['字母组合',['d','dt','ij','y','i','j','u','v'],'依照所选档案的转写规则保留读数。'],['附加符号',['æ','ø','å','aa','ë','e','ſ','ß'],'判断小点是否属于本行，旧拼写不要整体替换。']],
 examples:[['ß','ß','档案馆规则保留原字'],['ë','ë','两点单列核查'],['ij','ij / y','参考原件笔形和上下文']],
 links:[['实物与读法','卑尔根市档案馆 · 哥特手写体与 Fraktur','https://www.bergen.kommune.no/hvaskjer/tema/bergen-byarkiv-forteller/byhistorie/byarkivets-publikasjoner/gotisk-skrift'],['馆内规则','卑尔根市档案馆 · 转写规则第 6 页','https://www.bergen.kommune.no/api/rest/filer/V78762#page=6']]},
 nld:{name:'荷兰语',label:'Nederlands',faces:latin,ocr:'nld',note:'下例来自手稿训练项目。原件中的 i、j、y 与罗马数字要分开判断。',extra:'IJ ij Ĳ ĳ Y y Ÿ ÿ Ä ä Ë ë Ï ï Ö ö Ü ü É é È è ſ',
 focus:[['连写与单字',['ij','ĳ','y','ÿ','i','j','u','v'],'ij 为两个字符，ĳ 是单个字符。可在字形详情看编码。'],['词形与数字',['I','J','l','1','v','x','xvij'],'先判断所在栏是词语还是计数。']],
 examples:[['jnde','inde','练习的便读约定'],['xviij','xviii','数字末尾的 j'],['Lyon','Lyon','地名中的 y 保留']],
 links:[['逐字练习','Wat staat daer? · 19 世纪字母','https://watstaatdaer.nl/oefenen/letters-cijfers/19e-eeuwse-letters'],['项目规则','Wat staat daer? · 转写与省写','https://watstaatdaer.nl/aanwijzingen-voor-transcripties']]},
 pol:{name:'波兰语',label:'Polski',faces:latin,ocr:'pol',note:'先判定语种，尤其留意波兰文与拉丁文混写的档案。点、钩和斜杠分别核查。',extra:'Ą ą Ć ć Ę ę Ł ł Ń ń Ó ó Ś ś Ź ź Ż ż Ÿ ÿ ſ',
 focus:[['附标字母',['l','ł','z','ź','ż','s','ś','ſ','f'],'对照是否有斜杠、上点或尖音符。'],['连写竖笔',['m','n','u','i','y','ÿ','ę','ą'],'数竖画并查有无尾钩，勿按现代拼写自行加点。']],
 examples:[['Ÿ','y / ii','该馆练习区分波兰语与拉丁语'],['Rzęmiesła','Rzęmiesła','保留 ę 和 ł'],['JW','JW','缩写按练习规则保留']],
 links:[['手写图例','克拉科夫国家档案馆 · 竖笔和长 ſ','https://dawnepismo.ank.gov.pl/pl/cwiczenia-praktyczne/wskazowki-pomocne-w-odczycie.html'],['项目规则','克拉科夫国家档案馆 · 转写方法','https://dawnepismo.ank.gov.pl/pl/cwiczenia-praktyczne/zasady-dokonywania-transkrypcji.html']]},
 spa:{name:'西班牙语',label:'Español',faces:latin,ocr:'spa',note:'下列缩写用基础字母提示位置，省略符号和上标请回到手册原图核实。',extra:'Ñ ñ Á á É é Í í Ó ó Ú ú Ü ü Ç ç ſ ¿ ¡',
 focus:[['鼻音与附标',['n','ñ','m','u','v','c','ç'],'注意上方横线属于哪个字母。'],['连写',['r','s','ſ','f','x','i','j'],'先比较同一手稿不同位置的字形。']],
 examples:[['dho','dicho','教材第 16 页的省写'],['q','que','带省写记号时的一种读法'],['pte','parte','仅示意缩写主干，需看记号']],
 links:[['字母与连写','科罗拉多大学 · 15 世纪手稿，6–11、16–19 页','https://grants.uccs.edu/deciphering-secrets/wp-content/uploads/sites/4/2021/07/Deciphering-Secrets-15th-C.-Paleography-Manual-v5.0.pdf#page=6'],['互动手稿','Spanish Paleography Tool · 字母与原件','https://spanishpaleographytool.org/']]},
 por:{name:'葡萄牙语',label:'Português',faces:['PenCall','ItalicBook','Antiqua','BookFace'],ocr:'por',note:'缩写的上标在普通文字层可能丢失。先对照影像，再参照同一抄写员的其他写法。',extra:'Ã ã Õ õ Á á Â â À à É é Ê ê Í í Ó ó Ô ô Ú ú Ü ü Ç ç ſ',
 focus:[['易混字母',['u','v','i','y','s','z','ſ','f'],'旧式连写中应对照同页字例。'],['鼻音标记',['a','ã','o','õ','c','ç','e','ê'],'波浪号与上行末笔要分开。']],
 examples:[['Qm','Quem','这里只列缩写主干'],['Roiz','Rodrigues','姓名必须另查上下文'],['Xbro','Dezembro','见教材缩写表']],
 links:[['字母表','杨百翰大学馆藏 · 葡语古文字，85–89 页','https://files.lib.byu.edu/family-history-library/research-outlines/Europe/Portugal.pdf#page=85'],['缩写表','同册 · 常见缩写，101–102 页','https://files.lib.byu.edu/family-history-library/research-outlines/Europe/Portugal.pdf#page=101']]},
 jpn:{name:'日语',label:'日本語',faces:['KanaJP'],ocr:'jpn / jpn_vert',note:'大字为变体假名，小字是平假名对照。字母指字形源流，不应直接替换为汉字。无独立编码的 28 行见原表。',extra:'',
 focus:[['读作「あ」的字形',['𛀂','𛀅','𛀃','𛀄'],'字母分别为安、惡、愛、阿，其中惡形还可用于「を」。'],['不同字母',['𛀆','𛀊','𛁄'],'可按平假名、来源汉字或 Unicode 检索。']],
 examples:[['𛀂','あ','字母为安'],['𛀅','あ / を','字母为惡，有两种读法'],['𛁄','し','字母为之']],
 links:[['字形表','日本国立国语研究所 · 变体假名一览','https://cid.ninjal.ac.jp/kana/list/'],['字库','NINJAL · 变体假名字体','https://cid.ninjal.ac.jp/kana/font/'],['字符信息','NINJAL · CC BY 4.0 与署名','https://cid.ninjal.ac.jp/kana/licence/']]},
 eng:{name:'英语',label:'English',faces:latin,ocr:'eng',note:'长 ſ 与 f 要看同一份文书的横画和用词。转写时应说明采用保留字形还是便读写法。',extra:'ſ æ Æ œ Œ þ Þ ð Ð ȝ Ȝ ƿ ſt ſſ ff fi fl',
 focus:[['长 s 与 f',['ſ','f','s','ſt','ft','st'],'美国国家档案馆的志愿转写指南采用便读 s。'],['历史字母',['þ','p','y','ȝ','z','h','e','3'],'比照原件。字母与形近数字不可直接等同。']],
 examples:[['ſ','s','长 s 的便读写法'],['þ','þ','注意 p 或 y 形的误读'],['ȝ','ȝ','留意与 z 的差别']],
 links:[['手稿实例','美国国家档案馆 · 长 ſ 与易混字','https://www.archives.gov/citizen-archivist/transcribe/tips'],['中世纪字母','诺丁汉大学 · 字形与缩写','https://www.nottingham.ac.uk/manuscriptsandspecialcollections/researchguidance/medievaldocuments/letterformsandabbreviations.aspx'],['手稿练习','英国国家档案馆 · 古文字学','https://www.nationalarchives.gov.uk/education/resources/palaeography/']]}
};
// 字形供逐处对照。下列样例为本地排印，资料链接指向机构原表或编码规范。
Object.assign(type,{
 NaskhAR:['纳斯赫体示意','Amiri'],NastaliqFA:['悬体连写示意','Noto Nastaliq Urdu'],
 PenEL:['希腊文斜体','GFS Neohellenic Italic'],PrintEL:['希腊文印刷体','GFS Didot'],
 InkCN:['行草示意','Zhi Mang Xing'],BrushCN:['毛笔字示意','Ma Shan Zheng'],KaiCN:['简繁楷体示意','LXGW WenKai TC'],
 PenKO:['韩文手写示意','Nanum Pen Script'],PrintKO:['韩文印刷体','Gowun Batang']
});
const rtlLinks=[
 ['排版与连写','W3C · 阿拉伯语和波斯语排版要求','https://www.w3.org/TR/alreq/'],
 ['字符码表','Unicode · 阿拉伯文字和两组数字','https://www.unicode.org/charts/PDF/U0600.pdf']
];
const arDigits='٠١٢٣٤٥٦٧٨٩',faDigits='۰۱۲۳۴۵۶۷۸۹';
const related=[
 ['Kaf 与 Yeh',['ك','ک','ي','ی','ى'],'阿拉伯语常用 ك 和 ي，波斯语常用 ک 和 ی。看清末尾的点和上部笔画，再核对编码。'],
 ['断连和拉长',['لا','لأ','لإ','لآ','ـ','\u200c'],'连写示意中的长线只用来连接笔画。单独选中拉长符才录入 U+0640。断连符没有可见笔画。']
];
Object.assign(data,{
 ara:{name:'阿拉伯语',label:'العربية',lang:'ar',rtl:true,faces:['NaskhAR','NastaliqFA'],ocr:'ara',
 note:'按现代标准阿拉伯语演示。字母从右往左读，数值从左往右读。先看点数和位置，再核对相邻字母是否连写。这里只提供排印参照。',
 alpha:'ابتثجحخدذرزسشصضطظعغفقكلمنهوي',extra:'ء آ أ إ ؤ ئ ة ى لا لأ لإ لآ بَ بِ بُ بّ بْ ـ ك ک ي ی ، ؛ ؟',digits:arDigits+faDigits,placeholder:'查 ب、ة 或 U+064A',
 focus:[
  ['相同轮廓的上下点',['ب','ت','ث','ن','ي'],'字母独立和连写时轮廓不同，先辨点在笔画上方还是下方。'],
  ['开口与点位',['ج','ح','خ','د','ذ','ر','ز'],'沿弧线看点落在字腹内还是字身上方。'],
  ['齿形与上点',['س','ش','ص','ض','ط','ظ','ع','غ'],'留意浅点是否与上行相连。'],
  ['圆环与词尾',['ف','ق','ه','ة','ت','و','ؤ'],'留意词尾圆体上的两点。字头的符号与独立的点要分开看。'],...related],
 examples:[['كتاب','كتاب','用原词观察字母连接'],['ة','ه','相近字形，核对上方的两点'],['٤٥٦','456','核对数字次序']],links:rtlLinks},
 fas:{name:'波斯语',label:'فارسی',lang:'fa',rtl:true,faces:['NastaliqFA','NaskhAR'],ocr:'fas',
 note:'现代波斯语以伊朗书写为例。悬体采用 Noto Nastaliq Urdu 排印。相邻字母的高低和连接方式随字体变化。半空格是 U+200C，须核对原词。',
 alpha:'ابپتثجچحخدذرزژسشصضطظعغفقکگلمنوهی',extra:'ء آ أ إ ؤ ئ ۀ هٔ ك ي ک ی گ پ ژ چ لا ـ \u200c ، ؛ ؟',digits:faDigits+arDigits,placeholder:'查 پ、ک 或 U+200C',
 focus:[['增补字母',['ب','پ','ج','چ','ز','ژ','ک','گ'],'ب 与 پ 下方分别是一点和三点。注意 گ 比 ک 多一笔。'],related[0],
  ['词尾和半空格',['ه','ۀ','هٔ','ی','ي','\u200c'],'半空格可隔开字形，避免把它和普通空格当作同一字符。'],
  ['两套数字',['۴','٤','۵','٥','۶','٦'],'按波斯语与阿拉伯语成对排列，不自动改写整串数字。']],
 examples:[['می‌روم','می‌روم','在 ی 与 ر 之间有 U+200C'],['ک','ك','波斯语与阿拉伯语的 Kaf'],['۴۵۶','456','留意数字的轮廓']],links:rtlLinks},
 ell:{name:'希腊语',label:'Ελληνικά',lang:'el',faces:['PenEL','PrintEL'],ocr:'ell',
 note:'斜体和正体可交替对照。古希腊文的气符、重音和下标要依原件记录。符号变体与字母可能有不同编码。',
 alpha:[...'ΑΒΓΔΕΖΗΘΙΚΛΜΝΞΟΠΡΣΤΥΦΧΨΩ'].flatMap(x=>[x,x.toLowerCase()]).join('')+'ς',extra:'Ά Έ Ή Ί Ό Ύ Ώ ά έ ή ί ό ύ ώ ϊ ϋ ΐ ΰ ἀ ἁ ἄ ἅ ἂ ἃ ἆ ἇ ᾶ ᾳ ᾷ ῃ ῇ ῳ ῷ ὀ ὁ ὑ ῥ ϑ ϕ ϖ',placeholder:'查 ς、ἄ 或 U+03C2',
 focus:[['西格玛的词尾形',['Σ','σ','ς'],'词尾常见 ς。保留原文拼法，勿按位置自动改写。'],
 ['斜体与符号变体',['θ','ϑ','φ','ϕ','π','ϖ'],'比较圆环和穿过字身的笔画。数学符号和正文用字的编码可能不同。'],
 ['低笔画与开口',['ν','υ','γ','η','ι','λ','μ','ω'],'观察字母是否下伸，结合前后字母查看连笔。'],
 ['气符与重音',['α','ά','ἀ','ἁ','ἄ','ἅ','ᾳ','ᾷ'],'对照字母上方的气符、重音及下方的小笔画。']],
 examples:[['λόγος','σ / ς','末尾使用 ς'],['ἀ','ἁ','两种气符要分辨'],['ω','ῳ','下标可能落在基线以下']],
 links:[['编码规范','Unicode · 希腊字母与词尾形','https://www.unicode.org/versions/Unicode17.0.0/core-spec/chapter-7/'],['字符码表','Unicode · 希腊字母与变体','https://www.unicode.org/charts/PDF/U0370.pdf']]},
 chi:{name:'中文',label:'简体与繁體',lang:'zh',faces:['InkCN','BrushCN','KaiCN'],ocr:'chi_sim / chi_tra',
 note:'字例按笔画、部件和文义选取。简体与繁体可能一对多，姓名、地名和异体字应回到原件。现代字库仅供比较笔势。',
 alphaLabel:'形近字选例',alpha:'日曰目白自田由甲申电口囗回同未末木本术禾朱士土千干于子午牛王玉主人入八大太犬已己巳巴戊戌戍戎我成或代伐休体住往持待時寺寸分公今令古吉名各文又久之乏工上止正天夫无元見貝頁言計件',
 extraLabel:'简繁与异体',extra:'书 書 学 學 门 門 国 國 龙 龍 关 關 长 長 东 東 萬 万 風 风 于 於 台 臺 雲 云 里 裡 裏 發 髮 发 后 後 無 无 爲 為 为 衛 衞',digits:'〇零一二三四五六七八九十百千萬壹貳參肆伍陸柒捌玖拾廿卅',placeholder:'查 末、發 或 U+672A',
 focus:[['横画的长短',['未','末','土','士','干','千'],'先看上下两横的长短，再比较起笔方向。'],
 ['框内笔画',['日','曰','目','白','自','口','囗'],'看内横数量和收笔位置，窄行中的字宽可能改变。'],
 ['折笔与开口',['己','已','巳','戊','戌','戍','戎'],'先看竖弯钩起笔处是否封口，再辨内部短点或横画。'],
 ['简繁与语义',['发','發','髮','后','後','里','裡','裏'],'同一简体字可能对应多种原写。读上下文再选字。']],
 examples:[['頭髮','头发','保留原件中的髮'],['發書','发书','辨清發与髮'],['皇后','皇后','此处的后保留原字']],
 links:[['异体字','教育部《異體字字典》','https://dict.variants.moe.edu.tw/'],['编码规范','Unicode · Unihan 简繁关系','https://www.unicode.org/reports/tr38/']]},
 kor:{name:'韩语',label:'한국어',lang:'ko',faces:['PenKO','PrintKO'],ocr:'kor',
 note:'本表用兼容字母作独立笔形参照。转写时核对整个音节块，单个兼容字母不会自动拼成音节。旧字母仅列选例。',
 alphaLabel:'字母表',alpha:'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ',extraLabel:'音节与旧字母',extra:'한 글 강 감 간 갇 길 김 집 칩 물 불 술 ㄳ ㄵ ㄶ ㄺ ㄻ ㄼ ㄽ ㄾ ㄿ ㅀ ㅄ ㅿ ㆆ ㆁ ㆍ',placeholder:'查 한、ㅿ 或 U+3131',
 focus:[['转角与双写',['ㄱ','ㅋ','ㄲ','ㄷ','ㅌ','ㄸ','ㄹ'],'注意横画与重复笔画，辨清拐角。'],
 ['圆框与短笔',['ㅇ','ㅎ','ㅁ','ㅂ','ㅍ','ㅅ','ㅈ','ㅊ'],'先看框形和横画，再比上方附笔。'],
 ['元音朝向',['ㅏ','ㅓ','ㅑ','ㅕ','ㅗ','ㅜ','ㅛ','ㅠ'],'留意短笔的方向和数量。'],
 ['音节末尾',['강','감','간','갇','글','굴'],'比较下部收音，连写时也要核对中间的元音。']],
 examples:[['한','ㅎ ㅏ ㄴ','分解仅示意各部件'],['강','감','末尾的圆形和方框不同'],['ㆍ','ㆍ','旧字母，别当作普通圆点']],
 links:[['编码规范','Unicode · 韩文字母和音节组合','https://www.unicode.org/versions/Unicode17.0.0/core-spec/chapter-18/'],['字符码表','Unicode · 韩文兼容字母','https://www.unicode.org/charts/PDF/U3130.pdf']]}
});


const ru='АБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯ';
const kana=new Map(GlyphIndex.kana.map(([g,h,b,alt,id])=>[g,{h,b,alt,id}]));
const chars=k=>data[k].alpha?[...data[k].alpha]:k==='jpn'?[...kana.keys()]:[...(k==='rus'?ru:'ABCDEFGHIJKLMNOPQRSTUVWXYZ')].flatMap(x=>[x,x.toLowerCase()]);
function glyphFace(g,want){
 const covers=f=>[...g].every(ch=>ch==='\u200c'||GlyphIndex.coverage[f]?.includes(ch));
 return [want,'Antiqua','OldRu','BookFace','KanaJP','NaskhAR','PrintEL','KaiCN','PrintKO'].find(covers)||'';
}
const alt=k=>[...new Set(data[k].extra.split(' ').filter(Boolean))];
const numbers='0123456789'.split('');
const digits=k=>[...new Set([...(data[k].digits||''),...numbers])];
const entry=k=>[...new Set([...chars(k),...alt(k),...data[k].focus.flatMap(r=>r[1]),...(k==='jpn'?[]:digits(k))])];
window.LetterData={data,type,chars,alt,numbers,entry,kana,glyphFace,digits};
})();
