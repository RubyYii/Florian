# 兵棋推演 · 检索档案与馆藏

在工坊「04 兵棋推演」打开「联合检索」，点「档案与馆藏」。可展开来源清单取消不需要的站点，输入公开检索词，再点「确认联网检索」。适配器只向所选接口发送查询，不读取项目、上传原件或下载图像。每个接口最多列出五条。

查询一次 `Somme 1916` 后，可以先看法国国家图书馆的[1916 年 8 月 10 日地图著录](https://catalogue.bnf.fr/ark:/12148/cb437137588)，再按题名和馆藏号找原图。德国联邦档案馆在 DDB 的[档号 BArch RH 61/1762](https://www.deutsche-digitale-bibliothek.de/item/PU7XYQUFSKHFDTXTL7NGR3VQ6YQK4YP7)属于通信卷，题名提到 1916 年，单凭题名不能把该卷当作当日日记。两条均为目录实例。

| 检索项 | 查询范围 | 怎样核对 |
| --- | --- | --- |
| 德国联邦档案馆 | [德国数字图书馆 DDB API 第 2 版](https://pro.deutsche-digitale-bibliothek.de/daten-nutzen/schnittstellen)中由 Bundesarchiv 供稿的记录 | 核对档号、案卷层级与形成时间。另可到 [Invenio](https://invenio.bundesarchiv.de/) 按档号检索。 |
| 法国国家图书馆 | [BnF 总目录 SRU](https://api.bnf.fr/api-sru-catalogue-general) 的 Dublin Core 书目 | 查原图或原书所载日期和版次。目录日期与事件发生日期可能不同。 |
| 法国国家档案馆 | [Garance](https://rdf.archives-nationales.culture.gouv.fr/garance/pages/en/project/) 的人物、机构、地点及概念索引 | 宜单独查 `Somme` 或法文机构名。命中地名不表示该馆保存相应战报，案卷另查[虚拟阅览室](https://www.siv.archives-nationales.culture.gouv.fr/siv/)。 |
| 多国馆藏图录 | Wikimedia Commons 的[文件搜索](https://www.mediawiki.org/wiki/API:Search)和[分类核验](https://www.mediawiki.org/wiki/API:Categories)，限英法德美加澳部分馆藏的来源分类 | 条目链接指向查询时的文件说明页版本。分类由社区维护，回原馆核对原图、图注、档号和授权。 |

检索词按文字与数字分词，标点不会当成接口命令。各站使用的语种和著录方式不同。没有匹配时，可改用当地拼法、旧地名或部队番号。若显示「检索繁忙」或「请求失败」，说明本次没有取得有效结果，不能据此判断档案不存在。

## 查原始日记和各国目录

「原站与授权入口」提供 [英军一战日记 WO 95](https://www.nationalarchives.gov.uk/help-with-your-research/research-guides/british-army-war-diaries-1914-1922/)、[法军一战日记 JMO](https://www.memoiredeshommes.defense.gouv.fr/conflits-operations/premiere-guerre-mondiale/journaux-des-unites-engagees-dans-la-premiere-guerre-mondiale) 和 [澳军一战日记 AWM4](https://www.awm.gov.au/collection/AWM4) 等入口。英国 Discovery、美国 NARA、加拿大图书档案馆的原站链接可带入检索词。其余包括中国全国档案查询利用服务平台、日本亚洲历史资料中心、澳大利亚国家档案馆等，需在原站操作。部分站点要求验证或登录。英国和美国的本机接口另见[授权检索](war-licensed.md)。

「收为线索」经确认后只保存待核记录。「核原件后另录」可填写原文和准确出处。遇到时间、日期或人员统计口径不同，应保留各自的原始写法，不能只凭检索结果修改回放。

## 验证

在已安装 Playwright、Chrome 或 Edge 的测试环境中，从工坊目录运行 `node tests/war-archives.cjs` 可离线检查返回值、出处、取消、错误与请求范围。加 `--edge` 使用 Edge，加 `--live` 才会用上述公开检索词查询四个接口。实网测试在独立页面运行，各站结果和服务状态会变化，不能替代发布后的工坊联调。
