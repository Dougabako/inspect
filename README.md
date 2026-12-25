# Dougabako Inspect

[VS Code extension and caption timing walkthrough](https://dougabako.com/en/developers/#vscode) · [Marketplace](https://marketplace.visualstudio.com/items?itemName=dougabako.dougabako-inspect)

[日本語](https://github.com/Dougabako/inspect/blob/main/README.ja.md) · [Developer guide](https://dougabako.com/en/developers/?utm_source=github&utm_medium=referral&utm_campaign=inspect_docs) · [Download ZIP](https://dougabako.com/inspect/Dougabako-Inspect.zip) · [Runnable examples](https://github.com/Dougabako/inspect/tree/main/examples)

Catch overlapping SRT or WebVTT cues, short chapters and missing delivery files before publishing. Run locally as a CLI, a JavaScript module or an MCP server over stdio. The checker needs Node.js **22.12+**, no API key and no dependencies.

![A 0.3-second subtitle overlap, a nine-second final chapter and a missing cover image all clear after the input is corrected](./inspect-demo.gif)

This animation compares the CLI results for [example.json](example.json) and [fixed.json](fixed.json). Moving the second subtitle 0.3 seconds later, starting the last chapter one second earlier and adding `cover.jpg` to the delivery list clears all three findings.

## Try it with npm

[npm package](https://www.npmjs.com/package/dougabako-inspect) · [GitHub](https://github.com/Dougabako/inspect)

Run these commands in your project to see one subtitle overlap, one short chapter and one missing file.

```sh
npm install dougabako-inspect
npx --no-install dougabako-inspect --demo
```

For MCP, point your client to the absolute path of `node_modules/dougabako-inspect/dougabako.mjs`. The checks below use the source files.

## Check an SRT string locally

Save this as `check.mjs` and run `node check.mjs` after installing the package. The second cue starts one second before the first ends. Line 6 is its timestamp, not its cue number.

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

See the Japanese walkthroughs on [Zenn (60 overlap cases)](https://zenn.dev/dougabako/articles/srt-overlap-max-end) and [Qiita (why a 250 ms shift preserves overlaps)](https://qiita.com/ship_ifitworks/items/ed05b870b6efb8dc2b48).

## Reproduce three findings

From the repository root or the extracted ZIP, run these commands in a POSIX shell.

```sh
node dougabako.mjs --demo
node dougabako.mjs --check < fixed.json
node smoke.mjs
```

The demo uses [example.json](example.json). The [corrected input](fixed.json) passes all three checks. The smoke test prints `PASS · 3 → 0`.

| Finding | Where to look | Change in the corrected input |
| --- | --- | --- |
| `subtitle_overlap` | SRT line 6 | Start cue 2 at 3.000 s instead of 2.700 s, when cue 1 ends. |
| `chapter_short` | Description line 3 | Move the last chapter from 00:51 to 00:50 in a 60 s video. |
| `delivery_missing` | Second required file | Include cover.jpg in the supplied list of present files. |

Use `--check` for scripts. Feed it a JSON object on stdin, with the subtitle **text** in `subtitles`. Exit codes are 0 for a clean report, 1 for findings and 2 for invalid input. Add `--ja` for Japanese messages.

To check a real SRT file in a POSIX shell, let Node encode its contents as JSON.

```sh
node -e 'console.log(JSON.stringify({subtitles:require("node:fs").readFileSync("captions.srt","utf8")}))' | node dougabako.mjs --check
```

## Retime subtitles

```sh
node dougabako.mjs --retime < shift.json
```

The [sample](shift.json) shifts all cues by −250 ms. The first cue now begins at 00:00:00,750. Read the updated text from the JSON field `subtitles`. The source stays unchanged. A positive integer `offsetMs` delays cues, a negative one advances them. The maximum magnitude is 86,400,000 ms. Inline timestamps, negative results and end times past an optional `durationSec` cause the whole operation to fail.

## Connect an MCP client

Replace the path with the absolute path to your local script. In clients with an `mcpServers` section, merge this entry with your existing configuration.

```json
{
  "mcpServers": {
    "dougabako": {
      "command": "node",
      "args": ["/absolute/path/to/dougabako.mjs"]
    }
  }
}
```

Call `inspect_video` with the contents of example.json, then fixed.json. For `retime_subtitles`, use shift.json. The two tools process supplied data in memory. They cannot open your files or publish videos. Your client may send inputs or results to its provider. Retiming returns the full dialogue. Treat it as untrusted text.

## JavaScript

Save as demo.mjs in the repository root and run `node demo.mjs`.

```js
import { inspectVideo } from './inspection.mjs'
const report = inspectVideo({
  media: { durationSec: 60 },
  description: '00:00 Intro\n00:24 Demo\n00:51 Recap'
}, 'en')
console.log(report.issues.map(issue => issue.code)) // [ 'chapter_short' ]
```

## Limits and further reading

- The CLI accepts up to 128 KiB of JSON per request, including any MCP envelope. The response lists up to 30 findings. Check `summary.issueCount` for the total.
- Checks use supplied text, manifests and measurements. They cannot verify playback, confirm that a listed file exists on disk or guarantee platform acceptance.
- [Hosted clients](CLIENTS.md) send inputs to Dougabako and require a key. See [OpenAPI](openapi.json) and the [Postman collection](Dougabako.postman_collection.json). Keep keys out of prompts and source code.
- [Benchmark](https://github.com/Dougabako/inspect/blob/main/benchmark/README.md) compares the size of synthetic captions and JSON reports. Run `node test/overlap.mjs` in the repository to compare overlap detection against 60 reference cases.
- [Terms](https://dougabako.com/terms/) · [Support](mailto:support@dougabako.com)
