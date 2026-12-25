#!/usr/bin/env node
// Node.js 22+, no dependencies. No outbound fetch, filesystem or shell tools.
import {inspectionRequest,inspectVideo,retimeSubtitles} from './inspection.mjs'
import {once} from 'node:events'
const lang=process.argv.includes('--ja')?'ja':'en'
const retime=process.argv.includes('--retime')
const check=retime||process.argv.includes('--check')
const max=128*1024
const send=async json=>{if(!process.stdout.write(json+'\n'))await once(process.stdout,'drain')}
async function handle(data,overflow){
 if(check){
  try{
   if(overflow)throw Error()
   const result=retime?retimeSubtitles(JSON.parse(data)):inspectVideo(JSON.parse(data),lang)
   await send(JSON.stringify(result,null,2))
   process.exitCode=result.ok?0:1
  }catch(e){
   if(retime&&['out_of_range','invalid_subtitles','invalid_retime_input'].includes(e.message))process.stderr.write(e.message+'\n')
   else process.stderr.write(lang==='ja'?'JSONの内容と容量を確認してください。\n':'Check JSON and input size.\n')
   process.exitCode=2
  }
  return
 }
 if(overflow)return send(JSON.stringify({jsonrpc:'2.0',id:null,error:{code:-32600,message:'Request exceeds 128 KiB'}}))
 if(!data.trim())return
 // Dispatch in memory. The URL selects the public tool set only.
 const res=await inspectionRequest(new Request('https://local.invalid/api/v1/mcp',{method:'POST',
  headers:{'Content-Type':'application/json','Accept-Language':lang},body:data}))
 if(res.status!==202)await send(await res.text())
}
if(process.argv.includes('--demo')){
 const {default:demo}=await import('./example.json',{with:{type:'json'}})
 await send(JSON.stringify(inspectVideo(demo,lang),null,2))
}else if(process.argv.includes('--help')){
 await send('node dougabako.mjs [--ja] [--demo | --check < input.json | --retime < shift.json]\nDefault: MCP on stdin/stdout. --check exit status: 0 clean, 1 findings, 2 invalid.')
}else{
 let buffer=Buffer.alloc(max),n=0,overflow=false
 for await(const chunk of process.stdin){
  let from=0
  while(from<chunk.length){
   const end=check?-1:chunk.indexOf(10,from)
   const limit=end<0?chunk.length:end
   if(n+limit-from>max)overflow=true
   if(!overflow)n+=chunk.copy(buffer,n,from,limit)
   if(end<0)break
   await handle(buffer.toString('utf8',0,n),overflow)
   n=0;overflow=false;from=end+1
  }
 }
 if(n||overflow||check)await handle(buffer.toString('utf8',0,n),overflow)
}
