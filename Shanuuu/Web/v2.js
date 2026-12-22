"use strict";
// Draft v2.0. The native bridge is the only authority for account sessions.
let v2SettingsPage="root", v2Plan=3, feedbackDraft={category:"Feature",message:"",reply:""};
const supportEmail="mohammedshanooj03@gmail.com";
const v2Provider=u=>({google:"Google",github:"GitHub",email:"Email"}[u?.provider]||"Not available");
const v2Native=(action,values={})=>{
 const bridge=window.webkit?.messageHandlers?.settingsAction;
 if(!trackerAuth.ready||!trackerAuth.user?.id||!bridge){toast("Sign in using the iPhone app first.");return}
 bridge.postMessage({action,...values});
};
function v2Row(symbol,title,description,attributes="",tone=""){
 return '<button type="button" class="v2-row '+tone+'" '+attributes+'><span class="v2-icon" aria-hidden="true">'+symbol+'</span><span class="v2-row-copy"><strong>'+esc(title)+'</strong>'+(description?'<small>'+esc(description)+'</small>':'')+'</span><span class="v2-arrow" aria-hidden="true">›</span></button>';
}
function v2Group(title,rows){return '<section class="v2-group"><h2>'+esc(title)+'</h2><div class="v2-group-body">'+rows+'</div></section>'}
function v2Header(title,sub,back=true){return '<div class="v2-heading">'+(back?'<button class="v2-back" data-v2-page="root" aria-label="Back to settings">‹ <span>Settings</span></button>':'')+'<h1>'+esc(title)+'</h1>'+(sub?'<p>'+esc(sub)+'</p>':'')+'</div>'}
function v2AccountTile(u){return '<div class="v2-account-card">'+profileAvatar(u,"large")+'<div><h2>'+esc(u?.name||"Your account")+'</h2><p>'+esc(u?.email||"")+'</p><span class="v2-verified">✓ Verified account</span></div><button class="v2-edit" data-profile-action="edit">Edit</button></div>'}
function v2Root(){
 const u=trackerAuth.user;
 return v2Header("Settings","Your account and app preferences",false)+v2AccountTile(u)+
 '<section class="v2-pro-card"><div><span class="v2-overline">MEMBERSHIP</span><h2>Free plan</h2><p>'+ (trialActive()?'PRO preview active until '+esc(trialEndLabel()):'All current tools included.')+'</p></div><button class="v2-pro-button" data-membership>Try PRO</button></section>'+
 v2Group("Account",v2Row("◎","Account details","Profile, member ID and sign-in method",'data-v2-page="account"')+v2Row("▣","Devices & sessions","Manage your sign-in sessions",'data-v2-page="devices"'))+
 v2Group("Preferences",v2Row("◷","Notifications","Renewal alerts and test reminder",'data-v2-page="notifications"')+v2Row("₹","Currency & access",data.currency+' · On-device storage','data-v2-page="preferences"')+v2Row("▤","Calendar export","Save the next 12 months",'id="exportCalendar"'))+
 v2Group("Manage subscriptions",v2Row("⊘","Cancel a subscription","Instructions for Apple and direct purchases",'data-v2-page="cancel"')+v2Row("↶","Request a refund","Find the correct billing provider",'data-v2-page="refund"')+v2Row("↗","Open Apple Subscriptions","Manage App Store purchases",'data-v2-action="apple"'))+
 v2Group("Your data",v2Row("↓","Backup & restore","Export or restore saved subscriptions",'data-v2-page="data"')+v2Row("◈","Privacy & account data","Download your details or request account deletion",'data-v2-page="privacy"'))+
 v2Group("Help & support",v2Row("✎","Send feedback","Feature requests, bugs or other feedback",'data-v2-action="feedback"',"v2-help-row")+v2Row("✉","Contact Support",supportEmail,'data-support="support"',"v2-help-row")+v2Row("☆","Rate Shanuuu’s","Share your review with us",'data-v2-action="review"',"v2-review-row")+v2Row("↗","Invite friends","Share an invitation",'data-v2-action="invite"',"v2-invite-row"))+
 '<div class="v2-footer"><img src="icon-192.png" alt=""><strong>Shanuuu’s</strong><span>Subscription Tracker · Version 2.0 draft</span></div>';
}
function v2Detail(label,value){return '<div class="v2-detail"><span>'+esc(label)+'</span><strong>'+esc(value)+'</strong></div>'}
function settingsV2(){
 const u=trackerAuth.user;
 if(!u)return "";
 switch(v2SettingsPage){
 case "account":return v2Header("Your account","Manage your personal information.")+v2AccountTile(u)+
 v2Group("Account information",v2Detail("Email",u.email)+v2Detail("Member ID",u.id)+v2Detail("Signed in with",v2Provider(u)))+
 v2Group("Personal data & privacy",v2Row("↓","Download your data","Export an account-data JSON file",'data-v2-action="accountExport"')+v2Row("!","Danger zone","Request deletion of your account",'data-v2-page="danger"',"v2-danger"))+
 v2Group("Sessions",v2Row("▣","Devices","Manage this device and other sessions",'data-v2-page="devices"')+v2Row("↪","Sign out","End your current session",'data-v2-action="logout"',"v2-danger"));
 case "devices":return v2Header("Devices & sessions","Choose how to manage your sign-ins.")+
 v2Group("Current device",v2Detail("Device","This iPhone")+v2Detail("Account",u.email)+v2Detail("Sign-in provider",v2Provider(u)))+
 '<p class="v2-note">The app does not have access to a full list of your devices. Signing out everywhere revokes refresh sessions; other access tokens can remain valid until they expire.</p>'+
 v2Group("Session controls",v2Row("↪","Sign out this device","Keep your local plans saved for this account",'data-v2-action="logout"',"v2-danger")+v2Row("⊘","Sign out everywhere","Revoke sessions on other devices too",'data-v2-action="logoutAll"',"v2-danger"));
 case "privacy":return v2Header("Privacy & account data","You control your local information.")+
 '<div class="v2-note">Your sign-in identity is verified by Supabase. Subscription records, custom profile details and backups remain on your device. Cloud synchronization is not available.</div>'+
 v2Group("Your information",v2Row("↓","Download your data","Save or share a JSON file from iOS",'data-v2-action="accountExport"')+v2Row("▤","Subscription backup","Export a file you can restore",'id="exportData"')+v2Row("!","Danger zone","Request account deletion",'data-v2-page="danger"',"v2-danger"));
 case "danger":return v2Header("Danger zone","Account deletion and local storage.")+
 '<div class="v2-warning"><h2>Delete your account</h2><p>Send an account deletion request to support. Support must verify your identity and remove your account securely. This does not immediately delete your account or cancel subscriptions.</p><button class="v2-destructive" data-v2-action="deleteRequest">Request account deletion</button></div>'+
 v2Group("Local records",v2Row("↓","Export backup first","Save your subscriptions before erasing",'id="exportData"')+v2Row("!","Clear all plans","Permanently remove this account’s local subscriptions",'id="clearData"',"v2-danger"));
 case "notifications":return v2Header("Notifications","Stay ahead of renewal and expiration dates.")+
 '<div class="v2-info-card"><h2>iPhone notifications</h2><p id="reminderStatus">'+esc(reminderDescription())+'</p><button class="primary" id="enableReminders">'+(reminderStatus.authorization==="denied"?"Open Settings":remindersGranted()?"Notification settings":"Enable notifications")+'</button></div>'+
 v2Group("Notification controls",v2Row("⚙","Open iPhone Settings","Change app notification permissions",'id="nativeNotificationSettings"')+v2Row("◷","Send test notification","Check that your iPhone can receive an alert",'id="testReminders" '+(remindersGranted()?"":"disabled"))+v2Row("▤","Export calendar reminders","Add alerts to your calendar",'id="exportCalendar"'))+
 '<p class="v2-note">iOS handles delivery. Renewal alerts are scheduled one day before each enabled date. PRO preview alerts are separate.</p>';
 case "preferences":return v2Header("Currency & access","Personalize your tracker.")+
 '<section class="v2-group"><h2>Preferences</h2><div class="v2-group-body"><div class="v2-detail"><span>Default currency</span><select class="select" id="currency">'+options(currencies,data.currency)+'</select></div><div class="v2-detail"><span>Device storage</span><strong>Local to this account</strong></div></div></section><p class="v2-note">Changing the default currency does not convert existing plans. You must sign in to open a saved account. Once signed in, your local records can be edited without connectivity.</p>';
 case "data":return v2Header("Backup & restore","Keep a copy of your subscriptions.")+
 v2Group("Backups",v2Row("↓","Export backup","Save JSON to Files or share it",'id="exportData"')+v2Row("↑","Restore a backup","Replace plans with a backup file",'id="importData"')+(u.legacyBackupAvailable?v2Row("▣","Previous device-only backup","Export your earlier unsigned records with your permission",'data-v2-action="legacyBackup"'):""))+
 v2Group("Local information",v2Row("◈","Load sample plans","Explore example subscriptions",'data-demo '+(data.items.length?"disabled":""))+v2Row("!","Clear all plans","Permanently remove current account’s local plans",'id="clearData"',"v2-danger"))+
 '<p class="v2-note">Back up before changing devices or reinstalling. Your subscription records do not sync automatically.</p>';
 case "feedback":{
 const review=feedbackDraft.category==="Review";
 return v2Header(review?"Rate Shanuuu’s":"Send feedback",review?"Share your experience with the app.":"Tell us what worked, what didn’t, or what you’d like next.")+
 '<form id="v2-feedback" class="v2-feedback-form">'+
 (review?'<div class="v2-review-intro">☆ <strong>Write a review</strong><span>Send your review directly to the developer.</span></div>':'<fieldset class="v2-feedback-types"><legend>What is your feedback about?</legend><div class="v2-segment" role="group" aria-label="Feedback type">'+["Feature","Bug","Other"].map(c=>'<button type="button" data-v2-category="'+c+'" class="'+(feedbackDraft.category===c?"selected":"")+'" aria-pressed="'+(feedbackDraft.category===c)+'">'+c+'</button>').join("")+'</div></fieldset>')+
 '<label class="v2-field">Message<textarea id="v2-message" maxlength="4000" required placeholder="Describe your idea or issue…">'+esc(feedbackDraft.message)+'</textarea></label><label class="v2-field">Email for a reply (optional)<input id="v2-reply" type="email" maxlength="254" value="'+esc(feedbackDraft.reply)+'" placeholder="you@example.com"></label><div class="v2-feedback-send"><button class="primary v2-wide" type="submit"><span aria-hidden="true">↗</span> '+(review?"Send review":"Send feedback")+'</button><p>Opens your email app with a draft to '+supportEmail+'. Review and send it there. Never include passwords or verification codes.</p></div></form>';
 }
 case "cancel":return v2Header("Cancel a subscription","Find the correct place to cancel.")+
 '<div class="v2-info-card"><h2>Purchased through Apple</h2><ol><li>Open Settings, then tap your Apple Account name.</li><li>Tap Subscriptions and select the subscription.</li><li>Tap Cancel Subscription, if offered, and confirm.</li></ol><button class="primary" data-v2-action="apple">Open Apple Subscriptions</button><a href="https://support.apple.com/en-in/118428">Apple cancellation guide ↗</a></div><div class="v2-info-card"><h2>Purchased from a company</h2><p>Sign in to the service or billing provider and check its subscription or billing settings. Cancel there and save confirmation.</p><p>Then mark your tracked plan as cancelled to stop future renewal reminders.</p><button class="secondary" data-tab="plans">View tracked plans</button></div>';
 case "refund":return v2Header("Request a refund","Refund eligibility depends on the billing provider.")+
 '<div class="v2-info-card"><h2>Apple purchases</h2><ol><li>Sign in at Apple’s Report a Problem page.</li><li>Choose Request a refund and select the reason.</li><li>Choose the purchase and submit the request.</li></ol><a class="primary" href="https://reportaproblem.apple.com/">Open Apple refund page</a><a href="https://support.apple.com/en-in/118223">Apple refund guide ↗</a></div><div class="v2-info-card"><h2>Direct purchases</h2><p>Contact the company that charged you. Share the order receipt and request a refund under its policy. The tracker cannot issue or guarantee refunds.</p><button class="secondary" data-tab="plans">View tracked plans</button></div>';
 default:return v2Root();
 }
}
function v2MembershipDate(days){return new Date((trialStart||Date.now())+days*86400000).toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric"})}
function showV2Membership(){
 const [period,price]=paidPlans[v2Plan]||paidPlans[3], activePreview=trialActive();
 const labels=["Monthly","3 months","6 months","Yearly"];
 const detail=["₹99 per month","₹299 every 3 months","₹599 every 6 months","Approx. ₹83.25/month · 16% less than monthly"];
 const sheetEl=typeof document.getElementById==="function"?document.getElementById("sheet"):null;
 const previousScroll=sheetEl?.querySelector(".v2-membership")?sheetEl.scrollTop:0;
 openSheet('<div class="sheet-header v2-membership-header"><button class="close v2-member-back" data-close aria-label="Back">←</button><h2>Membership</h2></div><div class="v2-membership"><div class="v2-member-intro"><h2>Explore PRO for 30 days</h2><p>Your Free plan includes all current tracking features. Preview future membership options with no payment required.</p></div>'+
 '<section class="v2-timeline" aria-label="Preview timeline"><div><span aria-hidden="true">✓</span><section><h3>'+ (trialStart?"Preview started":"Today")+'</h3><p>All current tools stay unlocked. No payment method or charge.</p></section></div><div><span aria-hidden="true">◷</span><section><h3>Day 28 · '+esc(v2MembershipDate(28))+'</h3><p>An ending-soon reminder is scheduled if notifications are enabled.</p></section></div><div><span aria-hidden="true">✦</span><section><h3>Day 30 · '+esc(v2MembershipDate(30))+'</h3><p>Your preview ends. Your Free plan stays active without billing.</p></section></div></section>'+
 '<div class="v2-free-card"><div><h3>Free plan <span class="v2-free-status">Active</span></h3><p>All existing tracker features · No expiry</p></div><strong>₹0</strong></div><h3 class="v2-plan-heading">Planned PRO pricing</h3><div class="v2-plan-grid" role="group" aria-label="Select a future plan">'+[3,0,1,2].map(i=>'<button type="button" class="v2-plan '+(i===v2Plan?"selected":"")+'" data-v2-plan="'+i+'" aria-pressed="'+(i===v2Plan)+'"><span class="v2-plan-mark" aria-hidden="true">'+(i===v2Plan?"✓":"")+'</span><span><b>'+labels[i]+'</b><small>'+detail[i]+'</small></span><strong>₹'+paidPlans[i][1]+'<small> / '+paidPlans[i][0]+'</small></strong></button>').join("")+'</div>'+
 '<p class="v2-note">Selected future price: ₹'+price+' / '+period+'. No automatic billing will begin. Prices are informational until checkout launches.</p>'+
 '<div class="v2-member-links"><button data-v2-info="restore">Restore purchases</button><button data-v2-info="redeem">Redeem code</button><button data-v2-info="terms">Terms</button><button data-v2-info="privacy">Privacy</button></div><div class="v2-member-actions">'+
 (activePreview?'<div class="v2-info-card"><h3>Preview active</h3><p>Ends '+esc(trialEndLabel())+'. Your free access continues.</p></div>':trialStart?'<div class="v2-info-card"><h3>Preview completed</h3><p>All current features are still free.</p></div>':'<button class="primary v2-wide" data-start-trial>Start 30-day free preview</button>')+
 '<button class="secondary v2-wide" data-close>Continue with Free</button></div></div>');
 if(previousScroll&&sheetEl)sheetEl.scrollTop=previousScroll;
}
const v2Info={
 restore:["Restore purchases","No paid checkout or purchase verification is available in this draft. No payment has been taken."],
 redeem:["Redeem code","Voucher redemption is not available until a secure membership and payment service is configured."],
 terms:["Membership terms","The app tracks subscriptions and reminder dates. All current features are free. The optional 30-day preview does not create a paid subscription or auto-renewal. Third-party services are managed separately."],
 privacy:["Privacy information","Supabase verifies your account. Subscription records and local profile changes are stored on this device. You can export your data or contact support to request deletion."]
};
document.addEventListener("click", e=>{
 const b=e.target.closest("button");if(!b||!trackerAuth.ready)return;
 if(b.dataset.v2Page){v2SettingsPage=b.dataset.v2Page;render();window.scrollTo({top:0,behavior:"instant"});return}
 if(b.dataset.v2Category){feedbackDraft.category=b.dataset.v2Category;render();return}
 if(b.dataset.v2Plan!==undefined){v2Plan=Number(b.dataset.v2Plan);showV2Membership();return}
 if(b.dataset.v2Info){const [name,description]=v2Info[b.dataset.v2Info];openSheet('<div class="sheet-header"><h2>'+esc(name)+'</h2><button data-close class="close" aria-label="Close">×</button></div><p class="v2-note">'+esc(description)+'</p><button class="secondary v2-wide" data-membership>Back to membership</button>');return}
 switch(b.dataset.v2Action){
 case "apple":{const link=document.createElement("a");link.href="https://apps.apple.com/account/subscriptions";document.body.append(link);link.click();link.remove();break}
 case "feedback":if(feedbackDraft.category==="Review")feedbackDraft.category="Feature";v2SettingsPage="feedback";render();window.scrollTo({top:0,behavior:"instant"});break;
 case "review":feedbackDraft.category="Review";v2SettingsPage="feedback";render();window.scrollTo({top:0,behavior:"instant"});break
 case "invite":v2Native("invite");break
 case "accountExport":if(confirm("Export your account details and saved subscriptions as a private file?"))v2Native("accountExport");break
 case "legacyBackup":if(confirm("Export earlier device-only records? Only continue if they belong to you."))v2Native("legacyBackup");break
 case "deleteRequest":if(confirm("Open an account deletion request to support? Your account will not be deleted immediately."))v2Native("deleteRequest");break
 case "logout":if(confirm("Sign out of this device? Your saved plans remain here."))authSend("logout");break
 case "logoutAll":if(confirm("Sign out of all sessions? Other devices will need to sign in again."))authSend("logoutAll");break
 }
});
document.addEventListener("input",e=>{if(e.target.id==="v2-message")feedbackDraft.message=e.target.value;if(e.target.id==="v2-reply")feedbackDraft.reply=e.target.value});
document.addEventListener("submit",e=>{if(e.target.id!=="v2-feedback")return;e.preventDefault();if(!feedbackDraft.message.trim()){toast("Enter a message first.");return}v2Native("feedback",feedbackDraft);});
