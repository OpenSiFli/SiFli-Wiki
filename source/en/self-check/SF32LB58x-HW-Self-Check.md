# SF32LB58x Hardware Self-Check Guide

:::{attention}
This document is intended for the hardware design self-check of the SF32LB58x series chips. After completing the hardware design, please check item by item against this document to ensure the hardware design meets specification requirements.
Before reading, please make sure you have completed:
[Hardware Design Guide](/hardware/SF32LB58x-HW-Application)&nbsp;&nbsp;
[Hardware Design Self-Check List](<https://downloads.sifli.com/hardware/files/documentation/SF32LB58x%20Schematic%26PCB%20checklist_V1.0_20260121.xlsx>)
:::

## 1. Basic Introduction

This document is the hardware self-check guide for the SF32LB58x series chips, applicable to chips in the BGA256 package.

This document targets SF32LB58x hardware whose prototype has been completed and boards have been returned. The focus is not to re-check the design scheme, but to confirm whether the board is capable of stable operation during power-up, download, communication, and use, through measured test points, an oscilloscope, a multimeter, and a serial port. Perform basic checks first, then locate problems through the exception FAQ.

:::{important}
**Confirm the power supply method before applying power:**

- **Main power supply**: Connect a 1.71V ~ 3.6V external power source to the PVDD1/PVDD2 pins
- **No on-chip charging management module**: An external charging management chip (such as the SF30147C PMIC) is required; verify that the trickle current is sufficient
- **Lithium battery voltage detection**: The VBAT voltage is detected via the GPADC pin, requiring a resistor divider
- **Dual BUCK**: The BGA256 package supports two BUCK outputs (BUCK1/BUCK2), requiring two external 4.7μH inductors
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
- Confirm key test points (PVDD1, PVDD2, BUCK1_LX, BUCK1_FB, BUCK2_LX, BUCK2_FB, LDO_VOUT1, AVDD33_ANA, RSTN, Mode) have been provided and are measurable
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
| :----------- | :--------------------- | :------------------------------------------------- | :--------------------------------- |
| Frequency | 32.768kHz | Must be exactly matched | Inaccurate RTC timing, large deviation in low-power wake-up time |
| Load capacitance CL | ≦ 12.5pF (7pF recommended) | A 7pF crystal needs no parallel capacitor; other specifications require measuring the matching capacitor value | Difficulty starting oscillation, failure to wake up in low-power mode |
| Frequency accuracy | △F/F0 ≦ ±20ppm | Insufficient accuracy affects RTC timing accuracy | Affects RTC timing accuracy |
| ESR | ≦ 80kΩ (38kΩ recommended) | Too high may prevent oscillation or cause abnormal low-power wake-up | Failure to start, complete RTC function failure |
| Operating temperature range | -40°C ~ +85°C | Must cover the product operating environment | - |

#### DC-DC Inductor

| Parameter | Requirement | Description | Consequence if Abnormal |
| :-------------- | :-------------------------- | :------------------------ | :------------------------------------------- |
| Inductance | 4.7μH (±20%) | Must match the recommended value in the chip datasheet | Increased output voltage ripple, reduced efficiency, possible undervoltage protection triggering |
| Saturation current | ≧ 500mA | Must meet peak load current requirements | Inductor saturation under heavy load, output voltage droop, chip reset |
| DC resistance (DCR) | ≦ 0.4Ω | Too high reduces efficiency and generates heat | Reduced efficiency, severe heating, shortened battery life |
| Package | 0805 or 1008 | Confirm matching with PCB pads | - |
| Magnetic shielding | Shielded type preferred | Reduces EMI interference | - |
| Frequency characteristics | Suitable for 1MHz ~ 3MHz switching frequency | Must match the chip DC-DC switching frequency | - |

## 2. Power Supply and Power-Up Self-Check

After power-up, first confirm that the main power supply is normal, then check whether the internal LDO/PMU outputs meet expectations. It is recommended to measure in the order of "input → intermediate nodes → load end".

### 2.1 Voltage Check Table

| Test Point | Normal Operation | Description |
| :-----------------: | :-----------: | :----------------------------------------------: |
| PVDD1 | 1.71V ~ 3.6V | PVDD1 power supply input; place 10μF + 0.1μF capacitors close to the pin |
| PVDD2 | 1.71V ~ 3.6V | PVDD2 power supply input; place 10μF + 0.1μF capacitors close to the pin |
| BUCK1_LX / BUCK1_FB | approx. 1.25V | On-chip DC-DC1 output/feedback, with an external 4.7μH inductor |
| BUCK2_LX / BUCK2_FB | approx. 0.9V | On-chip DC-DC2 output/feedback, with an external 4.7μH inductor |
| LDO_VOUT1 | approx. 1.1V | Internal LDO output |
| VDD_RET | approx. 0.9V | RET LDO output |
| VDD_RTC | approx. 1.1V | RTC LDO output |
| AVDD_BRF | 1.71V ~ 3.3V | RF power supply input |
| AVDD18_DSI | 1.71V ~ 2.5V | MIPI DSI power supply; leave floating when unused |
| AVDD33_ANA | 3.15V ~ 3.45V | Analog supply + RF PA supply input |
| AVDD33_AUD | 3.15V ~ 3.45V | Analog audio supply input |
| AVDD33_USB | 3.15V ~ 3.45V | USB power supply input |
| VDDIOA | 1.71V ~ 3.45V | PA12~PA93 I/O power supply input |
| VDDIOA2 | 1.71V ~ 3.45V | PA0~PA11 I/O power supply input (Flash interface domain) |
| VDDIOB | 1.71V ~ 3.45V | PB domain I/O power supply input |
| VDDIOSA | 1.71V ~ 1.98V | SIPA power supply input |
| VDDIOSB | 1.71V ~ 1.98V | SIPB power supply input |
| VDDIOSC | 1.71V ~ 1.98V | SIPC power supply input |
| MIC_BIAS | 1.4V ~ 2.8V | Microphone bias power supply output |
| GPADC_VREFP | - | Only an external capacitor is required; no external supply |
| AUD_VREF | - | Only an external capacitor is required; no external supply |

#### Power Supply Self-Check Points

- If PVDD1/PVDD2 has no voltage, first check the power input connector, protection components, and power path
- If BUCK1/BUCK2 is abnormal, suspect problems with DC-DC-related components, the inductor, or the feedback network
- If LDO_VOUT1 has no voltage, first confirm whether the chip has powered up normally
- VDDIOA/VDDIOA2/VDDIOB support 1.71V ~ 3.45V, while VDDIOSA/VDDIOSB/VDDIOSC are fixed at 1.71V ~ 1.98V; confirm the design value before measuring
- **Lithium battery voltage detection**: The VBAT voltage is detected via the GPADC pin, requiring a resistor divider
- **Charging function**: An external charging management chip (such as the SF30147C) is required; ensure the trickle charging current is large enough (at least 40mA) to avoid being unable to charge an over-discharged battery

### 2.2 Flash Memory Power Supply Check

The SF32LB58x supports external SPI Nor/NAND Flash, SD Nand Flash, and eMMC; the interface level is determined by VDDIOA2.

| Memory Type | Power Supply | Power Switch Required | Control Pin | Description |
| :------------------ | :---------------------- | :--------- | :----- | :------------------------------------------ |
| External SPI Nor Flash | VDDIOA2 (1.8V or 3.3V) | Not required | - | Direct power supply, no power switch needed |
| External SPI Nand Flash | VDDIOA2 (1.8V or 3.3V) | Required | PA43 | High level turns on, low level turns off |
| External SD Nand Flash | VDDIOA2 (3.3V) | Required | PA43 | High level turns on, low level turns off; SD NAND supports only 3.3V |
| External eMMC | VDDIOA2 (1.8V) | Required | PA43 | A 1.8V interface level is recommended |

:::{important}
**Flash power supply check points:**

1. **VDDIOA2 voltage**: Supply for the SD1 interface, supporting 1.8V and 3.3V; 1.8V is recommended for SPI NAND and eMMC, while SD NAND supports only 3.3V
2. **PA43 control signal**: The power switch enable pin of the external Flash **must** be controlled by PA43; high level turns on, low level turns off
3. **Hibernate mode**: When using Hibernate mode, the Flash supply must be turned off; otherwise there is a leakage current risk
4. **Large-capacity Flash**: When an external ≥32MB SPI Nor Flash is used, PA43 must be used to cut off power so that the Flash exits 4BYTE Mode
5. **Dual SDIO**: The 58x supports two SDIO interfaces; SD1 connects to eMMC or SD NAND, and SD2 connects to an SD card or WiFi chip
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
**Even if there is no user program in the chip, the SF32LB58x automatically outputs boot logs containing the string "SFBL" through the LCPU default print port UART4 (PB37/TX, PB36/RX) after power-up.** This is inherent behavior of the chip's internal ROM and can be used to verify that the serial communication link works properly.
:::

After connecting the serial tool (baud rate 1000000), power up and observe the LCPU default print port UART4 output:

- If you can see output containing **"SFBL"**, the serial communication link is normal (TX/RX connected correctly, levels matched, baud rate correct), even if no program has been flashed into the chip yet
- If you see no output at all, troubleshoot in order:
  - Confirm whether TX/RX are reversed
  - Confirm whether the serial tool level matches the chip IO level (1.8V or 3.3V, depending on the VDDIOB design value)
  - Confirm the baud rate is set to 1000000
  - Confirm the UART4 pins (PB37/TXD4, PB36/RXD4) are not occupied or shorted by peripherals (flashing/printing uses the LCPU's UART4, not the HCPU's UART1)
  - Confirm the chip power supply is normal and the chip has powered up normally

Serial port and control pin correspondence (per Table 2.18 of the Hardware Design Guide):

| Signal | Pin | Description |
| :---- | :--- | :-------------------------- |
| TXD1 | PA31 | UART1 transmit, HCPU default print port |
| RXD1 | PA32 | UART1 receive, HCPU default print port |
| TXD4 | PB37 | UART4 transmit, LCPU default print port |
| RXD4 | PB36 | UART4 receive, LCPU default print port |
| SWCLK | PB07 | SWD clock |
| SWDIO | PB11 | SWD data |

:::{note}
The RXD signal of UARTx must not be left floating; it is configured as an internal pull-up during software initialization.
:::

### 4.3 Reset Detection

:::{important}
The SF32LB58x has two reset paths: the chip has internal POR/BOR and also supports an external hardware reset **RSTN** (**active-low**; it must be pulled up to the PVDD1 voltage domain with a 0.1μF capacitor to ground to form an RC-delay reset). In addition, **PB54** supports long-press reset, **active-high**; a long press of about 10s automatically resets the chip and is combined with the short-press power on/off function in one button.
:::

- After power-up, confirm RSTN defaults to high level and PB54 defaults to low level; the chip runs normally after the main power supply is stable
- Pull RSTN low and release it, or long-press PB54 for about 10s, confirming the board can trigger a hardware reset and restart
- If there is no response after reset, first check: RSTN pull-up and 0.1μF capacitor, the PB54 button circuit (active-high), and whether PVDD1/PVDD2 are stable
- If the device resets repeatedly on its own, first check whether PVDD has dropped below the BOR threshold, then check whether RSTN/PB54 is mistakenly pulled

### 4.4 Bootloader Boot Output (SFBL, CSFBL)

:::{important}
After reset, the internal BootROM of the SF32LB58x outputs a boot identifier through the LCPU default print port UART4 (PB37/TX, PB36/RX); a normal boot prints **SFBL**.
:::

**Normal boot flow (Mode not set to download mode):**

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


**Download mode boot flow (reset after pulling Mode high):**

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
The SF32LB58x configures its boot mode through the **Mode** pin: when Mode is high, power-up enters download mode; when low, it jumps to the user program area to boot. The Mode voltage domain is the same as VDDIOA, and a 10kΩ resistor must be connected externally to the supply or GND to keep the level stable; it must not be left floating or subject to transition interference, and a test point must be reserved on production boards.

![](./assets/boot_CSFBL.png)
:::

If, after pressing reset, SFBL is output first and **CSFBL** is output after a wait, this indicates a Flash read failure or no valid firmware in Flash; first check the Flash power supply, soldering, and boot medium selection.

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

A: Check the power supply; confirm PVDD1/PVDD2 and BUCK1/BUCK2 outputs are stable and the external charging circuit works normally.
Q: The device resets approximately once every 10s periodically

A: Confirm the reset-related pins (RSTN must be high, PB54 must be low, Mode must be low) are not mistakenly pulled

#### FAQ5: The chip contains a program, but after power-up reset it only outputs SFBL and does not run the user program

R: The Mode pin is pulled high, so the chip enters download mode after power-up

A: Restore the Mode pin to low level (the Mode voltage domain is VDDIOA; a 10kΩ resistor must be connected externally to GND; it must not be left floating or subject to transition interference), then reset

#### FAQ6: The chip appears frozen after connecting the serial port

R: Some development boards reset via the RTS pin of the on-board serial port. After the board is powered on again, connecting the serial port with the tool for the first time triggers a board reset, or during use the board may power off when the serial port is opened

A: Go to Device Manager -> right-click the port properties -> select Port Settings (Advanced) -> check "Disable modem flow control". The sifli_trace tool has an RTS reset function

![](./assets/Modem.png)


:::{warning}
**Temporary verification method when flashing worked earlier but the serial port is later completely unresponsive**: The RX supply can be temporarily raised (1.8V→3.3V / 3.3V→3.6V) to check whether it is a marginal-level problem. ⚠️ This method is **for single fault verification only and must not be used long-term**; overvoltage will cause IO back-feeding and burn out the serial port, and a normal serial overshoot must not exceed the IO voltage by more than +0.3V. Restore the design level after verification.
:::

#### Download Mode Troubleshooting Points

- If you only see **SFBL** but not the subsequent `receive boot info` and `enter boot mode flow success`, the link from the PC's TX to the MCU's RX is not working, or the Mode pin is not pulled high (download mode not entered)
- Pull the Mode pin high and reset the chip to enter download mode (when Mode is high, BootROM directly enters download mode and no longer runs the user program)
- The Mode pin state determines the boot path: pulled high, it directly enters download mode; not pulled high, the Flash image is checked first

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
| Stage 1.2 | download_boot_patch_sigkey over: success | Underlying driver signature verification completed | Chip model, core power supply |
| Stage 1.3 | download_boot_patch success | Driver running enters main program | Power supply, crystal, BUCK inductor |
| Stage 2.1 | id:0xXXXXXXXX | External Flash identified normally | Storage pull-up/pull-down, QSPI/SDIO wiring |
| Stage 2.1 | id:0x00000000 | External Flash not identified | Flash power supply, wiring, driver configuration |
| Stage 2.2 | download_image_simple_thread success | Main image written successfully | Flash power supply, wiring, driver configuration |
| Stage 2.3 | OTP_FACTORY_WRITE_PASS | MAC/SN written successfully | OTP power supply, SN/MAC configuration |
| Stage 2.4 | burn_speed 1000000 1000 | Default baud rate 1000000 restored | Normal flow |
| End | FINAL_PASS | All flashing verifications passed | No fault |

##### 2.1.3 Complete Flashing Log Sample

The following is a sample log for a successful flashing scenario (for reference; different models differ only in file name and version number):

```text

workpath: D:\svn_tool\Impeller_x30_2022_m5\Release,
toolpath: D:\svn_tool\Impeller_x30_2022_m5\Release
cur version 3.8, driver_external/internal_20251030
uart COM12 open success
//---------------------------- 1.1 Up to this point, the serial port opened normally; failure here jumps to Chapter 2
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
//---------------------------- 1.2 Up to this point, the flashing driver was downloaded successfully; failure here jumps to Chapter 3
Serial:c2,Chip:1,Package:0,Rev:80  Reason:00000000
\ | /
- SiFli Corporation
/ | \     build on Oct 30 2025, 2.4.0 build 4f1f8907
2020 - 2022 Copyright by SiFli team
curent ver 20251030
OK
download_boot_patch success
//---------------------------- 1.3 Up to this point, the flashing driver has entered the main program; if flashing fails here, first check the power supply, see the voltage check table
burn_speed 3000000 1000
burn_speed 3000000 1000
OK

//---------------------------- 2 The following is the flashing flow
downloadfile: d:\work\ota_manager.bin  addr: 0x120ae000  len: 377128 Byte
burn_erase_write 0x120ae000 0x5c128
addr:0x120ae000 base:0x12000000 size:0x1000000 sector:0x1000 page:0x0 id:0x182085
ext_flash -1, g_base_addr 0x0, g_base_size 0x0
//---------------------------- 2.1 Check the corresponding flash/emmc information; NOR/NAND flash must have an id; 0 means not identified; failure here jumps to Chapter 4
RX_WAIT:0 0
[0] run thread 0 addr:0x120ae000 len:0x20000
RX_WAIT:1 1
[1] run thread 1 addr:0x120ce000 len:0x20000
OK
burn_verify 0x120ae000 0x5c128 0x43330e70
V: 0x43330e70 vs 0x43330e70, TIMR:0xff DCR:0x800000
OK
download_image_simple_thread success
//---------------------------- 2.2 Up to this point, this image has been flashed; failure here jumps to Chapter 4
otpwrite: otp_factory_write 1 c80013140010
FACTORY_CFG_ID_MAC write ok with 6
OTP_FACTORY_WRITE_PASS
//---------------------------- 2.3 Up to this point, the MAC was written successfully; other OTP operations are similar; failure here jumps to Chapter 6
burn_speed 1000000 1000
burn_speed 1000000 1000
OK
//---------------------------- 2.4 Restore the baud rate to the default 1000000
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

#### FAQ8: Enter DebugMode / driver download fails

R: Failed to enter BOOT mode, or the log is stuck before download_boot_patch_sigkey

A: Check whether Mode is normal and whether BOOT mode can be entered (reset after pulling Mode high); if BOOT can be entered but the driver download fails, first re-measure the pin voltages in the core power supply check table and the tool chip model suffix (see the matching rules above)
### 4. Flashing Fails Midway

#### FAQ9: Failure at a fixed address, falling in the internal Flash range

A: 1. Re-measure the core and co-packaged memory supply pin voltages: check VDDIOSA/VDDIOSB/VDDIOSC (1.71V ~ 1.98V) and PVDD against the design and confirm there is no droop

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

:::{note}
**SD NAND / eMMC interface note**: SF32LB58X uses SDIO1 by default, and the CLK pin has two configurations: PA09 (PIN alternate function 0, default) and PA39 (PIN alternate function 1). If the hardware is connected to the SDIO2 interface, the flashing tool cannot access it; contact the FAE to update the driver. For a non-default CLK configuration, BurnDriverEx can be used to modify the [alternate function PIN].
:::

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
| :---------------------- | :----------------------------------------------------- |
| No voltage at all after power-up | Power input connector, main power path, protection components |
| PVDD normal but internal power abnormal | BUCK1/BUCK2, feedback network, LDO, inductor |
| No SFBL output on serial port | Whether TX/RX are reversed, level matching, baud rate 1000000, whether the power supply is normal |
| No response to reset | RSTN pull-up and RC, PB54 button (active-high), power supply |
| Device resets repeatedly | Whether PVDD has dropped below the BOR threshold, power ripple |
| No clock waveform | Crystal, matching network, corresponding test points, soldering quality |
| SWD not recognized | SWCLK/SWDIO (PB07/PB11) connection, power supply, debug tool configuration |
| USB function abnormal | AVDD33_USB supply, USB DP/DM traces, ESD protection components |
| Display abnormal | AVDD18_DSI supply, MIPI DSI traces, display connection |
| Flash not recognized | VDDIOA2 supply, PA43 control signal, Flash soldering quality |
| eMMC/SD Nand not recognized | VDDIOA2 voltage (SD NAND requires 3.3V), PA43 control signal |
| Lithium battery cannot be charged | External charging management chip (SF30147C), trickle current, battery connection |
| GPADC detects VBAT abnormally | Divider resistor configuration, GPADC reference, battery voltage range |
