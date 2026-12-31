"use strict";
// Bare marks stay sparse. Full forms retain explicitly unanswered fields.
const tabStore=(rows=new Map())=>{
  function read(day){
    if(!rows.has(day)) return;
    const row=rows.get(day);
    if(row && typeof row==="object" && !Array.isArray(row)){
      const count=Object.keys(row).length;
      if(count===1 && Object.hasOwn(row,"period") && row.period===true)
        return {period:true,time:null,moods:[],pain:null,symptoms:[]};
      const dotted=Object.hasOwn(row,"potential") && row.potential===true;
      if(count===1 && dotted) return {period:false,potential:true,time:null,moods:[],pain:null,symptoms:[]};
      if(["period","when","mood","pain"].every(key=>Object.hasOwn(row,key))){
        const {when,mood,symptoms=[],...rest}=row;
        if(Object.hasOwn(rest,"time") || Object.hasOwn(rest,"moods")) throw new Error("Unsupported tab record");
        return {...rest,time:when,moods:mood,symptoms};
      }
    }
    throw new Error("Unsupported tab record");
  }
  function write(day,{period,time,moods,pain,symptoms,potential,firstDay,noticed}){
    const previous=rows.get(day);
    const bare=(period || potential) && !firstDay && time===null && !moods.length && !symptoms.length && pain===null;
    if(bare && (!previous || !Object.hasOwn(previous,"when"))) rows.set(day,potential?{potential}:{period});
    else rows.set(day,{when:time,period,mood:moods,pain,...(symptoms.length && {symptoms}),
      ...(potential && {potential}),...(firstDay && {firstDay}),...(noticed && {noticed})});
  }
  return {read,write,remove:day=>rows.delete(day)};
};

const localDiary=(host,checkIns,today)=>{
  const key="loom.check-ins";
  // Decode both the original bytes and each proposed replacement. Never publish
  // the staging Map: a change callback can keep its writer after returning.
  function decode(raw){
    const rows=new Map();
    const {get,canSave,plan,times,noticeTimes,moods,pains,symptoms,maxMoods}=checkIns(tabStore(rows),today);
    if(raw!==null){
      const data=JSON.parse(raw);
      if(![1,2,3,4].includes(data.version) || !Array.isArray(data.rows) || Object.keys(data).length!==2)
        throw new Error("Unsupported snapshot");
      for(const pair of data.rows){
        if(!Array.isArray(pair) || pair.length!==2 || rows.has(pair[0]))
          throw new Error("Unsupported row");
        const [day,row]=pair;
        rows.set(day,row);
        const entry=get(day); // Validate even if today moved back.
        if(data.version<4 && entry.firstDay) throw new Error("Unsupported first day");
        if(data.version===1 && entry.potential) throw new Error("Unsupported v1 record");
        if(data.version<3 && (Object.hasOwn(row,"symptoms") ||
          entry.moods.some(id=>!["Calm","Happy","Low","Tense"].includes(id))))
          throw new Error("Unsupported v1/v2 record");
      }
    }
    return {rows,entries:Object.freeze({get,canSave,plan,times,noticeTimes,moods,pains,symptoms,maxMoods})};
  }
  let snapshot,current,locks,issue=null;
  try{
    snapshot=host.localStorage.getItem(key);
    current=decode(snapshot);
  }catch{
    issue=snapshot===undefined?"unavailable":"unsupported";
    current=decode(null);
  }
  try{
    if(host.navigator.locks?.request) locks=host.navigator.locks;
  }catch{locks=null}
  const blocked=issue || (!locks && "locks");
  async function commit(change,active=()=>true,onSaved){
    if(blocked) return blocked;
    let pending=true,saved=false;
    try{
      return await locks.request(key,{ifAvailable:true},lock=>{
        if(!pending || active()!==true || !lock) return "failed";
        pending=false;
        const storage=host.localStorage;
        if(storage.getItem(key)!==snapshot) return "stale";
        const staged=new Map(current.rows); // tabStore replaces rows, never mutates them.
        if(change(checkIns(tabStore(staged),today))!==true) return false;
        const value=JSON.stringify({version:4,rows:[...staged]});
        const next=decode(value);
        if(active()!==true) return "failed";
        if(storage.getItem(key)!==snapshot) return "stale";
        storage.setItem(key,value);
        snapshot=value;
        current=next;
        saved=true;
        // An interruption can arrive before the lock request promise settles.
        onSaved?.();
        return true;
      });
    }catch{
      return saved || "failed";
    }finally{
      pending=false;
    }
  }
  return {get entries(){return current.entries;},issue,blocked,commit};
};
if(typeof module!=="undefined"){
  module.exports=tabStore;
  module.exports.localDiary=localDiary;
}
