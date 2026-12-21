# 52 Core N4 Low-Power Test

The 52 Core N4 (SF32LB52BU56) wakes once a second to read GPIO. The results come from two continuous PPK2 recordings made on 16 December 2026, one per sleep mode.

[Demo list](index.md) · [57 Core N1 guide](core-power.md) · [Walkthrough](#core52-waveform) · [Test conditions](#core52-conditions) · [Flash and measure](#core52-uart) · [Waveforms](#traces) · [Individual events](#core52-single-events)

<span id="results"></span>

(core52-results)=
## Standby and DeepSleep results

```{raw} html
<div class="power-summary">
  <table>
    <caption>Mean current over 10 s (µA) <span>3.3 V · Means include baseline</span></caption>
    <thead><tr><th scope="col">State and window</th><th scope="col">Standby</th><th scope="col">DeepSleep</th></tr></thead>
    <tbody>
      <tr><th scope="row">GPIO only<span>20–30 s</span></th><td>7.14<span>Baseline 2.95</span></td><td>17.13<span>Baseline 14.97</span></td></tr>
      <tr><th scope="row">GPIO + advertising<span>70–80 s</span></th><td>16.62<span>Baseline 2.73</span></td><td>29.00<span>Baseline 14.45</span></td></tr>
      <tr><th scope="row">GPIO + connection<span>120–130 s</span></th><td>13.87<span>Baseline 2.67</span></td><td>26.28<span>Baseline 14.80</span></td></tr>
    </tbody>
  </table>
</div>
<div class="power-download">
  <a href="https://downloads.sifli.com/sifli_demo_test/52-core%E4%BD%8E%E5%8A%9F%E8%80%97/52%20Core%20N4%20%E4%BD%8E%E5%8A%9F%E8%80%97%E6%B5%8B%E8%AF%95%E6%8A%A5%E5%91%8A.pdf" download="52 Core N4 低功耗测试报告.pdf">Download the test report (PDF, Chinese, 7 pages)</a>
  <a href="https://downloads.sifli.com/sifli_demo_test/52-core%E4%BD%8E%E5%8A%9F%E8%80%97/52_standby-%E4%B8%8A%E7%94%B5IO-%E5%B9%BF%E6%92%AD-%E8%BF%9E%E6%8E%A5-%E5%B9%BF%E6%92%AD.ppk2" download="52_standby-上电IO-广播-连接-广播.ppk2">Standby recording · PPK2 · 14.9 MB</a>
  <a href="https://downloads.sifli.com/sifli_demo_test/52-core%E4%BD%8E%E5%8A%9F%E8%80%97/52_deep-%E4%B8%8A%E7%94%B5IO-%E5%B9%BF%E6%92%AD-%E8%BF%9E%E6%8E%A5.ppk2" download="52_deep-上电IO-广播-连接.ppk2">DeepSleep recording · PPK2 · 14.4 MB</a>
</div>
```

Standby drew **9.99, 12.38 and 12.41 µA less** than DeepSleep in the three windows, respectively. After the phone disconnected, Standby averaged **16.72 µA** while advertising again at 170–180 s.

Time starts at zero in each file. Each mean includes all one million samples in the window. The baseline below it averages the samples that remain after removing activity pulses from that window. Differences, charge and power use unrounded means. The [manual selections](#traces) cover different intervals.

::::{dropdown} Charge and average power in the fixed windows
| State | Standby (µC) | DeepSleep (µC) | Standby (µW) | DeepSleep (µW) |
| --- | ---: | ---: | ---: | ---: |
| GPIO only | 71.40 | 171.32 | 23.56 | 56.54 |
| GPIO + advertising | 166.23 | 290.01 | 54.86 | 95.70 |
| GPIO + connection | 138.71 | 262.76 | 45.77 | 86.71 |

Charge is the integral of current over 10 s. Estimated power equals mean current multiplied by 3.3 V.
::::

::::{dropdown} Baseline and activity contributions to the mean (µA)
| Mode and state | Baseline | GPIO | Advertising | Connection | Total |
| --- | ---: | ---: | ---: | ---: | ---: |
| Standby · GPIO only | 2.95 | 4.19 | — | — | 7.14 |
| Standby · GPIO + advertising | 2.73 | 4.14 | 9.75 | — | 16.62 |
| Standby · GPIO + connection | 2.67 | 3.70 | — | 7.50 | 13.87 |
| DeepSleep · GPIO only | 14.97 | 2.16 | — | — | 17.13 |
| DeepSleep · GPIO + advertising | 14.45 | 2.12 | 12.43 | — | 29.00 |
| DeepSleep · GPIO + connection | 14.80 | 2.19 | — | 9.29 | 26.28 |

Group samples above 300 µA when gaps are at most 1.5 ms. Extend each group by 0.5 ms before and 1.5 ms after. The remaining samples estimate the baseline. Groups spanning less than 5 ms before extension count as GPIO reads. Longer groups count toward the active BLE state. Subtract baseline charge from each group, sum by class and divide by 10 s. Each window contains 10 reads. The advertising and connected windows each add 10 BLE groups. Rounding can affect the final digit.
::::

(core52-waveform)=
## Standby walkthrough

Connect **PVDD, VDDIO, AVDD33 and VDDSIP** on the 52 Core N4. The [57 Core N1](core-power.md) uses only the first three rails. Hold **KEY1** for about 10 seconds to reset before flashing. After power-up, observe one GPIO pulse per second, tap **KEY1** to start advertising, then connect and disconnect the phone.

```{raw} html
<div class="demo-recording">
  <video id="demo-video" controls playsinline preload="metadata" width="1600" height="900" poster="../_static/core-power/52-N4-Standby.webp" aria-label="Wire all four 52 Core N4 supply rails, flash over UART and measure BLE current" src="https://downloads.sifli.com/sifli_demo_test/52-core%E4%BD%8E%E5%8A%9F%E8%80%97/52-N4-Standby.mp4">
    <track kind="subtitles" src="../_static/core-power/52-N4-Standby.en.vtt" srclang="en" label="English" default>
  </video>
  <div class="demo-chapters">
    <a href="https://downloads.sifli.com/sifli_demo_test/52-core%E4%BD%8E%E5%8A%9F%E8%80%97/52-N4-Standby.mp4#t=0" data-seek="0">00:00 Supply rails</a>
    <a href="https://downloads.sifli.com/sifli_demo_test/52-core%E4%BD%8E%E5%8A%9F%E8%80%97/52-N4-Standby.mp4#t=14" data-seek="14">00:14 External UART</a>
    <a href="https://downloads.sifli.com/sifli_demo_test/52-core%E4%BD%8E%E5%8A%9F%E8%80%97/52-N4-Standby.mp4#t=20" data-seek="20">00:20 PPK2 setup</a>
    <a href="https://downloads.sifli.com/sifli_demo_test/52-core%E4%BD%8E%E5%8A%9F%E8%80%97/52-N4-Standby.mp4#t=25" data-seek="25">00:25 Select firmware</a>
    <a href="https://downloads.sifli.com/sifli_demo_test/52-core%E4%BD%8E%E5%8A%9F%E8%80%97/52-N4-Standby.mp4#t=35" data-seek="35">00:35 Reset with KEY1</a>
    <a href="https://downloads.sifli.com/sifli_demo_test/52-core%E4%BD%8E%E5%8A%9F%E8%80%97/52-N4-Standby.mp4#t=45" data-seek="45">00:45 Flash and record</a>
    <a href="https://downloads.sifli.com/sifli_demo_test/52-core%E4%BD%8E%E5%8A%9F%E8%80%97/52-N4-Standby.mp4#t=61" data-seek="61">01:01 Start advertising</a>
    <a href="https://downloads.sifli.com/sifli_demo_test/52-core%E4%BD%8E%E5%8A%9F%E8%80%97/52-N4-Standby.mp4#t=73" data-seek="73">01:13 Connect and disconnect</a>
  </div>
  <p>The video simulates the browser’s UART and BOOT handshake and replays the measured 52 Core N4 Standby trace. Chapter times refer to the video. Table windows start from the beginning of the recording. <a href="https://downloads.sifli.com/sifli_demo_test/52-core%E4%BD%8E%E5%8A%9F%E8%80%97/52-N4-Standby.mp4" download="52-N4-Standby.mp4">Download MP4 (1 min 30 s)</a></p>
</div>
```

(core52-conditions)=
## Test conditions and equipment

| Item | Setting |
| --- | --- |
| Board | [SF32LB52-DevKit-Core-3p3 · N4](../board/sf32lb52x/SF32LB52-DevKit-Core-3p3.md) · SF32LB52BU56 |
| Instrument | Nordic Power Profiler Kit II (PPK2) · Power Profiler · Source meter · 3.3 V · 100 kSa/s |
| Supply rails | PVDD, VDDIO, AVDD33 and VDDSIP combined. Onboard Type-C and external UART disconnected during capture. |
| Clock and wake-up | HCPU at 48 MHz, XT48 on, external 32 kHz crystal off. One GPIO read per second. |
| BLE | 0 dBm transmit power, 1 s advertising interval and 1 s target connection interval. The phone and board negotiate the actual interval. |

<span id="uart"></span>

(core52-uart)=
## External UART flashing and measurement

**Flash this demo with an external 3.3 V USB-to-UART adapter. Leave the board’s Type-C port unplugged throughout.** Connect the adapter and PPK2 separately to the computer. The PPK2 powers the board. Use desktop Chrome or Edge for browser flashing.

### 1. Wire the board with power off

Disable the PPK2 output and disconnect power to the board and adapter. Follow the [N4 wiring diagram](https://docs.sifli.com/projects/rpt5202_sf32lb52x-low-power-measurement-report/latest/en/test_environment/measurement_method.html). Leave only the **LDO5V** jumper at the bottom right. Use the indicated MCU-side UART pins.

| Instrument or adapter | 52 Core N4 |
| --- | --- |
| PPK2 VOUT | Split the output across the center pins of PVDD, VDDIO, AVDD33 and VDDSIP |
| PPK2 GND | Board GND |
| UART adapter TXD | Board RXD |
| UART adapter RXD | Board TXD |
| UART adapter GND | Board GND, shared with the PPK2 |

Leave the adapter’s VCC and 5 V pins and the PPK2 VIN pin disconnected.

::::{grid} 1 2 2 2
:gutter: 2

:::{grid-item}
```{image} ../../zh_CN/demo/assets/core52-n4-wiring.webp
:alt: 52 N4 pinout showing four supply center pins, GND, TXD, RXD, LDO5V and KEY1
```

**Supply headers** · Blue marks the three rails shared by both boards. Green marks VDDSIP on the N4.
:::

:::{grid-item}
```{image} ../../zh_CN/demo/assets/core52-n4-rails.webp
:alt: Four power leads on the center pins and the LDO5V jumper at the lower right
```

**Four power leads** · All four use the same 3.3 V PPK2 output. Check the board labels.
:::
::::

::::{grid} 1 2 2 2
:gutter: 2

:::{grid-item}
```{image} ../../zh_CN/demo/assets/core52-n4-uart.webp
:alt: External UART adapter connected for flashing with the board Type-C port unplugged
```

**While flashing** · Connect only TXD, RXD and GND on the UART adapter.
:::

:::{grid-item}
```{image} ../../zh_CN/demo/assets/core52-n4-measure.webp
:alt: UART adapter removed before recording, with the PPK2 supply and ground still connected
```

**While measuring** · Power off and remove the adapter. Keep the four supply leads and PPK2 ground.
:::
::::

### 2. Set up the PPK2

Connect **USB DATA/POWER** to the computer. Open Power Profiler in nRF Connect for Desktop and select the PPK2. Choose **Source meter**, **3300 mV**, **100 kSa/s** and **forever** for continuous recording. Verify all four supply leads and the shared ground, then turn on **Enable power output**.

::::{dropdown} PPK2 connectors and Power Profiler settings
```{image} ../../zh_CN/demo/assets/ppk2-vout.webp
:alt: USB DATA/POWER connects to the computer. VOUT and GND connect to the board.
:width: 540px
:align: center
```

```{image} ../../zh_CN/demo/assets/ppk2-settings.webp
:alt: Power Profiler in Source meter mode at 3300 mV and 100 kSa/s, sampling continuously
:width: 250px
:align: center
```
::::

### 3. Select the firmware

1. In the [demo list](index.md), choose **52 / 57 Core Power → SF32LB52-DevKit-Core-3p3 · N4** and select the [Standby package](https://downloads.sifli.com/sifli_demo_test/52-core%E4%BD%8E%E5%8A%9F%E8%80%97/52-core_standby.zip) or [DeepSleep package](https://downloads.sifli.com/sifli_demo_test/52-core%E4%BD%8E%E5%8A%9F%E8%80%97/52-core_deep.zip). Both include `main.bin` dated 2026-12-16.
2. Confirm **SF32LB52 / NOR**. Both packages use `0x10000000` for `ftab.bin`, `0x10008000` for `bootloader.bin` and `0x10030000` for `main.bin`.

<span id="boot"></span>

(core52-boot)=
### 4. Enter BOOT and flash in the browser

**Optional BOOT check in the serial panel.** This UART wiring does not support RTS reset. Connect at 1000000 baud and check **BOOT** to start waiting for a reset. Hold **KEY1 for about 10 seconds**, release it and wait for all three handshake steps to complete. Clearing the checkbox only cancels the wait. If the board has entered BOOT, clear the checkbox and reset it again with KEY1 to start the application. Click **Disconnect** before switching to the flashing page.

1. **Select the port.** Keep the PPK2 output on and close any other app using this port. In the [demo list](index.md), choose the firmware and click **Download to board**. Once the package passes verification, click **Select port** and choose the external UART adapter’s COM port. The browser uses 1000000 baud.
2. **Enter BOOT.** Click **Enter BOOT** first. Hold **KEY1 at the bottom left for about 10 seconds**, then release it when the board resets. The browser starts the handshake when it receives `SFBL`.
3. **Flash the firmware.** Wait for **BOOT confirmed**. Keep the port open and the board powered. Check **SF32LB52 / NOR** and the three BIN files, then click **Start flashing** and confirm. Wait for writing and verification to finish.

::::{dropdown} Browser example with a simulated UART handshake
```{image} ../../zh_CN/demo/assets/core52-web-boot.webp
:alt: 52 UART connected. Click Enter BOOT before holding KEY1 to reset.
:align: center
```

```{image} ../../zh_CN/demo/assets/core52-web-flash.webp
:alt: 52 BOOT confirmed. Keep the port open and click Start flashing.
:align: center
```

::::

`SFBL` alone indicates startup. If confirmation is missing, check the COM port, crossed TX and RX wires and common ground. Click Enter BOOT and hold KEY1 again.

### 5. Measure Standby and DeepSleep separately

1. **GPIO only.** After verification, power off and remove the UART adapter. Start recording in Power Profiler, then power on the board. Record at least 10 seconds after startup current subsides.
2. **GPIO and advertising.** Tap **KEY1**. Scan for `SIFLI_PM_RAM_RUN` with a BLE scanner on the phone. Wait at least 10 seconds before connecting.
3. **GPIO and connection.** Connect the phone. Once the initial burst of activity ends, record at least 10 seconds. Note the negotiated connection interval.
4. **Disconnect and save.** Disconnect the phone to capture advertising again. Stop and save a separate PPK2 file for each sleep mode. Flash the other firmware and repeat with the same settings.

(traces)=
## Recordings and measured waveforms

Open the recording in Power Profiler. Hold **Shift** and drag across the [comparison windows](#core52-results) to read **Selection**. The transition times below are estimates from the traces.

| Recording stage | Standby | DeepSleep |
| --- | ---: | ---: |
| Duration | 182.61 s | 159.13 s |
| Advertising starts | 47.90 s | 60.14 s |
| Connection starts | 91.15 s | 110.40 s |
| Advertising resumes | 160.75 s |  |

Standby uses `52_standby-上电IO-广播-连接-广播.ppk2`. DeepSleep uses `52_deep-上电IO-广播-连接.ppk2` and ends while connected.

### Manual selections in the screenshots

These readings come from **Selection** at the bottom right of each screenshot. The **7.003 s** DeepSleep connection selection averaged **25.56 µA**. The continuous recording averaged **26.28 µA** over 120–130 s.

| Mode and state | Duration | Mean current | Peak | Charge |
| --- | ---: | ---: | ---: | ---: |
| Standby · GPIO only | 10.00 s | 6.57 µA | 17.46 mA | 65.68 µC |
| Standby · GPIO + advertising | 10.00 s | 16.30 µA | 17.68 mA | 163.10 µC |
| Standby · GPIO + connection | 10.00 s | 14.03 µA | 19.77 mA | 140.36 µC |
| DeepSleep · GPIO only | 10.01 s | 17.37 µA | 13.50 mA | 173.86 µC |
| DeepSleep · GPIO + advertising | 10.00 s | 28.59 µA | 12.96 mA | 286.14 µC |
| DeepSleep · GPIO + connection | 7.003 s | 25.56 µA | 18.01 mA | 179.03 µC |

::::{dropdown} Standby · Waveforms for all three states
**GPIO only · 6.57 µA (10.00 s)**

```{image} ../../zh_CN/demo/assets/core52-standby-io10.webp
:alt: Standby · GPIO only · 6.57 µA (10.00 s), peak 17.46 mA, charge 65.68 µC
```

**GPIO + advertising · 16.30 µA (10.00 s)**

```{image} ../../zh_CN/demo/assets/core52-standby-adv10.webp
:alt: Standby · GPIO + advertising · 16.30 µA (10.00 s), peak 17.68 mA, charge 163.10 µC
```

**GPIO + connection · 14.03 µA (10.00 s)**

```{image} ../../zh_CN/demo/assets/core52-standby-conn10.webp
:alt: Standby · GPIO + connection · 14.03 µA (10.00 s), peak 19.77 mA, charge 140.36 µC
```
::::

::::{dropdown} DeepSleep · Waveforms for all three states
**GPIO only · 17.37 µA (10.01 s)**

```{image} ../../zh_CN/demo/assets/core52-deep-io10.webp
:alt: DeepSleep · GPIO only · 17.37 µA (10.01 s), peak 13.50 mA, charge 173.86 µC
```

**GPIO + advertising · 28.59 µA (10.00 s)**

```{image} ../../zh_CN/demo/assets/core52-deep-adv10.webp
:alt: DeepSleep · GPIO + advertising · 28.59 µA (10.00 s), peak 12.96 mA, charge 286.14 µC
```

**GPIO + connection · 25.56 µA (7.003 s)**

```{image} ../../zh_CN/demo/assets/core52-deep-conn7.webp
:alt: DeepSleep · GPIO + connection · 25.56 µA (7.003 s), peak 18.01 mA, charge 179.03 µC
```
::::

(core52-single-events)=
### Sleep baseline and individual events

Each mean applies only to the selected duration. Charge includes the baseline during that interval.

| Mode and measurement | Duration | Mean current | Peak | Charge |
| --- | ---: | ---: | ---: | ---: |
| Standby · Sleep baseline | 968.5 ms | 2.96 µA | 5.32 µA | 2.87 µC |
| DeepSleep · Sleep baseline | 979.3 ms | 15.29 µA | 17.76 µA | 14.97 µC |
| Standby · One GPIO read | 2.860 ms | 1.21 mA | 3.56 mA | 3.46 µC |
| DeepSleep · One GPIO read | 1.330 ms | 1.65 mA | 11.30 mA | 2.19 µC |
| Standby · One advertisement | 9.950 ms | 967.29 µA | 5.05 mA | 9.62 µC |
| DeepSleep · One advertisement | 9.950 ms | 1.17 mA | 8.73 mA | 11.62 µC |
| Standby · One connection event | 9.060 ms | 879.16 µA | 8.97 mA | 7.97 µC |
| DeepSleep · One connection event | 9.700 ms | 878.73 µA | 4.22 mA | 8.52 µC |

::::{dropdown} Standby · Baseline and individual event waveforms
**Sleep baseline · 2.96 µA (968.5 ms)**

```{image} ../../zh_CN/demo/assets/core52-standby-sleep.webp
:alt: Standby · Sleep baseline · 2.96 µA (968.5 ms), peak 5.32 µA, charge 2.87 µC
```

**One GPIO read · 1.21 mA (2.860 ms)**

```{image} ../../zh_CN/demo/assets/core52-standby-gpio.webp
:alt: Standby · One GPIO read · 1.21 mA (2.860 ms), peak 3.56 mA, charge 3.46 µC
```

**One advertisement · 967.29 µA (9.950 ms)**

```{image} ../../zh_CN/demo/assets/core52-standby-adv.webp
:alt: Standby · One advertisement · 967.29 µA (9.950 ms), peak 5.05 mA, charge 9.62 µC
```

**One connection event · 879.16 µA (9.060 ms)**

```{image} ../../zh_CN/demo/assets/core52-standby-conn-event.webp
:alt: Standby · One connection event · 879.16 µA (9.060 ms), peak 8.97 mA, charge 7.97 µC
```
::::

::::{dropdown} DeepSleep · Baseline and individual event waveforms
**Sleep baseline · 15.29 µA (979.3 ms)**

```{image} ../../zh_CN/demo/assets/core52-deep-sleep.webp
:alt: DeepSleep · Sleep baseline · 15.29 µA (979.3 ms), peak 17.76 µA, charge 14.97 µC
```

**One GPIO read · 1.65 mA (1.330 ms)**

```{image} ../../zh_CN/demo/assets/core52-deep-gpio.webp
:alt: DeepSleep · One GPIO read · 1.65 mA (1.330 ms), peak 11.30 mA, charge 2.19 µC
```

**One advertisement · 1.17 mA (9.950 ms)**

```{image} ../../zh_CN/demo/assets/core52-deep-adv.webp
:alt: DeepSleep · One advertisement · 1.17 mA (9.950 ms), peak 8.73 mA, charge 11.62 µC
```

**One connection event · 878.73 µA (9.700 ms)**

```{image} ../../zh_CN/demo/assets/core52-deep-conn-event.webp
:alt: DeepSleep · One connection event · 878.73 µA (9.700 ms), peak 4.22 mA, charge 8.52 µC
```
::::

## Earlier measurements

::::{dropdown} View earlier 52 N4 results and waveforms
The earlier spreadsheet and two separate reports used different windows. These results are retained for reference.

| Source | Mode | GPIO + advertising | GPIO + connection |
| --- | --- | ---: | ---: |
| 52vs57standby · 10 s | Standby | 15.54 µA | 13.90 µA |
| 52vs57standby · 10 s | DeepSleep | 24.70 µA | 23.40 µA |
| Earlier report | Standby | 12.77 µA (9.014 s) | 12.20 µA (8.992 s) |
| Earlier report | DeepSleep | 22.44 µA (9.005 s) | 21.12 µA (8.996 s) |

:::{dropdown} Standby waveforms
**GPIO and advertising**

```{image} ../../zh_CN/demo/assets/core52-standby-1.webp
:alt: standby · GPIO and advertising
```

**GPIO and connection**

```{image} ../../zh_CN/demo/assets/core52-standby-2.webp
:alt: standby · GPIO and connection
```

**One GPIO cycle**

```{image} ../../zh_CN/demo/assets/core52-standby-3.webp
:alt: standby · One GPIO cycle
```

**One GPIO read**

```{image} ../../zh_CN/demo/assets/core52-standby-4.webp
:alt: standby · One GPIO read
```

**Sleep baseline**

```{image} ../../zh_CN/demo/assets/core52-standby-5.webp
:alt: standby · Sleep baseline
```

**One advertisement**

```{image} ../../zh_CN/demo/assets/core52-standby-6.webp
:alt: standby · One advertisement
```

**One connection event**

```{image} ../../zh_CN/demo/assets/core52-standby-7.webp
:alt: standby · One connection event
```
:::

:::{dropdown} DeepSleep waveforms
**GPIO and advertising**

```{image} ../../zh_CN/demo/assets/core52-deepsleep-1.webp
:alt: deepsleep · GPIO and advertising
```

**GPIO and connection**

```{image} ../../zh_CN/demo/assets/core52-deepsleep-2.webp
:alt: deepsleep · GPIO and connection
```

**One GPIO read**

```{image} ../../zh_CN/demo/assets/core52-deepsleep-3.webp
:alt: deepsleep · One GPIO read
```

**Sleep baseline**

```{image} ../../zh_CN/demo/assets/core52-deepsleep-4.webp
:alt: deepsleep · Sleep baseline
```

**One advertisement**

```{image} ../../zh_CN/demo/assets/core52-deepsleep-5.webp
:alt: deepsleep · One advertisement
```

**One connection event**

```{image} ../../zh_CN/demo/assets/core52-deepsleep-6.webp
:alt: deepsleep · One connection event
```
:::
::::
