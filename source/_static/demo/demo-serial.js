// The flasher and terminal share a page. Reserve before opening the browser picker.
export let portOwner = null;
export function claimPort(owner) {
    if (portOwner) return false;
    portOwner = owner;
    window.dispatchEvent(new Event("demo-port-change"));
    return true;
}
export function releasePort(owner) {
    if (portOwner !== owner) return;
    portOwner = null;
    window.dispatchEvent(new Event("demo-port-change"));
}

// A single reader owns the serial stream. Text and binary consumers never race.
export class DemoSerial {
    constructor(onText, onLoss) {
        this.onText = onText;
        this.onLoss = onLoss;
        this.encoder = new TextEncoder();
    }

    async open(baudRate) {
        if (this.port) throw Error("Port already open");
        const port = await navigator.serial.requestPort();
        await port.open({baudRate, dataBits: 8, stopBits: 1, parity: "none", flowControl: "none", bufferSize: 65536});
        this.port = port;
        this.baudRate = baudRate;
        try {
            await port.setSignals({dataTerminalReady:false, requestToSend:false}).catch(()=>{});
            this.decoder = new TextDecoder();
            this.writer = port.writable.getWriter();
            this.reader = port.readable.getReader();
            this.loop = this.pump(this.reader);
        } catch (error) {
            await this.close();
            throw error;
        }
    }

    async pump(reader) {
        let loss;
        try {
            for (;;) {
                const {value,done} = await reader.read();
                if (done) break;
                if (!value?.length) continue;
                if (this.binary) this.binary.push(value);
                else this.onText(this.decoder.decode(value,{stream:true}));
            }
        } catch (e) { loss = e; }
        finally {
            reader.releaseLock();
            if (this.reader === reader) {
                this.reader = null;
                this.binary?.fail(loss || Error("Serial disconnected"));
                this.onLoss(loss);
            }
        }
    }

    write(bytes) {
        if (!this.writer) throw Error("Serial disconnected");
        return this.writer.write(bytes);
    }

    send(line, ending = "\r") {
        if (!["\r","\n","\r\n",""].includes(ending)) throw Error("Invalid line ending");
        if (/[\r\n\0]/.test(line)) throw Error("One command per line");
        return this.write(this.encoder.encode(line + ending));
    }

    async resetRts() {
        if (!this.port || !this.reader || this.pulse) throw Error("Serial unavailable");
        const port = this.port;
        this.pulse = (async()=>{
            try {
                await port.setSignals({requestToSend:true});
                await new Promise(resolve=>setTimeout(resolve,100));
            } finally {
                await port.setSignals({requestToSend:false});
            }
        })();
        try { await this.pulse; }
        finally { this.pulse=null; }
    }

    transfer(command, receive, signal) {
        return this.exchange(async io=>{
            await this.send(command);
            return receive(io);
        },signal);
    }

    // Each protocol starts with a new queue on the existing reader.
    async exchange(receive, signal) {
        signal.throwIfAborted();
        if (this.binary || !this.reader) throw Error("Serial unavailable");
        const queue = [];
        let pending, err;
        const fail = error => {
            err = error;
            if (pending) pending.reject(error);
        };
        const abort = () => fail(signal.reason || Error("Cancelled"));
        const read = ms => {
            if (err) return Promise.reject(err);
            if (queue.length) return Promise.resolve(queue.shift());
            return new Promise((resolve,reject) => {
                const timer = setTimeout(() => {
                    pending = null;
                    reject(new DOMException("Serial timeout","TimeoutError"));
                }, ms);
                pending = {
                    resolve(v){clearTimeout(timer); pending=null; resolve(v);},
                    reject(e){clearTimeout(timer); pending=null; reject(e);}
                };
            });
        };
        this.binary = {
            push(chunk) {
                if (pending) pending.resolve(chunk);
                else if (queue.length < 4096) queue.push(chunk);
                else fail(Error("Serial buffer full"));
            }, fail
        };
        signal.addEventListener("abort",abort,{once:true});
        try {
            return await receive({read, write:bytes=>this.write(bytes), signal,
                discardInput:()=>{queue.length=0;}});
        } finally {
            signal.removeEventListener("abort", abort);
            this.binary = null;
            this.decoder = new TextDecoder();
        }
    }

    async close() {
        const {reader,writer,port,loop} = this;
        this.reader = this.writer = this.port = this.loop = null;
        this.binary?.fail(Error("Serial disconnected"));
        if (reader) await reader.cancel().catch(()=>{});
        if (loop) await loop;
        if (writer) writer.releaseLock();
        if (this.pulse) await this.pulse.catch(()=>{});
        if (port) await port.close().catch(()=>{});
    }
}
