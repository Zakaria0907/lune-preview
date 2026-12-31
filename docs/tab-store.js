"use strict";
// Keep the two existing wire shapes in memory and in local snapshots:
// a bare period mark, or a full form including explicitly unanswered fields.
const tabStore=(rows=new Map())=>{
  function read(day){
    if(!rows.has(day)) return;
    const row=rows.get(day);
    if(row && typeof row==="object" && !Array.isArray(row)){
      const count=Object.keys(row).length;
      if(count===1 && Object.hasOwn(row,"period") && row.period===true)
        return {period:true,time:null,moods:[],pain:null};
      if(count===4 && ["period","when","mood","pain"].every(key=>Object.hasOwn(row,key)))
        return {period:row.period,time:row.when,moods:row.mood,pain:row.pain};
    }
    throw new Error("Unsupported tab record");
  }
  function write(day,{period,time,moods,pain}){
    const previous=rows.get(day);
    const bare=period && time===null && !moods.length && pain===null;
    if(bare && (!previous || !Object.hasOwn(previous,"when"))) rows.set(day,{period});
    else rows.set(day,{when:time,period,mood:moods,pain});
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
      if(data.version!==1 || !Array.isArray(data.rows) || Object.keys(data).length!==2)
        throw new Error("Unsupported snapshot");
      for(const pair of data.rows){
        if(!Array.isArray(pair) || pair.length!==2 || rows.has(pair[0]))
          throw new Error("Unsupported row");
        const [day,row]=pair;
        rows.set(day,row);
        entries.get(day); // Validate the date and record, even if today moved back.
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
      const value=JSON.stringify({version:1,rows:[...staged]});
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
