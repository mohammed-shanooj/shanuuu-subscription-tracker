"use strict";
let nativeCloud={status:"Compare your copies before uploading or restoring.",checked:false,autoEnabled:false};
let cloudPollTimer=null, cloudPolling=false, cloudExpected=null, cloudWatchdog=null;
function resetNativeCloud(){if(typeof clearTimeout==="function"){clearTimeout(cloudPollTimer);clearTimeout(cloudWatchdog)}cloudPollTimer=null;cloudPolling=false;cloudExpected=null;nativeCloud={status:"Compare your copies before uploading or restoring.",checked:false,autoEnabled:false}}
function cloudVisible(){return trackerAuth.ready&&trackerAuth.user?.id&&!data.demo&&document.visibilityState!=="hidden"&&$("#overlay").classList.contains("hidden")}
function queueNativeCloud(){clearTimeout(cloudPollTimer);cloudPollTimer=setTimeout(pollCloud,2000)}
function pollCloud(){if(!cloudVisible()||cloudPolling)return;cloudPolling=true;cloudExpected=JSON.stringify(data);v2Native("cloudPoll",{expected:cloudExpected});clearTimeout(cloudWatchdog);cloudWatchdog=setTimeout(()=>{cloudPolling=false;cloudExpected=null},65000)}
window.receiveNativeCloud=function(result){
 if(!trackerAuth.ready||trackerAuth.user?.id!==result.accountID)return;
 nativeCloud=result;
 if(result.action==="cloudPoll"&&result.checked){
   cloudPolling=false;if(typeof clearTimeout==="function")clearTimeout(cloudWatchdog);
   const decision=decideCloudSync(result);
   if(decision==="conflict")nativeCloud={...result,status:"Sync paused: both copies changed, or a copy was cleared. Compare and export before choosing a copy."};
   if((decision==="upload"||decision==="restore")&&cloudVisible()&&JSON.stringify(data)===cloudExpected){
     const expected=cloudExpected;cloudExpected=null;v2Native(decision==="upload"?"cloudUpload":"cloudRestore",{expected,automatic:true});return;
   }
 }
 if(result.action!=="cloudPoll"||!result.busy){cloudPolling=false;if(typeof clearTimeout==="function")clearTimeout(cloudWatchdog)}
 if(result.action==="cloudAuto"&&result.autoEnabled)queueNativeCloud();
 if(active==="settings"&&v2SettingsPage==="data"&&$("#overlay").classList.contains("hidden"))render();
};
if(typeof setInterval==="function")setInterval(pollCloud,45000);
let v2SettingsPage="root", v2Plan=3, v2BillingMode="prepaid", feedbackDraft={category:"Feature",message:"",reply:""};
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
 '<section class="v2-pro-card"><div><span class="v2-overline">MEMBERSHIP</span><h2>'+membershipTitle()+'</h2><p>'+esc(membershipDescription())+'</p></div><button class="v2-pro-button" data-membership>'+ ((membershipState().pro||testMembershipActive())?"Manage membership":"Try PRO")+'</button></section>'+
 v2Group("Account",v2Row("◎","Account details","Profile, member ID and sign-in method",'data-v2-page="account"')+v2Row("▣","Devices & sessions","Manage your sign-in sessions",'data-v2-page="devices"'))+
 v2Group("Preferences",v2Row("◷","Notifications","Renewal alerts and test reminder",'data-v2-page="notifications"')+v2Row("₹","Currency & access",data.currency+' · Local storage and optional sync','data-v2-page="preferences"')+v2Row("▤","Calendar export","Save the next 12 months",'id="exportCalendar"'))+
 v2Group("Manage subscriptions",v2Row("⊘","Cancel a subscription","Instructions for Apple and direct purchases",'data-v2-page="cancel"')+v2Row("↶","Request a refund","Find the correct billing provider",'data-v2-page="refund"')+v2Row("↗","Open Apple Subscriptions","Manage App Store purchases",'data-v2-action="apple"'))+
 v2Group("Your data",v2Row("↓","Backup & restore","Export or restore saved subscriptions",'data-v2-page="data"')+v2Row("◈","Privacy & account data","Download your details or request account deletion",'data-v2-page="privacy"'))+
 v2Group("About",v2Row("◉","About Shanuuu’s","Product showcase, website and privacy policy",'data-v2-page="about"'))+
 v2Group("Help & support",v2Row("✎","Send feedback","Feature requests, bugs or other feedback",'data-v2-action="feedback"',"v2-help-row")+v2Row("✉","Contact Support",supportEmail,'data-support="support"',"v2-help-row")+v2Row("☆","Rate Shanuuu’s","Share your review with us",'data-v2-action="review"',"v2-review-row")+v2Row("↗","Invite friends","Share an invitation",'data-v2-action="invite"',"v2-invite-row"))+
 '<div class="v2-footer"><img src="icon-192.png" alt=""><strong>Shanuuu’s</strong><span>Subscription Tracker · Version 1.8</span></div>';
}
function v2Detail(label,value){return '<div class="v2-detail"><span>'+esc(label)+'</span><strong>'+esc(value)+'</strong></div>'}
function settingsV2(){
 const u=trackerAuth.user;
 if(!u)return "";
 switch(v2SettingsPage){
 case "about":return v2Header("About Shanuuu’s","One place for every subscription.")+
 '<section class="v2-info-card v2-about"><div class="v2-about-brand"><img src="icon-192.png" alt=""><div><h2>Shanuuu’s Subscription Tracker</h2><p>Manifest Studios LTZ</p></div></div><img class="v2-showcase" src="showcase.png" alt="Earlier iPhone interface showcase with sign-in, saved plans, dashboard, calendar and membership options"><p class="tiny">Illustration of an earlier build. Membership pricing is developmental; live billing is not available.</p><p>Track recurring payments, prepaid plans, free offers and renewal dates. Plans stay on this device unless you explicitly enable cloud backup or automatic sync. Export a file before replacing either copy.</p><a class="primary v2-wide" href="https://shanuuu.xyz/about" target="_blank" rel="noopener noreferrer">Official website and showcase</a><a class="secondary v2-wide" href="https://shanuuu.xyz/privacy" target="_blank" rel="noopener noreferrer">Privacy policy</a><a class="secondary v2-wide" href="https://github.com/mohammed-shanooj/shanuuu-subscription-tracker" target="_blank" rel="noopener noreferrer">Project on GitHub</a></section>';
 case "account":return v2Header("Your account","Manage your personal information.")+v2AccountTile(u)+
 v2Group("Account information",v2Detail("Email",u.email)+v2Detail("Member ID",u.memberId||"Loading member ID…")+v2Detail("Signed in with",v2Provider(u)))+
 v2Group("Personal data & privacy",v2Row("↓","Download your data","Export an account-data JSON file",'data-v2-action="accountExport"')+v2Row("!","Danger zone","Request deletion of your account",'data-v2-page="danger"',"v2-danger"))+
 v2Group("Sessions",v2Row("▣","Devices","Manage this device and other sessions",'data-v2-page="devices"')+v2Row("↪","Sign out","End your current session",'data-v2-action="logout"',"v2-danger"));
 case "devices":return v2Header("Devices & sessions","Choose how to manage your sign-ins.")+
 v2Group("Current device",v2Detail("Device","This iPhone")+v2Detail("Account",u.email)+v2Detail("Sign-in provider",v2Provider(u)))+
 '<p class="v2-note">The app does not have access to a full list of your devices. Signing out everywhere revokes refresh sessions; other access tokens can remain valid until they expire.</p>'+
 v2Group("Session controls",v2Row("↪","Sign out this device","Keep your local plans saved for this account",'data-v2-action="logout"',"v2-danger")+v2Row("⊘","Sign out everywhere","Revoke sessions on other devices too",'data-v2-action="logoutAll"',"v2-danger"));
 case "privacy":return v2Header("Privacy & account data","You control your local information.")+
 '<div class="v2-note">Your sign-in identity is verified by Supabase. Subscription records stay on this device until you choose cloud backup or automatic sync. Cloud records are linked to your account and can be synchronized with other signed-in devices. Profile overrides and exported backups remain local. <a href="https://shanuuu.xyz/privacy" target="_blank" rel="noopener noreferrer">Read the current privacy policy.</a></div>'+
 v2Group("Your information",v2Row("↓","Download your data","Save or share a JSON file",'data-v2-action="accountExport"')+v2Row("▤","Subscription backup","Export a file you can restore",'id="exportData"')+v2Row("!","Danger zone","Request account deletion",'data-v2-page="danger"',"v2-danger"));
 case "danger":return v2Header("Danger zone","Account deletion and local storage.")+
 '<div class="v2-warning"><h2>Delete your account</h2><p>Send an account deletion request to support. Support must verify your identity and remove your account securely. This does not immediately delete your account or cancel subscriptions.</p><button class="v2-destructive" data-v2-action="deleteOnline">Verify online deletion (when available)</button><button class="secondary" data-v2-action="deleteRequest">Request deletion through support</button></div>'+
 v2Group("Local records",v2Row("↓","Export backup first","Save your subscriptions before erasing",'id="exportData"')+v2Row("!","Clear all plans","Permanently remove this account’s local subscriptions",'id="clearData"',"v2-danger"));
 case "notifications":return v2Header("Notifications","Stay ahead of renewal and expiration dates.")+
 '<div class="v2-info-card"><h2>iPhone notifications</h2><p id="reminderStatus">'+esc(reminderDescription())+'</p><button class="primary" id="enableReminders">'+(reminderStatus.authorization==="denied"?"Open Settings":remindersGranted()?"Notification settings":"Enable notifications")+'</button></div>'+
 v2Group("Notification controls",v2Row("⚙","Open iPhone Settings","Change app notification permissions",'id="nativeNotificationSettings"')+v2Row("◷","Send test notification","Check that your iPhone can receive an alert",'id="testReminders" '+(remindersGranted()?"":"disabled"))+v2Row("▤","Export calendar reminders","Add alerts to your calendar",'id="exportCalendar"'))+
 '<p class="v2-note">iOS handles delivery. Renewal alerts are scheduled one day before each enabled date. Plus trial alerts are separate.</p>';
 case "preferences":return v2Header("Currency & access","Personalize your tracker.")+
 '<section class="v2-group"><h2>Preferences</h2><div class="v2-group-body"><div class="v2-detail"><span>Default currency</span><select class="select" id="currency">'+options(currencies,data.currency)+'</select></div><div class="v2-detail"><span>Device storage</span><strong>Local to this account</strong></div></div></section><p class="v2-note">Changing the default currency does not convert existing plans. You must sign in to open a saved account. Once signed in, your local records can be edited without connectivity.</p>';
 case "data":return v2Header("Backup & restore","Keep a copy of your subscriptions.")+
 v2Group("Backups",v2Row("↓","Export backup","Save JSON to Files or share it",'id="exportData"')+v2Row("↑","Restore a backup","Replace plans with a backup file",'id="importData"')+(u.legacyBackupAvailable?v2Row("▣","Previous device-only backup","Export your earlier unsigned records with your permission",'data-v2-action="legacyBackup"'):""))+
 v2Group("Local information",v2Row("◈","Load sample plans","Explore example subscriptions",'data-demo '+(data.items.length?"disabled":""))+v2Row("!","Clear all plans","Permanently remove current account’s local plans",'id="clearData"',"v2-danger"))+
 '<section class="v2-group"><h2>Account cloud backup</h2><div class="v2-group-body"><p class="v2-note">'+esc(nativeCloud.status)+'</p><button class="secondary" data-v2-action="cloudInspect">Compare with cloud</button><button class="secondary" data-v2-action="cloudUpload" '+(nativeCloud.checked&&!nativeCloud.busy?"":"disabled")+'>Upload this iPhone copy</button><button class="secondary" data-v2-action="cloudRestore" '+(nativeCloud.checked&&nativeCloud.hasCloud&&!nativeCloud.busy?"":"disabled")+'>Restore cloud copy</button><button class="secondary" data-v2-action="cloudAuto">'+(nativeCloud.autoEnabled?"Disable automatic sync":"Enable automatic sync")+'</button><p class="v2-note">Optional synchronization between signed-in iPhone and Android devices. First compare and manually choose a copy. Automatic sync checks while the app is open; conflicts and bulk erasure require manual review. Export a backup before replacing a copy. Sample plans are excluded.</p></div></section>';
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
// The test ledger is account-scoped and never changes a real membership.
let testBilling={accountID:null,rows:[],loading:false,error:""};
function testRows(){return testBilling.accountID===trackerAuth.user?.id?testBilling.rows:[]}
function testMembershipActive(now=Date.now()){
 return testRows().find(r=>r.status==="verified"&&r.plan==="lifetime")||testRows().filter(r=>r.status==="verified"&&Date.parse(r.paid_until)>now).sort((a,b)=>Date.parse(b.paid_until)-Date.parse(a.paid_until))[0]||null;
}
function testTier(plan){return plan==="trial"?"Plus Plan":membershipTiers[plan]||"Test plan"}
const billingErrors={finish_existing_checkout:"Finish or cancel your existing test checkout first.",trial_already_used:"Your test trial has already been used.",cancel_existing_test_renewal_first:"Cancel your existing test auto-renewal first.",trial_refund_pending:"₹1 TEST refund is pending. Check the payment again shortly.",checkout_already_exists:"A checkout is already in progress. Refresh test payments.",test_checkout_limit:"Daily test checkout limit reached.",checkout_open_failed:"Could not open checkout. Use Resume checkout.",sign_in_required:"Sign in again and retry."};
function billingRequest(action,extra={}){
 if(!trackerAuth.ready||!trackerAuth.user?.id||!window.webkit?.messageHandlers?.settingsAction){toast("Open the signed-in iPhone app to test checkout.");return}
 if(testBilling.accountID!==trackerAuth.user.id)testBilling={accountID:trackerAuth.user.id,rows:[],loading:false,error:""};
 if(testBilling.loading)return;
 testBilling.loading=true;testBilling.error="";
 v2Native(action,extra);
 if(typeof setTimeout==="function")setTimeout(()=>{if(testBilling.loading){testBilling.loading=false}},50000);
}
window.receiveTestBilling=function(result){
 if(result.accountID!==trackerAuth.user?.id)return;
 if(testBilling.accountID!==result.accountID)testBilling={accountID:result.accountID,rows:[],loading:false,error:""};
 testBilling.loading=false;
 if(result.error){testBilling.error=billingErrors[result.error]||"Test checkout could not complete. Check Razorpay Test Mode or try again.";toast(testBilling.error)}
 if(Array.isArray(result.checkouts))testBilling.rows=result.checkouts;
 if(result.checkout)testBilling.rows=[result.checkout,...testBilling.rows.filter(r=>r.id!==result.checkout.id)];
 render();
 if(typeof document.querySelector==="function"&&document.querySelector("#overlay:not(.hidden) .v2-membership"))showV2Membership();
};
function testPaymentCards(){
 const rows=testRows(), activeTest=testMembershipActive();
 const label=activeTest?(testTier(activeTest.plan)+" · TEST active"):"No active test membership";
 return '<div class="v2-info-card"><h3>'+esc(label)+'</h3><p>'+esc(activeTest?(activeTest.plan==="lifetime"?"No test expiry":"Test ends "+new Date(activeTest.paid_until).toLocaleString("en-IN")):"Simulated payments cannot change your real membership.")+'</p>'+
 '<button class="secondary v2-wide" data-billing-action="billingList">Refresh test payments</button>'+
 (testBilling.error&&testBilling.accountID===trackerAuth.user?.id?'<p role="alert">'+esc(testBilling.error)+'</p>':"")+
 rows.slice(0,8).map(r=>'<section class="v2-note"><strong>'+esc(testTier(r.plan))+' · ₹'+(Number(r.amount_paise)/100)+' TEST</strong><p>'+esc(r.status.replaceAll("_"," ")+" · "+(r.billing_mode==="auto_renew"?"auto-renew":"prepaid")+(r.provider_state?" · "+r.provider_state:""))+'</p>'+
 '<button class="secondary" data-billing-action="billingStatus" data-checkout-id="'+esc(r.id)+'">Check payment</button> '+
 (r.status==="open"?'<button class="secondary" data-billing-action="billingResume" data-checkout-id="'+esc(r.id)+'">Resume checkout</button> ':"")+
 (r.status==="open"||(r.status==="verified"&&r.billing_mode==="auto_renew"&&!["cancelled","completed","expired"].includes(r.provider_state))?'<button class="secondary" data-billing-action="billingCancel" data-checkout-id="'+esc(r.id)+'">Cancel test checkout</button>':"")+'</section>').join("")+'</div>';
}
function showV2Membership(){
 const [period,price,planId,months]=paidPlans[v2Plan]||paidPlans[3], status=membershipState();
 const testTrialUsed=testRows().some(r=>r.plan==="trial"&&r.status==="verified");
 const labels=paidPlans.map(([period,price,id])=>id==="lifetime"?"Lifetime Pro":membershipTiers[id]+" · "+period);
 const detail=paidPlans.map(([p,c,id,m])=>id==="lifetime"?"One-time payment · No expiry":m===1?"₹"+c+" per month":"Approx. ₹"+(c/m).toFixed(2)+"/month · "+Math.round((1-c/(m*paidPlans[0][1]))*100)+"% less than monthly");
 const isLifetime=planId==="lifetime";
 const sheetEl=typeof document.getElementById==="function"?document.getElementById("sheet"):null;
 const previousScroll=sheetEl?.querySelector(".v2-membership")?sheetEl.scrollTop:0;
 openSheet('<div class="sheet-header v2-membership-header"><button class="close v2-member-back" data-close aria-label="Back">←</button><h2>Membership</h2></div><div class="v2-membership"><div class="v2-member-intro"><h2>'+ (status.pro?"Your membership":hasUsedTrial()?"Choose your membership":"Try Plus free for 30 days")+'</h2><p>'+ (status.pro?esc(membershipDescription()):hasUsedTrial()?"Your free trial is complete. All current tracking features remain free.":"All current tracking features are free. The 30-day Plus trial is ₹0, with a separately disclosed refundable ₹1 payment verification.")+'</p></div>'+
 '<div class="v2-free-card'+(status.pro?' v2-active-pro':'')+'"><div><h3>'+(status.pro?membershipTitle():"Free plan")+' <span class="v2-free-status">Active</span></h3><p>'+esc(status.pro?membershipDescription():"All existing tracker features · No expiry")+'</p></div><strong>'+ (status.pro?(status.kind==="trial"?"₹0":status.kind==="lifetime"?"Lifetime":status.tier==="Plus Plan"?"Plus":"Pro"):"₹0")+'</strong></div><h3 class="v2-plan-heading">Plus, Pro &amp; Lifetime</h3><div class="v2-plan-grid" role="group" aria-label="Select a future plan">'+[0,1,2,3,4].map(i=>'<button type="button" class="v2-plan '+(i===v2Plan?"selected":"")+'" data-v2-plan="'+i+'" aria-pressed="'+(i===v2Plan)+'"><span class="v2-plan-mark" aria-hidden="true">'+(i===v2Plan?"✓":"")+'</span><span><b>'+labels[i]+'</b><small>'+detail[i]+'</small></span><strong>₹'+paidPlans[i][1]+'<small> '+(i===4?"once":" / "+paidPlans[i][0])+'</small></strong></button>').join("")+'</div>'+
 (isLifetime?'<div class="v2-note">Lifetime is a one-time purchase. It does not renew.</div>':'<div class="v2-segment" role="group" aria-label="Future billing method">'+[["prepaid","Prepaid"],["auto","Auto-renew"]].map(([mode,label])=>'<button type="button" data-v2-billing="'+mode+'" class="'+(v2BillingMode===mode?"selected":"")+'" aria-pressed="'+(v2BillingMode===mode)+'">'+label+'</button>').join("")+'</div>')+
 '<p class="v2-note">Selected future price: ₹'+price+(isLifetime?" once":" / "+period)+'. '+(isLifetime?"One-time purchase.":v2BillingMode==="auto"?"Auto-renewing TEST schedule (12 months of cycles, or 2 cycles for yearly).":"Prepaid, with no automatic renewal.")+' No real billing will begin. Test checkout uses simulated payments only.</p>'+
  '<div class="v2-info-card"><h3>Payment methods</h3><p>Razorpay Test Checkout shows available credit and debit cards, UPI (Google Pay, PhonePe and other supported UPI apps), and eligible international cards including Revolut-issued cards where supported. Availability depends on payment mode, bank and merchant approval.</p></div>'+
 '<button class="primary v2-wide" data-billing-action="billingCreate" data-plan="'+planId+'" data-mode="'+(isLifetime||v2BillingMode!=="auto"?"prepaid":"auto_renew")+'">Test checkout · ₹'+price+'</button>'+testPaymentCards()+
 '<div class="v2-member-links"><button data-v2-info="restore">Restore purchases</button><button data-v2-info="redeem">Redeem code</button><button data-v2-info="terms">Terms</button><button data-v2-info="privacy">Privacy</button></div><div class="v2-member-actions">'+
 (status.pro?'<div class="v2-info-card"><h3>Membership is active</h3><p>'+(status.kind==="lifetime"?"Lifetime membership has no scheduled expiry.":"Ends "+esc(membershipEndLabel(status))+". Your Free plan resumes after expiry unless another verified membership applies.")+'</p></div>':hasUsedTrial()?'<div class="v2-info-card"><h3>Free trial completed</h3><p>All current features are still free.</p></div>':'<div class="v2-info-card"><h3>Plus Plan · 30-day free trial · ₹0</h3><p>Refundable ₹1 verification payment required before activation. No automatic paid renewal. Test Mode only. No real money is collected. The simulated ₹1 must be refunded before the test trial is marked active.</p></div><button class="primary v2-wide" data-billing-action="billingCreate" data-plan="trial" data-mode="prepaid" '+(testTrialUsed?"disabled":"")+'>Start 30-day free trial</button>')+
 '<button class="secondary v2-wide" data-close>'+(status.pro?"Done":"Continue with Free")+'</button></div></div>');
 if(previousScroll&&sheetEl)sheetEl.scrollTop=previousScroll;
}
const v2Info={
 restore:["Restore purchases","Real purchase restoration is not active. Use Refresh test payments and Check payment in the membership screen to restore test status."],
 redeem:["Redeem code","Voucher redemption is not available until a secure membership and payment service is configured."],
 terms:["Membership terms","The app tracks subscriptions and reminder dates. All current features are free. New 30-day Plus trial activations will require a disclosed refundable ₹1 verification payment and verified server entitlement. No automatic paid renewal. Existing free trials retain their original end date. Third-party services are managed separately."],
 privacy:["Privacy information","Supabase verifies your account. Subscription records are stored locally unless you use account cloud backup or opt in to automatic sync. Local profile changes remain on this device. You can export your data or contact support to request deletion."]
};
document.addEventListener("click", e=>{
 const b=e.target.closest("button");if(!b||!trackerAuth.ready)return;
 if(b.dataset.billingAction){
  const action=b.dataset.billingAction;
  if(action==="billingCreate"){
   const plan=b.dataset.plan, mode=b.dataset.mode;
   const message=plan==="trial"?"Start a 30-day Plus test trial? A simulated refundable ₹1 payment is required. No real money is charged.": "Open Razorpay TEST checkout for the selected plan? No real money is charged.";
   if(confirm(message))billingRequest(action,{plan,billing_mode:mode});
  }else if(action!=="billingCancel"||confirm("Cancel this simulated checkout or future test renewals?"))billingRequest(action,{checkout_id:b.dataset.checkoutId});
  return;
 }
 if(b.dataset.v2Page){v2SettingsPage=b.dataset.v2Page;render();window.scrollTo({top:0,behavior:"instant"});return}
 if(b.dataset.v2Category){feedbackDraft.category=b.dataset.v2Category;render();return}
 if(b.dataset.v2Plan!==undefined){v2Plan=Number(b.dataset.v2Plan);showV2Membership();return}
 if(b.dataset.v2Billing!==undefined){v2BillingMode=b.dataset.v2Billing==="auto"?"auto":"prepaid";showV2Membership();return}
 if(b.dataset.v2Info){const [name,description]=v2Info[b.dataset.v2Info];openSheet('<div class="sheet-header"><h2>'+esc(name)+'</h2><button data-close class="close" aria-label="Close">×</button></div><p class="v2-note">'+esc(description)+'</p><button class="secondary v2-wide" data-membership>Back to membership</button>');return}
 switch(b.dataset.v2Action){
 case "apple":{const link=document.createElement("a");link.href="https://apps.apple.com/account/subscriptions";document.body.append(link);link.click();link.remove();break}
 case "feedback":if(feedbackDraft.category==="Review")feedbackDraft.category="Feature";v2SettingsPage="feedback";render();window.scrollTo({top:0,behavior:"instant"});break;
 case "review":feedbackDraft.category="Review";v2SettingsPage="feedback";render();window.scrollTo({top:0,behavior:"instant"});break
 case "invite":v2Native("invite");break
 case "accountExport":if(confirm("Export your account details and saved subscriptions as a private file?"))v2Native("accountExport");break
 case "legacyBackup":if(confirm("Export earlier device-only records? Only continue if they belong to you."))v2Native("legacyBackup");break
 case "cloudAuto":if(nativeCloud.autoEnabled){v2Native("cloudAuto",{enabled:false})}else if(confirm("Enable account cloud sync? After choosing an initial cloud copy, changes will sync while the app is open. Concurrent changes and clearing every plan need review.")){v2Native("cloudAuto",{enabled:true})}break
 case "cloudInspect":v2Native("cloudInspect");break
 case "cloudUpload":if(confirm("Upload this iPhone copy to your account, replacing the compared cloud copy? Export a backup first."))v2Native("cloudUpload",{expected:JSON.stringify(data)});break
 case "cloudRestore":if(confirm("Restore the compared cloud copy onto this iPhone, replacing local plans? Export a backup first."))v2Native("cloudRestore",{expected:JSON.stringify(data)});break
 case "deleteOnline":if(confirm("Request an email verification code for permanent deletion? Export your records first."))v2Native("deleteOnline");break
 case "deleteRequest":if(confirm("Open an account deletion request to support? Your account will not be deleted immediately."))v2Native("deleteRequest");break
 case "logout":if(confirm("Sign out of this device? Your saved plans remain here."))authSend("logout");break
 case "logoutAll":if(confirm("Sign out of all sessions? Other devices will need to sign in again."))authSend("logoutAll");break
 }
});
document.addEventListener("input",e=>{if(e.target.id==="v2-message")feedbackDraft.message=e.target.value;if(e.target.id==="v2-reply")feedbackDraft.reply=e.target.value});
document.addEventListener("submit",e=>{if(e.target.id!=="v2-feedback")return;e.preventDefault();if(!feedbackDraft.message.trim()){toast("Enter a message first.");return}v2Native("feedback",feedbackDraft);});
