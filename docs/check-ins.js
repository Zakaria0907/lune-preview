"use strict";
// Potential marks are explicit, not predictions. A missing day reads as undefined.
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
  const details=entry=>entry.time!==null || entry.moods.length>0 || entry.pain!==null;
  function valid(entry,stored=false){
    const dotted=stored && entry?.potential===true && entry.period===false;
    if(!entry || Object.keys(entry).length!==(dotted?5:4) ||
      !["period","time","moods","pain"].every(key=>Object.hasOwn(entry,key))) return false;
    const {period,time,moods:chosen,pain}=entry;
    return typeof period==="boolean" && (time===null || times.includes(time)) &&
      (pain===null || pains.includes(pain)) && Array.isArray(chosen) &&
      chosen.length<=maxMoods && new Set(chosen).size===chosen.length &&
      [...chosen].every(id=>moods.includes(id)) &&
      (!stored || dotted || period || details(entry));
  }
  const copy=entry=>({...entry,moods:[...entry.moods]});
  function get(day){
    if(!civilDay(day)) throw new RangeError("Invalid civil day");
    const entry=store.read(day);
    if(entry===undefined) return;
    if(!valid(entry,true)) throw new Error("Unsupported check-in");
    return copy(entry);
  }
  function canSave(day,entry,clearPotential=false){
    if(!writable(day) || !valid(entry)) return false;
    const previous=get(day);
    if(entry.period || details(entry)) return true;
    // With no answers left, keep pink or clear a bare mark, never delete both.
    if(!previous?.potential) return false;
    return clearPotential===true ? !details(previous) : details(previous);
  }
  function save(day,entry,clearPotential=false){
    if(!canSave(day,entry,clearPotential)) return false;
    if(clearPotential===true && !entry.period && !details(entry)) return remove(day);
    const next=copy(entry);
    if(!entry.period && clearPotential!==true && get(day)?.potential) next.potential=true;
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
        const next=entry || {time:null,moods:[],pain:null};
        next.period=!action.plan.unmark && !future;
        if(action.plan.unmark) delete next.potential;
        else if(future) next.potential=true;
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
  return {get,canSave,save,plan,toggle,remove,times,moods,pains,maxMoods};
};
if(typeof module!=="undefined") module.exports=checkIns;
