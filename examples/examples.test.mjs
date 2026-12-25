import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, writeFileSync, rmSync, existsSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const cwd = fileURLToPath(new URL('.', import.meta.url))
function run(status, ...args) {
  const p = spawnSync(process.execPath, ['run.mjs', ...args], { cwd, encoding: 'utf8' })
  assert.equal(p.status, status, p.stdout + p.stderr)
  return JSON.parse(status === 2 ? p.stderr : p.stdout)
}
function temp(t) {
  const dir = mkdtempSync(join(tmpdir(), 'inspect-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  return name => join(dir, name)
}

test('SRT preview moves both captions earlier', () => {
  const result = run(0, 'retime', 'intro.srt', '-250', '60')
  assert.equal(result.summary.subtitles.lastEndSec, 4.75)
  assert.equal(result.written, false)
})
test('VTT timestamp separator, UTF-8 BOM and CRLF survive a shift', t => {
  const f = temp(t)
  const original = '\uFEFF' + readFileSync(join(cwd, 'intro.vtt'), 'utf8').replace(/\r?\n/g, '\r\n')
  writeFileSync(f('in.vtt'), original)
  const result = run(0, 'retime', f('in.vtt'), '250', '60', f('out.vtt'))
  assert.equal(result.written, true)
  assert.equal(readFileSync(f('out.vtt'), 'utf8'), original.replaceAll('.000', '.250'))
})
test('existing files are never overwritten', t => {
  const out = temp(t)('old.srt')
  writeFileSync(out, 'original')
  assert.equal(run(2, 'retime', 'intro.srt', '100', '60', out).error, 'EEXIST')
  assert.equal(readFileSync(out, 'utf8'), 'original')
})
test('overlaps stay flagged and do not produce a new file', t => {
  const f = temp(t)
  writeFileSync(f('in.srt'), readFileSync(join(cwd, 'intro.srt'), 'utf8')
    .replace('03,000 -->', '02,900 -->'))
  const result = run(1, 'retime', f('in.srt'), '-250', '60', f('out.srt'))
  assert.equal(result.issues[0].code, 'subtitle_overlap')
  assert.equal(result.issues[0].line, 6)
  assert.equal(existsSync(f('out.srt')), false)
})
test('out-of-range shifts fail in both directions', () => {
  assert.equal(run(2, 'retime', 'intro.srt', '-1001', '60').error, 'out_of_range')
  assert.equal(run(2, 'retime', 'intro.vtt', '1', '5').error, 'out_of_range')
})
test('all three required file names exist', () => {
  assert.equal(run(0, 'delivery', 'required.json', '.').summary.delivery.required, 3)
})
test('missing names have one-based positions, unrelated files are ignored', t => {
  const f = temp(t)
  writeFileSync(f('intro.srt'), '')
  writeFileSync(f('other.txt'), '')
  assert.deepEqual(run(1, 'delivery', 'required.json', f('.')).issues.map(x => x.manifestRow), [2, 3])
})
test('manifest normalizes Unicode and rejects duplicates and paths', t => {
  const f = temp(t)
  writeFileSync(f('が.txt'), '')
  writeFileSync(f('list.json'), JSON.stringify(['が.txt'.normalize('NFD')]))
  run(0, 'delivery', f('list.json'), f('.'))
  for (const bad of [['が.txt', 'か\u3099.txt'], ['../sample.mp4'], []]) {
    writeFileSync(f('list.json'), JSON.stringify(bad))
    run(2, 'delivery', f('list.json'), f('.'))
  }
})
test('final chapter passes at 10 seconds and fails at 9', () => {
  assert.equal(run(0, 'chapters', 'chapters.txt', '60').summary.description.finalChapterChecked, true)
  const issue = run(1, 'chapters', 'chapters.txt', '59').issues[0]
  assert.equal(issue.code, 'chapter_short')
  assert.equal(issue.line, 3)
})
test('description without chapters and missing duration are distinct failures', t => {
  const file = temp(t)('text.txt')
  writeFileSync(file, 'Only prose')
  assert.equal(run(1, 'chapters', file, '60').issues[0].code, 'chapter_count')
  run(2, 'chapters', file)
})
