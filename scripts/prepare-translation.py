"""Rebuild the vendored language pack from Mozilla's public release if needed.

Sources and redistribution terms are in docs/assets/bergamot-0.6/NOTICE.md.
The pack is versioned separately from the reader. Never download paper data here.
"""
from concurrent.futures import ThreadPoolExecutor
import gzip
from hashlib import sha256
import json
from pathlib import Path
from time import sleep
from urllib.request import urlopen

ROOT = Path(__file__).resolve().parents[1] / "docs/assets/bergamot-0.6"
DEST = ROOT / "en-zh-v1"
REGISTRY = ("https://storage.googleapis.com/moz-fx-translations-data--303e-prod-translations-data/"
            "models/en-zh/llmaat_finetune10M_qe8_f2_ByQcSxGXQRqGi-UTxYE43g/exported/")
WASM = ("https://firefox-settings-attachments.cdn.mozilla.net/main-workspace/"
        "translations-wasm/05082c31-aee8-4249-9e01-c1865afd7520.wasm")
# Pin the uncompressed bytes, independent of gzip timestamps and headers.
ASSETS = {
    "engine": (WASM, "a3a89d9ad0a4ed8f27bf3e403701b23f5709816f6376438503f2fa5b0182c2dc"),
    "model": (REGISTRY + "model.enzh.intgemm.alphas.bin.gz", "4e5accc141373565ddc8fa1565bceaa8d0c3482a82cab8131c719ebcc6c2157c"),
    "lex": (REGISTRY + "lex.50.50.enzh.s2t.bin.gz", "8575d8daa10e2dbff316dcdf8e1ce475357bcc2c92bdc63b736a2d5add22f681"),
    "src": (REGISTRY + "srcvocab.enzh.spm.gz", "bd9b65504acc6d9726dd281f7defc2adb7c2c22d0688fe2f84697de25197c8c5"),
    "trg": (REGISTRY + "trgvocab.enzh.spm.gz", "aded6993c36e440284d11cec3f6b8aef9c0e43188a772d80be342a713adf223d"),
}


def prepare(key):
    url, digest = ASSETS[key]
    sources = sorted(DEST.glob(key + "-*.bin")) if key == "model" else [DEST / (key + ".bin")]
    for attempt in range(3):
        try:
            if attempt == 0 and sources and all(src.is_file() for src in sources):
                compressed = b"".join(src.read_bytes() for src in sources)
            else:
                with urlopen(url, timeout=65) as response:
                    content = response.read(55_000_000)
                compressed = content if content.startswith(b"\x1f\x8b") else gzip.compress(content, mtime=0)
            if sha256(gzip.decompress(compressed)).hexdigest() != digest:
                raise ValueError(f"Unexpected bytes for {key}")
            # Allow reusing verified parts if a mobile connection drops.
            stride = 2_250_000 if key == "model" else len(compressed)
            files = []
            for offset in range(0, len(compressed), stride):
                data = compressed[offset:offset+stride]
                name = f"{key}-{offset//stride:02}.bin" if key == "model" else f"{key}.bin"
                target = DEST / name
                if not target.is_file() or target.read_bytes() != data:
                    target.write_bytes(data)
                files.append({"name": name, "size": len(data), "hash": sha256(data).hexdigest()})
            return {"key": key, "sha256": digest, "files": files}
        except (OSError, ValueError, EOFError):
            if attempt == 2:
                raise
            sleep(2**attempt)


if __name__ == "__main__":
    DEST.mkdir(parents=True, exist_ok=True)
    with ThreadPoolExecutor(max_workers=5) as pool:
        files = list(pool.map(prepare, ASSETS))
    (DEST / "manifest.json").write_text(json.dumps(files, indent=2) + "\n", encoding="utf-8", newline="\n")
    total = sum(part["size"] for group in files for part in group["files"])
    print("Verified English to Chinese language pack:", total, "bytes")
