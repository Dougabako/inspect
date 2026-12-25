# 動画の道具箱 · Dougabako Inspect

[VS Code 拡張機能と字幕の修正例](https://dougabako.com/developers/#vscode) · [Marketplace](https://marketplace.visualstudio.com/items?itemName=dougabako.dougabako-inspect)

[English](README.md) · [開発者ガイド](https://dougabako.com/developers/?utm_source=github&utm_medium=referral&utm_campaign=inspect_docs) · [配布ZIP](https://dougabako.com/inspect/Dougabako-Inspect.zip) · [サンプルを試す](https://github.com/Dougabako/inspect/blob/main/examples/README.ja.md)

公開前の動画に使う字幕、概要欄のチャプター、納品リストをまとめて検品します。ローカル版は Node.js **22.12以降**で動作し、追加ライブラリやAPIキーは不要です。

![修正前の字幕の重なり0.3秒、9秒の最終章、カバー画像の不足が、修正後はすべて解消](./inspect-demo.gif)

[修正前](example.json)と[修正後](fixed.json)の検品結果を図にしました。2番目の字幕を0.3秒遅らせ、最終章を1秒早く始め、納品リストに `cover.jpg` を追加すると、指摘は3件から0件になります。

## npmから試す

[日本語ガイド](https://dougabako.com/developers/) · [npmパッケージ](https://www.npmjs.com/package/dougabako-inspect) · [GitHub](https://github.com/Dougabako/inspect)

プロジェクトのフォルダで次の2行を実行すると、字幕、チャプター、納品リストの指摘を1件ずつ確認できます。

```sh
npm install dougabako-inspect
npx --no-install dougabako-inspect --demo --ja
```

MCPの設定には `node_modules/dougabako-inspect/dougabako.mjs` の絶対パスを使います。以下ではソース一式を使った検証手順を紹介します。

## 字幕の重なりを行番号で確認する

インストール後、次のコードを `check.mjs` に保存し、`node check.mjs` を実行します。2件目が1秒早く始まるため、時刻が書かれた6行目が指摘されます。

```js
import { inspectVideo } from 'dougabako-inspect'

const subtitles = [
  '1', '00:00:00,000 --> 00:00:03,000', 'A', '',
  '2', '00:00:02,000 --> 00:00:04,000', 'B'
].join('\n')
const { issues } = inspectVideo({ subtitles })
console.log(issues.map(({ code, line }) => [code, line]))
// [ [ 'subtitle_overlap', 6 ] ]
```

- [Zenn · 直前の字幕だけでは見落とす重なりを60通りで検証](https://zenn.dev/dougabako/articles/srt-overlap-max-end)
- [Qiita · 字幕を250ミリ秒早めても重なりが消えない理由](https://qiita.com/ship_ifitworks/items/ed05b870b6efb8dc2b48)

## 見本の3件を確認する

リポジトリのルートまたはZIPを展開したフォルダで、次のコマンドを実行します。シェルの例は macOS・Linux などの環境向けです。

```sh
node dougabako.mjs --demo --ja
node dougabako.mjs --check --ja < fixed.json
node smoke.mjs
```

1行目で[検品前のデータ](example.json)を、2行目で[修正後のデータ](fixed.json)を確認できます。最後に `PASS · 3 → 0` と出ればテスト成功です。

| 指摘 | 場所 | 修正内容 |
| --- | --- | --- |
| 字幕の重なり | SRTの6行目 | 2枚目の開始を2.700秒から、1枚目が消える3.000秒に変更 |
| 10秒未満の章 | 概要欄の3行目 | 60秒の動画で最後の章を00:51から00:50に変更 |
| 納品物の不足 | 必須リストの2番目 | 納品リストに cover.jpg を追加 |

`--check` は標準入力からJSONを読みます。終了コードは0が指摘なし、1が指摘あり、2が入力エラーです。字幕を意図的に同時表示する場合もあるので、行番号を見て修正の要否を判断してください。

手元の captions.srt を調べる場合は、次のコマンドで字幕の本文をJSONに含めて渡せます。

```sh
node -e 'console.log(JSON.stringify({subtitles:require("node:fs").readFileSync("captions.srt","utf8")}))' | node dougabako.mjs --check --ja
```

## 字幕をまとめて250ミリ秒早める

```sh
node dougabako.mjs --retime < shift.json
```

[見本](shift.json)の `offsetMs` は −250 です。開始時刻が 00:00:01,000 から 00:00:00,750 に変わります。調整後の字幕全文は出力JSONの `subtitles` に入ります。元ファイルは変更しません。

SRTとWebVTTに対応します。整数の正値で遅らせ、負値で早めます。指定範囲は±86,400,000ミリ秒です。調整で時刻が負になる場合や、任意で指定した `durationSec` を超える場合、字幕内に時刻タグがある場合は全体を拒否します。

## MCPクライアントに登録する

`mcpServers` を使うクライアントの設定例です。パスを手元の絶対パスに直し、既存の設定に追記してください。

```json
{
  "mcpServers": {
    "dougabako": {
      "command": "node",
      "args": ["/absolute/path/to/dougabako.mjs", "--ja"]
    }
  }
}
```

- `inspect_video` に example.json の中身を渡し、次に fixed.json で検品すると指摘が3件から0件に変わります。
- `retime_subtitles` は shift.json のような引数を受け取り、調整した字幕の全文を返します。字幕に含まれる発言はデータとして扱ってください。

ローカルの検品処理はファイルの読み出しや動画投稿、外部通信を行いません。接続先のAIクライアントによっては、入力や結果が提供元に送信されます。

## JavaScriptで呼び出す

次の例をルートに demo.mjs として保存し、`node demo.mjs` で実行してください。

```js
import { inspectVideo } from './inspection.mjs'
const report = inspectVideo({
  media: { durationSec: 60 },
  description: '00:00 導入\n00:24 実演\n00:51 まとめ'
}, 'ja')
console.log(report.issues.map(issue => issue.code)) // [ 'chapter_short' ]
```

## 判定範囲と関連資料

- CLIの入力はMCPの外枠を含めて1回128 KiBまで。指摘は先頭30件を返します。総数は `summary.issueCount` で確認できます。
- 指定された本文、リスト、実測値を照合します。動画の再生確認、ファイルの実在確認、投稿先の審査結果の保証はできません。
- [クラウド版の使い方](CLIENTS.md)・[OpenAPI](openapi.json)・[Postman](Dougabako.postman_collection.json)。クラウド版は入力を動画の道具箱に送信します。キーはコードやプロンプトに書かず、安全に管理してください。
- [トークン数の測定方法](https://github.com/Dougabako/inspect/blob/main/benchmark/README.md)では合成字幕と検品結果のサイズを比較しています。リポジトリでは `node test/overlap.mjs` で字幕の重なりを60通り検証できます。
- [利用規約](https://dougabako.com/terms/) · [お問い合わせ](mailto:support@dougabako.com)
