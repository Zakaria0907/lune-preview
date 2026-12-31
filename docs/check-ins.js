"use strict";
// Fixed stored IDs, not display text. None is an explicit answer; null isn't.
const storedTimes=Object.freeze(["Morning","Afternoon","Evening"]);
const noticeTimes=Object.freeze([...storedTimes,"Night"]);
const storedMoods=Object.freeze(["Calm","Happy","Low","Tense","Irritable","Anxious"]);
const storedSymptoms=Object.freeze(["Nausea","Bloating","Fatigue"]);
const storedPains=Object.freeze(["None","Mild","Moderate","Severe"]);

// Potential marks are explicit, not predictions. A missing day reads as undefined.
const checkIns=(store,today,policy={})=>{
  const maxMoods=policy.maxMoods ?? 2;
  const times=policy.times ? Object.freeze([...policy.times]) : storedTimes;
  const moods=Object.freeze(policy.moods ? [...policy.moods] : ["Irritable","Anxious","Low"]);
  const symptoms=policy.symptoms ? Object.freeze([...policy.symptoms]) : storedSymptoms;
  const pains=Object.freeze(policy.pains ? [...policy.pains] : ["None","Moderate","Severe"]);
  const civilDay=day=>Number.isInteger(day) && Math.abs(day)<=100000000;
  function writable(day){
    const now=today();
    return civilDay(day) && civilDay(now) && day<=now;
  }
  const details=entry=>entry.time!==null || entry.moods.length>0 || entry.symptoms.length>0 || entry.pain!==null;
  const choices=(values,ids,limit=ids.length)=>Array.isArray(values) && values.length<=limit &&
    new Set(values).size===values.length && [...values].every(id=>ids.includes(id));
  function valid(entry,stored=false){
    const dotted=stored && entry?.potential===true && entry.period===false;
    const start=entry?.period===true && entry.firstDay===true;
    const timed=start && noticeTimes.includes(entry.noticed);
    if(!entry || Object.keys(entry).length!==(dotted?6:5)+Number(start)+Number(timed) ||
      !["period","time","moods","pain","symptoms"].every(key=>Object.hasOwn(entry,key))) return false;
    const {period,time,moods:chosen,pain}=entry;
    return typeof period==="boolean" && (time===null || storedTimes.includes(time)) &&
      (pain===null || storedPains.includes(pain)) && choices(chosen,storedMoods,2) &&
      choices(entry.symptoms,storedSymptoms) &&
      (!stored || dotted || period || details(entry));
  }
  const copy=entry=>({...entry,moods:[...entry.moods],symptoms:[...entry.symptoms]});
  const unchanged=(values,saved)=>values.length===saved?.length && values.every(id=>saved.includes(id));
  function get(day){
    if(!civilDay(day)) throw new RangeError("Invalid civil day");
    const entry=store.read(day);
    if(entry===undefined) return;
    if(!valid(entry,true)) throw new Error("Unsupported check-in");
    return copy(entry);
  }
  function prepare(day,entry,clearPotential){
    if(!writable(day) || !valid(entry)) return null;
    const previous=get(day);
    const {time,moods:chosen,pain}=entry;
    if(time!==null && time!==previous?.time && !times.includes(time)) return null;
    if(pain!==null && pain!==previous?.pain && !pains.includes(pain)) return null;
    // Form order can differ from the saved order. Only new choices face today's policy.
    const sameMoods=unchanged(chosen,previous?.moods);
    if(!sameMoods && chosen.length>maxMoods) return null;
    if(chosen.some(id=>!moods.includes(id) && !previous?.moods.includes(id))) return null;
    if(entry.symptoms.some(id=>!symptoms.includes(id) && !previous?.symptoms.includes(id))) return null;
    // A mark alone can be switched off. Never erase independent answers with it.
    if(!entry.period && !details(entry)){
      if(previous?.period && !details(previous)) return copy(entry);
      if(!previous?.potential) return null;
      if(clearPotential===true ? details(previous) : !details(previous)) return null;
    }
    const next=copy(entry);
    if(sameMoods) next.moods=previous.moods;
    if(unchanged(entry.symptoms,previous?.symptoms)) next.symptoms=previous.symptoms;
    if(!entry.period && clearPotential!==true && previous?.potential) next.potential=true;
    return next;
  }
  const canSave=(day,entry,clearPotential)=>prepare(day,entry,clearPotential)!==null;
  function save(day,entry,clearPotential=false){
    const next=prepare(day,entry,clearPotential);
    if(!next) return false;
    if(!next.period && !next.potential && !details(next)) return remove(day);
    store.write(day,next);
    return true;
  }
  function selection(days){
    if(typeof days?.[Symbol.iterator]!=="function") return null;
    const dates=[...new Set(days)],now=today();
    if(!dates.length || !civilDay(now) || !dates.every(civilDay)) return null;
    // Inspect every selected date before writing any; never fill gaps.
    const targets=dates.map(day=>({day,entry:get(day),future:day>now}));
    if(targets.some(({future,entry})=>future && entry && (entry.period || details(entry)))) return null;
    const marked=targets.filter(({entry})=>entry?.period || entry?.potential);
    const unmark=marked.length>0;
    const changes=unmark?marked:targets;
    const potential=changes.filter(({entry,future})=>unmark?entry.potential:future).length;
    return {changes,plan:{unmark,period:changes.length-potential,potential}};
  }
  const plan=days=>selection(days)?.plan ?? null;
  function toggle(days){
    const action=selection(days);
    if(!action) return false;
    for(const {day,entry,future} of action.changes){
      if(action.plan.unmark && !details(entry)) store.remove(day);
      else{
        const next=entry || {time:null,moods:[],pain:null,symptoms:[]};
        next.period=!action.plan.unmark && !future;
        if(action.plan.unmark){
          delete next.potential;
          delete next.firstDay;
          delete next.noticed;
        }else if(future) next.potential=true;
        store.write(day,next);
      }
    }
    return true;
  }
  function remove(day){
    if(!writable(day) || !get(day)) return false;
    store.remove(day);
    return true;
  }
  return {get,canSave,save,plan,toggle,remove,times,noticeTimes,moods,pains,symptoms,maxMoods};
};
if(typeof module!=="undefined") module.exports=checkIns;
