import {DemoSerial, portOwner, claimPort, releasePort} from "./demo-serial.js";
import {mountResetControls} from "./demo-reset.js";

const t = (cn,en) => document.documentElement.lang.startsWith("zh") ? cn : en;
const $ = name => document.getElementById("rec-"+name);
const supported = window.isSecureContext && !!navigator.serial;
const help = t("请使用桌面 Chrome 或 Edge，通过 HTTPS 或 localhost 打开本页。","Use desktop Chrome or Edge on HTTPS or localhost.");
const endings = {cr:"\r", lf:"\n", crlf:"\r\n", none:""};

// One launcher per document. Guides can add controls to the same terminal.
// Readers, observers and the dock are created only after the user opens it.
let launch;
export function mountConsole(options={}) {
    if (launch) return launch;
    const title=options.title || t("串口终端","Serial terminal");
    const open=document.createElement("button");
    open.type="button";
    open.id="rec-open";
    open.className="rec-open";
    open.textContent=title;
    open.setAttribute("aria-expanded","false");
    let terminal;
    launch=(pane,line)=>{
        terminal ??= createConsole(open,title,options);
        terminal.show(pane);
        if (line!==undefined) terminal.fill(line);
    };
    open.onclick=()=>{
        launch($("dock")?.dataset.pane);
        $("hide").focus({preventScroll:true});
    };
    document.body.append(open);
    return launch;
}

function createConsole(open,title,{page,tabs="",panel="",setup}) {
    const dock = document.createElement("section");
    dock.id = "rec-dock";
    open.setAttribute("aria-controls",dock.id);
    dock.dataset.pane = "shell";
    dock.hidden = true;
    dock.setAttribute("aria-label",title);
    dock.innerHTML = '<div id="rec-log-resize" class="rc-resize-handle" role="separator" aria-orientation="horizontal" aria-label="'+t("调整日志高度","Resize log height")+'" aria-controls="rec-log" tabindex="0"><span aria-hidden="true"></span></div>'+
        '<div class="rc-box"><div class="rc-row rc-head"><strong>'+title+
        '</strong><span id="rec-state"></span><button id="rec-connect" class="rc-space rc-main"></button>'+
        '<button id="rec-hide">'+t("收起","Collapse")+'</button></div>'+
        tabs+
        '<div class="rc-columns"><div class="rc-col rc-shell"><div class="rc-row" id="rec-keys"></div>'+
        '<pre tabindex="0" id="rec-log"></pre><form id="rec-form" class="rc-row"><input type="text" id="rec-command" autocomplete="off" spellcheck="false" maxlength="1024" aria-label="'+t("串口指令","Serial command")+'" placeholder="'+t("输入指令，按回车发送","Type a command and press Enter")+'" >'+
        '<button id="rec-send" type="submit" class="rc-main">'+t("发送","Send")+'</button></form></div>'+
        panel+'</div>'+
        '<div id="rec-hint" role="status"></div></div>';
    const spacer=document.createElement("div");
    spacer.id="rec-spacer";
    document.body.append(dock,spacer);

    const command = $("command");
    let previousCR = false, working = false, changing = false, out = "", hooks = {}, reset;
    const busy = () => working || changing;
    const serial = new DemoSerial(text=>{
        const clean = text.replace(/\x1b\[[\d;]*m/g,"");
        const printable = previousCR && clean.startsWith("\n") ? clean.slice(1) : clean;
        if (clean.length) previousCR = clean.endsWith("\r");
        log(printable.replace(/\r\n?/g,"\n"));
        hooks.onText?.(clean.replace(/\r/g,""));
    },err=>disconnect(err || Error(t("串口已拔出","Port removed"))));
    const measure = page === "core-power" || page === "core-power-52";
    const usage = measure
        ? t("正式测量前，关闭 PPK2 输出并拔下外接串口板。","Before measuring, turn off the PPK2 output and remove the UART adapter.")
        : t("收起后继续接收日志。切换页面或烧录前，请先保存日志并断开串口。","Logging continues while collapsed. Save the log and disconnect before navigating or flashing.");
    let hint = usage, failed = false;
    function info(text,bad=false) {
        hint=text;
        failed=bad;
        renderHint();
    }
    function renderHint() {
        const flashing=portOwner==="flasher";
        $("hint").textContent = !supported ? help : flashing
            ? t("烧录工具正在使用串口，请先在烧录区断开。","The flasher holds the port. Disconnect it in the flashing panel first.") : hint;
        $("hint").dataset.error = failed || !supported;
    }
    function log(s) {
        const el = $("log"), end = el.scrollTop + el.clientHeight >= el.scrollHeight - 22;
        out = (out + s).slice(-160000);
        el.textContent = out.slice(-22000);
        if (end) el.scrollTop = el.scrollHeight;
    }

    function refresh() {
        const connected = !!serial.reader;
        const locked = busy() || !connected;
        $("state").textContent = (connected?t("已连接","Connected"):t("未连接","Disconnected")) +
            (setup ? " · 1000000 · 8N1 · CR" : " · 8N1");
        $("state").dataset.online = connected;
        $("connect").textContent = connected?t("断开串口","Disconnect"):t("连接串口","Connect");
        $("connect").disabled = !supported || changing || portOwner==="flasher";
        open.textContent = (connected?"● ":"")+title+(working?" …":"");
        for (const el of dock.querySelectorAll("#rec-send, [data-run]")) el.disabled=locked;
        command.disabled=busy();
        if ($("baud")) $("baud").disabled=connected || changing;
        hooks.update?.(locked);
        reset?.update(locked);
        renderHint();
    }
    window.addEventListener("demo-port-change", refresh);
    let lastLogHeight=0;
    function adjust() {
        const logEl=$("log");
        const keepLogBottom=!!(logEl && lastLogHeight &&
            logEl.scrollTop + lastLogHeight >= logEl.scrollHeight - 22);
        const px=dock.hidden?0:dock.offsetHeight;
        spacer.style.height=px+"px";
        document.documentElement.style.scrollPaddingBottom=px+12+"px";
        if(logEl) {
            lastLogHeight=logEl.clientHeight;
            if(keepLogBottom) logEl.scrollTop=logEl.scrollHeight;
        }
    }
    const layoutObserver=new ResizeObserver(adjust);
    layoutObserver.observe(dock);
    layoutObserver.observe($("log"));
    const resizeGrip=$("log-resize");
    let resizeStart=null;
    function setLogHeight(height) {
        const style=getComputedStyle($("log"));
        const min=parseFloat(style.minHeight)||86;
        const max=parseFloat(style.maxHeight)||window.innerHeight*.65;
        const next=Math.max(min,Math.min(max,height));
        $("log").style.height=next+"px";
        resizeGrip.setAttribute("aria-valuemin",String(Math.round(min)));
        resizeGrip.setAttribute("aria-valuemax",String(Math.round(max)));
        resizeGrip.setAttribute("aria-valuenow",String(Math.round(next)));
        resizeGrip.setAttribute("aria-valuetext",t(next+" 像素",next+" pixels"));
    }
    resizeGrip.addEventListener("pointerdown",event=>{
        if(event.button!==0&&event.pointerType==="mouse")return;
        resizeStart={y:event.clientY,height:$("log").clientHeight,id:event.pointerId};
        resizeGrip.setPointerCapture(event.pointerId);
        dock.dataset.resizing="true";
        event.preventDefault();
    });
    resizeGrip.addEventListener("pointermove",event=>{
        if(!resizeStart||resizeStart.id!==event.pointerId)return;
        setLogHeight(resizeStart.height+resizeStart.y-event.clientY);
    });
    const finishResize=event=>{
        if(!resizeStart||resizeStart.id!==event.pointerId)return;
        if(resizeGrip.hasPointerCapture(event.pointerId))resizeGrip.releasePointerCapture(event.pointerId);
        resizeStart=null;
        delete dock.dataset.resizing;
    };
    resizeGrip.addEventListener("pointerup",finishResize);
    resizeGrip.addEventListener("pointercancel",finishResize);
    resizeGrip.addEventListener("keydown",event=>{
        if(event.key==="ArrowUp"||event.key==="ArrowDown"){
            event.preventDefault();
            setLogHeight($("log").clientHeight+(event.key==="ArrowUp"?32:-32));
        }else if(event.key==="Home"){
            event.preventDefault();
            setLogHeight(parseFloat(getComputedStyle($("log")).minHeight)||86);
        }else if(event.key==="End"){
            event.preventDefault();
            setLogHeight(parseFloat(getComputedStyle($("log")).maxHeight)||window.innerHeight*.65);
        }
    });
    function show(pane="shell") {
        dock.hidden=false;
        dock.dataset.pane=pane;
        setLogHeight($("log").clientHeight);
        for(const b of dock.querySelectorAll("#rec-tabs button[data-pane]"))b.setAttribute("aria-pressed",b.dataset.pane===pane);
        open.hidden=true;
        open.setAttribute("aria-expanded","true");
        adjust();
        $("log").scrollTop=$("log").scrollHeight;
    }
    $("hide").onclick=()=>{dock.hidden=true;open.hidden=false;open.setAttribute("aria-expanded","false");adjust();open.focus({preventScroll:true})};
    for (const b of dock.querySelectorAll("#rec-tabs button[data-pane]")) b.onclick=()=>show(b.dataset.pane);
    async function run(task) {
        if (working || changing || !serial.reader)return;
        working=true;refresh();
        try {await task();}
        catch(err) {log("\n"+err.message+"\n");info(err.message,true);}
        finally {working=false;hooks.onIdle?.();refresh();}
    }

    async function disconnect(error) {
        if (changing) return;
        changing=true;
        refresh();
        reset?.disconnect();
        hooks.onDisconnect?.();
        try { await serial.close(); }
        finally {
            changing=false;
            releasePort("terminal");
            info(error?.message || t("串口已释放。","Port released."),!!error);
        }
    }
    $("connect").onclick=async()=>{
        if(serial.reader)return disconnect();
        const baud=$("baud");
        if(baud && !baud.reportValidity())return;
        const rate=baud ? baud.valueAsNumber : 1000000;
        if(!claimPort("terminal"))return;
        changing=true;
        refresh();
        try {
            previousCR=false;
            await serial.open(rate);
            if(!serial.reader)throw Error(t("串口已拔出","Port removed"));
            info(hooks.connected || usage);
            log(t("\n已连接 · ","\nConnected · ")+rate+" 8N1\n");
        }catch(e){
            await serial.close();
            releasePort("terminal");
            info(e.name==="NotFoundError"?t("已取消选择。","Selection cancelled."):t("无法连接。请先释放烧录页或终端中的串口。","Cannot connect. Release the port in the flasher or terminal first.")+" "+e.message,true);
        }finally{changing=false;refresh()}
    };
    if(setup){
        hooks=setup({$,command,serial,run,busy,show,log,info,refresh});
        info(hooks.hint || usage);
    }else{
        $("keys").innerHTML='<label>'+t("波特率","Baud rate")+' <input type="number" value="1000000" min="1" max="4294967295" required id="rec-baud" list="rec-rates"></label>'+
            '<datalist id="rec-rates">'+[9600,57600,115200,460800,921600,1000000,1500000,2000000].map(v=>'<option value="'+v+'"></option>').join("")+'</datalist>'+
            '<label>'+t("发送结尾","Line ending")+' <select id="rec-eol"><option value="cr">CR</option><option value="lf">LF</option><option value="crlf">CRLF</option><option value="none">'+t("无","None")+'</option></select></label>';
        $("eol").value=page==="power"?"crlf":"cr";
        hooks.submit=line=>run(async()=>{
            const ending=endings[$("eol").value];
            if(!line && !ending)return;
            log("\n› "+line+"\n");
            await serial.send(line,ending);
            info(usage);
        });
    }
    $("form").onsubmit=e=>{e.preventDefault();if(!$("send").disabled)hooks.submit(command.value)};
    function action(name,fn) {
        const b=document.createElement("button");b.type="button";b.textContent=name;b.onclick=fn;$("keys").append(b);
    }
    action(t("清屏","Clear"),()=>{out="";log("")});
    action(t("存日志","Save log"),()=>{
        const a=document.createElement("a");a.download=(page || "demo")+"-serial.log";
        a.href=URL.createObjectURL(new Blob([out],{type:"text/plain;charset=utf-8"}));a.click();
        setTimeout(()=>URL.revokeObjectURL(a.href),10000);
    });

    reset=mountResetControls({toolbar:$("keys"),serial,run,info,log,refresh,
        invalidate:()=>hooks.onReset?.(),
        manualHint:measure && t("等待 SFBL。请长按 KEY1 约 10 秒后松开。外接串口未接 RTS 时需手动复位。取消勾选可停止等待。",
            "Waiting for SFBL. Hold KEY1 for about 10 seconds, then release. Use the button if RTS is not wired. Clear BOOT to cancel.")});
    if (tabs) {
        // Keep the same controls accessible from either pane on narrow screens.
        const compact=window.matchMedia("(max-width:860px)");
        const placeControls=()=>$(compact.matches?"tabs":"keys").append(reset.group);
        compact.addEventListener("change",placeControls);
        placeControls();
    }
    window.addEventListener("pagehide",()=>{if(serial.port)disconnect()});
    refresh();
    return {show,fill(line){
        if(busy())return;
        command.value=line;
        command.focus({preventScroll:true});
        info(t("已填入指令，核对后点击发送。","Command ready. Review it before sending."));
    }};
}
