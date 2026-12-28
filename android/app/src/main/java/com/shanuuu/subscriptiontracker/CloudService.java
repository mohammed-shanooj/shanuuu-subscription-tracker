package com.shanuuu.subscriptiontracker;

import org.json.*;
import okhttp3.*;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Instant;
import java.util.Objects;
import java.util.concurrent.TimeUnit;
import static com.shanuuu.subscriptiontracker.AccountService.obj;

/** Native account-scoped CAS storage. Never expose a bearer token to WebView. */
final class CloudService {
    final AccountService a; final MainActivity activity;
    final OkHttpClient http = new OkHttpClient.Builder().followRedirects(false).followSslRedirects(false).callTimeout(25,TimeUnit.SECONDS).build();
    static final MediaType JSON=MediaType.get("application/json");
    String comparedAccount, comparedRaw, comparedPayload; Long comparedRevision;
    CloudService(AccountService a){this.a=a;activity=a.activity;}
    void reset(){comparedAccount=null;comparedRaw=null;comparedRevision=null;comparedPayload=null;}
    String key(String id){return "cloud."+id+".";}
    String digest(String raw)throws Exception{
        byte[] bytes=MessageDigest.getInstance("SHA-256").digest(raw.getBytes(StandardCharsets.UTF_8));
        StringBuilder s=new StringBuilder();for(byte b:bytes)s.append(String.format(java.util.Locale.ROOT,"%02x",b&255));return s.toString();
    }
    boolean enabled(String id){return a.prefs.getBoolean(key(id)+"enabled",false);}
    JSONObject baseline(String id){try{return new JSONObject(a.prefs.getString(key(id)+"baseline","{}"));}catch(Exception e){return new JSONObject();}}
    void setBaseline(String id,String raw,long rev,int count)throws Exception{
        if(!a.prefs.edit().putString(key(id)+"baseline",obj("digest",digest(raw),"revision",rev,"count",count).toString()).commit())throw new IllegalStateException("Cannot save sync baseline");
    }
    void reply(String id,String action,String status,boolean checked,Long revision,String raw,int count,boolean demo,boolean busy){
        reply(id,action,status,checked,revision,raw,count,demo,busy,0,false);
    }
    void reply(String id,String action,String status,boolean checked,Long revision,String raw,int count,boolean demo,boolean busy,int remoteCount,boolean remoteDemo){
        if(a.current==null||!id.equals(a.current.id))return;
        JSONObject b=baseline(id);
        try{
            activity.js("receiveNativeCloud",obj("accountID",id,"action",action,"status",status,"checked",checked,"hasCloud",revision!=null,"busy",busy,"autoEnabled",enabled(id),
                "baselineDigest",b.opt("digest")==null?JSONObject.NULL:b.opt("digest"),"baselineRevision",b.opt("revision")==null?JSONObject.NULL:b.opt("revision"),"baselineCount",b.optInt("count"),"localDigest",digest(raw),"remoteRevision",revision==null?JSONObject.NULL:revision,"localCount",count,"demo",demo,"remoteCount",remoteCount,"remoteDemo",remoteDemo));
        }catch(Exception ignored){}
    }
    JSONArray call(String id,String method,Long revision,JSONObject payload)throws Exception{
        HttpUrl.Builder url=Objects.requireNonNull(HttpUrl.parse(a.base+"/rest/v1/tracker_web_records")).newBuilder().addQueryParameter("select","user_id,payload,revision");
        if(!"POST".equals(method))url.addQueryParameter("user_id","eq."+id);
        if("PATCH".equals(method))url.addQueryParameter("revision","eq."+revision);
        Request.Builder req=new Request.Builder().url(url.build()).header("apikey",a.key).header("Authorization","Bearer "+a.current.access).header("Accept","application/json");
        if(payload!=null){
            long rev=revision==null?0:revision;
            if(rev<0||rev==Long.MAX_VALUE)throw new IllegalArgumentException("Invalid revision");
            JSONObject body=obj("payload",payload,"revision",rev+1);
            if("POST".equals(method))body.put("user_id",id);
            else body.put("updated_at",Instant.now().toString());
            req.header("Prefer","return=representation").method(method,RequestBody.create(body.toString(),JSON));
        }else req.get();
        try(Response res=http.newCall(req.build()).execute()){
            if(!res.isSuccessful()||res.body()==null)throw new IllegalStateException("Cloud request failed");
            JSONArray rows=new JSONArray(AccountService.read(res.body().byteStream(),15_000_000));
            if(rows.length()>1)throw new IllegalStateException("Unexpected cloud result");
            for(int i=0;i<rows.length();i++)if(!id.equalsIgnoreCase(rows.getJSONObject(i).getString("user_id")))throw new IllegalStateException("Account mismatch");
            return rows;
        }
    }
    void action(String action,JSONObject body){
        if(a.current==null)return;
        String id=a.current.id,raw=a.record();int count=0;boolean demo=false;
        try{
            JSONObject local="null".equals(raw)?obj("items",new JSONArray(),"currency","INR","demo",false):new JSONObject(raw);
            JSONArray localItems=local.getJSONArray("items");count=localItems.length();demo=local.optBoolean("demo");
            if("cloudAuto".equals(action)){
                boolean wanted=body.optBoolean("enabled");
                if(wanted&&baseline(id).optString("digest").isEmpty()){reply(id,action,"First compare and manually upload or restore a copy; then enable sync.",false,null,raw,count,demo,false);return;}
                if(!a.prefs.edit().putBoolean(key(id)+"enabled",wanted).commit())throw new IllegalStateException("Cannot save sync preference");
                reply(id,action,wanted?"Automatic sync enabled while the app is open.":"Automatic sync disabled; copies remain unchanged.",false,null,raw,count,demo,false);return;
            }
            if("cloudPoll".equals(action)&&!enabled(id)){reply(id,action,"Automatic sync is off. Compare copies to begin.",false,null,raw,count,demo,false);return;}
            reply(id,action,"Checking account cloud backup…",false,null,raw,count,demo,true);
            JSONObject user=(JSONObject)a.authorized("/auth/v1/user","GET",null);
            if(!id.equalsIgnoreCase(user.optString("id"))||user.optBoolean("is_anonymous")||user.optString("email_confirmed_at","").isEmpty()||user.isNull("email_confirmed_at"))throw new IllegalStateException("Account verification required");
            JSONArray rows=call(id,"GET",null,null);
            if(a.current==null||!id.equals(a.current.id)||!raw.equals(a.record()))throw new IllegalStateException("Local records changed");
            JSONObject row=rows.optJSONObject(0),remote=row==null?null:row.getJSONObject("payload");
            Long revision=row==null?null:row.getLong("revision");
            if(revision!=null&&revision<1)throw new IllegalStateException("Invalid cloud revision");
            if("cloudInspect".equals(action)||"cloudPoll".equals(action)){
                comparedAccount=id;comparedRaw=raw;comparedRevision=revision;comparedPayload=remote==null?null:remote.toString();
                int remoteCount=remote==null?0:remote.getJSONArray("items").length();
                reply(id,action,"Android: "+count+" plans. "+(remote==null?"No cloud copy.":"Cloud: "+remoteCount+" plans (revision "+revision+")."),true,revision,raw,count,demo,false,remoteCount,remote!=null&&remote.optBoolean("demo"));return;
            }
            boolean compared=id.equals(comparedAccount)&&raw.equals(comparedRaw)&&Objects.equals(revision,comparedRevision)&&Objects.equals(remote==null?null:remote.toString(),comparedPayload);reset();
            if(!compared)throw new IllegalStateException("Copies changed; compare again");
            if(body.optBoolean("automatic")){
                JSONObject b=baseline(id);
                if(!enabled(id)||revision==null||demo||!b.has("digest")||!b.has("revision"))throw new IllegalStateException("Sync paused");
                boolean lc=!digest(raw).equals(b.getString("digest")),rc=revision!=b.getLong("revision");
                if(remote==null||remote.optBoolean("demo")||(rc&&b.optInt("count")>0&&remote.getJSONArray("items").length()==0))throw new IllegalStateException("Cloud copy cleared or contains sample plans");
                if(!("cloudUpload".equals(action)&&lc&&!rc&&!(b.optInt("count")>0&&count==0))&&! ("cloudRestore".equals(action)&&!lc&&rc&&revision>b.getLong("revision")))throw new IllegalStateException("Sync conflict");
            }
            if("cloudUpload".equals(action)){
                if(demo)throw new IllegalStateException("Sample records cannot be uploaded");
                JSONArray saved=call(id,revision==null?"POST":"PATCH",revision,local);
                if(saved.length()!=1)throw new IllegalStateException("Cloud revision changed");
                setBaseline(id,raw,saved.getJSONObject(0).getLong("revision"),count);
                reply(id,action,"Cloud upload complete.",false,null,raw,count,demo,false);
            }else if("cloudRestore".equals(action)){
                if(remote==null||remote.optBoolean("demo")||revision==null||!body.has("expected"))throw new IllegalStateException("No valid cloud copy");
                String restored=activity.restoreCloud(remote,body.getString("expected"));
                if(restored==null||a.current==null||!id.equals(a.current.id)||!raw.equals(a.record()))throw new IllegalStateException("Restore interrupted");
                a.saveRecord(restored);setBaseline(id,restored,revision,remote.getJSONArray("items").length());
                reply(id,action,"Cloud copy restored to this Android.",false,null,restored,remote.getJSONArray("items").length(),false,false);
            }
        }catch(Exception e){reset();reply(id,action,"Cloud sync paused or unavailable. Your local records are preserved; compare again.",false,null,raw,count,demo,false);}
    }
}
