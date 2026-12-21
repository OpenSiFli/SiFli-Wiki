# Xiaozhi AI Voice Assistant

**Goal**　Xiaozhi connects to its voice service through Bluetooth tethering (PAN) on a phone. This test checks the network connection, microphone input and speaker output over two turns of conversation.

**Expected results**　Once online, ask about apples and bananas, then ask “What color is each of them?” Both spoken replies should be clear, and the second should give a color for each fruit.

[Return to the demo list](index.md) to choose your board and firmware version.

## Prepare the board

With power off, connect the 390 × 450 AMOLED display and its FPC adapter cable. Have a USB data cable, a computer and a phone that supports Bluetooth tethering ready.

| Board and wiring guide | Firmware file | Audio connections |
| --- | --- | --- |
| [SF32LB52-DevKit-LCD](https://docs.sifli.com/projects/xiaozhi/get-started/SF32LB52-DevKit-LCD/) (N16R8) | `sf32lb52-lcd_n16r8.zip` | Connect a 4 Ω or 8 Ω speaker to SPK. |
| [SF32LB52-DevKit-Nano](https://docs.sifli.com/projects/xiaozhi/get-started/SF32LB52-DevKit-Nano/) (52J, R16N16) | `sf32lb52-nano_52j.zip` | Connect an external MEMS microphone, PAM8302 amplifier and speaker. |

## Flash the selected version

**You can flash v1.4.0 directly from your browser.** Connect the board using the USB data cable and close any programs using its serial port.

1. In desktop Chrome or Edge, return to the demo list, select your board and v1.4.0, then click **Download to board**. If the page cannot load the firmware from GitHub, click **Save firmware**, expand **Flash local firmware** and use **ZIP / 7z** to import the complete archive.
2. Check that the chip is `SF32LB52`, the flash type is `NOR` and the tool lists the six files specified in `sftool_param.json`. Verification is automatic.
3. Click **Select port**, choose the board's port and click **Start flashing**. Reset the board after verification passes. If your browser lacks serial support, follow the [desktop flashing guide](https://docs.sifli.com/projects/xiaozhi/get-started/sftool_gui.html).

**Flash v1.3.5 manually.** Click **Save firmware** and extract the ZIP. It contains only five BIN files and lacks the configuration for automatic import. Follow the **1.3.0 to 1.3.5** instructions in the [command-line flashing guide](https://docs.sifli.com/projects/xiaozhi/get-started/sftool_cmd.html), substituting the board's serial port. The two releases use different flash addresses. Keep each release's files and settings together.

## Test connectivity and conversation

1. Enable **Bluetooth tethering** on the phone before pairing with `sifli-pan`. Check that the board reports a connection. If the phone is paired but the board stays offline, check the tethering setting and reconnect.
2. **On first use**, press the talk button (KEY1 on the LCD board). Create or select an agent in the [Xiaozhi console](https://xiaozhi.me/) and enter the device code when prompted. Power-cycle the board and confirm connectivity. Skip this step if the board is already activated.
3. Press the talk button and ask “What are apples and bananas?” After the reply, ask “What color is each of them?” Watch the display and listen to both replies.

**The test passes** if the board connects, both spoken replies are clear and the second reply gives a color for each fruit from the first question.

[Quick start](https://docs.sifli.com/projects/xiaozhi/get-started/) · [Source code](https://github.com/78/xiaozhi-sf32) · [Release notes](https://github.com/78/xiaozhi-sf32/releases)
