# 兵棋推演的图书、百科和学术检索

在「联合检索」输入可公开的检索词，勾选需要的来源，再确认联网。不要把未公开的档案内容放进检索词。各站收到同一组词，程序不自动翻译。查索姆河战役时，可依次试「索姆河战役」「Battle of the Somme」「bataille de la Somme」「Schlacht an der Somme」。一次未命中，只表明所选接口在这次查询中没有返回记录。

## 先看命中类型

| 检索项 | 获得的材料 | 回查方式 |
|---|---|---|
| 中、英、法、德文维基百科 | 条目标题和导言节选，作者为该版贡献者，适用 [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | 链接带修订版本号。打开该版后，按注释查原件。见 [MediaWiki 检索](https://www.mediawiki.org/wiki/API:Search)和[导言接口](https://www.mediawiki.org/wiki/Extension:TextExtracts)。 |
| [Open Library](https://openlibrary.org/dev/docs/api/search) | 作品书目和首版年 | 查清实际使用的版次和印页。 |
| [Internet Archive](https://archive.org/advancedsearch.php) | 按完整词组检索文本馆藏目录 | 核实馆藏号与影印本。原件可见性取决于馆藏的访问条件。 |
| [HAL 法国开放学术库](https://api.archives-ouvertes.fr/docs/search) | 按完整词组查存档，返回类型和可确认的版本号 | 区分会议材料、稿件与正式出版物。 |
| [DOAJ](https://doaj.org/api/v4/docs) | 按完整词组查开放获取期刊文章书目 | 由条目进入期刊核对正文，数据许可见 [DOAJ 的说明](https://doaj.org/docs/public-data-dump/)。 |

## 出版平台和 Crossref

「出版机构」使用 [Crossref 书目接口](https://www.crossref.org/documentation/retrieve-metadata/rest-api/)和[查询筛选](https://www.crossref.org/documentation/retrieve-metadata/rest-api/rest-api-filters/)。登记关系可能转移。一家登记机构也能代理其他出版社。每条结果列出该记录的出版者字段，缺失时明确标注。点击标题，可通过 DOI 核对书目、版本及正文权限。每个检索项最多显示五条。查询范围重叠时，同一 DOI 可能在不同组出现，不能当成多份独立证据。

| 显示名称 | 实际筛选范围 |
|---|---|
| Elsevier | [会员 78](https://api.crossref.org/members/78) |
| Wiley | [会员 311](https://api.crossref.org/members/311) |
| Taylor & Francis | [Informa UK 会员 301](https://api.crossref.org/members/301)，含 Routledge |
| Springer | [会员 297](https://api.crossref.org/members/297)，含其他品牌 |
| Oxford Journals Collection | [牛津大学出版社会员 286](https://api.crossref.org/members/286) 的期刊文章。是否收入机构所订[合集](https://academic.oup.com/products-for-institutions/pages/purchase-oxford-journals-collection)还需另查。 |
| SAGE | [会员 179](https://api.crossref.org/members/179) |
| Cambridge | [会员 56](https://api.crossref.org/members/56) |
| De Gruyter | [10.1515](https://api.crossref.org/prefixes/10.1515) 前缀，含合作出版社 |
| Brill | [10.1163](https://api.crossref.org/prefixes/10.1163) 前缀，含变更登记方的记录 |
| JSTOR | [10.2307](https://api.crossref.org/prefixes/10.2307) 前缀，平台检索可另查 [JSTOR](https://www.jstor.org/) |
| Crossref | 不限登记方，便于找上述名单之外的出版社 |

2026 年 12 月 16 日，以「Battle of the Somme」实查，Brill 的旧会员号 50 返回零条，前缀 10.1163 返回的 [一条记录](https://api.crossref.org/works/10.1163/9789004473478_014) 标注出版者为 BRILL，登记会员为 374。因此对 De Gruyter 和 Brill 分开按前缀查询。前缀与会员筛选都不代表某一平台的全部馆藏。

为遵守 [Crossref 公共列表接口限速](https://community.crossref.org/t/refining-rest-api-limits-for-improved-stability-and-reliability/16137)，本页的 Crossref 请求依次发送，间隔至少 1.1 秒。收到 HTTP 429 后，本页暂停向同一服务发起新请求一分钟。网络、授权、限流或返回格式异常时，应查看错误提示并到原站查证。

## 原站与本机授权

[Google Books](https://developers.google.com/books/docs/v1/using) 的公开书目接口也需要标识凭证。网页提供带词搜索，输入 ISBN 可使用[书目直达链接](https://developers.google.com/books/docs/static-links)。[Web of Science](https://developer.clarivate.com/apis/wos-starter) 是文献索引，[JCR](https://developer.clarivate.com/apis/wos-journal) 提供期刊指标，两项权限分别核实。三项的本机接入见[本机授权说明](war-licensed.md)。[ProQuest](https://www.proquest.com/) 提供原站入口，机构收藏范围与登录权限各不相同。网页不收集账户或访问密钥。

## 复核记录

运行 node tests/war-academic.cjs 用自编响应检查来源筛选、版本链接、异常、空结果、取消和限速。附加 --live 才会使用上面的公开检索词联网。实网测试依赖 Playwright 和 Chrome，设置环境变量 EDGE=1 可改用 Edge。

2026 年 12 月 16 日，Chrome 与 Edge 的最终一轮分别通过 19 个公开检索项，每项各返回五条。初测时 Wiley 一度未连通，单独重试和两次完整复测均成功。测试在浏览器内以本地构造的空白文档模拟 GitHub Pages 的来源域名，实际请求各家公开接口，检查未携带 Cookie 和来源页地址。此项只验证适配器和当时的跨域可访问性。原站订阅、授权接口、整站部署及文献内容的历史可信度需分别验证。
