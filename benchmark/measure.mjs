// Reproducible fixtures. This script counts text locally. No model or network calls.
import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import * as o200k from 'gpt-tokenizer/encoding/o200k_base'
import * as cl100k from 'gpt-tokenizer/encoding/cl100k_base'

const here=file=>new URL(file,import.meta.url)
const bundled=here('../inspection.mjs')
const {inspectVideo,inspectionRequest}=await import(existsSync(bundled)?bundled:here('../../worker/inspection.mjs'))
const encoders={o200k_base:o200k,cl100k_base:cl100k}
assert.deepEqual(o200k.encode('Hello, world!'),[13225,11,2375,0])
assert.deepEqual(cl100k.encode('Hello, world!'),[9906,11,1917,0])

const captions={
 ja:['川沿いの小さな駅で降りました。','街を抜けると、古い橋が見えてきます。','向こうの丘まで歩いてみましょう。','雨上がりの石段は少し滑ります。','商店街では、パン屋が店を開けました。','朝の光が窓ガラスに反射しています。','左の細い路地から海へ出ます。','水平線に小さな船が見えますか。','風が強くなったので駅に戻ります。','次の列車まで、あと十五分です。'],
 en:['We got off at a small riverside station.','An old bridge came into view past town.','Let’s walk up the hill across the river.','The stone steps are slippery after the rain.','A bakery has just opened for the day.','Morning light reflects off the windows.','Take the lane on the left to reach the sea.','Can you see the little boat on the horizon?','The wind picked up, so we headed back.','We have fifteen minutes until the next train.']
}
function time(ms){
 return new Date(ms).toISOString().slice(11,23).replace('.',',')
}
function fixture(lang,count,errors){
 const lines=captions[lang]
 // Each slot is three seconds. Move selected starts 500 ms earlier,
 // leaving a 300 ms overlap with the preceding cue.
 const moved=new Set(Array.from({length:errors},(_,i)=>Math.floor((i+1)*count/(errors+1))))
 assert.equal(moved.size,errors)
 const text=Array.from({length:count},(_,i)=>{
  const start=time(i*3000-(moved.has(i)?500:0)),end=time(i*3000+2800)
  return [String(i+1),start+' --> '+end,lines[i%lines.length]].join('\n')
 }).join('\n\n')+'\n'
 return {text,overlapLines:[...moved].map(i=>4*i+2)}
}
function compare(before,after){
 return {before,after,reductionPct:Number((100*(before-after)/before).toFixed(2))}
}
async function measure(lang,cues,errors){
 const {text,overlapLines}=fixture(lang,cues,errors)
 const payload={subtitles:text}
 const report=inspectVideo(payload,lang)
 assert.equal(report.summary.subtitles.cues,cues)
 assert.equal(report.ok,errors===0)
 assert.equal(report.summary.issueCount,errors)
 assert.equal(report.truncated,errors>30)
 assert.deepEqual(report.issues.map(i=>i.line),overlapLines.slice(0,30))
 assert.ok(report.issues.every(i=>i.code==='subtitle_overlap'))
 const compact=JSON.stringify(report)
 // Check the actual response text produced by both dispatchers, in memory.
 const call={jsonrpc:'2.0',method:'tools/call',id:1,params:{name:'inspect_video',arguments:payload}}
 for(const [route,input] of [['mcp',call],['inspect',payload]]){
  const req=new Request('https://local.invalid/api/v1/'+route,{method:'POST',
   headers:{'Content-Type':'application/json','X-Dougabako-Key':'fixture','Accept-Language':lang},
   body:JSON.stringify(input)})
  const response=await inspectionRequest(req,async()=>true)
  assert.equal(response.status,200)
  const body=route==='mcp'?(await response.json()).result.content[0].text:await response.text()
  assert.equal(body,compact)
 }
 const row={lang,cues,errors,shown:report.issues.length,truncated:report.truncated,
  utf8Bytes:compare(Buffer.byteLength(text),Buffer.byteLength(compact))}
 for(const [name,codec] of Object.entries(encoders)){
  const count=s=>{
   const tokens=codec.encode(s)
   assert.equal(codec.decode(tokens),s)
   return tokens.length
  }
  row[name]=compare(count(text),count(compact))
 }
 return row
}
const results=[]
for(const lang of ['ja','en'])
 for(const [n,e] of [[2,1],[20,0],[20,3],[120,0],[120,3],[120,40],[360,3]])
  results.push(await measure(lang,n,e))
const output={tokenizer:'gpt-tokenizer@4.1.2',before:'Raw synthetic SRT, LF',after:'Compact report JSON, first 30 findings at most',results}
if(process.argv.includes('--verify')){
 assert.deepEqual(output,JSON.parse(readFileSync(here('./results.json'),'utf8')))
 console.log('PASS · '+results.length+' cases · 2 encodings · UTF-8 bytes · local, API and MCP text match')
}else process.stdout.write(JSON.stringify(output,null,2)+'\n')
