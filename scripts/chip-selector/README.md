# 维护 Wiki 芯片选型工具

本目录以思澈中英文选型工具 v2.8 为基础。Wiki 版从 [catalog.json](catalog.json)、页面模板、样式和 `modules/` 生成中英文共用的[单文件页面](../../source/_static/芯片选型对比.html)。构建不读取桌面工作簿。页面可离线筛选和对比，打开官方资料需要联网。

Wiki 左侧导航的[中文工具页](../../source/zh_CN/silicon/chip-selector.md)和[英文工具页](../../source/en/silicon/chip-selector.md)内嵌同一文件。页面右上角可打开独立版。

## 在管理工作台更新料号

双击仓库根目录的 `启动Wiki管理.bat`，选择顶部的「芯片选型管理」。新增和复制默认仅在本机工作台保存。核对现行规格书订购表后，选择「公开 · 规格书订购表」并预览变更。确认保存会更新公开目录、单文件工具及两份指南中受影响的型号列。只有工作台数据发生变化时，公开文件保持原样。保存不会提交或发布。

`manage.cjs` 在内存中生成预览。`settings.cjs` 校验筛选条件、料号匹配、自定义系列参数、外设分组和数量，`extra.cjs` 校验系列、扩展参数、展示与资料设置。`series.cjs` 负责整个系列的新增与移除，保留中英文历史指南。`guides.cjs` 继续核对关联系列的表格。[工作台操作说明](../../AI-Doc/WikiAdmin/使用说明.md)列出了各配置页的用途。私有料号和备份保留在本机，公开构建只读取本目录的源文件。

系列的 `i2sMode` 记录时钟角色，`i2sTdm` 记录时分复用能力，`i2sFormat` 记录收发和位宽。`i2cAutoTask` 表示 I²C 自动任务。功能仅在手册或规格书明确说明支持时填 `true`，其余填 `false`。57 系列用户手册的 I²C「自动任务」和 I²S「功能描述」分别说明一次读写和时钟来源，两种供电版本的规格书在 I²S 主要特性中单列 TDM。

## 手工维护系列与资料

1. 在[产品资料汇总](https://wiki.sifli.com/docs/product-index.html)核对各系列现行的芯片规格书和用户手册。中英文指南按系列横向列出主推型号。工作台只更新相应型号的变更项，保留指南独有的型号、编号规则和对比图。选型工具和导出按系列和资料类型引用，不写资料编号、修订版本、页码或表号。`catalog.json` 中的 `docSection` 指向对应语言的系列章节。仅在章节地址变化时更新此字段。不要以 `AI-Doc` 中的本地副本作为芯片规格依据。
2. 在 `orderingParts` 按完整料号填写。存储以 Mbit 计，SRAM 以 KB 计。料号的 `peripheralCounts` 和 `display` 优先于系列值。手册或规格书没有列出的外设数量填 0。料号没有单独配置时沿用系列值，显式填 0 或旧数据中的 `null` 均按 0 处理。公开 `catalog.json` 只保留可对外展示的订购表料号。`slots` 按手册的合封接口顺序填写类型和 MB 数，空位的类型留空、容量填 0。总容量应与每个接口之和一致。
3. 同步[中文指南](../../source/zh_CN/silicon/芯片型号指南.md)、[英文指南](../../source/en/silicon/芯片型号指南.md)及相关测试预期。新增显示文本时更新 `modules/locales.js`。
4. 在仓库根目录用 Node.js 运行下列命令。前三条命令只用 Node.js 内置模块。浏览器测试另需可用的 Playwright 和 Microsoft Edge，管理端浏览器测试还会调用 Python 的临时工作台副本。

```sh
node scripts/chip-selector/build.cjs
node scripts/chip-selector/build.cjs --check
node --test scripts/chip-selector/catalog-test.cjs scripts/chip-selector/manage-test.cjs scripts/chip-selector/settings-test.cjs scripts/chip-selector/series-test.cjs
node scripts/chip-selector/browser-test.cjs
node scripts/chip-selector/admin-browser-test.cjs
node scripts/chip-selector/series-browser-test.cjs
```

## 资料核对

完整料号、内存和封装依据各系列芯片规格书中的订购表。蓝牙版本和接口速率依据系列芯片规格书，接口模式和方向结合系列用户手册核对。双模系列标注 6.3，SF32LB55x 标注 BLE 5.2，并按子型号区分外设数量。对于 SF32LB52 和 SF32LB57，分别核对锂电池供电与稳压供电系列。供货情况、板级引脚复用和协议栈功能须另行确认。

外设分组、筛选选项和详情条目由 `catalog.json` 中的 `settings` 和 `peripherals` 定义。`presentation` 控制默认视图、列表列和详情区块。USB 筛选先满足 HS 数量要求，剩余的 HS 控制器也可满足 FS 需求。58x 只有一路 HS，单独筛选一路 FS 时可匹配，FS 和 HS 各要求一路时无法匹配。详情、对比和导出按每路控制器的最高速率计数。依据 SF32LB55x 系列用户手册，55x 仅支持设备模式。

筛选和对比交互参考 [Espressif Product Selector](https://products.espressif.com/en/product-selector) 和 [Telink 产品选型](https://products.telink-semi.cn/#/)。芯片参数来自思澈资料。
