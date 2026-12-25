# 字幕検品後にAIに渡すテキストの比較 / Caption preflight benchmark

## 日本語

合成した字幕ファイル全文と、同じ字幕を検品した結果のJSONだけを、別々にトークン化した比較です。検品プログラムを先に実行し、次の工程でAIに「どの行の時刻を確認するか」などを尋ねる使い方を想定しています。

Node.js 22.12以降とnpmを用意し、ZIPを展開してこのフォルダに移動します。初回は公開npmパッケージの取得に通信が必要です。配布版の通常の検品機能には追加インストールは不要です。

```sh
cd benchmark
npm ci --ignore-scripts --no-audit --no-fund
npm test
node measure.mjs > measured.json
```

ソースツリーでは最初のコマンドを `cd scripts/benchmark` に変更します。必要なnpmキャッシュがあれば `npm ci` に `--offline` を追加できます。測定自体はオフラインで実行され、APIキー、動画素材、モデル呼び出しは不要です。`npm test` は同梱した結果と全数値の一致を確認します。

### 例　o200k_baseで測定した入力テキスト

| 言語 | 字幕数 | 重複数 | 全文 | 検品結果 | 差 |
| --- | ---: | ---: | ---: | ---: | ---: |
| 日本語 | 2 | 1 | 66 | 73 | 10.61%増 |
| 日本語 | 120 | 0 | 3,804 | 41 | 98.92%減 |
| 日本語 | 120 | 3 | 3,804 | 135 | 96.45%減 |
| 日本語 | 120 | 40 | 3,804 | 972 | 74.45%減 |
| 英語 | 2 | 1 | 57 | 61 | 7.02%増 |
| 英語 | 120 | 0 | 3,408 | 41 | 98.80%減 |
| 英語 | 120 | 3 | 3,408 | 99 | 97.10%減 |
| 英語 | 120 | 40 | 3,408 | 612 | 82.04%減 |

- 日英それぞれ10文を順に繰り返し、開始は3秒刻み、表示は2.8秒に設定。指定した字幕の開始を0.5秒早め、0.3秒の重複を作りました。
- `results.json` に全14ケースのUTF-8バイト数、o200k_base・cl100k_baseのトークン数を記録。変化率は（全文−結果）÷全文×100です。マイナスは増加を示します。計測には `gpt-tokenizer` 4.1.2を使用しました。
- 比較元は番号・時刻・本文・改行を含むSRTです。比較先は `JSON.stringify(report)` の出力で、HTTP応答本文、MCPのテキスト部分と一致することをメモリ上で検証します。指摘の詳細は先頭30件までで、40件の例では残り10件の詳細が省かれます。
- 台詞の校正、翻訳や内容の確認には原文が必要です。AIに先に字幕全文を読ませてMCPを呼ぶ場合は、その入力も消費します。指示文、ツール定義、通信の外枠、出力、再試行、料金の変化は計測対象外です。モデル提供者の請求実績や他の動画での削減率を示すものではありません。

## English

The comparison measures raw synthetic SRT text and the compact inspection report as two possible inputs to a later model step. It applies when you run preflight first and the next step only needs findings. Review of dialogue, translation or rewriting may still require the original text. If a model reads the captions before calling MCP, those input tokens have already been used.

With Node.js 22.12+ and npm, run the commands above from the extracted kit directory. For a source checkout, start with `cd scripts/benchmark`. Installation fetches the pinned tokenizer unless cached. Add `--offline` to the install command when using a populated npm cache. Benchmarking runs locally, without API keys or model calls. The tests compare every value with the supplied results.

Ten sentences per language repeat in 3-second slots with 2.8-second cues. Selected starts move 0.5 seconds earlier to introduce 0.3-second overlaps. Each case checks the number and lines of findings, truncation, token round trips and identical report text across the local engine, HTTP handler and MCP handler in memory. For 40 findings the report contains details for the first 30 only.

The table above shows language, cue count, overlap count, full SRT tokens, report tokens and relative change for o200k_base. All 14 scenarios include UTF-8 bytes and both o200k_base and cl100k_base token counts using gpt-tokenizer 4.1.2. Negative reductionPct means the report is larger. Counts exclude prompts, tool schemas, protocol envelopes, model output, retries and billing. Real results depend on the text and tokenizer.
