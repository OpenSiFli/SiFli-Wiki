// Decompression runs in a disposable worker. Only firmware images and manifests leave it.
export function unpack(data, signal) {
    signal.throwIfAborted();
    return new Promise((resolve, reject) => {
        const worker = new Worker(new URL("./archive-worker.js", import.meta.url), {type: "module"});
        const abort = () => finish(signal.reason);
        const timer = setTimeout(() => finish(new Error("Archive timeout")), 60000);
        function finish(error, files) {
            clearTimeout(timer);
            signal.removeEventListener("abort", abort);
            worker.terminate();
            if (error) reject(error);
            else resolve(files);
        }
        signal.addEventListener("abort", abort, {once: true});
        worker.onerror = event => finish(new Error(event.message || "Archive worker failed"));
        worker.onmessage = ({data}) => finish(data.error && new Error(data.error), data.files);
        worker.postMessage(data, [data.buffer]);
    });
}
