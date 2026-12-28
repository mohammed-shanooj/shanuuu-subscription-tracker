package com.shanuuu.subscriptiontracker;

import android.content.Context;
import android.content.SharedPreferences;
import android.net.Uri;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import org.json.*;
import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.security.*;
import java.time.OffsetDateTime;
import java.util.UUID;
import javax.crypto.*;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.SecretKey;

/** Native verified sessions, PKCE and server-authoritative member/billing data. Never expose tokens to the UI. */
final class AccountService {
    static JSONObject obj(Object... args) {
        JSONObject o = new JSONObject();
        try { for (int i=0;i<args.length;i+=2) o.put((String)args[i],args[i+1]); }
        catch(JSONException e){throw new IllegalArgumentException(e);} return o;
    }
    static class Failure extends Exception {
        final int status; final String code;
        Failure(String message,int status,String code){super(message);this.status=status;this.code=code;}
    }
    static final class Session {
        String access, refresh, id, email, name, provider, avatar;
    }
    static final class Challenge {
        String email,kind,origin; boolean remember; long requested;
        Challenge(String e,String k,String o,boolean r){email=e;kind=k;origin=o;remember=r;requested=System.currentTimeMillis();}
    }
    final MainActivity activity;
    final SharedPreferences prefs;
    final String base,key;
    final CloudService cloud;
    Session current,recovery;
    Challenge challenge;
    boolean remember;
    JSONObject member=new JSONObject(), providers=new JSONObject();
    boolean settingsKnown, signupsDisabled, autoConfirm;
    static final String CALLBACK="shanuuu-auth://callback";
    AccountService(MainActivity a) throws Exception {
        activity=a; prefs=a.getSharedPreferences("tracker",Context.MODE_PRIVATE);
        try(InputStream in=a.getAssets().open("web/auth-config.json")){
            JSONObject c=new JSONObject(read(in,4096));base=c.getString("url");key=c.getString("publishableKey");
        }
        Uri u=Uri.parse(base);
        if(!"https".equals(u.getScheme())||u.getHost()==null||!u.getHost().endsWith(".supabase.co")||u.getUserInfo()!=null||u.getPort()!=-1||u.getQuery()!=null||u.getFragment()!=null||!(u.getPath()==null||u.getPath().isEmpty())||!key.startsWith("sb_publishable_"))throw new IOException("Invalid account config.");
        cloud=new CloudService(this);
    }
    static byte[] readBytes(InputStream in,int limit) throws IOException {
        ByteArrayOutputStream out=new ByteArrayOutputStream();byte[] b=new byte[8192];int n;
        while((n=in.read(b))!=-1){if(out.size()+n>limit)throw new IOException("Response too large");out.write(b,0,n);}return out.toByteArray();
    }
    static String read(InputStream in,int limit)throws IOException{return new String(readBytes(in,limit),StandardCharsets.UTF_8);}
    static String b64(byte[] b){return Base64.encodeToString(b,Base64.URL_SAFE|Base64.NO_WRAP|Base64.NO_PADDING);}
    String scoped(String field){return field+"."+current.id;}
    String record(){return prefs.getString(scoped("records"),"null");}
    void saveRecord(String raw)throws Exception{if(raw.length()>15000000)throw new IOException("File too large");new JSONObject(raw);if(!prefs.edit().putString(scoped("records"),raw).commit())throw new IOException("Cannot save");}
    private SecretKey secret() throws Exception {
        KeyStore ks=KeyStore.getInstance("AndroidKeyStore");ks.load(null);
        if(!ks.containsAlias("shanuuu-session")) {
            KeyGenerator g=KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES,"AndroidKeyStore");
            g.init(new KeyGenParameterSpec.Builder("shanuuu-session",KeyProperties.PURPOSE_ENCRYPT|KeyProperties.PURPOSE_DECRYPT).setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).build());g.generateKey();
        }return (SecretKey)ks.getKey("shanuuu-session",null);
    }
    boolean secureWrite(String name,String value){
        try {
            if(value==null)return prefs.edit().remove(name).commit();
            Cipher c=Cipher.getInstance("AES/GCM/NoPadding");c.init(Cipher.ENCRYPT_MODE,secret());
            c.updateAAD(name.getBytes(StandardCharsets.UTF_8));
            return prefs.edit().putString(name,b64(c.getIV())+"."+b64(c.doFinal(value.getBytes(StandardCharsets.UTF_8)))).commit();
        }catch(Exception e){return false;}
    }
    String secureRead(String name)throws Exception {
        String s=prefs.getString(name,null);if(s==null)return null;String[] p=s.split("\\.");
        Cipher c=Cipher.getInstance("AES/GCM/NoPadding");c.init(Cipher.DECRYPT_MODE,secret(),new GCMParameterSpec(128,Base64.decode(p[0],Base64.URL_SAFE)));
        c.updateAAD(name.getBytes(StandardCharsets.UTF_8));return new String(c.doFinal(Base64.decode(p[1],Base64.URL_SAFE)),StandardCharsets.UTF_8);
    }
    Object request(String path,String method,JSONObject body,String token) throws Exception {
        HttpURLConnection c=(HttpURLConnection)new URL(base+path).openConnection();
        c.setInstanceFollowRedirects(false);c.setConnectTimeout(15000);c.setReadTimeout(45000);
        c.setRequestMethod(method);c.setRequestProperty("apikey",key);c.setRequestProperty("Accept","application/json");
        if(token!=null)c.setRequestProperty("Authorization","Bearer "+token);
        if(body!=null){c.setDoOutput(true);c.setRequestProperty("Content-Type","application/json");try(OutputStream o=c.getOutputStream()){o.write(body.toString().getBytes(StandardCharsets.UTF_8));}}
        try {
            int status=c.getResponseCode();String raw="";
            try(InputStream input=status>=200&&status<300?c.getInputStream():c.getErrorStream()){if(input!=null)raw=read(input,4_000_000);}
            Object parsed;try{parsed=raw.isEmpty()?new JSONObject():new JSONTokener(raw).nextValue();}catch(Exception e){parsed=new JSONObject();}
            if(status<200||status>=300){JSONObject j=parsed instanceof JSONObject?(JSONObject)parsed:new JSONObject();String code=j.optString("error_code",j.optString("code",j.optString("error")));throw new Failure(error(code,status,path),status,code);}
            return parsed;
        }finally{c.disconnect();}
    }
    JSONObject auth(String path,String method,JSONObject body,String token)throws Exception{return (JSONObject)request("/auth/v1/"+path,method,body,token);}
    JSONObject post(String path,JSONObject body)throws Exception{return auth(path,"POST",body,null);}
    static String error(String code,int status,String path){
        switch(code){
            case "invalid_credentials":return "Email or password is incorrect.";
            case "email_not_confirmed":return "Confirm your email address before signing in.";
            case "otp_expired":return "That code has expired or is incorrect. Request a new code.";
            case "weak_password":return "Choose a stronger password.";
            case "email_address_not_authorized":return "Email delivery is restricted. Contact support.";
            case "over_email_send_rate_limit": case "over_request_rate_limit":return "Too many requests. Wait before requesting another code.";
            case "otp_disabled":return "Email-code sign-in is unavailable for this account. Try signing up or another provider.";
            case "email_provider_disabled": case "signup_disabled":return "Registration is not enabled. Contact support.";
            case "user_already_exists":case "email_exists":return "If you already have an account, log in or recover your password.";
            case "provider_disabled":return "This sign-in provider is not enabled yet.";
        }
        if(status>=500&&(path.contains("signup")||path.contains("recover")||path.contains("otp")||path.contains("resend")))return "The email service could not send the verification message. Please try later or contact support.";
        return "Authentication was unsuccessful. Check your details or try again.";
    }
    void settings()throws Exception{
        JSONObject s=auth("settings","GET",null,null);providers=s.optJSONObject("external");if(providers==null)providers=new JSONObject();
        autoConfirm=s.optBoolean("mailer_autoconfirm",false);signupsDisabled=s.optBoolean("disable_signup",false);settingsKnown=true;
    }
    Session validate(JSONObject p)throws Exception{
        Session s=new Session();s.access=p.getString("access_token");s.refresh=p.getString("refresh_token");
        JSONObject u=auth("user","GET",null,s.access);s.id=UUID.fromString(u.getString("id")).toString();s.email=u.getString("email");
        if(s.email.isEmpty()||u.optBoolean("is_anonymous")||u.optString("email_confirmed_at","").isEmpty()||u.isNull("email_confirmed_at"))throw new Failure("The account could not be verified.",403,"unverified");
        JSONObject m=u.optJSONObject("user_metadata");if(m==null)m=new JSONObject();
        s.name="";for(String k:new String[]{"full_name","name","user_name","preferred_username"})if(!m.optString(k,"").trim().isEmpty()){s.name=m.optString(k);break;}
        s.avatar=m.optString("avatar_url",m.optString("picture",""));JSONObject am=u.optJSONObject("app_metadata");s.provider=am==null?"unknown":am.optString("provider","unknown");
        return s;
    }
    Session refresh()throws Exception {
        Session old=current;JSONObject p=post("token?grant_type=refresh_token",obj("refresh_token",old.refresh));
        if(remember)secureWrite("refresh",p.getString("refresh_token"));
        Session fresh=validate(p);if(!old.id.equals(fresh.id))throw new Failure("Account mismatch.",403,"mismatch");current=fresh;return fresh;
    }
    Object authorized(String path,String method,JSONObject body)throws Exception{
        try{return request(path,method,body,current.access);}catch(Failure e){if(e.status!=401)throw e;refresh();return request(path,method,body,current.access);}
    }
    JSONObject profile(){
        String pending=prefs.getString(scoped("pendingEmail"),"");if(pending.equalsIgnoreCase(current.email)){prefs.edit().remove(scoped("pendingEmail")).apply();pending="";}
        long number=member.optLong("member_number",prefs.getLong(scoped("memberNumber"),0));long until=0;
        try{until=OffsetDateTime.parse(member.getString("paid_until")).toInstant().toEpochMilli();}catch(Exception ignored){}
        return obj("id",current.id,"email",current.email,"name",prefs.getString(scoped("name"),current.name),"photo",prefs.getString(scoped("photo"),""),"pendingEmail",pending,"provider",current.provider,"memberId",number>=11111?"sbt-"+number:"","paidPlan",member.optString("paid_plan",""),"paidUntil",until,"legacyBackupAvailable",false);
    }
    void emit(JSONObject r){try{r.put("configured",true);r.put("emailReady",providers.optBoolean("email",true));r.put("googleEnabled",providers.optBoolean("google",false));r.put("githubEnabled",providers.optBoolean("github",false));r.put("providerSettingsKnown",settingsKnown);}catch(Exception ignored){}activity.js("receiveTrackerAuth",r);}
    void emitProfile(String message){emit(obj("event","profile","user",profile(),"message",message));}
    void loadMember(){
        if(current==null)return;
        try{JSONArray rows=(JSONArray)authorized("/rest/v1/tracker_members?select=member_number,paid_plan,paid_until","GET",null);if(rows.length()==1){JSONObject m=rows.getJSONObject(0);long n=m.optLong("member_number",0);if(n>=11111){member=m;prefs.edit().putLong(scoped("memberNumber"),n).apply();emitProfile("");}}}catch(Exception ignored){}
    }
    void enter(Session s,boolean save,boolean ask)throws Exception{
        cloud.reset();current=s;member=new JSONObject();challenge=null;recovery=null;
        remember=save&&!ask;boolean stored=secureWrite("refresh",remember?s.refresh:null);
        prefs.edit().putString("activeAccount",s.id).putBoolean("rememberActive",remember&&stored).apply();
        emit(obj("event","session","user",profile(),"records",record(),"trialStart",0,"rememberSaved",stored));
        if(ask&&save)activity.offerRemember(s.id);
        loadMember();activity.loadAvatar(s.id,s.avatar);billing("billingList",new JSONObject());
    }
    void rememberCurrent(String id){
        if(current==null||!current.id.equals(id))return;
        remember=secureWrite("refresh",current.refresh);prefs.edit().putBoolean("rememberActive",remember).apply();
        if(!remember)activity.toast("Could not save sign-in. Sign in again next time.");
    }
    void clear(){
        cloud.reset();current=null;member=new JSONObject();recovery=null;challenge=null;remember=false;
        secureWrite("refresh",null);secureWrite("oauth",null);
        ReminderReceiver.cancelAll(activity);prefs.edit().remove("activeAccount").putBoolean("rememberActive",false).commit();
        activity.jsNoArgs("clearTrackerAccount");
    }
    void action(JSONObject body) {
        String a=body.optString("action"),email=body.optString("email").trim(),password=body.optString("password"),code=body.optString("code");boolean save=body.optBoolean("remember",true);
        try {
            if(a.equals("cancel")){challenge=null;recovery=null;secureWrite("oauth",null);return;}
            if(a.equals("status")){
                if(current!=null){emit(obj("event","session","user",profile(),"records",record(),"trialStart",0));return;}
                String token=secureRead("refresh");if(token==null){emit(obj("event","signedOut"));return;}
                JSONObject p=post("token?grant_type=refresh_token",obj("refresh_token",token));secureWrite("refresh",p.getString("refresh_token"));enter(validate(p),true,false);return;
            }
            if(a.equals("logout")||a.equals("logoutAll")){
                Session s=current;
                if(a.equals("logoutAll")&&s!=null)authorized("/auth/v1/logout?scope=global","POST",new JSONObject());
                clear();emit(obj("event","signedOut"));
                if(a.equals("logout")&&s!=null)try{auth("logout?scope=local","POST",new JSONObject(),s.access);}catch(Exception ignored){}return;
            }
            if(a.startsWith("profile")){profileAction(a,body);return;}
            if(current!=null) return;
            if(a.equals("oauth")){startOAuth(body.optString("provider"),save);return;}
            if(a.equals("login")){enter(validate(post("token?grant_type=password",obj("email",email,"password",password))),save,true);return;}
            if(a.equals("signup")){
                if(password.length()<8)throw new Failure("Use at least 8 characters.",0,"");
                settings();if(signupsDisabled||autoConfirm||!providers.optBoolean("email"))throw new Failure("Verified email registration is not enabled. Contact support.",0,"");
                JSONObject p=post("signup",obj("email",email,"password",password));
                if(p.has("access_token")){enter(validate(p),save,true);return;}
                challenge=new Challenge(email,"email","signup",save);challengeReply(false);return;
            }
            if(a.equals("forgot")||a.equals("otp")){
                settings();if(!providers.optBoolean("email"))throw new Failure("Email sign-in is not enabled.",0,"");
                post(a.equals("forgot")?"recover":"otp",a.equals("forgot")?obj("email",email):obj("email",email,"create_user",!signupsDisabled&&!autoConfirm));
                challenge=new Challenge(email,a.equals("forgot")?"recovery":"email",a,save);challengeReply(false);return;
            }
            if(a.equals("resendCode")){
                if(challenge==null||recovery!=null)throw new Failure("Request an email code first.",0,"");
                long remaining=60-(System.currentTimeMillis()-challenge.requested)/1000;
                if(remaining>0){emit(obj("event","resendWait","retryAfterSeconds",remaining,"message","Wait before requesting another code."));return;}
                challenge.requested=System.currentTimeMillis();
                if(challenge.origin.equals("signup"))post("resend",obj("type","signup","email",challenge.email));
                else if(challenge.origin.equals("forgot"))post("recover",obj("email",challenge.email));
                else post("otp",obj("email",challenge.email,"create_user",false));
                challengeReply(true);return;
            }
            if(a.equals("verify")||a.equals("recovery")){
                if(challenge==null||!challenge.email.equals(email)||!code.matches("[0-9]{6,10}")||a.equals("recovery")!=challenge.kind.equals("recovery"))throw new Failure("Request an email code first.",0,"");
                Session s=validate(post("verify",obj("email",email,"token",code,"type",challenge.kind)));
                if(a.equals("recovery")){recovery=s;emit(obj("event","reset"));}else enter(s,challenge.remember,true);return;
            }
            if(a.equals("reset")){
                if(recovery==null||password.length()<8)throw new Failure("Verify your recovery code and choose a longer password.",0,"");
                auth("user","PUT",obj("password",password),recovery.access);
                try{auth("logout?scope=local","POST",new JSONObject(),recovery.access);}catch(Exception ignored){}
                recovery=null;challenge=null;secureWrite("refresh",null);emit(obj("event","passwordChanged","message","Password updated. Log in with your new password."));return;
            }
        }catch(Exception e){
            String msg=e instanceof Failure?e.getMessage():"Could not reach the account service. Check your connection and try again.";
            if(a.equals("status")){
                if(e instanceof Failure&&(((Failure)e).status==400||((Failure)e).status==401||((Failure)e).status==403)){clear();emit(obj("event","signedOut","message","Your session expired. Sign in again."));}
                else emit(obj("event","restoreFailed","message","Could not restore your session. Retry when connected, or use another account."));
            }else emit(obj("event",a.startsWith("profile")||a.equals("logoutAll")?"profileError":"error","message",msg));
        }
    }
    void challengeReply(boolean resent){emit(obj("event",challenge.kind.equals("recovery")?"recovery":"verify","email",challenge.email,"resent",resent,"retryAfterSeconds",60));}
    void startOAuth(String provider,boolean save)throws Exception{
        if(!provider.equals("google")&&!provider.equals("github"))throw new Failure("Unknown provider.",0,"");
        settings();if(!providers.optBoolean(provider))throw new Failure("This sign-in provider is not enabled.",0,"");
        byte[] random=new byte[48];new SecureRandom().nextBytes(random);String verifier=b64(random);
        String digest=b64(MessageDigest.getInstance("SHA-256").digest(verifier.getBytes(StandardCharsets.US_ASCII)));
        if(!secureWrite("oauth",obj("verifier",verifier,"remember",save,"started",System.currentTimeMillis()).toString()))throw new Failure("Could not start secure sign-in.",0,"");
        Uri u=Uri.parse(base+"/auth/v1/authorize").buildUpon().appendQueryParameter("provider",provider).appendQueryParameter("redirect_to",CALLBACK).appendQueryParameter("code_challenge",digest).appendQueryParameter("code_challenge_method","s256").build();
        activity.startOAuth(u);
    }
    void oauthCallback(Uri u){
        try{
            String raw=secureRead("oauth");if(raw==null)return;JSONObject pending=new JSONObject(raw);secureWrite("oauth",null);
            if(System.currentTimeMillis()-pending.getLong("started")>600000||u.getQueryParameter("code")==null)throw new Failure("Sign-in was cancelled or expired. Try again.",0,"");
            enter(validate(post("token?grant_type=pkce",obj("auth_code",u.getQueryParameter("code"),"code_verifier",pending.getString("verifier")))),pending.optBoolean("remember"),true);
        }catch(Exception e){emit(obj("event","error","message","Could not verify provider sign-in. Try again."));}
    }
    void profileAction(String a,JSONObject b)throws Exception {
        if(current==null)throw new Failure("Sign in first.",0,"");
        if(a.equals("profilePhoto")){activity.pickProfile(current.id);return;}
        if(a.equals("profileRemovePhoto")){prefs.edit().remove(scoped("photo")).putBoolean(scoped("customPhoto"),true).apply();emitProfile("Profile picture removed.");return;}
        if(a.equals("profileName")){
            String name=b.optString("name").trim();if(name.length()>100)throw new Failure("Use a shorter name.",0,"");
            prefs.edit().putString(scoped("name"),name).apply();emitProfile("Profile saved.");return;
        }
        String email=b.optString("email").trim(),code=b.optString("code");
        if(a.equals("profileEmailStart")){
            if(email.length()>254||!email.contains("@")||email.equalsIgnoreCase(current.email))throw new Failure("Enter a different valid email address.",0,"");
            authorized("/auth/v1/user","PUT",obj("email",email));prefs.edit().putString(scoped("pendingEmail"),email).apply();emitProfile("Check both your current and new email inboxes for confirmation codes.");
        }else if(a.equals("profileEmailVerify")){
            String pending=prefs.getString(scoped("pendingEmail"),"");
            if(pending.isEmpty()||(!email.equalsIgnoreCase(current.email)&&!email.equalsIgnoreCase(pending))||!code.matches("[0-9]{6,10}"))throw new Failure("Choose the address that received your email-change code.",0,"");
            JSONObject p=post("verify",obj("email",email,"token",code,"type","email_change"));
            if(p.has("access_token")){Session s=validate(p);if(!s.id.equals(current.id))throw new Failure("Account mismatch.",403,"");current=s;if(remember)secureWrite("refresh",s.refresh);}
            emitProfile(current.email.equalsIgnoreCase(pending)?"Verified email updated.":"Code accepted. Confirm the other email address if required.");
        }
    }
    void billing(String action,JSONObject b){
        if(current==null)return;String id=current.id;
        try{
            JSONObject p;
            switch(action){
                case "billingList":p=obj("action","list");break;
                case "billingCreate":
                    String plan=b.optString("plan"),mode=b.optString("billing_mode");
                    if(!plan.matches("trial|monthly|quarterly|halfyearly|yearly|lifetime")||!mode.matches("prepaid|auto_renew"))return;
                    p=obj("action","create","plan",plan,"billing_mode",mode);break;
                case "billingStatus":case "billingResume":case "billingCancel":
                    p=obj("action",action.equals("billingCancel")?"cancel":"status","checkout_id",UUID.fromString(b.optString("checkout_id")).toString());break;
                default:return;
            }
            JSONObject res=(JSONObject)authorized("/functions/v1/razorpay-test-checkout","POST",p);
            if(!"test".equals(res.optString("mode")))throw new IOException("Unexpected mode");
            String link="";JSONObject checkout=res.optJSONObject("checkout");if(checkout!=null){link=checkout.optString("checkout_url","");checkout.remove("checkout_url");
                String state=checkout.optString("status");if(state.matches("open|refund_pending|verified"))prefs.edit().putString(scoped("checkout"),checkout.optString("id")).apply();
            }
            JSONArray rows=res.optJSONArray("checkouts");if(rows!=null)for(int i=0;i<rows.length();i++){JSONObject row=rows.optJSONObject(i);if(row!=null)row.remove("checkout_url");}
            res.put("accountID",id);activity.js("receiveTestBilling",res);
            if((action.equals("billingCreate")||action.equals("billingResume"))&&!link.isEmpty()){
                Uri u=Uri.parse(link);String host=u.getHost();
                if("https".equals(u.getScheme())&&u.getUserInfo()==null&&u.getPort()==-1&&host!=null&&(host.equals("rzp.io")||host.equals("razorpay.com")||host.endsWith(".razorpay.com")))activity.openExternal(u);
            }
        }catch(Exception e){String code=e instanceof Failure?((Failure)e).code:"";activity.js("receiveTestBilling",obj("accountID",id,"error",code.isEmpty()?"checkout_service_unavailable":code));}
    }
}
