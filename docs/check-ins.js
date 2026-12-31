"use strict";
// The store reads/writes one {period, time, moods, pain} per civil day and
// removes it only on request. A missing day reads as undefined, not a prediction.
const checkIns=(store,today)=>{
  // Stable option IDs, not display text. None is an explicit answer; null isn't.
  const times=Object.freeze(["Morning","Afternoon","Evening"]);
  const moods=Object.freeze(["Calm","Happy","Low","Tense"]);
  const pains=Object.freeze(["None","Mild","Moderate","Severe"]);
  const maxMoods=2;
  const civilDay=day=>Number.isInteger(day) && Math.abs(day)<=100000000;
  function writable(day){
    const now=today();
    return civilDay(day) && civilDay(now) && day<=now;
  }
  function valid(entry){
    if(!entry || Object.keys(entry).length!==4 ||
      !["period","time","moods","pain"].every(key=>Object.hasOwn(entry,key))) return false;
    const {period,time,moods:chosen,pain}=entry;
    return typeof period==="boolean" && (time===null || times.includes(time)) &&
      (pain===null || pains.includes(pain)) && Array.isArray(chosen) &&
      chosen.length<=maxMoods && new Set(chosen).size===chosen.length &&
      [...chosen].every(id=>moods.includes(id)) &&
      (period || time!==null || chosen.length>0 || pain!==null);
  }
  const copy=entry=>({...entry,moods:[...entry.moods]});
  function get(day){
    if(!civilDay(day)) throw new RangeError("Invalid civil day");
    const entry=store.read(day);
    if(entry===undefined) return;
    if(!valid(entry)) throw new Error("Unsupported check-in");
    return copy(entry);
  }
  const canSave=(day,entry)=>writable(day) && valid(entry);
  function save(day,entry){
    if(!canSave(day,entry)) return false;
    get(day); // Refuse to replace a record we cannot read.
    store.write(day,copy(entry));
    return true;
  }
  function markPeriod(days){
    const dates=[...new Set(days)];
    if(!dates.length || !dates.every(writable)) return false;
    // Read every selected date before writing any; never fill gaps.
    const entries=dates.map(day=>({time:null,moods:[],pain:null,...get(day),period:true}));
    dates.forEach((day,i)=>store.write(day,entries[i]));
    return true;
  }
  function remove(day){
    if(!writable(day) || !get(day)) return false;
    store.remove(day);
    return true;
  }
  return {get,canSave,save,markPeriod,remove,times,moods,pains,maxMoods};
};
if(typeof module!=="undefined") module.exports=checkIns;
