# SF32LB57-DevKit-Core-V Development Board User Guide

## Board Versions

* `*-3p3-N1-V1.0.0` uses the SF32LB57ZVN3N6 with 1 MB of in-package NOR flash.
* `*-3p3-N16-V1.0.0` uses the SF32LB57ZVN7N6 with 16 MB of in-package NOR flash.
* `*-3p3-N32R16-V1.0.0` uses the SF32LB57GVD776 with 32 MB of NOR flash and 16 MB of OPI-PSRAM in the same package.
* `*-bat-N16-V1.0.0` uses the SF32LB570VN7N6 with 16 MB of in-package NOR flash.
* `*-bat-N8R32-V1.0.0` uses the SF32LB579V6EN6 with 8 MB of NOR flash and 32 MB of OPI-PSRAM in the same package.

## 1. Board Overview

The SF32LB57-DevKit-Core-V is based on SiFli’s SF32LB57 series of MCUs in the BGA112 package. It has a 24-pin expansion header on each side and supports GPIO, UART, I2C, SPI, LCD, I2S, GPADC, PWM, and analog audio input and output.

```{image} assets/SF32LB57-DevKit-Core-V-Front_look.png
:width: 20%
:align: center
```

<div align="center"> Front view of the board </div>  <br>  <br>  <br>

```{image} assets/SF32LB57-DevKit-Core-V-Back_look.png
:width: 20%
:align: center
```

<div align="center"> Rear view of the board </div>  <br>  <br>  <br>

## 2. Features

The board provides the following features.

1. MCU options and in-package memory
    - SF32LB57ZVN3N6 with 1 MB of NOR flash
    - SF32LB57ZVN7N6 with 16 MB of NOR flash
    - SF32LB57GVD776 with 32 MB of NOR flash and 16 MB of OPI-PSRAM
    - SF32LB570VN7N6 with 16 MB of NOR flash
    - SF32LB579V6EN6 with 8 MB of NOR flash and 32 MB of OPI-PSRAM
2. Crystals
    - 48 MHz crystal
    - 32.768 kHz crystal
3. Antennas
    - Onboard antenna L6
    - Footprint for an external antenna connector (SMA1)
4. GPIO
    - J1 and J2 expose a total of 37 GPIOs.
5. UART, I2C, and GPTIM
    - 3 UARTs
    - 4 I2C interfaces
    - 2 GPTIM timers
    - The SF32LB57 GPIO matrix routes peripheral signals to GPIOs according to the MCU pinmux configuration. For the available assignments, see the *SF32LB57 Pin Multiplexing Matrix* in the SiFli Hardware Knowledge Base (HKB).
6. SPI
    - 2 SPI interfaces
7. GPADC
    - PA28 through PA38 provide 11 analog inputs (GPADC_CH0 through GPADC_CH10).
8. Display
    - J2 exposes the display and touch signals.
    - SPI, DSPI, and Quad SPI display interfaces, including QSPI in DDR mode
    - I2C touch panel support
9. Audio
    - Audio ADC input for an analog microphone, including an analog MEMS microphone
    - PDM digital microphone input
    - Analog audio output. An external Class AB or Class D power amplifier is required to drive a speaker.
10. USB
    - USB Type-C port with an onboard CH343P USB-to-UART bridge for firmware flashing and debugging. This port can also power the board.
    - USB 2.0 full-speed (FS) interface on the expansion header
11. Buttons
    - One user button
    - One power button. Hold it for 10 seconds to reset the board.
12. LED
    - One WS2812B-2020-V6 RGB LED controlled by PA32
13. Power supply
    - A 5 V input from USB Type-C or J2-24 feeds the onboard buck converters and low-dropout regulators (LDOs).
    - Jumpers select the MCU supply configuration, GPIO voltage, in-package memory voltages, and analog supply. See *Power Supply* for the settings.
14. Six-axis motion sensor
    - The onboard LSM6DS3TR-C (U10) combines a three-axis accelerometer and a three-axis gyroscope.
    - The I²C data line (SDA) connects to PA46, the clock line (SCL) to PA47, and INT1 to PA49. SDA and SCL each have a 2.2 kΩ pull-up to SENSOR_3V3.
    - SA0 connects to SENSOR_3V3, giving a 7-bit address of `0x6B` (write address byte `0xD6`). The `0xD2` annotation on page 4 of the schematic conflicts with this wiring. See the [device register definitions](https://github.com/STMicroelectronics/lsm6ds3tr-c-pid/blob/master/lsm6ds3tr-c_reg.h).

### System Block Diagram

![SF32LB57-DevKit-Core-V system block diagram](../../diagrams/sf32lb57-devkit-core-v.svg)

## 3. Pin Definitions

```{image} assets/SF32LB57-DevKit-Core-V-T-pinout.svg
:width: 100%
:align: center
```

<div align="center"> Board pinout (click to enlarge) </div>  <br>  <br>  <br>

### Pin Descriptions

The following tables list the pins on the SF32LB57-DevKit-Core-V expansion headers.

The dedicated alternate functions follow the *SF32LB57 Pin Multiplexing Matrix* in the HKB. The GPIO matrix can route UART, I2C, SPI, CAN, timer, PWM, I2S, PDM, LCDC, and DCMI signals to GPIOs. See the tables below and the HKB pinmux reference for the dedicated alternate functions, analog functions, and wake-up capabilities of each pin.

<div align="center"> Left header (J1) </div>

```{table}
:align: center
:width: 100%
:widths: 10 16 64 10
:class: devkit-pin-table

| Pin | Pin name | Reset default and alternate functions | Pull |
|:--|:-----------------------|:-----------|------|
|1 | GND | Ground | |
|2 | PA_44 | **PA44**, SWDIO (HKB Pinmux) | PD |
|3 | PA_43 | **PA43**, SWCLK (HKB Pinmux) | PD |
|4 | PA_42 | **PA42**, SD1_DIO1, WKUP_PIN | PU |
|5 | PA_41 | **PA41**, SD1_DIO0, WKUP_PIN | PU |
|6 | PA_40 | **PA40**, SPI2_CS, SD1_CMD, WKUP_PIN | PU |
|7 | PA_39 | **PA39**, SPI2_CLK, SD1_CLK, WKUP_PIN | PU |
|8 | PA_38 | **PA38**, SPI2_DI, SD1_DIO3, WKUP_PIN, GPADC_CH10 | PD |
|9 | PA_37 | **PA37**, SPI2_DIO, SD1_DIO2, WKUP_PIN, GPADC_CH9 | PD |
|10 | PA_36 | **PA36**, USB11_DM, WKUP_PIN, GPADC_CH8 | PD |
|11 | PA_35 | **PA35**, USB11_DP, WKUP_PIN, GPADC_CH7 | PD |
|12 | PA_31 | **PA31**, SD2_CMD, GPADC_CH3 | PD |
|13 | PA_30 | **PA30**, SD2_CLK, GPADC_CH2, EFUSE_PWR | PD |
|14 | PA_29 | **PA29**, SPI1_CS, SD2_DIO3, GPADC_CH1 | PD |
|15 | PA_28 | **PA28**, SPI1_CLK, SD2_DIO2, GPADC_CH0 | PD |
|16 | GND | Ground | |
|17 | VBUS | MCU pin K5 (VBUS on battery-powered MCUs, NC3 on standard-supply MCUs) | |
|18 | PA_27 | **PA27**, SD1_DIO1, SD2_DIO1, RTC_CLK, LPTIM2_OUT, LPTIM2_OUTB | PU |
|19 | PA_26 | **PA26**, SD1_DIO0, SD2_DIO0, RTC_CLK, LPTIM2_OUT, LPTIM2_OUTB | PU |
|20 | PA_25 | **PA25**, SPI1_DI, SD1_CMD, SD2_CMD, RTC_CLK, LPTIM2_OUT, LPTIM2_OUTB, XTAL32K_EXT | PD |
|21 | PA_24 | **PA24**, SPI1_DIO, SD1_CLK, SD2_CLK, RTC_CLK, LPTIM2_OUT, LPTIM2_OUTB | PD |
|22 | PA_34 | **PA34**, WKUP_PIN, GPADC_CH6, reset on long press of power button | PD |
|23 | PA_33 | **PA33**, SD2_DIO1, WKUP_PIN, GPADC_CH5 | PD |
|24 | PA_32 | **PA32**, SD2_DIO0, GPADC_CH4, WS2812B data | PD |
```

<div align="center"> Right header (J2) </div>

```{table}
:align: center
:width: 100%
:widths: 10 16 64 10
:class: devkit-pin-table

| Pin | Pin name | Reset default and alternate functions | Pull |
|:--|:-----------------------|:-----------|------|
|1 | GND | Ground | |
|2 | PA_00 | **PA00**, LCDC1_SPI_RSTB, SD2_DIO2 | PD |
|3 | PA_01 | **PA01**, SD2_DIO3 | PD |
|4 | PA_02 | **PA02**, LCDC1_SPI_TE, SD2_CLK | PD |
|5 | PA_03 | **PA03**, LCDC1_SPI_CS, SD2_CMD | PU |
|6 | PA_04 | **PA04**, LCDC1_SPI_CLK, SD2_DIO0 | PD |
|7 | PA_05 | **PA05**, LCDC1_SPI_DIO0, SD2_DIO1 | PD |
|8 | PA_06 | **PA06**, LCDC1_SPI_DIO1, SD1_DIO2 | PD |
|9 | PA_07 | **PA07**, LCDC1_SPI_DIO2, SD1_DIO3 | PD |
|10 | PA_08 | **PA08**, LCDC1_SPI_DIO3, SD1_CLK | PD |
|11 | PA_09 | **PA09**, SD1_CMD, ADC1N, TP_INT | PD |
|12 | MIC_ADC_IN | Analog microphone input, AC-coupled to PA55 / ADC1P via C15 | |
|13 | MIC_BIAS | Microphone bias voltage | |
|14 | AU_DAC1P_OUT | Differential audio output, positive terminal | |
|15 | AU_DAC1N_OUT | Differential audio output, negative terminal | |
|16 | GND | Ground | |
|17 | VBAT | MCU pin J4 (VBAT on battery-powered MCUs, VBATS on standard-supply MCUs) | |
|18 | PA_10 | **PA10**, SD1_DIO0, ADC2P, TP_RST | PD |
|19 | PA_11 | **PA11**, MPI3_CS2, SD1_DIO1, ADC2N, TP_SDA | PU |
|20 | PA_20 | **PA20**, SWO, TP_SCL | PD |
|21 | PA_21 | **PA21** (general-purpose GPIO) | PD |
|22 | PA_18 | **PA18**, USART1_RXD (debug UART), SWCLK (HKB Pinmux) | PU |
|23 | PA_19 | **PA19**, USART1_TXD (debug UART), SWDIO (HKB Pinmux) | PU |
|24 | +5V | Connected to the 5 V supply pin of the USB Type-C port | |
```

### QSPI Display and Touch Interface

Core-V routes display and touch signals to header J2. Use the J2 pin numbers below when connecting a display or designing an adapter board.

```{table}
:align: center
:width: 100%
:widths: 18 18 64
:class: devkit-pin-table

| J2 pin | MCU pin | Board signal and function |
|:--|:--|:--|
|2 | PA00 | LCD_RSTB, display reset, shared with BOOT |
|3 | PA01 | BL_PWM, backlight control |
|4 | PA02 | LCD_TE, display refresh synchronization |
|5 | PA03 | LCD_CS, chip select |
|6 | PA04 | LCD_CLK, clock |
|7 | PA05 | LCD_D0, data 0 |
|8 | PA06 | LCD_D1, data 1 |
|9 | PA07 | LCD_D2, data 2 |
|10 | PA08 | LCD_D3, data 3 |
|11 | PA09 | TP_INT, touch interrupt |
|18 | PA10 | TP_RST, touch reset |
|19 | PA11 | TP_SDA, touch I²C data |
|20 | PA20 | TP_SCL, touch I²C clock |
```

## 4. Board Functions

### Power Supply

You can power the board through USB Type-C during debugging. To use an external 5 V supply, disconnect USB power first. Connect 5 V to J2-24 and ground to pin 1 or 16 of either J1 or J2. J1-17 (VBUS) and J2-17 (VBAT) connect directly to MCU supply pins. Check the supply requirements of the installed MCU before wiring these pins.

H5 connects +5V to buck converters U7 and U8, which supply VDD_3V3 and VDD_4V0 respectively. H10 connects +5V to LDOs U6 and U9, which supply LDO_3V3 and LDO_1V8 respectively. Pin 2 is the common terminal on each jumper in the table below. **Disconnect power before changing any jumper settings.**

| Jumper | Supply domain on pin 2 | Short pins 1–2 | Short pins 2–3 |
|---|---|---|---|
| H1 | PMU_PVDD | VDD_4V0 (battery supply) | VDD_3V3 (standard supply) |
| H12 | PMU_VSYS | VSYS_3V3 (battery supply) | GND (standard supply) |
| H2 | VDDIO, GPIO voltage level | VDD_3V3 | LDO_1V8 |
| H3 | VDD_SA, in-package memory domain SA | VDD_3V3 (flash) | VDD18_VOUT (PSRAM) |
| H13 | VDD_SB, in-package memory domain SB | VDD_3V3 (flash) | VDD18_VOUT (PSRAM) |
| H11 | ANA_3V3, analog supply | VDD_3V3 (buck converter) | LDO_3V3 (LDO) |

Set H1 and H12 as a pair for the same MCU supply type. Set H3 and H13 according to the type of memory in domains SA and SB of the installed MCU, respectively. H2 selects the GPIO voltage level. The onboard motion sensor’s I²C pull-ups always connect to SENSOR_3V3.

```{image} assets/SF32LB57-DevKit-Core-V-bat-N8R32-powersupply.svg
:width: 100%
:align: center
```

<div align="center"> Jumper settings for bat-N8R32 (click to enlarge) </div>  <br>  <br>

```{image} assets/SF32LB57-DevKit-Core-V-bat-N16-powersupply.svg
:width: 100%
:align: center
```

<div align="center"> Jumper settings for bat-N16 (click to enlarge) </div>  <br>  <br>

```{image} assets/SF32LB57-DevKit-Core-V-3p3-N1-N16-powersupply.svg
:width: 100%
:align: center
```

<div align="center"> Jumper settings for 3p3-N1 and 3p3-N16 (click to enlarge) </div>  <br>  <br>

```{image} assets/SF32LB57-DevKit-Core-V-3p3-N32R16-powersupply.svg
:width: 100%
:align: center
```

<div align="center"> Jumper settings for 3p3-N32R16 (click to enlarge) </div>  <br>  <br>

### LED Control

The board has one addressable RGB LED. PA32 drives its data input using the WS2812 protocol.

<div align="center"> LED control signal </div>

```{table}
:align: center
:width: 100%
:widths: 20 20 60
:class: devkit-simple-table

| LED | GPIO | Description |
|:--|:-----------------------|:-----------|
| WS2812B RGB LED | PA32 | WS2812 single-wire data input |
```

### External Flash

The MCU package includes NOR flash. The U4 footprint supports the following external memory devices. U4 is unpopulated in the bill of materials for this revision.

- SPI NOR flash in an 8 × 6 mm or 6 × 5 mm WSON8 package
- SPI NAND flash in an 8 × 6 mm WSON8 package
- SD NAND flash in an 8 × 6 mm WSON8 package

R15 and R30 select the external boot device. Leave both unpopulated for SPI NOR, fit only R15 for SPI NAND, fit only R30 for SD NAND, or fit both for eMMC. Although eMMC is a boot option, U4 has an eight-pin footprint.

<div align="center"> Flash signal definitions </div>

```{table}
:align: center
:width: 100%
:widths: 10 16 64 10
:class: devkit-pin-table

| Pin | Pin name | Reset default and alternate functions | Pull |
|:--|:-----------------------|:-----------|------|
|1 | PA_12 | **PA12**, MPI3_CS, SD1_DIO2 | PU |
|2 | PA_13 | **PA13**, MPI3_DIO1, SD1_DIO3 | PD |
|3 | PA_14 | **PA14**, MPI3_DIO2, SD1_CLK | PD |
|4 | PA_15 | **PA15**, MPI3_DIO0, SD1_CMD | PD |
|5 | PA_16 | **PA16**, MPI3_CLK, SD1_DIO0 | PD |
|6 | PA_17 | **PA17**, MPI3_DIO3, SD1_DIO1 | PD |
```

<div align="center"> Memory by MCU model </div>

```{table}
:align: center
:width: 100%
:widths: 42 28 30
:class: devkit-model-table

| Supported MCU | In-package memory | External memory |
|:--|:--|:--|
|SF32LB57ZVN3N6 | 1 MB NOR flash | U4 unpopulated |
|SF32LB57ZVN7N6 | 16 MB NOR flash | U4 unpopulated |
|SF32LB57GVD776 | 32 MB NOR flash + 16 MB OPI-PSRAM | U4 unpopulated |
|SF32LB570VN7N6 | 16 MB NOR flash | U4 unpopulated |
|SF32LB579V6EN6 | 8 MB NOR flash + 32 MB OPI-PSRAM | U4 unpopulated |
```

### Buttons

Use software to assign functions to the two onboard buttons. Holding KEY1 for 10 seconds also triggers a hardware reset. The table shows the GPIO and active level for each button.

<div align="center"> Button signals </div>

```{table}
:align: center
:width: 100%
:widths: 20 20 60
:class: devkit-simple-table

| Button | GPIO | Description |
|:--|:-----------------------|:-----------|
| KEY1 | PA34 | Active high. Hold for 10 seconds to reset the board. |
| KEY2 | PA33 | Active high. |
```

### Flashing and Debugging

Fit H4 to power the CH343P. H7 and H8 connect the MCU’s PA19 (TXD) and PA18 (RXD) respectively. H9 connects the CH343P VIO pin to CH_3V. Connect a USB data cable to the Type-C port, open the SiFli flashing tool, and select the appropriate COM port and firmware.

1. Flashing mode
    - Select **BOOT** and power on the board. The MCU enters flashing mode so you can write the firmware.
2. Software debugging mode
    - Clear **BOOT** and power on the board. The MCU starts normally and outputs debug logs over the serial port.
3. Board reset
    - The host resets the MCU by using the CH343P RTS# signal to control the enable pins of U7 and U8. DTR controls the BOOT level on PA00 through Q1 and R79. If you connect an external display, check the logic level on J2-2 during reset.

For SWD debugging, connect SWCLK to J1-3 (PA43), SWDIO to J1-2 (PA44), and GND to ground.

**For details, see the [Impeller firmware flashing tool guide](../../tools/烧录工具.md).**

### LCD Interface

Connect a QSPI display through header J2. The board has no 16-pin FPC connector. For an FPC display, select or build an adapter using the *QSPI Display and Touch Interface* table above. Verify the display supply voltage and I/O levels before connecting it.

### Audio Expansion

For an external analog microphone, connect the signal to J2-12 and the bias input to J2-13. For a differential audio amplifier, connect J2-14 to the positive input and J2-15 to the negative input. Connect the speaker to the amplifier output.

- [Example electret microphone board](https://item.taobao.com/item.htm?id=891546819215&pisk=g3ttX5NYqXciCTxOKdu3mg2lmpDkD2vNvCJ7msfglBdphC1GiNsbdM6A3l1f5K6fDBOmQ1vj_IKAOG_2SsfGMip2wFhoq0vwQiSSZbmk_owrJgP_f1Ncdk6RDONxuxqpQiSjZbmoqdJwNSry3l6fdvBG3tsfGl1IpT6lcl_bfyNCT6sbfO__Ry6fhSZ1GIwIAtX8crZf5D_CnTIfGI6jpp1Fhi1j9jlAOR10DUgQANrLBEqbcHBORwv11a7-n97T3dfac9-NB05WC6Ebm14gj8ppIfEyKG-MwTAiAldJhL8fJnFIws-pdhTXL5hAXpAw2Gt-6lXhv1Q5d3M0z6xdsItORYqRoMtlPGTn8fbcXts1zek4SsTXe3IMsXrfsUpB9ax3tujWzBKAPgsr_3xJmCVlwt4tpna4uN6E_bxHypqU4QWdZAnYur7ELo49mA44uw-Pp_DtWrzV8X5..&spm=a21xtw.29178619.product_shelf.3.34d33772zuSkO1&skuId=5740404937614)
- [Example MEMS microphone board](https://detail.tmall.com/item.htm?id=814534179060&ns=1&pisk=g53Se-TCQTXSM7adOuA4GovZEnUEB2t27L5IsfeFzMU-hJej6Q2yx3DIcvH048eyZyZKpYHQxQ2UpJME90oW7FloZy4KRd8w7X1wqAH79uIJ9ZF_9IPRFEzkwy4pQd8w7bcu-A0VoWbdDSe0NMFKpuIvk72Y9gUKp-EY65W8JvHpksF3TaILvWIvG7VCJge8prBYaWILpvUpGje09yF-pyhh41NBV8cWwk_r8dRlbJwfJw3bMJDrGUSQ3cNSvRGRYjGxlNq7Bbef8d9YgqwQnVp2cjDr2YPmdF9bWcDjRlUBPOVSDfaYUPLRkzuowcEKWpjKNzwSpkiDCNP7zmZsP0AhHbHaFcUoT19rGkFsrzo2FNetfbnai2JcyJixv4ru-TpQKqGxyDsrmNy1kVsCGlbLGgAXGMjHuIb4G5SWKTq8i7Z2GI6-xObd8iRXGTnu2SV77IOfevf..&priceTId=213e054e17429838198525727ea59a&skuId=5678321102126&spm=a21n57.1.hoverItem.1&utparam=%7B%22aplus_abtest%22%3A%22730abba11fa183522caa7f9e2e59074c%22%7D&xxc=ad_ztc)
- [Example audio power amplifier board](https://item.taobao.com/item.htm?id=12602258834&pisk=g0_-U1DKS-2uuY_Ji_rm-FD4yzVGJofPMT5s-pvoAtBAOT9kKBTBGjOptDiCOpYdp9BpEHwyrwBvzZjo-L2yJ66MWR2gSPfPaF8QIRD0Vn9v5CJINvAShrTH9SVDsp5Pae8QIR4gS_kKdDDKAB9QMrOBteOBRHNYlBpjPBgWOxNv3KgWN3tWhrOkwQiCd3tjcBRHO0gIRKOX3BTBd9TQMs92OfrQpKGWK2I_ccEC086nR2_vwntcNLGv-ZOJCdCSx2gIYQKJC_94QNZ2_n1evwlEJnf5b9R1FYwpLZCfPG6_n0v5XBCGvOUs8IS5eZtdoWzNMUIAkUb7Lc5cMLt9oiq4EHYReGJwVoyVChCGjU7_HV9dVTWebw2ZzL1C_NSMWzHwwi19kgyOSNQhEAv9t0FARDoeVIyzIZjt6G1omIpgwynEYnPq-0Q3ZDoe0NRvI7E-YD-43&spm=a21xtw.29178619.product_shelf.2.654a20dbhEwOYd)

### PCB Component Locator

<a href="../../_static/SF32LB57-DevKit-Core-V-辅助焊接.html">SF32LB57-DevKit-Core-V-PCB</a>

## 5. Obtaining Samples

You can buy samples and small quantities from the [SiFli Taobao store](https://sifli.taobao.com/). For volume orders, email sales@sifli.com or ask customer service on Taobao for a sales contact.
Open-source contributors can apply for free samples. Join QQ group 674699679 to discuss development.

## 6. Related Documents

- [SF32LB57X datasheet (3.3 V supply)](https://downloads.sifli.com/docs/Datasheet/57X/DS5702-SF32LB57X-Datasheet%20V0p2p3.pdf)
- [SF32LB57x datasheet (lithium battery supply)](https://downloads.sifli.com/docs/Datasheet/57x/DS5701-SF32LB57x-Datasheet%20V0p2p3.pdf)
- [SF32LB57X user manual](https://downloads.sifli.com/docs/user%20manual/57/UM5701-SF32LB57x-User%20Manual%20V0p1p1.pdf)
- [SF32LB57-DevKit-Core-V design files](https://downloads.sifli.com/hardware/files/documentation/SF32LB57-DevKit-Core-V-V100_2026-12-03.zip)
- [Display adapter board design guide](../sf32lb52x/SF-DevKit-LCM-Adapter.md). For wiring, follow the J2 header pinout on this page.
- [SiFli Hardware Knowledge Base for hardware information and schematic reviews](https://github.com/OpenSiFli/SiFli-HKB)
