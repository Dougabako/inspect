import assert from 'node:assert/strict'
import { inspectVideo } from '../inspection.mjs'

const stamp = s => '00:00:0' + s + ',000'  // 今回の 0〜5 秒限定
const asSrt = cues => cues.map(([start, end], i) =>
  [String(i + 1), stamp(start) + ' --> ' + stamp(end), 'ABC'[i]].join('\n')
).join('\n\n')

let cases = 0
let missed = 0
for (let a = 1; a <= 5; a++) {
  for (let b = 2; b <= 5; b++) {
    for (let c = 3; c <= 5; c++) {
      const cues = [[0, a], [1, b], [2, c]]
      const expected = []
      const adjacent = []
      for (let i = 1; i < cues.length; i++) {
        const start = cues[i][0]
        const line = 4 * i + 2
        if (cues.slice(0, i).some(([, end]) => start < end)) {
          expected.push(line)
        }
        if (start < cues[i - 1][1]) adjacent.push(line)
      }
      const { issues } = inspectVideo({ subtitles: asSrt(cues) }, 'ja')
      assert.deepEqual(issues.map(x => [x.code, x.line]),
        expected.map(line => ['subtitle_overlap', line]))
      if (adjacent.length < expected.length) missed++
      cases++
    }
  }
}
console.log({ cases, missed })
