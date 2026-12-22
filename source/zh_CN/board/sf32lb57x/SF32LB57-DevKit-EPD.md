# SF32LB57-DevKit-EPD开发板使用指南

## 开发板概述

SF32LB57-DevKit-EPD 开发板基于 **SF32LB57GYD7N6**（SF32LB57X 系列，QFN80 封装），用于开发电子书阅读器、电子标签和低功耗显示终端。主板集成了 **8 位并行电子墨水屏（EPD）接口**、TPS65185 屏幕电源管理芯片、前光驱动、触摸屏接口、Wi-Fi / 蓝牙模组、三轴加速度计、双 PDM 麦克风、音频功放和锂电池充电电路。

主板提供 USB Type-C 接口、TF 卡座、扬声器和电池焊盘，以及 4 个间距为 0.5 mm 的 FPC 连接器：34P 的屏幕接口（LCD）和 6P 的触摸屏（TP）、前光（FL）、按键板（KEY）接口。USB Type-C 经板载 HUB 同时连接调试串口和主控的 USB 2.0 FS 设备接口。

> 说明：本文适用于 **V1.2 主板**。丝印 **LCD** 的 FPC1 用于连接并行电子墨水屏。

<img src="assets/57DEVKIT_EPD_T_Look.png" width="80%" align="center" /> 

<div align="center"> 开发板正面图 </div>

> 注：下文的方位以此图为准，即 USB Type-C 接口朝上、元器件面朝向读者。

### 特性列表

该开发板具有以下特性：

1. **核心芯片**
   - 板载 **SF32LB57GYD7N6**（U1），采用 QFN80 封装（8 mm × 8 mm，厚 0.9 mm，引脚间距 0.35 mm），提供 58 个 GPIO
   - 处理器采用 Arm Cortex-M33 STAR-MC1 多核双系统架构：
     - 高性能系统（HPSYS）：双性能核（HCPU 和 ACPU），最高 **240 MHz**，配备 512 KB SRAM，规格书标称双核性能为 1968 CoreMark
     - 低功耗系统（LPSYS）：单能效核，最高 **24 MHz**，配备 80 KB SRAM，用于低功耗蓝牙控制和基本数据处理
   - 片上 SRAM 共 **592 KB**，全部支持数据保持（Retention SRAM）
   - 合封存储（SiP）：
     - OPI-PSRAM：**16 MB（128 Mb）**，接口频率最高 156 MHz
     - QSPI NOR Flash：**16 MB（128 Mb）**，接口频率最高 104 MHz
   - 板载 48 MHz 晶体（Y2）和 32.768 kHz 晶体（Y1）
2. **EPD 显示接口**
   - 主控的 LCD 控制器支持 8 位和 16 位并行 EPD；本板通过 34P、0.5 mm 间距的 FPC1（AFC34-S34FIA-00）引出 **8 位并行 EPD 接口**
   - 数据总线：EPD_D0～EPD_D7；控制信号：EPD_CLK / EPD_LE / EPD_OE / EPD_SPH / EPD_GMODE / EPD_CPV / EPD_STV
   - **TPS65185RSLR**（U3，I²C 地址 0x68）提供屏幕逻辑电源 TPS_3V3 及 VPOS、VNEG、VGH、VGL、VCOM
   - 主控集成 ePicasso 3.0 图形引擎（2D/2.5D）和 eZip 3.0 解压缩加速器；选屏时需核对 FPC 线序、电压和时序
3. **前光（Front Light）接口**
   - 1 个 6P、0.5 mm 间距 FPC 连接器（FPC3，丝印 **FL**），引出两路前光 LED 阴极 WLED− 和 CLED−
   - **AW99703CSR**（U2，I²C 地址 0x36）升压驱动，采用 I²C 调光，PWM 脚未连接
4. **触摸接口（CTP）**
   - I²C 触摸屏接口（FPC2，丝印 **TP**），引出 CTP_SCL / CTP_SDA / CTP_INT / CTP_RST、3.3 V 和地
   - 触摸屏 3.3 V 电源（CTP_3.3V）由 LDO（U12）提供，CTP_PWR_EN 可控
5. **传感器接口**
   - 板载 3 轴加速度传感器 **SC7A20HTR**（U7，LGA12 封装，I²C 地址 0x19）
   - 通过 I²C 轮询读取数据，INT1、INT2 未接至主控
6. **USB**
   - USB Type-C 接口 ×1（USB1）：提供 5 V 输入，板载 **CH334P**（U9）USB 2.0 HUB 引出两路连接：
     - **USB-to-UART**（CH343P，U8）：用于程序下载和串口调试
     - **USB 2.0 FS** 设备接口：连接主控 PA_35（D+）和 PA_36（D−）
7. **TF 卡**
   - 板载 Micro SD 卡座（J1），使用 SDIO2，支持插卡检测（PA_51）和独立电源控制（PA_52）
8. **蓝牙 / Wi-Fi**
   - 主控 U1 内置 **双模蓝牙 6.3**，支持经典蓝牙（BR/EDR）和低功耗蓝牙（BLE），天线接 JP1（BT）
   - 独立 Wi-Fi / 蓝牙 Combo 模组（U4，RSCD40LS-00）通过 SDIO1 连接主控，天线接 JP2（WF）
   - JP1 和 JP2 均为 IPEX 4 代天线座
   - 模组控制信号：WF_PDN / WF_PWR_EN / HST_WAK_WF / WF_WAK_HST
9. **音频接口**
   - 主控提供 1 路 24 位音频 DAC 差分输出（支持 8～96 kHz 采样率），经板载 Class-D 音频功放 **NS4150B**（U5）驱动外置扬声器
   - 双路 PDM 数字麦克风（MSM261DGT007，原理图列出的替代型号为 LMD4020T261-AC23），由 MIC_PWR_EN 控制电源
10. **电池与电源**
    - USB Type-C 提供 5 V 输入，锂电池接 B+ / B− 焊盘；主板各路稳压电源从 VBAT 取电
    - 主 3.3 V 电源：ETA3426D2G Buck（U11），输出 VDD_3V3
    - Wi-Fi 3.3 V 电源：ETA3426D2G Buck（U13），由 WF_PWR_EN 控制
    - 锂电池充电：LP4056HSPF（U10），R87 为 1.5 kΩ，设定充电电流约 666 mA
    - EPD 高压由 TPS65185 从 TPS_VBAT 产生，屏幕逻辑电源由其内部 3.3 V 开关控制
11. **人机交互**
    - 通过丝印 **KEY** 的 6P FPC 座外接 3 个分压按键，主控通过 12 位 GPADC 的通道 6（PA_34）读取按键电压
    - 主机可通过 CH343P 的 RTS# 控制 U11 使能，切断并恢复主电源，实现复位
    - **DBG-UART 调试/下载（默认口）**：主控 PA_18（RX）/ PA_19（TX）连接 CH343P，DTR 经 Q1 控制 BOOT
    - **SWD 调试（备用口）**：PA_43 和 PA_44 默认用于 EPD 电源控制，使用 SWD 测试点前需核对引脚复用并切换 0 Ω 电阻

### 功能框图

<img src="assets/57DEVKIT_EPD_Block_Diagram.png" width="80%" align="center" /> 

<div align="center"> 开发板功能框图 </div>

## 组件介绍

下图标出主板正面的主要器件、连接器和焊盘。安装排线、天线、电池和扬声器时，可按编号查找相应的丝印和位号。

<img src="assets/57DEVKIT-EPD-T-Notes.svg" width="80%" align="center" /> 

<div align="center"> 开发板正面组件标注（编号与下表对应） </div>

```{table}
:width: 100%
:align: center

| 标号 | 组件 | 说明 |
|:----:|:-----|:-----|
| 1 | USB Type-C 接口 USB1 | 5 V 输入及 USB 数据接口，经 U9 连接 U8 和主控 |
| 2 | USB HUB / USB-to-UART（U9 / U8） | CH334P 和 CH343P，支持串口下载、调试及 RTS / DTR 启动控制 |
| 3 | 左麦克风 MIC1（MICL） | MSM261DGT007，L/R 接地，与 MIC2 共用 PDM_CLK 和 PDM_DAT |
| 4 | TF 卡座 J1 | SDIO2 接口，支持插卡检测和电源开关控制 |
| 5 | Wi-Fi / 蓝牙模组 U4 | RSCD40LS-00，使用 SDIO1 和独立的 WF_3V3 电源 |
| 6 | 天线座 JP2（WF） | IPEX 4 代，连接 U4 的 WL_BT_ANT |
| 7 | 右麦克风 MIC2（MICR） | MSM261DGT007，L/R 接 PDM_3V3，与 MIC1 构成双路 PDM 输入 |
| 8 | 主控芯片 U1 | SF32LB57GYD7N6，QFN80 封装 |
| 9 | EPD 接口 FPC1（LCD） | 34P，0.5 mm 间距，8 位并行显示接口 |
| 10 | 触摸屏接口 FPC2（TP） | 6P，触摸屏专用 I²C 总线、中断、复位及供电 |
| 11 | 前光接口 FPC3（FL） | 6P，连接 AW99703CSR（U2）驱动的两路前光 LED |
| 12 | 锂电池充电芯片 U10 | LP4056HSPF，位于电池焊盘左侧 |
| 13 | 扬声器焊盘（SPK− / SPK+） | 上方为 SPK_OUTN，下方为 SPK_OUTP，由 NS4150B（U5）驱动 |
| 14 | 三轴加速度计 U7 | SC7A20HTR，I²C 地址 0x19，采用轮询方式读取 |
| 15 | 按键板接口 FPC4（KEY） | 6P，外接 3 路 GPADC 分压按键 |
| 16 | 天线座 JP1（BT） | IPEX 4 代，连接主控 U1 的 ANT 引脚 |
| 17 | 电池焊盘（B+ / B−） | 左侧 B+ 接 VBAT，右侧 B− 接 GND |
```

## 安装说明

本章介绍开发板配套部件（EPD 屏幕、电池、喇叭、天线等）的安装方法与注意事项。

### EPD 屏幕安装

<img src="assets/57DEVKIT-EPD-Panel-Install.png" width="80%" align="center" /> 

<div align="center"> EPD 屏幕安装示意 </div>

EPD 电子墨水屏通过 34P、0.5 mm 间距的排线连接 **FPC1**（丝印 LCD）。安装照片仅示意排线路径，接线时请按 V1.2 主板的丝印和脚号核对。

1. 断开 USB 和电池，确认屏幕排线的触点方向和 1 脚位置。FPC1 左侧为 34 脚，右侧为 1 脚，确认后打开锁扣；
2. 将屏体 FPC 金手指（触点面朝向连接器触点）平直插入 FPC1 底部，压回锁扣锁紧；
3. 将屏体贴合固定到中框正面窗口，主板固定在中框背部定位柱上，注意排线自然弯折、不受应力；
4. 若屏体带前光，将前光排线接入 **FL**（FPC3）；若带触摸，将触摸排线接入 **TP**（FPC2）。两座均为左侧 6 脚、右侧 1 脚；
5. 确认各排线锁紧后再上电。按屏幕规格配置 TPS65185（I²C 地址 0x68），确认逻辑电源和屏幕高压正常后再测试刷新。

> 注意：
> 1. 插拔排线前先打开锁扣，沿插槽方向平直插拔，不要折弯金手指；
> 2. 原理图提示触摸屏规格书与 FPC 座的线序相反。请逐脚核对信号，不要仅按排线外形判断方向；
> 3. 屏幕驱动电压包括 VGH（+28 V）和 VGL（−20 V）。更换屏幕前请断开 USB 和电池，待电源放电后再操作。

### 电池安装

<img src="assets/57DEVKIT-EPD-Battery.png" width="80%" align="center" /> 

<div align="center"> 电池焊盘与充电芯片位置（正面图 17、12） </div>

开发板支持锂电池供电，电池经板载 **LP4056HSPF**（U10）充电管理：

1. 断开 USB，确认左侧 **B+** 焊盘为 VBAT、右侧 **B−** 焊盘为 GND；
2. 核对电池极性和允许充电电流，将正极接 B+、负极接 B−，**严禁反接或短接**；
3. USB Type-C 接入 5 V 后，U10 为电池充电。R87（1.5 kΩ）将充电电流设为约 666 mA。充电时 CHG_STATUS（PA_07）为低电平，充电结束时为高电平；
4. 建议选用带保护板的电池，并固定在结构件内、远离射频与功率器件。

### 喇叭安装

<img src="assets/57DEVKIT-EPD-Speaker.png" width="80%" align="center" /> 

<div align="center"> 扬声器焊盘位置（正面图 13） </div>

音频由板载 **NS4150B**（U5）Class-D 功放输出：

1. 断电后，将扬声器正极接下方 **SPK+**（SPK_OUTP），负极接上方 **SPK−**（SPK_OUTN）；
2. 两个焊盘都是功放输出，**SPK− 不是地线**，不要将其接到 GND；
3. 喇叭出音孔应与结构件音腔对齐并做好密封，以获得最佳音质；
4. 功放由 AU_PA_EN（PA_54）使能，软件不用时建议关闭以降低功耗。

### 天线安装

<img src="assets/57DEVKIT-EPD-Antenna.png" width="80%" align="center" />

<div align="center"> 天线座局部图：左为 WF（正面图 6），右为 BT（正面图 16） </div>

开发板提供两个 **IPEX 4 代**天线座（原理图标注 AIPEX-4），两路射频信号分别引出：

```{table}
:width: 70%
:align: center

| 天线座 | 丝印 | 用途 |
|:----:|:----:|:-----|
| JP2 | WF | Wi-Fi / 蓝牙模组 U4 的 WL_BT_ANT（2 脚） |
| JP1 | BT | 主控 U1 的 BRF_ANT（42 脚，原理图标作 ANT），用于经典蓝牙和 BLE |
```

安装方法：断电后，将匹配的 IPEX 4 代天线插头**垂直对准**天线座，平稳下压至扣合。拆卸时用专用工具从插头边缘垂直提起，严禁斜向拉拽线缆。

> 注意：天线应远离金属、电池等大部件，天线净空区尽量不要被结构件遮挡，以免影响射频性能；整机装配时注意同轴线缆不要被压折。

## 应用程序开发

本节主要介绍硬件和软件的设置方法，以及开发应用程序和烧录固件的说明。

### 必要硬件

- 1 x SF32LB57-DevKit-EPD 开发板
- 1 x EPD 电子墨水屏模组（34P、0.5 mm 间距，8 位并口，线序和驱动电压需与 FPC1 匹配）
- 1 x USB 2.0 数据线（标准 A 型转 Type-C 型）
- 1 x 电脑（Windows、Linux 或 macOS）

```{note}
  1. 如果既要通过 UART 调试，又要使用 USB 2.0 FS 功能，需确认 USB HUB 已正确枚举两个设备；
  2. 请确保使用支持数据的 USB 数据线，部分数据线仅可用于充电，无法用于数据和程序烧录；
  3. 连接 EPD 屏、前光、触摸屏时，请确认 FPC 金手指朝向与 1 脚位置，避免反接损坏屏体；
  4. 使用电池供电前，请确认锂电池极性正确，且电压在充电芯片允许范围内。
```

### 可选硬件

- 1 x 前光模组（含 FPC 排线，接 FL 座）
- 1 x 触摸屏（CTP，I²C 接口，接 TP 座）
- 1 x 按键板（KEY FPC 接口，3 路 GPADC 分压按键）
- 1 x TF 卡
- 1 x 与板载 NS4150B 功放匹配的扬声器
- 按需选配 IPEX 4 代天线（模组接 WF，主控蓝牙接 BT）
- 1 x 与板载 LP4056HSPF 充电电路匹配的锂电池

### 硬件设置

准备好开发板，加载第一个示例应用程序：

1. 断开 USB 和电池，将 EPD 电子墨水屏模组连接至 FPC1，注意排线触点朝向和 1 脚位置；
2. 如屏体带前光，将前光 FPC 接入 **FL** 前光 FPC 座；如带触摸，连接 CTP 排线至 **TP** 座；如需使用分压按键，将按键板 FPC 接入 **KEY** 座；
3. 使用 Wi-Fi / 蓝牙模组时，将天线接至 JP2（WF）；使用主控蓝牙时，将天线接至 JP1（BT）；
4. 如需电池供电，按极性将电池接到 B+ / B− 焊盘；
5. 使用 USB 数据线连接 PC 与开发板的 **USB Type-C** 端口，等待系统识别调试串口；
6. 打开 SifliTrace，选择 CH343P 对应的 COM 口，查看应用程序的串口日志。

硬件设置完成，接下来可以进行软件设置。

### 软件设置

如何快速设置开发环境，请参考软件相关文档。通常流程包括：

1. 安装 Sifli SDK 及编译工具链；
2. 在 SDK 中选择 `SF32LB57-DevKit-EPD` 板级支持包；
3. 编译示例工程（如 `epd_demo`、`ctp_demo`、`accel_demo`、`audio_player` 等）；
4. 通过 SifliTrace / Impeller 工具，选择对应的 COM 口下载固件；
5. 如需使用 USB 2.0 FS，确认 PC 端已安装相应驱动。

## 硬件参考

本节提供关于开发板硬件的更多信息。

### 供电说明

USB Type-C 输入的 **5 V** 直接为 USB HUB 和 USB 转串口芯片供电，并经充电芯片 U10 接入 **VBAT**。电池正极也接在 VBAT 上。主控、Wi-Fi 和触摸屏各自的稳压电路均从 VBAT 取电，不能将 USB 5 V 直接接到 B+。

- **USB Type-C（USB1）**：VBUS 经 R81 接 U10 的 VIN；PA_06 通过 R78 / R77 分压检测 USB 供电；
- **LP4056HSPF（U10）**：BAT 脚接 VBAT，R87（1.5 kΩ）设定充电电流约 666 mA；STAT1 接 CHG_STATUS（PA_07）；
- **ETA3426D2G（U11 / U13）**：两路独立降压电路，分别输出主电源 VDD_3V3 和模组电源 WF_3V3。原理图变更记录标注的单路输出电流为 1.2 A；
- **ETA5055V330DS2F（U12 / U6）**：分别为触摸屏和双 PDM 麦克风提供 3.3 V 电源；
- **LPW5210B5F（U14）**：控制 TF 卡供电，默认关闭，PA_52 输出高电平时开启；
- **TPS65185RSLR（U3）**：VBAT 经 R50 接 TPS_VBAT，为屏幕产生高压；VDD_3V3 经 U3 内部开关输出 TPS_3V3，接 FPC1 的 6 脚。

电源树示意如下表：

```{table}
:width: 100%
:align: center

| 输入 | 电源芯片 | 输出 | 负载 |
|:----:|:---------|:----:|:-----|
| USB 5 V | U10 LP4056HSPF | VBAT | 锂电池充电及主板供电 |
| VBAT | U11 ETA3426D2G | VDD_3V3 | 主控、加速度计、按键及屏幕和 TF 卡的电源开关 |
| VBAT | U13 ETA3426D2G | WF_3V3 | Wi-Fi / 蓝牙模组（WF_PWR_EN 控制） |
| VBAT | U12 ETA5055V330DS2F | CTP_3.3V | 触摸屏（CTP_PWR_EN 控制） |
| VBAT | U6 ETA5055V330DS2F | PDM_3V3 | 双 PDM 麦克风（MIC_PWR_EN 控制） |
| VDD_3V3 | U14 LPW5210B5F | TF_3.3V | TF 卡（TF_PWR_EN 控制，限流 160 mA） |
| VDD_3V3 | U3 TPS65185RSLR | TPS_3V3 | 屏幕逻辑电源（FPC1 的 6 脚） |
| TPS_VBAT | U3 TPS65185RSLR | VPOS | 屏幕源极驱动正电源，+15 V（FPC1 的 33 脚） |
| TPS_VBAT | U3 TPS65185RSLR | VNEG | 屏幕源极驱动负电源，−15 V（FPC1 的 1 脚） |
| TPS_VBAT | U3 TPS65185RSLR | VGH | 屏幕栅极驱动正电源，+28 V（FPC1 的 34 脚） |
| TPS_VBAT | U3 TPS65185RSLR | VGL | 屏幕栅极驱动负电源，−20 V（FPC1 的 2 脚） |
| TPS_VBAT | U3 TPS65185RSLR | VCOM | 屏幕公共电极电压，−2.5 V 至 −1.5 V（FPC1 的 21 脚） |
| VBAT 经 R36 | U2 AW99703CSR | LED+ | 前光 LED（FL_EN 控制） |
```

> 注：U3 的 INT# 和 PWR_GOOD 引脚在 V1.2 主板上均未连接。**PA_52 控制 TF 卡电源**，不能用它判断屏幕电源是否就绪。R50（0 Ω）位于 VBAT 与 TPS_VBAT 之间，可用于测量屏幕电源电路的输入电流。

### 核心芯片与关键电源

主控 U1（SF32LB57GYD7N6，QFN80）采用 3.3 V 供电。根据芯片规格书表 4-1，U1 的 PVDD 工作电压为 **2.97～3.63 V**，工作环境温度为 **−40～+85 °C**。这两项是芯片的运行条件，不代表电池电压范围或整板工作温度。

本板将 PVDD（3 脚）、VDDIOA、VDDIOSB、AVDD33、AVDD_BRF 和 AVDD33_AUD 接至 U11 输出的 VDD_3V3。VBATS（5 脚）单独接 VBAT，用于测量电池电压。关键电源、时钟和信号如下：

```{table}
:width: 100%
:align: center

| 信号 | 来源 | 说明 |
|:----:|:-----|:-----|
| VDD_3V3 | U11 ETA3426D2G | 主控 3.3 V 电源，U11 的 EN 接 CH343P_RTS# |
| VBAT | 电池正极 / U10 的 BAT 脚 | 接 U1 的 VBATS（5 脚），并为板上稳压电路、屏幕电源、前光和功放供电 |
| XTAL48M_XI | Y2（48 MHz） | 主晶振输入，接 U1 的 44 脚 |
| XTAL48M_XO | Y2（48 MHz） | 主晶振输出，接 U1 的 43 脚 |
| XTAL32K_XI | Y1（32.768 kHz） | 低速晶振输入，接 PA_22（32K_XI） |
| XTAL32K_XO | Y1（32.768 kHz） | 低速晶振输出，接 PA_23（32K_XO） |
| ANT | U1 的 BRF_ANT（42 脚） | 经匹配网络接 JP1（BT），与 U4 的天线座 JP2（WF）独立 |
| DAC1P | U1 的 DACP（21 脚） | 音频 DAC 差分输出正端，接功放 U5 的 INP |
| DAC1N | U1 的 DACN（20 脚） | 音频 DAC 差分输出负端，接功放 U5 的 INN |
| USB_DP | PA_35 | USB 2.0 FS 数据正端（D+），接 CH334P（U9）的 DP3 |
| USB_DM | PA_36 | USB 2.0 FS 数据负端（D−），接 CH334P（U9）的 DM3 |
```

### 开发板 GPIO 分配

下表列出 PA_00～PA_57 的板级功能。显示信号沿用 IO 分配表中的 `EPD_` 前缀，对应原理图中的 `EDP_` 网络；Wi-Fi 和 TF 卡分别使用 SDIO1 和 SDIO2。

```{table}
:width: 100%
:align: center

| 管脚 | 板级功能 | 说明 |
|:----:|:---------|:-----|
| PA_00 | BOOT | 启动模式选择（上电时为高进入下载模式） |
| PA_01 | CTP_RST | 触摸屏复位，FPC2 的 4 脚 |
| PA_02 | EPD_GMODE | EPD 扫描模式选择，FPC1 的 27 脚 |
| PA_03 | CTP_SDA | 触摸屏 I²C 数据，FPC2 的 2 脚 |
| PA_04 | CTP_SCL | 触摸屏 I²C 时钟，FPC2 的 1 脚 |
| PA_05 | CTP_PWR_EN | 触摸屏 3.3 V 电源使能 |
| PA_06 | USB_DET | USB 插入检测 |
| PA_07 | CHG_STATUS | U10 的 STAT1，充电中为低，充电结束为高 |
| PA_08 | WF_PWR_EN | Wi-Fi 模组 3.3 V 电源使能（U13） |
| PA_09 | WF_PDN | 接 U4 的 PWR_EN 引脚 |
| PA_10 | HST_WAK_WF | MCU 唤醒 Wi-Fi 模组 |
| PA_11 | WF_WAK_HST | Wi-Fi 模组唤醒 MCU |
| PA_12 | WiFi_SD1_DIO2 | Wi-Fi SDIO 数据位 2 |
| PA_13 | WiFi_SD1_DIO3 | Wi-Fi SDIO 数据位 3 |
| PA_14 | WiFi_SD1_CLK | Wi-Fi SDIO 时钟 |
| PA_15 | WiFi_SD1_CMD | Wi-Fi SDIO 命令 |
| PA_16 | WiFi_SD1_DIO0 | Wi-Fi SDIO 数据位 0 |
| PA_17 | WiFi_SD1_DIO1 | Wi-Fi SDIO 数据位 1 |
| PA_18 | DBG_RX | 主控 UART_RX，接 CH343P 的 TXD |
| PA_19 | DBG_TX | 主控 UART_TX，接 CH343P 的 RXD |
| PA_20 | I2C_SCL | 前光驱动 U2、屏幕电源 U3 和加速度计 U7 共用的 I²C 时钟 |
| PA_21 | I2C_SDA | U2、U3 和 U7 共用的 I²C 数据 |
| PA_22 | 32K_XI | 32.768 kHz 晶体输入 |
| PA_23 | 32K_XO | 32.768 kHz 晶体输出 |
| PA_24 | EPD_CLK | EPD 像素时钟 |
| PA_25 | EPD_LE | EPD 锁存使能（LE） |
| PA_26 | EPD_OE | EPD 输出使能 |
| PA_27 | EPD_SPH | EPD 起始脉冲（SPH） |
| PA_28 | EPD_D0 | EPD 数据位 0 |
| PA_29 | EPD_D1 | EPD 数据位 1 |
| PA_30 | EPD_D2 | EPD 数据位 2 |
| PA_31 | EPD_D3 | EPD 数据位 3 |
| PA_32 | EPD_D4 | EPD 数据位 4 |
| PA_33 | EPD_D5 | EPD 数据位 5 |
| PA_34 | PWR_KEY | GPADC_CH6，3 路分压按键共用 |
| PA_35 | USB_DP | USB 2.0 FS D+ |
| PA_36 | USB_DM | USB 2.0 FS D- |
| PA_37 | EPD_D6 | EPD 数据位 6 |
| PA_38 | EPD_D7 | EPD 数据位 7 |
| PA_39 | CTP_INT | 触摸屏中断输入，FPC2 的 3 脚 |
| PA_40 | EPD_CPV | EPD 栅极驱动移位时钟（CPV） |
| PA_41 | EPD_STV | EPD 帧起始（STV） |
| PA_42 | TPS_WAKEUP | EPD PMIC 唤醒 |
| PA_43 | TPS_PWRCOM | 默认功能：控制屏幕公共电极电压，经 R29 接 U3 的 VCOM_CTRL |
| PA_43 | SWCLK1 | SWD 时钟测试点，经 R27 连接，R27 默认不装 |
| PA_44 | TPS_PWRUP | 默认功能：控制屏幕电源上电，经 R31 接 U3 的 PWRUP |
| PA_44 | SWDIO1 | SWD 数据测试点，经 R32 连接，R32 默认不装 |
| PA_45 | TF_SD2_DIO2 | TF 卡 SDIO 数据位 2 |
| PA_46 | TF_SD2_DIO3 | TF 卡 SDIO 数据位 3 |
| PA_47 | TF_SD2_CLK | TF 卡 SDIO 时钟 |
| PA_48 | TF_SD2_CMD | TF 卡 SDIO 命令 |
| PA_49 | TF_SD2_DIO0 | TF 卡 SDIO 数据位 0 |
| PA_50 | TF_SD2_DIO1 | TF 卡 SDIO 数据位 1 |
| PA_51 | TF_DET | TF 卡插入检测 |
| PA_52 | TF_PWR_EN | TF 卡电源开关 U14 使能，高电平开启，默认关闭 |
| PA_53 | FL_EN | 前光驱动使能（AW99703） |
| PA_54 | AU_PA_EN | 音频功放使能（NS4150B） |
| PA_55 | PDM_CLK | PDM 麦克风时钟 |
| PA_56 | PDM_DAT | PDM 麦克风数据 |
| PA_57 | MIC_PWR_EN | 麦克风电源 U6 使能 |
```

### 34P EPD 显示 FPC 接口定义（FPC1）

FPC1（AFC34-S34FIA-00，丝印 **LCD**）为 34P、0.5 mm 间距的 8 位并行 EPD 接口。按主板正面图，脚号从右到左依次为 1～34。各脚的信号如下：

```{table}
:width: 100%
:align: center

| 信号组（脚号） | 信号名 | 对应 PA 管脚 | 功能 |
|:------:|:-------|:--------:|:-----|
| 高压（1） | VNEG | — | 源极驱动负电源，−15 V |
| 高压（2） | VGL | — | 栅极驱动负电源，−20 V |
| 地（3） | GND | — | 屏幕电源地（VSS） |
| 未接（4） | NC | — | 主板未连接 |
| 未接（5） | NC | — | 主板未连接 |
| 电源（6） | TPS_3V3 | — | 屏幕逻辑电源，来自 U3 的 V3P3 输出 |
| 地（7） | GND | — | 屏幕电源地（VSS） |
| 控制（8） | EPD_CLK | PA_24 | 源极驱动时钟 |
| 地（9） | GND | — | 屏幕电源地（VSS） |
| 控制（10） | EPD_LE | PA_25 | 锁存使能 |
| 控制（11） | EPD_OE | PA_26 | 输出使能 |
| 控制（12） | EPD_SPH | PA_27 | 源极驱动起始脉冲 |
| 数据（13） | EPD_D0 | PA_28 | EPD 数据位 0 |
| 数据（14） | EPD_D1 | PA_29 | EPD 数据位 1 |
| 数据（15） | EPD_D2 | PA_30 | EPD 数据位 2 |
| 数据（16） | EPD_D3 | PA_31 | EPD 数据位 3 |
| 数据（17） | EPD_D4 | PA_32 | EPD 数据位 4 |
| 数据（18） | EPD_D5 | PA_33 | EPD 数据位 5 |
| 数据（19） | EPD_D6 | PA_37 | EPD 数据位 6 |
| 数据（20） | EPD_D7 | PA_38 | EPD 数据位 7 |
| 高压（21） | VCOM | — | 公共电极电压，−2.5 V 至 −1.5 V |
| 未接（22） | NC | — | 主板未连接 |
| 未接（23） | NC | — | 主板未连接 |
| 未接（24） | NC | — | 主板未连接 |
| 未接（25） | NC | — | 主板未连接 |
| 地（26） | GND | — | 屏幕电源地（VSS） |
| 控制（27） | EPD_GMODE | PA_02 | 扫描模式选择 |
| 控制（28） | EPD_CPV | PA_40 | 栅极驱动移位时钟 |
| 控制（29） | EPD_STV | PA_41 | 栅极驱动起始脉冲 |
| 未接（30） | NC | — | 主板未连接 |
| 未接（31） | NC | — | 屏端标为 VBORDER，主板未连接 |
| 地（32） | GND | — | 屏幕电源地（VSS） |
| 高压（33） | VPOS | — | 源极驱动正电源，+15 V |
| 高压（34） | VGH | — | 栅极驱动正电源，+28 V |
```

> 注：
> 1. 上表按原理图第 4 页 FPC1 的实际连线整理。屏端引脚表将 31 脚标为 VBORDER，主板该脚未连接。
> 2. TPS65185（U3，I²C 地址 0x68）由 PA_42（TPS_WAKEUP）、PA_43（TPS_PWRCOM）和 PA_44（TPS_PWRUP）控制。上表电压为原理图标注值，使用前请按屏幕规格核对 VCOM 及上、下电时序。
> 3. FPC1 的 6 脚由 U3 内部开关供电，不直接接 VDD_3V3。屏幕逻辑电源未开启时，不要驱动并行总线。

### 前光接口（FL）

前光接口 **FPC3**（丝印 **FL**，6P、0.5 mm 间距）的 1、6 脚为 LED+，2 脚为 WLED−，5 脚为 CLED−，3、4 脚未连接。**AW99703CSR**（U2）的 HVLED2 接 WLED−，HVLED3 接 CLED−。VBAT 经 R36 接 VBAT_LED，**FL_EN**（PA_53）控制驱动使能。U2 通过 PA_20 / PA_21 进行 I²C 调光（7 位地址 0x36），PWM 脚未连接。

### 触摸接口（CTP）

触摸屏接 **FPC2**（丝印 **TP**，6P、0.5 mm 间距），使用独立的 I²C 总线。原理图标注的触摸屏 7 位地址为 0x07。SCL 和 SDA 分别经 R37、R38 上拉至 CTP_3.3V，通信前应先使能 U12。

```{table}
:width: 100%
:align: center

| 信号 | 对应 PA 管脚 | 功能 |
|:----:|:--------:|:-----|
| CTP_SCL | PA_04 | FPC2 的 1 脚，I²C 时钟 |
| CTP_SDA | PA_03 | FPC2 的 2 脚，I²C 数据 |
| CTP_INT | PA_39 | FPC2 的 3 脚，触摸中断输入 |
| CTP_RST | PA_01 | FPC2 的 4 脚，触摸屏复位 |
| CTP_3.3V | — | FPC2 的 5 脚，U12 输出经 R35 接入 |
| GND | — | FPC2 的 6 脚，电源地 |
| CTP_PWR_EN | PA_05 | 板内 U12 使能信号，不引至 FPC2 |
```

### 传感器与按键板接口

- **3 轴加速度计**：板载 **SC7A20HTR**（U7，I²C 地址 0x19）与前光驱动和屏幕电源共用 PA_20（I2C_SCL）/ PA_21（I2C_SDA）。INT1、INT2 均未接出，软件采用轮询方式读取；
- **按键板（KEY）**：FPC4 为 6P、0.5 mm 间距接口，左侧为 1 脚、右侧为 6 脚。1、6 脚接地，2～4 脚接三路分压电阻，5 脚为公共采样端 PWR_KEY。

### TF 卡接口（J1）

TF 卡座 J1 使用 SDIO2。**初始化 TF 卡前，先将 PA_52（TF_PWR_EN）置高**，使 U14 输出 TF_3.3V。该电源默认关闭，限流为 160 mA。卡检测信号 TF_DET 由 R56（1 MΩ）上拉至 VDD_3V3，不依赖 TF_3.3V。

```{table}
:width: 100%
:align: center

| 信号 | 对应 PA 管脚 | 功能 |
|:----:|:--------:|:-----|
| TF_SD2_CLK | PA_47 | J1 的 5 脚，TF_SD_CLK |
| TF_SD2_CMD | PA_48 | J1 的 3 脚，TF_SD_CMD |
| TF_SD2_DIO0 | PA_49 | J1 的 7 脚，TF_SD_D0 |
| TF_SD2_DIO1 | PA_50 | J1 的 8 脚，TF_SD_D1 |
| TF_SD2_DIO2 | PA_45 | J1 的 1 脚，TF_SD_D2 |
| TF_SD2_DIO3 | PA_46 | J1 的 2 脚，TF_SD_D3 |
| TF_DET | PA_51 | J1 的 9 脚，插卡检测 |
| TF_PWR_EN | PA_52 | U14 的 EN 脚，控制 J1 的 4 脚供电 |
```

### 音频接口

SF32LB57-DevKit-EPD 音频部分包含：

- **DAC 输出**：主控的 24 位 DAC 差分信号 DAC1P / DAC1N 接入 **NS4150B**（U5）。功放从 VBAT 取电，由 **AU_PA_EN**（PA_54）使能；
- **扬声器输出**：功放的 VOP / VON 分别经 L7 / L6 接 SPK+（SPK_OUTP）/ SPK−（SPK_OUTN）；
- **PDM 麦克风**：MIC1（左）和 MIC2（右）共用 PA_55（PDM_CLK）和 PA_56（PDM_DAT）。**MIC_PWR_EN**（PA_57）控制 U6，将 VBAT 稳压为 PDM_3V3。

> 注：音频功放和屏幕同时工作时，峰值总电流可能超过 500 mA。使用 USB 供电调试时，请核对 5 V 电源的供电能力及 VBAT 电压，避免因供电不足导致复位。

### Wi-Fi / 蓝牙接口

主控 U1 的双模蓝牙使用 JP1（BT）。独立的 Wi-Fi / 蓝牙模组 **RSCD40LS-00**（U4）使用 JP2（WF），通过 SDIO1 与主控通信。PA_08 控制稳压器 U13，PA_09 连接模组自身的 PWR_EN，两者作用不同。信号映射如下：

```{table}
:width: 100%
:align: center

| 信号 | 对应 PA 管脚 | 功能 |
|:----:|:--------:|:-----|
| WiFi_SD1_CLK | PA_14 | WF_SD_CLK，SDIO 时钟 |
| WiFi_SD1_CMD | PA_15 | WF_SD_CMD，SDIO 命令 |
| WiFi_SD1_DIO0 | PA_16 | WF_SD_D0，数据位 0 |
| WiFi_SD1_DIO1 | PA_17 | WF_SD_D1，数据位 1 |
| WiFi_SD1_DIO2 | PA_12 | WF_SD_D2，数据位 2 |
| WiFi_SD1_DIO3 | PA_13 | WF_SD_D3，数据位 3 |
| WF_PDN | PA_09 | 接 U4 的 12 脚 PWR_EN |
| WF_PWR_EN | PA_08 | 控制 U13 的 WF_3V3 电源输出 |
| HST_WAK_WF | PA_10 | 主控经 R53 唤醒模组（U4 的 24 脚，R52 不装） |
| WF_WAK_HST | PA_11 | 模组唤醒主控（U4 的 13 脚） |
| WL_BT_ANT | JP2（WF） | U4 的 2 脚接 IPEX 4 代天线座 |
```

### 按键

按键板通过 **KEY**（FPC4）外接 3 个按键，共用 **PA_34（PWR_KEY / GPADC_CH6）**。公共采样端经 R65（10 kΩ）下拉。单独按下各键时，采样端与不同的上拉电阻接通，下表列出原理图标注的电压：

```{table}
:width: 80%
:align: center

| 名称 | 控制信号 | 说明 |
|:----:|:---------|:-----|
| KEY-1 | PA_34（GPADC_CH6） | FPC4 的 2、5 脚接通，R68 为 1.1 kΩ，约 2.97 V |
| KEY-2 | PA_34（GPADC_CH6） | FPC4 的 3、5 脚接通，R67 为 2.8 kΩ，约 2.58 V |
| KEY-3 | PA_34（GPADC_CH6） | FPC4 的 4、5 脚接通，R66 为 5.1 kΩ，约 2.19 V |
| 主机复位 | CH343P_RTS# → U11 EN | 控制主电源关断和恢复，不占用上述按键 |
```

### 调试接口

开发板支持两种调试/下载方式，其中 **DBG-UART 为默认的调试与下载口，SWD 为备用调试口**：

1. **DBG-UART 下载（默认调试/下载口）**
   - 使用 USB Type-C（USB1）连接 PC。主控 PA_18（UART_RX）接 CH343P 的 TXD，PA_19（UART_TX）接 CH343P 的 RXD；
   - 主机可通过 RTS / DTR 控制复位和进入下载模式，使用串口下载时无需改动板上电阻；
   - 根据芯片规格书图 5-17，启动时 PA_01 为低电平，PA_18 和 PA_19 才用作调试串口。若 PA_01 为高电平，SWD 会切换到 PA_18 和 PA_19，PA_43 和 PA_44 的 SWD 功能关闭。本板 PA_01 接触摸屏复位信号 CTP_RST，串口无启动日志时可检查该脚的上电电平。
2. **SWD 调试（备用调试口）**
   - SWCLK1 测试点：经 R27 接 PA_43（U1 的 52 脚）；
   - SWDIO1 测试点：经 R32 接 PA_44（U1 的 51 脚）；
   - **默认配置**：R29、R31 装 0 Ω 电阻，PA_43、PA_44 分别接 U3 的 VCOM_CTRL 和 PWRUP；R27、R32 不装，SWD 测试点与主控断开；
   - **切换至 SWD**：先核对引脚复用和实板贴装状态。断开 USB 和电池后，拆下 R29、R31，装上 R27、R32（均为 0 Ω）。此时主控无法通过这两脚控制 EPD 电源。恢复屏幕功能前需断电并恢复默认电阻配置。


### 主机控制复位与进入下载模式（RTS / DTR）

PC 通过板载 CH343P（U8）控制主电源和 BOOT。主控在 **VDD_3V3 上电时**检测 BOOT（PA_00）的电平。两路控制信号的作用如下：

- **RTS#（控制主电源）**：CH343P_RTS# 接 U11 的 EN 脚。拉低时关闭 VDD_3V3，释放后 VDD_3V3 恢复，主控重新上电。该操作不会断开 VBAT 或 USB 5 V。
- **DTR（控制 BOOT）**：CH343P_DTR 拉低时，Q1（AO3401A）导通，VDD_3V3 经 Q1、R79 将 BOOT 拉高。主电源恢复时保持此状态，主控进入下载模式。

#### 操作流程

**进入 BOOT 下载模式（烧录固件）：**

1. 连接 USB 数据线并打开 CH343P 对应串口。以下步骤以勾选 RTS、DTR 时对应信号为低电平的工具为例；
2. 勾选 **DTR**，使 Q1 导通；
3. 勾选 **RTS**，关闭 VDD_3V3，再取消勾选 **RTS**，恢复 VDD_3V3。此过程中保持 DTR 勾选；
4. 上电时 BOOT 为高电平，主控进入下载模式。可检查串口是否输出 **`SFBL`**；
5. 确认已进入下载模式后，使用 SifliTrace / Impeller 等工具烧录固件。

**退出 BOOT 进入运行模式：**

1. 烧录完成后，取消勾选 **DTR**，释放 BOOT 引脚；
2. 再通过 RTS 完成一次复位（勾选 RTS → 取消勾选 RTS），芯片重新上电并进入正常运行模式。

#### 面向 AI Agent 的自动迭代提示

如果串口工具或脚本能独立控制 RTS 和 DTR，可按以下顺序自动执行烧录和调试：

> 先拉低 DTR，再将 RTS# 拉低后释放。确认主控已进入下载模式后烧录固件。烧录成功后先释放 DTR，再将 RTS# 拉低后释放，读取应用程序的启动日志，验证运行结果。

> 提示：串口工具的勾选状态或 API 逻辑值不一定直接对应引脚电平。若未进入下载模式，请核对 CH343P_DTR、CH343P_RTS# 的实际电平，以及 VDD_3V3 恢复时 BOOT 是否为高。

## 烧录测试固件

### 烧录测试固件 Impeller 下载

> 注：开发板支持由上位机通过 RTS / DTR 自动复位与进入下载模式（含 AI Agent 自动迭代工作流），详见上文“主机控制复位与进入下载模式（RTS / DTR）”一节。

通过 USB Type-C 端口连上 USB 线，打开思澈科技的程序下载工具，选取相应的 COM 口和程序。

1. **下载模式**
   - 使用工具的自动下载功能时，DTR 控制 BOOT，RTS# 控制 U11 关断后恢复供电。若未进入下载模式，可按上文的操作流程手动控制 RTS / DTR。
2. **软件开发模式**
   - 下载完成后释放 DTR，再通过 RTS# 使主控重新上电，进入运行模式。打开串口查看应用程序日志。

**具体请参考**：[固件烧录工具 Impeller](https://wiki.sifli.com/tools/%E7%83%A7%E5%BD%95%E5%B7%A5%E5%85%B7.html)

### JLink SWD 工具下载与调试

<img src="assets/57DEVKIT-EPD_SWD_Adapter.png" width="80%" align="center" />

<div align="center"> SWD 调试器接线图 </div>

先按“调试接口”一节核对 SWD 引脚复用和 R27、R32、R29、R31 的配置。确认实板功能与测试点标注一致后，将 J-Link 的 SWD-CLK 接 **SWCLK1（PA_43）**，SWD-DIO 接 **SWDIO1（PA_44）**，GND 与开发板共地。确认调试器的 VCC 为目标电压参考输入后，将其接到开发板的 **VDD_3V3**。不要将调试器的供电输出直接接到主板电源。

### EPD 显示屏接口

SF32LB57-DevKit-EPD 支持 **8 位并行 EPD（电子墨水）显示接口**：

- 接口类型：34P、0.5 mm 间距 FPC 座（FPC1，AFC34-S34FIA-00）
- 数据总线：EPD_D0～EPD_D5 接 PA_28～PA_33，EPD_D6 / EPD_D7 接 PA_37 / PA_38
- 控制信号：CLK / LE / OE / SPH 接 PA_24～PA_27，GMODE 接 PA_02，CPV / STV 接 PA_40 / PA_41
- 屏幕逻辑电源为 TPS_3V3。**TPS65185RSLR** 提供 VPOS（+15 V）、VNEG（−15 V）、VGH（+28 V）、VGL（−20 V）和 VCOM（−2.5 V 至 −1.5 V）
- 前光由 **AW99703CSR** 驱动（FPC3，丝印 FL），支持 I²C 调光。使用屏幕前请确认 PA_43 / PA_44 已接回屏幕电源控制电路

**具体请参考：**[屏幕调试工具](https://wiki.sifli.com/tools/%E5%B1%8F%E5%B9%95%E6%A8%A1%E7%BB%84%E8%B0%83%E8%AF%95.html)

## 样品获取

零售样品与小批量可直接在淘宝购买，批量客户可发邮件到 <sales@sifli.com> 或淘宝找客服获取销售联系方式。参与开源可以免费申请样品，可加入 QQ 群 674699679 进行交流。

## 相关文档

- [SF32LB57x 芯片规格书](https://downloads.sifli.com/docs/Datasheet/57X/DS5702-SF32LB57X-%E8%8A%AF%E7%89%87%E6%8A%80%E6%9C%AF%E8%A7%84%E6%A0%BC%E4%B9%A6%20V0p2p3.pdf)
- [SF32LB57x 用户手册](https://downloads.sifli.com/docs/user%20manual/57/UM5701-SF32LB57x-%E7%94%A8%E6%88%B7%E6%89%8B%E5%86%8C%20V0p1p2.pdf)
- [SF32LB57x 硬件设计指南](https://wiki.sifli.com/hardware/SF32LB57x-HW-Application.html)
- [SF32LB57x 芯片简介](https://downloads.sifli.com/docs/Datasheet/%E5%B8%B8%E4%BE%9B%E7%94%B5/PB5702-SF32LB57X-%E4%BA%A7%E5%93%81%E7%AE%80%E4%BB%8B%20v0p4.pdf)
- [SF32LB57-DevKit-EPD 开发板硬件资料](https://downloads.sifli.com/hardware/files/documentation/ProPrj_SF32LB57-DevKit-EPD_2026-12-21.epro2)

---

**主板 V1.2 硬件变更（相对 V1.1）**

1. **主电源与 Wi-Fi 电源**：U11、U13 由 ETA3425D2G 更换为引脚兼容的 ETA3426D2G，单路输出电流由 600 mA 提升至 1.2 A，并新增电容 C85。
2. **屏幕电源中断**：因未使用 TPS65185（U3）的 INT# 开漏输出，移除上拉电阻 R41。
3. **屏幕电流测量**：将 R50（0 Ω）串接在 VBAT 与 TPS_VBAT 之间，便于测量屏幕电源电路的输入电流。
4. **屏幕逻辑供电**：启用 U3 内部的 3.3 V 电源开关。U3 的 45 脚接 VDD_3V3，46 脚输出 TPS_3V3，屏幕接口 FPC1 的 6 脚改由 TPS_3V3 供电。

**主板 V1.1 硬件变更**

1. **前光驱动**：U2 的 HVLED2 改接 WLED−，HVLED3 改接 CLED−；C27 由 1 µF 改为 4.7 µF。
2. **触摸屏接口**：FPC2 的线序反向排列（180° 调换）。CTP_RST 接 PA_01，CTP_INT 接 PA_39，CTP_SDA 接 PA_03，CTP_SCL 接 PA_04。
3. **电池充电**：R87 改为 1.5 kΩ，充电电流调整为约 666 mA。
4. **TF 卡供电**：新增负载开关 U14 及外围器件 C83、C84、R94、R95。PA_52 由 TPS_GOOD 改为 TF_PWR_EN，控制 TF 卡供电；插卡检测上拉电阻 R56 改为 1 MΩ。
5. **天线座**：JP1（BT）和 JP2（WF）均改用 IPEX 4 代天线座。
6. **Wi-Fi 模组**：U4 更换为 RSCD40LS-00，R52 改为不焊接，R53 改为焊接。
