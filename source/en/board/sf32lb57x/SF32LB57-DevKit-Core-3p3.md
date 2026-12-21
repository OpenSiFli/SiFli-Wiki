# SF32LB57-DevKit-Core-3p3 Development Board User Guide

## Board Versions

- `*-N1-V1.0.0` uses the SF32LB57ZUN3N6 with 1 MB of in-package NOR flash.
- `*-N16-V1.0.0` uses the SF32LB57ZUN7N6 with 16 MB of in-package NOR flash.

## 1. Board Overview

The SF32LB57-DevKit-Core-3p3 is a 30.88 mm × 68 mm development board based on the SiFli SF32LB57ZUN3N6 or SF32LB57ZUN7N6. Staggered holes along the edges hold pin headers in place without soldering. The board supports GPIO, UART, I2C, SPI, LCD, I2S, GPADC, PWM, and analog audio input and output.

```{image} assets/SF32LB57-DevKit-Core-3p3-Front_look.png
:width: 20%
:align: center
```

<div align="center"> Front view of the board </div>  <br>  <br>  <br>

```{image} assets/SF32LB57-DevKit-Core-3p3-Back_look.png
:width: 20%
:align: center
```

<div align="center"> Back view of the board </div>  <br>  <br>  <br>

## 2. Features

1. **Board variants**
    - **-N1** uses the SF32LB57ZUN3N6 with 1 MB of in-package NOR flash and a 72 MHz flash interface.
    - **-N16** uses the SF32LB57ZUN7N6 with 16 MB of in-package NOR flash.
2. **Crystals**
    - 48 MHz crystal
    - 32.768 kHz crystal
3. **Antennas**
    - Onboard PCB antenna
    - I-PEX antenna connector
4. **GPIO**
    - 37 GPIO pins
5. **UART, I2C, and GPTIM**
    - 3 × UART
    - 4 × I2C
    - 2 × GPTIM
    - The SF32LB57 series uses a routing matrix. Use the chip's pinmux settings to assign peripheral signals to GPIO pins. See the *SF32LB57 Pin Multiplexing Matrix* in the Hardware Knowledge Base (HKB) for the available mappings.
6. **SPI**
    - 2 × SPI
7. **GPADC**
    - 6 × GPADC
8. **Display**
    - 16-pin FPC connector with a 0.5 mm pitch
    - SPI, DSPI, and Quad SPI display interfaces, including QSPI in DDR mode
    - I2C touchscreen support
    - Direct connection to the **1.85-inch AMOLED module** via a 16-pin ribbon cable
9. **Audio**
    - Audio ADC input for an analog or MEMS microphone
    - PDM digital microphone input
    - Analog audio output. An external Class AB or Class D power amplifier is required to drive a speaker.
10. **USB**
    - USB Type-C to UART port with an onboard CH343P bridge for firmware flashing, software debugging, and power
    - USB 2.0 Full Speed (FS) signals on the pin headers
11. **Buttons**
    - One function button
    - One power button. Hold it for 10 seconds to reset the board.
12. **LED**
    - One WS2812B-2020-V6 RGB LED controlled by PA32
13. **Power**
    - Power input via USB Type-C
    - Onboard ETA5055V330DS2F LDO regulator that converts 5 V from VBUS to 3.3 V
    - MCU reset via the RTS# signal on the CH343P
    - Jumper selection of 1.8 V or 3.3 V for the MCU supply
    - Jumpers to select the external memory type and connect an ammeter in series to measure supply current
    - Power measurements for the MCU alone, the minimum system, or the entire board

### System Block Diagram

![SF32LB57-DevKit-Core-3p3 system block diagram](../../diagrams/sf32lb57-devkit-core-3p3.svg)

## 3. Pin Definitions

```{image} assets/SF32LB57-DevKit-Core-3p3-T-pinout.svg
:width: 100%
:align: center
```

<div align="center"> Board pinout (click to enlarge) </div>  <br>  <br>  <br>

### Pin Descriptions

The following tables list the pin assignments for the SF32LB57-DevKit-Core-3p3.

The dedicated alternate functions follow the *SF32LB57 Pin Multiplexing Matrix* in the HKB. The SF32LB57 can route UART, I2C, SPI, CAN, timer, PWM, I2S, PDM, LCDC, and DCMI signals to GPIO pins through its routing matrix. See the tables below and the HKB pinmux reference for each pin's dedicated alternate functions, analog signals, and wake-up capabilities.

<div align="center"> Left header (J1) </div>

```{table}
:align: center
:width: 100%
:widths: 10 16 64 10
:class: devkit-pin-table

|Pin|Name|Reset default and alternate functions|Pull|
|:--|:-----------------------|:-----------|------|
|1  | GND   | Ground                     |  |
|2  | PA_44 | **PA44**, SWDIO (HKB pinmux)                         | PD |
|3  | PA_43 | **PA43**, SWCLK (HKB pinmux)                         | PD |
|4  | PA_42 | **PA42**, SD1_DIO1, WKUP_PIN                          | PU |
|5  | PA_41 | **PA41**, SD1_DIO0, WKUP_PIN                          | PU |
|6  | PA_40 | **PA40**, SPI2_CS, SD1_CMD, WKUP_PIN                  | PU |
|7  | PA_39 | **PA39**, SPI2_CLK, SD1_CLK, WKUP_PIN                 | PU |
|8  | PA_38 | **PA38**, SPI2_DI, SD1_DIO3, WKUP_PIN, GPADC_CH10     | PD |
|9  | PA_37 | **PA37**, SPI2_DIO, SD1_DIO2, WKUP_PIN, GPADC_CH9     | PD |
|10 | PA_36 | **PA36**, USB_DM, WKUP_PIN, GPADC_CH8                 | PD |
|11 | PA_35 | **PA35**, USB_DP, WKUP_PIN, GPADC_CH7                 | PD |
|12 | PA_31 | **PA31**, SD2_CMD, GPADC_CH3                          | PD |
|13 | PA_30 | **PA30**, SD2_CLK, GPADC_CH2, EFUSE_PWR               | PD |
|14 | PA_29 | **PA29**, SPI1_CS, SD2_DIO3, GPADC_CH1                | PD |
|15 | PA_28 | **PA28**, SPI1_CLK, SD2_DIO2, GPADC_CH0               | PD |
|16 | GND   | Ground                     |  |
|17 | 3.3V  | 3.3 V supply. Use as an input when USB Type-C is disconnected or as an output when it is connected. |  |
|18 | PA_27 | **PA27**, SD1_DIO1, SD2_DIO1, RTC_CLK, LPTIM2_OUT, LPTIM2_OUTB | PU |
|19 | PA_26 | **PA26**, SD1_DIO0, SD2_DIO0, RTC_CLK, LPTIM2_OUT, LPTIM2_OUTB | PU |
|20 | PA_25 | **PA25**, SPI1_DI, SD1_CMD, SD2_CMD, RTC_CLK, LPTIM2_OUT, LPTIM2_OUTB, XTAL32K_EXT | PD |
|21 | PA_24 | **PA24**, SPI1_DIO, SD1_CLK, SD2_CLK, RTC_CLK, LPTIM2_OUT, LPTIM2_OUTB | PD |
|22 | PA_34 | **PA34**, WKUP_PIN, GPADC_CH6, reset on a long press of the power button                | PD |
|23 | PA_33 | **PA33**, SD2_DIO1, WKUP_PIN, GPADC_CH5                | PD |
|24 | PA_32 | **PA32**, SD2_DIO0, GPADC_CH4, WS2812B data              | PD |
```

<div align="center"> Right header (J2) </div>

```{table}
:align: center
:width: 100%
:widths: 10 16 64 10
:class: devkit-pin-table

|Pin|Name|Reset default and alternate functions|Pull|
|:--|:-----------------------|:-----------|------|
|1  | GND   | Ground                     |  |
|2  | PA_00 | **PA00**, LCDC1_SPI_RSTB, SD2_DIO2                    | PD |
|3  | PA_01 | **PA01**, SD2_DIO3                                    | PD |
|4  | PA_02 | **PA02**, LCDC1_SPI_TE, SD2_CLK                       | PD |
|5  | PA_03 | **PA03**, LCDC1_SPI_CS, SD2_CMD                       | PU |
|6  | PA_04 | **PA04**, LCDC1_SPI_CLK, SD2_DIO0                     | PD |
|7  | PA_05 | **PA05**, LCDC1_SPI_DIO0, SD2_DIO1                    | PD |
|8  | PA_06 | **PA06**, LCDC1_SPI_DIO1, SD1_DIO2                    | PD |
|9  | PA_07 | **PA07**, LCDC1_SPI_DIO2, SD1_DIO3                    | PD |
|10 | PA_08 | **PA08**, LCDC1_SPI_DIO3, SD1_CLK                     | PD |
|11 | PA_09 | **PA09**, SD1_CMD, ADC1N, TP_INT                      | PD |
|12 | MIC_ADC  | MIC_ADC_IN input           |  |
|13 | MIC_BIAS | Microphone bias voltage           |  |
|14 | DACP  | Analog audio output          |  |
|15 | DACN  | Analog audio output          |  |
|16 | GND   | Ground                    |  |
|17 | 1.8V  | 1.8 V supply. Use as an input when USB Type-C is disconnected or as an output when it is connected. |  |
|18 | PA_10 | **PA10**, SD1_DIO0, ADC2P, TP_RST                     | PD |
|19 | PA_11 | **PA11**, MPI3_CS2, SD1_DIO1, ADC2N, TP_SDA           | PU |
|20 | PA_20 | **PA20**, SWO, TP_SCL                                | PD |
|21 | PA_21 | **PA21** (general-purpose GPIO)                                 | PD |
|22 | PA_18 | **USART1_RXD** (debug UART), SWCLK (HKB pinmux)        | PU |
|23 | PA_19 | **USART1_TXD** (debug UART), SWDIO (HKB pinmux)        | PU |
|24 | 5V    | 5 V supply. Use as an input when USB Type-C is disconnected or as an output when it is connected. |  |
```

### 16-Pin QSPI FPC Connector

<div align="center"> 16-pin FPC signal assignments </div>

```{table}
:align: center
:width: 100%
:widths: 10 16 64 10
:class: devkit-pin-table

|Pin|Name|Reset default and alternate functions|Pull|
|:--|:-----------------------|:-----------|------|
|1  | GND    | Ground                        |      |
|2  | PA_00 | **PA00**, LCDC1_SPI_RSTB, SD2_DIO2   | PD   |
|3  | PA_01 | **PA01**, SD2_DIO3    | PD   |
|4  | PA_02 | **PA02**, LCDC1_SPI_TE, SD2_CLK   | PD   |
|5  | PA_03 | **PA03**, LCDC1_SPI_CS, SD2_CMD    | PU   |
|6  | PA_04 | **PA04**, LCDC1_SPI_CLK, SD2_DIO0   | PD   |
|7  | PA_05 | **PA05**, LCDC1_SPI_DIO0, SD2_DIO1    | PD   |
|8  | PA_06 | **PA06**, LCDC1_SPI_DIO1, SD1_DIO2   | PD   |
|9  | PA_07 | **PA07**, LCDC1_SPI_DIO2, SD1_DIO3    | PD   |
|10 | PA_08 | **PA08**, LCDC1_SPI_DIO3, SD1_CLK    | PD   |
|11 | 3.3V  | 3.3 V power output                  |      |
|12 | GND    | Ground                        |      |
|13 | PA_09 | **PA09**, SD1_CMD, ADC1N, TP_INT    | PD   |
|14 | PA_11 | **PA11**, MPI3_CS2, SD1_DIO1, ADC2N    | PU   |
|15 | PA_20 | **PA20**, SWO, TP_SCL    | PD   |
|16 | PA_10 | **PA10**, SD1_DIO0, ADC2P, TP_RST    | PD   |
```

## 4. Board Functions

### Power Supply

The board supports three power sources.

- USB Type-C port (default)
- 5 V and GND header pins
- 3.3 V and GND header pins

Use the USB Type-C port to power the board during debugging.

### LED Control

The board has one addressable RGB LED. Drive its data input on PA32 using the WS2812 protocol.

<div align="center"> LED control signal </div>

```{table}
:align: center
:width: 100%
:widths: 20 20 60
:class: devkit-simple-table

|LED|GPIO|Description|
|:--|:-----------------------|:-----------|
|WS2812B RGB LED| PA32 | WS2812 single-wire data input |
```

### External Flash

The MCU package includes NOR flash. The schematic also shows footprints for external memory and jumpers for boot configuration. Check the bill of materials for your board to see which components are fitted. The design supports the following memory types.

- SPI NOR flash in an 8 × 6 mm or 6 × 5 mm WSON8 package
- SPI NAND flash in an 8 × 6 mm WSON8 package
- SD NAND flash in an 8 × 6 mm WSON8 package
- eMMC

<div align="center"> Flash signal assignments </div>

```{table}
:align: center
:width: 100%
:widths: 10 16 64 10
:class: devkit-pin-table

|Pin|Name|Reset default and alternate functions|Pull|
|:--|:-----------------------|:-----------|------|
|1  | PA_12 | **PA12**, MPI3_CS, SD1_DIO2    | PU   |
|2  | PA_13 | **PA13**, MPI3_DIO1, SD1_DIO3    | PD   |
|3  | PA_14 | **PA14**, MPI3_DIO2, SD1_CLK   | PD   |
|4  | PA_15 | **PA15**, MPI3_DIO0, SD1_CMD   | PD   |
|5  | PA_16 | **PA16**, MPI3_CLK, SD1_DIO0    | PD   |
|6  | PA_17 | **PA17**, MPI3_DIO3, SD1_DIO1    | PD   |
```

<div align="center"> Flash configuration by board model </div>

```{table}
:align: center
:width: 100%
:widths: 42 28 30
:class: devkit-model-table

|Board model|MCU and in-package flash|External memory fitted|
|:--|:-----------------------|:-----------|
|SF32LB57-DevKit-Core-3p3-N1      | SF32LB57ZUN3N6, 1 MB SPI NOR flash  | None    |
|SF32LB57-DevKit-Core-3p3-N16     | SF32LB57ZUN7N6, 16 MB SPI NOR flash | None    |

```

### Buttons

Assign the functions of both buttons in software. KEY1 also triggers a hardware reset when held for 10 seconds.

<div align="center"> Button control signals </div>

```{table}
:align: center
:width: 100%
:widths: 20 20 60
:class: devkit-simple-table

|Button|GPIO|Description|
|:--|:-----------------------|:-----------|
|KEY1  | PA34    | Active high. Hold for 10 seconds to reset the board. |
|KEY2  | PA33    | Active high                |
```

### Flashing and Debugging

Connect a USB cable to the USB-to-UART port. Open the SiFli flashing tool and select the COM port and firmware image for your board.

1. **Flashing mode**
    - Select **BOOT** and power on the board. Once the board enters flashing mode, write the firmware to it.
2. **Software debugging mode**
    - Clear **BOOT** and power on the board. The board outputs logs over the serial port for debugging.
3. **Board reset**
    - Use the host tool to toggle the RTS# signal on the CH343P to reset the MCU.

For details, see the [Impeller firmware flashing tool guide](../../tools/烧录工具.md).

### LCD Interface

The board supports QSPI LCDs through a vertical 16-pin FPC connector with a 0.5 mm pitch, a flip-up latch, and bottom contacts. Check the pin assignments above. If the display has a different pinout, use an adapter cable or adapter board.

Connect the **1.85-inch AMOLED module** directly using a 16-pin FPC cable.

```{image} assets/57-FPC-16P-Adapter.png
:width: 80%
:align: center
```

<div align="center"> FPC adapter cable </div>  <br>  <br>  <br>

### Audio Expansion

The board requires an external microphone and a differential audio power amplifier.

- [Example electret microphone board](https://item.taobao.com/item.htm?id=891546819215&pisk=g3ttX5NYqXciCTxOKdu3mg2lmpDkD2vNvCJ7msfglBdphC1GiNsbdM6A3l1f5K6fDBOmQ1vj_IKAOG_2SsfGMip2wFhoq0vwQiSSZbmk_owrJgP_f1Ncdk6RDONxuxqpQiSjZbmoqdJwNSry3l6fdvBG3tsfGl1IpT6lcl_bfyNCT6sbfO__Ry6fhSZ1GIwIAtX8crZf5D_CnTIfGI6jpp1Fhi1j9jlAOR10DUgQANrLBEqbcHBORwv11a7-n97T3dfac9-NB05WC6Ebm14gj8ppIfEyKG-MwTAiAldJhL8fJnFIws-pdhTXL5hAXpAw2Gt-6lXhv1Q5d3M0z6xdsItORYqRoMtlPGTn8fbcXts1zek4SsTXe3IMsXrfsUpB9ax3tujWzBKAPgsr_3xJmCVlwt4tpna4uN6E_bxHypqU4QWdZAnYur7ELo49mA44uw-Pp_DtWrzV8X5..&spm=a21xtw.29178619.product_shelf.3.34d33772zuSkO1&skuId=5740404937614)
- [Example MEMS microphone board](https://detail.tmall.com/item.htm?id=814534179060&ns=1&pisk=g53Se-TCQTXSM7adOuA4GovZEnUEB2t27L5IsfeFzMU-hJej6Q2yx3DIcvH048eyZyZKpYHQxQ2UpJME90oW7FloZy4KRd8w7X1wqAH79uIJ9ZF_9IPRFEzkwy4pQd8w7bcu-A0VoWbdDSe0NMFKpuIvk72Y9gUKp-EY65W8JvHpksF3TaILvWIvG7VCJge8prBYaWILpvUpGje09yF-pyhh41NBV8cWwk_r8dRlbJwfJw3bMJDrGUSQ3cNSvRGRYjGxlNq7Bbef8d9YgqwQnVp2cjDr2YPmdF9bWcDjRlUBPOVSDfaYUPLRkzuowcEKWpjKNzwSpkiDCNP7zmZsP0AhHbHaFcUoT19rGkFsrzo2FNetfbnai2JcyJixv4ru-TpQKqGxyDsrmNy1kVsCGlbLGgAXGMjHuIb4G5SWKTq8i7Z2GI6-xObd8iRXGTnu2SV77IOfevf..&priceTId=213e054e17429838198525727ea59a&skuId=5678321102126&spm=a21n57.1.hoverItem.1&utparam=%7B%22aplus_abtest%22%3A%22730abba11fa183522caa7f9e2e59074c%22%7D&xxc=ad_ztc)
- [Example audio power amplifier board](https://item.taobao.com/item.htm?id=12602258834&pisk=g0_-U1DKS-2uuY_Ji_rm-FD4yzVGJofPMT5s-pvoAtBAOT9kKBTBGjOptDiCOpYdp9BpEHwyrwBvzZjo-L2yJ66MWR2gSPfPaF8QIRD0Vn9v5CJINvAShrTH9SVDsp5Pae8QIR4gS_kKdDDKAB9QMrOBteOBRHNYlBpjPBgWOxNv3KgWN3tWhrOkwQiCd3tjcBRHO0gIRKOX3BTBd9TQMs92OfrQpKGWK2I_ccEC086nR2_vwntcNLGv-ZOJCdCSx2gIYQKJC_94QNZ2_n1evwlEJnf5b9R1FYwpLZCfPG6_n0v5XBCGvOUs8IS5eZtdoWzNMUIAkUb7Lc5cMLt9oiq4EHYReGJwVoyVChCGjU7_HV9dVTWebw2ZzL1C_NSMWzHwwi19kgyOSNQhEAv9t0FARDoeVIyzIZjt6G1omIpgwynEYnPq-0Q3ZDoe0NRvI7E-YD-43&spm=a21xtw.29178619.product_shelf.2.654a20dbhEwOYd)

### PCB Component Locator

<a href="../../_static/SF32LB57-DevKit-Core-3p3-%E8%BE%85%E5%8A%A9%E7%84%8A%E6%8E%A5.html">SF32LB57-DevKit-Core-3p3 PCB component locator</a>

## 5. Obtaining Samples

You can purchase samples and small quantities from [Taobao](https://sifli.taobao.com/). For volume orders, email sales@sifli.com or ask Taobao customer service for a sales contact.

Open-source contributors can apply for free samples and join QQ group 674699679 for discussion.

## 6. Related Documents

- [SF32LB57X Datasheet](https://downloads.sifli.com/docs/Datasheet/57X/DS5702-SF32LB57X-Datasheet%20V0p2p3.pdf)
- [SF32LB57X User Manual](https://downloads.sifli.com/docs/user%20manual/57/UM5701-SF32LB57x-User%20Manual%20V0p1p1.pdf)
- [SF32LB57-DevKit-Core-3p3 Design Files](https://downloads.sifli.com/hardware/files/documentation/SF32LB57-DevKit-Core-3p3-V100_2026-10-25.zip)
- [Display adapter board design guide](../sf32lb52x/SF-DevKit-LCM-Adapter.md). For wiring, follow the 16-pin FPC pinout on this page.
- [SiFli Hardware Knowledge Base for Hardware Lookup and Schematic Review](https://github.com/OpenSiFli/SiFli-HKB)
