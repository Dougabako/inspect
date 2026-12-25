# Dougabako Inspect for Python

Check video chapters, subtitle timing and delivery lists, or shift an SRT or WebVTT file. This client sends your input to the **hosted** [Dougabako API](https://dougabako.com/en/developers/#api) over HTTPS. It uses Python 3.10+ and the standard library. For a local check without sending your data, use the [Node.js CLI](https://github.com/Dougabako/inspect).

## Install

```sh
python -m pip install dougabako-inspect
```

Create an inspection key in the [developer portal](https://dougabako.com/en/developers/#keys) and set `DOUGABAKO_KEY` in the server or terminal environment using your secret manager. Keep keys out of source code and shared logs. Only submit data you can send to the service.

## Check a chapter list

```python
from dougabako import DougabakoError, inspect

try:
    report = inspect({
        "media": {"durationSec": 60},
        "description": "00:00 Intro\n00:24 Demo\n00:51 Recap",
    }, language="en")
except DougabakoError as error:
    print(error.code, error.status, error.remaining)
    raise SystemExit(1)

for item in report["issues"]:
    print(item["code"], item.get("line"))
```

The final chapter lasts nine seconds, so this prints `chapter_short 3`. Change the last timestamp to `00:50` for a ten-second chapter. A report with `ok=False` means the check succeeded and found issues. The total is `summary.issueCount` and the first 30 findings are available as `issues`.

## Shift a subtitle by 250 ms

```python
from dougabako import retime

result = retime({
    "subtitles": "1\n00:00:01,000 --> 00:00:02,000\nHello\n",
    "offsetMs": 250,
    "durationSec": 3,
})
print(result["subtitles"])
```

The cue now runs from `00:00:01,250` to `00:00:02,250`. A negative offset moves it earlier. The function returns text and leaves the source file unchanged.

Requests use UTF-8 JSON up to 128 KiB. The client does not retry automatically or follow redirects. Check `remaining` for the daily balance if available. During preview the API and MCP share 30 checks per day per account, resetting at midnight in Japan. For inputs and errors, see [OpenAPI](https://dougabako.com/openapi.json) and the [client guide](https://github.com/Dougabako/inspect/blob/main/CLIENTS.md).

## 日本語

[動画の道具箱の検品API](https://dougabako.com/developers/#api)用のクライアントです。Python 3.10以降で動作します。検品キーを環境変数 `DOUGABAKO_KEY` に設定し、`inspect(data, language="ja")` で日本語の指摘を取得できます。字幕や概要欄など、検品対象のデータはサーバーへ送信されます。機密情報を含めないでください。端末内で検品したい場合は [Node.js版](https://github.com/Dougabako/inspect/blob/main/README.ja.md)を利用できます。
