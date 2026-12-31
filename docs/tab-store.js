"use strict";
// This demo's Map lasts only until reload. Keep its two existing wire shapes:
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
if(typeof module!=="undefined") module.exports=tabStore;
