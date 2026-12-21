// Browser-only SF32LB57-DevKit-ACC file image viewer and builder.
import {unpack} from "./archive.js";

const sector = 4096, diskBytes = 1024 * sector, firstData = 6 * sector;
const wavName = "live_music.wav";
const programs = [
    ["ftab/ftab.bin", 0x14000000, "ee82c894e2bafa44560f17bfc521a97190f1f1124745849701c2dcb3a36b4a08"],
    ["bootloader/bootloader.bin", 0x14010000, "d416a57956fd053bc1a459e6f8bfdbd961a68716ffd0226009bc335a61279368"],
    ["main.bin", 0x14020000, "e7a2637c0304bf358fd75b6e1e5fcc7f63e7d1dd354f8102b41559757923844a"],
    ["acpu/acpu.bin", 0x14720000, "383a3a5d40f185a324e7ad91e0dd7e208dc5eedf49acdb00be82d4b8f15099b8"],
];
const paths = [...programs, ["fs_root.bin", 0x148E0000]];
const lfnFields = [1,3,5,7,9,14,16,18,20,22,24,28,30];
const text = new TextEncoder();
const ascii = data => String.fromCharCode(...data);
const bytesOf = async file => new Uint8Array(await file.arrayBuffer());
const view = bytes => new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

function shortChecksum(bytes) {
    let result = 0;
    for (const c of bytes) result = (((result & 1) << 7) + (result >> 1) + c) & 255;
    return result;
}

// This SDK formats one FAT12 table, 512 root slots and 1,018 single-sector clusters.
function readRoot(bytes) {
    const disk = view(bytes);
    const u16 = pos => disk.getUint16(pos, true);
    if (bytes.length !== diskBytes || u16(510) !== 0xaa55 || u16(11) !== sector ||
        bytes[13] !== 1 || u16(14) !== 1 || bytes[16] !== 1 || u16(17) !== 512 ||
        u16(19) !== 1024 || u16(22) !== 1 || bytes[21] !== 0xf8 ||
        bytes[sector] !== 0xf8 || u16(sector+1) !== 0xffff) throw Error("layout");

    const files = [], used = new Set();
    let fragments, expected = 0, checksum;
    for (let pos = 2*sector; pos < firstData; pos += 32) {
        const seq = bytes[pos], attr = bytes[pos+11];
        if (!seq) break;
        if (seq === 0xe5) { fragments = null; continue; }
        if (attr === 15) {
            const index = seq & 0x3f;
            if (seq & 64) {
                fragments = [];
                expected = index;
                checksum = bytes[pos+13];
            }
            if (!fragments || index < 1 || index > 20 || index !== expected ||
                bytes[pos+13] !== checksum) throw Error("layout");
            fragments.unshift(String.fromCharCode(...lfnFields.map(k => u16(pos+k))));
            expected--;
            continue;
        }
        const short = bytes.subarray(pos,pos+11);
        if (fragments && (expected || checksum !== shortChecksum(short))) throw Error("layout");
        const component=(name,flag)=>bytes[pos+12]&flag ? name.toLowerCase() : name;
        const ext = component(ascii(short.subarray(8)).trim(),16);
        const name = fragments ? fragments.join("").split(/[\0\uffff]/)[0] :
            component(ascii(short.subarray(0,8)).trim(),8) + (ext ? "."+ext : "");
        fragments = null;
        if (attr & 0x18) continue; // Skip volume label and directories. The demo uses root paths.
        if (!name || /[\\/\x00-\x1f]/.test(name)) throw Error("layout");
        const size = disk.getUint32(pos+28,true);
        if (size > diskBytes-firstData) throw Error("layout");
        let cluster = u16(pos+26);
        const parts = [];
        for (let offset=0; offset < size; offset += sector) {
            if (cluster < 2 || cluster > 1019 || used.has(cluster)) throw Error("layout");
            used.add(cluster);
            const start = firstData+(cluster-2)*sector;
            parts.push(bytes.subarray(start,start+Math.min(sector,size-offset)));
            const pair = u16(sector+Math.floor(cluster*1.5));
            cluster = cluster & 1 ? pair >> 4 : pair & 4095;
        }
        if (size && cluster < 0xff8) throw Error("layout");
        files.push(new File(parts,name,{type:/\.wav$/i.test(name) ? "audio/wav" : "application/octet-stream"}));
    }
    return files;
}

function waveInfo(bytes) {
    const v = view(bytes);
    const u16 = k => v.getUint16(k,true);
    const u32 = k => v.getUint32(k,true);
    const tag = k => ascii(bytes.subarray(k,k+4));
    if (bytes.length<44 || tag(0)!=="RIFF" || tag(8)!=="WAVE" || u32(4)+8 > bytes.length) return;
    const end = u32(4)+8;
    let channels, rate;
    for (let pos=12; pos+8<=end;) {
        const size=u32(pos+4), id=tag(pos);
        pos+=8;
        if (size>end-pos) return;
        if (id==="fmt ") {
            if (size<16 || u16(pos)!==1 || u16(pos+14)!==16) return;
            channels=u16(pos+2);
            rate=u32(pos+4);
            if (channels<1 || channels>4 || rate<8000 || rate>48000 ||
                u16(pos+12)!==channels*2 || u32(pos+8)!==rate*channels*2) return;
        } else if (id==="data") {
            if (!channels || !size || size % (channels*2)) return;
            return {channels,rate,seconds:size/(rate*channels*2)};
        }
        pos+=size+(size&1);
    }
}

function createImage(template, wav) {
    const bytes = new Uint8Array(diskBytes), disk = view(bytes);
    // Use just the boot sector. Never carry over any user data or allocation records.
    bytes.set(template.subarray(0,512));
    bytes.set([0xf8,0xff,0xff],sector);
    const last = 1 + Math.ceil(wav.length/sector);
    for(let n=2;n<=last;n++) {
        const next = n===last ? 0xfff : n+1;
        const pos = sector + Math.floor(n*1.5);
        disk.setUint16(pos,disk.getUint16(pos,true) | (n&1 ? next<<4 : next),true);
    }
    const alias = text.encode("LIVE_M~1WAV");
    const checksum = shortChecksum(alias);
    const chars = [...wavName].map(c => c.charCodeAt(0)).concat(0);
    let pos=sector*2;
    for(const part of [2,1]) {
        bytes[pos]=part===2 ? 0x42 : 1;
        bytes[pos+11]=15;
        bytes[pos+13]=checksum;
        lfnFields.forEach((slot,i)=>disk.setUint16(pos+slot,chars[(part-1)*13+i]??0xffff,true));
        pos+=32;
    }
    bytes.set(alias,pos);
    bytes[pos+11]=32;
    disk.setUint16(pos+16,0x4a21,true);
    disk.setUint16(pos+24,0x4a21,true);
    disk.setUint16(pos+26,2,true);
    disk.setUint32(pos+28,wav.length,true);
    bytes.set(wav,firstData);
    return bytes;
}

// Keep the original four program images and manifest. Refuse to repack other builds.
async function verifyTemplate(files, root) {
    const get = name => files.find(file => file.name.replaceAll("\\","/")===root+name);
    const manifest = get("sftool_param.json");
    if (!manifest || manifest.size>65536 || !globalThis.crypto?.subtle) return;
    const config = JSON.parse(await manifest.text());
    const entries = config.write_flash?.files;
    if (config.chip!=="SF32LB57" || config.memory!=="NOR" || config.write_flash.verify!==true ||
        entries?.length!==paths.length || !paths.every(([name,addr])=>entries.some(entry=>
            entry.path.replaceAll("\\","/")===name && Number(entry.address)===addr))) return;
    const parts = [["sftool_param.json",await bytesOf(manifest)]];
    for(const [name,,hash] of programs) {
        const data=await bytesOf(get(name));
        const digest=await crypto.subtle.digest("SHA-256",data);
        if(Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,"0")).join("")!==hash) return;
        parts.push([name,data]);
    }
    return parts;
}

// Only six small, fixed paths. ZIP method 0 avoids a second compression runtime.
function storedZip(parts) {
    const chunks=[], directory=[];
    let offset=0, size=0;
    const table=Uint32Array.from({length:256},(_,v)=>{
        for (let i=0;i<8;i++) v=(v>>>1)^((v&1)?0xedb88320:0);
        return v;
    });
    for (const [path,data] of parts) {
        const name=text.encode(path);
        let crc=0xffffffff;
        for (const value of data) crc=(crc>>>8)^table[(crc^value)&255];
        const local=new Uint8Array(30), file=view(local);
        file.setUint32(0,0x04034b50,true);
        file.setUint16(4,20,true);
        file.setUint16(12,0x4a21,true);
        file.setUint32(14,~crc,true);
        file.setUint32(18,data.length,true);
        file.setUint32(22,data.length,true);
        file.setUint16(26,name.length,true);
        const central=new Uint8Array(46), item=view(central);
        item.setUint32(0,0x02014b50,true);
        item.setUint16(4,20,true);
        central.set(local.subarray(4),6);
        item.setUint32(42,offset,true);
        chunks.push(local,name,data);
        directory.push(central,name);
        offset+=local.length + name.length + data.length;
        size+=central.length+name.length;
    }
    const end=new Uint8Array(22), footer=view(end);
    footer.setUint32(0,0x06054b50,true);
    footer.setUint16(8,parts.length,true);
    footer.setUint16(10,parts.length,true);
    footer.setUint32(12,size,true);
    footer.setUint32(16,offset,true);
    return new Blob([...chunks,...directory,end],{type:"application/zip"});
}

function mount(root) {
    if (root.dataset.fsReady) return;
    root.dataset.fsReady="true";
    const english=/^en/i.test(root.lang || document.documentElement.lang);
    const t=(zh,en)=>english ? en : zh;
    const get=key=>root.querySelector(".afs-"+key);
    root.innerHTML = '<details><summary>'+t("查看与制作文件系统镜像","Inspect or build a filesystem image")+'</summary>'+
        '<div class="afs-body"><p>'+t("选择 ACC 的 fs_root.bin 或含它的初始化 ZIP，查看镜像根目录。文件在本机处理。要查看板上当前录音，请使用串口面板。","Open an ACC fs_root.bin or a starter ZIP containing it to inspect the root folder. Files stay on this device. For current board recordings use the serial panel.")+'</p>'+
        '<div class="afs-line"><button class="afs-open" type="button">'+t("选择镜像或 ZIP","Choose image or ZIP")+'</button>'+
        '<input class="afs-input" type="file" accept=".zip,.bin" hidden><span class="afs-state" role="status"></span></div>'+
        '<div class="afs-list"></div><div class="afs-player" hidden><strong></strong><audio preload="metadata" controls></audio></div>'+
        '<div class="afs-editor" hidden><strong>'+t("制作自己的试音文件系统","Build a custom test image")+'</strong>'+
        '<p>'+t("选一段 15 秒以内的 PCM16 WAV（单声道或双声道，8–48 kHz），为四麦录放预留空间。新镜像只保留这一段音频，命名为 live_music.wav。","Choose a PCM16 WAV up to 15 seconds (mono or stereo, 8–48 kHz) to leave room for four-mic recording. The new image contains only this track, named live_music.wav.")+'</p>'+
        '<div class="afs-line"><button class="afs-pick" type="button">'+t("选择 WAV","Choose WAV")+'</button>'+
        '<input class="afs-wav" type="file" accept=".wav" hidden><span class="afs-chosen" role="status"></span></div>'+
        '<p class="afs-help"></p><div class="afs-actions" hidden>'+
        '<p class="afs-warning">'+t("保存仅在电脑上生成文件。烧录将覆盖 0x148E0000 起的 4 MiB 文件系统，请先备份板上文件。","Saving creates a local file. Flashing overwrites the 4 MiB filesystem at 0x148E0000. Back up the board first.")+'</p>'+
        '<div class="afs-line"><button class="afs-zip" type="button">'+t("保存初始化 ZIP","Save starter ZIP")+'</button>'+
        '<button class="afs-bin" type="button">'+t("保存 fs_root.bin","Save fs_root.bin")+'</button></div></div></div>'+
        '<div class="afs-message" role="status"></div></div></details>';

    let template, image, pack, audioURL;
    const audio=root.querySelector("audio");
    const rowButton=(label,callback)=>{
        const b=document.createElement("button");
        b.type="button"; b.textContent=label; b.onclick=callback;
        return b;
    };
    function save(blob,name) {
        const a=document.createElement("a");
        a.download=name; a.href=URL.createObjectURL(blob);
        a.click();
        setTimeout(()=>URL.revokeObjectURL(a.href),60000);
    }
    function stop() {
        audio.pause();
        if (audioURL) {
            audio.removeAttribute("src");
            audio.load();
            URL.revokeObjectURL(audioURL);
            audioURL=null;
        }
        get("player").hidden=true;
    }
    function listen(file) {
        stop();
        get("message").textContent="";
        get("player").hidden=false;
        get("player").querySelector("strong").textContent=file.name;
        audioURL=URL.createObjectURL(file);
        audio.src=audioURL;
        audio.play().catch(err=>{
            if (err.name!=="AbortError") get("message").textContent=t("浏览器无法播放此文件，请保存原件后检查。","The browser cannot play this file. Save the original to inspect it.");
        });
    }
    function addRow(file,info) {
        const entry=document.createElement("div"), name=document.createElement("strong"), meta=document.createElement("span");
        name.textContent=file.name;
        const details=document.createElement("div");
        details.append(name,meta);
        meta.textContent=file.size.toLocaleString(english?"en":"zh")+" B";
        if (info) meta.textContent+=" · "+info.seconds.toFixed(2)+" s · "+info.rate+" Hz · "+info.channels+t(" 声道"," ch");
        entry.append(details);
        if(info) entry.append(rowButton(t("试听","Listen"),()=>listen(file)));
        entry.append(rowButton(t("保存原件","Save original"),()=>save(file,file.name)));
        if (info && /^[a-z0-9_-][a-z0-9_.-]{0,121}\.wav$/i.test(file.name) &&
            !/^(pdm_dump|speaker_output|aec_output)\.wav$/i.test(file.name)) {
            entry.append(rowButton(t("用于本页示例","Use in examples"),()=>{
                window.dispatchEvent(new CustomEvent("audio-track",{detail:{name:file.name}}));
                get("message").textContent=t("已选择 "+file.name+"。请在板上执行 ls / 确认同名文件存在。","Selected "+file.name+". Run ls / to check that this file is on the board.");
            }));
        }
        get("list").append(entry);
    }
    const busy=on=>{
        get("open").disabled=on;
        get("pick").disabled=on;
        root.setAttribute("aria-busy",String(on));
    };
    get("open").onclick=()=>get("input").click();
    get("pick").onclick=()=>get("wav").click();
    get("input").onchange=async event=>{
        const file=event.target.files[0]; event.target.value="";
        if(!file) return;
        busy(true); stop();
        get("list").replaceChildren();
        get("editor").hidden=true;
        get("actions").hidden=true;
        get("message").textContent=get("chosen").textContent="";
        get("state").textContent=t("正在检查…","Checking…");
        template=pack=image=null;
        try {
            if(file.size>128*1024*1024) throw Error("size");
            let disk=file;
            if (/\.zip$/i.test(file.name)) {
                const archive=await unpack(await bytesOf(file),new AbortController().signal);
                const candidates=archive.filter(f=>/(^|[\\/])fs_root\.bin$/i.test(f.name));
                if(candidates.length!==1) throw Error("missing");
                disk=candidates[0];
                pack=await verifyTemplate(archive,disk.name.replaceAll("\\","/").slice(0,-"fs_root.bin".length)).catch(()=>null);
            }
            template=await bytesOf(disk);
            const files=readRoot(template);
            get("state").textContent=file.name+" · FAT12 · 4 MiB · "+files.length+t(" 个文件",files.length===1?" file":" files");
            for(const f of files) addRow(f,/\.wav$/i.test(f.name)?waveInfo(await bytesOf(f)):null);
            get("editor").hidden=false;
            get("zip").hidden=!pack;
            get("help").textContent=pack ?
                t("四个程序镜像校验通过。可将新 ZIP 导入网页的「自编译固件烧录」。","All four program images match. Open the new ZIP in Flash local firmware.") :
                t("当前可保存 BIN。要生成网页烧录 ZIP，请先打开本页配套的初始化 ZIP。","You can save a BIN. To build a flashable ZIP, first open the matching starter ZIP from this guide.");
        } catch(err) {
            get("state").textContent=err.message==="missing" ?
                t("请选含一份 fs_root.bin 的初始化 ZIP。","Choose a starter ZIP containing one fs_root.bin.") :
                t("无法读取。请使用 ACC 的 4 MiB FAT12 镜像或对应初始化 ZIP（最大 128 MiB）。","Cannot read file. Choose an ACC 4 MiB FAT12 image or its starter ZIP (up to 128 MiB).");
        } finally {busy(false);}
    };
    get("wav").onchange=async event=>{
        const file=event.target.files[0]; event.target.value="";
        if(!file) return;
        busy(true);
        get("actions").hidden=true;
        get("message").textContent="";
        image=null;
        try {
            if(file.size > diskBytes-firstData) throw Error("limit");
            const raw=await bytesOf(file), info=waveInfo(raw);
            if(!info || info.channels>2 || info.seconds>15) throw Error("format");
            const n=Math.ceil(info.seconds*16000);
            const needed=[raw.length,(n+16000)*8+44,(n+1600)*2+44,(n+1600)*2+44]
                .reduce((sum,b)=>sum+Math.ceil(b/sector),3);
            if(needed>1018) throw Error("limit");
            const result=createImage(template,raw), list=readRoot(result);
            if(list.length!==1 || list[0].name!==wavName || list[0].size!==raw.length ||
                !(await bytesOf(list[0])).every((b,i)=>b===raw[i])) throw Error("encode");
            image=result;
            get("chosen").textContent=file.name+" · "+info.seconds.toFixed(2)+" s → "+wavName;
            get("actions").hidden=false;
        } catch(err) {
            get("chosen").textContent=err.message==="limit" ?
                t("剩余录音空间不足，请改用更短的文件或降低采样率。","Not enough space for recording. Choose a shorter file or a lower sample rate.") :
                t("制作失败。请用 15 秒以内、8–48 kHz、单声道或双声道的 PCM16 WAV。","Choose a PCM16 WAV up to 15 seconds, mono or stereo, 8–48 kHz.");
        } finally {busy(false);}
    };
    get("zip").onclick=()=>{
        if (pack && image) save(storedZip([...pack,["fs_root.bin",image]]),"audio-recorder-custom.zip");
    };
    get("bin").onclick=()=>{
        if (image) save(new Blob([image],{type:"application/octet-stream"}),"fs_root.bin");
    };
    root.querySelector("details").addEventListener("toggle",e=>{if(!e.target.open)stop();});
}
document.querySelectorAll("[data-audio-fs]").forEach(mount);

