# Video delivery checks with Node.js

[日本語](README.ja.md) · [Developer guide](https://dougabako.com/en/developers/)

Test a subtitle shift, match a folder against a delivery manifest, or stop a release when a final chapter is too short. These examples use the public npm package `dougabako-inspect@1.1.2` locally. No API key or video upload is needed.

## First run

Use Node.js 22.12+ and npm. From the repository root, enter `examples`. If you downloaded the examples separately, open the folder containing this README.

```sh
npm ci --ignore-scripts
npm run demo
npm test
```

The demo prints four JSON reports. No captions are written. The ten tests include intentional failures and clean up their own temporary files.

## 1. Retime, then check the result

```sh
node run.mjs retime intro.srt -250 60
node run.mjs retime intro.vtt 250 60
node run.mjs retime intro.srt -250 60 intro.shifted.srt
```

Pass the input path, signed offset in milliseconds and actual video duration in seconds. The optional last argument names a new output file. A negative offset advances the cues. The first preview moves the final end from 5 to 4.75 seconds. The second moves it to 5.25.

Check `initialIssues` against `summary.issueCount` after the shift. Moving both cues equally preserves any overlap. The script writes only a clean result and refuses to overwrite an existing file. For an out-of-bounds shift it returns an error instead of clipping the cues.

## 2. Check a delivery folder

```sh
node run.mjs delivery required.json .
```

For your own cut, create a JSON array like `["cut.mp4","cover.jpg","intro.srt"]` and replace the dot with your folder path. A missing cover returns `delivery_missing` and `manifestRow: 2` (the one-based item number). The script checks regular files at the top level, ignoring extra files, symlinks and subdirectories. It compares names case-sensitively after Unicode NFC normalization. This does not check file contents. Supply 1–100 unique names of at most 128 characters.

## 3. Gate a release on chapter duration

```sh
node run.mjs chapters chapters.txt 60
node run.mjs chapters chapters.txt 59
```

The final chapter starts at 00:50. A 60-second video passes. At 59 seconds, expect `chapter_short` on line 3 and exit code 1. Use the actual duration of the exported cut.

For a CI job, run the following in the examples folder after installation. Substitute your real input files and duration. If a required file is missing, the second check will not run.

```sh
node run.mjs delivery required.json . && node run.mjs chapters chapters.txt 60
```

| Exit | Interpretation | Stream |
| --- | --- | --- |
| 0 | Checks passed | JSON on stdout |
| 1 | Review the findings | JSON on stdout |
| 2 | Check arguments, file access or invalid input | JSON on stderr |

Use UTF-8. Each inspection input must fit the package's 128 KiB JSON limit. When `truncated` is true, `issues` contains the first 30 findings. Use `summary.issueCount` for the total. Set `INSPECT_LANG=ja` for Japanese finding messages.
