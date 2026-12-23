# SF32LB52x Power Consumption Test

**Goal**　Use the same [SF32LB52-DevKit-Core-3p3](../board/sf32lb52x/SF32LB52-DevKit-Core-3p3.md) R16N16 board to compare current draw during [Bluetooth advertising, connections and scanning](#bluetooth-test) and [processor workloads, shutdown and wake-up](#processor-test).

**Expected results**　With PA24 released, the current peaks move farther apart as the advertising interval increases from 200 ms to 500 ms. Current rises during CoreMark and returns to idle when it finishes.

[Return to the demo list](index.md) · [Full test report](https://docs.sifli.com/projects/rpt5202_sf32lb52x-low-power-measurement-report/latest/en/brief_introduction.html)

## Download official firmware to the board

1. In the [demo list](index.md), choose **SF32LB52 Power** and confirm that the board is **Core-3p3 R16N16 (SF32LB52JUD6)**. The official package dated **2026-06-25** includes the `ble_config` command and has CoreMark disabled. If you only need processor measurements, [check the commands on the board](#processor-test) first.
2. Connect the board with a USB data cable and click **Download to board** in desktop Chrome or Edge. Wait for the page to load and verify the official firmware, then check the board and file list.
3. Click **Select port**, choose the board's serial port and click **Start flashing**. Keep power connected until verification completes. Reset the board and follow the measurement instructions below.

To keep a copy or if loading fails, click **Save firmware**. To use the saved 7z file later, expand **Flash local firmware** and select **ZIP / 7z**.

(build-firmware)=
## Build from source or import local firmware

1. Choose an **SDK source version** and click **View source** to open its `example/pm` directory. Switch to that version in your local [SiFli-SDK environment](https://docs.sifli.com/projects/sdk/latest/sf32lb52x/quickstart/get-started.html). Open `example/pm/bt/project/hcpu` for Bluetooth tests or `example/pm/coremark/project/hcpu` for processor tests.
2. Check that the chip is marked **SF32LB52JUD6**, then run `scons --board=sf32lb52-core_n16r16 -j8`. The Bluetooth project automatically includes the LCPU image in the HCPU build.
3. Connect the board via USB. Return to the demo list, expand **Flash local firmware** and click **Build folder**. Select the new `build_sf32lb52-core_n16r16_hcpu` folder. To import an archive containing a flash manifest, select **ZIP / 7z**.
4. Confirm that the chip is `SF32LB52` and the flash type is `NOR`. Check the files and addresses, select the serial port and start flashing. If the tool cannot find a supported configuration, run `uart_download.bat` in the build folder on Windows. Release the serial port after verification.

See the detailed build instructions for the [Bluetooth project](https://docs.sifli.com/projects/rpt5202_sf32lb52x-low-power-measurement-report/latest/en/ble/download.html) and the [processor project](https://docs.sifli.com/projects/rpt5202_sf32lb52x-low-power-measurement-report/latest/en/coremark/download.html).

## Connect the measurement equipment

```{warning}
The R16N16 and N4 variants use different power pins. Disconnect power, then adjust the jumpers according to the [R16N16 wiring diagram](https://docs.sifli.com/projects/rpt5202_sf32lb52x-low-power-measurement-report/latest/en/test_environment/measurement_method.html). Use the measurement equipment to supply 3.3 V to the pins marked in the diagram. Keep the LDO5V jumper in place and connect TXD and RXD to an external serial adapter.
```

Open **Serial terminal** in the lower right and connect to the HCPU console at `1000000` baud with CRLF line endings. For onboard USB debugging, use the second serial port that appears. Record the board variant, firmware version, supply voltage and test settings so you can reproduce the measurements.

(bluetooth-test)=
## Measure Bluetooth power consumption

1. Pull PA24 low, reset the board and configure the test in the console. On first use or after rewriting the file system, follow the [device initialization instructions](https://docs.sifli.com/projects/rpt5202_sf32lb52x-low-power-measurement-report/latest/en/ble/init.html) to set the Bluetooth address and reset the board. Initialization resets the Bluetooth settings.
2. For **BLE advertising**, follow the [advertising test procedure](https://docs.sifli.com/projects/rpt5202_sf32lb52x-low-power-measurement-report/latest/en/ble/adv.html) to disable Classic Bluetooth scanning. Test `ble_config adv 200` and `ble_config adv 500` separately. After each command, leave PA24 floating or pull it high and measure the current for 10 seconds. Pull PA24 low before sending the next command.
3. For a **BLE connection**, connect a phone to the board, then send `ble_config conn 100`. Release PA24 and record the actual connection interval and average current. To test Classic Bluetooth, stop BLE advertising with `diss adv_stop` and follow the [Scan](https://docs.sifli.com/projects/rpt5202_sf32lb52x-low-power-measurement-report/latest/en/bt/scan.html) or [Sniff](https://docs.sifli.com/projects/rpt5202_sf32lb52x-low-power-measurement-report/latest/en/bt/sniff.html) procedure.

**After you release PA24**, the current should drop and the console should stop responding. When you increase the advertising interval from 200 ms to 500 ms, the current peaks should move farther apart. Keep the supply voltage and RF conditions consistent when comparing your readings with the [Bluetooth measurements](https://docs.sifli.com/projects/rpt5202_sf32lb52x-low-power-measurement-report/latest/en/ble/result.html).

(processor-test)=
## Measure processor power consumption

1. Send `help` in the HCPU serial terminal. Check for the commands you need (`run_coremark`, `run_while_loop` or `shutdown`). If they are available, proceed directly to the measurements. If any required command is missing, disconnect the serial port and [build and flash the SDK CoreMark project](#build-firmware). Reset the board, reconnect the terminal and check the commands again.
2. Record the idle current. Do not hold PA24 low during measurement. Send `run_coremark 192` and record the average current during the run. Wait for it to finish, repeat with `run_coremark 168` and compare the readings at the two frequencies.
3. Send `run_while_loop 48` to measure current during a loop. To test timed wake-up, send `shutdown 10`, measure the shutdown current and watch for the boot log after about 10 seconds.

**During CoreMark**, the current should rise and then return to the idle level when the run ends. The boot log should reappear after timed wake-up. Compare your readings with the [current waveforms](https://docs.sifli.com/projects/rpt5202_sf32lb52x-low-power-measurement-report/latest/en/coremark/coremark.html) and [measurement summary](https://docs.sifli.com/projects/rpt5202_sf32lb52x-low-power-measurement-report/latest/en/coremark/result.html).
