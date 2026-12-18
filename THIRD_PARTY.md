# 离线组件与资料

以下离线组件随包分发，终端使用者无需运行构建命令。另行安装的草书模型见下节。

## 本机草书组件

「草书整列」的字格比较沿用随包的 PP-OCRv5，直接双击 HTML 即可使用。可选的 [BiMai 草书 OCR](https://huggingface.co/kinyeah/BiMai-Chaoshu-OCR) 与 [Ollama 模型页](https://ollama.com/kinyeah/bimai-chaoshu-ocr-v23) 所列模型单独安装。上游模型卡标记为 Apache-2.0。请按上游许可使用，程序目录不含其权重或 Ollama 运行时。

Windows 另装 Node.js 22 或更新版本及 Ollama，首次安装模型需联网。已有对应模型的机器不用重新下载。需单独准备约 6.54 GB 模型存储空间，实际加载还要占内存或显存。安装命令为 `ollama pull kinyeah/bimai-chaoshu-ocr-v23:latest`。

双击「启动草书整列版.cmd」从项目启动。程序只查询本机已有模型，固定调用上述名称和图像转录指令。使用独立回环端口、临时会话路径、同源请求和关闭云功能的 Ollama 子进程，退出启动窗口前用 Ctrl+C 停止。测试用 `node tools/cursive-local.cjs --no-open` 可仅打印本机临时入口，勿分享该网址。标签以后可能更新，复测应比对实际模型摘要。

`node tests/han-lines.cjs` 检查连笔切分、对位、取消、无模型回退、离线浏览器、保存与异常数据保护。需要本地 Playwright 和浏览器。

## 中文逐字检索资源

程序在本机按需载入 `app/vendor/han-evidence.js` 和 `app/vendor/han-metric.js`，两者合计约 17.8 MB。来源与授权文本见 [han-evidence-notices.txt](app/vendor/han-evidence-notices.txt)，构建输入与 SHA-256 见 [han-evidence-sources.json](tools/han-evidence-sources.json)。

- [Leon Si 的 character-evolution-dataset-1bit 0.2.1](https://github.com/leonsilicon/character-evolution-dataset-1bit)，MIT。只取 Z、L 类，保留 29,589 份篆形与 3,568 份隶形，分别覆盖 14,046、2,890 个码位。程序未考证各字形年代与归属。
- [青柳衡山毛筆フォント草書](https://opentype.jp/kouzansousho.htm) 与 [Liu Jian Mao Cao](https://github.com/google/fonts/tree/main/ofl/liujianmaocao)，分别依原作者使用说明和 SIL OFL 1.1。按字符表取字体自带字样，二值化后共 13,906 份字样，覆盖 10,420 个码位。其中有日本书写习惯，只供参考。未附 TTF。
- [chinese-poetry](https://github.com/chinese-poetry/chinese-poetry/tree/b8594f81a89752241442f2ce267d6f66f96704ee)，MIT。取《论语》《大学》《中庸》《孟子》《诗经》《楚辞》和全唐诗前十组的部分句段，按非汉字拆分。用 [OpenCC TSCharacters](https://github.com/BYVoid/OpenCC/blob/master/data/dictionary/TSCharacters.txt) 首项作检索键，Apache-2.0。该映射可能混同不同字，未改动页面读数。
- `node tools/build-han-evidence.cjs 资料目录 dataset.bin 新文件.js` 用含 zstd 的 Node、Playwright、桌面 Chrome 生成二值模板及语料。输入名称见来源表。省略输出参数可比对随附文件。系统字体、浏览器版本可能影响字样栅格化。
- `python tools/train-han-metric.py app/vendor/han-evidence.js 新向量.js 4800` 用 PyTorch 2.8.0+cu128、CUDA 与 NumPy 在本机训练 96 维对比学习编码器。仅输入上述二值模板，不含扫描页、题名、识别结果或核对稿。训练设备和浮点差异可能改变模型。替换模板后要一起重建向量并核对码位顺序、模板数及记录版本。训练程序只用于重建，阅读和检索不需要 Python 或显卡。
- `node tests/han-study.cjs` 核对字样库指纹、检索、列边界、试读隔离与异常记录。字形和语料的第三方许可各自适用，未将实测扫描原件并入程序。



## 其他离线组件

### 01 中文增强识别

点击「增强识别」或启动竖排自动分列识别后按需加载 [本机组件](app/vendor/han-model.js)（37,226,233 字节）。不用联网。首次解压须保留 app/vendor 下的模型和许可文件。

图谱分栏另按需载入 [PaddlePaddle PP-OCRv5_mobile_det_onnx](https://huggingface.co/PaddlePaddle/PP-OCRv5_mobile_det_onnx/tree/e6f4fa85f00e168c862bc462aebca69eef9b3d3d)，沿用 [Apache License 2.0](app/vendor/han-pp-license.txt)。原始 inference.onnx 的 SHA-256 为 `a431985659dc921974177a95adcfbb90fd9e51989a5e04d70d0b75f597b6e61d`。未训练或修改权重。[本地包](app/vendor/han-detect.js) 含检测权重和下列 Microsoft ORT 的同版脚本，共 6,485,753 字节。使用 [校验脚本](tools/build-han-detect.cjs) 执行 `node tools/build-han-detect.cjs inference.onnx`，加 `--write` 仅在目标不存在时创建。图像缩放、连通区筛选、竖排分组与逐列切字由本项目在浏览器内完成，模型不读取释文。样张与标注随本机实测记录另放。

- [PaddlePaddle PP-OCRv5_mobile_rec_onnx](https://huggingface.co/PaddlePaddle/PP-OCRv5_mobile_rec_onnx/tree/ed152b8b495f84de93cda5709d768548a9127622) 采用 [Apache License 2.0](app/vendor/han-pp-license.txt)。使用 inference.onnx 和 inference.yml 内的字表。未训练或修改权重。程序在本机对原图副本做纸墨反转、色阶归一和相邻字图重排，按输出帧的位置筛选汉字候选。
- [PaddlePaddle PP-OCRv5_server_rec_onnx](https://huggingface.co/PaddlePaddle/PP-OCRv5_server_rec_onnx/tree/b70df217f4fd99d14f970bad092cebe7d74cc4d1) 采用 [Apache License 2.0](app/vendor/han-pp-license.txt)。精读复用快速版字典和运行库，在独立 Worker 内本机推理。未训练或修改权重。原始 ONNX 文件 SHA-256 为 `d9dc333c9c7b042c6dffb8e33d72b6f65c9c1d463d0a3c2f78174fea55e94752`，按字节分段封装为 `app/vendor/han-page-0.js` 和 `app/vendor/han-page-1.js`，共 112,721,188 字节。首段还包含同版 Microsoft ORT 脚本。[校验脚本](tools/build-han-page-model.cjs) 以 `node tools/build-han-page-model.cjs inference.onnx inference.yml` 验证，输出路径没有文件时可加 `--write` 创建两段。
- [Microsoft ONNX Runtime Web 1.20.1](https://www.npmjs.com/package/onnxruntime-web/v/1.20.1) 采用 [MIT 许可](app/vendor/han-ort-license.txt)。附 [第三方声明](app/vendor/han-ort-notices.txt)。从 npm 原版 dist 选取 ort.wasm.min.js、ort-wasm-simd-threaded.mjs 和对应 wasm，去掉 JS 源映射链接，打包成本地脚本，运行时传入字节，在浏览器中单线程推理。需要支持 WebAssembly SIMD 的桌面浏览器。
- [打包与校验脚本](tools/build-han-model.cjs) 固定输入摘要。开发者可用 `node tools/build-han-model.cjs 模型目录 运行库解压目录` 对照随附文件，第三参数可指定一个尚不存在的输出路径。组件 SHA-256 为 `b7470920d0b097465559dbc349cf708f24730bf6d5bc8ee73addce46ade16183`。公开文献的实测材料另存，不打入程序或模型。

### 其他组件与资料

| 组件 | 用途与改动 | 许可 |
| --- | --- | --- |
| [Mozilla PDF.js 5.6.205](https://mozilla.github.io/pdf.js/) | 文字层和页面渲染，两个模块按字符串离线加载 | [Apache 2.0](app/vendor/PDFJS-LICENSE.txt) |
| PDF.js 5.6.205 内附的 OpenJPEG、JBIG2 及其接口 | 从匹配版本 pdfjs-dist 读取两个原始 WebAssembly 文件，由 tools/build-pdf-codecs.cjs 封装为本地数据，离线读取扫描图层 | [随附的四份许可](app/vendor/PDF-CODECS-LICENSE.txt) |
| [pdf-lib 1.17.1](https://pdf-lib.js.org/) | 将扫描图按顺序装入 PDF，使用发行版 | [MIT](app/vendor/PDF-LIB-LICENSE.md) |
| [Three.js r187](https://threejs.org/) | 本地打包 WebGL 2 网格、实例化人物、相机和光照模块。使用 tools/build-three.cjs 复建 | [MIT](app/vendor/THREE-LICENSE.txt) |
| [Tesseract.js](https://github.com/naptha/tesseract.js) 与 [tesseract.js-core](https://github.com/naptha/tesseract.js-core) 7.0.0 | 离线拼装浏览器 worker 和 SIMD LSTM 核心。2026-12-14 修正 worker 在初始化内嵌语言时使用 code 字段获取语言名，避免把 data 字节串当路径 | [Apache 2.0 及随附声明](app/vendor/OCR-LICENSE.txt) |
| [Tesseract 语言数据](https://github.com/tesseract-ocr/tessdata_fast) | 常规语言及 frk 使用 @tesseract.js-data 各语种包的 4.0.0_best_int。另有 tessdata_fast/script 下的 Fraktur、Cyrillic、Japanese 模型和 [tessdata_best 的 deu_latf](https://github.com/tesseract-ocr/tessdata_best/blob/main/deu_latf.traineddata)。只做 gzip 与 base64 封装，无再训练 | [Apache 2.0](app/vendor/OCR-LICENSE.txt) |
| [UnifrakturMaguntia](https://fontsource.org/fonts/unifrakturmaguntia) | 早期示意字体子集。新字表采用含长 ſ 的完整字库 | [原子集许可](app/vendor/FONT-LICENSE.txt) |
| [首批九款嵌入字体及来源](app/vendor/glyph-licenses.txt) | UnifrakturMaguntia、Langula Kurrent、Langula Sütterlin、Junicode、IM FELL English Italic、Great Vibes、Marck Script、Old Standard Italic、NINJAL 变体假名。保留原字库，用于字形比对 | [逐项署名、许可和文件摘要](app/vendor/glyph-licenses.txt) |
| [日本国立国语研究所变体假名一览](https://cid.ninjal.ac.jp/kana/list/) | 选取 265 条有 Unicode 编码的记录，重排字母、读音、备注等字段，保留多读提示并译注。未复制网页图片 | [表数据 CC BY 4.0，字体 Apache 2.0](https://cid.ninjal.ac.jp/kana/licence/) |
| [波斯语 fas · tessdata_fast](https://github.com/tesseract-ocr/tessdata_fast/blob/87416418657359cb625c412a48b6e1d6d41c29bd/fas.traineddata) | 另取官方 LSTM 模型，gzip 与 base64 封装为 app/vendor/lang/fas.js，未再训练。解压后 SHA-256 为 `db1c0a91208aff00d3cf1ed2c1d23f76419afd5f024688b4f71adc3f2ce4a505` | [Apache 2.0](app/vendor/OCR-LICENSE.txt) |
| [Deutsche Biographie](https://data.deutsche-biographie.de/about/) | 2024-02-15 Ontology Model 0.3 人名索引。仅摘编人物元数据，不包含 ADB / NDB 文章 | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)（导出文件头） |

人名数据署名为 Deutsche Biographie – Ontology Model 0.3，Historische Kommission München，贡献者 Ingo Frank。[RDF ZIP 原始导出](https://data.deutsche-biographie.de/beta/sparql/dump/rdf_v3_2024-02-15.zip) 的 SHA-256 为 `06babb4381e0801b6ec7d0f924edc5ed6bff0e7c33f29f6d05eb046d553565bb`。官网将基本元数据单列为 CC0。此处保留该批文件头的署名与许可。摘取有单一首选名的记录、记录号、唯一关联的 GND 编号（如有）、年代标签、职业及异名。去除重复字段，转为 JSON 并压缩封装至 `app/vendor/db-2024.js`。检索归一化、排序、年代提示和模型比对由本工具提供。官网文章另有许可，请循原页查阅。

另据 [Deutsche Biographie 的 Eduard Meyen 条目](https://www.deutsche-biographie.de/gnd136929834.html) 在 2026-12-15 补录姓名、异名、生卒年、职业和 GND 136929834，单列于 app/biography.js。原快照和校验值不变。若以后快照含同号，则优先使用快照。官网检索与 GND Explorer 仅在点击外链时访问。

维护者可在下载上述原始 ZIP 后执行 `python tools/build-biography.py rdf_v3_2024-02-15.zip` 重新构建。输入不同时脚本停止，更新批次前需复核许可、结构、人数统计和 `app/biography.js` 中解压数据指纹。

《哈勒年鉴》影像由 Universitäts- und Stadtbibliothek Köln（University and City Library Cologne）提供。[Hallische Jahrbücher für deutsche Wissenschaft und Kunst, 2.1839](https://doi.org/10.58016/retro_2488087-5_023764)，馆藏号 AP4130-2.1839。[馆方 IIIF 清单](https://api-digital.ub.uni-koeln.de/iiif/presentation/retro_2488087-5_023764/manifest)标注 [Public Domain Mark 1.0](https://creativecommons.org/publicdomain/mark/1.0/)。收录第 III–IV 栏目录与 2081–2096 栏全图，另有馆方接口提供的八张缩略图。[逐图来源与 SHA-256](示例/halle-1839/sources.json)。网页在显示时定位局部，原图无标记。目录转写和试译供对照。评者全名核对见 Alfred Estermann 编《Die deutschen Literatur-Zeitschriften 1815–1850》第 11 卷（1991）[第 163 项](https://api.pageplace.de/preview/DT0400.9783110978483_A19622981/preview-9783110978483_A19622981.pdf#page=24)和上述人物条目。

阿拉伯语和波斯语双栏练习为自编排印示例。字符与连写参考 [W3C 阿拉伯语及波斯语排版需求](https://www.w3.org/TR/alreq/)与 [Unicode 阿拉伯文字码表](https://www.unicode.org/charts/PDF/U0600.pdf)。字形用浏览器可用字体呈现。

德文参考资料由 BBF / DIPF 和 OCR-D 提供。应用中的字母示意由开放字体实时排印。各语言资料、历史版本和背景条目旁保留相应机构或原文链接。示例汇编仅为查读线索。维基百科检索只在用户确认后发出，选用条目时应保留作者、版本和[适用许可](https://foundation.wikimedia.org/wiki/Policy:Terms_of_Use)信息。工具未预先捆绑百科正文。

## 双方态势用的地名与文献

2026 年 12 月 15 日从 [GeoNames 中国地名数据](https://download.geonames.org/export/dump/CN.zip) 另取 11 条地名或行政区代表点，按 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 使用。GeoNames 编号为复兴 1810858、天台 1552123、叙永 1787828、桐梓 1792516、古蔺 1809408、鲁班 8696466、枫香 1811197、龙山 1802444、赤水 1814965、马岭 1801346、两河 1804061。今名与史料用名的联系和限制列在各标记的「地名依据」中。未将地名点解释为军事坐标。

app/river-sides.js 列出四渡赤水纪念馆、人民网党史频道、中国网信网、福建省交通运输厅转载的文章及[《红军长征过叙永：叙永攻城战》](https://www.thepaper.cn/newsDetail_forward_12078431)等原文网址。8 幕使用自写摘要、查找词和自绘图例，不打包外部文章或图片。底图署名同下。

## 叙永立体城景

- [《叙永县志》卷一，国家图书馆扫描本，第 18 页](https://upload.wikimedia.org/wikipedia/commons/e/e0/NLC403-311998005497-43919_%E6%95%98%E6%B0%B8%E7%B8%A3%E8%AA%8C_%E6%B0%91%E5%9C%8B22-24%E5%B9%B4%281933-1935%29_%E5%8D%B7%E4%B8%80.pdf#page=18) 为城区街道图，图注为 1933 年 5 月绘制、1935 年 6 月改正。第 19 页的东西两城全景照供辨认河谷形态。原 PDF 的 SHA-256 为 `128d09f74424fd67080ff8eb16d1e4fa2387518bd57f56b731b0a320568397ff`。图的改正时间晚于 1935 年 2 月围城，不据此断定当日建筑形态。
- [app/river-town.js](app/river-town.js) 手工摹绘两城外廓、上桥、下桥和部分街道。按[四渡赤水纪念馆的遗址介绍](https://www.sdcs1935.com/html/yanjiu/sdcsyz/202009/b79f815fcc528396.shtml)区分西城石墙、东城土墙。用河口和北侧弯道近似对照今河道，未做测绘级配准。[《静听流水得安澜》](https://paper.people.com.cn/hwbwap/html/2024-07/18/content_26069779.htm)供核对今天的河流汇合关系。取下列 OSM 河线 84092597、375341398、375366399，河面为便于观察加宽。楼房、屋顶、桥形、城墙高度、树木、光照与水面效果均为示意。镜头不会给出部队的精确位置。项目内的 18 秒城景短片由同一场景录制。
- [app/town-dem.js](app/town-dem.js) 采用下述 Mapzen / USGS 的 N28E105.hgt.gz（1 角秒）。距东经 105.43754°、北纬 28.16689° 最近的格点为中心，向四边各取 181 格，共 363 × 363 样点。由北向南逐行，每行西端记原值，向东记与前一格的差，按小端有符号 16 位整数排列再转 Base64。文件内的 sha 对应原始压缩文件。地形为现代参照，河岸和水面沿地表绘制并略微抬高以免遮挡，不能据此推算水位或坡降。

## 03 战役讲解的全局图

全局图与原有局部三维镜头使用不同范围的数据。地形、河线与城市点均为现代参照。箭头、取景范围和图中文字为本项目编排，不是历史行军轨迹。讲解所据文章与《史记》篇章列在 [campaign-data.js](app/campaign-data.js) 的 sources 中，各幕 refs 给出回查词。网页点「详解与出处」可逐条查看。未嵌入外部讲解视频、声音或画面。

- [地形晕渲](app/campaign-relief.js) 由 [Mapzen Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) 的 Terrarium 数据计算，取用日期 2026 年 12 月 15 日。Web Mercator 第 9 级，横向 398 至 411，纵向 210 至 219，共 140 块 256 像素方瓦片。[西北角样本](https://s3.amazonaws.com/elevation-tiles-prod/terrarium/9/398/210.png)。按 R × 256 + G + B / 256 − 32768 解码为米，再从多尺度地形坡度生成阴影，合成 3584 × 2560 像素的 WebP。按 [Mapzen 署名说明](https://github.com/tilezen/joerd/blob/master/docs/attribution.md) 标注。United States 3DEP (formerly NED) and global GMTED2010 and SRTM terrain data courtesy of the U.S. Geological Survey.
- [可单独取得的河道派生数据](app/campaign-rivers.js) © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)，依 [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) 提供。用下节相同的 Geofabrik 四川、贵州分区，筛选部分有名称的河段，去重、投影、简化后按名称分组。各段为 way 编号和交错的 X、Y 数列，坐标原点为第 9 级瓦片 (398, 210) 的西北角，单位是该级别像素，保留一位小数。跨分区处可能中断。全局图未覆盖所有河流。
- 今地参照来自 [GeoNames](https://www.geonames.org/export/) 的 CN.zip，依 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 标注。地名坐标转换到上述图格，另写古今关联及限制。有记录编号的地点可从弹窗回查。其余河名等取示意点，垓下的点位为阅读排列。

## 现代河道与西侧地形

河道 © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)。可单独获取的派生数据库 [app/river-network.js](app/river-network.js) 依 [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) 提供。采用 Geofabrik 的 [贵州](https://download.geofabrik.de/asia/china/guizhou.html) 与 [四川](https://download.geofabrik.de/asia/china/sichuan.html) 分区，文件标记 261209。由两份 free.shp.zip 中的 gis_osm_waterways_free_1 取 river 类，按标识与几何去重，裁至本图范围。共 296 个 way 的 302 段。lines 各行依次为 OSM 编号、名称和经纬度交错数组，数值除以 100000 得到度。收录范围限于这两个分区的选定要素。线条加粗只为缩放时可读，不表示历史河道、河宽与水量。

[app/river-west.js](app/river-west.js) 是下述地形与观测水面的显示扩展。同一输入和算法，西北样点为东经 105.1125°、北纬 28.725°，216 × 865 个样点，向东与原网格相接。可用 tools/build-chishui.py 的 read_dem 与 water 复算，设置 west 为 105.1125、W 为 216。渡口导出仍使用原网格。水系线、局部关系图和部队标记均不写入高程文件。

## 四渡赤水的底图与镜头

下列公开数据于 2026 年 12 月 14 日取用。高程、水面、聚落都是现代参照，不能证明 1935 年的河道、建筑或旧渡口位置。

- 高程来自 [Mapzen Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) 的 Skadi 高程文件，按[来源署名](https://github.com/tilezen/joerd/blob/master/docs/attribution.md)标注。United States 3DEP (formerly NED) and global GMTED2010 and SRTM terrain data courtesy of the U.S. Geological Survey. [N27E105](https://s3.amazonaws.com/elevation-tiles-prod/skadi/N27/N27E105.hgt.gz)、[N27E106](https://s3.amazonaws.com/elevation-tiles-prod/skadi/N27/N27E106.hgt.gz)、[N28E105](https://s3.amazonaws.com/elevation-tiles-prod/skadi/N28/N28E105.hgt.gz)、[N28E106](https://s3.amazonaws.com/elevation-tiles-prod/skadi/N28/N28E106.hgt.gz) 四块各为 3601 × 3601 个采样点。去除重复边界，取 5 × 5 格均值并取整到米。保存 1081 × 865 个格点，间距 5 角秒，西北样点为东经 105.4125°、北纬 28.725°，坐标系 WGS 84。
- 水面署名为 **Source: EC JRC/Google**。[Global Surface Water](https://global-surface-water.appspot.com/download) 采用 [v1.4 的 1984 至 2021 年 occurrence 数据](https://storage.googleapis.com/global-surface-water/downloads2021/occurrence/occurrence_100E_30Nv1_4_2021.tif)，输入文件名 occurrence.tif。取本地网格覆盖范围内的最大有效频率，达到 50% 即标 1，未标出或无数据为 0。蓝色可能显宽或断开。参见 Jean-François Pekel, Andrew Cottam, Noel Gorelick, Alan S. Belward, [High-resolution mapping of global surface water and its long-term changes](https://doi.org/10.1038/nature20584), Nature 540, 418–422 (2016)。
- 地名来自 [GeoNames](https://www.geonames.org/export/) 的 [CN.zip](https://download.geonames.org/export/dump/CN.zip)，按其 readme.txt 中的 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 署名。抽取元厚、土城、太平、茅台、二郎、九溪口六处聚落的编号、名称、经纬度、变更日期，另加与文献地名的关联说明。地名链接指向各自记录。GeoJSON 只含所选版本涉及的点，按渡次保留重复项。
- 镜头和分镜校验采用 [MapStage 源文件](https://github.com/hopechen067/MapStage/blob/de55c81d1aa3f2ada429a1c3d5eb920a74e4c36a/mapstage/tuner/assets/mapstage-story.js) 的部分函数，Copyright (c) 2026 MapStage contributors，[MIT 许可](https://github.com/hopechen067/MapStage/blob/de55c81d1aa3f2ada429a1c3d5eb920a74e4c36a/LICENSE)。保留原许可全文于 app/vendor/mapstage-story-core.js。只提取纯函数并添加浏览器与 Node 封装，省略上游绘图、联网及可选矢量底图模块。分镜使用数字镜头参数，未指定上游底图。时间线由 [OpenTimelineIO](https://github.com/AcademySoftwareFoundation/OpenTimelineIO) 写出，视频用 FFmpeg 编码，未分发两者的程序。

四个局部取景区采用同批 HGT 与水面栅格，按现代地名各裁取 601 × 601 个 1 角秒采样点。跟拍地形每隔 2 格取网格顶点，原比例显示高度。各水面样本按像元中心分格，频率至少 50% 才着色，未填补间断。使用 tools/build-river-focus.py 复建。取景区与出现在画面中的人物位置都不标定历史渡口，详见创作者与工具对照手册。

重建说明见工坊仓库的 PROJECT_STATE.md。数据文件保存输入文件的 SHA-256。上游会变，尤其是每日更新的地名包。对照时先核对文件指纹。

## 2026-12-15　十七语种版

追加的 19 份 OCR 数据取自 [Tesseract tessdata_fast 固定版本](https://github.com/tesseract-ocr/tessdata_fast/tree/87416418657359cb625c412a48b6e1d6d41c29bd)。原数据仅作压缩和本机 JS 封装，未重新训练。[清单](app/vendor/OCR-SCRIPT-SOURCES.json)列有原文件网址、SHA-256 和包内位置，附 [Apache 2.0 许可](app/vendor/OCR-SCRIPT-LICENSE.txt)。

新增 Amiri、Noto Nastaliq Urdu、GFS Didot、GFS Neohellenic Italic 和五份经裁剪及改名的中韩文字体，来自 Ma Shan Zheng、Zhi Mang Xing、LXGW WenKai TC、Nanum Pen Script、Gowun Batang。子集仅面向字表中的示范字符。原名、修改、来源和 SIL OFL 声明见[字体许可](app/vendor/glyph-licenses.txt)。独立字表内也保留许可与字形资料出处。字体仅为比形示意。

试读样册的短句和版面为自编练习。样册和脚本封装是相同的 .florian 数据，均不包含用于另行核验的历史行图和参考转写。


## 19 世纪德语词序模型

[Berlin-Brandenburgische Akademie der Wissenschaften，Deutsches Textarchiv](https://www.bbaw.de/forschung/deutsches-textarchiv) 的 [Kernkorpus 2020-07-20](https://www.deutschestextarchiv.de/media/download/dta_kernkorpus_2020-07-20.zip)。随包的 app/vendor/dta19.js 是本项目从上述 TEI 文本提取的词序统计，按 [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) 提供，许可与程序代码分开。来源文件标识见数据中 docs 数组，每项可在 https://www.deutschestextarchiv.de/ 后接对应标识查阅。

按 tools/dta19-docs.txt 收录的 682 个公开文献标识取 1800 至 1899 年的文本，核对许可字段和原始顺序，不含工作项目资料。tools/build-dta19.py 提供归档校验、过滤、转小写、长 s 归一、断行处理和计数步骤。保留 32,767 个高频词，二词搭配至少 10 次，三词搭配限前 4,095 词且至少 8 次。程序按截断后的频数插值回退。断行与注释清理可能残留噪声，数据统计不代表校勘结论。

另附 app/vendor/dta19-forms.js，使用同一批 DTA 文件生成，许可同为 CC BY-SA 4.0。文件标识、来源和授权与上述模型相同。使用 tools/build-dta19-forms.py 和已校验的原归档可重建，共增加 334,995 个至少四个字母、在至少两份文本出现过且不在高频表中的词形。每份文本中重复出现只计一次，未附原文。此表仅表明历史用例，不提供句法或正误标注。

## 04 兵棋推演 · 索姆河战役

[逐条书目与定位](示例/索姆河1916/记录与出处.csv)记录原页、图题、转录、书目与外链。[战线时间依据](示例/索姆河1916/图线时间核对.csv)保留图题时刻、交接上限和跨日合图的区分。[逐日查核](示例/索姆河1916/逐日三方补查.html)区分目录与实际取得的图文。研究图线由本项目参照各来源可辨部分转录、对齐。德军团史、法军战史整理及报刊与战时原图分列，不代表各馆审定。

军师日览的番号字位参照 Jean Michel Martin 的 [Carto1418](https://www.carto1418.fr/presentation.php) 及其[资料说明](https://www.carto1418.fr/Sources.html)，可查[逐日编号与出处](示例/索姆河1916/后世概图番号索引.csv)。未收录馆藏 PDF、网页镜像或第三方图版。影片由本项目的文字与矢量地图生成。所列资料的权利由原权利人保留。

### 现代地形参考层

高程来自法国 IGN 的 [BD ALTI®](https://www.data.gouv.fr/datasets/bd-alti-r-1)，按 [Licence Ouverte 2.0](https://www.etalab.gouv.fr/licence-ouverte-open-licence/) 使用。2026-12-16 取得的原始数据包为 Lambert-93 / IGN69，25 米 ASC 网格。版次与目录如下。

| 地区 | IGN 数据包 |
| --- | --- |
| Somme | [D080 · 2020-09-04](https://data.geopf.fr/telechargement/resource/BDALTI/BDALTIV2_2-0_25M_ASC_LAMB93-IGN69_D080_2020-09-04) |
| Pas-de-Calais | [D062 · 2021-09-20](https://data.geopf.fr/telechargement/resource/BDALTI/BDALTIV2_2-0_25M_ASC_LAMB93-IGN69_D062_2021-09-20) |
| Aisne | [D002 · 2020-09-04](https://data.geopf.fr/telechargement/resource/BDALTI/BDALTIV2_2-0_25M_ASC_LAMB93-IGN69_D002_2020-09-04) |
| Nord | [D059 · 2021-09-20](https://data.geopf.fr/telechargement/resource/BDALTI/BDALTIV2_2-0_25M_ASC_LAMB93-IGN69_D059_2021-09-20) |

[重建脚本](tools/build-somme-relief.py)记录 55 组地名及法国政府[行政区划接口](https://geo.api.gouv.fr/decoupage-administratif/communes)市政厅坐标（2026-12-16，80 和 62 两省）。按 IGN [Lambert-93 投影参数](https://geodesie.ign.fr/files/geodesie/2024-11/representations-planes_v3-0.pdf#page=26)变换后，对齐 R44 图面。首轮仿射拟合位置差超过 1 千米的莫库尔和方丹莱卡皮不参与再拟合。筛选后 53 点逐一留出，位置差均方根约 213 米，最大约 585 米。这是地名匹配误差的内部检查，未独立验证战线和高程精度。

将 5 × 5 个高程样点求均值、平滑，再以双线性插值重采样到图面网格，间距约 148 米。高程取整到米，缺值保留为透明。底色和 20 米等高线均由此网格生成。现代地形只供对照，未更改 1916 年图上水系、战线和番号位置。
