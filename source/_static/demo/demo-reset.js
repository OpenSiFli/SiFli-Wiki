import {enterBoot} from "./boot.js";
import {t} from "./firmware.js";

// The same port can be wired differently. Always offer both ways to reset it.
export function mountResetControls({toolbar,serial,run,info,log,refresh,invalidate,manualHint}) {
    const group=document.createElement("span");
    group.id="rec-reset-controls";
    group.innerHTML='<label><input type="checkbox" id="rec-boot"> BOOT</label>'+
        '<button type="button" id="rec-rts">'+t("RTS 复位","RTS reset")+'</button>';
    const boot=group.querySelector("input"), button=group.querySelector("button");
    boot.parentElement.title=t("勾选后等待手动复位或 RTS 复位，取消勾选停止等待。",
        "Check to wait for manual or RTS reset. Clear to cancel.");
    button.title=t("仅当 RTS 已接到复位引脚时有效。未勾选 BOOT 时正常启动。",
        "Requires RTS wired to reset. Leave BOOT clear to start normally.");
    toolbar.append(group);
    let pending=null, handshaking=false, pulse=null;
    function update(locked) {
        const waiting=pending && !pending.signal.aborted && serial.reader;
        boot.disabled=locked && !waiting;
        button.disabled=!!pulse || (locked && !(waiting && !handshaking));
    }
    function disconnect() {
        pending?.abort();
        boot.checked=false;
    }
    function show(message) {
        log("\n· "+message+"\n");
        info(message);
    }
    async function reset() {
        const armed=pending;
        invalidate();
        pulse=serial.resetRts();
        refresh();
        try {
            await pulse;
            if (!serial.reader || armed?.signal.aborted || handshaking)return;
            if (armed) {
                info(t("已发送 RTS 脉冲，等待 SFBL。若未接 RTS，请手动复位。",
                    "RTS pulse sent. Waiting for SFBL. Reset manually if RTS is not wired."));
            } else {
                show(t("已发送 RTS 复位脉冲。请查看启动日志，若未接 RTS 请手动复位。",
                    "RTS pulse sent. Check the boot log. Reset manually if RTS is not wired."));
            }
        } catch {
            if (serial.reader && !armed?.signal.aborted && !handshaking) {
                info(t("RTS 操作失败，请用板上按键复位。","RTS failed. Use the board's reset button."),true);
            }
        } finally {
            pulse=null;
            refresh();
        }
    }
    async function listen() {
        const control=pending=new AbortController();
        const {signal}=control;
        refresh();
        try {
            show(manualHint || t("等待 SFBL。请在 30 秒内点 RTS 复位或手动复位，取消勾选可停止等待。",
                "Waiting for SFBL. Use RTS reset or reset manually within 30 seconds. Clear BOOT to cancel."));
            // Listen first. Both the board button and RTS feed this single exchange.
            await serial.exchange(io=>enterBoot({
                discardInput:io.discardInput, readSome:io.read, write:io.write, isOpen:()=>!!serial.reader
            },signal,()=>{
                handshaking=true;
                invalidate();
                refresh();
                show(t("已收到 SFBL，正在确认 BOOT…","SFBL received. Confirming BOOT…"));
            }),signal);
            signal.throwIfAborted();
            show(t("已进入 BOOT。烧录前请断开终端并保持供电。启动应用请再复位一次。",
                "BOOT confirmed. Disconnect the terminal and keep power on for flashing. Reset again to start the application."));
        } catch(error) {
            if(!signal.aborted)throw error;
            if(serial.reader)info(t("已取消 BOOT 等待。","BOOT wait cancelled."));
        } finally {
            // A cancellation or a very fast reply must not unlock writes mid-pulse.
            if (pulse)await pulse.catch(()=>{});
            pending=null;
            handshaking=false;
            boot.checked=false;
        }
    }
    boot.onchange=()=>{
        if(!boot.checked) {
            disconnect();
            refresh();
            return;
        }
        if(serial.baudRate!==1000000) {
            boot.checked=false;
            return info(t("BOOT 需要 1000000 波特，请断开后调整并重连。",
                "BOOT requires 1000000 baud. Disconnect, adjust the rate and reconnect."),true);
        }
        return run(listen);
    };
    button.onclick=()=>{
        if (button.disabled)return;
        // An armed listener already holds the command lock.
        return pending ? reset() : run(reset);
    };
    return {group,update,disconnect};
}

