import SevenZip from "./vendor/7z/7zz.es6.js";
import {configNames} from "./manifests.js";

self.onmessage = async ({data}) => {
    try {
        const listing = [];
        const zip = await SevenZip({print: line => listing.push(line), printErr: () => {}});
        const format = data[0] === 0x37 && data[1] === 0x7a ? "7z" : "zip";
        const args = ["-t" + format, "-bsp0", "-p-", "-r", "-ssc-", "package", "*.bin", "ImgBurn.log", ...configNames];
        zip.FS.writeFile("package", data);
        if (zip.callMain(["l", "-ba", "-slt", ...args])) throw new Error("Cannot read ZIP / 7z");
        let size = 0;
        const names = new Set();
        for (const line of listing) {
            if (line.startsWith("Size = ")) {
                size += Number(line.slice(7));
                if (!Number.isSafeInteger(size) || size > 128 * 1024 * 1024) throw new Error("Archive exceeds 128 MiB");
            }
            if (/^(Symbolic Link|Hard Link) = |^Encrypted = \+/.test(line)) throw new Error("Unsupported archive entry");
            if (!line.startsWith("Path = ")) continue;
            const name = line.slice(7).replaceAll("\\", "/").toLowerCase();
            if (name.startsWith("/") || name.includes(":") || name.split("/").includes("..") || names.has(name)) {
                throw new Error("Invalid or duplicate archive path");
            }
            names.add(name);
            if (names.size > 4096) throw new Error("Too many archive entries");
        }
        if (!names.size || zip.callMain(["x", "-oimages", "-y", ...args])) throw new Error("Cannot extract ZIP / 7z");
        const files = [];
        function collect(dir) {
            for (const name of zip.FS.readdir(dir)) {
                if (name === "." || name === "..") continue;
                const path = dir + "/" + name;
                const mode = zip.FS.lstat(path).mode;
                if (zip.FS.isDir(mode)) collect(path);
                else if (zip.FS.isFile(mode)) files.push(new File([zip.FS.readFile(path)], path.slice("images/".length)));
                else throw new Error("Unsupported archive entry");
            }
        }
        collect("images");
        self.postMessage({files});
    } catch (error) {
        self.postMessage({error: error.message || "Invalid ZIP / 7z"});
    }
};
