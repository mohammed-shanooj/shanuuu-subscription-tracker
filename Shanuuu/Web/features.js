"use strict";
// Version 1.1: local trial preview, renewal forecasts, and native reminder bridge.
const trialLength=3*24*60*60*1000;
const trialKey="shanuuu-trial-start-v1";
const paidPlans=[["1 month",99],["3 months",299],["6 months",599],["1 year",999]];
let trialStart=Number(window.__shanuuuTrialStart)||0;
if(!window.webkit?.messageHandlers?.startTrial){try{trialStart=Number(localStorage.getItem(trialKey))||0}catch{}}
let reminderStatus={authorization:"unknown",pending:0,total:0};
function trialEnd(){return trialStart?trialStart+trialLength:0}
function trialActive(){return trialStart>0&&Date.now()<trialEnd()}
function trialLabel(){return trialActive()?"Trial active":trialStart?"Trial ended":"3-day free trial"}
function trialEndLabel(){return trialStart?new Date(trialEnd()).toLocaleString("en-IN",{dateStyle:"medium",timeStyle:"short"}):""}
function mayAdd(){if(trialActive())return true;membership();return false}
function membership(){
 openSheet('<div class="sheet-header"><h2>Shanuuu’s membership</h2><button class="close" data-close aria-label="Close">×</button></div>'+
 '<div class="membership-hero"><span class="pill">'+esc(trialLabel())+'</span><h2>Track every subscription.</h2><p>'+(trialStart?(trialActive()?'Your trial ends '+esc(trialEndLabel())+'.':'Your trial ended '+esc(trialEndLabel())+'.'):'Try the tracker for three days. No payment details, no automatic charge.')+'</p>'+(!trialStart?'<button class="primary" data-start-trial>Start 3-day free trial</button>':'')+'</div>'+
 '<h3 class="membership-heading">Choose a paid plan</h3><div class="membership-grid">'+paidPlans.map(([period,price])=>'<div class="paid-card"><span>'+period+'</span><strong>₹'+price+'</strong><button class="secondary" disabled>Checkout unavailable</button></div>').join("")+'</div>'+
 '<div class="note">Paid checkout is not connected yet. No payment will be taken. After your trial ends, you can still view, export, restore or remove your saved plans. New plans and edits require an active trial or future verified membership.</div>');
}
function setTrialStart(value){trialStart=Number(value)||0;render();membership();syncReminders(true)}
window.receiveTrialStart=setTrialStart;
function activateTrial(){
 if(trialStart)return membership();
 if(window.webkit?.messageHandlers?.startTrial)window.webkit.messageHandlers.startTrial.postMessage({});
 else {const n=Date.now();try{localStorage.setItem(trialKey,String(n))}catch{};setTrialStart(n)}
}
// Dates use the original billing anchor, not the previous clamped date.
// E.g. January 31 -> February 28 -> March 31.
function forecast(i,start=today(),end=addMonths(start,12)){
 if(!i||i.type==="cancelled"||!validDate(i.date))return [];
 const recurring=i.type==="recurring"&&i.auto,trialRecurring=i.type==="trial"&&i.auto;
 let out=[],n=0,anchor=validDate(i.anchor)?i.anchor:i.date;
 if(!recurring&&!trialRecurring)return i.date>=start&&i.date<=end?[{...i,eventKind:i.type==="trial"?"Trial ends":"Expires"}]:[];
 // A trial's first date is its trial-end/first-charge date; subsequent dates are projected.
 if(trialRecurring)anchor=i.date;
 const cycle=cycleMonths(i.cycle);
 while(n<1200){
  const date=addMonths(anchor,cycle*n);
  if(date>end)break;
  if(date>=start&&date>=i.date){
   const isTrial=trialRecurring&&date===i.date;
   out.push({...i,date,eventKind:isTrial?"Trial ends / first charge":"Renews",...(trialRecurring&&!isTrial?{type:"recurring",amount:i.renewal||0}:{} )});
  }
  n++;
 }
 return out;
}
function nextEvent(i){return forecast(i,today(),addMonths(today(),24))[0]||i}
function upcomingEvents(items=data.items,start=today(),end=addMonths(start,12)){
 return items.flatMap(i=>forecast(i,start,end)).sort((a,b)=>a.date.localeCompare(b.date)||a.name.localeCompare(b.name));
}
function schedulePanel(items,heading="Next 12 months",s=today()){
 const events=upcomingEvents(items,s,addMonths(s,12));
 const months=[];
 for(let n=0;n<12;n++){
   const date=addMonths(s,n),key=date.slice(0,7);
   const rows=events.filter(i=>i.date.slice(0,7)===key);
   months.push('<details class="forecast-month" '+(n===0?'open':'')+'><summary>'+esc(asDate(key+"-01").toLocaleDateString("en-IN",{month:"long",year:"numeric"}))+'<small>'+rows.length+' date'+(rows.length===1?'':'s')+'</small></summary>'+(rows.length?rows.map(i=>'<div class="forecast-row"><span>'+esc(dateFmt(i.date))+'</span><div><b>'+esc(i.name)+'</b><small>'+esc(i.eventKind||dateLabel(i))+'</small></div><span>'+esc(priceLabel(i))+'</span></div>').join(""):'<p class="tiny no-dates">No renewals or expiries</p>')+'</details>');
 }
 // Include last partial month if the 12-month anniversary crosses into a 13th calendar month.
 const anniversary=addMonths(s,12);
 const tail=events.filter(i=>i.date.slice(0,7)===anniversary.slice(0,7));
 if(tail.length)months.push('<details class="forecast-month"><summary>'+esc(asDate(anniversary.slice(0,7)+"-01").toLocaleDateString("en-IN",{month:"long",year:"numeric"}))+'<small>Through '+esc(dateFmt(anniversary))+'</small></summary>'+tail.map(i=>'<div class="forecast-row"><span>'+esc(dateFmt(i.date))+'</span><div><b>'+esc(i.name)+'</b><small>'+esc(i.eventKind||dateLabel(i))+'</small></div><span>'+esc(priceLabel(i))+'</span></div>').join("")+'</details>');
 return '<section class="panel forecast-panel"><div class="panel-head"><h2>'+esc(heading)+'</h2></div><p class="tiny">Projected dates from '+esc(dateFmt(s))+' through '+esc(dateFmt(anniversary))+'. Based on saved billing cycles; actual charges may change.</p>'+months.join("")+'</section>';
}
function syncReminders(prompt=false){
 if(!window.webkit?.messageHandlers?.syncReminders)return;
 const events=data.demo?[]:upcomingEvents();
 let payload=events.map(i=>({id:i.id,date:i.date,name:i.name,kind:i.eventKind||dateLabel(i),price:i.type==="trial"&&i.auto&&i.renewal?money(i.renewal,i.currency)+" expected":priceLabel(i)}));
 if(trialActive())payload.push({id:"membership",date:localDate(new Date(trialEnd())),name:"Shanuuu’s free trial",kind:"Expires",price:"No automatic charge"});
 window.webkit.messageHandlers.syncReminders.postMessage({events:payload,requestPermission:!!prompt});
}
window.receiveReminderStatus=function(s){
 reminderStatus=s||reminderStatus;
 const el=document.getElementById("reminderStatus");
 if(el)el.textContent=reminderDescription();
};
function reminderDescription(){
 if(!window.webkit?.messageHandlers?.syncReminders)return "Native notifications require the iPhone IPA. Export calendar reminders instead.";
 const a=reminderStatus.authorization;
 if(a==="denied")return "Notifications are off. Enable them in iPhone Settings → Notifications → Shanuuu’s.";
 if(a==="authorized"||a==="provisional"||a==="ephemeral")return reminderStatus.pending+" reminder dates scheduled"+(reminderStatus.total>reminderStatus.pending?"; open the app regularly to refresh later dates.":".")+" Alerts are scheduled at 9:00 AM the day before; iOS controls delivery.";
 return "Enable iPhone notifications to receive reminders one day before renewals or expiries.";
}
window.refreshTracker=function(){if(!document.getElementById("overlay").classList.contains("hidden"))return syncReminders(false);render();syncReminders(false);};
document.addEventListener("click",e=>{
 const button=e.target.closest("button");if(!button)return;
 if(button.hasAttribute("data-membership"))membership();
 if(button.hasAttribute("data-start-trial"))activateTrial();
 if(button.id==="enableReminders"){
  if(reminderStatus.authorization==="denied"){window.webkit?.messageHandlers?.openSettings?.postMessage({});return}
  syncReminders(true);
 }
});
