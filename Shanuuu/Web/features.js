"use strict";
// Version 1.2: unrestricted free access, optional Pro preview, and reminders.
const trialLength=3*24*60*60*1000;
const trialKey="shanuuu-trial-start-v1";
const paidPlans=[["1 month",99],["3 months",299],["6 months",599],["1 year",999]];
let trialStart=Number(window.__shanuuuTrialStart)||0;
if(!window.webkit?.messageHandlers?.startTrial){try{trialStart=Number(localStorage.getItem(trialKey))||0}catch{}}
let reminderStatus={authorization:"unknown",pending:0,total:0};
function trialEnd(){return trialStart?trialStart+trialLength:0}
function trialActive(){return trialStart>0&&Date.now()<trialEnd()}
function trialLabel(){return trialActive()?"Pro preview active":"Free plan"}
function trialEndLabel(){return trialStart?new Date(trialEnd()).toLocaleString("en-IN",{dateStyle:"medium",timeStyle:"short"}):""}
function mayAdd(){return true}
function membership(){
 openSheet('<div class="sheet-header"><h2>Shanuuu’s membership</h2><button class="close" data-close aria-label="Close">×</button></div>'+
 '<div class="membership-hero"><span class="pill">FREE · ACTIVE</span><h2>Free forever</h2><p><strong style="font-size:31px">₹0</strong> · No expiry</p><p>All current features are included: unlimited custom services, adding and editing plans, scanning, reminders, calendar and backup. No payment required.</p><button class="primary" data-close>Continue free</button></div>'+
 '<h3 class="membership-heading">Try PRO</h3><div class="paid-card" style="margin-bottom:12px"><span>3-day free PRO preview</span><strong>₹0</strong><p class="tiny">'+(trialActive()?'Preview ends '+esc(trialEndLabel())+'. All features stay available.':trialStart?'The preview has ended. Your Free plan remains active.':'Optional preview only. No features are locked in the current version and no automatic charge applies.')+'</p>'+(!trialStart?'<button class="secondary" data-start-trial>Start free preview</button>':'')+'</div>'+
 '<h3 class="membership-heading">Future PRO plans</h3><div class="membership-grid">'+paidPlans.map(([period,price])=>'<div class="paid-card"><span>'+period+'</span><strong>₹'+price+'</strong><button class="secondary" disabled>Coming soon</button></div>').join("")+'</div>'+
 '<div class="note">PRO-exclusive features and payment checkout will arrive in a later update. No payment will be taken, and all existing features remain available on Free.</div>');
}
function setTrialStart(value){trialStart=Number(value)||0;render();membership()}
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
 if(!recurring&&!trialRecurring)return i.date>=start&&i.date<=end?[{...i,eventKind:i.type==="trial"?"Trial ends":i.type==="manual"||(i.type==="recurring"&&!i.auto)?"Manual renewal due":i.type==="lifetime"?"Review date":"Expires"}]:[];
 // A trial's first date is its trial-end/first-charge date; subsequent dates are projected.
 if(trialRecurring)anchor=i.date;
 const cycle=i.cycle;
 while(n<1200){
  const date=advanceDate(anchor,cycle,n);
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
 return '<section class="panel forecast-panel"><div class="panel-head"><h2>'+esc(heading)+'</h2></div><p class="tiny">Projected dates from '+esc(dateFmt(s))+' through '+esc(dateFmt(anniversary))+'. Automatic renewals are projected; manual renewals show only the next due date. Fixed-term plans show their expiry, and lifetime plans show an optional review date.</p>'+months.join("")+'</section>';
}
function syncReminders(prompt=false){
 if(typeof trackerAuth!=="undefined"&&!trackerAuth.ready)return;
 if(!window.webkit?.messageHandlers?.syncReminders)return;
 const events=data.demo?[]:upcomingEvents();
 // Schedule dated fixed-term plans even if they expire more than 12 months from today.
 if(!data.demo)for(const i of data.items){if(!i.auto&&i.type!=="cancelled"&&validDate(i.date)&&i.date>addMonths(today(),12)){events.push({...i,eventKind:dateLabel(i)})}}
 const payload=events.filter(i=>i.remind!==false).map(i=>({id:i.id,date:i.date,name:i.name,kind:i.eventKind||dateLabel(i),price:i.type==="trial"&&i.auto&&i.renewal?money(i.renewal,i.currency)+" expected":priceLabel(i)}));
 window.webkit.messageHandlers.syncReminders.postMessage({events:payload,requestPermission:false});
 if(prompt)window.webkit?.messageHandlers?.requestNotifications?.postMessage({});
}
window.receiveReminderStatus=function(s){
 reminderStatus=s||reminderStatus;
 const el=document.getElementById("reminderStatus"),btn=document.getElementById("enableReminders"),test=document.getElementById("testReminders");
 if(el)el.textContent=reminderDescription();
 if(btn)btn.textContent=reminderStatus.authorization==="denied"?"Open Settings":remindersGranted()?"Notification settings":"Enable notifications";
 if(test)test.disabled=!remindersGranted();
};
function remindersGranted(){return ["authorized","provisional","ephemeral"].includes(reminderStatus.authorization)}
function reminderDescription(){
 if(!window.webkit?.messageHandlers?.requestNotifications)return "Native notifications require the iPhone IPA. Export calendar reminders instead.";
 const a=reminderStatus.authorization;
 if(a==="denied")return "Notifications are off. Tap Open Settings, then allow notifications for Shanuuu’s.";
 if(remindersGranted())return reminderStatus.pending+" reminder dates scheduled"+(reminderStatus.total>reminderStatus.pending?"; open the app regularly to refresh later dates.":".")+" Alerts are scheduled at 9:00 AM the day before. Send a test notification below.";
 if(a==="error")return "iOS could not authorize notifications. Open notification settings or try enabling again.";
 return "Tap Enable notifications and choose Allow when iOS asks. No saved plan is required.";
}
window.refreshTracker=function(){if(typeof trackerAuth!=="undefined"&&!trackerAuth.ready)return;if(!document.getElementById("overlay").classList.contains("hidden"))return syncReminders(false);render();syncReminders(false);};
document.addEventListener("click",e=>{
 const button=e.target.closest("button");if(!button)return;
 if(button.hasAttribute("data-membership"))membership();
 if(button.hasAttribute("data-start-trial"))activateTrial();
 if(button.id==="enableReminders"){
  if(reminderStatus.authorization==="denied"||remindersGranted()){window.webkit?.messageHandlers?.openSettings?.postMessage({});return}
  syncReminders(true);
 }
 if(button.id==="nativeNotificationSettings")window.webkit?.messageHandlers?.openSettings?.postMessage({});
 if(button.id==="testReminders")window.webkit?.messageHandlers?.testNotification?.postMessage({});
});
