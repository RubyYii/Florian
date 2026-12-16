# 04 兵棋推演 · 索姆河史料对读与复测

从「打开工坊」进入「04 兵棋推演」→「自动校正」。在「定位记录」输入 S0880 可查旁证。「查看旁证」可跳至当日卡片，不会在地图上补出位置或时刻。输入 F058 可查 7 月 8 日的原载。

- 「包括仅相关材料」可查阅尚未确认的相近记载。它们不触发分歧提示，也没有可采用的时刻或人数。
- 「补充文献」→「仅看待定位材料」可查尚无直接匹配的补录。选择「指定编号」，核对原载后确认关联。关联只改变对读对象，不能证明引文正确。
- 核实出处、勾选确认后才能写进可撤回的个人校订层。书目、摘要和未核材料保留为线索。旁证只可并列注记。原始史料、位置和线形不随之改变。
- 支持部分法德文数字钟点、文字、整点、半点、分数和上下午写法，如 6h45 du matin、trois heures et demie de l’après-midi、7 Uhr 30 Min. nachm.。保留原时制。约时、范围、报告、命令和相邻多事件需要逐句核查。图号、航高和比例尺不能当成时刻。

## 429 条材料的回归检查

旧版 01ff8d9 索引 2,103 条，本版另含 297 条旁证。测试均用原 429 条，没有混入下表新增的原页。既有人工对读关系包括 65 组日内和 7 组旁证。一条底本可与多份材料对读，不能据此判定为同一事件。

|测试|已知对应进入候选|分歧提示|待核时刻|
|---|---:|---:|---:|
|旧版，去掉指定编号和来源标签|21 / 72|59|0|
|新版，同样去掉编号与来源标签|57 / 72|7|0|
|旧版，原项目指定 65 组|65 / 72|53|4|
|新版，保留原项目 65 组|70 / 72|13|4|
|新版，在独立副本中提供 72 组对照索引|72 / 72|14|4|

新版去掉指定编号后，52 / 65 组日内、5 / 7 组旁证进入最多三个候选。其中 43 组排第一。按强度看，22 组可对读、35 组仅相关。另 15 组未找回。429 条材料中 143 条出现至少一个候选，286 条无候选。材料包括目录、图签、报告和可能没有相应底本的记载，不能把所有未关联材料计作漏配。

旧版确认误配的 24 对材料在新版三个条件下均未复现。这批材料也用于改规则，不能据此估算新材料的误配率。提示数受分组与分歧定义影响。比较番号时，上下层级差异只提示核对范围。同地同时的不同活动、文字与附图、行动与后报须分别核查。全部校订均未采用。

- F087（9 月 20 日）原载 09:00，待核 09:15。村区和集团军正面的计时对象可能不同。
- S0818（10 月 7 日）待核 13:45。保留不同日期说和相邻部队的分别记录。
- J019（11 月 1 日）待核 06:45。进攻、另一行动结束和态势图时刻分别处理。
- F025（11 月 14 日）待核 17:30。原件同段涉及两处不同地点，不能根据一个时间合并。

浏览器逐项比对 2,400 个索引对象。141 天、3,384 个小时和 1,885 步的可见条目与旧版一致。仅 25 个小时格含原有线形记录，含时限写法。有线的 75 天中有 4 天仅能合看，另 66 天仍无可绘战线。未采用相邻日的线形填空。

可用 node --test tests/war-evidence.cjs 检验规则。已配置 Playwright 和 Chrome 时，运行 node tests/war-review.cjs 和 node tests/wargame.cjs 可检验文件与本机服务两种入口。仓库内为自编测试。429 条材料和逐页比对工作本只保存在研究者本机。

## 按档号补查的公开原页

新增 25 幅法国国防历史局日记扫描页、4 幅法国国家图书馆地图和 1 幅德方航片。共 57 条摘记，涉及原 66 个缺线日中的 21 天，其余 45 天本轮未增原页。逐条日期按记录所在日、题名日或附件起日编排。表中时刻可能是计划、报告或局部行动，均未转为战线生效时间。下列文字为对原件的中文判读。

- 7 月 8 日，[法第39师手写第102页](https://www.memoiredeshommes.defense.gouv.fr/ark:40699/e00527b7c43c9dc7/63f9dd7d5ac2a.fiche=arko_fiche_669e99136f453.moteur=arko_default_66b0ee3a6d947)的 09:35 与 [F058 所据回顾](https://fr.wikisource.org/wiki/Les_Batailles_de_la_Somme/01)及 S0097 的 09:30 并列。同页 09:30 另有邻军通信，不能直接当成本师起攻时间。
- 8 月 2 日，[第7军手写第58至59页](https://www.memoiredeshommes.defense.gouv.fr/ark:40699/e00527cde66689ca/527cde66c30da.fiche=arko_fiche_669e996d945b1.moteur=arko_default_66b0ee3a6d947)将 20:15、约 20:30 和日终位置分开。8 月 8 日晚间前沿属判断。需核同版图上的地物和坐标。
- 11 月 16 日，[州档案馆 456 F 94 Nr. 245 Foto 5](https://www.landesarchiv-bw.de/plink/?f=4-1863986-1)及[德国数字图书馆题录](https://www.deutsche-digitale-bibliothek.de/item/4QXOSEBFWDQK6TAZ7M7MQW5DKVS6KAR4)对应下表航片。片上实线、虚线均为同一德方判读。1800 m 为航高。地物控制点近共线或可能跨期变化，尚不能可靠叠合到地图。
- 德方另核对 83 条目录，含 M 410 Bd. 552–556、595–599 及 PH 3-KART 73 条。M 410 十卷原馆读取超时，未核到日记正文。法方 26 N 237/2 列出 18 幅附件略图，未核到图面。目录不计入新增原页。

|月日（1916）|所记时刻或时段|原页与定位|摘记|限制|
|---|---|---|---|---|
|07-01|未载|[GR 26 N 237/2，第58幅，左页 A 栏](https://www.memoiredeshommes.defense.gouv.fr/ark:40699/e00527a1337a30b3/527a133892f7f.fiche=arko_fiche_669e99978dcf9.moteur=arko_default_66b0ee3a6d947)|第1殖民军把本阶段详细经过引向附件 A，7月30日第330/R号报告概述7月1至8日，附8张略图。|只核到本卷附件索引。7月1日是所述区间起点，附图各自日期、时刻须核原件。|
|07-02|夜间|[GR 26 N 193/4，第24幅，左页上段](https://www.memoiredeshommes.defense.gouv.fr/ark:40699/e0052783d5a2524e/52783d5b1e604.fiche=arko_fiche_669e9981c27cd.moteur=arko_default_66b0ee3a6d947)|第20军记夜间两次反击被打退。稍后另记第11师的一次侦察行动。|日记按2日记夜间情况，未给确切时刻，未据此判断整条前线。|
|07-03|未载|[GR 26 N 193/4，第24幅，左页末至右页中段](https://www.memoiredeshommes.defense.gouv.fr/ark:40699/e0052783d5a2524e/52783d5b1e604.fiche=arko_fiche_669e9981c27cd.moteur=arko_default_66b0ee3a6d947)|第20军记接到3日的总作战命令，要求留在原地，另有关于换防的安排。|命令只证明任务内容，不能作为全日据守范围的测绘记录。|
|07-04|昼夜|[GR 26 N 193/4，第25幅，左页中段](https://www.memoiredeshommes.defense.gouv.fr/ark:40699/e0052783d5a2524e/52783d5b20dc6.fiche=arko_fiche_669e9981c27cd.moteur=arko_default_66b0ee3a6d947)|第20军记本军昼夜平静，同页列出有关配合第1殖民军的要求。|与集团军记录其他军当日进展不矛盾。|
|07-05|07:00|[GR 26 N 193/4，第25幅，右页行动栏](https://www.memoiredeshommes.defense.gouv.fr/ark:40699/e0052783d5a2524e/52783d5b20dc6.fiche=arko_fiche_669e9981c27cd.moteur=arko_default_66b0ee3a6d947)|第20军记进攻从7时开始。|只对应本军此项行动，不用于确定随后占领时间。|
|07-05|08:30|[GR 26 N 193/4，第25幅，右页行动栏](https://www.memoiredeshommes.defense.gouv.fr/ark:40699/e0052783d5a2524e/52783d5b20dc6.fiche=arko_fiche_669e9981c27cd.moteur=arko_default_66b0ee3a6d947)|第20军在8时30分条记第11师已据有屈尔吕小教堂观察所等处。|这是状态时间，不能精确推出取得该处的最早时刻。|
|07-06|未载|[GR 26 N 193/4，第26幅，左页下段与右页下段](https://www.memoiredeshommes.defense.gouv.fr/ark:40699/e0052783d5a2524e/52783d5b243b3.fiche=arko_fiche_669e9981c27cd.moteur=arko_default_66b0ee3a6d947)|第20军记屈尔吕以北、Cantharides 壕和 Sommet、Observation 两林附近当日发生争夺，另记德军一次反击夺取 Sommet 林。|附近电话记录分列时间，无法据此把反击精确到分钟。|
|07-06|18:30|[GR 26 N 193/4，第26幅，右页中段](https://www.memoiredeshommes.defense.gouv.fr/ark:40699/e0052783d5a2524e/52783d5b243b3.fiche=arko_fiche_669e9981c27cd.moteur=arko_default_66b0ee3a6d947)|第20军列出第13号航空略图，旁记18时30分。|所见为日记内附图索引，不是该略图影像。时刻未必指飞行或绘制时间。|
|07-06|未载|[GR 26 N 237/2，第58幅，左页 B 栏续右页首](https://www.memoiredeshommes.defense.gouv.fr/ark:40699/e00527a1337a30b3/527a133892f7f.fiche=arko_fiche_669e99978dcf9.moteur=arko_default_66b0ee3a6d947)|第1殖民军另列8月8日第438/R号报告，范围为7月6日至18日，附4张略图。|7月6日是附件起日。号末数字暂读8，须再核附件题名。|
|07-06|10:00|[GR 26 N 335/2，第55幅，手写第100页](https://www.memoiredeshommes.defense.gouv.fr/ark:40699/e00527b7c43c9dc7/63f9dd7d58417.fiche=arko_fiche_669e99136f453.moteur=arko_default_66b0ee3a6d947)|第39师记第153团一个营在 Favière 林东北角发起局部行动，未获成功，此后遭反击。|第20军日记（本轮 XX26）的18时30分是另件航空略图的登记，不能当作此项行动的时刻。|
|07-06|未载|[GE BB-366 (21), IFN-53067336](https://gallica.bnf.fr/ark:/12148/btv1b53067336j)　[影印本](https://commons.wikimedia.org/wiki/File:P%C3%A9ronne_-_6_Juillet_1916_-_dress%C3%A9_et_restitu%C3%A9_par_le_Groupe_des_canevas_de_tir_-_btv1b53067336j.jpg)|佩龙图。已核图面与边注，保留题名日期。|制图日期不确定双方接触线的时相，缺少可确证的交战双方线义，未提取战线。|
|07-07|未载|[GR 26 N 193/4，第27幅，左页上段](https://www.memoiredeshommes.defense.gouv.fr/ark:40699/e0052783d5a2524e/52783d5b2c1c6.fiche=arko_fiche_669e9981c27cd.moteur=arko_default_66b0ee3a6d947)|第39师夺回 Place Clichy 交通壕西入口，第11师夺回 Cantharides 壕。Sommet 和 Observation 两林的脊线仍属中间地带。|文字只约束这些地物，并未确定整片林地控制权。|
|07-07|夜间|[GR 26 N 335/2，第55幅，手写第101页](https://www.memoiredeshommes.defense.gouv.fr/ark:40699/e00527b7c43c9dc7/63f9dd7d58417.fiche=arko_fiche_669e99136f453.moteur=arko_default_66b0ee3a6d947)|第39师记夜间为8日行动就位，计划第77旅与第78旅分担阿尔德库尔方向任务。|任务安排不代表已占村庄。|
|07-08|日间|[GR 26 N 193/4，第27幅，左页下段至右页上段](https://www.memoiredeshommes.defense.gouv.fr/ark:40699/e0052783d5a2524e/52783d5b2c1c6.fiche=arko_fiche_669e9981c27cd.moteur=arko_default_66b0ee3a6d947)|第20军记第39师在一个营加强后占领阿尔德库尔和140号土丘西坡。|军日记随后列出多次电话时间，未将其中任一时间直接指定为占领时刻。|
|07-08|09:00|[GR 26 N 193/4，第27幅，右页电话记录第1号](https://www.memoiredeshommes.defense.gouv.fr/ark:40699/e0052783d5a2524e/52783d5b2c1c6.fiche=arko_fiche_669e9981c27cd.moteur=arko_default_66b0ee3a6d947)|第20军列第39师第1号电话消息的时刻为9时。|本页未见此电话完整内容。与进攻起点和夺村时间分开。|
|07-08|09:35|[GR 26 N 335/2，第56幅，手写第102页，原定 H 时段](https://www.memoiredeshommes.defense.gouv.fr/ark:40699/e00527b7c43c9dc7/63f9dd7d5ac2a.fiche=arko_fiche_669e99136f453.moteur=arko_default_66b0ee3a6d947)|与英军的约定中，特隆林原定9时30分被占，法第39师本身的 H 时明确为9时35分。|本条为预定时刻，执行另列。|
|07-08|09:15|[GR 26 N 335/2，第56幅，手写第102页，第3段](https://www.memoiredeshommes.defense.gouv.fr/ark:40699/e00527b7c43c9dc7/63f9dd7d5ac2a.fiche=arko_fiche_669e99136f453.moteur=arko_default_66b0ee3a6d947)|法第39师记英军9时15分仍未控制特隆林。|法方所记英军当时情况，不视作英军独立原件。|
|07-08|09:30|[GR 26 N 335/2，第56幅，手写第102页，第3段后半](https://www.memoiredeshommes.defense.gouv.fr/ark:40699/e00527b7c43c9dc7/63f9dd7d5ac2a.fiche=arko_fiche_669e99136f453.moteur=arko_default_66b0ee3a6d947)|法第39师记英军第30师于9时30分告知特隆林行动未成功，向 Malz Horn 的行动无法按约进行。|此处是消息时刻。与 F058、S0097 所记法军9时30分出发并列，不将两者合并。|
|07-08|09:35|[GR 26 N 335/2，第56幅，手写第102页，下半起攻句](https://www.memoiredeshommes.defense.gouv.fr/ark:40699/e00527b7c43c9dc7/63f9dd7d5ac2a.fiche=arko_fiche_669e99136f453.moteur=arko_default_66b0ee3a6d947)|法第39师日记明确记本师进攻于 H 时9时35分发动，随后迅速前进。|与旧条9时30分有五分钟差异。该页的预定时间与执行时间相同，不能据此删除另一说。|
|07-08|09:40|[GR 26 N 335/2，第56幅，手写第102页，起攻句后](https://www.memoiredeshommes.defense.gouv.fr/ark:40699/e00527b7c43c9dc7/63f9dd7d5ac2a.fiche=arko_fiche_669e99136f453.moteur=arko_default_66b0ee3a6d947)|日记记9时40分先头已在阿尔德库尔果园和 Place Clichy 交通壕，向140高地前进。|限于这些地物，不能推定已占全村。|
|07-08|10:00|[GR 26 N 335/2，第56幅，手写第103页上段](https://www.memoiredeshommes.defense.gouv.fr/ark:40699/e00527b7c43c9dc7/63f9dd7d5ac2a.fiche=arko_fiche_669e99136f453.moteur=arko_default_66b0ee3a6d947)|第39师记10时第77旅到达阿尔德库尔与 Malz Horn 之间的半坡。|不得把半坡折算为两地连线中点。|
|07-08|10:10|[GR 26 N 335/2，第56幅，手写第103页](https://www.memoiredeshommes.defense.gouv.fr/ark:40699/e00527b7c43c9dc7/63f9dd7d5ac2a.fiche=arko_fiche_669e99136f453.moteur=arko_default_66b0ee3a6d947)|第39师记10时10分师长把第156团一个营交第77旅旅长调遣。|该时与旧条 F059 关于越村的时刻相同，动作不同，不能当作独立印证。|
|07-08|10:30|[GR 26 N 335/2，第56幅，手写第103页下半](https://www.memoiredeshommes.defense.gouv.fr/ark:40699/e00527b7c43c9dc7/63f9dd7d5ac2a.fiche=arko_fiche_669e99136f453.moteur=arko_default_66b0ee3a6d947)|10时30分一份由飞机投送的消息说明所据地物，列有阿尔德库尔东缘、125高地以西、140高地以东及 Malz Horn 西坡。|消息所示前沿仅作文字索引。高地数字、报告时刻及测量时刻须分别核对。|
|07-08|11:00|[GR 26 N 335/2，第56幅，手写第103页末](https://www.memoiredeshommes.defense.gouv.fr/ark:40699/e00527b7c43c9dc7/63f9dd7d5ac2a.fiche=arko_fiche_669e99136f453.moteur=arko_default_66b0ee3a6d947)|法第39师记11时一次反击由莫尔帕边缘向第78旅所据正面展开。|次页另记近乎同时有另一方向反击，不自行给该次反击定分钟。|
|07-08|约17:30|[GR 26 N 335/2，第57幅，手写第104页中段](https://www.memoiredeshommes.defense.gouv.fr/ark:40699/e00527b7c43c9dc7/63f9dd7d5d115.fiche=arko_fiche_669e99136f453.moteur=arko_default_66b0ee3a6d947)|日记续页记德军约17时30分再度向法军前沿反击。|原文有约数字样。不得由此给第6集团军18时文字前沿反推半小时。|
|07-09|夜间|[GR 26 N 193/4，第28幅，左页底部](https://www.memoiredeshommes.defense.gouv.fr/ark:40699/e0052783d5a2524e/52783d5b48c43.fiche=arko_fiche_669e9981c27cd.moteur=arko_default_66b0ee3a6d947)|第20军记当夜三次德军反击被击退，日间平静。|夜间依原日栏，未确定跨午夜各次时间。|
|07-09|晨间|[GR 26 N 335/2，第58幅，手写第106页首段](https://www.memoiredeshommes.defense.gouv.fr/ark:40699/e00527b7c43c9dc7/63f9dd7d5f58a.fiche=arko_fiche_669e99136f453.moteur=arko_default_66b0ee3a6d947)|第39师按从左到右顺序记晨间所据一线，包括536点、与英军的接合处、Malz Horn 西坡、阿尔德库尔东缘和 Défilement 交通壕等。|本段含约略距离和未闭合片段。地物间不可径直连线。|
|07-09|夜间|[GR 26 N 335/2，第58幅，手写第106页末](https://www.memoiredeshommes.defense.gouv.fr/ark:40699/e00527b7c43c9dc7/63f9dd7d5f58a.fiche=arko_fiche_669e99136f453.moteur=arko_default_66b0ee3a6d947)|第39师在当日栏末记第77旅换防开始。|仅为换防开始，不能确认全旅交接已经完成。|
|07-09|未载|[GE BB-366 (23), IFN-53067334](https://gallica.bnf.fr/ark:/12148/btv1b53067334n)　[影印本](https://commons.wikimedia.org/wiki/File:Maricourt_-_9_Juillet_1916_-_dresse_et_restitu%C3%A9_par_le_Groupe_des_canevas_de_tir_-_btv1b53067334n.jpg)|马里库尔图。已核图面与边注，保留题名日期。|制图日期不确定双方接触线的时相，缺少可确证的交战双方线义，未提取战线。|
|07-12|未载|[GR 26 N 193/4，第29幅，右页上段](https://www.memoiredeshommes.defense.gouv.fr/ark:40699/e0052783d5a2524e/52783d5b4b705.fiche=arko_fiche_669e9981c27cd.moteur=arko_default_66b0ee3a6d947)|第20军记12日白天平静，并列收到的作战安排。|仅为一军报告，不判定全线静止。|
|07-13|未载|[GR 26 N 193/4，第29幅，右页下段](https://www.memoiredeshommes.defense.gouv.fr/ark:40699/e0052783d5a2524e/52783d5b4b705.fiche=arko_fiche_669e9981c27cd.moteur=arko_default_66b0ee3a6d947)|第20军记13日总体平静，并列出关于后续进攻时机的指示。|相关指示不当作当日实际行动。|
|07-16|昼夜|[GR 26 N 193/4，第30幅，右页中下段](https://www.memoiredeshommes.defense.gouv.fr/ark:40699/e0052783d5a2524e/52783d5b4f6e3.fiche=arko_fiche_669e9981c27cd.moteur=arko_default_66b0ee3a6d947)|第20军在16日栏称昼夜较平静。|报告范围仅及第20军。|
|07-17|未载|[GR 26 N 193/4，第31幅，左页中段，承第30幅17日条](https://www.memoiredeshommes.defense.gouv.fr/ark:40699/e0052783d5a2524e/52783d5b51d1c.fiche=arko_fiche_669e9981c27cd.moteur=arko_default_66b0ee3a6d947)|第20军记有关原定18日进攻的命令，并续记集团军指示将进攻推至20日。|不能把命令原定日期登为实际发动日。|
|07-18|未载|[GR 26 N 193/4，第31幅，左页下段](https://www.memoiredeshommes.defense.gouv.fr/ark:40699/e0052783d5a2524e/52783d5b51d1c.fiche=arko_fiche_669e9981c27cd.moteur=arko_default_66b0ee3a6d947)|第20军记昼夜相对平静，英军一部分防区划给法第20军。|划区不表示全部交接已完成，未见可核实的界线或时刻。|
|07-18|未载|[GR 26 N 237/2，第58幅，右页 C、D 栏](https://www.memoiredeshommes.defense.gouv.fr/ark:40699/e00527a1337a30b3/527a133892f7f.fiche=arko_fiche_669e99978dcf9.moteur=arko_default_66b0ee3a6d947)|第1殖民军日记列8月11日第444/R号报告，所述时段延至8月4日，共附6张图。|两段期间分界在正文与目录的写法不完全一致。18日只作第一段起日索引，未据此拆图。|
|07-20|06:00|[GR 26 N 193/4，第32幅，左页下段](https://www.memoiredeshommes.defense.gouv.fr/ark:40699/e0052783d5a2524e/52783d5b577cb.fiche=arko_fiche_669e9981c27cd.moteur=arko_default_66b0ee3a6d947)|第20军记6时开始总攻，后文列出战斗结束时的前沿位置。|该时刻对应总攻开始，不属于战斗结束时的前沿。|
|07-22|未载|[GR 26 N 335/2，第61幅，手写第113页，22日栏](https://www.memoiredeshommes.defense.gouv.fr/ark:40699/e00527b7c43c9dc7/63f9dd7d66e72.fiche=arko_fiche_669e99136f453.moteur=arko_default_66b0ee3a6d947)|第39师记英军腾出 Chipilly 宿营地后，第146团的两个营转往当地宿营。|宿营地变更不代表接触线推进。|
|07-22|未载|[GE BB-366 (12), IFN-53067309](https://gallica.bnf.fr/ark:/12148/btv1b53067309n)　[影印本](https://commons.wikimedia.org/wiki/File:Combles_-_Cl%C3%A9ry_-_22_Juillet_1916_-_dress%C3%A9_et_restitu%C3%A9_par_le_Groupe_des_canevas_de_tir_-_btv1b53067309n.jpg)|孔布勒至克莱里图。已核图面与边注，保留题名日期。|图面左下另记 1916 年 7 月 31 日更新。不能将更新信息回填到 7 月 22 日。|
|07-22|未载|[GE BB-366 (19), IFN-53067337](https://gallica.bnf.fr/ark:/12148/btv1b530673370)　[影印本](https://commons.wikimedia.org/wiki/File:Combles_-_22_Juillet_1916_-_dress%C3%A9_et_restitu%C3%A9_par_le_Groupe_des_canevas_de_tir_-_btv1b530673370.jpg)|孔布勒图。已核图面与边注，保留题名日期。|制图日期不确定双方接触线的时相，缺少可确证的交战双方线义，未提取战线。|
|08-02|20:15|[GR 26 N 124/2，第33幅，手写第58页下段至59页开头](https://www.memoiredeshommes.defense.gouv.fr/ark:40699/e00527cde66689ca/527cde66c30da.fiche=arko_fiche_669e996d945b1.moteur=arko_default_66b0ee3a6d947)|第7军记20时15分德军在莫纳屈反击，未能得手。|时间取自原页末行，结果续见下页首行。未将其套给随后日终前沿。|
|08-02|约20:30|[GR 26 N 124/2，第33幅，手写第58页下段](https://www.memoiredeshommes.defense.gouv.fr/ark:40699/e00527cde66689ca/527cde66c30da.fiche=arko_fiche_669e996d945b1.moteur=arko_default_66b0ee3a6d947)|法第7军记约20时30分，莫纳屈农场以北的两条壕沟已在法军手中。|时间有约数字样。此条紧接当日进展，未确定取得各处的先后。|
|08-02|日终|[GR 26 N 124/2，第33幅，手写第59页首段](https://www.memoiredeshommes.defense.gouv.fr/ark:40699/e00527cde66689ca/527cde66c30da.fiche=arko_fiche_669e996d945b1.moteur=arko_default_66b0ee3a6d947)|第7军把日终前沿按 Pépinière 林中点位、屈尔吕至克莱里道路、该路与莫尔帕至莫纳屈道路交叉口、沿后一路至莫纳屈（含该地）顺序记载。|林中点号暂读4522，须找同版方格测图核对。日终未标小时。未以20时15分或约20时30分代替日终。|
|08-02|昼夜|[GR 26 N 193/4，第39幅，左页2日栏](https://www.memoiredeshommes.defense.gouv.fr/ark:40699/e0052783d5a2524e/52783d5b6b899.fiche=arko_fiche_669e9981c27cd.moteur=arko_default_66b0ee3a6d947)|第20军称本军昼夜平静。|与第7军同日所记行动属于不同防区。|
|08-07|17:00|[GR 26 N 193/4，第40幅，右页7日栏](https://www.memoiredeshommes.defense.gouv.fr/ark:40699/e0052783d5a2524e/52783d5b6f1e8.fiche=arko_fiche_669e9981c27cd.moteur=arko_default_66b0ee3a6d947)|第20军记第11师配合第7军于17时进攻，中央取得 Lipa 壕北段。|未将开始时间等同取得壕段的时刻。|
|08-07|17:00|[GR 26 N 124/2，第36幅，手写第64至65页](https://www.memoiredeshommes.defense.gouv.fr/ark:40699/e00527cde66689ca/527cde66ca8f3.fiche=arko_fiche_669e996d945b1.moteur=arko_default_66b0ee3a6d947)|第7军记17时开始进攻，叙及占据埃姆林东缘。|与第20军同日17时的记录可对读，所述地段有别。|
|08-08|04:20|[GR 26 N 193/4，第40幅，右页下段8日栏，续第41幅](https://www.memoiredeshommes.defense.gouv.fr/ark:40699/e0052783d5a2524e/52783d5b6f1e8.fiche=arko_fiche_669e9981c27cd.moteur=arko_default_66b0ee3a6d947)|第20军记法军三个连配合英军第55师向 Malz Horn 沟谷上端发起行动。|仅为该项行动的起始时刻，未判定占领结果。|
|08-08|暂读18:45|[GR 26 N 193/4，第41幅，左页上段，承第40幅8日栏](https://www.memoiredeshommes.defense.gouv.fr/ark:40699/e0052783d5a2524e/52783d5b721a1.fiche=arko_fiche_669e9981c27cd.moteur=arko_default_66b0ee3a6d947)|第20军记第11师一个营受第41师指挥再次进攻 Lipa 南段，未能夺取。|手写分钟十位暂读4。与第6集团军18时15分两军接合部行动并列，所指地段及行动可能不同。|
|08-08|约04:00|[GR 26 N 124/2，第37幅，手写第66页上段](https://www.memoiredeshommes.defense.gouv.fr/ark:40699/e00527cde66689ca/527cde66cd4ef.fiche=arko_fiche_669e996d945b1.moteur=arko_default_66b0ee3a6d947)|第7军记德军约4时向第174团在莫纳屈农场的正面发起反击，未果。|约数。与邻军4时20分在 Malz Horn 的另一行动分别登记。|
|08-08|晚间|[GR 26 N 124/2，第37幅，手写第66页末接67页开头](https://www.memoiredeshommes.defense.gouv.fr/ark:40699/e00527cde66689ca/527cde66cd4ef.fiche=arko_fiche_669e996d945b1.moteur=arko_default_66b0ee3a6d947)|第7军记第41师当晚进攻受阻，前沿似停在 Lipa 壕和3号林以西。另记法军一部占据 Pépinière 林东北的一处据点。|原文用 paraît，所载为当时判断。第20军与集团军的具体钟点分别保留，不移用至此。|
|08-20|未载|[GR 26 N 193/4，第45幅，右页20日栏](https://www.memoiredeshommes.defense.gouv.fr/ark:40699/e0052783d5a2524e/52783d5ba49f8.fiche=arko_fiche_669e9981c27cd.moteur=arko_default_66b0ee3a6d947)|第20军记法军占据德军已撤出的 Bois de l’Angle。|集团军记录另列夜间，军日记本句未明确钟点。|
|08-21|10:00|[GR 26 N 193/4，第45幅，右页21日栏](https://www.memoiredeshommes.defense.gouv.fr/ark:40699/e0052783d5a2524e/52783d5ba49f8.fiche=arko_fiche_669e9981c27cd.moteur=arko_default_66b0ee3a6d947)|第20军记第1军于10时接掌指挥。|集团军另见 S0461。接掌指挥不等于全军各部均在该刻换防。|
|08-21|20至21日夜|[GR 26 N 124/2，第45幅，手写第83页21日栏](https://www.memoiredeshommes.defense.gouv.fr/ark:40699/e00527cde66689ca/527cde66e71a2.fiche=arko_fiche_669e996d945b1.moteur=arko_default_66b0ee3a6d947)|第7军记第42团在北段接替第35团，左邻第20军由第1军接替。|夜间明确关联本军换防，未用10时接掌指挥时间替代。|
|08-24|17:45|[GR 26 N 124/2，第47幅，手写第87页24日栏](https://www.memoiredeshommes.defense.gouv.fr/ark:40699/e00527cde66689ca/527cde66eee88.fiche=arko_fiche_669e996d945b1.moteur=arko_default_66b0ee3a6d947)|第7军记命令通知进攻时刻为17时45分，另记第14师向克莱里至莫尔帕道路进攻受阻。|命令时间与实施分开。不能直接用该时确定另一军占领莫尔帕的时刻。|
|08-24|21:30|[GR 26 N 124/2，第47幅，手写第87页24日栏](https://www.memoiredeshommes.defense.gouv.fr/ark:40699/e00527cde66689ca/527cde66eee88.fiche=arko_fiche_669e996d945b1.moteur=arko_default_66b0ee3a6d947)|第7军军长于21时30分指示继续战斗。|命令本身不能排除部分计划未实施。|
|08-25|夜间|[GR 26 N 124/2，第47幅，手写第87页25日栏首段](https://www.memoiredeshommes.defense.gouv.fr/ark:40699/e00527cde66689ca/527cde66eee88.fiche=arko_fiche_669e996d945b1.moteur=arko_default_66b0ee3a6d947)|第7军记原定对435号点等处的夜间进攻并未实施。|上日指示继续作战，不能因此生成该项进攻或战线移动。|
|08-30|未载|[GR 26 N 124/2，第51幅，手写第95页30日栏](https://www.memoiredeshommes.defense.gouv.fr/ark:40699/e00527cde66689ca/527cde670807e.fiche=arko_fiche_669e996d945b1.moteur=arko_default_66b0ee3a6d947)|第7军记天气持续恶劣，行动日推迟到9月3日。|日记记载的是计划变更，不据此确认9月3日行动结果。|
|11-16|未载|[LABW · Generallandesarchiv Karlsruhe · 456 F 94 Nr. 245 Foto 5](https://commons.wikimedia.org/wiki/File:Foto_der_Stellungen_s%C3%BCdlich_von_La_Maisonnette_%28Luftbild%29_-_LABW_-_Generallandesarchiv_Karlsruhe_456_F_94_Nr._245_Foto_5.jpg)|德军作战日记卷内的航片拼图标出拉迈索内特以南局部阵地。图例将黑实线标作敌方第一阵地，黑虚线标作德方第一阵地。左下记拍摄日期为1916年11月16日。|同一份德方判读，双方两条线不构成相互独立的证据。1800 m 为航高，时刻未记。仅录清楚可见的局部线段，不据此断定变动时刻、部队番号、全线位置或相邻日期。底图配准待核验。|

同页多条摘记不另计原件。法国阅览器若返回目录，可按 [SHD 作战日记检索入口](https://www.memoiredeshommes.defense.gouv.fr/conflits-et-operations-2/premiere-guerre-mondiale/journaux-des-unites-engagees-dans-la-premiere-guerre-mondiale/faire-une-recherche)中的档号与幅号复查。德方航片数字化来源为 Landesarchiv Baden-Württemberg, Abt. Generallandesarchiv Karlsruhe，[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。
