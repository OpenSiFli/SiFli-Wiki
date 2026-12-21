# BLE Range Test

**Goal**　Use two SF32LB52-DevKit-Core-3p3 **N4** boards to measure the distance at which the BLE connection drops and check whether the boards reconnect automatically when back in range. Flash the same firmware on both boards. The level on PA27 determines each board's role at startup.

**Expected results**　Both LEDs stay on at close range, blink when the connection drops and turn steady again when the boards move closer without a reset. Record the distance at disconnection three times.

[Return to the demo list](index.md) · [Source code](https://github.com/OpenSiFli/sifli-sdk-demo/tree/main/ble_range_test) · [Full application note (Chinese)](https://wiki.sifli.com/appnote/pm/思澈52平台拉距测试.html)

## Prepare the boards for flashing

With both boards powered off, set jumpers ①, ② and ③ to 3V3 and jumper ④ to 1V8. Fit all antenna jumper caps at ⑤. Connect each board to your computer through the USB Type-C port at ⑥.

```{image} ../appnote/pm/assets/52_Core01.png
:alt: Numbered power jumpers, antenna jumpers and USB port on the N4 board
:width: 210px
:align: center
```

1. In desktop Chrome or Edge, open the demo list, select N4 and v5.2, then click **Download to board**. Wait for the page to load the official firmware and check for `SF32LB52`, `NOR` and all three firmware files.
2. Click **Select port**, choose the first board's serial port and click **Start flashing**. After verification, disconnect that port and repeat for the second board. You can also use [Impeller](../tools/烧录工具.md) as described in the [application note (Chinese)](https://wiki.sifli.com/appnote/pm/思澈52平台拉距测试.html).
3. Disconnect power from both boards. Set PA27 as shown below, select the same transmit power on both boards and power them back on. Before changing the power level or antenna, check the jumper diagrams in the application note.

If the page cannot load the firmware, click **Save firmware**, expand **Flash local firmware** and use **ZIP / 7z** to import the complete v5.2 archive.

## Connect the boards and measure range

| Role | PA27 | LED when disconnected | Startup behavior |
| --- | --- | --- | --- |
| TX (transmitter) | Low | Double flash | Scans for and connects to the receiver |
| RX (receiver) | High | Single flash | Advertises as `SIFLI_RANGE` |

1. Place the boards close together. Check that both LEDs stop flashing and stay on. The startup logs should show TX and RX respectively for `role`, with the same `tx_power` on both boards.
2. Have one person hold each board. Keep the antennas aligned and clear of your bodies as you gradually move apart. When the LEDs start flashing again, record the distance, transmit power and test conditions.
3. Move closer together without pressing reset and check whether the boards reconnect. Repeat the test three times and record the disconnection distance for each run.

**The test passes** if the boards connect automatically, the LEDs flash again out of range and both LEDs stay on once the boards return to range. The environment, transmit power and antennas affect the measured range. Use results from earlier firmware versions only as a reference.
