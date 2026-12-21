# SF32LB57-DevKit-Core-V开发板使用指南

## 开发板版本信息：

* *-3p3-N1-V1.0.0： 配置SF32LB57ZVN3N6芯片（内部合封1MB NOR Flash）
* *-3p3-N16-V1.0.0：配置SF32LB57ZVN7N6芯片（内部合封16MB NOR Flash）
* *-3p3-N32R16-V1.0.0：配置SF32LB57GVD776芯片（内部合封32MB NOR Flash + 16MB OPI-PSRAM）
* *-bat-N16-V1.0.0：配置SF32LB570VN7N6芯片（内部合封16MB NOR Flash）
* *-bat-N8R32-V1.0.0：配置SF32LB579V6EN6芯片（内部合封8MB NOR Flash + 32MB OPI-PSRAM）

## 1. 开发板概述

SF32LB57-DevKit-Core-V 是基于思澈科技 SF32LB57 BGA112 系列芯片的开发板，两侧各有一排 24 针扩展排针。开发板支持GPIO、UART、I2C、SPI、LCD、I2S、GPADC、PWM和模拟音频输入输出。

```{image} assets/SF32LB57-DevKit-Core-V-Front_look.png
:width: 20%
:align: center
```

<div align="center"> 开发板实物正面照 </div>  <br>  <br>  <br>

```{image} assets/SF32LB57-DevKit-Core-V-Back_look.png
:width: 20%
:align: center
```

<div align="center"> 开发板实物背面照 </div>  <br>  <br>  <br>

## 2. 特性列表

该开发板具有以下特性：

1. 芯片配置
    - SF32LB57ZVN3N6：合封 1 MB NOR Flash
    - SF32LB57ZVN7N6：合封 16 MB NOR Flash
    - SF32LB57GVD776：合封 32 MB NOR Flash 和 16 MB OPI-PSRAM
    - SF32LB570VN7N6：合封 16 MB NOR Flash
    - SF32LB579V6EN6：合封 8 MB NOR Flash 和 32 MB OPI-PSRAM
2. 晶体
    - 48MHz晶体
    - 32.768KHz晶体
3. 天线
    - 板载天线 L6
    - 预留外接天线座 SMA1
4. GPIO
    - J1 和 J2 共引出 37 个 GPIO
5. UART-I2C-GPTIM
    - 3x UART
    - 4x I2C
    - 2x GPTIM
    - 57系列GPIO采用矩阵路由，通用外设信号可按芯片Pinmux配置分配到GPIO；具体复用以HKB知识库《SF32LB57 引脚复用矩阵》为准
6. SPI
    - 2x SPI
7. GPADC
    - PA28 至 PA38 引出 11 路模拟输入（GPADC_CH0 至 GPADC_CH10）
8. 显示
    - J2 排针引出显示和触摸信号
    - SPI/DSPI/Quad SPI，支持DDR模式QSPI显示接口
    - 支持I2C接口的触摸屏
9. 音频
    - 支持音频ADC输入，可以接模拟麦克风或硅麦克风
    - 支持PDM数字麦克风输入
    - 模拟音频输出，需要外接Class-AB/D音频PA来驱动喇叭
10. USB
    - Type C-UART接口，板载CH343P串口芯片，实现程序下载和软件DEBUG，可供电
    - USB接口，支持USB2.0 FS，通过排针引出
11. 按键
    - 1x 功能按键
    - 1x 开关机按键，支持长按10s复位功能
12. LED灯
    - 1x WS2812B-2020-V6 RGB LED，由PA32控制
13. 电源
    - USB Type-C 或 J2-24 输入 5 V，板上 Buck 和 LDO 提供各路电源
    - 跳线可选择 MCU 供电系列、GPIO 电平、合封存储器电压及模拟电源，接法见“供电说明”
14. 六轴运动传感器
    - 板载 LSM6DS3TR-C（U10），集成三轴加速度计和三轴陀螺仪
    - I²C 的 SDA 接 PA46，SCL 接 PA47，INT1 接 PA49。SDA、SCL 分别通过 2.2 kΩ 上拉到 SENSOR_3V3
    - SA0 接至 SENSOR_3V3，对应 7 位地址 `0x6B`（写地址字节 `0xD6`）。原理图第 4 页的地址注释 `0xD2` 与接线不符。[器件寄存器定义](https://github.com/STMicroelectronics/lsm6ds3tr-c-pid/blob/master/lsm6ds3tr-c_reg.h)

### 系统框图

![SF32LB57-DevKit-Core-V 开发板系统框图](../../diagrams/sf32lb57-devkit-core-v.svg)

## 3. 管脚定义

```{image} assets/SF32LB57-DevKit-Core-V-T-pinout.svg
:width: 100%
:align: center
```

<div align="center"> 开发板Pinout（点击放大） </div>  <br>  <br>  <br>

### 管脚详细描述

下表为 SF32LB57-DevKit-Core-V 开发板管脚的详细描述。

表中列出的专用复用功能依据HKB知识库《SF32LB57 引脚复用矩阵》。SF32LB57采用矩阵路由，UART、I2C、SPI、CAN、定时器、PWM、I2S、PDM、LCDC和DCMI等矩阵信号可路由到GPIO；各引脚的专用复用及模拟/唤醒功能见下表和HKB Pinmux。

<div align="center"> LEFT PIN（J1）管脚描述表 </div>

```{table}
:align: center
:width: 100%
:widths: 10 16 64 10
:class: devkit-pin-table

|管脚|管脚名称|复位默认及复用功能|上下拉|
|:--|:-----------------------|:-----------|------|
|1  | GND   | 接地                     |  |
|2  | PA_44 | **PA44**、SWDIO（HKB Pinmux）                         | PD |
|3  | PA_43 | **PA43**、SWCLK（HKB Pinmux）                         | PD |
|4  | PA_42 | **PA42**、SD1_DIO1、WKUP_PIN                          | PU |
|5  | PA_41 | **PA41**、SD1_DIO0、WKUP_PIN                          | PU |
|6  | PA_40 | **PA40**、SPI2_CS、SD1_CMD、WKUP_PIN                  | PU |
|7  | PA_39 | **PA39**、SPI2_CLK、SD1_CLK、WKUP_PIN                 | PU |
|8  | PA_38 | **PA38**、SPI2_DI、SD1_DIO3、WKUP_PIN、GPADC_CH10     | PD |
|9  | PA_37 | **PA37**、SPI2_DIO、SD1_DIO2、WKUP_PIN、GPADC_CH9     | PD |
|10 | PA_36 | **PA36**、USB11_DM、WKUP_PIN、GPADC_CH8                 | PD |
|11 | PA_35 | **PA35**、USB11_DP、WKUP_PIN、GPADC_CH7                 | PD |
|12 | PA_31 | **PA31**、SD2_CMD、GPADC_CH3                          | PD |
|13 | PA_30 | **PA30**、SD2_CLK、GPADC_CH2、EFUSE_PWR               | PD |
|14 | PA_29 | **PA29**、SPI1_CS、SD2_DIO3、GPADC_CH1                | PD |
|15 | PA_28 | **PA28**、SPI1_CLK、SD2_DIO2、GPADC_CH0               | PD |
|16 | GND   | 接地                     |  |
|17 | VBUS | 接 MCU K5（电池供电系列为 VBUS，常规供电系列为 NC3） |  |
|18 | PA_27 | **PA27**、SD1_DIO1、SD2_DIO1、RTC_CLK、LPTIM2_OUT、LPTIM2_OUTB | PU |
|19 | PA_26 | **PA26**、SD1_DIO0、SD2_DIO0、RTC_CLK、LPTIM2_OUT、LPTIM2_OUTB | PU |
|20 | PA_25 | **PA25**、SPI1_DI、SD1_CMD、SD2_CMD、RTC_CLK、LPTIM2_OUT、LPTIM2_OUTB、XTAL32K_EXT | PD |
|21 | PA_24 | **PA24**、SPI1_DIO、SD1_CLK、SD2_CLK、RTC_CLK、LPTIM2_OUT、LPTIM2_OUTB | PD |
|22 | PA_34 | **PA34**、WKUP_PIN、GPADC_CH6、电源键长按复位                | PD |
|23 | PA_33 | **PA33**、SD2_DIO1、WKUP_PIN、GPADC_CH5                | PD |
|24 | PA_32 | **PA32**、SD2_DIO0、GPADC_CH4、WS2812B数据              | PD |
```

<div align="center"> RIGHT PIN（J2）管脚描述表 </div>

```{table}
:align: center
:width: 100%
:widths: 10 16 64 10
:class: devkit-pin-table

|管脚|管脚名称|复位默认及复用功能|上下拉|
|:--|:-----------------------|:-----------|------|
|1  | GND   | 接地                     |  |
|2  | PA_00 | **PA00**、LCDC1_SPI_RSTB、SD2_DIO2                    | PD |
|3  | PA_01 | **PA01**、SD2_DIO3                                    | PD |
|4  | PA_02 | **PA02**、LCDC1_SPI_TE、SD2_CLK                       | PD |
|5  | PA_03 | **PA03**、LCDC1_SPI_CS、SD2_CMD                       | PU |
|6  | PA_04 | **PA04**、LCDC1_SPI_CLK、SD2_DIO0                     | PD |
|7  | PA_05 | **PA05**、LCDC1_SPI_DIO0、SD2_DIO1                    | PD |
|8  | PA_06 | **PA06**、LCDC1_SPI_DIO1、SD1_DIO2                    | PD |
|9  | PA_07 | **PA07**、LCDC1_SPI_DIO2、SD1_DIO3                    | PD |
|10 | PA_08 | **PA08**、LCDC1_SPI_DIO3、SD1_CLK                     | PD |
|11 | PA_09 | **PA09**、SD1_CMD、ADC1N、TP_INT                      | PD |
|12 | MIC_ADC_IN | 模拟麦克风输入，经 C15 耦合至 PA55 / ADC1P           |  |
|13 | MIC_BIAS | MIC偏置电压           |  |
|14 | AU_DAC1P_OUT | 差分音频输出正端          |  |
|15 | AU_DAC1N_OUT | 差分音频输出负端          |  |
|16 | GND   | 接地                    |  |
|17 | VBAT | 接 MCU J4（电池供电系列为 VBAT，常规供电系列为 VBATS） |  |
|18 | PA_10 | **PA10**、SD1_DIO0、ADC2P、TP_RST                     | PD |
|19 | PA_11 | **PA11**、MPI3_CS2、SD1_DIO1、ADC2N、TP_SDA           | PU |
|20 | PA_20 | **PA20**、SWO、TP_SCL                                | PD |
|21 | PA_21 | **PA21**（通用GPIO）                                 | PD |
|22 | PA_18 | **PA18**、USART1_RXD（调试串口）、SWCLK（HKB Pinmux）        | PU |
|23 | PA_19 | **PA19**、USART1_TXD（调试串口）、SWDIO（HKB Pinmux）        | PU |
|24 | +5V | 与 USB Type-C 的 5 V 电源脚相连 |  |
```

### QSPI 显示和触摸接口定义

Core-V 将显示和触摸信号引至 J2 排针。下表按 J2 针号列出接线，供连接屏幕或制作转接板时查阅。

```{table}
:align: center
:width: 100%
:widths: 18 18 64
:class: devkit-pin-table

|J2 针号|MCU 管脚|板上信号及用途|
|:--|:--|:--|
|2 | PA00 | LCD_RSTB，屏复位，与 BOOT 共用 |
|3 | PA01 | BL_PWM，背光控制 |
|4 | PA02 | LCD_TE，屏幕刷新同步 |
|5 | PA03 | LCD_CS，片选 |
|6 | PA04 | LCD_CLK，时钟 |
|7 | PA05 | LCD_D0，数据 0 |
|8 | PA06 | LCD_D1，数据 1 |
|9 | PA07 | LCD_D2，数据 2 |
|10 | PA08 | LCD_D3，数据 3 |
|11 | PA09 | TP_INT，触摸中断 |
|18 | PA10 | TP_RST，触摸复位 |
|19 | PA11 | TP_SDA，触摸 I²C 数据 |
|20 | PA20 | TP_SCL，触摸 I²C 时钟 |
```

## 4. 功能介绍

### 供电说明

调试时可通过 USB Type-C 接口供电。使用外部 5 V 电源时，断开 USB 供电，将 5 V 接 J2-24，地接 J1 或 J2 的 1 脚或 16 脚。J1-17（VBUS）和 J2-17（VBAT）分别连到 MCU 的电源管脚，接线前请核对所装芯片的供电系列。

+5V 经 H5 接到 U7、U8 两路 Buck，分别输出 VDD_3V3 和 VDD_4V0。+5V 经 H10 接到 U6、U9 两路 LDO，分别输出 LDO_3V3 和 LDO_1V8。下表中的跳线均以 2 脚为公共端，请在断电后更换跳线。

| 跳线 | 2 脚所接电源域 | 短接 1–2 | 短接 2–3 |
|---|---|---|---|
| H1 | PMU_PVDD | VDD_4V0（电池供电系列） | VDD_3V3（常规供电系列） |
| H12 | PMU_VSYS | VSYS_3V3（电池供电系列） | GND（常规供电系列） |
| H2 | VDDIO，GPIO 接口电平 | VDD_3V3 | LDO_1V8 |
| H3 | VDD_SA，合封存储器 SA 电源域 | VDD_3V3（Flash） | VDD18_VOUT（PSRAM） |
| H13 | VDD_SB，合封存储器 SB 电源域 | VDD_3V3（Flash） | VDD18_VOUT（PSRAM） |
| H11 | ANA_3V3，模拟电源 | VDD_3V3（Buck） | LDO_3V3（LDO） |

H1 与 H12 须按同一供电系列成对设置。H3、H13 分别按所装芯片 SA、SB 域的存储器类型选择。H2 选择的是 GPIO 电平，板载运动传感器的 I²C 上拉始终接 SENSOR_3V3。

```{image} assets/SF32LB57-DevKit-Core-V-bat-N8R32-powersupply.svg
:width: 100%
:align: center
```

<div align="center"> bat-N8R32版本跳线帽接法（点击放大） </div>  <br>  <br>

```{image} assets/SF32LB57-DevKit-Core-V-bat-N16-powersupply.svg
:width: 100%
:align: center
```

<div align="center"> bat-N16版本跳线帽接法（点击放大） </div>  <br>  <br>

```{image} assets/SF32LB57-DevKit-Core-V-3p3-N1-N16-powersupply.svg
:width: 100%
:align: center
```

<div align="center"> 3p3-N1和3p3-N16版本跳线帽接法（点击放大） </div>  <br>  <br>

```{image} assets/SF32LB57-DevKit-Core-V-3p3-N32R16-powersupply.svg
:width: 100%
:align: center
```

<div align="center"> 3p3-N32R16版本跳线帽接法（点击放大） </div>  <br>  <br>

### LED控制

开发板板载1颗可寻址RGB LED，数据输入连接PA32，使用WS2812协议控制。

<div align="center"> LED灯信号控制表 </div>

```{table}
:align: center
:width: 100%
:widths: 20 20 60
:class: devkit-simple-table

|LED编号|对应GPIO|描述|
|:--|:-----------------------|:-----------|
|WS2812B RGB LED| PA32 | WS2812单线数据输入 |
```

### 外置Flash

芯片已合封 NOR Flash。外置存储焊位 U4 支持以下器件，本版物料清单未列装 U4。

- SPI NOR Flash，WSON8-8x6mm或WSON8-6x5mm
- SPI NAND Flash，WSON8-8x6mm
- SD NAND Flash，WSON8-8x6mm

外置存储启动类型由 R15、R30 的装配组合选择。两者均不装为 SPI NOR，仅装 R15 为 SPI NAND，仅装 R30 为 SD NAND，两者均装为 eMMC。eMMC 为启动配置选项，U4 为 8 引脚焊位。

<div align="center"> Flash信号定义 </div>

```{table}
:align: center
:width: 100%
:widths: 10 16 64 10
:class: devkit-pin-table

|管脚|管脚名称|复位默认及复用功能|上下拉|
|:--|:-----------------------|:-----------|------|
|1  | PA_12 | **PA12**、MPI3_CS、SD1_DIO2    | PU   |
|2  | PA_13 | **PA13**、MPI3_DIO1、SD1_DIO3    | PD   |
|3  | PA_14 | **PA14**、MPI3_DIO2、SD1_CLK   | PD   |
|4  | PA_15 | **PA15**、MPI3_DIO0、SD1_CMD   | PD   |
|5  | PA_16 | **PA16**、MPI3_CLK、SD1_DIO0    | PD   |
|6  | PA_17 | **PA17**、MPI3_DIO3、SD1_DIO1    | PD   |
```

<div align="center"> 板型和Flash信息对应表 </div>

```{table}
:align: center
:width: 100%
:widths: 42 28 30
:class: devkit-model-table

|开发板支持的 MCU|合封存储规格|外置存储|
|:--|:--|:--|
|SF32LB57ZVN3N6 | 1 MB NOR Flash | U4 预留 |
|SF32LB57ZVN7N6 | 16 MB NOR Flash | U4 预留 |
|SF32LB57GVD776 | 32 MB NOR Flash + 16 MB OPI-PSRAM | U4 预留 |
|SF32LB570VN7N6 | 16 MB NOR Flash | U4 预留 |
|SF32LB579V6EN6 | 8 MB NOR Flash + 32 MB OPI-PSRAM | U4 预留 |
```

### 按键

开发板板载2个按键，需要软件自定义功能，其中KEY1支持硬件长按10秒复位功能，开发者可参考下表进行对应管脚的控制。

<div align="center"> 按键信号控制表 </div>

```{table}
:align: center
:width: 100%
:widths: 20 20 60
:class: devkit-simple-table

|按键编号|对应GPIO|描述|
|:--|:-----------------------|:-----------|
|KEY1  | PA34    | 高电平有效，支持长按10秒复位 |
|KEY2  | PA33    | 高电平有效                |
```

### 下载和调试

H4 接通 CH343P 供电，H7、H8 分别接通 MCU 的 PA19（TXD）和 PA18（RXD），H9 将 CH343P 的 VIO 接至 CH_3V。通过 USB Type-C 接口连接数据线，打开思澈科技的程序下载工具，选取相应的COM口和程序。

1. 下载模式
    - 勾选BOOT项，上电，开机后进入下载模式，就可以完成程序的下载。
2. 软件开发模式
    - 去掉BOOT项，上电，开机后进入串口log打印模式，便进入软件调试模式。
3. 开发板复位
    - 上位机通过 CH343P 的 RTS# 控制 U7、U8 的使能以复位 MCU。DTR 经 Q1、R79 控制 PA00 的 BOOT 电平，外接屏幕时需留意 J2-2 在复位期间的电平。

使用 SWD 调试时，SWCLK 接 J1-3（PA43），SWDIO 接 J1-2（PA44），并连接 GND。

**具体请参考&emsp;[固件烧录工具 Impeller](../../tools/烧录工具)**

### LCD显示屏接口

开发板通过 J2 排针连接 QSPI 显示屏，板上没有 16 针 FPC 插座。使用 FPC 屏时，请按上文“QSPI 显示和触摸接口定义”选择或制作转接板，并核对屏幕的供电和 I/O 电平。

### 音频扩展

外接模拟麦克风时，信号接 J2-12，偏置接 J2-13。外接差分音频功放时，将 J2-14、J2-15 分别接至功放输入正端、负端，再由功放驱动喇叭。

- [参考驻极体麦克风板](https://item.taobao.com/item.htm?id=891546819215&pisk=g3ttX5NYqXciCTxOKdu3mg2lmpDkD2vNvCJ7msfglBdphC1GiNsbdM6A3l1f5K6fDBOmQ1vj_IKAOG_2SsfGMip2wFhoq0vwQiSSZbmk_owrJgP_f1Ncdk6RDONxuxqpQiSjZbmoqdJwNSry3l6fdvBG3tsfGl1IpT6lcl_bfyNCT6sbfO__Ry6fhSZ1GIwIAtX8crZf5D_CnTIfGI6jpp1Fhi1j9jlAOR10DUgQANrLBEqbcHBORwv11a7-n97T3dfac9-NB05WC6Ebm14gj8ppIfEyKG-MwTAiAldJhL8fJnFIws-pdhTXL5hAXpAw2Gt-6lXhv1Q5d3M0z6xdsItORYqRoMtlPGTn8fbcXts1zek4SsTXe3IMsXrfsUpB9ax3tujWzBKAPgsr_3xJmCVlwt4tpna4uN6E_bxHypqU4QWdZAnYur7ELo49mA44uw-Pp_DtWrzV8X5..&spm=a21xtw.29178619.product_shelf.3.34d33772zuSkO1&skuId=5740404937614)
- [参考MEMS麦克风板](https://detail.tmall.com/item.htm?id=814534179060&ns=1&pisk=g53Se-TCQTXSM7adOuA4GovZEnUEB2t27L5IsfeFzMU-hJej6Q2yx3DIcvH048eyZyZKpYHQxQ2UpJME90oW7FloZy4KRd8w7X1wqAH79uIJ9ZF_9IPRFEzkwy4pQd8w7bcu-A0VoWbdDSe0NMFKpuIvk72Y9gUKp-EY65W8JvHpksF3TaILvWIvG7VCJge8prBYaWILpvUpGje09yF-pyhh41NBV8cWwk_r8dRlbJwfJw3bMJDrGUSQ3cNSvRGRYjGxlNq7Bbef8d9YgqwQnVp2cjDr2YPmdF9bWcDjRlUBPOVSDfaYUPLRkzuowcEKWpjKNzwSpkiDCNP7zmZsP0AhHbHaFcUoT19rGkFsrzo2FNetfbnai2JcyJixv4ru-TpQKqGxyDsrmNy1kVsCGlbLGgAXGMjHuIb4G5SWKTq8i7Z2GI6-xObd8iRXGTnu2SV77IOfevf..&priceTId=213e054e17429838198525727ea59a&skuId=5678321102126&spm=a21n57.1.hoverItem.1&utparam=%7B%22aplus_abtest%22%3A%22730abba11fa183522caa7f9e2e59074c%22%7D&xxc=ad_ztc)
- [参考音频功放板](https://item.taobao.com/item.htm?id=12602258834&pisk=g0_-U1DKS-2uuY_Ji_rm-FD4yzVGJofPMT5s-pvoAtBAOT9kKBTBGjOptDiCOpYdp9BpEHwyrwBvzZjo-L2yJ66MWR2gSPfPaF8QIRD0Vn9v5CJINvAShrTH9SVDsp5Pae8QIR4gS_kKdDDKAB9QMrOBteOBRHNYlBpjPBgWOxNv3KgWN3tWhrOkwQiCd3tjcBRHO0gIRKOX3BTBd9TQMs92OfrQpKGWK2I_ccEC086nR2_vwntcNLGv-ZOJCdCSx2gIYQKJC_94QNZ2_n1evwlEJnf5b9R1FYwpLZCfPG6_n0v5XBCGvOUs8IS5eZtdoWzNMUIAkUb7Lc5cMLt9oiq4EHYReGJwVoyVChCGjU7_HV9dVTWebw2ZzL1C_NSMWzHwwi19kgyOSNQhEAv9t0FARDoeVIyzIZjt6G1omIpgwynEYnPq-0Q3ZDoe0NRvI7E-YD-43&spm=a21xtw.29178619.product_shelf.2.654a20dbhEwOYd)

### PCB元件位置查询

<a href="../../_static/SF32LB57-DevKit-Core-V-辅助焊接.html">SF32LB57-DevKit-Core-V-PCB</a>

## 5. 样品获取

零售样品与小批量可直接在[淘宝](https://sifli.taobao.com/)购买，批量客户可发邮件到sales@sifli.com或淘宝找客服获取销售联系方式。
参与开源可以免费申请样品，可加入QQ群674699679进行交流。

## 6. 相关文档

- [SF32LB57X 芯片技术规格书（3.3 V 供电）](https://downloads.sifli.com/docs/Datasheet/57X/DS5702-SF32LB57X-%E8%8A%AF%E7%89%87%E6%8A%80%E6%9C%AF%E8%A7%84%E6%A0%BC%E4%B9%A6%20%20V0p2p3.pdf)
- [SF32LB57x 芯片技术规格书（锂电池供电）](https://downloads.sifli.com/docs/Datasheet/57x/DS5701-SF32LB57x-%E8%8A%AF%E7%89%87%E6%8A%80%E6%9C%AF%E8%A7%84%E6%A0%BC%E4%B9%A6%20V0p2p3.pdf)
- [SF32LB57X用户手册](https://downloads.sifli.com/docs/user%20manual/57/UM5701-SF32LB57x-%E7%94%A8%E6%88%B7%E6%89%8B%E5%86%8C%20V0p1p1.pdf)
- [SF32LB57-DevKit-Core-V设计图纸](https://downloads.sifli.com/hardware/files/documentation/SF32LB57-DevKit-Core-V-V100_2026-12-03.zip)
- [显示屏转接板制作指南](../sf32lb52x/SF-DevKit-LCM-Adapter.md)（制作方法参考，接线请以本页的 J2 排针定义为准）
- [硬件知识库-查询信息和原理图审图](https://github.com/OpenSiFli/SiFli-HKB)
