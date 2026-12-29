"use strict";
// Version 1.0: unrestricted free access, optional Plus trial, and reminders.
const trialLength=30*24*60*60*1000;
const trialKey="shanuuu-trial-start-v1";
const paidPlans=[["1 month",79,"monthly",1],["3 months",199,"quarterly",3],["6 months",379,"halfyearly",6],["1 year",649,"yearly",12],["Lifetime",999,"lifetime",null]];
const membershipTiers={monthly:"Plus Plan",quarterly:"Plus Plan",halfyearly:"Pro Plan",yearly:"Pro Plan",lifetime:"Lifetime Pro"};
const trialVerificationPaise=100;
let trialStart=Number(window.__shanuuuTrialStart)||0;
let reminderStatus={authorization:"unknown",pending:0,total:0};
function trialEnd(){return trialStart?trialStart+trialLength:0}
function trialActive(){return trialStart>0&&Date.now()<trialEnd()}
function hasUsedTrial(){return trialStart>0||(typeof trackerAuth!=="undefined"&&trackerAuth.user?.paidPlan==="trial")}
function membershipState(now=Date.now()){
 const u=typeof trackerAuth!=="undefined"?trackerAuth.user:null;
 const paid=Number(u?.paidUntil)||0, labels={monthly:"Monthly",quarterly:"3 months",halfyearly:"6 months",yearly:"Yearly"};
 if(u?.paidPlan==="lifetime")return {pro:true,kind:"lifetime",label:"Lifetime PRO",ends:0};
 if(paid>now&&labels[u?.paidPlan])return {pro:true,kind:"paid",tier:membershipTiers[u.paidPlan],label:labels[u.paidPlan],ends:paid};
 if(paid>now&&u?.paidPlan==="trial")return {pro:true,kind:"trial",tier:"Plus Plan",label:"30-day free trial",ends:paid};
 if(trialStart>0&&now<trialEnd())return {pro:true,kind:"trial",tier:"Plus Plan",label:"30-day free trial",ends:trialEnd()};
 return {pro:false,kind:"free",label:"Free plan",ends:0};
}
function membershipEndLabel(m=membershipState()){return m.ends?new Date(m.ends).toLocaleString("en-IN",{dateStyle:"medium",timeStyle:"short"}):""}
function membershipTitle(){const m=membershipState();const test=typeof testMembershipActive==="function"?testMembershipActive():null;return m.pro?(m.tier||(m.kind==="lifetime"?"Lifetime Pro":"Pro Plan")):test?testTier(test.plan)+" · TEST":"Free plan"}
function membershipDescription(){const m=membershipState();const test=typeof testMembershipActive==="function"?testMembershipActive():null;return m.pro?m.label+(m.kind==="lifetime"?" · No expiry":" · Ends "+membershipEndLabel(m)):test?"Simulated membership · Real plan remains Free"+(test.plan==="lifetime"?"":" · Ends "+new Date(test.paid_until).toLocaleString("en-IN")):"All current tracking features included."}
function trialLabel(){return membershipTitle()}
function trialEndLabel(){return trialStart?new Date(trialEnd()).toLocaleString("en-IN",{dateStyle:"medium",timeStyle:"short"}):""}
function mayAdd(){return true}
function membership(){ if(typeof showV2Membership==="function")showV2Membership(); }
function setTrialStart(value){trialStart=Number(value)||0;render();if(document.querySelector("#overlay:not(.hidden) .v2-membership"))membership()}
window.receiveTrialStart=setTrialStart;
function activateTrial(){
 if(hasUsedTrial())return membership();
 toast("Trial verification is unavailable until Razorpay checkout is connected.")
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
function syncReminders(prompt=false,repair=false){
 if(typeof trackerAuth!=="undefined"&&!trackerAuth.ready)return;
 if(!window.webkit?.messageHandlers?.syncReminders)return;
 const events=data.demo?[]:upcomingEvents();
 // Schedule dated fixed-term plans even if they expire more than 12 months from today.
 if(!data.demo)for(const i of data.items){if(!i.auto&&i.type!=="cancelled"&&validDate(i.date)&&i.date>addMonths(today(),12)){events.push({...i,eventKind:dateLabel(i)})}}
 const payload=events.filter(i=>i.remind!==false).map(i=>({id:i.id,date:i.date,name:i.name,kind:i.eventKind||dateLabel(i),price:i.type==="trial"&&i.auto&&i.renewal?money(i.renewal,i.currency)+" expected":priceLabel(i)}));
 window.webkit.messageHandlers.syncReminders.postMessage({events:payload,requestPermission:false,repair:!!repair});
 if(prompt)window.webkit?.messageHandlers?.requestNotifications?.postMessage({});
}
window.receiveReminderStatus=function(s){
 reminderStatus=s||reminderStatus;
 const el=document.getElementById("reminderStatus"),btn=document.getElementById("enableReminders"),test=document.getElementById("testReminders");
 if(el)el.textContent=reminderDescription();
 if(btn)btn.textContent=reminderStatus.authorization==="denied"?"Open Settings":remindersGranted()?"Notification settings":"Enable notifications";
 if(test)test.disabled=false;
 const repair=document.getElementById("repairReminders");if(repair)repair.disabled=false;
};
function remindersGranted(){return ["authorized","provisional","ephemeral"].includes(reminderStatus.authorization)}
function reminderDescription(){
 if(!window.webkit?.messageHandlers?.requestNotifications)return "Native notifications require the Android APK. Export calendar reminders instead.";
 const a=reminderStatus.authorization;
 if(a==="denied")return "Notifications are off. Tap Open Settings, then allow notifications for Shanuuu’s.";
 if(remindersGranted()){const next=Number(reminderStatus.nextReminder)||0;const notice=reminderStatus.alertsEnabled===false?" Alerts may be delivered quietly. Enable banners and sounds in system Settings.":"";const errors=Number(reminderStatus.errors||0);return reminderStatus.pending+" reminders scheduled"+(reminderStatus.total>reminderStatus.pending?"; open the app regularly to refresh later dates.":".")+" Alerts are scheduled around 9:00 AM the day before; Android battery settings may delay delivery. Send a test notification below."+(next?" Next scheduled: "+new Date(next).toLocaleString("en-IN",{dateStyle:"medium",timeStyle:"short"})+".":" No future alert is currently queued.")+(errors?" "+errors+" reminder requests could not be scheduled; use Repair reminders.":"")+notice;}
 if(a==="error")return "Android could not authorize notifications. Open notification settings or try enabling again.";
 return "Tap Enable notifications and choose Allow when Android asks. No saved plan is required.";
}
let lastMembershipSignature="";
function refreshMembershipDisplay(){
 if(typeof trackerAuth==="undefined"||!trackerAuth.ready){lastMembershipSignature="";return}
 const m=membershipState(),sig=m.kind+":"+m.ends;
 if(sig===lastMembershipSignature)return;
 lastMembershipSignature=sig;
 const header=document.getElementById("proTop");
 if(header)header.textContent=m.pro?"✦ "+membershipTitle():"✦ Try PRO";
 if(typeof active!=="undefined"&&(active==="home"||(active==="settings"&&v2SettingsPage==="root")))render();
 if(document.querySelector("#overlay:not(.hidden) .v2-membership"))membership();
}
if(typeof setInterval==="function")setInterval(refreshMembershipDisplay,1000);
window.refreshTracker=function(){refreshMembershipDisplay();if(typeof trackerAuth!=="undefined"&&!trackerAuth.ready)return;if(!document.getElementById("overlay").classList.contains("hidden"))return syncReminders(false);render();syncReminders(false);};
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
 if(button.id==="repairReminders"){toast("Checking notification permissions and rebuilding reminder schedule…");syncReminders(!remindersGranted(),true);}
});
