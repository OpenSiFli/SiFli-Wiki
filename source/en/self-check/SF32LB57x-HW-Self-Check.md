# SF32LB57x Hardware Self-Check Guide

:::{attention}
This document is intended for the hardware design self-check of the SF32LB57x series chips. After completing the hardware design, please check item by item against this document to ensure the hardware design meets specification requirements.
Before reading, please make sure you have completed:
[Hardware Design Guide](/hardware/SF32LB57x-HW-Application)
:::

## 1. Basic Introduction

This document is the hardware self-check guide for the SF32LB57x series chips, covering three packages (QFN68L, QFN80L, and BGA112) and two power supply schemes (battery-powered and 3.3V-powered).

This document targets SF32LB57x hardware whose prototype has been completed and boards have been returned. The focus is not to re-check the design scheme, but to confirm whether the board is capable of stable operation during power-up, download, communication, and use, through measured test points, an oscilloscope, a multimeter, and a serial port. Perform basic checks first, then locate problems through the exception FAQ.

:::{important}
**Before applying power, confirm the power supply method corresponding to the chip version you are using:**

- **Battery-powered version**: VBUS/VBAT/VCC are the system power supplies; the chip integrates an on-chip charging management module and supports USB charging. Even when powered via USB, the battery must be connected to VBAT for the system to work stably. Power-on voltage is 3.5V±10%, the default software low-battery threshold is 3.48V, the range for a regulated supply is 3.6 ~ 4.7V, and 3.8V is recommended
- **3.3V-powered version**: Connect a 2.97V ~ 3.63V external power source via PVDD; there is no on-chip charging management module
- **BUCK output**: The on-chip BUCK outputs approx. 3.3V as VSYS, and the BUCK_FB feedback point is approx. 1.25V
- **3.3V LDO**: For the battery version, VDD33_VOUT1 is enabled by default (150mA), while VDD33_VOUT2 has no output by default and requires software enable; the load current at the moment of enable must not exceed 30mA, otherwise the LDO fails to start
  :::

### 1. Recommended Tools

- Multimeter: for measuring supply voltages, test point voltages, and short circuits
- Oscilloscope: for observing clock waveforms, ripple, and power-up transients
- USB cable and serial port tools
- Backup power supply, replaceable battery, or charger

### 2. Test Conditions

- Before powering up the board, confirm there is no obvious short circuit, no reversed polarity, no solder whiskers or bridging
- Before testing, confirm the test points have been provided and are accessible
- Perform static measurements first, then dynamic power-up and communication tests

### 3. Pre-Power-On Checks

Perform visual inspection and simple electrical checks first to avoid chasing obvious problems after power-up.

- Check whether key components are missing, installed in reverse, cold-soldered, or obviously shorted
- Confirm the orientations of the power input connector, charging port, and battery connector are correct
- Confirm key test points (VBAT, PVDD, GND, AVDD33, DBG_UART_RXD (PA18), DBG_UART_TXD (PA19), PA00, PA01) have been provided and are measurable
- Confirm the reset, download, and debug pins are not mistakenly pulled low or high by peripherals

### 4. Key Component Selection Requirements

:::{important}
The parameter selection of the crystal and inductors directly affects chip startup, operating stability, and power quality. Mismatched parameters may cause failure to start, crashes, restarts, or power abnormalities. Please re-confirm that the component models and parameters used meet the following requirements.
:::

#### 48MHz Main Clock Crystal

| Parameter | Requirement | Description | Consequence if Abnormal |
| :----------- | :------------------------------ | :----------------------------------------------- | :--------------------------------------- |
| Frequency | 48MHz | Must be exactly matched | Oscillation fails to start, abnormal startup |
| Load capacitance CL | 7pF ≦ CL ≦ 12pF (8.8pF recommended) | Consistent with the value recommended in the chip datasheet; no parallel capacitor is needed when CL<12pF | Large frequency deviation, abnormal RF communication; excessively large deviation affects startup |
| Frequency accuracy | △F/F0 ≦ ±10ppm | Insufficient accuracy causes communication baud rate deviation | Communication baud rate deviation |
| ESR | ≦ 30Ω (22Ω recommended) | ESR is related to power consumption; the smaller the better | Failure to start, no clock output after power-up |
| Package | 1612 / 2012, etc. | Confirm matching with PCB pads | - |
| Operating temperature range | -40°C ~ +85°C | Must cover the product operating environment | - |

#### 32.768kHz RTC Crystal

| Parameter | Requirement | Description | Consequence if Abnormal |
| :----------- | :----------------------------------------------- | :----------------------------------------------------------- | :--------------------------------- |
| Frequency | 32.768kHz | Must be exactly matched | Inaccurate RTC timing, large deviation in low-power wake-up time |
| Load capacitance CL | 7pF or 11.5pF (11.5pF by default; 7pF requires a register change) | Neither 7pF nor 11.5pF crystals need a parallel capacitor; other specifications require testing the matching capacitor yourself | Difficulty starting oscillation, failure to wake up in low-power mode |
| Frequency accuracy | △F/F0 ≦ ±20ppm | Insufficient accuracy affects RTC timing accuracy | Affects RTC timing accuracy |
| ESR | ≦ 80kΩ (38kΩ recommended) | Too high may prevent oscillation or cause abnormal low-power wake-up | Failure to start, complete RTC function failure |
| Operating temperature range | -40°C ~ +85°C | Must cover the product operating environment | - |

#### DC-DC Inductor

| Parameter | Requirement | Description | Consequence if Abnormal |
| :-------------- | :-------------------------- | :------------------------ | :------------------------------------------- |
| Inductance | 4.7μH (±20%) | Must match the recommended value in the chip datasheet | Increased output voltage ripple, reduced efficiency, possible undervoltage protection triggering |
| Saturation current | ≧ 450mA | Must meet peak load current requirements | Inductor saturation under heavy load, output voltage droop, chip reset |
| DC resistance (DCR) | ≦ 0.4Ω | Too high reduces efficiency and generates heat | Reduced efficiency, severe heating, shortened battery life |
| Package | 0805 or 1008 | Confirm matching with PCB pads | - |
| Magnetic shielding | Shielded type preferred | Reduces EMI interference | - |
| Frequency characteristics | Suitable for 1MHz ~ 3MHz switching frequency | Must match the chip DC-DC switching frequency | - |

## 2. Power Supply and Power-Up Self-Check

After power-up, first confirm that the main power supply is normal, then check whether the internal LDO/PMU outputs meet expectations. It is recommended to measure in the order of "input → intermediate nodes → load end".

### 2.1 Voltage Check Table

#### Battery-Powered Version

| Test Point | Normal Operation | Description |
| :---------: | :-------------------------------: | :-----------------------------------------------: |
| VBUS | 4.5V ~ 5.5V | USB charging input |
| VBAT | 3.0V ~ 4.7V | Battery power node |
| VCC | 3.0V ~ 4.7V (3.8V recommended) | System power input, default software low-battery threshold 3.48V |
| VSYS | approx. 3.3V | BUCK output, powers AVDD_BRF |
| BUCK_LX | approx. 3.3V | BUCK inductor switching node |
| BUCK_FB | approx. 1.25V | BUCK feedback pin |
| VDD_VOUT1 | approx. 1.1V | Internal LDO1 output |
| VDD_VOUT2 | approx. 0.9V | Internal LDO2 output |
| VDD_RET | approx. 0.9V | RET LDO output |
| VDD_RTC | approx. 1.1V | RTC LDO output |
| VDD18_VOUT | approx. 1.8V | 1.8V LDO output, not for external supply |
| VDD33_VOUT1 | approx. 3.3V (enabled by default) | 3.3V LDO1, 150mA load capability, powers external Flash and AVDD33_AUD |
| VDD33_VOUT2 | approx. 3.3V (no output by default, software enable required) | 3.3V LDO2, can power a motor or LCD display |
| AVDD_BRF | 2.97V ~ 3.63V | RF power supply input (connected to VSYS) |
| AVDD33_AUD | 2.97V ~ 3.63V | Audio power supply input (connected to VDD33_VOUT1) |
| MIC_BIAS | 1.4V ~ 2.8V | Microphone bias power supply output |

#### 3.3V-Powered Version

| Test Point | Normal Operation | Description |
| :--------: | :---------------------------: | :--------------------------------------------------: |
| PVDD | 2.97V ~ 3.63V | PMU power supply input |
| VBATS | - | Battery voltage detection input, range 0 ~ 4.7V |
| VDDIOA | 1.8V or 3.3V (1.62V ~ 3.63V) | GPIO power supply input |
| BUCK_LX | approx. 3.3V | BUCK inductor switching node |
| BUCK_FB | approx. 1.25V | BUCK feedback pin |
| VDD_VOUT1 | approx. 1.1V | Internal LDO1 output |
| VDD_VOUT2 | approx. 0.9V | Internal LDO2 output |
| VDD_RET | approx. 0.9V | RET LDO output |
| VDD_RTC | approx. 1.1V | RTC LDO output |
| AVDD33 | 2.97V ~ 3.63V | Analog power supply input |
| VDD18_VOUT | approx. 1.8V | 1.8V LDO output, not for external supply |
| VDDIOSB | 1.8V or 3.3V (depends on model) | SIP SB IO power supply; co-packaged PSRAM uses 1.8V, co-packaged Nor uses 3.3V |
| AVDD_BRF | 2.97V ~ 3.63V | RF power supply input |
| AVDD33_AUD | 2.97V ~ 3.63V | Audio power supply input |
| MIC_BIAS | 1.4V ~ 2.8V | Microphone bias power supply output |

#### Power Supply Self-Check Points

- If VBUS has no voltage, first check the charging port, connector, charger, and protection components; for the battery version, if VBAT is lower than expected, check the battery connector and power path
- If BUCK_LX/BUCK_FB is abnormal, suspect problems with DC-DC-related components, the inductor, or the feedback network
- If VDD_VOUT1/VDD_VOUT2 have no voltage, first confirm whether the chip has powered up normally
- **VDD33_VOUT1/VDD33_VOUT2 have soft-start current limiting**: The load current at the moment of enable must not exceed 30mA, otherwise the LDO fails to start; the 150mA load capability is available only after full enable
- For the 3.3V version, PVDD, AVDD33, AVDD_BRF, and AVDD33_AUD all connect to 3.3V; use a star topology in PCB routing and run separate traces to each pin
- When VDDIOA is connected to 1.8V, the internal Flash read/write rate must be below 80MHz; when connected to 3.3V, the default 104MHz can be configured

### 2.2 Flash Memory Power Supply Check

The SF32LB57x supports external SPI Nor Flash, SPI NAND Flash, SD Nand Flash, and eMMC; the boot medium is selected through the Bootstrap pins.

| Memory Type | Power Supply | Power Switch Required | Control Pin | Description |
| :---------------------------- | :----------------------- | :--------- | :----- | :----------------------- |
| External SPI Nor Flash (battery version) | VDD33_VOUT1 (3.3V) | Depends on the design | PA21 | Powered directly by VDD33_VOUT1 |
| External SPI Nand Flash (battery version) | VDD33_VOUT1 + power switch | Required | PA21 | High level turns on, low level turns off |
| External SD Nand / eMMC (battery version) | External LDO | Required | PA21 | The LDO enable pin is recommended to be controlled by PA21 |
| External boot medium (3.3V version) | Unified external LDO | Required | PA21 | The LDO enable pin is recommended to be controlled by PA21 |

:::{important}
**Flash power supply check points:**

1. **PA21 is fixed as the power enable pin of the boot memory**: high level turns on, low level turns off; for package models without PA21, a pin with a default pull-up can be used as the control pin
2. **Bootstrap pull-up**: In the reference design, pull-up resistor positions are reserved for both PA13 and PA17; select according to the actual memory, with a recommended value of 7.5kΩ
3. **Hibernate mode**: When using Hibernate mode, the boot memory supply must be turned off; otherwise there is a leakage current risk
4. **Large-capacity Flash**: When an external ≥32MB SPI Nor Flash is used, power must be cut off through a power switch so that the Flash exits 4BYTE Mode
5. **Boot medium selection**: Bootstrap[1]=PA13, Bootstrap[0]=PA17; LL is SPI Nor, LH is SPI Nand, HL is SD Nand, HH is eMMC
   :::

### 2.3 Power Ripple and Power-Up Sequence

- Use an oscilloscope to observe whether the main power supply and analog power supply show obvious droops or spikes at the moment of power-up
- Observe whether the power-up sequence shows reset jitter, supply hysteresis, or momentary short circuits
- If the board crashes or restarts immediately after power-up, first check the power ripple, reset release sequence, and load switch

## 3. Clocks

### 3.1 48MHz Main Clock

- Use an oscilloscope to observe whether stable oscillation exists at the nodes corresponding to the 48MHz crystal
- If there is no waveform, first check the crystal, load capacitors, bypass network, and corresponding test points
- If a waveform exists but the frequency deviates significantly, first check the crystal model, matching capacitors, and component mounting quality

### 3.2 32.768kHz RTC Clock

- Use an oscilloscope or frequency counter to confirm whether the 32.768kHz clock is stably present
- An abnormal RTC clock causes abnormal low-power wake-up, timing, and certain peripheral functions
- If the 48MHz clock is normal but the 32K clock is abnormal, first check the RTC crystal and its matching network

## 4. Serial Port Output

:::{important}

- The content of this chapter verifies that the chip boot output is normal

SiFli serial port tool: [SiFli_Trace tool download](https://downloads.sifli.com/tools/SiFli_Trace/SiFli_Trace_latest.7z)

:::

### 4.1 Serial Port Connection

1. Chip TX ↔ serial converter board RX; chip RX ↔ serial converter board TX. Reversed connection results directly in no communication and no output
2. Serial level matching: chip IO voltage = converter board voltage (1.8V to 1.8V, 3.3V to 3.3V)

### 4.2 Serial Communication Verification

:::{important}
**Even if there is no user program in the chip, the SF32LB57x automatically outputs boot logs containing the string "SFBL" through DBG_UART after power-up.** This is inherent behavior of the chip's internal ROM and can be used to verify that the serial communication link works properly.
:::

After connecting the serial tool (baud rate 1000000), power up and observe the DBG_UART output:

- If you can see output containing **"SFBL"**, the serial communication link is normal (TX/RX connected correctly, levels matched, baud rate correct), even if no program has been flashed into the chip yet
- If you see no output at all, troubleshoot in order:
  - Confirm whether TX/RX are reversed
  - Confirm whether the serial tool level matches the chip IO level (1.8V or 3.3V, depending on the VDDIOA design value)
  - Confirm the baud rate is set to 1000000
  - Confirm the DBG_UART pins (PA18/RXD, PA19/TXD) are not occupied or shorted by peripherals
  - Confirm the chip power supply is normal and the chip has powered up normally

Serial port and control pin correspondence (per Table 2-9-1 of the Hardware Design Guide):

| Signal | Pin | Description |
| :----------- | :--- | :----------------------------------------- |
| DBG_UART_RXD | PA18 | USART1_RXD, default debug serial port |
| DBG_UART_TXD | PA19 | USART1_TXD, default debug serial port, outputs boot information after power-up |
| SWD_CLK | PA43 | SWCLK |
| SWD_DIO | PA44 | SWDIO |

:::{note}
PA18, PA19, PA43, and PA44 withstand up to 5.5V, making them suitable for debug ports that are frequently plugged and unplugged. In normal boot mode, only DBG-UART and SWD can download programs; after entering BOOT mode, normal UART and USB downloads are also available.
:::

### 4.3 Reset Detection

:::{important}
The SF32LB57x implements long-press reset through **PA34** and is **active-high**: the hardware has a default 10kΩ pull-down to low, the pin is pulled high when the button is pressed, and a long press of about 10s automatically resets the chip. This pin is also multiplexed as the power on/off button, the same scheme as the 52x.
:::

- After power-up, confirm PA34 defaults to low level (not pressed), and the chip runs normally after the main power supply is stable
- Long-press the button (about 10s) and confirm the board can trigger a hardware reset and restart
- If there is no response after a long-press reset, first check: whether PA34 is correctly connected to the button circuit (the 10kΩ pull-down must be placed on the main board), whether the button works, and whether the main power supply is stable
- If the device resets repeatedly on its own, first confirm PA34 is not mistakenly pulled high, then check whether VBAT/PVDD drops periodically

### 4.4 Bootloader Boot Output (SFBL, CSFBL)

:::{important}
After reset, the internal BootROM of the SF32LB57x outputs a boot identifier through DBG_UART; a normal boot prints **SFBL**.
:::

**Normal boot flow (PA00/PA01 and the host BOOT switch not set to download mode):**

```text
Reset
  |
  +-- Output SFBL
  |
  +-- Check the user image in Flash
  |      +-- Image valid → boot user program
  |      +-- No valid image → automatically enter download mode
  |
  +-- [When entering download mode] Output:
         receive boot info, stop it!!!
         enter boot mode flow success!!!
```


**Download mode boot flow (host BOOT switch on, or reset after the PA00/BOOT register is set):**

```text
Reset (enter download mode)
  |
  +-- Output SFBL
  |
  +-- Wait for host handshake (about 2 seconds)
  |      receive boot info, stop it!!!
  |      enter boot mode flow success!!!
  |
  +-- Wait for download commands
```


:::{note}
The SF32LB57x supports four download methods: DBG-UART, SWD, normal UART, and USB. In normal boot mode, only DBG-UART and SWD can download; all interfaces are opened only after entering BOOT mode. Entering download mode requires hardware BOOT MODE configuration: pull PA00 high or set the BOOT register (the host BOOT switch being on also works), combined with the PA01 configuration; see Table 2-9-2 of the Hardware Design Guide for details.

The boot medium type is selected by the Bootstrap pins (PA13 = Bootstrap[1], PA17 = Bootstrap[0]): LL is SPI Nor Flash, LH is SPI Nand Flash, HL is SD Nand Flash, and HH is eMMC.

![](./assets/boot_CSFBL.png)
:::

If, after pressing reset, SFBL is output first and **CSFBL** is output after a wait, this indicates a Flash read failure or no valid firmware in Flash; first check the boot memory supply (PA21), the Bootstrap pull-up/pull-down configuration, and soldering.

## 5. Firmware Flashing

:::{important}

- Please use the SiFli download tool for flashing; faults can be located through logs

Software download tool: [Impeller download](https://downloads.sifli.com/tools/Impeller_COMMON.7z)

Impeller: [User guide](https://wiki.sifli.com/en/tools/%E7%83%A7%E5%BD%95%E5%B7%A5%E5%85%B7.html)

:::

### 5.1 Flashing Logs

For the key log nodes and judgment methods during flashing, see the "Quick Reference for Key Log Nodes" in "6. Common Fault FAQ"; you can directly compare against the log to locate the failed stage.

## 6. Common Fault FAQ

### 1. Serial Communication

#### FAQ1: No output after serial reset

A: Suggested troubleshooting

1. Serial TX-RX not connected in a crossed manner

2. Main power input, 48M crystal, or BUCK circuit fault

#### FAQ2: Garbled output after serial reset

A: Incorrect baud rate setting; always use the 1000000 baud rate

#### FAQ3: Repeatedly printing "enter boot mode flow error 1"

A: The chip TX is normal, but the RX path is open-circuited / cold-soldered / level mismatched

#### FAQ4: Repeated resets after power-up / periodic resets

Q: The device resets repeatedly

A: Check the power supply; confirm VBAT/PVDD and BUCK outputs are stable; the battery version requires a connected battery.
Q: The device resets approximately once every 10s periodically

A: Confirm PA34 is not mistakenly pulled high (active-high; a 10s long press triggers a reset), and check whether VBAT/PVDD drops periodically

#### FAQ5: The chip contains a program, but after power-up reset it only outputs SFBL and does not run the user program

R: PA00 or the BOOT register is set (or the host BOOT switch is on), so the chip enters BOOT MODE

A: Restore PA00 to low, turn off the host BOOT switch, then reset (PA01 determines the SWD switch and boot information output; see Table 2-9-2)

#### FAQ6: The chip appears frozen after connecting the serial port

R: Some development boards reset via the RTS pin of the on-board serial port. After the board is powered on again, connecting the serial port with the tool for the first time triggers a board reset, or during use the board may power off when the serial port is opened

A: Go to Device Manager -> right-click the port properties -> select Port Settings (Advanced) -> check "Disable modem flow control". The sifli_trace tool has an RTS reset function

![](./assets/Modem.png)


:::{warning}
**Temporary verification method when flashing worked earlier but the serial port is later completely unresponsive**: The RX supply can be temporarily raised (1.8V→3.3V / 3.3V→3.6V) to check whether it is a marginal-level problem. ⚠️ This method is **for single fault verification only and must not be used long-term**; overvoltage will cause IO back-feeding and burn out the serial port, and a normal serial overshoot must not exceed the IO voltage by more than +0.3V. Restore the design level after verification.
:::

#### Download Mode Troubleshooting Points

- If you only see **SFBL** but not the subsequent `receive boot info` and `enter boot mode flow success`, the link from the PC's TX to the MCU's RX is not working, or PA00/the BOOT register/the host BOOT switch is not configured (BOOT MODE not entered)
- Pull PA00 high or set the BOOT register (the host BOOT switch being on also works), combined with the PA01 configuration, then reset the chip to enter BOOT MODE
- BOOT mode entry: PA00 or the BOOT register set (or the host BOOT switch on); PA01 determines whether to switch to SWD. Normal boot requires both PA00/PA01 low and the host BOOT switch off (see Table 2-9-2 of the Hardware Design Guide for details)

### 2. Flashing Failure

```text

Flashing failure → Step 1: check whether there is a progress bar
├─ No progress bar: serial/BOOT/wiring faults (handled uniformly)
│  ├─ Fails 1 second after clicking Flash → serial port occupied, COM conflict
│  ├─ Trace shows no output at all → main power/48M crystal/BUCK/TX-RX reversed/BOOT not entered
│  ├─ BOOT output present, but no reply after typing help → chip RX/converter board TX open circuit
│  └─ Driver loading fails → wrong chip model selected in the tool, missing Flash power supply, abnormal core voltage
├─ Enters BOOT but driver flashing fails
├─ Stuck mid-progress with a bar/fails at a fixed address: Chapter 4 (internal/external Flash distinction, Flash power supply, driver configuration, pull-up/pull-down, ID adaptation)
├─ Random probabilistic failures: Chapter 5 (crystal/inductor/power/serial/Flash component signals)
└─ 99% verification failure: see FAQ13
```

#### 2.1 Viewing Logs

##### 2.1.1 Log Storage Path

```text

Impeller tool: <tool root directory>\log\channel\<date>\chanx_<date>.txt
```

##### 2.1.2 Quick Reference for Key Log Nodes

| Log Node | Key Log Content | Status Judgment | Description |
| :---------: | :----------------------------------: | :------------------: | :-----------------------: |
| Stage 1.1 | uart COMxx open success | Serial port opened normally | Serial wiring, serial port occupation |
| Stage 1.2 | EnterDebugMode success | Successfully entered BOOT | BOOT operation, RX hardware fault |
| Stage 1.3 | DownLoadFileRam over: PASS | Underlying flashing driver loaded successfully | Chip model, core power supply |
| Stage 1.4 | -SiFli Corporation version print | Chip core initialization completed | Power supply, crystal, BUCK inductor |
| Stage 2.1 | id:0xXXXXXXXX | External Flash identified normally | Storage pull-up/pull-down, QSPI/SDIO wiring |
| Stage 2.1 | id:0x00000000 | External Flash not identified | Flash power supply, wiring, driver configuration |
| Stage 2.2 | download_image_simple_thread success | Main image written successfully | Flash power supply, wiring, driver configuration |
| Stage 2.3 | OTP_FACTORY_WRITE_PASS | MAC/SN written successfully | OTP power supply, SN/MAC configuration |
| End | FINAL_PASS | All flashing verifications passed | No fault |

##### 2.1.3 Complete Flashing Log Sample

The following is a sample log for a successful flashing scenario (for reference; different models differ only in file name and version number):

```text

workpath: D:\svn_tool\Impeller_x30_2022_m5\Release,
toolpath: D:\svn_tool\Impeller_x30_2022_m5\Release
cur version 3.8, driver_external/internal_20251030
uart COM19 open success
//---------------------------- 1.1 Up to this point, the serial port opened normally
RAM_PATCH: D:\svn_tool\Impeller_x30_2022_m5\Release\file\ram_patch_52X.bin
SIG_PUB: D:\svn_tool\Impeller_x30_2022_m5\Release\file\sig_pub.der
channel DownLoadUart start
uart COM19 open success
EnterDebugMode success: curbaund (1000000)
//---------------------------- 1.2 Up to this point, serial debugging opened normally
WriteMemSingle success: 0xf000edf0 0xa05f0003
ReadMemSingle success: 0xf000ee08 0x00000000
WriteMemSingle success: 0xf000ee08 0x00010000
WriteMemSingle success: 0xf000edfc 0x01000001
WriteMemSingle success: 0xf000ed0c 0x05fa0004
DownLoadFileRam start
use driver: ...\file\ram_patch_52X.bin
DownLoadFileRam over: PASS
//---------------------------- 1.3 Up to this point, the flashing driver was downloaded successfully
Serial:c2,Chip:4,Package:3,Rev:3  Reason:00000000
\ | /
- SiFli Corporation
/ | \     build on Oct 30 2025, 2.4.0 build 4f1f8907
2020 - 2022 Copyright by SiFli team
curent ver 20251030, otpbase 0x12000000
psram size:0x800000 addr:0x60000000
//---------------------------- 1.4 Up to this point, all initialization is complete and the main function is entered
burn_speed 3000000 1000
OK

//---------------------------- 2 The following is the flashing flow
downloadfile: d:\work\ota_manager.bin  addr: 0x120ae000  len: 377128 Byte
burn_erase_write 0x120ae000 0x5c128
addr:0x120ae000 base:0x12000000 size:0x1000000 sector:0x1000 page:0x0 id:0x182085
ext_flash -1, g_base_addr 0x0, g_base_size 0x0
//---------------------------- 2.1 Check the corresponding flash/emmc information; NOR/NAND flash must have an id; 0 means not identified
RX_WAIT:0 0
[0] run thread 0 addr:0x120ae000 len:0x20000
OK
burn_verify 0x120ae000 0x5c128 0x43330e70
V: 0x43330e70 vs 0x43330e70, TIMR:0xff DCR:0x800000
OK
download_image_simple_thread success
//---------------------------- 2.2 Up to this point, this image has been flashed
otpwrite: otp_factory_write 1 c80013140010
FACTORY_CFG_ID_MAC write ok with 6
OTP_FACTORY_WRITE_PASS
//---------------------------- 2.3 Up to this point, the MAC was written successfully; other OTP operations are similar
DownLoadUart success
DownLoadUart() pass
FINAL_PASS
```

### 3. Flashing Without Progress Bar

#### Pre-Flashing Must-Check: Tool Chip Model Matches External Memory

The chip model suffix selected in the flashing tool must correspond one-to-one with the external memory; a wrong selection prevents the underlying driver (ram_patch) from loading and results in no progress bar:

| External Memory | Tool Model Suffix | Example |
| :----------- | :----------- | :--- |
| No external NOR Flash | Without `_NAND` / `_SD` | SF32LB5xx |
| SPI NAND Flash | `_NAND` | SF32LB5xx_NAND |
| SD NAND / eMMC | `_SD` | SF32LB5xx_SD |

:::{note}
Select the corresponding model based on the memory type actually mounted on the hardware. For example, if the hardware is SF32LB527 + SPI NAND, the tool must select SF32LB52X_NAND. A wrong model appears in the log as a failure before Stage 1.3 (driver loading failure).
:::

#### FAQ7: Flashing fails before the serial port opens

R: Fails within 1 second; 90% of the causes are serial port occupation or COM conflicts

A: Free the serial port: close serial port assistants, other flashing software, and virtual serial port tools; confirm in Device Manager that the COM port is not occupied by multiple programs

#### FAQ8: Enter DebugMode fails

R: Failed to enter BOOT mode

A: Check whether PA00/PA01 and the host BOOT switch are normal and whether BOOT mode can be entered (host BOOT switch on, or reset after the PA00/BOOT register is set)

### 4. Flashing Fails Midway

#### FAQ9: Failure at a fixed address, falling in the internal Flash range

A: 1. Re-measure the core and co-packaged memory supply pin voltages: check VDD33_VOUT1 (3.3V, battery version) / PVDD (3.3V version) and VDD18_VOUT against the design and confirm there is no droop

2. Confirm there is no voltage droop on the supply corresponding to the internal Flash

3. Check the chip soldering and flashing address

<!-- Hidden for now (not displayed): the internal/external Flash flashing address ranges were not found in the Hardware Design Guide, so they are not listed -->

#### FAQ10: Failure at a fixed address, falling in the external Flash range, power supply circuit abnormal

A: 1. Continuously powered Flash circuit: if there is no voltage, directly check the LDO and open circuits

2. IO-controlled Flash power supply circuit:

- Must measure in real time during flashing (the IO is pulled high to supply power only during flashing)
- Temporary verification: fly-wire to power the Flash continuously, distinguishing hardware from driver configuration problems
- Fundamental solution: modify the driver with BurnDriverEx so that flashing automatically pulls the power IO high

#### FAQ11: Failure at a fixed address, falling in the external Flash range, flash id abnormal

Q: The corresponding flash id is not detected

A: Flash not adapted: refer to the [flash id configuration document](https://wiki.sifli.com/en/tools/flash/Flash%E9%85%8D%E7%BD%AE%E6%8C%87%E5%8D%97.html)

#### FAQ12: Probabilistic random flashing failures

Q: A single board occasionally flashes successfully/fails, with no fixed reproduction conditions

A: 1. Core hardware component check (48M crystal, BUCK circuit, power filter capacitors)

2. Check power supply stability

3. Check serial communication

4. Flash hardware signals (excessively long PCB traces, defective chip)

#### FAQ13: Flashing stuck at 99%

R: Firmware writing completed, but data verification mismatched

A: 1. Flash hardware distinction

- Individual failures on a single board: the Flash has bad blocks; replace the Flash chip directly
- 99% failures across an entire batch: the Flash driver clock frequency is configured too high; modify the driver read/write clock parameters

2. OTP additional field interference verification: uncheck the [Flash MAC] and [Flash SN] options and test flashing firmware only; if it works normally after unchecking, the MAC/SN configuration parameters are wrong and the driver configuration file needs to be checked

#### Symptom Quick Reference Table

| Symptom | Priority Check Items |
| :------------------- | :------------------------------------------------------------------- |
| No voltage at all after power-up | Charging port, main power path, load switch, protection components |
| VBUS normal but VCC abnormal | Battery connector, BUCK, feedback network, PMU output |
| No SFBL output on serial port | Whether TX/RX are reversed, level matching, baud rate 1000000, whether PA18/PA19 are occupied, power supply |
| No response to long-press reset | PA34 button circuit (active-high), 10kΩ pull-down, whether the power supply is stable |
| Device resets repeatedly | Whether VBAT/PVDD has dropped below the BOR threshold, power ripple |
| No clock waveform | Crystal, matching network, corresponding test points, soldering quality |
| SWD not recognized | PA43/PA44 connection, power supply, debug tool configuration |
| Flash not recognized | PA21 control signal, boot memory supply, Bootstrap pull-up/pull-down, soldering |
| Program cannot be downloaded to Flash | PA21 control signal, Flash power switch, 4BYTE Mode exit |
| No output from VDD33_VOUT1/2 | LDO enable sequence, whether the load at the moment of enable exceeds 30mA |
| Lithium battery cannot be charged | Charging input VBUS, battery connection, on-chip charging module configuration |
