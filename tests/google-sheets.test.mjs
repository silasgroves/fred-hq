import assert from 'node:assert/strict';
import {isClientId,spreadsheetId,readSpreadsheetMetadata} from '../src/google-sheets.js';
const id='abcdefghijklmnopqrst123';
assert.equal(spreadsheetId('https://docs.google.com/spreadsheets/d/'+id+'/edit#gid=0'),id);
assert.equal(spreadsheetId(id),id);
assert.throws(()=>spreadsheetId('https://evil.example/spreadsheets/d/'+id+'/edit'));
assert.equal(isClientId('123-abc.apps.googleusercontent.com'),true);
assert.equal(isClientId('https://google.com'),false);
const metadata=await readSpreadsheetMetadata(id,'fake-token',undefined,async(url,options)=>{
  assert.equal(url.hostname,'sheets.googleapis.com');
  assert.equal(url.searchParams.get('fields'),'properties(title),sheets(properties(title,sheetId))');
  assert.equal(options.headers.Authorization,'Bearer fake-token');assert.equal(options.cache,'no-store');
  return {ok:true,json:async()=>({properties:{title:'Test'},sheets:[{properties:{title:'Workouts'}}]})};
});
assert.deepEqual(metadata,{title:'Test',tabs:['Workouts']});
await assert.rejects(readSpreadsheetMetadata(id,'fake-token',undefined,async()=>({ok:false,status:403})),e=>e.status===403);
console.log('Google Sheets adapter tests passed');

const {readTrainingWorkbook}=await import('../src/google-sheets.js');
const {buildModel}=await import('../src/model.js');
let calls=0;
const result=await readTrainingWorkbook(id,'fake-token',undefined,async(url,options)=>{
  calls++;
  assert.equal(options.cache,'no-store');
  assert.equal(options.headers.Authorization,'Bearer fake-token');
  if(calls===1)return {ok:true,json:async()=>({properties:{title:'Synthetic workbook'},sheets:[{properties:{title:'Workout Log'}},{properties:{title:'Unexpected private tab'}}]})};
  assert.deepEqual(url.searchParams.getAll('ranges'),["'Workout Log'!A:Q"]);
  return {ok:true,json:async()=>({valueRanges:[{values:[['Workout ID','Date','Activity','Distance (m)'],['fake-1','2025-01-01','Erg','8,000']]}]})};
});
assert.equal(buildModel(result.data).workouts[0].distance,8000);
assert.equal(calls,2);
await assert.rejects(readTrainingWorkbook(id,'fake-token',undefined,async()=>({ok:false,status:403})),e=>e.status===403);
await assert.rejects(readTrainingWorkbook(id,'fake-token',undefined,async()=>({ok:true,json:async()=>({properties:{title:'Test'},sheets:[]})})),/not a compatible training workbook/);
console.log('Workbook adapter tests passed');
