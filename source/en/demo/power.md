# SF32LB52x Power Consumption Test

**Goal**　Use an [SF32LB52-DevKit-Core-3p3](../board/sf32lb52x/SF32LB52-DevKit-Core-3p3.md) board (R16N16 or N4) to compare current draw during [Bluetooth advertising, connections and scanning](#bluetooth-test) and [processor workloads, shutdown and wake-up](#processor-test).

**Expected results**　With PA24 released, the current peaks move farther apart as the advertising interval increases from 200 ms to 500 ms. Current rises during CoreMark and returns to idle when it finishes.

[Return to the demo list](index.md) · [Full test report](https://docs.sifli.com/projects/rpt5202_sf32lb52x-low-power-measurement-report/latest/en/brief_introduction.html)

## Download official firmware to the board

In the [demo list](index.md), choose **SF32LB52 Power** and match the board to its chip marking. The two variants use different flash addresses and require separate packages.

| Core-3p3 variant | Chip marking | `main.bin` address in the official package |
| --- | --- | --- |
| R16N16 | SF32LB52JUD6 | `0x12020000` |
| N4 | SF32LB52BU56 | `0x10020000` |

1. Select **Bluetooth power** for advertising, connection and scanning tests. Select **CPU power · CoreMark** for processor workloads, shutdown and wake-up. Flash the matching firmware each time you switch between these two test groups.
2. Connect the board with a USB data cable and click **Download to board** in desktop Chrome or Edge. After verification, expand the file list and check the `main.bin` address against the table above.
3. Click **Select port**, choose the board's serial port and click **Start flashing**. Keep power connected until verification completes. Disconnect the serial port, wire the board as described below and reset it.

To keep a copy or if loading fails, click **Save firmware**. To use the saved 7z file later, expand **Flash local firmware** and select **ZIP / 7z**.

(build-firmware)=
## Build from source or import local firmware

1. Choose the firmware type and **SDK source version**, then click **View source** to open the corresponding project. Switch to that version in your local [SiFli-SDK environment](https://docs.sifli.com/projects/sdk/latest/en/sf32lb52x/quickstart/get-started.html). Open `example/pm/bt/project/hcpu` for Bluetooth tests or `example/pm/coremark/project/hcpu` for processor tests.
2. For R16N16, run `scons --board=sf32lb52-core_n16r16 -j8`. For N4, run `scons --board=sf32lb52-core_n4 -j8`. The Bluetooth project automatically includes the LCPU image in the HCPU build.
3. Connect the board via USB. Return to the demo list, expand **Flash local firmware** and click **Build folder**. Select the matching `build_sf32lb52-core_n16r16_hcpu` or `build_sf32lb52-core_n4_hcpu` folder. To import an archive containing a flash manifest, select **ZIP / 7z**.
4. Confirm that the chip is `SF32LB52` and the flash type is `NOR`. Check the files and addresses, select the serial port and start flashing. If the tool cannot find a supported configuration, run `uart_download.bat` in the build folder on Windows. Release the serial port after verification.

See the detailed build instructions for the [Bluetooth project](https://docs.sifli.com/projects/rpt5202_sf32lb52x-low-power-measurement-report/latest/en/ble/download.html) and the [processor project](https://docs.sifli.com/projects/rpt5202_sf32lb52x-low-power-measurement-report/latest/en/coremark/download.html).

## Connect the measurement equipment

```{warning}
The R16N16 and N4 variants use different power pins. Disconnect power, then adjust the jumpers according to the [wiring diagram for your board](https://docs.sifli.com/projects/rpt5202_sf32lb52x-low-power-measurement-report/latest/en/test_environment/measurement_method.html). Use the measurement equipment to supply 3.3 V to the pins marked in the diagram. Keep the LDO5V jumper in place and connect TXD and RXD to an external serial adapter.
```

Open **Serial terminal** in the lower right and connect to the HCPU console at `1000000` baud with CRLF line endings. For onboard USB debugging, use the second serial port that appears. Record the board variant, firmware version, supply voltage and test settings so you can reproduce the measurements.

(bluetooth-test)=
## Measure Bluetooth power consumption

1. Confirm that you have flashed **Bluetooth power**. Pull PA24 low, reset the board and configure the test in the console. On first use or after rewriting the file system, follow the [device initialization instructions](https://docs.sifli.com/projects/rpt5202_sf32lb52x-low-power-measurement-report/latest/en/ble/init.html) to set the Bluetooth address and reset the board. Initialization resets the Bluetooth settings.
2. For **BLE advertising**, follow the [advertising test procedure](https://docs.sifli.com/projects/rpt5202_sf32lb52x-low-power-measurement-report/latest/en/ble/adv.html) to disable Classic Bluetooth scanning. Test `ble_config adv 200` and `ble_config adv 500` separately. After each command, leave PA24 floating or pull it high and measure the current for 10 seconds. Pull PA24 low before sending the next command.
3. For a **BLE connection**, connect a phone to the board, then send `ble_config conn 100`. Release PA24 and record the actual connection interval and average current. To test Classic Bluetooth, stop BLE advertising with `diss adv_stop` and follow the [Scan](https://docs.sifli.com/projects/rpt5202_sf32lb52x-low-power-measurement-report/latest/en/bt/scan.html) or [Sniff](https://docs.sifli.com/projects/rpt5202_sf32lb52x-low-power-measurement-report/latest/en/bt/sniff.html) procedure.

**After you release PA24**, the current should drop and the console should stop responding. When you increase the advertising interval from 200 ms to 500 ms, the current peaks should move farther apart. Keep the supply voltage and RF conditions consistent when comparing your readings with the [Bluetooth measurements](https://docs.sifli.com/projects/rpt5202_sf32lb52x-low-power-measurement-report/latest/en/ble/result.html).

(processor-test)=
## Measure processor power consumption

1. Confirm that you have flashed **CPU power · CoreMark**. After reset, send `help` in the HCPU serial terminal and check that it lists `run_coremark`, `run_while_loop` and `shutdown`.
2. Record the idle current. Do not hold PA24 low during measurement. Send `run_coremark 192` and record the average current during the run. Wait for it to finish, repeat with `run_coremark 168` and compare the readings at the two frequencies.
3. Send `run_while_loop 48` to measure current during a loop. To test timed wake-up, send `shutdown 10`, measure the shutdown current and watch for the boot log after about 10 seconds.

**During CoreMark**, the current should rise and then return to the idle level when the run ends. The boot log should reappear after timed wake-up. Compare your readings with the [current waveforms](https://docs.sifli.com/projects/rpt5202_sf32lb52x-low-power-measurement-report/latest/en/coremark/coremark.html) and [measurement summary](https://docs.sifli.com/projects/rpt5202_sf32lb52x-low-power-measurement-report/latest/en/coremark/result.html).
