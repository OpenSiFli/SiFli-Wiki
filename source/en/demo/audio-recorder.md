# Audio recorder and echo cancellation

**Goal**  Play chimes on the **SF32LB57-DevKit-ACC** while recording four microphones. Export three WAV files from the same run in your browser. Use the raw recording and playback reference to run acoustic echo cancellation (AEC) offline and compare it with the real-time result.

**Expected results**  With the eight-second sample in section 4, you should hear four rising notes followed by four falling notes. After the console prints `pdm: done`, check that the browser can receive and play all three files and that each byte count matches `ls /` on the board.

**Long recordings**  For a single four-channel WAV, follow the on-board or TF card steps in section 7.

```{raw} html
<div data-audio-flow lang="en"></div>
```

- `pdm_dump.wav` contains the raw audio from all four microphones. Listen to each channel for the chimes and your voice saying “recording today”.
- `speaker_output.wav` contains the mono digital playback reference. The gap between the two sets of notes should stay silent even as you speak.
- `aec_output.wav` contains the mono output of real-time AEC using the microphone input and playback reference. Compare the echo by ear. No minimum echo reduction is required for this check.

[Back to application demos](index.md)

## 1. Prepare the board and files

Use the ACC board, four microphones, a speaker, a USB data cable and a computer running desktop Chrome or Edge on HTTPS or localhost. Power off before checking connections. Keep the microphones clear. Flash, send commands, receive WAVs and listen in your browser. Get permission before recording.

**Back up important files.** Use SF32LB57-DevKit-ACC with 16 MiB NOR and 8 MiB PSRAM. Release `d4ed3edc` uses the first eight hex digits of the `main.bin` SHA-256. This layout limits the main image to 768 KiB and adds a dedicated `/rec` volume. Export recordings from both the root and the recording volume before updating or reverting. Mount failure does not trigger automatic formatting of the root volume. First use of `/rec` only initializes a completely blank recording area.

| Use case | File | Contents and effect |
| --- | --- | --- |
| A new board or one you have backed up for this tutorial | `audio-recorder-starter.zip` | Four program images and `fs_root.bin`. **Replaces the entire 4 MiB file system** and installs `live_music.wav` |
| Board already has a compatible file system and a WAV to play | `audio-recorder-program.zip` | Updates four program images only. Does not write the file system image or install the sample WAV |
| Optional PC script and sample audio | `audio-recorder-tools.zip` | Extract on the computer to get `pdm_uart.py`, the sample WAV and instructions. Do not flash this ZIP |

**Check the track name.** This starter contains `live_music.wav` (8 s, 256,044 bytes). Some boards already have `starboy_5-15s.wav` (10 s, 320,078 bytes). A program-only flash does not install the chimes. Use the actual name listed by `ls /` in section 3.

```{raw} html
<div data-demo-resources></div>
```

**Optional · Change the audio.** Expand the filesystem tool above and use **Choose image or ZIP** to open this guide’s starter ZIP. Listen to the original or save a copy. Use **Choose WAV** to select a short mono PCM16 file at 16 kHz, then **Save starter ZIP**. The new filesystem contains just the new audio named `live_music.wav`. Back up the board before flashing this local ZIP in section 2. You can also inspect and extract a local `fs_root.bin`. Use section 5 to read current board recordings.

## 2. Flash from the browser

If your board already runs this demo, go to section 3.

1. Connect the board with the USB data cable. On Windows, look under **Ports (COM & LPT)** in Device Manager and note the new port number. Close any terminal using that port.
2. In desktop Chrome or Edge, open [Application Demos](index.md) via HTTPS or localhost. Choose the audio recorder demo and **SF32LB57-DevKit-ACC**. Check the version and choose a package from the table above.
3. If a package is available online, select **Download to board** to load it. If you already have the firmware ZIP, open **Flash local firmware**, select **ZIP / 7z**, then choose the ZIP.
4. Expand the details showing the BIN count. Confirm `SF32LB57` and NOR. Expect four images for a program update and five for the starter package. **If you want to keep existing files and see `fs_root.bin`, stop and choose the program-only package.**
5. For the starter package, first confirm you have a backup, then check the box to allow replacing the files on the board. Click **Select port**, choose the port you noted, then click **Start flashing** and confirm. Keep the board connected until verification completes. If **Disconnect** is still visible, click it to release the serial port.

## 3. Check the terminal, microphones and speaker

**Use the built-in console.** Disconnect the flasher first. Click **Open serial & audio** here or **Serial & audio** at the bottom right. Select **Connect** and choose the same port. The page uses 1000000 baud, 8N1, no flow control and a carriage return.

**Start the recorder**  Leave BOOT unchecked and press reset on the board. Use **RTS reset** if RTS is wired to reset. Send `pdm help` after `----4mic Record Example.`. For BOOT mode use 1000000 baud, check BOOT, reset within 30 seconds and wait for the handshake.

**If you see `command not found`**, send `help`. If the list includes `burn_write` and `burn_verify`, the flash loader is still running. Clear **BOOT**, click **RTS reset** and wait for the startup banner before retrying `pdm help` and `ls /`. If the banner is missing, check the serial port and the flash verification log.

The console shortcuts run queries directly. The guide and diagram buttons fill in a command for you to review before choosing **Send**. **Collapse** keeps the port connected as you read. Click **Disconnect** before switching to the flashing page. Run one query at a time.

```text
version
pdm help
pdm storage flash
ls /
df
```

- Save the version information with your terminal log. The help output should list `rec4`, `play`, `export` and `aec`.
- `ls /` or **Refresh files** lists WAV names and sizes. Select your track and choose **Use as track** for commands from the guide and the diagram. For example, if the board has `starboy_5-15s.wav`, use `pdm play starboy_5-15s.wav 4` for four microphones. Use filenames without spaces.

- `df` shows free space. Allow about 2 MiB for the eight-second four-microphone exercise.

**Run one audio command at a time.** Recording, playback and offline processing print `pdm: started`. Wait for `pdm: done` before continuing. The shell prompt or `wav: done` may appear while files are still being written. If you see `pdm: FAILED`, investigate the preceding messages. Output files may be incomplete.

**Record for three seconds.** This command replaces `pdm_dump.wav` on the board. Export any recording you need first. Say “recording test” when capture starts.

```text
pdm rec4 3
```

Look for `pdm: saved /pdm_dump.wav (3 s, 4 ch)`. Run `ls /` again and check that `pdm_dump.wav` is **384,044 bytes**. Use `pdm play pdm_dump.wav` to hear the first channel. To keep this recording, export it to a separate folder using section 5 before continuing.

**Check the speaker.** Keep it away from your ears, then play the sample.

```text
pdm play live_music.wav
```

With this guide’s 8-second track, listen for four rising notes, a pause, then four falling notes. Playback alone leaves all three output files unchanged.

## 4. Record during playback and trace the audio

**This step replaces the MIC, playback reference and AEC files.** Confirm you have exported anything you need. Start timing when you hear the first note.

```text
pdm play live_music.wav 4
```

| Sample time | Speaker | What to do | What to listen for later |
| --- | --- | --- | --- |
| 0–2 s | Four rising notes | Stay quiet | How much speaker sound reaches the microphones |
| 2–4 s | Silence | Say “recording today” at normal volume | Your voice in the microphone file and silence in the digital reference |
| 4–6 s | Four falling notes | Say “recording today” again | Whether the processed voice stays clear as the chimes fade |
| 6–8 s | Silence | Stop speaking | The last echoes and background noise |

Look for `mic_ch=4 3a=1` to confirm four channels and real-time processing. After `pdm: done`, run `ls /`. You should see the input WAV and the three files below. All output uses **16 kHz signed 16-bit integer PCM**.

| File | Where it comes from | How to use it |
| --- | --- | --- |
| `pdm_dump.wav` | Microphone input before AEC, including speech, room noise and echoes. Four microphones produce four interleaved channels | Inspect each channel and use it as the near-end input for offline processing |
| `speaker_output.wav` | Mono digital samples accepted by the playback interface (TX), before downstream volume control, mixing, amplification and the speaker | Far-end reference. It excludes room echoes and cannot measure actual speaker loudness |
| `aec_output.wav` | Mono output produced in real time from microphone input and the playback reference | Compare speech and residual echo with the microphone recording |

Capture starts before playback and ends after the playback queue drains. The MIC and real-time AEC files may therefore run slightly longer than the reference. Their first samples can refer to different times. When comparing waveforms, align the start of the rising notes first.

## 5. Receive WAVs and listen in the browser

1. Wait for `pdm: done`. Open **Serial & audio**. On narrow screens use **Files & playback**. Click **Refresh files** and check the names and sizes. Stay connected.
2. After recording only, select `pdm_dump.wav` and click **Receive**. After a play-and-record run, **Receive all three** retrieves MIC, TX and AEC in sequence. Check that the files belong to the same run. You can also send `pdm export filename.wav`. The browser handles the YMODEM transfer and validation automatically.
3. Select a received file and start at low volume. Choose a channel to audition multichannel audio. **Save WAV** preserves all original channels. Select and save each of the three files, for example to `run01/live`.
4. Compare byte counts with the board listing. Avoid sending commands during a transfer. After a failure, wait for the shell prompt, refresh and retry. Save files before reloading or leaving this tab. Select **Save log** to keep the terminal output.

For playback on the board, wait for `pdm: done` after each command.

```text
pdm play speaker_output.wav
pdm play pdm_dump.wav
pdm play aec_output.wav
```

The board averages left and right channels for stereo and plays only the first channel of a three- or four-channel file. Inspect the remaining channels on a computer. Listen for both reduced echo and intelligible speech. A quieter output alone does not establish cancellation quality.

## 6. Reprocess the same recording offline

**Export the real-time result first.** Offline processing replaces `aec_output.wav` on the board. Keep the MIC and TX files from the same run in section 4. Avoid making a new recording in between. Enter the near-end microphone filename first and the far-end reference second.

```text
pdm aec pdm_dump.wav speaker_output.wav
```

The board reads the two files, estimates their start offset and processes 10 ms frames without recording or playing audio. Check `aec: align`, `aec: frames=`, `fill-err=0` and `aec: wrote /aec_output.wav`, then wait for `pdm: done`. Refresh the file list, select `aec_output.wav`, click **Receive** and save to `run01/offline`. Switch between live and offline entries to compare the four intervals in section 4. The offline operation takes the first channel of a 1–4 channel microphone recording. A stereo reference is averaged. If alignment is unreliable, verify that both inputs came from the same recording.

## 7. Command reference

Specify 1 to 3600 whole seconds, subject to storage and mode limits. After the playback filename, enter the microphone count followed by an optional duration. Export previous outputs before changing modes.

| Serial command | Purpose | Board files replaced |
| --- | --- | --- |
| `pdm` or `pdm help` | Show supported commands | None |
| `pdm rec 3 1` | Record three seconds from one PDM1 microphone | MIC |
| `pdm rec 3 2` | Record three seconds from two PDM1 microphones for comparison | MIC |
| `pdm rec4 3` | Check all four channels on PDM1 and PDM2 for three seconds | MIC |
| `pdm play live_music.wav` or `pdm play live_music.wav 0` | Check the speaker or replay a saved recording | None |
| `pdm play live_music.wav 1` | Play and record a single-microphone baseline | MIC, TX, live AEC |
| `pdm play live_music.wav 2` | Play and record two microphones | MIC, TX, live AEC |
| `pdm play live_music.wav 4` | Play and record four microphones with real-time processing | MIC, TX, live AEC |
| `pdm export pdm_dump.wav` | Send the named WAV to the PC. Substitute any other board WAV as needed | None |
| `pdm aec pdm_dump.wav speaker_output.wav` | Run offline AEC on MIC and TX from one session | Offline AEC replaces live AEC |

- **Names**  Use the root, `/rec` or `/tf`. The leading `/` is optional. Use short names ending in `.wav` with no spaces, `~` or other directories. The filename limit is 100 bytes.
- **Input.** Use PCM16 WAV at 8–48 kHz with one to four channels. Convert floating-point WAV, 24-bit WAV or MP3 first. Playback converts to 16 kHz mono. When recording during playback, the source name must differ from all three outputs. Use distinct offline inputs and exclude `aec_output.wav` from both.
- **Modes**  Without a duration, recording ends with playback. For raw microphone capture, ignore TX and AEC files left from earlier runs.
- **Capacity**  The 4 MiB root filesystem and the dedicated 9.25 MiB recording volume are separate. Each channel needs 32,000 bytes per second. Each WAV has a 44-byte header.

### Long recordings, timed playback and gain

These commands apply to `d4ed3edc`. Run `pdm gain` to check the input gain for both PDM ports. Set a whole number from −15 to 45 dB. If channel `full-scale` counts keep rising during loud speech, try 13 dB instead of the default 16 dB and record again at the same distance. Lower gain cannot restore clipped samples in an existing recording.

**On-board recording**  Export the previous `/rec/pdm_dump.wav` first. Select storage and check the four-microphone limit with `pdm mem`. Continue if at least 60 seconds fit. Wait for `PDM opened` while the board prepares space.

```text
pdm storage rec
pdm mem
pdm gain 13
pdm rec4 60
```

All four channels share one `/rec/pdm_dump.wav`. Wait for `pdm: done` and check `ls /rec`. An empty recording volume holds up to 75 whole seconds of four-channel PCM. To play a track and save only the four raw microphone channels, use `pdm play live_music.wav 4 60 raw`. Omitting `raw` saves MIC, TX and AEC files. On board, four microphones with all three outputs allow up to 40 seconds. Try `pdm play live_music.wav 4 40`. Short tracks loop and long tracks are trimmed.

**TF card**  Insert the card before reset, send `pdm storage tf` and wait for `recording storage tf (/tf)`. The debug serial port does not expose a drive on your PC. Select storage and set gain again after every reset.

```text
pdm gain 13
pdm play live_music.wav 4 90 raw
```

Wait for `pdm: done` and run `ls /tf`. Look for the number printed in the `saved` line. Use `pdm rec4 60` for recording alone. Each operation creates one four-channel `MICnnnnn.wav`. If mounting fails, check the card and reset, or explicitly switch to the on-board volume with `pdm storage rec`. The firmware never formats the TF card automatically.

**Verify and export**  With a TF card and 13 dB input gain on SF32LB57-DevKit-ACC, a 60-second four-microphone recording produced 7,680,044 bytes. Timed playback with raw capture for 90 seconds produced 11,520,044 bytes. Both files contain 16 kHz PCM16. Use sample counts to calculate duration. To export from a subdirectory, disconnect the browser terminal, extract the PC tools and run the matching export command from that directory. Substitute your port and actual file number.

```text
python -m pip install pyserial
python pdm_uart.py --port COM4 export rec/pdm_dump.wav --out-dir onboard01
python pdm_uart.py --port COM4 export tf/MIC00001.wav --out-dir tf01
```

Choose a fresh destination folder for each transfer. Reconnect the browser terminal after export. Send `pdm storage flash` to return to the root directory examples in sections 3–6.

## 8. Verify the results

| Check | Expected result |
| --- | --- |
| Three-second recording | Mono, stereo and four-channel WAV files are 96,044, 192,044 and 384,044 bytes respectively, with 48,000 samples per channel |
| Eight-second exercise | `wav: done, pcm=256000 bytes`. TX file size 256,044 bytes. Positive `PDM raw bytes` and `AEC frames: total`. Final status `pdm: done` |
| Files from the same run | All three export successfully with matching board and PC sizes. MIC channel count matches the command, live AEC has the same duration as each MIC channel, and TX is mono |
| Sound | The reference has only the chimes. MIC contains the chimes and your voice. Compare speech clarity and residual chimes in the processed output |
| Offline processing | Output saved with `fill-err=0`. Check for alignment warnings. Keep live and offline outputs separately |

**Check the byte counts.** Each 10 ms frame contains 160 samples per channel, each two bytes. For N live AEC frames, expect N × 320 × microphone count bytes of MIC data and N × 320 bytes of mono AEC data. Add 44 bytes for each WAV header produced by the demo. The `passthru` count indicates frames treated as passthrough and stored as silence. They are included in the total.

For example, a three-second four-microphone recording takes 3 × 16,000 × 4 × 2 + 44 = 384,044 bytes. The TX file for the eight-second sample takes 8 × 16,000 × 1 × 2 + 44 = 256,044 bytes.

| Symptom | What to check |
| --- | --- |
| Serial port missing or busy | Use a data cable, check Device Manager, close other serial applications and disconnect the browser from the port |
| Garbled output, no response or help text only | Check 1000000 baud, 8N1, no flow control and CR. Reset and look for the startup banner. Use `pdm rec4 3` for four microphones |
| `missing/invalid WAV` | Confirm the name with `ls /` and check integer PCM16 format. Back up files before using the starter package to install the sample |
| `busy`, `file too long` or `insufficient storage` | Wait for the current job, check `df`, shorten the clip or reduce the microphone count. Back up files before freeing space |
| `export FAILED` | Check that the file exists and is nonempty. Wait until idle, refresh the list and retry |
| `FAILED`, missing outputs, repeated empty reads or algorithm timeouts | Save the boot-to-failure log and `version` output. Review preceding messages, space and the matching ACPU image. Disregard partial files |

## 9. Optional · Build from source or change the playback file

Skip this section if you used the starter package. Install and activate the matching SiFli SDK environment and get the `sifli-sdk-demo` source. In a new PowerShell session, run `. .\export.ps1` in the SDK root directory, with a space between the two dots. Change to the `sifli-sdk-demo` repository root. Run `Get-Command scons,sftool` to verify both tools are available.

To create your own file system image, create `audio_demo/disk/` if needed, then place your playback WAV there before building. The image includes the contents of this directory. For a program-only update you do not need that directory.

```powershell
Set-Location audio_demo\project\hcpu
scons --board=sf32lb57-devkit-acc_hcpu -j8
$LASTEXITCODE
```

After `scons: done building targets.` and exit code 0, enter the build directory. Close other serial applications, replace the port number and write the four program images.

```powershell
Set-Location build_sf32lb57-devkit-acc_hcpu
$port = "COM4"
sftool -c SF32LB57 -m nor -p $port -b 1000000 write_flash --verify "ftab/ftab.bin@0x14000000" "bootloader/bootloader.bin@0x14010000" "main.bin@0x14020000" "acpu/acpu.bin@0x14720000"
```

Use all four images from the same build. The partition table is in `ftab`, `bootloader` starts the board, `main` runs the application and `acpu` runs the real-time audio algorithm.

**Only run the following command after backing up your board and deciding to replace all files on the root volume.** Confirm the current build generated `fs_root.bin` in this directory. Skip this step for a program-only update.

```powershell
sftool -c SF32LB57 -m nor -p $port -b 1000000 write_flash --verify "fs_root.bin@0x148E0000"
```

After verification, reset the board, check `pdm help` and `ls /` as in section 3, then use the new filename in your playback command.
