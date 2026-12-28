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
