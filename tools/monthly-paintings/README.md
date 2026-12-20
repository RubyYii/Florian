# 月令图对读与 VULCA 试测

这里提供两套可独立运行的样例。工坊的「图文互证」可打开生成的 `.fedit` 项目。两套画分别按馆藏著录标识，郎世宁的归属保留待考。合看用于并排比较独立画幅，不能据此判断原作接缝。题名、导读与试验旁注放在校记中，原文和译文留空。

本例沿用 [VULCA 论文](https://aclanthology.org/2025.findings-emnlp.103v2.pdf) 中的月令图与观察视角问题。试测另选了图版、问题和模型，未逐幅核定原论文输入，不能用来复现论文分数。核对键和图框未经独立专家标注。

## 互动展页

[下载公开体验版](https://github.com/RubyYii/Florian/raw/refs/heads/feature/illustrated-spreads-20261218/tools/monthly-paintings/exhibit/index.html) 或直接在本地打开 [exhibit/index.html](exhibit/index.html)。文件已内嵌两幅局部与两张定位缩图。先在四月图中选择人物所处的位置，再切换匹配和错配的旁注。三月图关注的是檐下窗框。左、右方向键换图，数字键 1 至 3 选择，回车核对。

图版包括 [清畫院畫十二月月令圖三月　軸](https://digitalarchive.npm.gov.tw/Collection/Detail/6740?dep=P) 和 [四月　軸](https://digitalarchive.npm.gov.tw/Collection/Detail/6741?dep=P)，國立故宮博物院，臺北，[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) @ www.npm.gov.tw。文件取自[来源清单](pilot/材料/来源.json)中 T03 和 T04 的维基共享资源图版，经局部裁取、缩小及补边。页面内保留了出处。公开页使用预设的观察题和参考判断，未嵌入研究原图、模型回答或试测结果。

[完整展页源码](exhibit/)包括网页模板、样式、交互、组装脚本和浏览器测试。完成下方两套材料准备后，按文末说明构建。无需构建即可使用公开页。

## 准备

在本目录运行命令。实测环境为 Node.js 24、Python 3.12、Pillow 13、sharp。浏览器检查另需 Playwright 和 Chrome。请保持 Python 断言开启。可在独立环境安装依赖。

```sh
python -m pip install Pillow
npm install --no-save --package-lock=false sharp playwright
```

仓库不包含图版、回答或已嵌入图像的成品。按清单所列来源及使用条件准备本地文件。两组工具启动时均核对 SHA-256。若来源换版，先核对图像与坐标。每次新试验请使用独立工作副本，避免混入旧记录。

## 北京故宫十二轴

按[图源记录](guide/制作与核验/图源记录.json)的 `catalogue` 顺序，将 `imageURL` 所对应文件存为 `guide/图源/01-sg.jpg` 至 `12-sg.jpg`。清单中的相关系数来自此前的目录缩图比对，只用于排查月序。可选的 `目录预览比对.cjs` 在 `guide` 目录运行，使用 curl.exe 联网取缩图。以下命令均可离线执行。

```sh
node guide/制作与核验/制作.cjs
python guide/论文对读/复算图块.py
python guide/论文对读/覆盖复核.py
node guide/制作与核验/导读实测.cjs
node guide/制作与核验/工坊实开.cjs
```

运行后打开 `guide/打开十二月对读.html`，或在「史料校译」中打开 `guide/雍正十二月行乐图·十二轴对读.fedit`。应有 24 个局部、6 组合看。两份覆盖 CSV 比较公开循环、等量重排和末端补窗。局部完整落在某个窗口中，只说明几何覆盖，识别效果还需另测。

## 两馆五轴

按[来源清单](pilot/材料/来源.json)的 `file` 准备 `pilot/原图/` 下的 B02.jpg、B03.jpg、B04.jpg、T03.jpg、T04.jpg。前三个可直接复制十二轴图版中的二至四月并改名。后两个是台北本的三月、四月。以下步骤只生成题本和项目，模拟检查缺图、错图等情况，无需模型。

```sh
python pilot/脚本/月令试测.py --prepare
python pilot/脚本/追加.py --prepare
python pilot/脚本/识图前检查.py
node pilot/脚本/制作工坊项目.cjs
node pilot/脚本/实开工坊.cjs
```

工坊项目 `pilot/两馆月令图·五轴对照.fedit` 应有 6 个局部、3 组合看。识图前检查使用模拟发送函数，预期 6 次放行、42 次拦截。试验中的无图对照有意保留。

### 可选的本机推理

仅在已安装 Ollama 且本机已备好 `qwen3-vl:4b-instruct` 和 `gemma3:4b` 时运行。自定义模型目录请设置 `OLLAMA_MODELS`。脚本在环回地址启动临时服务，使用 CPU，关闭云服务，不下载模型。去掉 `--prepare` 后，两轮最多发出 48 和 72 次本地请求。可创建 `pilot/核验/暂停.flag` 在两次请求间暂停，移走标记后重跑相应脚本续做。

```sh
python pilot/脚本/月令试测.py
python pilot/脚本/追加.py
python pilot/脚本/核验整理.py
node pilot/脚本/生成对照页.cjs
node pilot/脚本/离线实开.cjs
```

核验检查脚本与图像摘要、题本、模型版本和记录完整性。通过后查看 `pilot/记录/逐条复核.csv` 与 `pilot/打开两馆对照.html`。选择题按条件分别统计，短评单列。页面按实际回答计算变化，可点题号查看原答。若另备 `pilot/记录/短评逐条初核.json`，按模型名、题号两层键保存每条短评的四个字符串，依次为可回看的原句、待核原句、理由、建议改写。没有初核时仅展示原答。

六个局部重复用于多个条件。统计只能帮助定位这些图上的差异。短评需回到送入模型的画面逐句核对，试测数据不代表古画识别总体准确率。

## 从源码组装展页

在当前目录执行。公开页仅需要完成两馆题本的两个准备步骤，按固定的四个 SHA-256 校验缩图。使用不同版本的图像处理库可能产生不同的 JPEG 字节。遇到不一致时先核对图源和选区，保留已发布的版本。

~~~sh
node exhibit/公开页.cjs
node exhibit/公开页实测.cjs chrome
~~~

完整研究版还需要十二轴导读、完整两轮试测记录、核验结果和与短评原句逐条相符的初核文件。准备好后运行下列命令。两个目录参数可换成已有的导读和试测目录。

~~~sh
node exhibit/组装.cjs guide pilot
node exhibit/浏览器.cjs chrome
~~~

生成的研究页位于本机的 `exhibit/local/月令图·互动展.html`。内含十二轴画廊、两馆局部、模型实测回答及短评初核。该目录及所有截图、原始记录均由 Git 忽略。请勿用本机成品替换公开入口。试测档案只回放历史记录，页面不调用模型。
