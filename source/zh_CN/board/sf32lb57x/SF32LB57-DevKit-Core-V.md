# SF32LB57-DevKit-Core-V 开发板使用指南

## 1. 开发板与芯片配置

SF32LB57-DevKit-Core-V V1.0 采用 SF32LB57 系列 BGA112 芯片。板上集成 USB 转串口、六轴运动传感器、RGB LED 和两个按键。两侧各有一排 24 针扩展接口，可连接显示屏、触摸控制器、模拟音频和其他 GPIO 外设。

原理图首页列出以下四种芯片配置。本版物料清单中的 U5 为 **SF32LB57ZVN7N6**。

| MCU 型号 | 合封 NOR Flash | 合封 OPI-PSRAM |
|---|---:|---:|
| SF32LB57ZVN3N6 | 1 MB | — |
| SF32LB57ZVN7N6 | 16 MB | — |
| SF32LB570VN7N6 | 16 MB | — |
| SF32LB579V6EN6 | 8 MB | 32 MB |

J1、J2 共引出 37 个以 PA 命名的 GPIO。PA28 至 PA38 对应 11 路外部模拟输入 GPADC_CH0 至 GPADC_CH10，PA33 至 PA42 支持唤醒。芯片的 BRF_ANT 经匹配网络接板载天线 L6，图纸另预留外接天线位置 SMA1。

```{figure} assets/SF32LB57-DevKit-Core-V-Front_look.png
:width: 30%
:align: center
:alt: Core-V 正面，示出 USB Type-C、按键和供电跳线

Core-V 正面
```

```{figure} assets/SF32LB57-DevKit-Core-V-Back_look.png
:width: 30%
:align: center
:alt: Core-V 背面，示出两侧排针丝印和配置标记

Core-V 背面
```

## 2. 供电与跳线

USB1 的 Type-C 电源脚接板上 **+5V**，也可从 **J2-24** 和 GND 引入 5 V。**J1-17 接 MCU 的 VBUS，J2-17 接 MCU 的 VBAT**。这两个针脚与 Type-C 的 +5V 分属不同网络，接线前请核对所装 MCU 的供电系列和跳线位置。

+5V 经 H5 向两路降压电路供电，U7 输出 VDD_3V3，U8 输出 VDD_4V0。另一支路经 H10 向两路 LDO 供电，U6 输出 LDO_3V3，U9 输出 LDO_1V8。下表按原理图第 2 页列出各三针跳线的连接，2 脚为公共端。更换跳线前先断电。

| 跳线 | 2 脚所接电源域 | 短接 1–2 | 短接 2–3 |
|---|---|---|---|
| H1 | PMU_PVDD | VDD_4V0（电池供电系列） | VDD_3V3（常规供电系列） |
| H12 | PMU_VSYS | VSYS_3V3（电池供电系列） | GND（常规供电系列） |
| H2 | VDDIO，GPIO 接口电平 | VDD_3V3 | LDO_1V8 |
| H3 | VDD_SA，合封存储器 SA 电源域 | VDD_3V3（Flash） | VDD18_VOUT（PSRAM） |
| H13 | VDD_SB，合封存储器 SB 电源域 | VDD_3V3（Flash） | VDD18_VOUT（PSRAM） |
| H11 | ANA_3V3，模拟电源 | VDD_3V3（Buck） | LDO_3V3（LDO） |

H1 与 H12 须按同一供电系列成对设置。H3、H13 分别按所装芯片 SA、SB 域的存储器类型选择。H2 选择的是 GPIO 电平，板载运动传感器的 I²C 上拉始终接 SENSOR_3V3。

## 3. 扩展排针

```{figure} assets/SF32LB57-DevKit-Core-V-T-pinout.svg
:width: 100%
:align: center
:alt: Core-V 正视图，标有 J1、J2 的针号、供电和信号

Core-V 排针定义（正视图）
```

两侧排针的 1 脚和 16 脚均为 GND。下表按连接器针号排列。GPIO 的 F0 功能为通用输入输出，F16 可通过矩阵路由 UART、I²C、SPI、CAN、定时器、PWM、I²S 或 PDM 等信号。表中列出 HKB《SF32LB57 引脚复用矩阵》中的专用功能及默认上下拉（PU 为上拉，PD 为下拉）。

### J1 左排针

```{table}
:widths: 7 17 26 42 8
:class: devkit-pin-table

| 针号 | 管脚 | 板上连接 | 专用复用 / 模拟功能 | 上下拉 |
|---:|---|---|---|---|
| 1 | GND | 接地 | — | — |
| 2 | PA44 | GPIO 扩展 | SWDIO | PD |
| 3 | PA43 | GPIO 扩展 | SWCLK | PD |
| 4 | PA42 | GPIO 扩展 | SD1_DIO1、WKUP_PIN | PU |
| 5 | PA41 | GPIO 扩展 | SD1_DIO0、WKUP_PIN | PU |
| 6 | PA40 | GPIO 扩展 | SPI2_CS、SD1_CMD、WKUP_PIN | PU |
| 7 | PA39 | GPIO 扩展 | SPI2_CLK、SD1_CLK、WKUP_PIN | PU |
| 8 | PA38 | GPIO 扩展 | SPI2_DI、SD1_DIO3、WKUP_PIN、GPADC_CH10 | PD |
| 9 | PA37 | GPIO 扩展 | SPI2_DIO、SD1_DIO2、WKUP_PIN、GPADC_CH9 | PD |
| 10 | PA36 | MCU USB D− | USB11_DM、WKUP_PIN、GPADC_CH8 | PD |
| 11 | PA35 | MCU USB D+ | USB11_DP、WKUP_PIN、GPADC_CH7 | PD |
| 12 | PA31 | GPIO 扩展 | SD2_CMD、GPADC_CH3 | PD |
| 13 | PA30 | GPIO 扩展 | SD2_CLK、EFUSE_PWR、GPADC_CH2 | PD |
| 14 | PA29 | GPIO 扩展 | SPI1_CS、SD2_DIO3、GPADC_CH1 | PD |
| 15 | PA28 | GPIO 扩展 | SPI1_CLK、SD2_DIO2、GPADC_CH0 | PD |
| 16 | GND | 接地 | — | — |
| 17 | VBUS | U5 K5（电池系列 VBUS，常规系列 NC3） | — | — |
| 18 | PA27 | GPIO 扩展 | SD1_DIO1、SD2_DIO1、RTC_CLK、LPTIM2_OUT、LPTIM2_OUTB | PU |
| 19 | PA26 | GPIO 扩展 | SD1_DIO0、SD2_DIO0、RTC_CLK、LPTIM2_OUT、LPTIM2_OUTB | PU |
| 20 | PA25 | GPIO 扩展 | SPI1_DI、SD1_CMD、SD2_CMD、RTC_CLK、LPTIM2_OUT、LPTIM2_OUTB、XTAL32K_EXT | PD |
| 21 | PA24 | GPIO 扩展 | SPI1_DIO、SD1_CLK、SD2_CLK、RTC_CLK、LPTIM2_OUT、LPTIM2_OUTB | PD |
| 22 | PA34 | KEY1 | WKUP_PIN、GPADC_CH6 | PD |
| 23 | PA33 | KEY2 | SD2_DIO1、WKUP_PIN、GPADC_CH5 | PD |
| 24 | PA32 | RGB LED 数据输入 | SD2_DIO0、GPADC_CH4 | PD |
```

### J2 右排针

```{table}
:widths: 7 17 26 42 8
:class: devkit-pin-table

| 针号 | 管脚 | 板上连接 | 专用复用 / 模拟功能 | 上下拉 |
|---:|---|---|---|---|
| 1 | GND | 接地 | — | — |
| 2 | PA00 | 屏复位 / BOOT | LCDC1_SPI_RSTB、SD2_DIO2 | PD |
| 3 | PA01 | 背光 PWM | SD2_DIO3 | PD |
| 4 | PA02 | 屏 TE | LCDC1_SPI_TE、SD2_CLK | PD |
| 5 | PA03 | 屏片选 | LCDC1_SPI_CS、SD2_CMD | PU |
| 6 | PA04 | 屏时钟 | LCDC1_SPI_CLK、SD2_DIO0 | PD |
| 7 | PA05 | 屏 D0 | LCDC1_SPI_DIO0、SD2_DIO1 | PD |
| 8 | PA06 | 屏 D1 | LCDC1_SPI_DIO1、SD1_DIO2 | PD |
| 9 | PA07 | 屏 D2 | LCDC1_SPI_DIO2、SD1_DIO3 | PD |
| 10 | PA08 | 屏 D3 | LCDC1_SPI_DIO3、SD1_CLK | PD |
| 11 | PA09 | 触摸中断 | SD1_CMD、ADC1N | PD |
| 12 | MIC_ADC_IN | 麦克风输入，经 C15 耦合至 PA55 / ADC1P | — | — |
| 13 | MIC_BIAS | 麦克风偏置，接 PA56 / MICBIAS | — | — |
| 14 | AU_DAC1P_OUT | 差分音频输出正端 | — | — |
| 15 | AU_DAC1N_OUT | 差分音频输出负端 | — | — |
| 16 | GND | 接地 | — | — |
| 17 | VBAT | U5 J4（电池系列 VBAT，常规系列 VBATS） | — | — |
| 18 | PA10 | 触摸复位 | SD1_DIO0、ADC2P | PD |
| 19 | PA11 | 触摸 SDA | MPI3_CS2、SD1_DIO1、ADC2N | PU |
| 20 | PA20 | 触摸 SCL | SWO | PD |
| 21 | PA21 | GPIO 扩展 | — | PD |
| 22 | PA18 | 调试串口 RXD | USART1_RXD、SWCLK | PU |
| 23 | PA19 | 调试串口 TXD | USART1_TXD、SWDIO | PU |
| 24 | +5V | USB1 的 5 V 电源网络 | — | — |
```

## 4. 板载功能

### 下载、日志和 SWD

使用 USB 数据线连接 USB1，选择 CH343P（U2）枚举的 COM 口。H4 接通串口桥电源，H7 连接 CH343P 的 RXD 与 MCU 的 PA19/TXD，H8 连接 CH343P 的 TXD 与 MCU 的 PA18/RXD。H9 连接串口桥的 VIO 与 CH_3V。

上位机可通过 DTR 驱动 Q1（AO3401A），经 R79 控制 PA00 上的 BOOT 电平，并通过 RTS# 控制 U7、U8 的使能以复位 MCU。PA00 同时连接 J2-2 的屏复位信号，外接屏时须留意上电采样时该线的电平。下载步骤见 [固件烧录工具 Impeller](../../tools/烧录工具)。

使用 SWD 调试时，可从 J1-3（PA43 / SWCLK）、J1-2（PA44 / SWDIO）和 GND 接线。使用 MCU 自带的 USB 全速接口时，D+ 接 J1-11（PA35），D− 接 J1-10（PA36）。板载 Type-C 的数据线接 CH343P。

### 六轴运动传感器

U10（LSM6DS3TR-C）集成三轴加速度计和三轴陀螺仪。R81（0 Ω）将 VDD_3V3 接至 SENSOR_3V3，为 U10 供电。SDA 和 SCL 各通过 2.2 kΩ 上拉至该电源。

| U10 信号 | MCU 管脚 | 用途 |
|---|---|---|
| SDA | PA46 | I²C 数据 |
| SCL | PA47 | I²C 时钟 |
| INT1 | PA49 | 传感器中断 |

U10 的 SA0 接地，按器件定义推得 **7 位 I²C 地址为 0x6A**。原理图第 4 页的地址注释为 0xD2，与接线不一致。首次调试可读取 WHO_AM_I（寄存器 0x0F），器件标识应为 0x6A。参见 [ST 官方驱动寄存器定义](https://github.com/STMicroelectronics/lsm6ds3tr-c-pid/blob/master/lsm6ds3tr-c_reg.h)。

### 显示、触摸与音频扩展

Core-V 的显示和触摸信号由 **J2 排针**引出。连接 QSPI 屏时，J2-2 至 J2-10 依次为复位、背光 PWM、TE、CS、CLK、D0、D1、D2、D3。触摸控制器的 INT、RST、SDA、SCL 分别接 J2-11、J2-18、J2-19、J2-20。接屏前按模组要求配置供电及 I/O 电平，FPC 屏需使用与其线序匹配的排针转接板。

模拟麦克风使用 J2-12（输入）和 J2-13（偏置）。外接差分音频功放时，将 J2-14、J2-15 分别接功放输入正端、负端，再由功放驱动扬声器。

### 按键、指示灯与时钟

| 器件 | 接线 | 操作 |
|---|---|---|
| KEY1（SW1） | PA34，J1-22 | 按下为高电平。PA34 支持电源键及硬件长按复位。 |
| KEY2（SW2） | PA33，J1-23 | 按下为高电平，功能由软件定义。 |
| RGB LED（U3） | PA32，J1-24 | 通过 R29 向 WS2812B-2020-V6 的 DI 发送单线颜色数据。 |

Y1 提供 48 MHz 主时钟。Y2 为 32.768 kHz 晶体，连接 PA22 和 PA23。

### 外置存储器焊盘

芯片的合封容量见第 1 节。板上的 U4 是另设的外置存储器焊盘，图纸标示参考器件 PY25Q128HA-WXH-IR，本版 BOM 未列 U4。焊盘兼容 SPI NOR（6 × 5 mm 或 8 × 6 mm）、SPI NAND 或 SD NAND（8 × 6 mm）。

| MCU 管脚 | MPI3 功能 | SD1 功能 | 默认上下拉 |
|---|---|---|---|
| PA12 | MPI3_CS | SD1_DIO2 | PU |
| PA13 | MPI3_DIO1 | SD1_DIO3 | PD |
| PA14 | MPI3_DIO2 | SD1_CLK | PD |
| PA15 | MPI3_DIO0 | SD1_CMD | PD |
| PA16 | MPI3_CLK | SD1_DIO0 | PD |
| PA17 | MPI3_DIO3 | SD1_DIO1 | PD |

图纸上的六根网络沿用 MPI2 字样，配置 SF32LB57 引脚复用时使用上表的 **MPI3** 或 **SD1**。原理图第 4 页的启动配置表指定 R15、R30 的装配组合，两者均不装为 SPI NOR，仅装 R15 为 SPI NAND，仅装 R30 为 SD NAND，两者均装为 eMMC。

## 5. 样品获取

零售样品与小批量可直接在[淘宝](https://sifli.taobao.com/)购买，批量客户可发邮件到sales@sifli.com或淘宝找客服获取销售联系方式。
参与开源可以免费申请样品，可加入QQ群674699679进行交流。

## 6. 相关文档

- [SF32LB57 系列规格书、用户手册与硬件设计指南](../../docs/product-index)
- [硬件知识库（含 SF32LB57 引脚复用矩阵）](https://github.com/OpenSiFli/SiFli-HKB)
