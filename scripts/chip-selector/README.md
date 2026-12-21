# 维护 Wiki 芯片选型工具

本目录以思澈中英文选型工具 v2.8 为基础。Wiki 版从 [catalog.json](catalog.json)、页面模板、样式和 `modules/` 生成中英文共用的[单文件页面](../../source/_static/芯片选型对比.html)。构建不读取桌面工作簿。页面可离线筛选和对比，打开官方资料需要联网。

Wiki 左侧导航的[中文工具页](../../source/zh_CN/silicon/chip-selector.md)和[英文工具页](../../source/en/silicon/chip-selector.md)内嵌同一文件。页面右上角可打开独立版。

## 在管理工作台更新料号

双击仓库根目录的 `启动Wiki管理.bat`，选择顶部的「芯片选型管理」。新增和复制默认仅在本机工作台保存。核对现行规格书订购表后，选择「公开 · 规格书订购表」并预览变更。确认保存会更新公开目录、单文件工具及两份指南中受影响的表格行。只有工作台数据发生变化时，公开文件保持原样。保存不会提交或发布。

`manage.cjs` 负责校验单个料号并在内存中生成预览，`guides.cjs` 核对两种语言的表格。管理服务和内部数据由本机单独保管，公开构建只读取本目录的源文件。

## 手工维护系列与资料

1. 从[思澈官网](https://www.sifli.com/zh/products/chips/guide)和[官方资料汇总](https://wiki.sifli.com/docs/product-index.html)打开现行规格书，核对对应系列、语言、修订日期和订购表。不要用 `AI-Doc` 目录中的本地副本作为芯片规格依据。更新 `catalog.json` 的 `datasheet`、`interfacePages`、`resources` 和对应数据。`page` 为印刷页码，`pdfPage` 和 `interfacePages` 按 PDF 文件从 1 开始计数。
2. 在 `orderingParts` 按完整料号填写。存储以 Mbit 计，SRAM 以 KB 计。料号的 `peripheralCounts` 和 `display` 优先于系列值。未确认的外设数量用 `null`，有依据确认不存在时填 0。公开 `catalog.json` 只保留可对外展示的订购表料号。`slots` 按手册的合封接口顺序填写类型和 MB 数，空位的类型留空、容量填 0。总容量应与每个接口之和一致。
3. 同步[中文指南](../../source/zh_CN/silicon/芯片型号指南.md)、[英文指南](../../source/en/silicon/芯片型号指南.md)及相关测试预期。新增显示文本时更新 `modules/locales.js`。
4. 在仓库根目录用 Node.js 运行下列命令，将源文件和生成页面一起提交。前三条命令只用 Node.js 内置模块。浏览器测试另需可用的 Playwright 和 Microsoft Edge。

```sh
node scripts/chip-selector/build.cjs
node scripts/chip-selector/build.cjs --check
node --test scripts/chip-selector/catalog-test.cjs scripts/chip-selector/manage-test.cjs
node scripts/chip-selector/browser-test.cjs
```

## 资料核对

订购表及接口章节的页码随版本变化。工具的「数据与口径」和料号详情提供对应链接。52x/X 的蓝牙版本采用英文 DS5201 V2.5.7、DS5202 V0.2.7 的修订记录。双模系列标注 6.3，55x 按 DS5501 标注 BLE 5.2，并按表 0-1 区分各子型号。57x/X 分别核对 DS5701 和 DS5702 的表 4-1、表 6-1 以及 I²C 和 I²S 章节。供货情况、板级引脚复用和协议栈功能须另行确认。

外设分组由 `modules/config.js` 的 `peripheralGroups` 定义。FS USB 和 HS USB 按控制器最高速率分别计数，58x 兼容 FS。55x 仅支持设备模式，见 UM5501 第 7.5 节。各系列的 USB、SPI、UART 和 SDMMC 速率资料见 `usbPage`、`ratePage` 和 `manual`。接口分组、料号详情、导出和对比应使用相同的料号级数据。

筛选和对比交互参考 [Espressif Product Selector](https://products.espressif.com/en/product-selector) 和 [Telink 产品选型](https://products.telink-semi.cn/#/)。芯片参数来自思澈资料。
