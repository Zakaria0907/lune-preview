const {test}=require("node:test");
const assert=require("node:assert/strict");
const checkIns=require("../docs/check-ins.js");
const tabStore=require("../docs/tab-store.js");

const jan1=Date.UTC(2026,0,1)/86400000;
const empty={period:false,time:null,moods:[],pain:null};
const full={period:false,time:"Evening",moods:["Low","Calm"],pain:"None"};

test("one summary per civil day, independent of labels, DOM and Map",()=>{
  const rows={};
  let today=jan1;
  const diary=checkIns({
    read:day=>rows[day],
    write:(day,entry)=>rows[day]=entry,
    remove:day=>delete rows[day]
  },()=>today);
  const draft=structuredClone(full);
  assert.ok(diary.save(jan1,draft));
  draft.moods.pop();
  diary.get(jan1).moods.reverse();
  assert.deepEqual(rows[jan1],full);
  assert.equal(diary.save(jan1,{...empty,pain:"No pain"}),false);
  assert.ok(diary.save(jan1,{...empty,pain:"None"}));
  assert.deepEqual(rows[jan1],{...empty,pain:"None"});
  today--;
  assert.equal(diary.remove(jan1),false);
  assert.equal(diary.save(jan1,full),false);
  assert.equal(diary.get(jan1).pain,"None");
  today++;
  assert.ok(diary.remove(jan1));
  assert.equal(diary.get(jan1),undefined);
});

test("invalid edits and invalid selections cannot erase or partially write",()=>{
  const diary=checkIns(tabStore(),()=>jan1);
  diary.save(jan1,full);
  for(const patch of [null,empty,{period:1},{time:"Night"},{pain:["None"]},{pain:"High"},
    {moods:"Low"},{moods:["Low","Low"]},{moods:["Low","Happy","Tense"]},
    {moods:["Mild"]},{moods:Array(1)},{extra:true}]){
    assert.equal(diary.save(jan1,patch && {...full,...patch}),false);
  }
  for(const day of [jan1+1,"1",null,NaN,0.5,-100000001]){
    assert.equal(diary.save(day,full),false);
    assert.equal(diary.markPeriod([jan1-1,day]),false);
    assert.equal(diary.remove(day),false);
  }
  assert.equal(diary.get(jan1-1),undefined);
  assert.deepEqual(diary.get(jan1),full);
});

test("published Map shapes round-trip; exact period dates can cross years",()=>{
  const details={when:"Evening",period:false,mood:["Low","Calm"],pain:"None"};
  const rows=new Map([
    [jan1-3,{period:true}], [jan1-2,details],
    [jan1,{when:null,period:true,mood:[],pain:null}],
    [jan1+1,{when:"Morning",period:false,mood:[],pain:"Severe"}]
  ]);
  const original=structuredClone(rows);
  const diary=checkIns(tabStore(rows),()=>jan1+2);
  assert.deepEqual(diary.get(jan1-2),full);
  assert.deepEqual(diary.get(jan1-3),{...empty,period:true});
  for(const day of rows.keys()) assert.ok(diary.save(day,diary.get(day)));
  assert.deepEqual(rows,original);
  assert.ok(diary.markPeriod(new Set([jan1+2,jan1-2,jan1])));
  assert.deepEqual(rows.get(jan1+2),{period:true});
  assert.deepEqual(rows.get(jan1-2),{...details,period:true});
  assert.deepEqual(rows.get(jan1),original.get(jan1));
  assert.equal(diary.get(jan1-1),undefined);
  assert.deepEqual(rows.get(jan1+1),original.get(jan1+1));
});

test("unknown records block replacement, deletion and the entire selection",()=>{
  const row={when:null,period:false,mood:[],pain:"Mild"};
  for(const bad of [null,undefined,{period:false},{...row,extra:true},
    {...row,when:"Night"},{...row,mood:"Calm"},{...row,pain:"Unknown"}]){
    const rows=new Map([[jan1,bad]]);
    const original=structuredClone(rows);
    const diary=checkIns(tabStore(rows),()=>jan1);
    assert.throws(()=>diary.get(jan1),/Unsupported/);
    assert.throws(()=>diary.save(jan1,full),/Unsupported/);
    assert.throws(()=>diary.markPeriod([jan1-1,jan1]),/Unsupported/);
    assert.throws(()=>diary.remove(jan1),/Unsupported/);
    assert.deepEqual(rows,original);
  }
});

const {localDiary}=tabStore;
const v1='{"version":1,"rows":[[20453,{"period":true}],[20454,{"when":"Evening","period":false,"mood":["Low","Calm"],"pain":"None"}]]}';
function fakeHost(value=null){
  return {localStorage:{
    value,writes:0,
    getItem(key){assert.equal(key,"loom.check-ins");return this.value;},
    setItem(key,data){assert.equal(key,"loom.check-ins");this.writes++;this.value=data;}
  }};
}

test("frozen v1 snapshot survives clock rollback, edits, reopen and deletion",()=>{
  const host=fakeHost(v1);
  const past=localDiary(host,checkIns,()=>jan1-1);
  assert.deepEqual(past.entries.get(jan1-1),{...empty,period:true});
  assert.deepEqual(past.entries.get(jan1),full);
  assert.equal(past.commit(d=>d.remove(jan1)),false);
  assert.equal(host.localStorage.writes,0);
  const open=()=>localDiary(host,checkIns,()=>jan1);
  const diary=open();
  assert.equal(diary.commit(d=>d.markPeriod([jan1,jan1-2])),true);
  assert.deepEqual(open().entries.get(jan1),{...full,period:true});
  assert.equal(diary.commit(d=>d.save(jan1-2,full)),true);
  assert.deepEqual(open().entries.get(jan1-2),full);
  assert.equal(diary.commit(d=>d.remove(jan1-2)),true);
  assert.equal(open().entries.get(jan1-2),undefined);
  assert.equal(host.localStorage.writes,3);
});

test("unsupported snapshots block the entire diary; other tabs cannot be overwritten",()=>{
  for(const value of ["{",v1.replace('":1,','":2,'),v1.replace('{','{"extra":1,'),
    v1.replace('20454','20453'),v1.replace('20454','1.5'),v1.replace('20454','0,1'),
    v1.replace('"Evening"','"Night"'),v1.replace('"pain"','"extra":1,"pain"')]){
    const host=fakeHost(v1);
    const old=localDiary(host,checkIns,()=>jan1);
    host.localStorage.value=value;
    const blocked=localDiary(host,checkIns,()=>jan1);
    assert.equal(blocked.issue,"unsupported");
    assert.equal(blocked.entries.get(jan1-1),undefined);
    assert.equal(blocked.commit(d=>d.save(jan1,full)),"unsupported");
    assert.equal(old.commit(d=>d.remove(jan1)),"stale");
    host.localStorage.value=null;
    assert.equal(old.commit(d=>d.remove(jan1)),"stale");
    assert.equal(host.localStorage.writes,0);
  }
});

test("failed multi-day writes publish nothing, including on first save",()=>{
  const host=fakeHost();
  const diary=localDiary(host,checkIns,()=>jan1);
  const mark=d=>d.markPeriod([jan1-1,jan1]);
  const storage=host.localStorage;
  const setItem=storage.setItem;
  storage.setItem=()=>{throw new Error("quota");};
  assert.equal(diary.commit(mark),"failed");
  assert.equal(storage.value,null);
  assert.equal(diary.entries.get(jan1-1),undefined);
  assert.equal(diary.entries.get(jan1),undefined);
  storage.setItem=setItem;
  assert.equal(diary.commit(mark),true);
  assert.equal(storage.writes,1);
  assert.equal(diary.entries.get(jan1).period,true);
  Object.defineProperty(host,"localStorage",{get(){throw new Error("denied");}});
  assert.equal(diary.commit(d=>d.remove(jan1)),"failed");
  const blocked=localDiary(host,checkIns,()=>jan1);
  assert.equal(blocked.issue,"unavailable");
  assert.equal(blocked.commit(mark),"unavailable");
});
