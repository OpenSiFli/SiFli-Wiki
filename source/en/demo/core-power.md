# 57 Core N1 Low-Power Test

The 57 Core N1 wakes once a second to read GPIO. Compare Standby and DeepSleep with GPIO reads alone, during BLE advertising and while connected to a phone. [See the 52 Core N4 guide](core-power-52.md)

[Demo list](index.md) · [Waveforms](#review) · [Individual events](#single-events) · [Flash over UART](#uart) · [Video](#waveform) · [Test procedure](#procedure)

(results)=
## Standby and DeepSleep results

```{raw} html
<div class="power-summary">
  <table>
    <caption>Mean current over 10 s (µA) <span>3.3 V · Means include baseline</span></caption>
    <thead><tr><th scope="col">State and window</th><th scope="col">Standby</th><th scope="col">DeepSleep</th></tr></thead>
    <tbody>
      <tr><th scope="row">GPIO only<span>20–30 s</span></th><td>12.28<span>Baseline 4.25</span></td><td>23.89<span>Baseline 21.01</span></td></tr>
      <tr><th scope="row">GPIO + advertising<span>50–60 s</span></th><td>22.81<span>Baseline 3.88</span></td><td>36.14<span>Baseline 20.28</span></td></tr>
      <tr><th scope="row">GPIO + connection<span>100–110 s</span></th><td>20.59<span>Baseline 3.78</span></td><td>32.92<span>Baseline 19.85</span></td></tr>
    </tbody>
  </table>
</div>
<div class="power-download">
  <a href="https://downloads.sifli.com/sifli_demo_test/57-core%E4%BD%8E%E5%8A%9F%E8%80%97/57%20Core%20N1%20%E4%BD%8E%E5%8A%9F%E8%80%97%E6%B5%8B%E8%AF%95%E6%8A%A5%E5%91%8A.pdf" download="57 Core N1 低功耗测试报告.pdf">Download the test report (PDF, Chinese, 9 pages)</a>
  <a href="https://downloads.sifli.com/sifli_demo_test/57-core%E4%BD%8E%E5%8A%9F%E8%80%97/57_standby-%E4%B8%8A%E7%94%B5IO-%E5%B9%BF%E6%92%AD-%E8%BF%9E%E6%8E%A5.ppk2" download="57-N1-Standby.ppk2">Standby recording · PPK2 · 10.8 MB</a>
  <a href="https://downloads.sifli.com/sifli_demo_test/57-core%E4%BD%8E%E5%8A%9F%E8%80%97/57_deep-%E4%B8%8A%E7%94%B5IO-%E5%B9%BF%E6%92%AD-%E8%BF%9E%E6%8E%A5.ppk2" download="57-N1-DeepSleep.ppk2">DeepSleep recording · PPK2 · 12.0 MB</a>
</div>
```

Each recording starts at 0 s. Each mean includes all one million samples in the window. The baseline below it averages the samples that remain after removing activity pulses from that window. Based on the unrounded means, Standby drew **11.61, 13.33 and 12.33 µA less** than DeepSleep, respectively.

For **DeepSleep with GPIO and advertising**, the [manual selection](#power-screenshots) averaged **34.27 µA** over 10.00 s. The 36.14 µA above covers 50–60 s of the continuous recording.

::::{dropdown} Charge and average power in the fixed recording windows
| State | Standby (µC) | DeepSleep (µC) | Standby (µW) | DeepSleep (µW) |
| --- | ---: | ---: | ---: | ---: |
| GPIO only | 122.83 | 238.93 | 40.53 | 78.85 |
| GPIO + advertising | 228.07 | 361.39 | 75.26 | 119.26 |
| GPIO + connection | 205.87 | 329.20 | 67.94 | 108.64 |

Charge is the time integral of current. Estimated average power equals average current multiplied by 3.3 V. The measurement covers PVDD, VDDIO and AVDD33 together. See [test conditions](#conditions).
::::

(waveform)=
## Standby walkthrough

The PPK2 supplies **PVDD, VDDIO and AVDD33** on the 57 Core N1. Click **Enter BOOT** in the browser, then hold **KEY1** at the bottom left for about 10 seconds to reset. During measurement, look for one GPIO pulse per second, tap **KEY2** at the bottom right to start advertising, then connect the phone.

```{raw} html
<div class="demo-recording">
  <video id="demo-video" controls playsinline preload="metadata" width="1600" height="900" poster="../_static/core-power/standby.webp?v=4" aria-label="Wire all three 57 Core N1 supply rails, flash over UART and measure BLE current" src="https://downloads.sifli.com/sifli_demo_test/57-core%E4%BD%8E%E5%8A%9F%E8%80%97/57-N1-Standby-WebBOOT.mp4">
    <track kind="subtitles" src="../_static/core-power/standby.en.vtt" srclang="en" label="English" default>
  </video>
  <div class="demo-chapters">
    <a href="https://downloads.sifli.com/sifli_demo_test/57-core%E4%BD%8E%E5%8A%9F%E8%80%97/57-N1-Standby-WebBOOT.mp4#t=0" data-seek="0">00:00 Supply rails</a>
    <a href="https://downloads.sifli.com/sifli_demo_test/57-core%E4%BD%8E%E5%8A%9F%E8%80%97/57-N1-Standby-WebBOOT.mp4#t=14" data-seek="14">00:14 External UART</a>
    <a href="https://downloads.sifli.com/sifli_demo_test/57-core%E4%BD%8E%E5%8A%9F%E8%80%97/57-N1-Standby-WebBOOT.mp4#t=20" data-seek="20">00:20 PPK2 setup</a>
    <a href="https://downloads.sifli.com/sifli_demo_test/57-core%E4%BD%8E%E5%8A%9F%E8%80%97/57-N1-Standby-WebBOOT.mp4#t=25" data-seek="25">00:25 Select firmware</a>
    <a href="https://downloads.sifli.com/sifli_demo_test/57-core%E4%BD%8E%E5%8A%9F%E8%80%97/57-N1-Standby-WebBOOT.mp4#t=35" data-seek="35">00:35 Reset with KEY1</a>
    <a href="https://downloads.sifli.com/sifli_demo_test/57-core%E4%BD%8E%E5%8A%9F%E8%80%97/57-N1-Standby-WebBOOT.mp4#t=45" data-seek="45">00:45 Flash and record</a>
    <a href="https://downloads.sifli.com/sifli_demo_test/57-core%E4%BD%8E%E5%8A%9F%E8%80%97/57-N1-Standby-WebBOOT.mp4#t=61" data-seek="61">01:01 Start advertising</a>
    <a href="https://downloads.sifli.com/sifli_demo_test/57-core%E4%BD%8E%E5%8A%9F%E8%80%97/57-N1-Standby-WebBOOT.mp4#t=73" data-seek="73">01:13 Connect the phone</a>
  </div>
  <p>The video simulates the browser’s UART and BOOT handshake and replays the measured 57 Core N1 Standby trace. Chapter times refer to the video. Table windows start from the beginning of the recording. <a href="https://downloads.sifli.com/sifli_demo_test/57-core%E4%BD%8E%E5%8A%9F%E8%80%97/57-N1-Standby-WebBOOT.mp4" download="57-N1-Standby-WebBOOT.mp4">Download MP4 (1 min 30 s)</a></p>
</div>
```

(conditions)=
## Test conditions and equipment

| Item | Configuration |
| --- | --- |
| Board | [SF32LB57-DevKit-Core-3p3 N1](../board/sf32lb57x/SF32LB57-DevKit-Core-3p3.md), SF32LB57ZUN3N6, 1 MB NOR |
| Firmware | Standby (2026-12-14) and DeepSleep (2026-12-16), dated by `main.bin`. External low-frequency crystal disabled. One GPIO read per second |
| Flashing | External USB-to-UART adapter with 3.3 V logic, jumper wires and desktop Chrome or Edge |
| Power and sampling | Nordic Power Profiler Kit II (PPK2) and Power Profiler in nRF Connect for Desktop. Source meter, 3300 mV, 100 kSa/s, continuous sampling |
| Measurement points | PPK2 supplies PVDD, VDDIO and AVDD33 together. Leave the board's Type-C port unplugged and disconnect the UART adapter before recording |
| BLE | Scan for `SIFLI_PM_RAM_RUN` using a phone. Advertising interval set to 1 s. The phone and board negotiate the connection interval |

The test plan specifies a 48 MHz HCPU clock, 0 dBm BLE transmit power and a target connection interval of 1000 ms. The PPK2 trace alone cannot confirm these parameters. Record the firmware version and negotiated settings when repeating this test.

(uart)=
## Flash via an external UART adapter

**Use an external UART adapter for this demo. Leave the board's Type-C port unplugged throughout.** Connect the adapter and PPK2 separately to the computer. The adapter carries data and the PPK2 supplies power.

### 1. Wire the board with power off

Disable the PPK2 output and disconnect power to the board and adapter. Remove the jumpers shown in the diagram, leaving the yellow **LDO5V** jumper in place. Use the circled MCU-side TXD and RXD pins at the bottom left, with the links to the onboard CH343 removed.

| Instrument or adapter | 57 Core N1 |
| --- | --- |
| PPK2 VOUT | Split across PVDD, VDDIO and AVDD33 |
| PPK2 GND | Board GND |
| UART adapter TXD | Board RXD (USART1_RXD, PA18) |
| UART adapter RXD | Board TXD (USART1_TXD, PA19) |
| UART adapter GND | Board GND, shared with the PPK2 |

Connect only TXD, RXD and GND on the adapter. Leave its VCC and 5 V pins open. Use **VOUT** on the PPK2 and leave VIN open. Check the labels and measurement points before enabling the 3.3 V output.

::::{grid} 2
:gutter: 2

:::{grid-item}
```{image} ../../zh_CN/demo/assets/core57-power.png
:alt: The circled pins are TXD and RXD on the MCU side. Keep the LDO5V jumper at bottom right.
```

**Flashing diagram** · The red circle marks the external UART pins.
:::

:::{grid-item}
```{image} ../../zh_CN/demo/assets/core57-links.webp
:alt: Three supply wires and the yellow jumper on the 57 Core N1, with the UART pins disconnected
```

**Measurement setup** · Only power and ground remain connected.
:::
::::

```{image} ../../zh_CN/demo/assets/core57-uart.webp
:alt: The 57 Core N1 wired to the external adapter for flashing, with the board Type-C port open
:width: 335px
:align: center
```

**Before flashing** · Identify TXD, RXD and GND by their labels. Wire colors can vary.

### 2. Configure the PPK2

Connect **USB DATA/POWER** on the PPK2 to the computer. Select the kit in Power Profiler. Choose **Source meter**, **3300 mV**, **100,000 samples per second** and **forever**. Check the wiring and turn on **Enable power output**.

::::{dropdown} PPK2 connectors and software settings
```{image} ../../zh_CN/demo/assets/ppk2-vout.webp
:alt: USB DATA/POWER at top right, VOUT and GND at bottom left
:width: 540px
:align: center
```

```{image} ../../zh_CN/demo/assets/ppk2-settings.webp
:alt: Source meter, 3300 mV, 100 kSa/s and continuous sampling
:width: 250px
:align: center
```
::::

### 3. Choose the 57 Core N1 firmware

In the [demo list](index.md), choose **52 / 57 Core Power → SF32LB57-DevKit-Core-3p3 · N1** and select the firmware for your test. Choose **Standby** to follow the video.

| Mode | Firmware package | Build date |
| --- | --- | --- |
| Standby | [57-core_standby.zip](https://downloads.sifli.com/sifli_demo_test/57-core%E4%BD%8E%E5%8A%9F%E8%80%97/57-core_standby.zip) | 2026-12-14 |
| DeepSleep | [57-core_deep.zip](https://downloads.sifli.com/sifli_demo_test/57-core%E4%BD%8E%E5%8A%9F%E8%80%97/57-core_deep.zip) | 2026-12-16 |

If you already have a complete ZIP, import it under **Flash local firmware**. Verify **SF32LB57 / NOR**.

| Image | Start address |
| --- | --- |
| `ftab/ftab.bin` | `0x12000000` |
| `bootloader/bootloader.bin` | `0x12010000` |
| `main.bin` | `0x12020000` |

(boot)=
### 4. Enter BOOT and flash in the browser

**Optional BOOT check in the serial panel.** This UART wiring does not support RTS reset. Connect at 1000000 baud and check **BOOT** to start waiting for a reset. Hold **KEY1 for about 10 seconds**, release it and wait for all three handshake steps to complete. Clearing the checkbox only cancels the wait. If the board has entered BOOT, clear the checkbox and reset it again with KEY1 to start the application. Click **Disconnect** before switching to the flashing page.

1. **Select the port.** Keep the PPK2 output on and close any other app using this port. In the [demo list](index.md), choose the firmware and click **Download to board**. Once the package passes verification, click **Select port** and choose the external UART adapter’s COM port. The browser uses 1000000 baud.
2. **Enter BOOT.** Click **Enter BOOT** first. Hold **KEY1 at the bottom left for about 10 seconds**, then release it when the board resets. The browser starts the handshake when it receives `SFBL`.
3. **Flash the firmware.** Wait for **BOOT confirmed**. Keep the port open and the board powered. Check **SF32LB57 / NOR** and the three BIN files, then click **Start flashing** and confirm. Wait for writing and verification to finish.

::::{dropdown} Browser example with a simulated UART handshake
```{image} ../../zh_CN/demo/assets/core57-web-boot.webp
:alt: 57 UART connected. Click Enter BOOT before holding KEY1 to reset.
:align: center
```

```{image} ../../zh_CN/demo/assets/core57-web-flash.webp
:alt: 57 BOOT confirmed. Keep the port open and click Start flashing.
:align: center
```

::::

`SFBL` alone indicates startup. If confirmation is missing, check the COM port, crossed TX and RX wires and common ground. Click Enter BOOT and hold KEY1 again.

**After verification**, switch off the PPK2 output. Remove TXD, RXD and GND from the adapter. Keep the PPK2 supply and ground wires connected.

(procedure)=
## Record the three states in one session

Repeat the session for each firmware mode with the same wiring, supply and phone settings. Save the Standby and DeepSleep recordings separately.

1. **Power on with GPIO reads only.** Click **Start** in Power Profiler, then enable the PPK2 output. Advertising is off at boot. The phone cannot discover the device yet. Once the startup current subsides, capture at least 10 seconds of periodic GPIO pulses.
2. **Tap KEY2 to advertise.** Briefly press KEY2 (PA33) at the bottom right. Scan for `SIFLI_PM_RAM_RUN` but leave the phone disconnected. After the transition, capture at least 10 seconds with both GPIO and advertising pulses.
3. **Connect the phone.** Wait until the burst of connection activity ends, then capture another 10 seconds or more. Advertising stops automatically and KEY2 has no effect while connected. Click **Stop → Save / Export** and save the complete `.ppk2` file.
4. **Check the button.** Disconnect the phone. Advertising resumes. Tap KEY2 again to stop it. Power cycling restores the initial GPIO-only state.

::::{dropdown} Check wiring and button location before recording
```{image} ../../zh_CN/demo/assets/core57-measure.webp
:alt: Both Type-C and UART are disconnected during capture. KEY2 is at bottom right.
:width: 345px
:align: center
```
::::

(review)=
## Recordings and measurement screenshots

Open the PPK2 file for the selected mode in Power Profiler. Take the start of that file as zero. Hold **Shift** and drag across each window in the [results table](#results), then read **Average**, **Time** and **Charge** under **Selection**.

| Activity | Standby | DeepSleep |
| --- | ---: | ---: |
| File duration | 127.45 s | 125.77 s |
| Power on | 5.78 s | 2.19 s |
| Advertising starts | 38.40 s | 35.11 s |
| Connection setup starts | 77.80 s | 77.34 s |

Times are approximate. Both 100–110 s windows contain ten GPIO reads, ten connection events and four additional bursts about 2.2 s apart. The source report labels these bursts as BLE channel classification. The trace confirms their timing. Firmware logs would be needed to confirm their function.

::::{dropdown} Estimated current contributions in the same windows (µA)
Each activity column shows the baseline-subtracted contribution averaged over 10 seconds. A dash indicates no such event in the window.

| Mode and state | Baseline | GPIO | Adv. | Conn. | ~2.2 s activity |
| --- | ---: | ---: | ---: | ---: | ---: |
| Standby · GPIO only | 4.25 | 8.03 | — | — | — |
| Standby · GPIO + advertising | 3.88 | 8.15 | 10.78 | — | — |
| Standby · GPIO + connection | 3.78 | 8.07 | — | 7.22 | 1.51 |
| DeepSleep · GPIO only | 21.01 | 2.88 | — | — | — |
| DeepSleep · GPIO + advertising | 20.28 | 2.91 | 12.95 | — | — |
| DeepSleep · GPIO + connection | 19.85 | 2.87 | — | 8.36 | 1.83 |

Samples above 300 µA and no more than 1.5 ms apart are grouped into bursts. Add 0.5 ms before each burst and 1.5 ms after it. The mean of the remaining samples estimates baseline current. Group the bursts by duration and period, subtract the baseline charge for each burst and divide each group's total net charge by 10 s. Rounding can cause the sum of the individual currents to differ from the overall average by 0.01 µA.
::::

(power-screenshots)=
### 10-second windows and manual selections

The table preserves the original screenshots. **Window** covers the entire 10-second display. **Selection** covers only the highlighted interval. The screenshots do not identify every start time and may differ from the fixed windows used above.

| Mode | State | Window mean | Selection mean and duration |
| --- | --- | ---: | ---: |
| Standby | GPIO only | 12.02 µA |  |
| Standby | GPIO + advertising | 22.49 µA | 22.53 µA (10.00 s) |
| Standby | GPIO + connection | 20.08 µA | 20.07 µA (10.01 s) |
| DeepSleep | GPIO only | 23.21 µA | 23.26 µA (9.001 s) |
| DeepSleep | GPIO + advertising | 34.26 µA | **34.27 µA** (10.00 s) |
| DeepSleep | GPIO + connection | 32.25 µA | 32.35 µA (9.000 s) |

The 10.00 s DeepSleep selection includes periodic GPIO reads and BLE advertising pulses. Peak current was **13.35 mA** and charge was **342.74 µC**. The full window recorded 342.63 µC.

::::{dropdown} Standby screenshots of all three states
**GPIO only · 12.02 µA (10 s)**

```{image} ../../zh_CN/demo/assets/core57-io10.webp
:alt: GPIO only · 12.02 µA (10 s)
```

**GPIO + advertising · 22.49 µA (10 s)**

```{image} ../../zh_CN/demo/assets/core57-adv10.webp
:alt: GPIO + advertising · 22.49 µA (10 s)
```

**GPIO + connection · 20.08 µA (10 s)**

```{image} ../../zh_CN/demo/assets/core57-conn10.webp
:alt: GPIO + connection · 20.08 µA (10 s)
```
::::

::::{dropdown} DeepSleep screenshots of all three states
**GPIO only · 23.21 µA (10 s)**

```{image} ../../zh_CN/demo/assets/core57-deep-io10.webp
:alt: GPIO only · 23.21 µA (10 s)
```

**GPIO + advertising · Selection 34.27 µA · Window 34.26 µA (10.00 s)**

```{image} ../../zh_CN/demo/assets/core57-deep-adv10.webp
:alt: DeepSleep with GPIO and advertising over 10.00 s, mean 34.27 µA, peak 13.35 mA, charge 342.74 µC
```

**GPIO + connection · 32.25 µA (10 s)**

```{image} ../../zh_CN/demo/assets/core57-deep-conn10.webp
:alt: GPIO + connection · 32.25 µA (10 s)
```
::::

(single-events)=
### Sleep current and individual events

Each row uses the **Selection** readings from a screenshot. Charge includes the baseline during that interval. An event average applies only to its listed duration.

**Standby**

| Selection | Duration | Mean | Peak | Charge |
| --- | ---: | ---: | ---: | ---: |
| Sleep baseline | 976.2 ms | 4.21 µA | 6.77 µA | 4.11 µC |
| GPIO read | 4.500 ms | 1.72 mA | 4.94 mA | 7.76 µC |
| GPIO read during advertising | 4.120 ms | 1.99 mA | 15.52 mA | 8.19 µC |
| One advertisement | 9.320 ms | 1.24 mA | 6.59 mA | 11.56 µC |
| One BLE connection event | 7.220 ms | 889.58 µA | 6.54 mA | 6.42 µC |

::::{dropdown} Standby baseline and individual event waveforms
**Sleep baseline · 976.2 ms · 4.21 µA**

```{image} ../../zh_CN/demo/assets/core57-sleep.webp
:alt: Sleep baseline · 976.2 ms · 4.21 µA
```

**GPIO read · 4.500 ms · 1.72 mA**

```{image} ../../zh_CN/demo/assets/core57-gpio.webp
:alt: GPIO read · 4.500 ms · 1.72 mA
```

**GPIO read during advertising · 4.120 ms · 1.99 mA**

```{image} ../../zh_CN/demo/assets/core57-adv-io.webp
:alt: GPIO read during advertising · 4.120 ms · 1.99 mA
```

**One advertisement · 9.320 ms · 1.24 mA**

```{image} ../../zh_CN/demo/assets/core57-adv.webp
:alt: One advertisement · 9.320 ms · 1.24 mA
```

**One BLE connection event · 7.220 ms · 889.58 µA**

```{image} ../../zh_CN/demo/assets/core57-conn-event.webp
:alt: One BLE connection event · 7.220 ms · 889.58 µA
```
::::

**DeepSleep**

| Selection | Duration | Mean | Peak | Charge |
| --- | ---: | ---: | ---: | ---: |
| Sleep baseline | 936.7 ms | 20.64 µA | 23.24 µA | 19.34 µC |
| GPIO read | 1.370 ms | 1.92 mA | 8.80 mA | 2.63 µC |
| One advertisement | 8.900 ms | 1.46 mA | 11.53 mA | 12.99 µC |
| One BLE connection event | 7.030 ms | 1.21 mA | 17.98 mA | 8.52 µC |
| BLE channel classification | 6.650 ms | 689.20 µA | 11.41 mA | 4.58 µC |

The first three rows use the latest DeepSleep screenshots. Connection and channel classification use the separate DeepSleep event report.

::::{dropdown} DeepSleep baseline and individual event waveforms
**Sleep baseline · 936.7 ms · 20.64 µA**

```{image} ../../zh_CN/demo/assets/core57-deep-sleep.webp
:alt: Sleep baseline · 936.7 ms · 20.64 µA
```

**GPIO read · 1.370 ms · 1.92 mA**

```{image} ../../zh_CN/demo/assets/core57-deep-gpio.webp
:alt: GPIO read · 1.370 ms · 1.92 mA
```

**One advertisement · 8.900 ms · 1.46 mA**

```{image} ../../zh_CN/demo/assets/core57-deep-adv.webp
:alt: One advertisement · 8.900 ms · 1.46 mA
```

**One BLE connection event · 7.030 ms · 1.21 mA**

```{image} ../../zh_CN/demo/assets/core57-deep-conn-event.webp
:alt: One BLE connection event · 7.030 ms · 1.21 mA
```

**BLE channel classification · 6.650 ms · 689.20 µA**

```{image} ../../zh_CN/demo/assets/core57-deep-channel.webp
:alt: BLE channel classification · 6.650 ms · 689.20 µA
```
::::

### DeepSleep combined current and estimates

The approximately one-second selections cover both GPIO and BLE activity. The six-second selections come from the event report. All four measurements include baseline current.

| Selection | Duration | Mean | Peak | Charge |
| --- | ---: | ---: | ---: | ---: |
| GPIO + advertising | 1.005 s | 35.96 µA | 13.24 mA | 36.14 µC |
| GPIO + connection | 1.001 s | 34.28 µA | 13.09 mA | 34.34 µC |
| GPIO + advertising | 6.000 s | 33.92 µA | 12.65 mA | 203.56 µC |
| GPIO + connection | 6.000 s | 34.66 µA | 19.02 mA | 207.96 µC |

::::{dropdown} One- and six-second GPIO, advertising and connection selections
**GPIO + advertising · 1.005 s · 35.96 µA**

```{image} ../../zh_CN/demo/assets/core57-deep-adv-period.webp
:alt: GPIO + advertising · 1.005 s · 35.96 µA
```

**GPIO + connection · 1.001 s · 34.28 µA**

```{image} ../../zh_CN/demo/assets/core57-deep-conn-period.webp
:alt: GPIO + connection · 1.001 s · 34.28 µA
```

**GPIO + advertising · 6.000 s · 33.92 µA**

```{image} ../../zh_CN/demo/assets/core57-deep-adv6.webp
:alt: GPIO + advertising · 6.000 s · 33.92 µA
```

**GPIO + connection · 6.000 s · 34.66 µA**

```{image} ../../zh_CN/demo/assets/core57-deep-conn6.webp
:alt: GPIO + connection · 6.000 s · 34.66 µA
```
::::

::::{dropdown} Source estimates and baseline correction (µA)
The event report uses a baseline of 21.84 µA. The estimated net contribution equals **(selected charge − baseline current × selected duration) / event period**. The screenshots display charge to two decimal places, so recalculated values are approximate.

| Component or total | Source | Baseline counted once |
| --- | ---: | ---: |
| Baseline | 21.84 | 21.84 |
| GPIO, 1 s | 2.46 | 2.43 |
| Advertising, 1 s | 10.59 | 10.44 |
| Connection, 1 s | 8.50 | 8.37 |
| BLE channel classification, 2.2 s | 2.08 | 2.02 |
| GPIO + advertising incl. baseline | 34.89 | 34.71 |
| GPIO + connection + classification incl. baseline | 34.88 | 34.65 |

The totals add the unrounded contributions to the baseline. The GPIO, baseline and advertising selections used here are shown below. The connection and channel classification selections appear in the DeepSleep event waveforms above.

**GPIO read · 1.390 ms · 1.77 mA**

```{image} ../../zh_CN/demo/assets/core57-deep-gpio-ref.webp
:alt: GPIO read · 1.390 ms · 1.77 mA
```

**Sleep baseline · 915.5 ms · 21.84 µA**

```{image} ../../zh_CN/demo/assets/core57-deep-sleep-ref.webp
:alt: Sleep baseline · 915.5 ms · 21.84 µA
```

**One advertisement · 8.210 ms · 1.29 mA**

```{image} ../../zh_CN/demo/assets/core57-deep-adv-ref.webp
:alt: One advertisement · 8.210 ms · 1.29 mA
```
::::
