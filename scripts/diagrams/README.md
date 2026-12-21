# SiFli 产品系统框图

在仓库根目录使用 Node.js 18 或更新版本，不需要安装项目依赖。

```sh
node scripts/diagrams/generate.mjs
node scripts/diagrams/generate.mjs --check
```

第一条命令生成 `source/{zh_CN,en}/diagrams/` 中的 SVG 和单文件离线预览 `AI-Doc/系统框图/SiFli-系统框图.html`。第二条命令只校验数据结构和 SVG 是否一致。Wiki 仅在各型号指南中引用 SVG，离线图集保存在站点目录之外。

## 资料和维护

- `boards52.mjs` 和 `boards56-58.mjs` 依据 `source/zh_CN/board/` 各产品使用指南、管脚表和供电说明。左右各五项，每项依次写图标、外设名、补充信息、接口名和方向。方向相对主控定义，`in` 输入，`out` 输出，`both` 双向。三段电源默认依次串联，`fork` 表示第一项分别供给第二、第三项，`merge` 表示第一、第二项汇入第三项。
- `chips.mjs` 依据 [Wiki 产品资料索引](../../source/zh_CN/docs/product-index.rst) 中各型号的规格书。先核对图 0-1 和第 1 章的子系统划分，再从产品特性、电气特性及订购表核对接口数量、功耗和存储选项。每张图右下角标注所用规格书版本。
- MCU 上方按 HPSYS 和 LPSYS 分组。蓝牙控制器与 PHY 仅连接低功耗核。连线表示功能关系，实际总线访问权限以规格书为准。下方按整颗芯片统计存储、外围接口、定时器、模拟外设、音频和电源管理。SF32LB57 的两个性能核共用 512 KB SRAM，SF32LB58 的两个性能核分别列出容量。
- SF32LB52 系列的蓝牙版本采用 DS5201-EN V2.5.7 和 DS5202-EN V0.2.7 的修订值 6.3。SF32LB55x 的 1312 KB SRAM 和 96 KB 专用 TCM 分列，USB 模式采用 DS5501 的 USB 章节。SF32LB57X 稳压版的接收峰值电流按 DS5702 产品特性取 3.0 mA @ 3.3 V。
- `modules.mjs` 依据模组型号指南、配套开发板和[官网模组页](https://www.sifli.com/zh/products/modules)。虚线内是主控、模组内部器件或引出端，框外是四组对外接口。SF32LB57-MOD-WD 采用 57-DevKit-LCD 的模组说明。
- `generate.mjs` 另收录 [SF32LB57-DevKit-EPD](https://www.sifli.com/zh/products/devkits/sf32lb57-devkit-epd) 与 [SF30147](https://www.sifli.com/zh/products/chips/sf30147)。物料或接口跨版本有差异时，保留共通功能或标明示例配置。
- `render.mjs` 和 `icons.mjs` 统一布局、配色和图标。MCU 画布为 1280 × 1228，开发板、模组和电源管理芯片为 1280 × 800。深蓝表示主控，青绿表示低功耗子系统，橙色表示供电。中文和英文用 `中文|English` 表示，同名字段只写一次。

新增型号时使用唯一的小写文件名。电源版本用 `-bat`、`-ext` 区分，以免在 Windows 上发生大小写冲突。生成图集后，在对应的使用指南或型号指南中加入相对路径图片引用，再构建两种语言的 Wiki。请在预览中检查中英文长文本、引脚复用和电源方向。
