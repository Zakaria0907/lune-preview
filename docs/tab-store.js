"use strict";
// Bare marks stay sparse. Full forms retain explicitly unanswered fields.
const tabStore=(rows=new Map())=>{
  function read(day){
    if(!rows.has(day)) return;
    const row=rows.get(day);
    if(row && typeof row==="object" && !Array.isArray(row)){
      const count=Object.keys(row).length;
      if(count===1 && Object.hasOwn(row,"period") && row.period===true)
        return {period:true,time:null,moods:[],pain:null};
      const dotted=Object.hasOwn(row,"potential") && row.potential===true;
      if(count===1 && dotted) return {period:false,potential:true,time:null,moods:[],pain:null};
      if(count===(dotted?5:4) && ["period","when","mood","pain"].every(key=>Object.hasOwn(row,key)))
        return {period:row.period,time:row.when,moods:row.mood,pain:row.pain,...(dotted && {potential:true})};
    }
    throw new Error("Unsupported tab record");
  }
  function write(day,{period,time,moods,pain,potential}){
    const previous=rows.get(day);
    const bare=(period || potential) && time===null && !moods.length && pain===null;
    if(bare && (!previous || !Object.hasOwn(previous,"when"))) rows.set(day,potential?{potential}:{period});
    else rows.set(day,{when:time,period,mood:moods,pain,...(potential && {potential})});
  }
  return {read,write,remove:day=>rows.delete(day)};
};

const localDiary=(host,checkIns,today)=>{
  const key="loom.check-ins";
  let snapshot,issue=null;
  let rows=new Map();
  let entries=checkIns(tabStore(rows),today);
  try{
    snapshot=host.localStorage.getItem(key);
  }catch{
    issue="unavailable";
  }
  if(!issue && snapshot!==null){
    try{
      const data=JSON.parse(snapshot);
      if(![1,2].includes(data.version) || !Array.isArray(data.rows) || Object.keys(data).length!==2)
        throw new Error("Unsupported snapshot");
      for(const pair of data.rows){
        if(!Array.isArray(pair) || pair.length!==2 || rows.has(pair[0]))
          throw new Error("Unsupported row");
        const [day,row]=pair;
        rows.set(day,row);
        const entry=entries.get(day); // Validate even if today moved back.
        if(data.version===1 && entry.potential) throw new Error("Unsupported v1 record");
      }
    }catch{
      rows.clear();
      issue="unsupported";
    }
  }
  // Caller holds the write lock. tabStore replaces rows, never mutates them.
  function commit(change){
    if(issue) return issue;
    const staged=new Map(rows);
    const next=checkIns(tabStore(staged),today);
    try{
      const storage=host.localStorage;
      if(storage.getItem(key)!==snapshot) return "stale";
      if(change(next)!==true) return false;
      const value=JSON.stringify({version:2,rows:[...staged]});
      storage.setItem(key,value);
      snapshot=value;
      rows=staged;
      entries=next;
      return true;
    }catch{
      return "failed";
    }
  }
  return {get entries(){return entries;},issue,commit};
};
if(typeof module!=="undefined"){
  module.exports=tabStore;
  module.exports.localDiary=localDiary;
}
