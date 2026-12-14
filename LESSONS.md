# 在个人版继续开发

初版练习用指定版本的教学包。使用版现有功能请勿重复实现。先确认需求，保留用户已有资料与版本。

1. app/reader.js、ocr.js 和 alphabet.js 分别负责校勘、图像识别和字形对照。可练习把两页跨页提示扩展到更多语言，并验证原件不变。
2. app/shelf.js 查找证据，app/common.js 校验来源，app/project.js 管理便携文件。可练习给对读结果加书签。范围改变时不得显示越界证据。
3. app/history.js 保存多来源资料，app/formation.js 处理相对阵位和背景，app/atlas.js 控制地图。地形使用 terrain.js 与 relief-gl.js，虚构生成在 designer.js。可练习按年代显示附有来源的建筑，不要补缺失的起止时间。
4. app/assist.js 只在本机智能版预览并发出经确认的模型请求。tools/assistant.cjs 是本机服务。不得自动使用 API、切换付费渠道或收集个人原件。
5. 调整启动文件或依赖时，同时检查直接双击、断网、窄屏和本机服务。对照项目状态记录测试过和未测的部分。
