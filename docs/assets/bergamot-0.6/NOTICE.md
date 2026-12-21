# Local English to Simplified Chinese translation

The Bergamot engine and English to Chinese model are distributed under the
[Mozilla Public License 2.0](LICENSE). The reader loads these unmodified
components inside a dedicated worker. The .bin files use gzip compression.

* [Mozilla's Emscripten loader and license](https://github.com/mozilla-firefox/firefox/tree/48d55cf7ec80093903e2ef7f58b61a84a22ef716/toolkit/components/translations/bergamot-translator)
* [Bergamot engine source](https://github.com/mozilla/translations/tree/1de4a085d3a7afb625c51a60aabb5ad298e4059f/inference), Firefox Remote Settings translations-wasm v3.0 (Bergamot 0.6.0).
* [Mozilla Translations, training pipeline and model license](https://github.com/mozilla/translations)
* [Mozilla model registry](https://mozilla.github.io/translations/model-registry/), en-zh release `llmaat_finetune10M_qe8_f2_ByQcSxGXQRqGi-UTxYE43g`.
* The download locations and hashes of the unmodified files are included in
  [the packaging script](https://github.com/Joker-Luo-Aires/agent-atlas/blob/main/scripts/prepare-translation.py).
