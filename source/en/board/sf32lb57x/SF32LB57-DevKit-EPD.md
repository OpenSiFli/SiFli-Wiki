# SF32LB57-DevKit-EPD Development Board User Guide

## Development Board Overview

The SF32LB57-DevKit-EPD development board uses the **SF32LB57GYD7N6** (SF32LB57X series, QFN80 package) for e-readers, electronic labels, and low-power display terminals. The mainboard integrates an **8-bit parallel electronic paper display (EPD) interface**, a TPS65185 display power management IC, a front light driver, a touchscreen interface, a Wi-Fi/Bluetooth module, a three-axis accelerometer, dual PDM microphones, an audio power amplifier, and a lithium battery charging circuit.

The mainboard provides a USB Type-C port, a TF card slot, solder pads for the speaker and battery, and 4 FPC connectors with a 0.5 mm pitch: a 34P display interface (LCD) and 6P interfaces for the touchscreen (TP), front light (FL), and button board (KEY). The USB Type-C port connects simultaneously to the debug serial port and the main controller's USB 2.0 FS device interface through the onboard HUB.

> Note: This document applies to the **V1.2 mainboard**. FPC1, labeled **LCD** on the silkscreen, is used to connect a parallel electronic paper display.

<img src="assets/57DEVKIT_EPD_T_Look.png" width="80%" align="center" />

<div align="center"> Front View of the Development Board </div>

> Note: All directions in this document refer to the orientation shown in this figure, with the USB Type-C port at the top and the component side facing the reader.

### Feature List

The development board has the following features:

1. **Main Chip**
   - Onboard **SF32LB57GYD7N6** (U1) in a QFN80 package (8 mm × 8 mm, 0.9 mm thick, 0.35 mm pin pitch), providing 58 GPIOs
   - The processor uses an Arm Cortex-M33 STAR-MC1 multicore, dual-system architecture:
     - High-performance system (HPSYS): Dual performance cores (HCPU and ACPU) running at up to **240 MHz**, with 512 KB SRAM and a dual-core performance rating of 1968 CoreMark as specified in the datasheet
     - Low-power system (LPSYS): A single efficiency core running at up to **24 MHz**, with 80 KB SRAM for Bluetooth Low Energy control and basic data processing
   - Total on-chip SRAM: **592 KB**, all of which supports data retention (Retention SRAM)
   - In-package memory (SiP):
     - OPI-PSRAM: **16 MB (128 Mb)**, with a maximum interface frequency of 156 MHz
     - QSPI NOR Flash: **16 MB (128 Mb)**, with a maximum interface frequency of 104 MHz
   - Onboard 48 MHz crystal (Y2) and 32.768 kHz crystal (Y1)
2. **EPD Interface**
   - The main controller's LCD controller supports 8-bit and 16-bit parallel EPDs. This board exposes an **8-bit parallel EPD interface** through FPC1 (AFC34-S34FIA-00), a 34P connector with a 0.5 mm pitch
   - Data bus: EPD_D0–EPD_D7; control signals: EPD_CLK / EPD_LE / EPD_OE / EPD_SPH / EPD_GMODE / EPD_CPV / EPD_STV
   - The **TPS65185RSLR** (U3, I²C address 0x68) supplies the display logic power rail TPS_3V3 and the VPOS, VNEG, VGH, VGL, and VCOM rails
   - The main controller integrates an ePicasso 3.0 graphics engine (2D/2.5D) and an eZip 3.0 decompression accelerator. When selecting a display, verify the FPC pinout, voltages, and timing
3. **Front Light Interface**
   - 1 6P FPC connector with a 0.5 mm pitch (FPC3, labeled **FL** on the silkscreen) exposes the cathodes of the two front light LED channels, WLED− and CLED−
   - **AW99703CSR** (U2, I²C address 0x36) boost driver with I²C dimming and an unconnected PWM pin
4. **Touch Interface (CTP)**
   - I²C touchscreen interface (FPC2, labeled **TP** on the silkscreen), exposing CTP_SCL / CTP_SDA / CTP_INT / CTP_RST, 3.3 V, and ground
   - The LDO (U12) provides the 3.3 V touchscreen power supply (CTP_3.3V), which is controlled by CTP_PWR_EN
5. **Sensor Interface**
   - Onboard 3-axis accelerometer **SC7A20HTR** (U7, LGA12 package, I²C address 0x19)
   - Data is read by polling over I²C. INT1 and INT2 are not connected to the main controller
6. **USB**
   - USB Type-C port ×1 (USB1) supplies 5 V input. The onboard **CH334P** (U9) USB 2.0 hub provides two connections:
     - **USB-to-UART** (CH343P, U8): Used for program downloading and serial port debugging
     - **USB 2.0 FS** device interface: Connected to PA_35 (D+) and PA_36 (D−) on the main controller
7. **TF Card**
   - Onboard Micro SD card slot (J1) using SDIO2, with support for card insertion detection (PA_51) and independent power control (PA_52)
8. **Bluetooth / Wi-Fi**
   - The main controller U1 integrates **dual-mode Bluetooth 6.3**, supporting Bluetooth Classic (BR/EDR) and Bluetooth Low Energy (BLE). The antenna connects to JP1 (BT)
   - The standalone Wi-Fi / Bluetooth Combo module (U4, RSCD40LS-00) connects to the main controller via SDIO1. The antenna connects to JP2 (WF)
   - JP1 and JP2 are both IPEX 4th-generation antenna connectors
   - Module control signals: WF_PDN / WF_PWR_EN / HST_WAK_WF / WF_WAK_HST
9. **Audio Interface**
   - The main controller provides 1 differential 24-bit audio DAC output (supporting sampling rates of 8–96 kHz) to drive an external speaker through the onboard **NS4150B** (U5) Class-D audio power amplifier
   - Dual PDM digital microphones (MSM261DGT007, with LMD4020T261-AC23 listed as an alternative in the schematic), with power controlled by MIC_PWR_EN
10. **Battery and Power Supply**
    - USB Type-C provides a 5 V input, and the lithium battery connects to the B+ / B− solder pads. All regulated power rails on the mainboard draw power from VBAT
    - Main 3.3 V power supply: ETA3426D2G Buck converter (U11), providing VDD_3V3
    - Wi-Fi 3.3 V power supply: ETA3426D2G Buck converter (U13), controlled by WF_PWR_EN
    - Lithium battery charging: LP4056HSPF (U10), with R87 set to 1.5 kΩ for a charging current of approximately 666 mA
    - The TPS65185 generates the EPD high voltages from TPS_VBAT and controls the display logic power supply through its internal 3.3 V switch
11. **Human-Machine Interface**
    - 3 external voltage-divider buttons connect through the 6P FPC connector labeled **KEY** on the silkscreen. The main controller reads the button voltage through channel 6 (PA_34) of the 12-bit GPADC
    - The host can control the enable input of U11 via RTS# on the CH343P to cycle the main power supply and reset the board
    - **DBG-UART Debugging/Downloading (Default Port)**: PA_18 (RX) / PA_19 (TX) on the main controller connect to the CH343P, and DTR controls BOOT through Q1
    - **SWD Debugging (Alternate Port)**: PA_43 and PA_44 are used for EPD power control by default. Verify the pin multiplexing configuration and reposition the 0 Ω resistors before using the SWD test points

### Functional Block Diagram

<img src="assets/57DEVKIT_EPD_Block_Diagram.png" width="80%" align="center" />

<div align="center"> Development Board Functional Block Diagram </div>

## Component Overview

The figure below identifies the main components, connectors, and solder pads on the front of the mainboard. When installing ribbon cables, antennas, the battery, and the speaker, use the numbered callouts to locate the corresponding silkscreen labels and reference designators.

<img src="assets/57DEVKIT-EPD-T-Notes.svg" width="80%" align="center" />

<div align="center"> Annotated Front View of the Development Board (Numbers Correspond to the Table Below) </div>

```{table}
:width: 100%
:align: center

| No. | Component | Description |
|:----:|:-----|:-----|
| 1 | USB Type-C Port USB1 | 5 V input and USB data interface, connected to U8 and the main controller via U9 |
| 2 | USB HUB / USB-to-UART (U9 / U8) | CH334P and CH343P, supporting serial port downloading, debugging, and RTS / DTR boot control |
| 3 | Left Microphone MIC1 (MICL) | MSM261DGT007, with L/R grounded; shares PDM_CLK and PDM_DAT with MIC2 |
| 4 | TF Card Slot J1 | SDIO2 interface with support for card insertion detection and power switching |
| 5 | Wi-Fi / Bluetooth Module U4 | RSCD40LS-00, using SDIO1 and a dedicated WF_3V3 power supply |
| 6 | Antenna Connector JP2 (WF) | IPEX 4th-generation connector, connected to WL_BT_ANT on U4 |
| 7 | Right microphone MIC2 (MICR) | MSM261DGT007, with L/R connected to PDM_3V3. Together with MIC1, it provides dual-channel PDM input |
| 8 | Main controller U1 | SF32LB57GYD7N6, QFN80 package |
| 9 | EPD connector FPC1 (LCD) | 34P, 0.5 mm pitch, 8-bit parallel display interface |
| 10 | Touchscreen connector FPC2 (TP) | 6P, dedicated touchscreen I²C bus, interrupt, reset, and power |
| 11 | Front light connector FPC3 (FL) | 6P, connects to two front light LED channels driven by the AW99703CSR (U2) |
| 12 | Lithium battery charger IC U10 | LP4056HSPF, to the left of the battery pads |
| 13 | Speaker pads (SPK− / SPK+) | SPK_OUTN on top and SPK_OUTP on the bottom, both driven by the NS4150B (U5) |
| 14 | Three-axis accelerometer U7 | SC7A20HTR, I²C address 0x19, read by polling |
| 15 | Button board connector FPC4 (KEY) | 6P, connects to 3 external GPADC voltage-divider button channels |
| 16 | Antenna connector JP1 (BT) | IPEX Gen 4, connected to the ANT pin of the main controller U1 |
| 17 | Battery pads (B+ / B−) | B+ on the left connects to VBAT, and B− on the right connects to GND |
```

## Installation Instructions

This chapter provides installation instructions and precautions for the EPD panel, battery, speaker, antennas, and other development board accessories.

### Installing the EPD Panel

<img src="assets/57DEVKIT-EPD-Panel-Install.png" width="80%" align="center" />

<div align="center"> EPD panel installation diagram </div>

Connect the EPD panel to **FPC1** (marked LCD) using a 34P ribbon cable with a 0.5 mm pitch. The installation photo shows only the cable routing. Check the silkscreen and pin numbers on the V1.2 main board before connecting the cable.

1. Disconnect USB and the battery. Check the orientation of the panel cable contacts and the position of pin 1. On FPC1, pin 34 is on the left and pin 1 is on the right. Verify the pin positions, then open the latch.
2. Slide the panel FPC straight into FPC1 until fully seated, with the gold contacts facing the connector contacts. Press the latch down to lock it.
3. Secure the panel to the front opening of the middle frame and mount the main board on the locating posts on the back. Allow the cable to bend naturally without strain.
4. If the panel has a front light, plug its cable into **FL** (FPC3). If it supports touch, plug the touch cable into **TP** (FPC2). On both connectors, pin 6 is on the left and pin 1 is on the right.
5. Check that all cables are locked in place before applying power. Configure the TPS65185 (I²C address 0x68) according to the panel specifications. Verify the logic supply and high-voltage rails before testing display refresh.

> Caution
> 1. Open the latch before inserting or removing the cable. Move the cable straight along the slot and avoid bending the gold contacts.
> 2. The schematic indicates that the pin order in the touchscreen datasheet is reversed relative to the FPC connector. Check each signal against its pin. The cable shape alone cannot establish the correct orientation.
> 3. The panel drive voltages include VGH (+28 V) and VGL (−20 V). Before replacing the panel, disconnect USB and the battery and wait for the supply rails to discharge.

### Installing the Battery

<img src="assets/57DEVKIT-EPD-Battery.png" width="80%" align="center" />

<div align="center"> Battery pads and charger IC (items 17 and 12 in the front view) </div>

The board can run on a lithium battery. The onboard **LP4056HSPF** (U10) manages charging.

1. Disconnect USB. Verify that the **B+** pad on the left is VBAT and the **B−** pad on the right is GND.
2. Check battery polarity and the allowable charging current. Connect the positive terminal to B+ and the negative terminal to B−. **Never reverse the polarity or short the terminals**.
3. When USB Type-C supplies 5 V, U10 charges the battery. R87 (1.5 kΩ) sets the charging current to approximately 666 mA. CHG_STATUS (PA_07) is low during charging and high when charging is complete.
4. Use a battery with a protection circuit board and secure it inside the enclosure away from RF and power components.

### Installing the Speaker

<img src="assets/57DEVKIT-EPD-Speaker.png" width="80%" align="center" />

<div align="center"> Speaker pads (item 13 in the front view) </div>

The onboard **NS4150B** (U5) Class-D power amplifier drives the speaker.

1. With power disconnected, connect the positive speaker terminal to the lower **SPK+** pad (SPK_OUTP) and the negative terminal to the upper **SPK−** pad (SPK_OUTN).
2. Both pads are amplifier outputs. **SPK− is not ground**. Do not connect it to GND.
3. For best sound quality, align the speaker outlet with the acoustic chamber in the enclosure and seal the joint.
4. AU_PA_EN (PA_54) enables the amplifier. Disable it in software when idle to reduce power consumption.

### Installing the Antennas

<img src="assets/57DEVKIT-EPD-Antenna.png" width="80%" align="center" />

<div align="center"> Close-up of the antenna connectors. WF is on the left (item 6 in the front view), and BT is on the right (item 16 in the front view) </div>

The board has two **IPEX Gen 4** antenna connectors (marked AIPEX-4 in the schematic), one for each RF signal.

```{table}
:width: 70%
:align: center

| Antenna connector | Silkscreen | Function |
|:----:|:----:|:-----|
| JP2 | WF | WL_BT_ANT (pin 2) of the Wi-Fi / Bluetooth module U4 |
| JP1 | BT | BRF_ANT of the main controller U1 (pin 42, labeled ANT in the schematic), used for Bluetooth Classic and BLE |
```

Disconnect power. Hold the matching IPEX Gen 4 antenna plug **directly above and aligned with** the connector and press straight down until it snaps into place. To disconnect it, use a dedicated tool to lift the plug straight up at the edge. Never pull the cable at an angle.

> Keep the antennas away from metal, the battery, and other large components. Keep enclosure parts clear of the antenna keepout areas to maintain RF performance. Avoid pinching or kinking the coaxial cables during assembly.

## Application Development

This section explains how to set up the hardware and software, develop applications, and flash firmware.

### Required Hardware

- 1 x SF32LB57-DevKit-EPD development board
- 1 x EPD panel module (34P, 0.5 mm pitch, 8-bit parallel interface, with pinout and drive voltages compatible with FPC1)
- 1 x USB 2.0 data cable (standard Type-A to Type-C)
- 1 x computer (Windows, Linux, or macOS)

```{note}
  1. To use UART debugging and USB 2.0 FS at the same time, verify that both devices enumerate correctly through the USB HUB.
  2. Use a USB cable that supports data transfer. Charge-only cables cannot transfer data or flash firmware.
  3. When connecting the EPD panel, front light, and touchscreen, check the orientation of the FPC gold contacts and the position of pin 1. Reversing a connection may damage the panel.
  4. Before powering the board from a lithium battery, verify the polarity and check that the battery voltage is within the charger IC's allowable range.
```

### Optional Hardware

- 1 x front light module (includes the FPC cable for the FL connector)
- 1 x touchscreen (CTP, I²C interface, connects to TP)
- 1 x button board (KEY FPC connector, 3 GPADC voltage-divider button channels)
- 1 x TF card
- 1 x speaker compatible with the onboard NS4150B amplifier
- IPEX Gen 4 antennas as needed (use WF for the module and BT for the main controller's Bluetooth radio)
- 1 x lithium battery compatible with the onboard LP4056HSPF charging circuit

### Hardware Setup

Prepare the development board to load your first example application.

1. Disconnect USB and the battery, then connect the EPD panel module to FPC1. Check the orientation of the cable contacts and the position of pin 1.
2. If the panel has a front light, plug its FPC into the **FL** connector. If it supports touch, plug the CTP cable into **TP**. To use the voltage-divider buttons, connect the button board FPC to **KEY**.
3. For the Wi-Fi / Bluetooth module, connect the antenna to JP2 (WF). For the main controller's Bluetooth radio, connect the antenna to JP1 (BT).
4. For battery power, connect the battery to the B+ / B− pads, observing the correct polarity.
5. Use a USB data cable to connect the PC to the board's **USB Type-C** port. Wait for the system to detect the debug serial port.
6. Open SifliTrace and select the COM port for the CH343P to view the application's serial log.

Hardware setup is complete. You can now set up the software.

### Software Setup

For quick setup instructions, see the software documentation. The typical procedure is outlined below.

1. Install the Sifli SDK and build toolchain.
2. Select the `SF32LB57-DevKit-EPD` board support package in the SDK.
3. Build an example project such as `epd_demo`, `ctp_demo`, `accel_demo`, or `audio_player`.
4. In SifliTrace / Impeller, select the appropriate COM port and download the firmware.
5. To use USB 2.0 FS, verify that the required driver is installed on the PC.

## Hardware Reference

This section provides additional information about the development board hardware.

### Power Supply

The **5 V** input from USB Type-C directly powers the USB HUB and USB-to-serial bridge and connects to **VBAT** through charger IC U10. The battery's positive terminal also connects to VBAT. The regulators for the main controller, Wi-Fi module, and touchscreen all draw power from VBAT. Never connect USB 5 V directly to B+.

- **USB Type-C (USB1)** connects VBUS to VIN on U10 through R81. PA_06 detects USB power through the R78 / R77 voltage divider.
- **LP4056HSPF (U10)** has its BAT pin connected to VBAT. R87 (1.5 kΩ) sets the charging current to approximately 666 mA. STAT1 connects to CHG_STATUS (PA_07).
- **ETA3426D2G (U11 / U13)** devices form two independent buck converters for the main supply VDD_3V3 and the module supply WF_3V3, respectively. The schematic revision history specifies an output current of 1.2 A per channel.
- **ETA5055V330DS2F (U12 / U6)** devices supply 3.3 V to the touchscreen and the two PDM microphones, respectively.
- **LPW5210B5F (U14)** controls TF card power. Power is off by default and turns on when PA_52 goes high.
- **TPS65185RSLR (U3)** receives power from VBAT through R50 on TPS_VBAT to generate the panel's high voltages. VDD_3V3 passes through the internal switch of U3 to TPS_3V3, which feeds FPC1 pin 6.

The following table summarizes the power tree.

```{table}
:width: 100%
:align: center

| Input | Power IC | Output | Load |
|:----:|:---------|:----:|:-----|
| USB 5 V | U10 LP4056HSPF | VBAT | Lithium battery charging and main board power |
| VBAT | U11 ETA3426D2G | VDD_3V3 | Main controller, accelerometer, buttons, and power switches for the panel and TF card |
| VBAT | U13 ETA3426D2G | WF_3V3 | Wi-Fi / Bluetooth module (controlled by WF_PWR_EN) |
| VBAT | U12 ETA5055V330DS2F | CTP_3.3V | Touchscreen (controlled by CTP_PWR_EN) |
| VBAT | U6 ETA5055V330DS2F | PDM_3V3 | Two PDM microphones (controlled by MIC_PWR_EN) |
| VDD_3V3 | U14 LPW5210B5F | TF_3.3V | TF card (controlled by TF_PWR_EN, current limit 160 mA) |
| VDD_3V3 | U3 TPS65185RSLR | TPS_3V3 | Panel logic supply (FPC1 pin 6) |
| TPS_VBAT | U3 TPS65185RSLR | VPOS | Positive panel source driver supply, +15 V (FPC1 pin 33) |
| TPS_VBAT | U3 TPS65185RSLR | VNEG | Negative panel source driver supply, −15 V (FPC1 pin 1) |
| TPS_VBAT | U3 TPS65185RSLR | VGH | Positive panel gate driver supply, +28 V (FPC1 pin 34) |
| TPS_VBAT | U3 TPS65185RSLR | VGL | Negative panel gate driver supply, −20 V (FPC1 pin 2) |
| TPS_VBAT | U3 TPS65185RSLR | VCOM | Panel common electrode voltage, −2.5 V to −1.5 V (FPC1 pin 21) |
| VBAT via R36 | U2 AW99703CSR | LED+ | Front light LEDs (controlled by FL_EN) |
```

> The INT# and PWR_GOOD pins of U3 are both unconnected on the V1.2 main board. **PA_52 controls TF card power** and cannot indicate whether the panel supply is ready. R50 (0 Ω) sits between VBAT and TPS_VBAT and can be used to measure the input current of the panel power circuit.

### Main Controller and Key Power Rails

The main controller U1 (SF32LB57GYD7N6, QFN80) uses a 3.3 V supply. According to Table 4-1 of the chip datasheet, U1 has a PVDD operating voltage range of **2.97–3.63 V** and an ambient operating temperature range of **−40 to +85 °C**. These limits apply to the chip. They do not specify the battery voltage range or the operating temperature of the entire board.

The board connects PVDD (pin 3), VDDIOA, VDDIOSB, AVDD33, AVDD_BRF, and AVDD33_AUD to the VDD_3V3 output of U11. VBATS (pin 5) connects separately to VBAT for battery voltage measurement. The following table lists the key power rails, clocks, and signals.

```{table}
:width: 100%
:align: center

| Signal | Source | Description |
|:----:|:-----|:-----|
| VDD_3V3 | U11 ETA3426D2G | Main controller 3.3 V supply. The EN pin of U11 connects to CH343P_RTS# |
| VBAT | Battery positive terminal / BAT pin of U10 | Connects to VBATS on U1 (pin 5) and powers the onboard regulators, panel power supply, front light, and power amplifier |
| XTAL48M_XI | Y2 (48 MHz) | Main crystal input, connected to U1 pin 44 |
| XTAL48M_XO | Y2 (48 MHz) | Main crystal output, connected to U1 pin 43 |
| XTAL32K_XI | Y1 (32.768 kHz) | Low-frequency crystal input, connected to PA_22 (32K_XI) |
| XTAL32K_XO | Y1 (32.768 kHz) | Low-frequency crystal output, connected to PA_23 (32K_XO) |
| ANT | U1 BRF_ANT (pin 42) | Connected through a matching network to JP1 (BT), independent of the U4 antenna connector JP2 (WF) |
| DAC1P | U1 DACP (pin 21) | Positive differential audio DAC output, connected to power amplifier U5 input INP |
| DAC1N | U1 DACN (pin 20) | Negative differential audio DAC output, connected to power amplifier U5 input INN |
| USB_DP | PA_35 | USB 2.0 FS positive data line (D+), connected to DP3 on the CH334P (U9) |
| USB_DM | PA_36 | USB 2.0 FS negative data line (D−), connected to DM3 on the CH334P (U9) |
```

### Development Board GPIO Assignments

The following table lists the board-level functions of PA_00 through PA_57. Display signals use the `EPD_` prefix from the IO assignment table, corresponding to the `EDP_` nets in the schematic. Wi-Fi and the TF card use SDIO1 and SDIO2, respectively.

```{table}
:width: 100%
:align: center

| Pin | Board-Level Function | Description |
|:----:|:---------|:-----|
| PA_00 | BOOT | Boot mode selection (high at power-on selects download mode) |
| PA_01 | CTP_RST | Touchscreen reset, FPC2 pin 4 |
| PA_02 | EPD_GMODE | EPD scan mode selection, FPC1 pin 27 |
| PA_03 | CTP_SDA | Touchscreen I²C data, FPC2 pin 2 |
| PA_04 | CTP_SCL | Touchscreen I²C clock, FPC2 pin 1 |
| PA_05 | CTP_PWR_EN | Touchscreen 3.3 V supply enable |
| PA_06 | USB_DET | USB connection detection |
| PA_07 | CHG_STATUS | U10 STAT1, low during charging and high when charging is complete |
| PA_08 | WF_PWR_EN | Wi-Fi module 3.3 V supply enable (U13) |
| PA_09 | WF_PDN | Connected to the PWR_EN pin on U4 |
| PA_10 | HST_WAK_WF | MCU wakes the Wi-Fi module |
| PA_11 | WF_WAK_HST | Wi-Fi module wakes the MCU |
| PA_12 | WiFi_SD1_DIO2 | Wi-Fi SDIO data bit 2 |
| PA_13 | WiFi_SD1_DIO3 | Wi-Fi SDIO data bit 3 |
| PA_14 | WiFi_SD1_CLK | Wi-Fi SDIO clock |
| PA_15 | WiFi_SD1_CMD | Wi-Fi SDIO command |
| PA_16 | WiFi_SD1_DIO0 | Wi-Fi SDIO data bit 0 |
| PA_17 | WiFi_SD1_DIO1 | Wi-Fi SDIO data bit 1 |
| PA_18 | DBG_RX | MCU UART_RX, connected to TXD on the CH343P |
| PA_19 | DBG_TX | MCU UART_TX, connected to RXD on the CH343P |
| PA_20 | I2C_SCL | I²C clock shared by frontlight driver U2, display power supply U3, and accelerometer U7 |
| PA_21 | I2C_SDA | I²C data shared by U2, U3, and U7 |
| PA_22 | 32K_XI | 32.768 kHz crystal input |
| PA_23 | 32K_XO | 32.768 kHz crystal output |
| PA_24 | EPD_CLK | EPD pixel clock |
| PA_25 | EPD_LE | EPD latch enable (LE) |
| PA_26 | EPD_OE | EPD output enable |
| PA_27 | EPD_SPH | EPD start pulse (SPH) |
| PA_28 | EPD_D0 | EPD data bit 0 |
| PA_29 | EPD_D1 | EPD data bit 1 |
| PA_30 | EPD_D2 | EPD data bit 2 |
| PA_31 | EPD_D3 | EPD data bit 3 |
| PA_32 | EPD_D4 | EPD data bit 4 |
| PA_33 | EPD_D5 | EPD data bit 5 |
| PA_34 | PWR_KEY | GPADC_CH6, shared by 3 buttons on a voltage divider |
| PA_35 | USB_DP | USB 2.0 FS D+ |
| PA_36 | USB_DM | USB 2.0 FS D- |
| PA_37 | EPD_D6 | EPD data bit 6 |
| PA_38 | EPD_D7 | EPD data bit 7 |
| PA_39 | CTP_INT | Touchscreen interrupt input, FPC2 pin 3 |
| PA_40 | EPD_CPV | EPD gate driver shift clock (CPV) |
| PA_41 | EPD_STV | EPD frame start (STV) |
| PA_42 | TPS_WAKEUP | EPD PMIC wake-up |
| PA_43 | TPS_PWRCOM | Controls the display common electrode voltage by default, connected through R29 to VCOM_CTRL on U3 |
| PA_43 | SWCLK1 | SWD clock test point, connected through R27, with R27 unpopulated by default |
| PA_44 | TPS_PWRUP | Controls display power-up by default, connected through R31 to PWRUP on U3 |
| PA_44 | SWDIO1 | SWD data test point, connected through R32, with R32 unpopulated by default |
| PA_45 | TF_SD2_DIO2 | TF card SDIO data bit 2 |
| PA_46 | TF_SD2_DIO3 | TF card SDIO data bit 3 |
| PA_47 | TF_SD2_CLK | TF card SDIO clock |
| PA_48 | TF_SD2_CMD | TF card SDIO command |
| PA_49 | TF_SD2_DIO0 | TF card SDIO data bit 0 |
| PA_50 | TF_SD2_DIO1 | TF card SDIO data bit 1 |
| PA_51 | TF_DET | TF card insertion detection |
| PA_52 | TF_PWR_EN | TF card power switch U14 enable, active high, off by default |
| PA_53 | FL_EN | Frontlight driver enable (AW99703) |
| PA_54 | AU_PA_EN | Audio power amplifier enable (NS4150B) |
| PA_55 | PDM_CLK | PDM microphone clock |
| PA_56 | PDM_DAT | PDM microphone data |
| PA_57 | MIC_PWR_EN | Microphone power supply U6 enable |
```

### 34P EPD Display FPC Pinout (FPC1)

FPC1 (AFC34-S34FIA-00, marked **LCD**) is a 34P, 0.5 mm pitch connector for the 8-bit parallel EPD interface. Viewed from the front of the main board, the pins are numbered 1 through 34 from right to left. The following table lists the pin assignments.

```{table}
:width: 100%
:align: center

| Signal Group (Pin) | Signal Name | Corresponding PA Pin | Function |
|:------:|:-------|:--------:|:-----|
| High voltage (1) | VNEG | — | Negative source driver supply, −15 V |
| High voltage (2) | VGL | — | Negative gate driver supply, −20 V |
| Ground (3) | GND | — | Display power ground (VSS) |
| Unconnected (4) | NC | — | Unconnected on the main board |
| Unconnected (5) | NC | — | Unconnected on the main board |
| Power (6) | TPS_3V3 | — | Display logic supply from the U3 V3P3 output |
| Ground (7) | GND | — | Display power ground (VSS) |
| Control (8) | EPD_CLK | PA_24 | Source driver clock |
| Ground (9) | GND | — | Display power ground (VSS) |
| Control (10) | EPD_LE | PA_25 | Latch enable |
| Control (11) | EPD_OE | PA_26 | Output enable |
| Control (12) | EPD_SPH | PA_27 | Source driver start pulse |
| Data (13) | EPD_D0 | PA_28 | EPD data bit 0 |
| Data (14) | EPD_D1 | PA_29 | EPD data bit 1 |
| Data (15) | EPD_D2 | PA_30 | EPD data bit 2 |
| Data (16) | EPD_D3 | PA_31 | EPD data bit 3 |
| Data (17) | EPD_D4 | PA_32 | EPD data bit 4 |
| Data (18) | EPD_D5 | PA_33 | EPD data bit 5 |
| Data (19) | EPD_D6 | PA_37 | EPD data bit 6 |
| Data (20) | EPD_D7 | PA_38 | EPD data bit 7 |
| High voltage (21) | VCOM | — | Common electrode voltage, −2.5 V to −1.5 V |
| Unconnected (22) | NC | — | Unconnected on the main board |
| Unconnected (23) | NC | — | Unconnected on the main board |
| Unconnected (24) | NC | — | Unconnected on the main board |
| Unconnected (25) | NC | — | Unconnected on the main board |
| Ground (26) | GND | — | Display power ground (VSS) |
| Control (27) | EPD_GMODE | PA_02 | Scan mode selection |
| Control (28) | EPD_CPV | PA_40 | Gate driver shift clock |
| Control (29) | EPD_STV | PA_41 | Gate driver start pulse |
| Unconnected (30) | NC | — | Unconnected on the main board |
| Unconnected (31) | NC | — | Labeled VBORDER on the display, unconnected on the main board |
| Ground (32) | GND | — | Display power ground (VSS) |
| High voltage (33) | VPOS | — | Positive source driver supply, +15 V |
| High voltage (34) | VGH | — | Positive gate driver supply, +28 V |
```

> Notes
> 1. The table above reflects the actual FPC1 connections on page 4 of the schematic. The display pinout labels pin 31 as VBORDER. This pin is unconnected on the main board.
> 2. The TPS65185 (U3, I²C address 0x68) is controlled by PA_42 (TPS_WAKEUP), PA_43 (TPS_PWRCOM), and PA_44 (TPS_PWRUP). The voltages in the table above are the values shown in the schematic. Before use, check VCOM and the power-up and power-down sequences against the display specifications.
> 3. FPC1 pin 6 receives power through an internal switch in U3 and has no direct connection to VDD_3V3. Do not drive the parallel bus while the display logic supply is off.

### Frontlight Interface (FL)

On the frontlight connector **FPC3** (marked **FL**, 6P, 0.5 mm pitch), pins 1 and 6 are LED+, pin 2 is WLED−, pin 5 is CLED−, and pins 3 and 4 are unconnected. On the **AW99703CSR** (U2), HVLED2 connects to WLED− and HVLED3 connects to CLED−. VBAT connects to VBAT_LED through R36, and **FL_EN** (PA_53) controls the driver enable signal. U2 uses PA_20 / PA_21 for I²C dimming (7-bit address 0x36). The PWM pin is unconnected.

### Touch Interface (CTP)

The touchscreen connects to **FPC2** (marked **TP**, 6P, 0.5 mm pitch) and uses a dedicated I²C bus. The schematic lists the 7-bit touchscreen address as 0x07. SCL and SDA are pulled up through R37 and R38, respectively, to CTP_3.3V. Enable U12 before starting communication.

```{table}
:width: 100%
:align: center

| Signal | Corresponding PA Pin | Function |
|:----:|:--------:|:-----|
| CTP_SCL | PA_04 | FPC2 pin 1, I²C clock |
| CTP_SDA | PA_03 | FPC2 pin 2, I²C data |
| CTP_INT | PA_39 | FPC2 pin 3, touch interrupt input |
| CTP_RST | PA_01 | FPC2 pin 4, touchscreen reset |
| CTP_3.3V | — | FPC2 pin 5, connected to the output of U12 through R35 |
| GND | — | FPC2 pin 6, power ground |
| CTP_PWR_EN | PA_05 | Onboard enable signal for U12, not routed to FPC2 |
```

### Sensor and Button Board Interfaces

- **3-axis accelerometer**: The onboard **SC7A20HTR** (U7, I²C address 0x19) shares PA_20 (I2C_SCL) / PA_21 (I2C_SDA) with the front light driver and the display power supply. Neither INT1 nor INT2 is routed out. The software polls the accelerometer for data.
- **Button board (KEY)**: FPC4 is a 6P connector with a 0.5 mm pitch, with pin 1 on the left and pin 6 on the right. Pins 1 and 6 are grounded, pins 2–4 connect to three voltage divider resistors, and pin 5 is the common sampling point PWR_KEY.

### TF Card Interface (J1)

TF card slot J1 uses SDIO2. **Before initializing the TF card, drive PA_52 (TF_PWR_EN) high** to enable the TF_3.3V output of U14. This supply is off by default and has a current limit of 160 mA. R56 (1 MΩ) pulls the TF_DET card detection signal up to VDD_3V3, so card detection is independent of TF_3.3V.

```{table}
:width: 100%
:align: center

| Signal | Corresponding PA Pin | Function |
|:----:|:--------:|:-----|
| TF_SD2_CLK | PA_47 | J1 pin 5, TF_SD_CLK |
| TF_SD2_CMD | PA_48 | J1 pin 3, TF_SD_CMD |
| TF_SD2_DIO0 | PA_49 | J1 pin 7, TF_SD_D0 |
| TF_SD2_DIO1 | PA_50 | J1 pin 8, TF_SD_D1 |
| TF_SD2_DIO2 | PA_45 | J1 pin 1, TF_SD_D2 |
| TF_SD2_DIO3 | PA_46 | J1 pin 2, TF_SD_D3 |
| TF_DET | PA_51 | J1 pin 9, card insertion detection |
| TF_PWR_EN | PA_52 | EN pin of U14, controls power to J1 pin 4 |
```

### Audio Interface

The SF32LB57-DevKit-EPD audio circuitry includes the following components.

- **DAC output**: The main controller feeds the differential signals DAC1P / DAC1N from its 24-bit DAC to the **NS4150B** (U5). The power amplifier draws power from VBAT and is enabled by **AU_PA_EN** (PA_54).
- **Speaker output**: The amplifier outputs VOP / VON connect through L7 / L6 to SPK+ (SPK_OUTP) / SPK− (SPK_OUTN), respectively.
- **PDM microphones**: MIC1 (left) and MIC2 (right) share PA_55 (PDM_CLK) and PA_56 (PDM_DAT). **MIC_PWR_EN** (PA_57) controls U6, which regulates VBAT to PDM_3V3.

> Note: When the audio power amplifier and display operate simultaneously, the total peak current may exceed 500 mA. When debugging with USB power, check the current capacity of the 5 V supply and the VBAT voltage to prevent resets caused by insufficient power.

### Wi-Fi / Bluetooth Interface

The dual-mode Bluetooth radio in the main controller U1 uses JP1 (BT). The standalone **RSCD40LS-00** Wi-Fi / Bluetooth module (U4) uses JP2 (WF) and communicates with the main controller over SDIO1. PA_08 controls voltage regulator U13, while PA_09 connects to the module's own PWR_EN pin. The table below lists the signal assignments.

```{table}
:width: 100%
:align: center

| Signal | Corresponding PA Pin | Function |
|:----:|:--------:|:-----|
| WiFi_SD1_CLK | PA_14 | WF_SD_CLK, SDIO clock |
| WiFi_SD1_CMD | PA_15 | WF_SD_CMD, SDIO command |
| WiFi_SD1_DIO0 | PA_16 | WF_SD_D0, data bit 0 |
| WiFi_SD1_DIO1 | PA_17 | WF_SD_D1, data bit 1 |
| WiFi_SD1_DIO2 | PA_12 | WF_SD_D2, data bit 2 |
| WiFi_SD1_DIO3 | PA_13 | WF_SD_D3, data bit 3 |
| WF_PDN | PA_09 | Connects to PWR_EN on U4 pin 12 |
| WF_PWR_EN | PA_08 | Controls the WF_3V3 supply output of U13 |
| HST_WAK_WF | PA_10 | The main controller wakes the module through R53 (U4 pin 24, R52 not populated) |
| WF_WAK_HST | PA_11 | The module wakes the main controller (U4 pin 13) |
| WL_BT_ANT | JP2 (WF) | U4 pin 2 connects to a 4th-generation IPEX antenna connector |
```

### Buttons

The external button board connects 3 buttons through **KEY** (FPC4). All buttons share **PA_34 (PWR_KEY / GPADC_CH6)**. R65 (10 kΩ) pulls the common sampling point low. Pressing each button individually connects the sampling point to a different pull-up resistor. The table below lists the voltages shown in the schematic.

```{table}
:width: 80%
:align: center

| Name | Control Signal | Description |
|:----:|:---------|:-----|
| KEY-1 | PA_34 (GPADC_CH6) | Connects FPC4 pins 2 and 5, R68 = 1.1 kΩ, approximately 2.97 V |
| KEY-2 | PA_34 (GPADC_CH6) | Connects FPC4 pins 3 and 5, R67 = 2.8 kΩ, approximately 2.58 V |
| KEY-3 | PA_34 (GPADC_CH6) | Connects FPC4 pins 4 and 5, R66 = 5.1 kΩ, approximately 2.19 V |
| Host-controlled reset | CH343P_RTS# → U11 EN | Switches the main supply off and back on without using any of the buttons above |
```

### Debug Interfaces

The development board supports two debugging and download methods. **DBG-UART is the default debugging and download port, and SWD is the alternate debug port**.

1. **DBG-UART Download (Default Debugging and Download Port)**
   - Connect the board to a PC via USB Type-C (USB1). The main controller's PA_18 (UART_RX) connects to TXD on the CH343P, and PA_19 (UART_TX) connects to RXD on the CH343P.
   - The host can use RTS / DTR to reset the board and enter download mode. Serial downloads require no changes to the onboard resistors.
   - According to Figure 5-17 in the chip datasheet, PA_18 and PA_19 serve as the debug serial port only if PA_01 is low at startup. If PA_01 is high, SWD switches to PA_18 and PA_19, and the SWD functions on PA_43 and PA_44 are disabled. On this board, PA_01 connects to the touchscreen reset signal CTP_RST. If the serial port shows no startup log, check the level on this pin at power-up.
2. **SWD Debugging (Alternate Debug Port)**
   - SWCLK1 test point: Connected through R27 to PA_43 (U1 pin 52).
   - SWDIO1 test point: Connected through R32 to PA_44 (U1 pin 51).
   - **Default configuration**: R29 and R31 are populated with 0 Ω resistors. PA_43 and PA_44 connect to VCOM_CTRL and PWRUP on U3, respectively. R27 and R32 are unpopulated, leaving the SWD test points disconnected from the main controller.
   - **Switching to SWD**: First check the pin multiplexing and the components fitted on the board. Disconnect USB and the battery, remove R29 and R31, and install R27 and R32 (both 0 Ω). The main controller can no longer control the EPD power supply through these two pins. Before using the display again, power off the board and restore the default resistor configuration.


### Host-Controlled Reset and Entry into Download Mode (RTS / DTR)

The PC controls the main power supply and BOOT through the onboard CH343P (U8). The main controller samples the level of BOOT (PA_00) **when VDD_3V3 powers up**. The two control signals operate as follows.

- **RTS# (main power control)**: CH343P_RTS# connects to the EN pin of U11. Driving it low turns off VDD_3V3. Releasing it restores VDD_3V3 and powers the main controller back up. This operation leaves VBAT and USB 5 V connected.
- **DTR (BOOT control)**: Driving CH343P_DTR low turns on Q1 (AO3401A), allowing VDD_3V3 to pull BOOT high through Q1 and R79. Holding this state when the main supply returns puts the main controller into download mode.

#### Procedure

**Entering BOOT Download Mode to Flash Firmware**

1. Connect a USB data cable and open the serial port for the CH343P. The steps below assume that selecting RTS or DTR in the serial tool drives the corresponding signal low.
2. Select **DTR** to turn on Q1.
3. Select **RTS** to turn off VDD_3V3, then clear **RTS** to restore VDD_3V3. Keep DTR selected throughout this step.
4. With BOOT high at power-up, the main controller enters download mode. Check the serial port for **`SFBL`**.
5. After confirming that the main controller is in download mode, flash the firmware using a tool such as SifliTrace / Impeller.

**Exiting BOOT and Entering Run Mode**

1. After flashing, clear **DTR** to release the BOOT pin.
2. Reset the chip once more using RTS (select RTS → clear RTS). The chip powers back up and enters normal run mode.

#### Automating Repeated Flashing and Testing with an AI Agent

If the serial tool or script can control RTS and DTR independently, use the following sequence to automate flashing and debugging.

> Drive DTR low, then drive RTS# low and release it. Confirm that the main controller has entered download mode before flashing the firmware. After flashing succeeds, release DTR first, then drive RTS# low and release it. Read the application's startup log to verify the result.

> Tip: The checkbox state in a serial tool or the logical value in an API may not directly reflect the voltage level on a pin. If the board does not enter download mode, check the actual levels of CH343P_DTR and CH343P_RTS# and verify that BOOT is high when VDD_3V3 returns.

## Flashing Test Firmware

### Flashing Test Firmware with Impeller

> Note: The host can automatically reset the board and enter download mode using RTS / DTR, including in automated AI Agent workflows. See “Host-Controlled Reset and Entry into Download Mode (RTS / DTR)” above.

Connect a USB cable to the USB Type-C port, open the SiFli Technologies firmware download tool, and select the appropriate COM port and program.

1. **Download Mode**
   - When using the tool's automatic download feature, DTR controls BOOT and RTS# turns U11 off and back on to restore power. If the board does not enter download mode, follow the procedure above to control RTS / DTR manually.
2. **Software Development Mode**
   - After the download completes, release DTR and use RTS# to power-cycle the main controller and enter run mode. Open the serial port to view the application log.

**For details, see** [Impeller Firmware Flashing Tool](https://wiki.sifli.com/en/tools/烧录工具.html)

### Downloading and Debugging with JLink SWD

<img src="assets/57DEVKIT-EPD_SWD_Adapter.png" width="80%" align="center" />

<div align="center"> SWD Debugger Wiring Diagram </div>

First check the SWD pin multiplexing and the configuration of R27, R32, R29, and R31 as described in “Debug Interfaces.” Verify that the actual board functions match the test point labels. Connect SWD-CLK on the J-Link to **SWCLK1 (PA_43)**, SWD-DIO to **SWDIO1 (PA_44)**, and GND to the development board ground. Confirm that the debugger's VCC pin is a target voltage reference input before connecting it to **VDD_3V3** on the development board. Do not connect the debugger's power output directly to the mainboard supply.

### EPD Display Interface

The SF32LB57-DevKit-EPD supports an **8-bit parallel EPD (electronic paper display) interface**.

- Interface type: 34P FPC connector with a 0.5 mm pitch (FPC1, AFC34-S34FIA-00)
- Data bus: EPD_D0–EPD_D5 connect to PA_28–PA_33, and EPD_D6 / EPD_D7 connect to PA_37 / PA_38, respectively
- Control signals: CLK / LE / OE / SPH connect to PA_24–PA_27, GMODE connects to PA_02, and CPV / STV connect to PA_40 / PA_41, respectively
- The display logic supply is TPS_3V3. The **TPS65185RSLR** supplies VPOS (+15 V), VNEG (−15 V), VGH (+28 V), VGL (−20 V), and VCOM (−2.5 V to −1.5 V)
- The **AW99703CSR** drives the front light (FPC3, silkscreen label FL) and supports I²C dimming. Before using the display, confirm that PA_43 / PA_44 are reconnected to the display power control circuit

**For details, see** [Display Debugging Tool](https://wiki.sifli.com/en/tools/屏幕模组调试.html)

## Obtaining Samples

Retail samples and small batches are available directly on Taobao. For volume orders, email <sales@sifli.com> or contact customer service on Taobao for sales contact information. Open-source contributors can apply for free samples. Join QQ group 674699679 for discussion.

## Related Documents

- [SF32LB57x Chip Datasheet](https://downloads.sifli.com/docs/Datasheet/57X/DS5702-SF32LB57X-Datasheet%20V0p2p3.pdf)
- [SF32LB57x User Manual](https://downloads.sifli.com/docs/user%20manual/57/UM5701-SF32LB57x-User%20Manual%20V0p1p2.pdf)
- [SF32LB57x Hardware Design Guide](https://wiki.sifli.com/en/hardware/SF32LB57x-HW-Application.html)
- [SF32LB57x Product Brief](https://downloads.sifli.com/docs/Datasheet/%E5%B8%B8%E4%BE%9B%E7%94%B5/PB5702-SF32LB57X-Product%20Brief%20v0p4.pdf)
- [SF32LB57-DevKit-EPD Development Board Hardware Resources](https://downloads.sifli.com/hardware/files/documentation/ProPrj_SF32LB57-DevKit-EPD_2026-12-21.epro2)

---

**Mainboard V1.2 Hardware Changes from V1.1**

1. **Main and Wi-Fi power supplies**: U11 and U13 changed from ETA3425D2G to the pin-compatible ETA3426D2G. The output current per channel increased from 600 mA to 1.2 A. Capacitor C85 was added.
2. **Display power interrupt**: Pull-up resistor R41 was removed because the open-drain INT# output of the TPS65185 (U3) is unused.
3. **Display current measurement**: R50 (0 Ω) was added in series between VBAT and TPS_VBAT to facilitate measurement of the input current to the display power circuit.
4. **Display logic supply**: The internal 3.3 V power switch in U3 was enabled. U3 pin 45 connects to VDD_3V3, and pin 46 outputs TPS_3V3. Pin 6 of display connector FPC1 now receives power from TPS_3V3.

**Mainboard V1.1 Hardware Changes**

1. **Front light driver**: HVLED2 on U2 now connects to WLED−, and HVLED3 connects to CLED−. C27 changed from 1 µF to 4.7 µF.
2. **Touchscreen interface**: The pin order on FPC2 was reversed (180° rotation). CTP_RST connects to PA_01, CTP_INT to PA_39, CTP_SDA to PA_03, and CTP_SCL to PA_04.
3. **Battery charging**: R87 changed to 1.5 kΩ, setting the charging current to approximately 666 mA.
4. **TF card power supply**: Load switch U14 and associated components C83, C84, R94, and R95 were added. PA_52 changed from TPS_GOOD to TF_PWR_EN to control power to the TF card. Card detection pull-up resistor R56 changed to 1 MΩ.
5. **Antenna connectors**: JP1 (BT) and JP2 (WF) both changed to 4th-generation IPEX antenna connectors.
6. **Wi-Fi module**: U4 was replaced with the RSCD40LS-00. R52 is now unpopulated, and R53 is populated.
