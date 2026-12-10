# SF32LB58x 硬件自检指南

:::{attention}
本文档用于SF32LB58x系列芯片的硬件设计自检。在完成硬件设计后，请参照本文档逐项检查，确保硬件设计符合规范要求。
阅读前请确保已完成：
[硬件设计指南](/hardware/SF32LB58x-HW-Application)&nbsp;&nbsp;
[硬件设计自检查列表](<https://downloads.sifli.com/hardware/files/documentation/SF32LB58x%20Schematic%26PCB%20checklist_V1.0_20260121.xlsx>)
:::

## 一、基本介绍

本文档为 SF32LB58x 系列芯片的硬件自检指南，适用于 BGA256 封装的芯片。

本文档面向已经完成打样并返板的 SF32LB58x 硬件。重点不是再检查设计方案，而是通过实测点位、示波器、万用表和串口，确认板子在上电、下载、通信和使用过程中是否具备稳定工作能力。先经基本检查，再通过异常 FAQ 定位问题。

:::{important}
**供电前须确认供电方式：**

- **主电源**：通过 PVDD1/PVDD2 引脚接入 1.71V ~ 3.6V 外部电源
- **片内无充电管理模块**：需要外置充电管理芯片（如 SF30147C PMIC），并注意涓流电流是否足够
- **锂电池电压检测**：通过 GPADC 引脚检测 VBAT 电压，需要电阻分压
- **双路 BUCK**：BGA256 封装支持 BUCK1/BUCK2 两路输出，需外接两个 4.7μH 电感
  :::

### 1.建议工具

- 万用表：用于测量供电电压、测试点电压和短路情况
- 示波器：用于观察时钟波形、纹波和上电瞬态
- USB 数据线、串口工具
- 备用电源、可替换电池或充电器

### 2.测试条件

- 板子上电前先确认无明显短路、无反接、无焊接飞边或桥接
- 测试前先确认测试点是否已经留出并可访问
- 先做静态测量，再做动态上电和通信测试

### 3. 上电前检查

先进行目测和简单电气检查，避免在上电后再去追查明显问题。

- 检查关键器件是否缺件、反装、虚焊或明显短路
- 确认电源输入接口、充电口和电池接口方向正确
- 确认关键测试点（PVDD1、PVDD2、BUCK1_LX、BUCK1_FB、BUCK2_LX、BUCK2_FB、LDO_VOUT1、AVDD33_ANA、RSTN、Mode）已留出且可测
- 确认复位、下载和调试引脚没有被外设误拉低或误拉高

### 4. 关键器件选型要求

:::{important}
晶体和电感的参数选型直接影响芯片的启动、运行稳定性和电源质量。参数不符可能导致无法启动、死机、重启或电源异常。请再次确认所用器件型号与参数是否符合以下要求。
:::

#### 48MHz 主时钟晶体

| 参数         | 要求                            | 说明                                             | 异常后果                                 |
| :----------- | :------------------------------ | :----------------------------------------------- | :--------------------------------------- |
| 频率         | 48MHz                           | 必须精确匹配                                     | 无法起振，开启异常                       |
| 负载电容 CL  | 7pF ≦ CL ≦ 12pF（推荐 8.8pF） | 与芯片手册推荐值一致；CL<12pF 时无需焊接并联电容 | 频偏大，射频通信异常；频偏过大会影响起振 |
| 频率精度     | △F/F0 ≦ ±10ppm               | 精度不足会导致通信波特率偏差                     | 通信波特率偏差                           |
| ESR          | ≦ 30Ω（推荐 22Ω）            | ESR 与功耗相关，越小越好                         | 无法起振、上电后无时钟输出               |
| 封装         | 1612 / 2012 等                  | 确认与 PCB 焊盘匹配                              | -                                        |
| 工作温度范围 | -40°C ~ +85°C                 | 需覆盖产品使用环境                               | -                                        |

#### 32.768kHz RTC 晶体

| 参数         | 要求                   | 说明                                               | 异常后果                           |
| :----------- | :--------------------- | :------------------------------------------------- | :--------------------------------- |
| 频率         | 32.768kHz              | 必须精确匹配                                       | RTC 计时不准、低功耗唤醒时间偏差大 |
| 负载电容 CL  | ≦ 12.5pF（推荐 7pF）  | 7pF 晶体无需焊接并联电容；其他规格需实测匹配电容值 | 起振困难、低功耗模式下无法唤醒     |
| 频率精度     | △F/F0 ≦ ±20ppm      | 精度不足会影响 RTC 计时精度                        | 影响 RTC 计时精度                  |
| ESR          | ≦ 80kΩ（推荐 38kΩ） | 过高可能导致不起振或低功耗唤醒异常                 | 无法起振、RTC 功能完全失效         |
| 工作温度范围 | -40°C ~ +85°C        | 需覆盖产品使用环境                                 | -                                  |

#### DC-DC 电感

| 参数            | 要求                        | 说明                      | 异常后果                                     |
| :-------------- | :-------------------------- | :------------------------ | :------------------------------------------- |
| 电感值          | 4.7μH（±20%）             | 需与芯片手册推荐值一致    | 输出电压纹波增大、效率降低、可能触发欠压保护 |
| 饱和电流        | ≧ 500mA                    | 需满足峰值负载电流需求    | 负载加重时电感饱和、输出电压跌落、芯片复位   |
| 直流电阻（DCR） | ≦ 0.4Ω                    | 过高会导致效率降低、发热  | 效率降低、发热严重、电池续航缩短             |
| 封装            | 0805 或 1008                | 确认与 PCB 焊盘匹配       | -                                            |
| 磁屏蔽          | 屏蔽型优先                  | 减少 EMI 干扰             | -                                            |
| 频率特性        | 适用于 1MHz ~ 3MHz 开关频率 | 需匹配芯片 DC-DC 开关频率 | -                                            |

## 二. 供电与上电自检

上电后，应先确认主供电是否正常，再看内部 LDO/PMU 输出是否符合预期。建议按“输入→中间节点→负载端”的顺序测量。

### 2.1 电压检测表

|       测试点       |  正常工作时  |                       说明                       |
| :-----------------: | :-----------: | :----------------------------------------------: |
|        PVDD1        | 1.71V ~ 3.6V | PVDD1 电源输入，靠近管脚放置 10μF + 0.1μF 电容 |
|        PVDD2        | 1.71V ~ 3.6V | PVDD2 电源输入，靠近管脚放置 10μF + 0.1μF 电容 |
| BUCK1_LX / BUCK1_FB |   约 1.25V   |     片内 DC-DC1 输出/反馈，外接 4.7μH 电感     |
| BUCK2_LX / BUCK2_FB |    约 0.9V    |     片内 DC-DC2 输出/反馈，外接 4.7μH 电感     |
|      LDO_VOUT1      |    约 1.1V    |                  内部 LDO 输出                  |
|       VDD_RET       |    约 0.9V    |                   RET LDO 输出                   |
|       VDD_RTC       |    约 1.1V    |                   RTC LDO 输出                   |
|      AVDD_BRF      | 1.71V ~ 3.3V |                   射频电源输入                   |
|     AVDD18_DSI     | 1.71V ~ 2.5V |           MIPI DSI 电源，不用时请悬空           |
|     AVDD33_ANA     | 3.15V ~ 3.45V |           模拟电源 + 射频 PA 电源输入           |
|     AVDD33_AUD     | 3.15V ~ 3.45V |                 模拟音频电源输入                 |
|     AVDD33_USB     | 3.15V ~ 3.45V |                   USB 电源输入                   |
|       VDDIOA       | 1.71V ~ 3.45V |              PA12~PA93 IO 电源输入              |
|       VDDIOA2       | 1.71V ~ 3.45V |       PA0~PA11 IO 电源输入（Flash 接口域）       |
|       VDDIOB       | 1.71V ~ 3.45V |                PB 域 IO 电源输入                |
|       VDDIOSA       | 1.71V ~ 1.98V |                  SIPA 电源输入                  |
|       VDDIOSB       | 1.71V ~ 1.98V |                  SIPB 电源输入                  |
|       VDDIOSC       | 1.71V ~ 1.98V |                  SIPC 电源输入                  |
|      MIC_BIAS      |  1.4V ~ 2.8V  |                麦克风偏置电源输出                |
|     GPADC_VREFP     |       -       |              仅外接电容，不外部供电              |
|      AUD_VREF      |       -       |              仅外接电容，不外部供电              |

#### 供电自检要点

- 若 PVDD1/PVDD2 无电压，优先检查电源输入接口、保护器件和电源路径
- 若 BUCK1/BUCK2 异常，怀疑 DC-DC 相关器件、电感或反馈网络问题
- 若 LDO_VOUT1 无电压，先确认芯片是否正常上电
- VDDIOA/VDDIOA2/VDDIOB 支持 1.71V ~ 3.45V，VDDIOSA/VDDIOSB/VDDIOSC 固定 1.71V ~ 1.98V，测量前先确认设计值
- **锂电池电压检测**：通过 GPADC 引脚检测 VBAT 电压，需要电阻分压
- **充电功能**：需要外置充电管理芯片（如 SF30147C），确保涓流充电电流足够大（至少 40mA），避免无法对过放电池充电

### 2.2 Flash 存储供电检测

SF32LB58x 支持外接 SPI Nor/NAND Flash、SD Nand Flash 和 eMMC，接口电平由 VDDIOA2 决定。

| 存储类型            | 供电电源                | 需电源开关 | 控制脚 | 说明                                        |
| :------------------ | :---------------------- | :--------- | :----- | :------------------------------------------ |
| 外挂 SPI Nor Flash  | VDDIOA2（1.8V 或 3.3V） | 不需要     | -      | 直接供电，无需电源开关                      |
| 外挂 SPI Nand Flash | VDDIOA2（1.8V 或 3.3V） | 需要       | PA43   | 高电平打开，低电平关闭                      |
| 外挂 SD Nand Flash  | VDDIOA2（3.3V）         | 需要       | PA43   | 高电平打开，低电平关闭，SD NAND 只支持 3.3V |
| 外挂 eMMC           | VDDIOA2（1.8V）         | 需要       | PA43   | 推荐使用 1.8V 接口电平                      |

:::{important}
**Flash供电检测要点：**

1. **VDDIOA2 电压**：SD1 接口供电，支持 1.8V 和 3.3V；SPI NAND 和 eMMC 推荐 1.8V，SD NAND 只支持 3.3V
2. **PA43 控制信号**：外置 Flash 的电源开关使能脚**必须**使用 PA43 控制，高电平打开，低电平关闭
3. **Hibernate 模式**：使用 Hibernate mode 时，Flash 供电要关闭，否则会有漏电风险
4. **大容量 Flash**：外接 ≥32MB SPI Nor Flash 时，必须用 PA43 控制断电，使 Flash 退出 4BYTE Mode
5. **双路 SDIO**：58x 支持 2 路 SDIO，SD1 接 eMMC 或 SD NAND，SD2 接 SD 卡或 WiFi 芯片
   :::

### 2.3 电源纹波与上电时序

- 使用示波器观察主供电和模拟供电在上电瞬间是否有明显跌落或尖峰
- 观察上电时序是否存在复位抖动、供电迟滞或瞬间短路现象
- 若板子在上电后立即死机或重启，优先检查电源纹波、复位释放时序和负载开关

## 三. 时钟

### 3.1 48MHz 主时钟

- 用示波器观察 48MHz 晶体对应节点是否存在稳定振荡
- 若无波形，优先检查晶体、负载电容、旁路网络和对应测试点
- 若波形存在但频率明显偏移，优先检查晶体型号、匹配电容和器件安装质量

### 3.2 32.768kHz RTC 时钟

- 用示波器或频率计确认 32.768kHz 时钟是否稳定存在
- 若 RTC 时钟异常，会导致低功耗唤醒、计时和某些外设功能异常
- 若 48MHz 正常而 32K 异常，优先检查 RTC 晶体和其对应匹配网络

## 四. 串口输出

:::{important}

- 本章内容验证芯片启动输出是否正常

sifli串口工具：[SiFli_Trace工具下载](https://downloads.sifli.com/tools/SiFli_Trace/SiFli_Trace_latest.7z)

:::

### 4.1 串口连接

1. 芯片 TX ↔ 串口转换板 RX；芯片 RX ↔ 串口转换板 TX，接反直接无通讯、无打印
2. 串口电平匹配：芯片 IO 电压 = 转换板电压（1.8V 对 1.8V，3.3V 对 3.3V）

### 4.2 串口通信验证

:::{important}
**即使芯片内没有任何用户程序，SF32LB58x 上电后也会通过 LCPU 默认打印口 UART4（PB37/TX、PB36/RX）自动输出包含 "SFBL" 字样的启动日志。** 这是芯片内部 ROM 固有的行为，可用于验证串口通信链路是否正常工作。
:::

连接串口工具后（波特率 1000000），上电观察 LCPU 默认打印口 UART4 输出：

- 若能看到包含 **"SFBL"** 字样的输出信息，说明串口通信链路正常（TX/RX 连接正确、电平匹配、波特率正确），即使芯片内尚未烧录任何程序
- 若看不到任何输出，依次排查：
  - 确认 TX/RX 是否接反
  - 确认串口工具电平是否与芯片 IO 电平匹配（1.8V 或 3.3V，取决于 VDDIOB 设计值）
  - 确认波特率设置为 1000000
  - 确认 UART4（PB37/TXD4、PB36/RXD4） 引脚没有被外设占用或短路（烧录/打印走 LCPU 的 UART4，非 HCPU 的 UART1）
  - 确认芯片供电是否正常、是否已正常上电

串口与控制脚对应关系（以硬件设计指南表 2.18 为准）：

| 信号  | 管脚 | 说明                        |
| :---- | :--- | :-------------------------- |
| TXD1  | PA31 | UART1 发送，HCPU 默认打印口 |
| RXD1  | PA32 | UART1 接收，HCPU 默认打印口 |
| TXD4  | PB37 | UART4 发送，LCPU 默认打印口 |
| RXD4  | PB36 | UART4 接收，LCPU 默认打印口 |
| SWCLK | PB07 | SWD 时钟                    |
| SWDIO | PB11 | SWD 数据                    |

:::{note}
UARTx 的 RXD 信号不能悬空，软件初始化时会设置为内部上拉。
:::

### 4.3 复位检测

:::{important}
SF32LB58x 有两套复位路径：芯片内部有 POR/BOR，同时支持外部硬件复位 **RSTN**（**低电平有效**，需上拉到 PVDD1 电压域并接 0.1μF 电容到地，构成 RC 延迟复位）；此外 **PB54** 支持长按复位，**高电平有效**，长按约 10s 芯片自动复位，与短按开关机合并在一个按键上。
:::

- 上电后确认 RSTN 默认为高电平、PB54 默认为低电平，主电源稳定后芯片正常运行
- 将 RSTN 拉低再释放，或长按 PB54 约 10s，确认板子能够触发硬件复位并重新启动
- 若复位后无响应，优先检查：RSTN 上拉与 0.1μF 电容、PB54 按键电路（高电平有效）、PVDD1/PVDD2 是否稳定
- 若设备自主反复复位，先看 PVDD 是否跌到 BOR 阈值以下，再检查 RSTN/PB54 是否被误拉

### 4.4 Bootloader 启动输出（SFBL、CSFBL）

:::{important}
SF32LB58x 芯片在复位后，内部 BootROM 会通过 LCPU 默认打印口 UART4（PB37/TX、PB36/RX）输出启动标识，正常启动会打印 **SFBL**。
:::

**正常启动流程（Mode 未置为下载模式）：**

```text
复位
  |
  +-- 输出 SFBL
  |
  +-- 检查 Flash 中的用户镜像
  |      +-- 镜像有效 → 启动用户程序
  |      +-- 无有效镜像 → 自动进入下载模式
  |
  +-- [进入下载模式时] 输出：
         receive boot info, stop it!!!
         enter boot mode flow success!!!
```


**下载模式启动流程（Mode 拉高后复位）：**

```text
复位（进入下载模式）
  |
  +-- 输出 SFBL
  |
  +-- 等待主机握手（约2秒）
  |      receive boot info, stop it!!!
  |      enter boot mode flow success!!!
  |
  +-- 等待下载命令
```


:::{note}
SF32LB58x 通过 **Mode** 管脚配置启动模式：Mode 为高时上电进入下载模式，为低时跳转到用户程序区启动。Mode 的电压域与 VDDIOA 相同，必须外接 10kΩ 电阻到电源或 GND 保持电平稳定，不能悬空也不能有翻转干扰，量产板上必须留测试点。

![](./assets/boot_CSFBL.png)
:::

若按下复位后先输出 SFBL、等待一段时间后输出 **CSFBL**，表示读 Flash 失败或 Flash 内无有效固件，优先检查 Flash 供电、焊接和启动介质选择。

## 五、固件烧录

:::{important}

- 请使用 SiFli 下载工具下载，出现故障可通过 log 定位问题

软件下载工具：[Impeller下载](https://downloads.sifli.com/tools/Impeller_COMMON.7z)

Impeller：[使用说明](https://wiki.sifli.com/tools/%E7%83%A7%E5%BD%95%E5%B7%A5%E5%85%B7.html)

:::

### 5.1 烧录日志

烧录过程中的关键日志节点与判定方法，见「六. 常见故障FAQ」中的「日志关键节点解析速查表」，可直接对照日志定位失败阶段。

## 六. 常见故障FAQ

### 1、串口通信

#### FAQ1：串口复位无打印

A: 建议排查

1、串口 TX-RX 没有交错连接

2、主电源输入、48M 晶体、BUCK 电路故障

#### FAQ2：串口复位打印乱码

A: 波特率设置不正确，请统一使用 1000000 波特率

#### FAQ3：重复打印 enter boot mode flow error 1

A: 芯片 TX 正常，RX 通路断路/虚焊/电平不匹配

#### FAQ4：上电反复复位/周期性复位

Q：设备反复复位

A: 检测供电，确认 PVDD1/PVDD2 与 BUCK1/BUCK2 输出稳定，外置充电电路工作正常。
Q：设备周期性大约 10s 复位 1 次

A: 确认复位相关引脚（RSTN 需为高、PB54 需为低、Mode 需为低）没有被误拉

#### FAQ5：芯片内有程序，上电复位后仅输出 SFBL 不运行用户程序

R: Mode 管脚被拉高，芯片上电后进入下载模式

A: 将 Mode 管脚恢复为低电平（Mode 电压域为 VDDIOA，须外接 10kΩ 电阻到 GND，不可悬空也不能有翻转干扰）后复位

#### FAQ6：连接串口后芯片像死机一样不动

R: 部分开发板通过板载串口的 RTS 管脚复位，在板子重新上电后，第一次通过工具连接串口时会触发板子复位，或者在使用过程中出现打开串口板子关机的情况

A: 进入设备管理器->右键端口属性->选择端口设置(高级)->勾选禁用 modem 流控，sifli_trace 工具中有 RTS 复位功能

![](./assets/Modem.png)


:::{warning}
**前期可烧录、后期串口彻底不通的临时验证手段**：可将 RX 供电临时抬高（1.8V→3.3V / 3.3V→3.6V）确认是否为电平临界问题。⚠️ 该手段**仅用于单次故障验证，严禁长期使用**；过压会造成 IO 倒灌烧毁串口，正常串口过冲电压不得高于 IO 电压 +0.3V。验证后须恢复设计电平。
:::

#### 下载模式排查要点

- 若只看到 **SFBL** 而看不到后续的 `receive boot info` 和 `enter boot mode flow success`，说明 PC 的 TX 到 MCU 的 RX 链路不通，或 Mode 管脚未拉高（未进入下载模式）
- 将 Mode 管脚拉高后复位芯片即可进入下载模式（Mode 为高时 BootROM 直接进入下载模式，不再运行用户程序）
- Mode 引脚状态决定启动路径：拉高直接进入下载模式，未拉高则先检查 Flash 镜像

### 2. 烧录失败

```text

烧录失败 → 第一步判断有无进度条
├─ 无进度条：串口/BOOT/接线类故障（统一处理）
│  ├─ 点击烧录1秒立刻Fail → 串口被占用、COM冲突
│  ├─ Trace完全无任何打印 → 主电源/48M晶体/BUCK/收发接反/未进BOOT
│  ├─ 有BOOT打印，输入help无回复 → 芯片RX/转换板TX硬件断路
│  └─ 驱动加载失败 → 工具芯片型号选错、Flash供电缺失、内核电压异常
├─ 能进BOOT但驱动烧录失败
├─ 有进度中途卡住/固定地址报错：四、（内/外Flash区分、Flash供电、驱动配置、上下拉、ID适配）
├─ 随机概率性失败：五、（晶体/电感/电源/串口/Flash物料信号）
└─ 99%校验失败：见 FAQ13
```

#### 2.1、日志查看

##### 2.1.1 Log日志存放路径

```text

Impeller工具：工具根目录\log\channel\日期\chanx_日期.txt
```

##### 2.1.2 日志关键节点解析速查表

| Log打印节点 |             关键日志内容             |       状态判定       |           说明           |
| :---------: | :----------------------------------: | :------------------: | :-----------------------: |
|   阶段1.1   |       uart COMxx open success       |     串口打开正常     |    串口接线、串口占用    |
|   阶段1.2   | download_boot_patch_sigkey over: success | 底层驱动签名校验完成 |  芯片型号、内核供电    |
|   阶段1.3   |      download_boot_patch success      | 驱动运行进入主程序   |    电源、晶体、BUCK电感   |
|   阶段2.1   |            id:0xXXXXXXXX            |  正常识别外部Flash  | 存储上下拉、QSPI/SDIO接线 |
|   阶段2.1   |            id:0x00000000            |   未识别外部Flash   | Flash供电、接线、驱动配置 |
|   阶段2.2   | download_image_simple_thread success |    主镜像写入完成    | Flash供电、接线、驱动配置 |
|   阶段2.3   |        OTP_FACTORY_WRITE_PASS        |    MAC/SN写入成功    |    OTP供电、SN/MAC配置    |
|   阶段2.4   |       burn_speed 1000000 1000        | 恢复默认波特率1000000 |      正常流程           |
|    末尾    |              FINAL_PASS              |   全部烧录校验通过   |          无故障          |

##### 2.1.3 完整烧录Log样例

以下为烧录成功场景的样例日志（供对照，不同型号仅文件名、版本号不同）：

```text

workpath: D:\svn_tool\Impeller_x30_2022_m5\Release,
toolpath: D:\svn_tool\Impeller_x30_2022_m5\Release
cur version 3.8, driver_external/internal_20251030
uart COM12 open success
//---------------------------- 1.1 到此说明串口正常打开，此处失败跳到第2章节
RAM_PATCH: D:\svn_tool\Impeller_x30_2022_m5\Release\file\ram_patch.bin
SIG_PUB: D:\svn_tool\Impeller_x30_2022_m5\Release\file\sig_pub.der
channel DownLoadUart start
uart COM12 open success
download D:\svn_tool\Impeller_x30_2022_m5\Release\file\sig_pub.der
dfu_recv 296
dfu_recv 296
[I/DBG] command 3
[I/DBG] OK
download_boot_patch_sigkey over: success
download D:\svn_tool\Impeller_x30_2022_m5\Release\file\ram_patch.bin
dfu_recv 330
dfu_recv 330
[I/DBG] command 1
[I/DBG] OK
msh >
dfu_recv 550
dfu_recv 550
[I/DBG] command 2
[I/DBG] 512
[I/DBG] OK
......
msh >
dfu_recv 2
dfu_recv 2
[I/DBG] command 4
//---------------------------- 1.2 到此说明烧录驱动下载成功，此处失败跳转到第3章节
Serial:c2,Chip:1,Package:0,Rev:80  Reason:00000000
\ | /
- SiFli Corporation
/ | \     build on Oct 30 2025, 2.4.0 build 4f1f8907
2020 - 2022 Copyright by SiFli team
curent ver 20251030
OK
download_boot_patch success
//---------------------------- 1.3 到此说明烧录驱动运行进入主程序，此处烧录失败先排查电源，参考电压检测表
burn_speed 3000000 1000
burn_speed 3000000 1000
OK

//---------------------------- 2 以下是烧录流程
downloadfile: d:\work\ota_manager.bin  addr: 0x120ae000  len: 377128 Byte
burn_erase_write 0x120ae000 0x5c128
addr:0x120ae000 base:0x12000000 size:0x1000000 sector:0x1000 page:0x0 id:0x182085
ext_flash -1, g_base_addr 0x0, g_base_size 0x0
//---------------------------- 2.1 检测对应的flash/emmc信息，NOR/NAND flash 要有id号，为0表示未识别到，此处失败跳转到第4章节
RX_WAIT:0 0
[0] run thread 0 addr:0x120ae000 len:0x20000
RX_WAIT:1 1
[1] run thread 1 addr:0x120ce000 len:0x20000
OK
burn_verify 0x120ae000 0x5c128 0x43330e70
V: 0x43330e70 vs 0x43330e70, TIMR:0xff DCR:0x800000
OK
download_image_simple_thread success
//---------------------------- 2.2 到此说明该镜像文件烧录完毕，此处失败跳转到第4章节
otpwrite: otp_factory_write 1 c80013140010
FACTORY_CFG_ID_MAC write ok with 6
OTP_FACTORY_WRITE_PASS
//---------------------------- 2.3 到此说明写MAC成功，其它OTP操作类似，此处烧录失败跳转到第6章节
burn_speed 1000000 1000
burn_speed 1000000 1000
OK
//---------------------------- 2.4 修改波特率为默认的1000000
DownLoadUart success
DownLoadUart() pass
FINAL_PASS
```

### 3. 烧录无进度条

#### 烧录前必查：工具芯片型号与外部存储匹配

烧录工具选择的芯片型号后缀必须和外部存储一一对应，选错会导致底层驱动（ram_patch）无法加载、烧录无进度条：

| 外部存储情况 | 工具型号后缀 | 示例 |
| :----------- | :----------- | :--- |
| 无外部 NOR Flash | 不带 `_NAND` / `_SD` | SF32LB5xx |
| SPI NAND Flash | `_NAND` | SF32LB5xx_NAND |
| SD NAND / eMMC | `_SD` | SF32LB5xx_SD |

:::{note}
以硬件实际贴装的存储类型选择对应型号，例如硬件为 SF32LB527 + SPI NAND，工具必须选 SF32LB52X_NAND。型号选错在日志上表现为阶段 1.3 之前失败（驱动加载失败）。
:::

#### FAQ7：烧录未到串口打开

R: 1 秒内立刻失败，90% 原因为串口占用、COM 冲突

A: 释放串口：关闭串口助手、其他烧录软件、虚拟串口工具，设备管理器确认 COM 未被多程序占用

#### FAQ8：Enter DebugMode / 驱动下载失败

R: 未成功进入 BOOT 模式，或日志卡在 download_boot_patch_sigkey 之前

A: 检查 Mode 是否正常、是否能进入 BOOT 模式（Mode 拉高后复位）；能进 BOOT 但驱动下载失败时，优先复测内核供电检查表管脚电压与工具芯片型号后缀（见上方匹配规则）
### 4. 烧录中途失败

#### FAQ9：固定地址失败，落在内部 Flash 区间

A: 1、复测内核与合封存储供电管脚电压：按设计核对 VDDIOSA/VDDIOSB/VDDIOSC（1.71V ~ 1.98V）与 PVDD 电压，确认无跌落

2、确认片内 Flash 对应电源无跌落

3、排查芯片焊接、烧录地址

<!-- 待确认（暂不显示）：片内/片外 Flash 烧录地址区间未在硬件设计指南中找到，暂不列出 -->

#### FAQ10：固定地址失败，落在外部 Flash 区间，供电电路异常

A：1、常供电 Flash 电路：无电压直接排查 LDO、线路断路

2、IO 可控 Flash 供电电路：

- 必须烧录过程实时测量（仅烧录时 IO 才拉高供电）
- 临时验证：飞线直接给 Flash 常供电，区分硬件/驱动配置问题
- 根治方案：BurnDriverEx 修改驱动，烧录自动拉高供电 IO

#### FAQ11：固定地址失败，落在外部 Flash 区间，flash id 异常

Q: 没有检测到对应 flash id

A: flash 未适配，查阅：[flash id 配置文档](https://wiki.sifli.com/tools/flash/Flash%E9%85%8D%E7%BD%AE%E6%8C%87%E5%8D%97.html)

:::{note}
**SD NAND / eMMC 接口注意**：SF32LB58X 默认使用 SDIO1，CLK 管脚有 PA09（PIN 复用 0，默认）与 PA39（PIN 复用 1）两种配置。若硬件接到 SDIO2 接口，烧录工具无法访问，需联系 FAE 重新更新驱动。非默认 CLK 配置可用 BurnDriverEx 修改【复用 PIN】。
:::

#### FAQ12：概率性随机烧录失败

Q: 单板偶发烧录成功/失败，无固定复现条件

A: 1、核心硬件物料排查（48M 晶体、BUCK 电路、电源滤波电容）

2、排查供电稳定性

3、排查串口通信

4、Flash 硬件信号（PCB 走线过长、芯片不良）

#### FAQ13：烧录卡在 99%

R: 固件写入完成，但数据校验不匹配

A: 1、Flash 硬件区分

- 单块板个别失败：Flash 存在坏块，直接更换 Flash 芯片
- 批量全部 99% 失败：Flash 驱动主频配置过高，修改驱动读写时钟参数

2、OTP 附加字段干扰验证：取消勾选【烧录MAC】【烧录SN】选项，仅烧录固件测试；取消后正常即代表 MAC/SN 配置参数错误，需查看驱动配置文件

#### 现象速查表

| 现象                    | 优先检查项                                             |
| :---------------------- | :----------------------------------------------------- |
| 上电后无任何电压        | 电源输入接口、主电源路径、保护器件                     |
| PVDD 正常但内部电源异常 | BUCK1/BUCK2、反馈网络、LDO、电感                       |
| 串口无 SFBL 输出        | TX/RX 是否接反、电平匹配、波特率 1000000、供电是否正常 |
| 复位无响应              | RSTN 上拉与 RC、PB54 按键（高电平有效）、供电          |
| 设备反复重启            | PVDD 是否跌到 BOR 阈值以下、电源纹波                   |
| 时钟无波形              | 晶体、匹配网络、对应测试点、焊接质量                   |
| SWD 无法识别            | SWCLK/SWDIO（PB07/PB11）连接、供电、调试工具配置       |
| USB 功能异常            | AVDD33_USB 供电、USB DP/DM 走线、ESD 保护器件          |
| 显示异常                | AVDD18_DSI 供电、MIPI DSI 走线、屏连接                 |
| Flash 无法识别          | VDDIOA2 供电、PA43 控制信号、Flash 焊接质量            |
| eMMC/SD Nand 无法识别   | VDDIOA2 电压（SD NAND 需 3.3V）、PA43 控制信号         |
| 锂电池无法充电          | 外置充电管理芯片（SF30147C）、涓流电流、电池连接       |
| GPADC 检测 VBAT 异常    | 分压电阻配置、GPADC 参考、电池电压范围                 |
