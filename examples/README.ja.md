# 動画納品前のチェックを Node.js で試す

[English](README.md) · [開発者ガイド](https://dougabako.com/developers/)

字幕をずらして再検品する、納品フォルダと必須ファイルを照合する、最終章の短さを検出する。公開版の `dougabako-inspect@1.1.2` を使い、3つの作業を手元で試せます。APIキーや動画のアップロードは不要です。

## 最初の実行

Node.js 22.12 以降と npm が必要です。リポジトリから使う場合は `examples` に移動します。サンプル単体のZIPを展開した場合は、この説明書があるフォルダで実行してください。

```sh
npm ci --ignore-scripts
npm run demo
npm test
```

デモでは4件のJSONレポートを表示します。字幕ファイルは作りません。テストは意図的な失敗例も含む10件です。一時ファイルはテスト後に削除します。

## 1. 字幕をずらして再検品する

```sh
node run.mjs retime intro.srt -250 60
node run.mjs retime intro.vtt 250 60
node run.mjs retime intro.srt -250 60 intro.shifted.srt
```

入力ファイル、補正量（ミリ秒）、動画の実尺（秒）の順に指定します。負の値なら字幕が早くなります。1行目の例で最後の字幕の終了は5秒から4.75秒に、2行目では5.25秒に変わります。

補正前の指摘数は `initialIssues`、補正後は `summary.issueCount` です。すべての字幕を同じだけ移動しても字幕同士の重なりは残ります。3行目のように保存先を指定すると、補正後の指摘が0件の場合だけ新規保存します。既存ファイルの上書きや、尺を超えた字幕の切り詰めは行いません。

## 2. 納品フォルダに必要なファイルがそろっているか調べる

```sh
node run.mjs delivery required.json .
```

実案件では `["cut.mp4","cover.jpg","intro.srt"]` のように必須ファイルの一覧をJSONで用意し、末尾のドットを納品フォルダのパスに置き換えます。表紙が不足すると `delivery_missing` と `manifestRow: 2` が返ります。2は一覧の先頭を1とした位置です。

フォルダ直下の通常ファイル名を Unicode NFC にそろえ、大文字と小文字を区別して照合します。リスト外のファイル、サブフォルダ、シンボリックリンクは無視します。ファイルの中身は検査しません。必須名は1件128文字以内、重複なしで1〜100件までです。

## 3. 最終章の長さを検証する

```sh
node run.mjs chapters chapters.txt 60
node run.mjs chapters chapters.txt 59
```

見本の最終章は00:50から始まります。動画が60秒なら最終章は10秒なので合格します。59秒では3行目に `chapter_short` が出て終了コード1を返します。実際の検品では書き出した動画の尺を指定してください。

CIで使う場合は依存パッケージをインストール後、サンプルのフォルダで次のコマンドを実行します。ファイルと尺を実際の値に置き換えてください。必須ファイルが不足していると後続の検査には進みません。

```sh
node run.mjs delivery required.json . && node run.mjs chapters chapters.txt 60
```

| 終了コード | 意味 | 出力先 |
| --- | --- | --- |
| 0 | 合格 | 標準出力にJSON |
| 1 | 指摘あり | 標準出力にJSON |
| 2 | 引数、ファイルアクセス、入力値などのエラー | 標準エラー出力にJSON |

文字コードは UTF-8 です。検品に渡すJSONの上限は128 KiBです。`truncated` が真の場合、`issues` は先頭30件のみで、全件数は `summary.issueCount` で確認できます。環境変数 `INSPECT_LANG` を `ja` にすると指摘文が日本語になります。
