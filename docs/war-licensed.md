# 兵棋推演 · 本机授权检索

在工坊目录用 Node.js 22 或更新版启动本机服务，进入「04 兵棋推演」。授权接口只在本机服务中可用。在线版和直接双击 HTML 的离线版无法读取本机密钥。按需配置一个来源即可，其余来源仍可从原站查询。

| 来源 | 仅在本机设置的环境变量 | 检索范围 |
| --- | --- | --- |
| [Google Books](https://developers.google.com/books/docs/v1/using) | `FLORIAN_GOOGLE_BOOKS_API_KEY` | 已启用 Books API 的密钥。按词检索图书书目，书名链接到 Google Books。 |
| [Web of Science Starter](https://developer.clarivate.com/apis/wos-starter) | `FLORIAN_WOS_API_KEY` | 按主题检索核心合集的论文题录。可用额度取决于许可方案。 |
| [Journal Citation Reports](https://developer.clarivate.com/apis/wos-journal) | `FLORIAN_JCR_API_KEY` | 需额外的 Journals API 授权。用刊名、ISSN 或出版社查询，至少三个字符。返回刊名和期刊标识，分区和指标请按年份到 JCR 核对。 |
| [英国国家档案馆 Discovery](https://www.nationalarchives.gov.uk/terms-and-conditions/discovery-for-developers-about-the-application-programming-interface-api/) | `FLORIAN_TNA_IP_APPROVED` | 按该馆说明申请 IP 访问，获准后才将此变量设为 `yes`。检索档案描述和题名，注意区分实际保管机构。只即时查看，勿缓存或保存接口返回的内容。 |
| [美国国家档案馆 NARA](https://www.archives.gov/research/catalog/help/api) | `FLORIAN_NARA_API_KEY` | 使用 Catalog API 密钥获取目录元数据，按 NAID 返回原站核对档案和图像。 |

## 在 Windows 中临时启用

在项目文件夹新开 PowerShell 窗口。以 Web of Science 为例，以下命令提示输入密钥时不会显示输入内容。查其他平台时只替换变量名。密钥保存在当前进程的环境中，请在可信的个人设备上使用，不要写入项目文件、命令历史或聊天记录。

```powershell
$secret = Read-Host '请输入本人的 Web of Science Starter API 密钥' -AsSecureString
$env:FLORIAN_WOS_API_KEY = [System.Net.NetworkCredential]::new('', $secret).Password
try {
    node.exe tools/assistant.cjs
} finally {
    $env:FLORIAN_WOS_API_KEY = $null
    $secret.Dispose()
}
```

若只使用已获授权的英国档案馆接口，在新窗口中运行以下命令。

```powershell
$env:FLORIAN_TNA_IP_APPROVED = 'yes'
try {
    node.exe tools/assistant.cjs
} finally {
    $env:FLORIAN_TNA_IP_APPROVED = $null
}
```

确认检索前核对要发给各站的关键词。关键词可能被原站记录，避免输入未公开的摘录或个人信息。关闭该 PowerShell 窗口即可结束服务。不要分享本机服务地址。

单次检索只发一个来源、一个查询，最多显示五条。未配置授权时本机服务会直接拒绝。超过 12 秒或 512 KiB 的响应会停止处理，不会自动重试。授权、网络或格式失败不能解释为无相关史料。经机构登录能阅读全文，也未必有相应 API 的调用权限。并行运行其他软件时请按各平台规则合计调用额度。

## 接口与验证范围

Google Books 使用[请求头识别](https://docs.cloud.google.com/docs/authentication/api-keys-use)和[书目展示规则](https://developers.google.com/books/branding)。Clarivate 分别按 [Starter](https://developer.clarivate.com/apis/wos-starter/swagger) 和 [Journals](https://developer.clarivate.com/apis/wos-journal/swagger) 的接口规范映射。档案接口参照 [Discovery 字段说明](https://discovery.nationalarchives.gov.uk/API/Help/Api/GET-search-v1-records)和 [NARA 查询示例](https://www.archives.gov/research/catalog/help/api-getting-started)。

在项目目录执行 `node --test tests/war-licensed.cjs` 可用模拟数据离线检查五个来源的请求地址、字段映射、授权拒绝和异常处理。测试不读取你的密钥，不消耗真实额度。各机构实际授予的权限和返回的题录仍需在授权环境中验证。
