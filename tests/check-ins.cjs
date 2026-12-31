const {test}=require("node:test");
const assert=require("node:assert/strict");
const checkIns=require("../docs/check-ins.js");
const tabStore=require("../docs/tab-store.js");

const jan1=Date.UTC(2026,0,1)/86400000;
const empty={period:false,time:null,moods:[],pain:null,symptoms:[]};
const full={...empty,time:"Evening",moods:["Low","Calm"],pain:"None"};
const current={...full,moods:["Anxious","Irritable"],symptoms:["Fatigue","Nausea","Bloating"]};
const symptomOnly={...empty,symptoms:["Fatigue"]};

test("one summary per civil day, independent of labels, DOM and Map",()=>{
  const rows={};
  let today=jan1;
  const diary=checkIns({
    read:day=>rows[day],
    write:(day,entry)=>rows[day]=entry,
    remove:day=>delete rows[day]
  },()=>today);
  const draft=structuredClone(current);
  assert.ok(diary.save(jan1,draft));
  draft.moods.pop();
  draft.symptoms.pop();
  diary.get(jan1).moods.reverse();
  diary.get(jan1).symptoms.reverse();
  assert.deepEqual(rows[jan1],current);
  assert.equal(diary.save(jan1,{...empty,pain:"No pain"}),false);
  assert.ok(diary.save(jan1,{...empty,pain:"None"}));
  assert.deepEqual(rows[jan1],{...empty,pain:"None"});
  today--;
  assert.equal(diary.remove(jan1),false);
  assert.equal(diary.save(jan1,current),false);
  assert.equal(diary.get(jan1).pain,"None");
  today++;
  assert.ok(diary.remove(jan1));
  assert.equal(diary.get(jan1),undefined);
});

test("each nonempty combination of moods, symptoms and pain can stand alone",()=>{
  for(const moods of [[],current.moods]) for(const symptoms of [[],current.symptoms]) for(const pain of [null,"None"]){
    const diary=checkIns(tabStore(),()=>jan1);
    const draft={...empty,moods,symptoms,pain};
    const answered=!!(moods.length || symptoms.length || pain);
    assert.equal(diary.save(jan1,draft),answered);
    assert.deepEqual(diary.get(jan1),answered?draft:undefined);
  }
});

test("invalid edits and invalid selections cannot erase or partially write",()=>{
  const diary=checkIns(tabStore(),()=>jan1);
  assert.ok(diary.save(jan1,current));
  assert.equal(diary.save(jan1,{period:true,time:null,moods:[],pain:null}),false);
  for(const patch of [null,empty,{period:1},{time:"Night"},{pain:["None"]},{pain:"High"},
    {moods:"Low"},{moods:["Low","Low"]},{moods:["Low","Irritable","Anxious"]},
    {symptoms:"Fatigue"},{symptoms:null},{symptoms:["Low"]},{symptoms:["Nausea","Nausea"]},
    {symptoms:Array(1)},{symptoms:[...current.symptoms,"Fatigue"]},
    {moods:["Mild"]},{moods:Array(1)},{extra:true},{potential:true}]){
    assert.equal(diary.save(jan1,patch && {...current,...patch}),false);
  }
  for(const day of [jan1+1,"1",null,NaN,0.5,-100000001]){
    assert.equal(diary.save(day,current),false);
    if(day!==jan1+1) assert.equal(diary.toggle([jan1-1,day]),false);
    assert.equal(diary.remove(day),false);
  }
  assert.equal(diary.get(jan1-1),undefined);
  assert.deepEqual(diary.get(jan1),current);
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
  assert.ok(diary.toggle(new Set([jan1+2,jan1-2])));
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
    assert.throws(()=>diary.toggle([jan1-1,jan1]),/Unsupported/);
    assert.throws(()=>diary.remove(jan1),/Unsupported/);
    assert.deepEqual(rows,original);
  }
});

const {localDiary}=tabStore;
const v1='{"version":1,"rows":[[20453,{"period":true}],[20454,{"when":"Evening","period":false,"mood":["Low","Calm"],"pain":"None"}]]}';
function fakeHost(value=null){
  return {navigator:{locks:{request:async(key,options,grant)=>{
    assert.equal(key,"loom.check-ins");
    assert.deepEqual(options,{ifAvailable:true});
    return grant({name:key});
  }}},localStorage:{
    value,writes:0,
    getItem(key){assert.equal(key,"loom.check-ins");return this.value;},
    setItem(key,data){assert.equal(key,"loom.check-ins");this.writes++;this.value=data;}
  }};
}

const v2='{"version":2,"rows":[[20453,{"period":true}],[20454,{"when":"Evening","period":false,"mood":["Low","Calm"],"pain":"None"}],[20455,{"potential":true}],[20456,{"when":"Afternoon","period":false,"mood":["Happy","Tense"],"pain":null,"potential":true}]]}';
const v3='{"version":3,"rows":[[20454,{"when":"Evening","period":false,"mood":["Anxious","Irritable"],"pain":"None","symptoms":["Fatigue","Nausea","Bloating"]}],[20455,{"when":null,"period":false,"mood":[],"pain":null,"symptoms":["Fatigue"]}]]}';
test("a first day needs confirmed bleeding but not a time; no inference across dates",async()=>{
  const host=fakeHost(), open=()=>localDiary(host,checkIns,()=>jan1+1);
  const diary=open(), period={...empty,period:true}, start={...period,firstDay:true};
  assert.deepEqual(diary.entries.noticeTimes,["Morning","Afternoon","Evening","Night"]);
  for(const bad of [{...empty,firstDay:true},{...start,firstDay:false},{...period,noticed:"Night"},
    {...start,noticed:null},{...start,noticed:"Unknown"},{...start,time:"Night"}]){
    assert.equal(diary.entries.canSave(jan1,bad),false);
  }
  assert.equal(await diary.commit(d=>d.save(jan1+1,period)),true);
  assert.equal(await diary.commit(d=>d.save(jan1,start)),true);
  assert.deepEqual(open().entries.get(jan1),start);
  assert.deepEqual(open().entries.get(jan1+1),period);
  assert.equal(open().entries.get(jan1-1),undefined);
  for(const noticed of diary.entries.noticeTimes){
    assert.equal(await diary.commit(d=>d.save(jan1,{...start,noticed})),true);
    assert.deepEqual(open().entries.get(jan1),{...start,noticed});
  }
  assert.equal(await diary.commit(d=>d.save(jan1,empty)),true);
  assert.equal(open().entries.get(jan1),undefined);
  assert.deepEqual(open().entries.get(jan1+1),period);
});

test("first notice is separate from v1–v3 time; unmark never removes independent answers",async()=>{
  for(const raw of [v1,v2,v3]){
    const host=fakeHost(raw), open=()=>localDiary(host,checkIns,()=>jan1+2);
    const diary=open(), original=diary.entries.get(jan1);
    const marked={...original,period:true,firstDay:true,noticed:"Night"};
    assert.equal(await diary.commit(d=>d.save(jan1,marked)),true);
    assert.deepEqual(open().entries.get(jan1),marked);
    const saved=JSON.parse(host.localStorage.value);
    assert.equal(saved.version,4);
    const version=JSON.parse(raw).version;
    const older=fakeHost(JSON.stringify({...saved,version}));
    assert.equal(localDiary(older,checkIns,()=>jan1).issue,"unsupported");
    assert.equal(await diary.commit(d=>d.save(jan1,original)),true);
    assert.deepEqual(open().entries.get(jan1),original);
    assert.equal(await diary.commit(d=>d.save(jan1,marked)),true);
    assert.equal(await diary.commit(d=>d.save(jan1-3,{...empty,period:true,firstDay:true})),true);
    assert.equal(await diary.commit(d=>d.toggle([jan1-3,jan1])),true);
    assert.equal(open().entries.get(jan1-3),undefined);
    assert.deepEqual(open().entries.get(jan1),original);
  }
});

test("v3 choices are independent; tighter inputs preserve saved order in both groups",async()=>{
  const host=fakeHost(v3);
  const open=()=>localDiary(host,checkIns,()=>jan1+1);
  const {entries}=open();
  assert.deepEqual(entries.moods,["Irritable","Anxious","Low"]);
  assert.deepEqual(entries.symptoms,["Nausea","Bloating","Fatigue"]);
  assert.equal(entries.maxMoods,2);
  assert.ok(Object.isFrozen(entries.moods) && Object.isFrozen(entries.symptoms));
  assert.deepEqual(entries.get(jan1),current);
  assert.deepEqual(entries.get(jan1+1),symptomOnly);
  const edit=entries.get(jan1);
  edit.time="Morning";
  edit.moods.reverse();
  edit.symptoms.reverse();
  assert.deepEqual(entries.get(jan1),current);
  const tighter=(store,today)=>checkIns(store,today,{maxMoods:1,moods:["Low"],symptoms:["Nausea"]});
  const diary=localDiary(host,tighter,()=>jan1+1);
  assert.equal(diary.entries.canSave(jan1-1,symptomOnly),false);
  assert.equal(host.localStorage.writes,0);
  assert.equal(await diary.commit(d=>d.save(jan1,edit)),true);
  assert.deepEqual(open().entries.get(jan1),{...current,time:"Morning"});
  assert.deepEqual(open().entries.get(jan1+1),symptomOnly);
});

test("Mild survives unrelated edits only on its original day until cleared or replaced",async()=>{
  for(const raw of [v1,v2,v3]) for(const pain of [null,"None","Moderate","Severe"]){
    const host=fakeHost(raw.replace('"None"','"Mild"'));
    const open=()=>localDiary(host,checkIns,()=>jan1+2);
    const diary=open();
    assert.deepEqual(diary.entries.pains,["None","Moderate","Severe"]);
    const edit={...diary.entries.get(jan1),time:"Morning"};
    assert.equal(edit.pain,"Mild");
    assert.equal(diary.entries.canSave(jan1-2,{...empty,pain:"Mild"}),false);
    assert.ok(await diary.commit(d=>d.save(jan1,edit)));
    assert.deepEqual(open().entries.get(jan1),edit);
    assert.ok(await diary.commit(d=>d.save(jan1,{...edit,pain})));
    assert.deepEqual(open().entries.get(jan1),{...edit,pain});
    assert.equal(open().entries.canSave(jan1,edit),false);
  }
});

test("retired moods can only be kept on their original day, never added back",async()=>{
  const host=fakeHost(v2);
  const open=()=>localDiary(host,checkIns,()=>jan1+2);
  const diary=open();
  for(const id of ["Calm","Happy","Tense"]){
    assert.equal(diary.entries.canSave(jan1-2,{...empty,moods:[id]}),false);
  }
  assert.equal(diary.entries.canSave(jan1,{...empty,moods:["Tense"]}),false);
  const edit={...symptomOnly,moods:["Tense","Happy"],pain:"None"};
  assert.equal(await diary.commit(d=>d.save(jan1+2,edit)),true);
  assert.deepEqual(open().entries.get(jan1+2),{...edit,moods:["Happy","Tense"],potential:true});
  assert.equal(await diary.commit(d=>d.save(jan1+2,{...edit,moods:["Happy","Low"]})),true);
  assert.equal(open().entries.canSave(jan1+2,edit),false);
});

test("stricter new answers never reinterpret v1/v2 history",async()=>{
  const stricter=(store,today)=>checkIns(store,today,{maxMoods:1,times:["Morning"],moods:["Happy","Calm"],pains:["Mild"]});
  for(const raw of [v1,v2]){
    const host=fakeHost(raw);
    const open=()=>localDiary(host,stricter,()=>jan1+2);
    const diary=open();
    assert.equal(diary.issue,null);
    assert.equal(diary.entries.maxMoods,1);
    assert.throws(()=>diary.entries.moods.push("Low"),TypeError);
    assert.deepEqual(diary.entries.get(jan1),full);
    assert.deepEqual(diary.entries.get(jan1-1),{...empty,period:true});
    for(const patch of [{moods:["Calm","Happy"]},{moods:["Low"]},{time:"Evening"},{pain:"None"}]){
      assert.equal(await diary.commit(d=>d.save(jan1-2,{...empty,...patch})),false);
    }
    assert.equal(host.localStorage.writes,0);
    assert.equal(await diary.commit(d=>d.toggle([jan1-2])),true);
    assert.equal(JSON.parse(host.localStorage.value).version,4);
    assert.deepEqual(JSON.parse(host.localStorage.value).rows.slice(0,-1),JSON.parse(raw).rows);
    assert.equal(await diary.commit(d=>d.save(jan1,{...full,moods:["Calm","Low"],time:"Morning"})),true);
    assert.deepEqual(open().entries.get(jan1),{...full,time:"Morning"});
    if(raw===v2){
      assert.deepEqual(open().entries.get(jan1+1),{...empty,potential:true});
      assert.deepEqual(open().entries.get(jan1+2),{...empty,potential:true,time:"Afternoon",moods:["Happy","Tense"]});
    }
  }
});

test("only a successful commit publishes changes, even if the staged writer escapes",async()=>{
  const host=fakeHost(v1), diary=localDiary(host,checkIns,()=>jan1);
  const {entries}=diary;
  assert.throws(()=>entries.remove(jan1-1),TypeError);
  assert.throws(()=>entries.save(jan1-2,full),TypeError);
  assert.throws(()=>entries.toggle([jan1]),TypeError);
  entries.get(jan1).moods.pop();
  let retained;
  assert.equal(await diary.commit(d=>{retained=d;return d.save(jan1,{...full,time:"Morning"})}),true);
  retained.remove(jan1-1);
  assert.ok(retained.save(jan1-2,current));
  assert.deepEqual(diary.entries.get(jan1-1),{...empty,period:true});
  assert.equal(diary.entries.get(jan1-2),undefined);
  assert.equal(await diary.commit(d=>d.toggle([jan1+1])),true);
  const reopened=localDiary(host,checkIns,()=>jan1);
  assert.deepEqual(reopened.entries.get(jan1-1),{...empty,period:true});
  assert.deepEqual(reopened.entries.get(jan1),{...full,time:"Morning"});
  assert.equal(reopened.entries.get(jan1-2),undefined);
});

test("invalid staged output cannot replace the last readable snapshot",async()=>{
  const host=fakeHost(v1);
  // Simulate a writer producing a value this version cannot read back.
  const broken=(store,today)=>({...checkIns(store,today),save(day){
    store.write(day,{...full,pain:"Unknown"});
    return true;
  }});
  const diary=localDiary(host,broken,()=>jan1);
  assert.equal(await diary.commit(d=>d.save(jan1,full)),"failed");
  assert.equal(host.localStorage.writes,0);
  assert.equal(host.localStorage.value,v1);
  assert.deepEqual(diary.entries.get(jan1),full);
});

test("missing, denied or revoked locks never publish a late change",async()=>{
  const host=fakeHost(v1), locks=host.navigator.locks;
  const open=()=>localDiary(host,checkIns,()=>jan1);
  const mark=d=>d.toggle([jan1]);
  let late;
  for(const request of [undefined,()=>{throw Error()},(k,o,f)=>f(null),
    (k,o,f)=>{late=f;return Promise.reject(Error())}]){
    locks.request=request;
    assert.equal(await open().commit(mark),request?"failed":"locks");
  }
  late({});
  const diary=open();
  locks.request=(k,o,f)=>new Promise(resolve=>{late=()=>resolve(f({}))});
  let active=true;
  const pending=diary.commit(mark,()=>active);
  active=false;
  late();
  assert.equal(await pending,"failed");
  assert.equal(host.localStorage.value,v1);
  assert.equal(host.localStorage.writes,0);
  assert.deepEqual(diary.entries.get(jan1),full);
});

test("success is visible before the lock request settles",async()=>{
  const host=fakeHost(v1);
  let release,visible;
  host.navigator.locks.request=(key,options,grant)=>new Promise(resolve=>{
    const result=grant({name:key});
    release=()=>resolve(result);
  });
  const diary=localDiary(host,checkIns,()=>jan1);
  const pending=diary.commit(d=>d.toggle([jan1+1]),()=>true,()=>{
    visible=diary.entries.get(jan1+1);
  });
  assert.equal(host.localStorage.writes,1);
  assert.deepEqual(visible,{...empty,potential:true});
  release();
  assert.equal(await pending,true);
});

test("recheck expiry and stale bytes immediately before publishing a staged edit",async()=>{
  const host=fakeHost(v1), diary=localDiary(host,checkIns,()=>jan1);
  let now=0;
  assert.equal(await diary.commit(d=>{
    const changed=d.remove(jan1-1);
    now=300000;
    return changed;
  },()=>now<300000),"failed");
  assert.equal(await diary.commit(d=>{
    host.localStorage.value=v2;
    return d.toggle([jan1]);
  }),"stale");
  assert.equal(host.localStorage.writes,0);
  assert.equal(host.localStorage.value,v2);
  assert.deepEqual(diary.entries.get(jan1-1),{...empty,period:true});
  assert.deepEqual(diary.entries.get(jan1),full);
});

test("frozen v1 snapshot survives clock rollback, edits, reopen and deletion",async()=>{
  const host=fakeHost(v1);
  const past=localDiary(host,checkIns,()=>jan1-1);
  assert.deepEqual(past.entries.get(jan1-1),{...empty,period:true});
  assert.deepEqual(past.entries.get(jan1),full);
  assert.equal(await past.commit(d=>d.remove(jan1)),false);
  assert.equal(past.entries.plan([jan1-2,jan1]),null);
  assert.equal(await past.commit(d=>d.toggle([jan1-2,jan1])),false);
  assert.equal(host.localStorage.writes,0);
  const open=()=>localDiary(host,checkIns,()=>jan1);
  const diary=open();
  assert.equal(await diary.commit(d=>d.toggle([jan1,jan1-2,jan1+1])),true);
  assert.equal(JSON.parse(host.localStorage.value).version,4);
  assert.deepEqual(open().entries.get(jan1-1),{...empty,period:true});
  assert.deepEqual(open().entries.get(jan1+1),{...empty,potential:true});
  assert.deepEqual(open().entries.get(jan1),{...full,period:true});
  assert.equal(await diary.commit(d=>d.save(jan1-2,current)),true);
  assert.deepEqual(open().entries.get(jan1-2),current);
  assert.equal(await diary.commit(d=>d.remove(jan1-2)),true);
  assert.equal(open().entries.get(jan1-2),undefined);
  assert.equal(host.localStorage.writes,3);
});

test("unsupported snapshots block the entire diary; other tabs cannot be overwritten",async()=>{
  for(const value of ["{",v1.replace('":1,','":5,'),v1.replace('"period":true','"potential":true'),
    ...[v1,v2].flatMap(raw=>[raw.replace('"Calm"','"Anxious"'),raw.replace('"Calm"','"Irritable"'),
      raw.replace('"pain"','"symptoms":[],"pain"'),raw.replace('"pain"','"symptoms":["Fatigue"],"pain"')]),
    v3.replace('"Anxious"','"Nausea"'),v3.replace('"Nausea"','"Fatigue"'),v3.replace('"Nausea"','"Low"'),
    v3.replace('["Fatigue"]','null'),v3.replace('["Fatigue"]','"Fatigue"'),
    ...[{period:true,symptoms:["Nausea"]},{potential:true,symptoms:[]}]
      .map(row=>JSON.stringify({version:3,rows:[[jan1,row]]})),
    ...[{firstDay:false},{noticed:"Morning"},{firstDay:true,noticed:"Late"},{time:null},{moods:[]}]
      .map(extra=>JSON.stringify({version:4,rows:[[jan1,{period:true,when:null,mood:[],pain:null,...extra}]]})),
    ...[{potential:false},{potential:true,period:true},{potential:true,extra:1},
      {period:true,potential:true,when:null,mood:[],pain:null},
      {period:false,potential:false,when:null,mood:[],pain:"None"}]
      .map(row=>JSON.stringify({version:2,rows:[[jan1,row]]})),v1.replace('{','{"extra":1,'),
    v1.replace('20454','20453'),v1.replace('20454','1.5'),v1.replace('20454','0,1'),
    v2.replace('"Calm"','"Happy","Calm"'),v2.replace('"Tense"','"Angry"'),
    v1.replace('"Evening"','"Night"'),v1.replace('"pain"','"extra":1,"pain"')]){
    const host=fakeHost(v1);
    const old=localDiary(host,checkIns,()=>jan1);
    host.localStorage.value=value;
    const blocked=localDiary(host,checkIns,()=>jan1);
    assert.equal(blocked.issue,"unsupported");
    assert.equal(blocked.entries.get(jan1-1),undefined);
    assert.equal(blocked.entries.get(jan1),undefined);
    assert.equal(await blocked.commit(d=>d.save(jan1,full)),"unsupported");
    assert.equal(await old.commit(d=>d.remove(jan1)),"stale");
    host.localStorage.value=null;
    assert.equal(await old.commit(d=>d.remove(jan1)),"stale");
    assert.equal(host.localStorage.writes,0);
  }
});

test("failed multi-day writes publish nothing, including on first save",async()=>{
  const host=fakeHost();
  const diary=localDiary(host,checkIns,()=>jan1);
  const mark=d=>d.toggle([jan1-1,jan1,jan1+1]);
  const storage=host.localStorage;
  const setItem=storage.setItem;
  storage.setItem=()=>{throw new Error("quota");};
  assert.equal(await diary.commit(mark),"failed");
  assert.equal(storage.value,null);
  assert.equal(diary.entries.get(jan1-1),undefined);
  assert.equal(diary.entries.get(jan1),undefined);
  assert.equal(diary.entries.get(jan1+1),undefined);
  storage.setItem=setItem;
  assert.equal(await diary.commit(mark),true);
  assert.equal(storage.writes,1);
  assert.equal(diary.entries.get(jan1).period,true);
  assert.equal(diary.entries.get(jan1+1).potential,true);
  const stale=localDiary(host,checkIns,()=>jan1);
  assert.equal(await diary.commit(mark),true);
  assert.equal(diary.entries.get(jan1),undefined);
  assert.equal(diary.entries.get(jan1+1),undefined);
  assert.equal(await stale.commit(mark),"stale");
  assert.equal(stale.entries.get(jan1+1).potential,true);
  assert.equal(storage.writes,2);
  Object.defineProperty(host,"localStorage",{get(){throw new Error("denied");}});
  assert.equal(await diary.commit(d=>d.remove(jan1)),"failed");
  const blocked=localDiary(host,checkIns,()=>jan1);
  assert.equal(blocked.issue,"unavailable");
  assert.equal(await blocked.commit(mark),"unavailable");
});

test("mixed toggles clear only selected marks, preserving details and explicit No pain",()=>{
  const diary=checkIns(tabStore(),()=>jan1);
  const none={...empty,pain:"None"};
  diary.save(jan1,none);
  diary.save(jan1-1,symptomOnly);
  diary.save(jan1-2,current);
  const days=[jan1-1,jan1,jan1,jan1+1,jan1+3];
  assert.equal(diary.plan([]),null);
  assert.equal(diary.plan([jan1,NaN]),null);
  assert.deepEqual(diary.plan(days),{unmark:false,period:2,potential:2});
  assert.ok(diary.toggle(days));
  assert.deepEqual(diary.get(jan1),{...none,period:true});
  assert.deepEqual(diary.get(jan1-1),{...symptomOnly,period:true});
  const selected=[jan1-2,jan1-1,jan1,jan1+1,jan1+2];
  assert.deepEqual(diary.plan(selected),{unmark:true,period:2,potential:1});
  assert.ok(diary.toggle(selected));
  assert.deepEqual(diary.get(jan1-2),current);
  assert.deepEqual(diary.get(jan1-1),symptomOnly);
  assert.deepEqual(diary.get(jan1),none);
  assert.equal(diary.save(jan1-1,empty),false);
  assert.equal(diary.get(jan1+1),undefined);
  assert.equal(diary.get(jan1+2),undefined);
  assert.deepEqual(diary.get(jan1+3),{...empty,potential:true});
  assert.ok(diary.toggle([jan1+3]));
  assert.equal(diary.get(jan1+3),undefined);
});

test("potential survives time and unrelated edits until explicitly confirmed or cleared",async()=>{
  const host=fakeHost();
  let today=jan1-1;
  const open=()=>localDiary(host,checkIns,()=>today);
  const diary=open();
  assert.ok(await diary.commit(d=>d.toggle([jan1,jan1+1,jan1+2])));
  assert.equal(diary.entries.canSave(jan1,empty,true),false);
  assert.equal(await diary.commit(d=>d.save(jan1,{...empty,period:true})),false);
  assert.equal(await diary.commit(d=>d.remove(jan1)),false);
  today+=10000;
  assert.deepEqual(open().entries.plan([jan1]),{unmark:true,period:0,potential:1});
  assert.equal(diary.entries.canSave(jan1,empty),false);
  assert.ok(await diary.commit(d=>d.save(jan1,{...empty,pain:"None"})));
  assert.ok(await diary.commit(d=>d.save(jan1,empty)),"deselect the last detail without removing pink");
  assert.deepEqual(open().entries.get(jan1),{...empty,potential:true});
  assert.equal(diary.entries.canSave(jan1,empty,true),true);
  assert.ok(await diary.commit(d=>d.save(jan1,empty,true)));
  assert.equal(open().entries.get(jan1),undefined);
  assert.equal(diary.entries.canSave(jan1,empty,true),false);
  for(const day of [jan1+1,jan1+2]){
    assert.ok(await diary.commit(d=>d.save(day,symptomOnly)));
    assert.deepEqual(open().entries.get(day),{...symptomOnly,potential:true});
    assert.equal(diary.entries.canSave(day,empty,true),false);
  }
  assert.ok(await diary.commit(d=>d.save(jan1+1,symptomOnly,true)));
  assert.deepEqual(open().entries.get(jan1+1),symptomOnly);
  assert.ok(await diary.commit(d=>d.save(jan1+2,{...symptomOnly,period:true})));
  assert.deepEqual(open().entries.get(jan1+2),{...symptomOnly,period:true});
});

test("rollback protects logged future data, even alongside a potential",()=>{
  let today=jan1-1;
  const diary=checkIns(tabStore(),()=>today);
  diary.toggle([jan1,jan1+1]);
  today=jan1+2;
  diary.save(jan1,symptomOnly);
  diary.save(jan1+2,{...empty,period:true});
  today=jan1-1;
  for(const day of [jan1,jan1+2]){
    const days=[jan1+1,day];
    assert.equal(diary.plan(days),null);
    assert.equal(diary.toggle(days),false);
    assert.deepEqual(diary.get(jan1+1),{...empty,potential:true});
  }
  assert.deepEqual(diary.get(jan1),{...symptomOnly,potential:true});
  assert.deepEqual(diary.get(jan1+2),{...empty,period:true});
});
