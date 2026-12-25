// Run with Node.js 22.12+. Only retime with a new output path writes a file.
import { readFile, readdir, writeFile } from 'node:fs/promises'
import { extname } from 'node:path'
import { inspectVideo, retimeSubtitles } from 'dougabako-inspect'

const [command, ...args] = process.argv.slice(2)
const lang = process.env.INSPECT_LANG === 'ja' ? 'ja' : 'en'
const check = input => inspectVideo(input, lang)
const read = async path => new TextDecoder('utf-8', { fatal: true, ignoreBOM: true })
  .decode(await readFile(path))

function requireValue(condition, message) {
  if (!condition) throw new TypeError(message)
}

function seconds(input) {
  const value = Number(input)
  requireValue(Number.isFinite(value) && value > 0, 'Expected a positive duration in seconds')
  return value
}

async function retime() {
  requireValue([3, 4].includes(args.length), 'retime INPUT OFFSET_MS SECONDS [NEW_FILE]')
  const [input, delta, length, target] = args
  const extension = extname(input).toLowerCase()
  requireValue(['.srt', '.vtt'].includes(extension), 'Expected an .srt or .vtt file')
  requireValue(/^[+-]?\d+$/.test(delta), 'Expected a signed integer in milliseconds')
  const durationSec = seconds(length)
  const subtitles = await read(input)
  const media = { durationSec }
  const before = check({ subtitles, media })
  const shifted = retimeSubtitles({ subtitles, offsetMs: Number(delta), durationSec })
  requireValue('.' + shifted.summary.format === extension, 'Subtitle format and extension disagree')
  const after = check({ subtitles: shifted.subtitles, media })
  if (target) {
    requireValue(extname(target).toLowerCase() === extension, 'Keep the original file type')
    if (after.ok) await writeFile(target, shifted.subtitles, { flag: 'wx' })
  }
  return { ...after, shift: shifted.summary, initialIssues: before.summary.issueCount,
    written: Boolean(target && after.ok) }
}

async function delivery() {
  requireValue(args.length === 2, 'delivery REQUIRED_JSON DIRECTORY')
  const [manifest, directory] = args
  const required = JSON.parse((await read(manifest)).replace(/^\uFEFF/, ''))
  requireValue(Array.isArray(required) && required.length > 0 && required.length <= 100 &&
    required.every(name => typeof name === 'string' && !/[\\/]/.test(name) && name.trim() &&
      name !== '.' && name !== '..'), 'Expected an array of 1–100 file names without paths')
  const normalized = required.map(name => name.normalize('NFC'))
  const wanted = new Set(normalized)
  requireValue(wanted.size === required.length, 'Duplicate required name')
  // Ignore unrelated files, folders and symlinks. Never read the video files.
  const entries = await readdir(directory, { withFileTypes: true })
  const present = [...new Set(entries.filter(entry => entry.isFile())
    .map(entry => entry.name.normalize('NFC')).filter(name => wanted.has(name)))]
  const report = check({ delivery: { required, present } })
  return { ...report, issues: report.issues.map(issue =>
    ({ ...issue, manifestRow: issue.requiredIndex + 1 })) }
}

async function chapters() {
  requireValue(args.length === 2, 'chapters DESCRIPTION_TXT SECONDS')
  const description = (await read(args[0])).replace(/^\uFEFF/, '')
  return check({ description, media: { durationSec: seconds(args[1]) },
    limits: { requireChapters: true } })
}

try {
  const run = new Map([['retime', retime], ['delivery', delivery], ['chapters', chapters]]).get(command)
  requireValue(run, 'Use retime, delivery or chapters. See README.md for examples.')
  const report = await run()
  console.log(JSON.stringify(report, null, 2))
  process.exitCode = report.ok ? 0 : 1
} catch (error) {
  // Do not echo malformed JSON or system paths in CI logs.
  const message = error instanceof SyntaxError ? 'Invalid JSON in manifest' : error.code || error.message
  console.error(JSON.stringify({ error: message }))
  process.exitCode = 2
}
