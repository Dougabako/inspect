# Dougabako Inspect · Python / JavaScript

## 日本語

外部プログラムから[検品API](https://dougabako.com/developers/#api)を呼び出します。ZIPを展開し、検品専用キーを秘密情報管理機能から実行環境の `DOUGABAKO_KEY` に設定してください。Node.js 22.12以降またはPython 3.10以降で動きます。追加のライブラリは不要です。

下の例をどちらか1つ、展開したフォルダに保存して実行します。60秒の動画で最終章が51秒から始まるため、3行目に `chapter_short` が返ります。`00:51` を `00:50` に変えると指摘は0件です。日本語の指摘には `ja`、英語には `en` を指定します。初期値は英語です。

このクライアントは検品対象をサーバーに送ります。キーや機密情報を検品データやソースコードに書かず、ブラウザや公開アプリへの組み込みを避けてください。端末だけで試すなら `node dougabako.mjs --demo --ja` を使います。

## English

Use the [hosted inspection API](https://dougabako.com/en/developers/#api) from a server or a trusted terminal. Extract the ZIP. Set `DOUGABAKO_KEY` through your secret manager. Use Node.js 22.12+ or Python 3.10+. No additional packages are required.

Save either example in the extracted directory. The last chapter is only nine seconds, so expect `chapter_short` on line 3. Change `00:51` to `00:50` to get zero findings. Use `ja` for Japanese messages or `en` for English (default).

Hosted checks transmit your input to Dougabako. Keep sensitive data out of requests and keys out of source code, browser bundles and prompts. For an offline demo, run `node dougabako.mjs --demo`.

## JavaScript · node example.mjs

```js
import { inspect, DougabakoError } from './client.mjs'

const input = {
  media: { durationSec: 60 },
  description: '00:00 Intro\n00:24 Demo\n00:51 Recap'
}
try {
  const report = await inspect(input, { language: 'ja' })
  console.log(report.summary.issueCount, report.remaining)
  for (const issue of report.issues) console.log(issue.code, issue.line, issue.message)
} catch (error) {
  if (!(error instanceof DougabakoError)) throw error
  console.error(error.code, error.status, error.remaining)
  process.exitCode = 1
}
```

## Python · python3 example.py

```python
from dougabako import inspect, DougabakoError

data = {
    "media": {"durationSec": 60},
    "description": "00:00 Intro\n00:24 Demo\n00:51 Recap",
}
try:
    report = inspect(data, language="en")
    print(report["summary"]["issueCount"], report["remaining"])
    for issue in report["issues"]:
        print(issue["code"], issue.get("line"), issue["message"])
except DougabakoError as error:
    print(error.code, error.status, error.remaining)
    raise SystemExit(1)
```

## 判定とエラー / Results and errors

- `ok=false` は検品成功・指摘あり。`summary.issueCount` が総数です。`issues` は先頭30件、`truncated` は省略の有無です。`remaining` はその日の残り回数です。取得できないときは `null` / `None` です。
- A successful check can return `ok=false`. Read `summary.issueCount` for the total and `issues` for the first 30. `truncated` indicates omitted findings. `remaining` is the daily balance, or `null` / `None` if unavailable.
- クラウドの試験提供中はAPIとMCPで合計30回/日。日本時間の午前0時に更新。1回の上限はUTF-8で128 KiBです。リダイレクトや自動再試行は行いません。タイムアウトしても検品済みの場合があります。
- During preview, hosted API and MCP share 30 checks per day, resetting at midnight in Japan. Limit inputs to 128 KiB of UTF-8 JSON. The SDK never follows redirects or retries a request. A timeout may still consume a check.

| DougabakoError.code | status | 対処 / Action |
| --- | --- | --- |
| invalid_key | — | 環境変数を確認 / Check the key in the environment. |
| invalid_language | — | ja または en を指定 / Use ja or en. |
| invalid_input, payload_too_large | — | JSONとサイズを確認 / Check JSON and byte size. |
| http_error | 401, 403 | キーの有効期限と利用権限を確認 / Check key expiry and access. |
| http_error | 413, 422 | 容量・項目を確認 / Check size and [input schema](https://dougabako.com/openapi.json). |
| http_error | 429 | 次の更新まで待機 / Wait until the next daily reset. |
| http_error | その他 / other | HTTPステータスを確認 / Check the HTTP status. |
| timeout, network_error, invalid_response | 状況による / varies | 接続先の状態を確認 / Check connectivity and service status. |

## 字幕の時間調整 / Shift SRT or WebVTT captions

`retime` は字幕テキストをサーバーに送り、時刻を調整した全文を返します。`offsetMs` は整数で、正なら遅らせ、負なら早めます。下の例は250ミリ秒遅らせます。必要に応じて動画尺を `durationSec` に秒で指定します。時刻の範囲や入力に問題がある場合はHTTP 422です。元のファイルは変わりません。

`retime` sends the subtitle text to the hosted API and returns the full adjusted text. Supply an integer `offsetMs` in milliseconds. Positive values move captions later and negative values move them earlier. Set the optional `durationSec` to the video duration in seconds. Invalid input and out-of-range timestamps return HTTP 422. The input file stays unchanged.

```js
import { retime } from './client.mjs'
const result = await retime({
  subtitles: '1\n00:00:01,000 --> 00:00:02,000\nHello\n',
  offsetMs: 250, durationSec: 3
})
console.log(result.summary.cues, result.remaining)
```

```python
from dougabako import retime
result = retime({
    "subtitles": "1\n00:00:01,000 --> 00:00:02,000\nHello\n",
    "offsetMs": 250, "durationSec": 3,
})
print(result["summary"]["cues"], result["remaining"])
```

出力は `result.subtitles`（JavaScript）または `result["subtitles"]`（Python）から取得します。上の例では `00:00:01,250 --> 00:00:02,250` になります。

Read `result.subtitles` in JavaScript or `result["subtitles"]` in Python. The example returns `00:00:01,250 --> 00:00:02,250`.
