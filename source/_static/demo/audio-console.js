import {mountConsole} from "./demo-console.js";
import {receiveWav} from "./audio-receive.js";

const zh = document.documentElement.lang.startsWith("zh");
const t = (cn,en)=> zh ? cn : en;
const outputs = ["pdm_dump.wav","speaker_output.wav","aec_output.wav"];
const keys = ["version","pdm help","ls /","df","help"];

let selected="live_music.wav", syncTrack;
const openConsole=mountConsole({
    page: "audio",
    title: t("串口与录音","Serial & audio"),
    tabs: '<div class="rc-row" id="rec-tabs"><button data-pane="shell">'+t("串口","Terminal")+'</button><button data-pane="files">'+t("文件与试听","Files & playback")+'</button></div>',
    panel:
    '<div class="rc-col rc-pad"><div class="rc-row"><b>'+t("板上 WAV","Board WAVs")+'</b><button class="rc-space" id="rec-dir">'+t("刷新文件","Refresh files")+'</button>'+
    '<button id="rec-trio">'+t("接收三份","Receive all three")+'</button></div>'+
    '<div class="rc-row"><select id="rec-select" aria-label="'+t("板上文件","Board file")+'"></select><button id="rec-use">'+t("设为素材","Use as track")+'</button>'+
    '<button id="rec-get" class="rc-main">'+t("接收","Receive")+'</button></div>'+
    '<progress id="rec-progress" max="1" hidden></progress>'+
    '<div class="rc-track" id="rec-track" hidden><div class="rc-row"><select id="rec-results" aria-label="'+t("已接收的 WAV","Received WAVs")+'"></select><select id="rec-channel" aria-label="'+t("试听声道","Listen to channel")+'"></select>'+
    '<a id="rec-save" download>'+t("保存 WAV","Save WAV")+'</a></div><div id="rec-meta"></div>'+
    '<audio controls preload="metadata" id="rec-player"></audio></div>'+
    '<span class="rc-muted" id="rec-info">'+t("文件留在当前标签页。请在刷新或离开前保存。","Save received files before reloading or leaving this tab.")+'</span></div>',
    setup: setupRecorder
});

function setupRecorder({$,command,serial,run,busy,show,log,info,refresh}) {
    command.maxLength=116;
    command.value="pdm help";
    const files=$("select"), results=$("results"), channel=$("channel");
    let transferring=null, waitText, bootLog=null;
    let fileSizes = new Map(), round = 0, stage = "board", take = 0, originalURL, listenURL;
    const tracks = new Map(), dec = new TextDecoder();
    const unavailable=t("目录读取失败","Directory unavailable");
    function unknown(line) {
        const cmd=line.split(" ")[0];
        setList("",unavailable);
        return Error(cmd+t(" 指令未被当前串口识别。请取消勾选 BOOT，点 RTS 复位或按板上复位键，等到 4mic Record Example. 后再试 pdm help。若仍失败，用 version 和 help 核对固件和端口。",
            " was not recognized on this port. Clear BOOT and use RTS reset or the reset button. Wait for 4mic Record Example. and retry pdm help. If needed, check the firmware and port with version and help."));
    }
    function execute(line) {
        const job=/^pdm (?:play|rec4?|aec)\s/.test(line);
        let buf="", timer;
        return new Promise((resolve,reject)=>{
            function end(err) {
                clearTimeout(timer);
                waitText=null;
                if(err)reject(err);
                else resolve(buf);
            }
            waitText={end, feed(s){
                buf=(buf+s).slice(-50000);
                if (/command not found/i.test(buf)) end(unknown(line));
                else if (/hard fault|assertion failed|pdm: (FAILED|busy)/i.test(buf)) end(Error(t("执行失败，请检查日志。","Command failed. Check the log.")));
                else if(job?/pdm: done/.test(buf):/msh (?:\/)?>/.test(buf))end();
            }};
            timer=setTimeout(()=>end(Error(t("等待超时，请查看日志及串口设置。","Timeout. Check the log and port settings."))),job?120000:6000);
            log("\n› "+line+"\n");
            serial.send(line).catch(end);
        });
    }
    function pick(name) {
        if (!selectable(name))return;
        window.dispatchEvent(new CustomEvent("audio-track",{detail:{name}}));
        info(t("当前播放素材 · ","Current playback track · ")+name);
    }
    syncTrack=name=>{
        if(fileSizes.has(name))files.value=name;
        if(/^pdm play \S+/.test(command.value)&&!busy())command.value=command.value.replace(/^(pdm play )\S+/,(_,start)=>start+name);
    };
    function setList(text, empty=t("尚未读取目录","Directory not read yet")) {
        fileSizes.clear();
        files.replaceChildren();
        for (const line of text.split("\n")){
            const m=line.trim().match(/^(\S+\.wav)\s+(\d+)$/i);
            if (!m||!selectable(m[1])||Number(m[2])<44)continue;
            fileSizes.set(m[1],Number(m[2]));
            files.add(new Option(m[1]+" · "+m[2]+" B",m[1]));
        }
        const source=[...fileSizes.keys()].find(k=>!outputs.includes(k.toLowerCase()));
        if (source && !fileSizes.has(selected))pick(source);
        if (fileSizes.has(selected))files.value=selected;
        if (!files.length)files.add(new Option(empty,""));
        refresh();
    }
    async function directory(line="ls /") {
        setList("",t("正在读取目录…","Reading directory…"));
        try {
            const s=await execute(line);
            if (!/^\s*Directory\s+\/\s*:/im.test(s)) {
                throw Error(t("没有收到根目录清单。请用 ls / 查看根目录，或用 df 检查挂载状态。","No root listing received. Try ls / for the root directory or df to check the mount."));
            }
            setList(s,t("根目录没有可用 WAV","No usable WAV in root"));
        } catch (error) {
            setList("",unavailable);
            throw error;
        }
        info(t("板上 WAV 数量 · ","Board WAVs · ")+fileSizes.size+(fileSizes.has(selected)?t("　当前素材 · ","   Track · ")+selected:""));
    }
    function chunkInfo(data) {
        const view=new DataView(data.buffer,data.byteOffset,data.byteLength);
        const u16=p=>view.getUint16(p,true),u32=p=>view.getUint32(p,true);
        let fmt, samples, length;
        for(let i=12;i+8<=data.length;){
            const key=dec.decode(data.subarray(i,i+4)), n=u32(i+4);
            if(i+8+n>data.length)break;
            if(key==="fmt " && n>=16)fmt={channels:u16(i+10), rate:u32(i+12), type:u16(i+8), bits:u16(i+22)};
            if(key==="data"){samples=i+8;length=n;break}
            i+=8+n+(n%2);
        }
        if(!fmt || !length || fmt.type!==1 || fmt.bits!==16 || !fmt.rate || fmt.channels<1 || fmt.channels>4 || length%(fmt.channels*2))return null;
        return {...fmt,samples,count:length/(fmt.channels*2)};
    }
    function mono(data,fmt,ch) {
        const {samples,count,channels,rate}=fmt;
        const bytes=new Uint8Array(44+count*2), view=new DataView(bytes.buffer);
        function text(at,s){bytes.set(new TextEncoder().encode(s),at)}
        function put(at,n){view.setUint32(at,n,true)}
        text(0,"RIFF");put(4,bytes.length-8);text(8,"WAVEfmt ");put(16,16);put(20,65537);
        put(24,rate);put(28,rate*2);put(32,1048578);text(36,"data");put(40,count*2);
        for(let i=0;i<count;i++){
            const offset=samples+2*(i*channels+ch);
            bytes[44+2*i]=data[offset];bytes[45+2*i]=data[offset+1];
        }
        return bytes;
    }
    const wavUrl=data=>URL.createObjectURL(new Blob([data],{type:"audio/wav"}));
    function listen(reset) {
        const record=tracks.get(results.value);
        const {bytes,fmt}=record;
        const player=$("player");
        player.pause();
        if (reset){
            if(originalURL)URL.revokeObjectURL(originalURL);
            originalURL=wavUrl(bytes);
            $("save").href=originalURL;
            $("save").download=record.file;
            channel.replaceChildren();
            if(fmt)for(let i=0;i<fmt.channels;i++)channel.add(new Option("CH "+(i+1),String(i)));
            channel.hidden=!fmt||fmt.channels===1;
            $("meta").textContent=bytes.length+" B"+(fmt?" · "+fmt.rate+" Hz · "+fmt.channels+" ch · "+(fmt.count/fmt.rate).toFixed(2)+" s":"");
        }
        if(listenURL)URL.revokeObjectURL(listenURL);
        listenURL=fmt && fmt.channels>1 ? wavUrl(mono(bytes,fmt,Number(channel.value))) : "";
        player.src=listenURL||originalURL;
        $("track").hidden=false;
    }
    results.onchange=()=>listen(true);
    channel.onchange=()=>listen(false);
    async function receive(name) {
        const control=new AbortController();
        transferring=control;
        const line="pdm export "+name;
        log("\n› "+line+"\n");
        $("progress").value=0;$("progress").hidden=false;
        info(t("接收中 · ","Receiving · ")+name);
        try {
            const {bytes,tail}=await serial.transfer(line,io=>receiveWav({...io,name,progress(n,total){
                $("progress").value=total?n/total:0;
            }}),control.signal);
            if (tail)log(tail+"\n");
            if (fileSizes.has(name) && bytes.length!==fileSizes.get(name))throw Error(t("文件大小已变化，请刷新文件后重试。","File size changed. Refresh the list and retry."));
            const id=String(++take);
            const tag=(stage==="offline"&&name!=="aec_output.wav")?"input":stage;
            const file=[String(round).padStart(2,"0"),tag,id,name].join("-");
            tracks.set(id,{bytes,fmt:chunkInfo(bytes),file});
            results.add(new Option("#"+id+" · "+tag+" · "+name,id));
            results.value=id;listen(true);
            info(t("已接收 · ","Received · ")+name+" · "+bytes.length+" B");
        } finally {transferring=null}
    }
    function exportFiles(names) {
        show("files");
        return run(async()=>{
            for(const name of names)await receive(name);
            info(t("已接收 "+names.length+" 份。切换结果试听或保存原始 WAV。",names.length+" received. Select a recording to listen or save the original WAV."));
        });
    }
    $("get").onclick=()=>exportFiles([files.value]);
    $("trio").onclick=()=>exportFiles(outputs);
    $("use").onclick=()=>pick(files.value);
    $("dir").onclick=()=>run(directory);
    const overwrite = t("操作将覆盖板上同名文件，请先保存需要保留的录音。继续执行？","This replaces files on the board. Save any recordings you need first. Continue?");
    function submit(input) {
        const line=input.trim().replace(/\s+/g," ");
        const [first,op,a,b,...extra]=line.split(" ");
        if(!keys.includes(line) && !["pdm","ls","pwd"].includes(line)){
            const good=first==="pdm" && !extra.length && (
                (op==="rec" && /^[1-9]\d{0,3}$/.test(a) && /^(1|2)$/.test(b)) ||
                (op==="rec4" && /^[1-9]\d{0,3}$/.test(a) && b===undefined) ||
                (op==="play" && selectable(a) && (!b||/^[0124]$/.test(b))) ||
                (op==="aec" && selectable(a) && selectable(b)) ||
                (op==="export" && selectable(a) && b===undefined));
            if(!good)return info(t("网页未发送。请使用上方快捷指令、ls、pwd 或教程中的单条 pdm 指令。","Not sent. Use a shortcut, ls, pwd or one pdm command from this guide."),true);
        }
        if(op==="export")return exportFiles([a]);
        if(line==="ls /" || line==="ls")return run(()=>directory(line));
        const writes=op==="rec"||op==="rec4"||op==="aec"||(op==="play"&&Number(b)>0);
        if(writes&&!confirm(line+"\n\n"+overwrite))return;
        return run(async()=>{
            info(t("等待开发板完成…","Waiting for the board…"));
            if(writes)setList("");
            const reply=await execute(line);
            if (line==="pdm help") {
                const matches=["rec4","play","export","aec"].every(op=>new RegExp("\\b"+op+"\\b","i").test(reply));
                return info(matches ? t("已确认录音卡命令。点“刷新文件”读取板上目录。","Recorder commands confirmed. Refresh files to list the board directory.")
                    : t("未收到完整的录音卡帮助。请核对启动日志、串口和固件。","Incomplete recorder help. Check the boot log, port and firmware."), !matches);
            }
            if(writes) {
                if(op==="aec")stage="offline";
                else {round++;stage=op==="play"?"live":"mic"}
                await new Promise(resolve=>setTimeout(resolve,220));
                if(serial.reader)await directory();
            } else info(t("执行完成","Done"));
        });
    }
    for(const key of keys){
        const b=document.createElement("button");b.type="button";b.dataset.run=key;b.textContent=key;
        b.onclick=()=>submit(key); $("keys").append(b);
    }
    $("player").volume=.35;
    setList("");
    return {
        submit,
        hint: t("烧录后先释放串口。连接后点击 ls / 读取板上文件。","Release the flasher port. Connect, then click ls / to list files."),
        connected: t("串口已连接。烧录后请取消勾选 BOOT，点 RTS 复位，看到 4mic Record Example. 后点 pdm help 确认录音卡已启动。","Port open. After flashing, clear BOOT and click RTS reset. Wait for 4mic Record Example. and check pdm help."),
        onText(text) {
            waitText?.feed(text);
            if(bootLog===null)return;
            bootLog=(bootLog+text).slice(-8192);
            if(bootLog.includes("4mic Record Example.")){
                bootLog=null;
                info(t("录音卡已启动。点 pdm help 或刷新文件。","Recorder started. Try pdm help or refresh files."));
            }
        },
        onIdle: ()=>{$("progress").hidden=true;},
        onReset(){
            bootLog="";
            stage="board";
            setList("");
        },
        onDisconnect(){
            bootLog=null;
            transferring?.abort();
            waitText?.end(Error(t("串口已关闭","Port closed")));
            setList("");
            stage="board";
        },
        update(locked){
            $("dir").disabled=locked;
            for (const el of [files,$("get"),$("use")]) el.disabled=locked || !files.value;
            $("trio").disabled=locked || !outputs.every(k=>fileSizes.has(k));
        }
    };
}

function selectable(name) {
    return typeof name==="string" && !name.startsWith(".") && !/[:*?~]/.test(name) && /^[^\s/\\;|&<>`$'"\x00-\x1f]+\.wav$/iu.test(name) && new TextEncoder().encode(name).length<=80;
}
// The local image inspector can select a track before the terminal is opened.
window.addEventListener("audio-track",ev=>{
    const name=ev.detail?.name;
    if(!selectable(name))return;
    selected=name;
    syncTrack?.(name);
});
window.addEventListener("audio-command",e=>{if(typeof e.detail?.command==="string")openConsole("shell",e.detail.command)});
for (const pre of document.querySelectorAll("article pre")){
    const lines=pre.textContent.trim().split(/\r?\n/);
    if(!lines.every(s=>keys.includes(s)||s.startsWith("pdm "))) continue;
    const div=document.createElement("div");
    for(const s of lines){
        const b=document.createElement("button");b.type="button";b.className="rec-pick";
        b.textContent=lines.length===1?t("填入串口","Use in console"):s;
        b.onclick=()=>openConsole("shell",s.replace("live_music.wav",()=>selected));
        div.append(b);
    }
    (pre.closest("div[class^=highlight-]")||pre).after(div);
}
for(const heading of document.querySelectorAll("article h2")){
    const number=heading.textContent.trim().match(/^([35])\./)?.[1];
    if (!number)continue;
    const b=document.createElement("button");
    b.type="button";b.className="rec-pick";
    b.textContent=number==="5"?t("打开文件与试听","Open files & playback"):t("打开串口与录音","Open serial & audio");
    b.onclick=()=>openConsole(number==="5"?"files":"shell");
    heading.after(b);
}
