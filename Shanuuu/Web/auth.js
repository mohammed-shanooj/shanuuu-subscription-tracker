"use strict";
// All tokens and passwords are handled by the native bridge; no web storage of credentials.
const trackerAuth={ready:false,configured:false,emailReady:false,user:null,offline:false,busy:false,mode:"login",challengeEmail:"",remember:true,googleEnabled:false,appleEnabled:false,providerSettingsKnown:false};
const authEl=id=>document.getElementById(id);
const nativeAuth=()=>window.webkit?.messageHandlers?.trackerAuth;
const authSend=(action,values={})=>nativeAuth()?.postMessage({action,...values});
const authIcons={
 apple:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M17.05 12.54c.03 3.25 2.85 4.33 2.88 4.34-.02.08-.45 1.55-1.48 3.06-.89 1.3-1.81 2.59-3.27 2.62-1.43.03-1.89-.85-3.52-.85-1.62 0-2.13.82-3.49.88-1.41.05-2.48-1.41-3.37-2.71-1.83-2.64-3.23-7.47-1.35-10.72a5.2 5.2 0 0 1 4.45-2.7c1.39-.03 2.7.94 3.55.94.85 0 2.44-1.16 4.11-.99.7.03 2.66.28 3.92 2.13-.1.06-2.34 1.37-2.32 4zM14.56 4.66c.74-.9 1.24-2.15 1.1-3.4-1.08.05-2.38.72-3.15 1.61-.69.79-1.3 2.05-1.13 3.26 1.21.1 2.44-.62 3.18-1.47z"/></svg>',
 google:'<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.2 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.19 5.48-4.73 7.2l7.3 5.66c4.26-3.94 6.47-9.73 7.47-17.33z"/><path fill="#FBBC05" d="M10.53 28.59a14.43 14.43 0 0 1 0-9.18l-7.98-6.19a24 24 0 0 0 0 21.56l7.98-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.91-5.8l-7.7-5.98c-2.13 1.43-4.87 2.28-8.21 2.28-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>',
 email:'<span style="color:#6631ce;font-size:23px">✉</span>'
};
function authMessage(s){let e=authEl("authMessage");e.textContent=s||"";e.hidden=!s}
function authBusy(v){trackerAuth.busy=v;authEl("authSubmit").disabled=v||!trackerAuth.configured;for(const id of ["authGoogle","authApple"])authEl(id).disabled=v||!trackerAuth.configured;for(const id of ["authLoginTab","authSignupTab","authForgot","authEmailOtp"])authEl(id).disabled=v}
function authMode(mode,message=""){
 trackerAuth.mode=mode;let login=mode==="login",signup=mode==="signup",code=["verify","recovery"].includes(mode),reset=mode==="reset",forgot=mode==="forgot",otp=mode==="otp";
 authEl("authHeading").textContent=login?"Welcome back":signup?"Create your account":forgot?"Forgot password?":otp?"Sign in with email":reset?"Choose a new password":"Verify your email";
 authEl("authDescription").textContent=login||signup?"Track, manage and optimise all your subscriptions in one place.":code?"Enter the code sent to your email address.":reset?"Choose a new password with at least 8 characters.":"Enter your email address to receive a secure code.";
 authEl("authLoginTab").classList.toggle("selected",login);authEl("authSignupTab").classList.toggle("selected",signup);authEl("authTabs").hidden=!(login||signup);
 authEl("authEmailField").hidden=code||reset;authEl("authEmail").required=!(code||reset);authEl("authPasswordField").hidden=!(login||signup||reset);authEl("authPassword").required=login||signup||reset;authEl("authPassword").autocomplete=login?"current-password":"new-password";authEl("authPassword").value="";
 authEl("authConfirmField").hidden=!(signup||reset);authEl("authConfirm").required=signup||reset;authEl("authConfirm").value="";
 authEl("authCodeField").hidden=!code;authEl("authCode").required=code;authEl("authCode").value="";
 authEl("authOptions").hidden=!(login||signup);authEl("authForgot").hidden=!login;authEl("authSocial").hidden=!(login||signup);authEl("authBack").hidden=login||signup;
 authEl("authSubmit").textContent=login?"Log In →":signup?"Sign Up →":forgot||otp?"Send email code":reset?"Change password":"Verify code";
 authMessage(message);authBusy(false);
}
function enterTracker(user,record,trialStart,offline=false){
 trackerAuth.user=user||null;trackerAuth.offline=offline;trackerAuth.ready=true;authEl("authScreen").classList.add("hidden");authEl("trackerRoot").inert=false;authEl("trackerRoot").hidden=false;
 if(typeof switchTrackerAccount==="function")switchTrackerAccount(record,trialStart);else if(typeof render==="function")render();
 document.body.classList.remove("auth-open");window.scrollTo({top:0,behavior:"instant"});
}
function showAuth(){
 trackerAuth.challengeEmail="";
 trackerAuth.ready=false;trackerAuth.user=null;trackerAuth.offline=false;authEl("trackerRoot").hidden=true;authEl("trackerRoot").inert=true;authEl("authScreen").classList.remove("hidden");document.body.classList.add("auth-open");authMode("login");window.scrollTo({top:0,behavior:"instant"});
}
window.receiveTrackerAuth=function(r){
 if(!r||typeof r!=="object")return;
 if(r.configured!==undefined){trackerAuth.configured=!!r.configured;trackerAuth.emailReady=!!r.emailReady;trackerAuth.googleEnabled=!!r.googleEnabled;trackerAuth.appleEnabled=!!r.appleEnabled;trackerAuth.providerSettingsKnown=!!r.providerSettingsKnown;authEl("authGuest").hidden=false;authEl("authApple").title="Continue with Apple";authEl("authGoogle").title="Continue with Google"}
 if(r.event==="session"){enterTracker(r.user,r.records,r.trialStart,!!r.offline);if(r.rememberSaved===false&&typeof toast==="function")toast("Could not save your session. Sign in again next time.");return}
 if(r.event==="signedOut"){showAuth();return}
 if(r.event==="verify"){trackerAuth.challengeEmail=r.email||"";authMode("verify","Request accepted. Check your inbox and spam for the verification code. If no code arrives, contact support.");return}
 if(r.event==="recovery"){trackerAuth.challengeEmail=r.email||"";authMode("recovery","If your email is registered, a recovery code will arrive shortly.");return}
 if(r.event==="reset"){authMode("reset");return}
 if(r.event==="passwordChanged"){authMode("login",r.message);return}
 authBusy(false);authMessage(r.message||(!trackerAuth.configured?"Online accounts are not connected yet. You can continue with the existing on-device tracker.":""));
};
function hookAuth(){
 authEl("authApple").innerHTML=authIcons.apple+"<span>Apple</span>";authEl("authGoogle").innerHTML=authIcons.google+"<span>Google</span>";authEl("authEmailOtp").innerHTML=authIcons.email+"<span>Email</span>";
 authEl("authLoginTab").onclick=()=>authMode("login");authEl("authSignupTab").onclick=()=>authMode("signup");authEl("authForgot").onclick=()=>authMode("forgot");authEl("authBack").onclick=()=>{authSend("cancel");authMode("login")};
 authEl("authEmailOtp").onclick=()=>authMode("otp");authEl("authGoogle").onclick=()=>{authBusy(true);authSend("oauth",{provider:"google",remember:authEl("authRemember").checked})};authEl("authApple").onclick=()=>{authBusy(true);authSend("oauth",{provider:"apple",remember:authEl("authRemember").checked})};
 authEl("authShow").onclick=()=>{let i=authEl("authPassword");i.type=i.type==="password"?"text":"password";authEl("authShow").textContent=i.type==="password"?"Show":"Hide"};
 authEl("authGuest").onclick=()=>{if(nativeAuth())authSend("guest");else enterTracker(null,localStorage.getItem("subledger-v1"),0,true)};
 authEl("authPrivacy").onclick=()=>alert("Your subscription records stay on this device. Account credentials are processed by the configured authentication provider. Support and privacy questions: mohammedshanooj03@gmail.com.");
 authEl("authTerms").onclick=()=>alert("The tracker records subscriptions and reminder dates; it does not manage or cancel third-party subscriptions. Free features remain available. For questions: mohammedshanooj03@gmail.com.");
 authEl("authForm").onsubmit=e=>{e.preventDefault();if(!trackerAuth.configured||trackerAuth.busy)return;let m=trackerAuth.mode,email=authEl("authEmail").value.trim(),password=authEl("authPassword").value,code=authEl("authCode").value.trim(),remember=authEl("authRemember").checked;
  if(["signup","reset"].includes(m)&&(password.length<8||password!==authEl("authConfirm").value)){authMessage("Use at least 8 characters and match both passwords.");return}
  if(["verify","recovery"].includes(m)&&!/^\d{6,10}$/.test(code)){authMessage("Enter the numeric code from your email.");return}
  authBusy(true);authMessage("Connecting securely…");authSend(m,{email:["verify","recovery"].includes(m)?trackerAuth.challengeEmail:email,password,code,remember});authEl("authPassword").value="";authEl("authConfirm").value="";
 };
 showAuth();authBusy(true);if(nativeAuth())authSend("status");else receiveTrackerAuth({configured:false});
}
