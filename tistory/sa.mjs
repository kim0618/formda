// 티스토리 구글 검색 실적(12/9). 사용: node sa.mjs [blog=formda] [시작일] [끝일]
import fs from 'fs'; import path from 'path'; import { createRequire } from 'module'
const A='/home/tjd618/.claude/analytics'; const require=createRequire(path.join(A,'report.mjs')); const { google }=require('googleapis')
const auth=new google.auth.GoogleAuth({credentials:JSON.parse(fs.readFileSync(path.join(A,'credentials.json'),'utf8')),scopes:['https://www.googleapis.com/auth/webmasters']})
const sc=google.searchconsole({version:'v1',auth}); const [blog='formda', s='2026-12-01', e=new Date().toISOString().slice(0,10)]=process.argv.slice(2); const site=`https://${blog}.tistory.com/`
for (const dims of [['date'],['page'],['query']]) { const r=await sc.searchanalytics.query({siteUrl:site,requestBody:{startDate:s,endDate:e,dimensions:dims,rowLimit:25,dataState:'all'}}); console.log('==',dims[0]); for (const x of (r.data.rows||[]).filter(x=>x.impressions>0)) console.log(x.keys.join(' ').replace(site,'/'), '클릭',x.clicks,'노출',x.impressions,'순위',x.position.toFixed(1)); }
