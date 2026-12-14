# 离线组件与资料

这些依赖已经随下载包分发。终端使用者无需运行构建命令。

| 组件 | 用途与改动 | 许可 |
| --- | --- | --- |
| [Mozilla PDF.js 5.6.205](https://mozilla.github.io/pdf.js/) | 文字层和页面渲染，两个模块按字符串离线加载 | [Apache 2.0](app/vendor/PDFJS-LICENSE.txt) |
| [pdf-lib 1.17.1](https://pdf-lib.js.org/) | 将扫描图按顺序装入 PDF，使用发行版 | [MIT](app/vendor/PDF-LIB-LICENSE.md) |
| [Three.js r187](https://threejs.org/) | 本地打包 WebGL 2 网格、相机和光照模块 | [MIT](app/vendor/THREE-LICENSE.txt) |
| [Tesseract.js](https://github.com/naptha/tesseract.js) 与 [tesseract.js-core](https://github.com/naptha/tesseract.js-core) 7.0.0 | 离线拼装浏览器 worker 和 SIMD LSTM 核心。2026-12-14 修正 worker 在初始化内嵌语言时使用 code 字段获取语言名，避免把 data 字节串当路径 | [Apache 2.0 及随附声明](app/vendor/OCR-LICENSE.txt) |
| [Tesseract 语言数据](https://github.com/tesseract-ocr/tessdata_fast) | 常规语言及 frk 使用 @tesseract.js-data 各语种包的 4.0.0_best_int。另有 tessdata_fast/script 下的 Fraktur、Cyrillic、Japanese 模型和 [tessdata_best 的 deu_latf](https://github.com/tesseract-ocr/tessdata_best/blob/main/deu_latf.traineddata)。只做 gzip 与 base64 封装，无再训练 | [Apache 2.0](app/vendor/OCR-LICENSE.txt) |
| [UnifrakturMaguntia](https://fontsource.org/fonts/unifrakturmaguntia) | 开放字体用于示意字形，非原始史料图像 | [OFL 1.1](app/vendor/FONT-LICENSE.txt) |

德文参考资料由 BBF / DIPF 和 OCR-D 提供。应用中的字母示意由开放字体实时排印。各语言资料、历史版本和背景条目旁保留相应机构或原文链接。示例汇编仅为查读线索。维基百科检索只在用户确认后发出，选用条目时应保留作者、版本和[适用许可](https://foundation.wikimedia.org/wiki/Policy:Terms_of_Use)信息。工具未预先捆绑百科正文。
