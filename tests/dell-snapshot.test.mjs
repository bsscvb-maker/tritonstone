import test from 'node:test';
import assert from 'node:assert/strict';
import {snapshot,summarize,serviceEnd,presentDell} from '../devices/dell-snapshot.mjs';
const r={serviceTag:'ABC1234',components:['8 GB LPDDR5','256 GB NVMe SSD','Windows 11 Pro','8 GB LPDDR5'].map(itemDescription=>({itemDescription})),entitlements:[
 {serviceLevelDescription:'Onsite Service',startDate:'2025-07-11',endDate:'2027-07-11T04:59:59Z'},
 {serviceLevelDescription:'Accidental damage',startDate:'2025-07-11',endDate:'2029-07-11'}]};
const doc={schema:1,refreshedUtc:'2026-12-16T12:00:00Z',assets:{ABC1234:r}};
test('rejects invalid, duplicate and mismatched records',()=>{for(const changes of [{invalid:true},{duplicated:true},{serviceTag:'XYZ1234'},{components:null}])assert.throws(()=>snapshot({...doc,assets:{ABC1234:{...r,...changes}}},Date.parse('2026-12-17')))});
test('matches only verified keys and marks stale snapshots',()=>{assert.equal(snapshot(doc,Date.parse('2026-12-17')).records.get('ABC1234'),r);assert.ok(snapshot(doc,Date.parse('2027-01-12')).stale)});
test('separates primary service from accidental protection',()=>{assert.equal(serviceEnd(r),'2027-07-11');assert.equal(serviceEnd(undefined),undefined)});
test('deduplicates factory item labels',()=>assert.deepEqual(summarize(r),[['Memory','8 GB LPDDR5'],['Storage','256 GB NVMe SSD'],['Operating system','Windows 11 Pro']]));
test('shows service periods and searches all components',()=>{
 const node=(type,text)=>({type,text,children:[],value:'',append(...x){this.children.push(...x)},replaceChildren(){this.children=[]},setAttribute(){},addEventListener(k,v){this[k]=v}});
 const body=node('section'),details=(b,t,rows)=>b.append({t,rows});
 presentDell(body,r,snapshot(doc,Date.parse('2026-12-17')),node,details);
 assert.equal(body.children[3].rows.length,2);
 const panel=body.children.at(-1),[,field,list]=panel.children;
 panel.open=true;panel.toggle();assert.equal(list.children[0].rows.length,4);
 field.value='nvme';field.input();assert.equal(list.children[0].rows.length,1);
});
