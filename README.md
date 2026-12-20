# 史料工坊 · Florian

在浏览器里对着书影校字，跨书查找同一句话，比较不同版本，再把战役记录放回地图。点引文可以回看原页。下载完整项目后，校读、书架检索和内置战役示例都能离线使用。

**[打开网页版](https://rubyyii.github.io/Florian/)　[下载完整项目](https://github.com/RubyYii/Florian/archive/refs/heads/main.zip)　[使用帮助](https://rubyyii.github.io/Florian/使用帮助.html)**

## 先选一件事试试

[校读旧刊](https://rubyyii.github.io/Florian/01_史料校译.html?start=read) · [辨认古籍与书法](https://rubyyii.github.io/Florian/01_史料校译.html#han) · [核对译文](https://rubyyii.github.io/Florian/01_史料校译.html?start=translate) · [跨书查原文](https://rubyyii.github.io/Florian/打开工坊.html?start=search#2) · [建跨项目知识库](https://rubyyii.github.io/Florian/打开工坊.html?start=library#2) · [找回项目](https://rubyyii.github.io/Florian/打开工坊.html?start=storage#2)

第一次用可以从「校读旧刊」开始，看看第 17 页的原注怎样接到第 18 页。也可以在「跨书查原文」里比较两份渡口记载，点页码检查上下文。练习使用自拟材料，无需账号。

| 入口 | 可以做什么 | 例子与说明 |
| --- | --- | --- |
| [01 校读与翻译](https://rubyyii.github.io/Florian/打开工坊.html#1) | 识别多语种扫描件，分栏校正，逐字核对，把原文、译稿和脚注连回书影 | [十七语种字表](https://rubyyii.github.io/Florian/字形对照.html) · [按书影分段校译](https://rubyyii.github.io/Florian/01_史料校译.html) · [校读手册](手册/校读与翻译.md) |
| [02 查证与对读](https://rubyyii.github.io/Florian/打开工坊.html#2) | 按原词、版本和页码跨书检索，并排对读，回查原 PDF 和相邻页 | [跨项目知识库](https://rubyyii.github.io/Florian/打开工坊.html?start=library#2) · [查外部资料](https://rubyyii.github.io/Florian/使用帮助.html#external) |
| [03 战役讲解与地图](https://rubyyii.github.io/Florian/打开工坊.html#3) | 看双方行动和路线，切换记载与图版，对照原图或制作自己的战役讲解 | [垓下之战](https://rubyyii.github.io/Florian/打开工坊.html?view=campaign&case=gaixia#3) · [战役空间对读](https://rubyyii.github.io/Florian/03_战役空间对读.html) · [换一个战例](手册/战役讲解换例.md) |
| [04 兵棋推演](https://rubyyii.github.io/Florian/打开工坊.html#4) | 按日、小时或地段回看索姆河战役，叠看战线，用「项目史料」对照已载入的原文和资料卡 | [逐日核对英法德材料](https://rubyyii.github.io/Florian/示例/索姆河1916/逐日三方补查.html) · [读图说明](https://rubyyii.github.io/Florian/使用帮助.html#part4) |

## 书架与跨项目知识库

**书架不限份数**，可以一次添加多组核对稿与原 PDF。逐页校读每册最多 500 页，单份 PDF 最多 150 MiB。能放多少资料取决于设备内存、可用空间和文件大小。超过 32 份的项目请用新版打开。译文、试读候选和复核清单不会进入已核原文。

**跨项目知识库** 可按项目整理原文、人物、术语和待核旁证。试着用「Hafen」区分两位同姓 Nord 的人物。练习不会写入个人书目。实际使用时请通过「管理与备份」单独导出知识库，主项目文件不包含它。

**[14 个外部资料入口](https://rubyyii.github.io/Florian/使用帮助.html#external)** 中，DTA、TextGrid、DDB、慕尼黑数字馆藏和休谟著作可在工坊内返回检索片段、目录、单页 OCR 或指定段落。另 9 站按各站条件提供原站跳转、手录或 CSV 导入。主动查询时仅向所选站点发送检索词或编号。核对版本和卷页后，点「确认收录」才会加入待核旁证。

## 个人版 2.0 RC1

解压下载包，在 Florian-main 中双击 **打开工坊.html**，用桌面 Chrome 或 Edge。无需安装编程工具。请使用有权处理的资料。**保存项目** 会下载包含原件的 .florian 文件，下一次通过 **打开项目** 恢复。独立校译页保存 .fedit，战役空间对读另存 JSON。

在顶部打开 **容量与备份**，合并计算 01、02 的原件和主项目记录，同一原件按指纹只算一份。主项目清单最多 110 MiB。项目总大小超过 320 MiB 时，可选以下方式。

- **分卷** 会生成一组 .flpart。逐个下载并确认卷数。恢复时点「打开项目」，选齐同组分卷，顺序不限。
- **索引** 适合频繁校改大书。.flindex 仅保存清单、文字和记录，须另存原 PDF。重开时同时选一份索引和对应 PDF。浏览器支持「保存到文件夹」时，会核对并复用目录里以完整指纹命名的原件，新增缺少的原件和变更后的索引。

主项目、分段校译、跨项目知识库分别开启本机备份，默认关闭。每次开启各保留最近三个不同版本，关闭后已存版本仍保留，需单独移除。01 里的单书续读另算。本机备份受浏览器站点与可用空间限制，没有跨设备同步或内置加密。清理数据、重启智能版或换机前请另存，并在另一窗口试开。详见[使用帮助](https://rubyyii.github.io/Florian/使用帮助.html#save)。

## 校读自己的扫描件

在 01 点「十七语种试读」，打开保存过的候选，逐字核对。对双栏弯页可先校正副本。自动分栏、脚注配对和年份提示都可能有误，采用前请回看书影。看不清的字留缺并记下依据。笔脉整列识别需要另装模型。

本机 OCR 包括德语、拉丁语、意大利语、俄语、法语、挪威语、荷兰语、波兰语、西班牙语、葡萄牙语、日语、英语、阿拉伯语和波斯语等。提供 Fraktur 和部分字系对读，不能保证识别花体、连笔手稿和污损。参考资料按语言列出，区分机构字表、学术规范、历史字样和阅读教材。

双栏练习可选[现代标准阿拉伯语 · 埃及书面材料](https://rubyyii.github.io/Florian/打开工坊.html?demo=ara#1)或[现代波斯语 · 伊朗](https://rubyyii.github.io/Florian/打开工坊.html?demo=fas#1)。点 **识别本页 OCR**，展开 **核对练习原文** 检查文字和年份。自编样张用于演示，实际可能漏行或读错数字。校读自己的扫描页时，选对应语言和 **双栏 · 先右后左**。字形面板可逐字比对两套数字、Kaf 和 Yeh，并在波斯语词中插入半空格。

## 战役讲解与兵棋推演

**[索姆河战役](https://rubyyii.github.io/Florian/打开工坊.html#4)**　从 1916 年 7 月 1 日到 11 月 18 日，共 141 天、1,885 步记录。71 天有单日依据的局部图线，4 天只登记跨日合图，66 天仍缺图线。下载版可双击 `04_兵棋推演.html`。

**[四渡赤水](https://rubyyii.github.io/Florian/打开工坊.html#3)**　点「连播」看 13 幕战役讲解，或直接看[叙永为什么撤围](https://rubyyii.github.io/Florian/打开工坊.html?view=campaign&step=3#3)。点「两次东渡对照」在相同的地图范围比较两次转向。实线与虚线分别表示记述的行动和计划或命令，箭头概括方向。点地名或「详解与出处」核对材料。下载版可双击 `03_战役讲解.html`。

还可以在[文字对读](https://rubyyii.github.io/Florian/03_战役空间对读.html#read)中先核对记载，再按[战役空间对读手册](手册/战役空间对读.md)载入原图、预填和制图。下面的短片只对应局部演示。

[![四渡赤水三维跟拍，队伍在现代地形上示意渡河方向](chishui-preview.jpg)](https://rubyyii.github.io/Florian/示例/四渡赤水_分段示意.mp4)

**[看四渡赤水](https://rubyyii.github.io/Florian/打开工坊.html#3)　[40 秒无声短片](https://rubyyii.github.io/Florian/示例/四渡赤水_分段示意.mp4)　[下载剪辑包](https://rubyyii.github.io/Florian/示例/四渡赤水_剪辑与地图素材.zip)　[创作者与工具对照](手册/战史动画工具对照.md)**

[双方态势 · 连看八幕](https://rubyyii.github.io/Florian/打开工坊.html?view=forces#3)　[60 秒态势短片](https://rubyyii.github.io/Florian/示例/四渡赤水_双方态势.mp4?v=water)　[叙永围城与河道](https://rubyyii.github.io/Florian/打开工坊.html?view=forces&scene=2&detail=1#3)　[鲁班场工事](https://rubyyii.github.io/Florian/打开工坊.html?view=forces&scene=5#3)　[未成的合围](https://rubyyii.github.io/Florian/打开工坊.html?view=forces&scene=8#3)

先看[第 2 幕叙永](https://rubyyii.github.io/Florian/打开工坊.html?view=forces&scene=2#3)，再点「沿河近看」转到桥边，拖动旋转、滚轮缩放。「隐去屋舍」可收起示意建筑、树木和街道。点「拂晓」到「4–5日」看各阶段，点「异文」核对另一种记载。城廓和桥位参考《叙永县志》卷一第 18 张扫描图，1935 年 6 月修订，晚于 2 月战事。屋舍、墙高、河宽和光线属示意，城景只供对读。[沿河入口](https://rubyyii.github.io/Florian/打开工坊.html?view=forces&scene=2&bank=1#3) · [18 秒城景短片](https://rubyyii.github.io/Florian/示例/叙永城景.mp4)

点[区域态势](https://rubyyii.github.io/Florian/打开工坊.html?view=forces&scene=2&region=1#3)看马岭、两河，虚框只标 4 日记述的方向。缺少 WebGL 2 时保留区域图和资料。第 1、2、5、7 幕有局部详图，小屏点「看围困」「看围城」或「看方位」。详图只示意相对关系，比例尺仅用于现代底图。「水系」切换现代河道。河流数据出自 [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright)，详见 [数据来源](THIRD_PARTY.md)。

从全局讲解进入某幕的局部图，或打开[双方态势八幕](https://rubyyii.github.io/Florian/打开工坊.html?view=forces#3)。红色为中央红军，蓝色为国民党军。点标记查看地名依据，点右侧出处回查原文。虚线框区分计划或方向，城垛提示有工事记载。图标借用现代地名，不据此推断阵位、人数或包围线。八幕可单独导出图片，40 秒短片仅展示跟拍。

## 看一次渡河，核对两份记载

在[渡口与河谷](https://rubyyii.github.io/Florian/打开工坊.html?view=local#3)的「地点与版本」中，点任一条记载旁的 **原文 ↗** 可暂停播放并打开来源。点记载标题才会切换版本。普通 MP4 保留画面中的出处文字，查阅链接请打开网页。

点 **播放四渡**，看镜头从河谷推近队伍。暂停后，切换 **河谷、跟拍、近景** 比较同一时刻的远近。点 **本渡** 或 **全域** 随时回到只有地形和地名的区域图。网页每段 15 秒。点 **二渡**，对读年表与碑记，观察日期差异。再回到 **一渡** 点纪念馆报道。这段文字没列渡口，图上就没有事件标点。**保存项目** 会留下每渡的版本和暂停位置。另点 **将这版存为资料卡**，可从卡片回到原记载。

在一渡点 **天气对读**，分别看陈伯钧记阴和伍云甫记晴。两条都来自[纪念馆刊载的同一篇转引文章](https://www.sdcs1935.com/html/yanjiu/sdcs/202011/8237be70a5a82828.shtml)，未核日记原页。其余三渡的渡口天气仍待考。**现场与背景** 按渡次列出 18 条带出处和限制的材料，可下载或加入自己的史料。

点 **IF 假设**，试着加薄雾和山林。再点 **地形与建筑**，选一种工具并点击地面，点 **对照原景** 检查变化。**导出此帧** 会注明假设。切换记载或渡次会清空试景。短片、分镜和项目文件均不包含这些临时改动。

每渡可比对四条材料。在土城、太平渡、茅台、二郎滩一带分别取景。人物与现代山地共用长度单位，人物模型高约 1.7 米。河谷里用箭头指示方向，比例尺对应画面中心。四个镜头独立切换，不连成路线。没有依据的具体渡口、编组、人数与轨迹均不作为史实。**继续制作** 可导出所选版本的 MapStage 分镜与地名，另有固定年表版的剪辑素材和 [图层使用说明](https://rubyyii.github.io/Florian/使用帮助.html#river-export)。

## 模糊人名怎么查

打开[《哈勒年鉴》德中对读](https://rubyyii.github.io/Florian/halle.html)，点 [E. Meyen](https://rubyyii.github.io/Florian/halle.html#meyen) 查人物资料和署名，点 [2081–2096](https://rubyyii.github.io/Florian/halle.html#2081) 读八张原刊。可用方向键翻图，按 Esc 返回。离线版直接打开 `halle.html`，保留它旁边的 app 和示例目录。

在[校读页](https://rubyyii.github.io/Florian/打开工坊.html#1)双击转写里的德文姓氏，或点 **查德国人名** 输入 `E. Meyen`。点候选旁的 **官网条目** 或 **GND** 核对身份。原索引之外单独补录了 [Eduard Meyen](https://www.deutsche-biographie.de/gnd136929834.html)。近似拼写如 `Meyer` 需要另查。没有命中时可按输入的拼写去官网搜。

试查 `E. M?rike` 和年份 `1839`，比较两位同名者的年代与职业。选中原文姓名后，用 **仅记旁证** 把线索留在这一页。可以并列保存多个候选，保留原刊读数。导出的对读 HTML 也能点开校记里的传记链接。[操作与例子](https://rubyyii.github.io/Florian/使用帮助.html#biography)

本机索引摘编自 [Deutsche Biographie 2024 年公开导出](https://data.deutsche-biographie.de/about/)，含 107,084 条人物记录与 60,322 个异名，未打包传记正文。记录总数不代表去重人数。默认本机查找，网页按需载入静态索引，完整下载版可断网使用。仅点击外链才打开官网。智能版的语境比对按次预览、确认。任何候选都需回到原页核对，旁证不进入核对稿或书架。

## 联网功能

除上述外部资料入口外，也可以主动查找维基百科条目导言或手录摘文。翻译、概述、语义拟补、选句与模型解析地图描述请使用[本机智能版说明](https://rubyyii.github.io/Florian/使用帮助.html#model)。需要 Node.js 22+。默认调用个人用 ChatGPT 登录的 Codex CLI。程序无法读取剩余额度，失败不会自动切换付费 API。DeepSeek 需要本人另行选择和提供密钥。公开网页不接受密钥。

## 开发与资料

[月令图对读与 VULCA 试测工具](tools/monthly-paintings/README.md)可在本机生成十二轴、五轴两套校读项目，检查大图切块覆盖，并比较旁注改变前后的模型回答。[下载月令图互动展示页](https://github.com/RubyYii/Florian/raw/refs/heads/feature/illustrated-spreads-20261218/tools/monthly-paintings/exhibit/index.html)后用浏览器打开，可看台北本三月与四月的局部、对照旁注并查找画中位置。完整图版和逐条试测原答单独保存在本机。

原三册 [Codex 开发教学](https://rubyyii.github.io/Florian/使用帮助.html#learn) 与 [初版练习包](https://github.com/RubyYii/Florian/archive/d1cb2d50168d1486d89fa0a9a2dfdfbd70b853ea.zip) 配套。常用入口和当前边界见 [PROJECT_STATE.md](PROJECT_STATE.md)。[依赖与许可](THIRD_PARTY.md) 列出离线组件与字体。不要把项目文件、私人扫描、个人资料、API 密钥或备份提交到公开仓库。
