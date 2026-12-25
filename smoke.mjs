import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {inspectVideo,retimeSubtitles} from './inspection.mjs'
const read=name=>JSON.parse(readFileSync(new URL(name,import.meta.url)))
const before=inspectVideo(read('./example.json'),'en'),after=inspectVideo(read('./fixed.json'),'en')
assert.deepEqual(before.issues.map(i=>i.code),['subtitle_overlap','chapter_short','delivery_missing'])
assert.equal(after.ok,true)
assert.ok(retimeSubtitles(read('./shift.json')).subtitles.includes('00:00:00,750'))
console.log('PASS · 3 → 0')
