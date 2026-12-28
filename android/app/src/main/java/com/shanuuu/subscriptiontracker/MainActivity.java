package com.shanuuu.subscriptiontracker;

import android.Manifest;
import android.app.*;
import android.content.*;
import android.content.pm.PackageManager;
import android.graphics.*;
import android.net.Uri;
import android.os.*;
import android.provider.Settings;
import android.view.*;
import android.webkit.*;
import android.widget.*;
import androidx.core.content.FileProvider;
import androidx.webkit.*;
import com.google.mlkit.vision.common.InputImage;
import com.google.mlkit.vision.text.TextRecognition;
import com.google.mlkit.vision.text.TextRecognizer;
import com.google.mlkit.vision.text.latin.TextRecognizerOptions;
import org.json.*;
import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.concurrent.*;

public final class MainActivity extends Activity {
    private static final String ORIGIN="https://appassets.androidplatform.net", HOME=ORIGIN+"/assets/web/index.html";
    private static final int PICK_FILES=100, PICK_PROFILE=101, PICK_SCAN=102, NOTIFY=103;
    private final ExecutorService io=Executors.newSingleThreadExecutor();
    private WebView web;private AccountService account;private ValueCallback<Uri[]> fileCallback;
    private String pickerAccount;private volatile boolean destroyed, loaded;
    private boolean awaitingOAuth, oauthLeft; private Uri pendingCallback;
    private FrameLayout root;
    @Override public void onCreate(Bundle state){
        super.onCreate(state);
        getWindow().setStatusBarColor(android.graphics.Color.WHITE);getWindow().setNavigationBarColor(android.graphics.Color.WHITE);
        getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR|View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
        root=new FrameLayout(this);root.setBackgroundColor(Color.WHITE);
        if(Build.VERSION.SDK_INT>=30){
            getWindow().setDecorFitsSystemWindows(false);
            root.setOnApplyWindowInsetsListener((v,w)->{android.graphics.Insets bars=w.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout());android.graphics.Insets ime=w.getInsets(WindowInsets.Type.ime());v.setPadding(bars.left,bars.top,bars.right,Math.max(bars.bottom,ime.bottom));return w;});
        }
        setContentView(root);root.requestApplyInsets();
        try{account=new AccountService(this);}catch(Exception e){showError("Account configuration could not load.");return;}
        if(!WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)){showError("Update Android System WebView or Chrome, then reopen Shanuuu’s.");return;}
        try{
            web=new WebView(this);root.addView(web,new FrameLayout.LayoutParams(-1,-1));web.setBackgroundColor(Color.WHITE);
            WebView.setWebContentsDebuggingEnabled(false);
            WebSettings s=web.getSettings();s.setJavaScriptEnabled(true);s.setDomStorageEnabled(false);s.setAllowFileAccess(false);s.setAllowContentAccess(false);s.setAllowFileAccessFromFileURLs(false);s.setAllowUniversalAccessFromFileURLs(false);s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);s.setSupportMultipleWindows(false);s.setBuiltInZoomControls(false);s.setDisplayZoomControls(false);s.setSupportZoom(false);s.setTextZoom(100);s.setCacheMode(WebSettings.LOAD_NO_CACHE);
            if(Build.VERSION.SDK_INT>=26)s.setSafeBrowsingEnabled(true);
            android.webkit.CookieManager.getInstance().setAcceptThirdPartyCookies(web,false);
            WebViewAssetLoader loader=new WebViewAssetLoader.Builder().addPathHandler("/assets/",new WebViewAssetLoader.AssetsPathHandler(this)).build();
            web.setWebViewClient(new WebViewClient(){
                @Override public WebResourceResponse shouldInterceptRequest(WebView v,WebResourceRequest r){
                    Uri u=r.getUrl();if("https".equals(u.getScheme())&&"appassets.androidplatform.net".equals(u.getHost())&&u.getPort()==-1&&u.getPath()!=null&&u.getPath().startsWith("/assets/web/")){WebResourceResponse response=loader.shouldInterceptRequest(u);if(response!=null)return response;}
                    return new WebResourceResponse("text/plain","UTF-8",403,"Blocked",Collections.emptyMap(),new ByteArrayInputStream(new byte[0]));
                }
                @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest r){if(!r.isForMainFrame())return true;Uri u=r.getUrl();if(HOME.equals(u.toString()))return false;if(r.hasGesture()||"https".equals(u.getScheme())||"mailto".equals(u.getScheme()))openExternal(u);return true;}
                @Override public void onPageFinished(WebView v,String url){if(HOME.equals(url)){loaded=true;if(pendingCallback!=null){Uri u=pendingCallback;pendingCallback=null;submit(()->account.oauthCallback(u));}}}
            });
            web.setWebChromeClient(new WebChromeClient(){
                @Override public boolean onJsAlert(WebView view,String url,String message,JsResult result){new AlertDialog.Builder(MainActivity.this).setMessage(message).setPositiveButton("OK",(d,w)->result.confirm()).setOnCancelListener(d->result.cancel()).show();return true;}
                @Override public boolean onJsConfirm(WebView view,String url,String message,JsResult result){new AlertDialog.Builder(MainActivity.this).setMessage(message).setPositiveButton("Continue",(d,w)->result.confirm()).setNegativeButton("Cancel",(d,w)->result.cancel()).setOnCancelListener(d->result.cancel()).show();return true;}
                @Override public boolean onShowFileChooser(WebView view,ValueCallback<Uri[]> callback,FileChooserParams params){
                    if(fileCallback!=null)fileCallback.onReceiveValue(null);fileCallback=callback;
                    try{Intent i=new Intent(Intent.ACTION_OPEN_DOCUMENT).setType("*/*").addCategory(Intent.CATEGORY_OPENABLE);i.putExtra(Intent.EXTRA_MIME_TYPES,new String[]{"application/json","text/plain","text/csv","text/tab-separated-values","application/octet-stream"});startActivityForResult(i,PICK_FILES);}
                    catch(Exception e){fileCallback.onReceiveValue(null);fileCallback=null;toast("No file picker available.");}return true;
                }
            });
            WebViewCompat.addWebMessageListener(web,"AndroidBridge",Collections.singleton(ORIGIN),(view,message,sourceOrigin,isMainFrame,reply)->{
                if(!isMainFrame||!(ORIGIN.equals(sourceOrigin.toString())|| (ORIGIN+"/").equals(sourceOrigin.toString()))||!HOME.equals(view.getUrl()))return;
                String raw=message.getData();if(raw==null||raw.length()>16_000_000)return;
                try{JSONObject j=new JSONObject(raw);String name=j.optString("name");Object b=j.opt("body");submit(()->bridge(name,b));}catch(Exception ignored){}
            });
            receiveIntent(getIntent());web.loadUrl(HOME);
        }catch(Exception e){showError("Android WebView could not start. Update Android System WebView and retry.");}
    }
    void submit(Runnable r){if(!destroyed)io.execute(()->{try{r.run();}catch(Exception e){toast("Could not complete the request. Please try again.");}});}
    private void showError(String m){root.removeAllViews();TextView t=new TextView(this);t.setText(m);t.setPadding(30,30,30,30);t.setTextSize(18);root.addView(t);}
    void js(String fn,Object value){
        String json=value instanceof String?JSONObject.quote((String)value):String.valueOf(value);
        // JSON encoding, including line separators, prevents executable data.
        json=json.replace("\u2028","\\u2028").replace("\u2029","\\u2029");
        final String encoded=json;
        runOnUiThread(()->{if(!destroyed&&web!=null&&HOME.equals(web.getUrl()))web.evaluateJavascript("if(typeof window."+fn+"==='function')window."+fn+"("+encoded+");",null);});
    }
    void jsNoArgs(String fn){runOnUiThread(()->{if(!destroyed&&web!=null&&HOME.equals(web.getUrl()))web.evaluateJavascript("if(typeof window."+fn+"==='function')window."+fn+"();",null);});}
    void toast(String s){runOnUiThread(()->{if(!destroyed)Toast.makeText(this,s,Toast.LENGTH_LONG).show();});}
    private void bridge(String name,Object body) {
        JSONObject b=body instanceof JSONObject?(JSONObject)body:new JSONObject();
        if(name.equals("trackerAuth")){account.action(b);return;}
        if(name.equals("contactSupport")){compose("Shanuuu’s – "+("feedback".equals(body)?"Feedback and review":"Support request"),"Please describe your issue:\n\n");return;}
        if(account.current==null)return;
        try{
            switch(name){
                case "savePlans":if(body instanceof String)account.saveRecord((String)body);break;
                case "shareFile":shareFile(b);break;
                case "scanPhotos":pickScan(account.current.id);break;
                case "syncReminders":{JSONArray events=b.optJSONArray("events");if(events!=null)js("receiveReminderStatus",ReminderReceiver.schedule(this,account.current.id,events));break;}
                case "requestNotifications":requestNotifications();break;
                case "openSettings":runOnUiThread(()->startActivity(new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE,getPackageName())));break;
                case "testNotification":if(ReminderReceiver.granted(this)){ReminderReceiver.notify(this,9823,"Shanuuu’s","Your subscription reminders are enabled.");}else toast("Enable notifications first.");break;
                case "startTrial":account.billing("billingCreate",AccountService.obj("plan","trial","billing_mode","prepaid"));break;
                case "settingsAction":settingsAction(b);break;
            }
        }catch(Exception e){toast("Could not save or complete the request. Please try again.");}
    }
    void settingsAction(JSONObject b)throws Exception{
        String a=b.optString("action");
        if(a.startsWith("cloud")){account.cloud.action(a,b);return;}
        if(a.startsWith("billing")){account.billing(a,b);return;}
        switch(a){
            case "feedback":String category=b.optString("category"),message=b.optString("message").trim(),reply=b.optString("reply").trim();
                if(category.matches("Feature|Bug|Other|Review")&&!message.isEmpty()&&message.length()<=4000&&reply.length()<=254)compose("Shanuuu’s – "+category,message+(reply.isEmpty()?"":"\n\nReply email: "+reply));break;
            case "deleteOnline":deleteAccount("request",null,account.current.id);break;
            case "deleteRequest":compose("Shanuuu’s – Account deletion request","Please delete my account.\nAccount email: "+account.current.email+"\nMember ID: "+account.profile().optString("memberId")+"\nPlease verify my identity before deletion.");break;
            case "accountExport":Object records=new JSONTokener(account.record()).nextValue();shareFile(AccountService.obj("name","shanuuu-account-data.json","content",AccountService.obj("account",account.profile(),"subscriptions",records,"previewStart",0).toString(2),"type","application/json"));break;
            case "invite":shareText("Track renewals, prepaid plans and trials with Shanuuu’s Subscription Tracker. Ask the app owner for the private installation link.");break;
        }
    }
    // IO executor serializes cloud operations and local save messages. Only the
    // bundled trusted page validates/normalizes the restored record.
    String restoreCloud(JSONObject remote,String expected)throws Exception{
        java.util.concurrent.CompletableFuture<String> result=new java.util.concurrent.CompletableFuture<>();
        String args=remote.toString()+","+JSONObject.quote(expected);
        runOnUiThread(()->{
            if(destroyed||web==null||!HOME.equals(web.getUrl())){result.complete(null);return;}
            web.evaluateJavascript("window.restoreNativeCloudRecords("+args.replace("\u2028","\\u2028").replace("\u2029","\\u2029")+")",raw->{
                try{Object parsed=new JSONTokener(raw).nextValue();result.complete(parsed instanceof String?(String)parsed:null);}catch(Exception e){result.complete(null);}
            });
        });
        return result.get(12,TimeUnit.SECONDS);
    }
    void deleteAccount(String action,String code,String id){
        if(account.current==null||!id.equals(account.current.id))return;
        try{
            JSONObject body=AccountService.obj("action",action);
            if("confirm".equals(action)){
                if(code==null||!code.matches("[0-9]{6,10}")){toast("Enter the emailed verification code.");return;}
                body.put("confirmation","DELETE");body.put("code",code);
            }
            JSONObject response=(JSONObject)account.authorized("/functions/v1/account-deletion","POST",body);
            if(account.current==null||!id.equals(account.current.id))return;
            if("request".equals(action)&&response.optBoolean("code_sent")){
                runOnUiThread(()->{
                    if(destroyed)return;
                    EditText input=new EditText(this);input.setInputType(android.text.InputType.TYPE_CLASS_NUMBER);
                    new AlertDialog.Builder(this).setTitle("Verify account deletion").setMessage("Deletion is permanent. Cloud records will be removed, and external subscriptions will not be cancelled. Export a backup first. Enter your email code.").setView(input)
                    .setNegativeButton("Cancel",null).setPositiveButton("Delete my account",(d,w)->{String entered=input.getText().toString().trim();submit(()->deleteAccount("confirm",entered,id));}).show();
                });
            }else if("confirm".equals(action)&&response.optBoolean("deleted")){
                SharedPreferences.Editor edit=account.prefs.edit();
                for(String field:new String[]{"records","name","photo","customPhoto","memberNumber","pendingEmail","checkout"})edit.remove(field+"."+id);
                for(String name:account.prefs.getAll().keySet())if(name.startsWith(account.cloud.key(id)))edit.remove(name);
                edit.commit();account.clear();account.emit(AccountService.obj("event","signedOut","message","Account deletion confirmed. Copies on other devices and exports may remain."));
            }else toast("Account deletion was not confirmed. Contact Support.");
        }catch(Exception e){toast("Online deletion is unavailable or verification failed. Do not assume your account was deleted.");}
    }
    void openExternal(Uri uri){
        String scheme=uri.getScheme();
        if(!"https".equals(scheme)&&!"mailto".equals(scheme))return;
        if("https".equals(scheme)&&(uri.getHost()==null||uri.getUserInfo()!=null))return;
        runOnUiThread(()->{try{startActivity(new Intent("mailto".equals(scheme)?Intent.ACTION_SENDTO:Intent.ACTION_VIEW,uri));}catch(Exception e){toast("No suitable app is available to open this link.");}});
    }
    void compose(String subject,String body){openExternal(Uri.parse("mailto:mohammedshanooj03@gmail.com?subject="+Uri.encode(subject)+"&body="+Uri.encode(body)));}
    void shareText(String text){runOnUiThread(()->startActivity(Intent.createChooser(new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT,text),"Share")));}
    void shareFile(JSONObject b)throws Exception{
        String name=b.optString("name","tracker-export.json").replaceAll("[^a-zA-Z0-9_.-]","_");if(name.length()>120||name.equals(".")||name.equals("..")||name.isEmpty())name="tracker-export.json";
        String content=b.optString("content","");if(content.length()>15_000_000)return;
        File dir=new File(getCacheDir(),"exports");dir.mkdirs();File f=new File(dir,name);
        try(FileOutputStream out=new FileOutputStream(f)){out.write(content.getBytes(StandardCharsets.UTF_8));}
        Uri u=FileProvider.getUriForFile(this,getPackageName()+".files",f);
        String mime=name.endsWith(".ics")?"text/calendar":name.endsWith(".csv")?"text/csv":"application/json";
        runOnUiThread(()->{Intent i=new Intent(Intent.ACTION_SEND).setType(mime).putExtra(Intent.EXTRA_STREAM,u).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);i.setClipData(ClipData.newRawUri("Export",u));startActivity(Intent.createChooser(i,"Save or share backup"));});
    }
    void offerRemember(String id){
        runOnUiThread(()->{if(destroyed)return;new AlertDialog.Builder(this).setTitle("Save sign-in on this Android device?").setMessage("Keep your account signed in using Android Keystore. Shanuuu’s never saves your password. You can sign out in Settings.").setNegativeButton("Not now",null).setPositiveButton("Save sign-in",(d,w)->submit(()->account.rememberCurrent(id))).show();});
    }
    void startOAuth(Uri u){runOnUiThread(()->{try{awaitingOAuth=true;oauthLeft=false;startActivity(new Intent(Intent.ACTION_VIEW,u));}catch(Exception e){awaitingOAuth=false;submit(()->{account.secureWrite("oauth",null);account.emit(AccountService.obj("event","error","message","Unable to open provider sign-in."));});}});}
    private void receiveIntent(Intent i){Uri u=i.getData();if(u==null||!"shanuuu-auth".equals(u.getScheme())||!"callback".equals(u.getHost()))return;awaitingOAuth=false;oauthLeft=false;if(loaded)submit(()->account.oauthCallback(u));else pendingCallback=u;}
    @Override protected void onNewIntent(Intent i){super.onNewIntent(i);setIntent(i);receiveIntent(i);}
    @Override protected void onPause(){super.onPause();if(awaitingOAuth)oauthLeft=true;}
    @Override protected void onResume(){super.onResume();
        if(awaitingOAuth&&oauthLeft){new Handler(Looper.getMainLooper()).postDelayed(()->{if(awaitingOAuth&&oauthLeft){awaitingOAuth=false;oauthLeft=false;submit(()->{account.secureWrite("oauth",null);account.emit(AccountService.obj("event","error","message","Sign-in was cancelled. Try again."));});}},900);}
        if(loaded&&account!=null){jsNoArgs("refreshTracker");submit(()->{if(account.current!=null){account.loadMember();String id=account.prefs.getString(account.scoped("checkout"),"");if(!id.isEmpty())account.billing("billingStatus",AccountService.obj("checkout_id",id));}});}
    }
    void requestNotifications(){runOnUiThread(()->{
        ReminderReceiver.channel(this);
        if(Build.VERSION.SDK_INT>=33&&checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)!=PackageManager.PERMISSION_GRANTED){
            account.prefs.edit().putBoolean("askedNotifications",true).apply();requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS},NOTIFY);
        }else jsNoArgs("refreshTracker");
    });}
    @Override public void onRequestPermissionsResult(int request,String[] permissions,int[] grants){super.onRequestPermissionsResult(request,permissions,grants);if(request==NOTIFY)jsNoArgs("refreshTracker");}
    void pickProfile(String id){runOnUiThread(()->{pickerAccount=id;try{startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT).setType("image/*").addCategory(Intent.CATEGORY_OPENABLE),PICK_PROFILE);}catch(Exception e){toast("Photo picker unavailable.");}});}
    void pickScan(String id){runOnUiThread(()->{pickerAccount=id;try{startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT).setType("image/*").addCategory(Intent.CATEGORY_OPENABLE).putExtra(Intent.EXTRA_ALLOW_MULTIPLE,true),PICK_SCAN);}catch(Exception e){toast("Photo picker unavailable.");}});}
    @Override protected void onActivityResult(int request,int result,Intent data){super.onActivityResult(request,result,data);
        ArrayList<Uri> uris=new ArrayList<>();if(result==RESULT_OK&&data!=null){if(data.getClipData()!=null){for(int i=0;i<data.getClipData().getItemCount()&&i<10;i++)uris.add(data.getClipData().getItemAt(i).getUri());}else if(data.getData()!=null)uris.add(data.getData());}
        if(request==PICK_FILES){if(fileCallback!=null)fileCallback.onReceiveValue(uris.isEmpty()?null:uris.toArray(new Uri[0]));fileCallback=null;return;}
        String owner=pickerAccount;pickerAccount=null;if(uris.isEmpty()||owner==null)return;
        if(request==PICK_PROFILE){submit(()->{if(!sameAccount(owner))return;try(InputStream in=getContentResolver().openInputStream(uris.get(0))){byte[] bytes=AccountService.readBytes(in,15_000_000);savePhoto(owner,bytes,true);}catch(Exception e){toast("Could not read profile photo.");}});}
        if(request==PICK_SCAN){submit(()->{if(sameAccount(owner))runOnUiThread(()->{toast("Recognizing screenshot text…");TextRecognizer recognizer=TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS);scanNext(recognizer,uris,0,new StringBuilder(),owner);});});}
    }
    boolean sameAccount(String id){return account.current!=null&&id.equals(account.current.id);}
    private void scanNext(TextRecognizer recognizer,ArrayList<Uri> uris,int index,StringBuilder words,String owner){
        if(index>=uris.size()){recognizer.close();submit(()->{if(sameAccount(owner))js("receiveScanText",words.toString());});return;}
        try{
            // Recognize the selected image using the bundled, on-device model.
            InputImage image=InputImage.fromFilePath(this,uris.get(index));
            recognizer.process(image).addOnSuccessListener(t->{if(words.length()<100000)words.append(t.getText()).append("\n\n");}).addOnCompleteListener(t->scanNext(recognizer,uris,index+1,words,owner));
        }catch(Exception e){scanNext(recognizer,uris,index+1,words,owner);}
    }
    void loadAvatar(String id,String raw){
        if(raw==null||raw.isEmpty()||account.prefs.contains(account.scoped("photo"))||account.prefs.getBoolean(account.scoped("customPhoto"),false))return;
        submit(()->{try{if(!sameAccount(id))return;Uri u=Uri.parse(raw);String h=u.getHost();if(!"https".equals(u.getScheme())||h==null||u.getUserInfo()!=null||u.getPort()!=-1||!(h.equals("avatars.githubusercontent.com")||h.equals("googleusercontent.com")||h.endsWith(".googleusercontent.com")))return;
            HttpURLConnection c=(HttpURLConnection)new URL(raw).openConnection();c.setInstanceFollowRedirects(false);c.setConnectTimeout(7000);c.setReadTimeout(7000);try{if(c.getResponseCode()!=200)return;try(InputStream stream=c.getInputStream()){savePhoto(id,AccountService.readBytes(stream,4_000_000),false);}}finally{c.disconnect();}
        }catch(Exception ignored){}});
    }
    void savePhoto(String owner,byte[] bytes,boolean custom)throws Exception{
        if(!sameAccount(owner)||(!custom&&account.prefs.getBoolean(account.scoped("customPhoto"),false)))return;
        BitmapFactory.Options o=new BitmapFactory.Options();o.inJustDecodeBounds=true;BitmapFactory.decodeByteArray(bytes,0,bytes.length,o);
        if(o.outWidth<=0||o.outHeight<=0)throw new IOException("Bad image");
        o.inSampleSize=1;while(Math.max(o.outWidth,o.outHeight)/o.inSampleSize>800)o.inSampleSize*=2;o.inJustDecodeBounds=false;
        Bitmap bitmap=BitmapFactory.decodeByteArray(bytes,0,bytes.length,o);if(bitmap==null)throw new IOException("Bad image");
        int side=Math.min(bitmap.getWidth(),bitmap.getHeight());Bitmap square=Bitmap.createBitmap(bitmap,(bitmap.getWidth()-side)/2,(bitmap.getHeight()-side)/2,side,side);Bitmap reduced=Bitmap.createScaledBitmap(square,240,240,true);
        ByteArrayOutputStream out=new ByteArrayOutputStream();reduced.compress(Bitmap.CompressFormat.JPEG,78,out);
        String photo="data:image/jpeg;base64,"+android.util.Base64.encodeToString(out.toByteArray(),android.util.Base64.NO_WRAP);
        account.prefs.edit().putString(account.scoped("photo"),photo).putBoolean(account.scoped("customPhoto"),custom).apply();account.emitProfile(custom?"Profile picture saved.":"");
    }
    @Override public void onBackPressed(){
        if(web==null){super.onBackPressed();return;}
        web.evaluateJavascript("(()=>{if(typeof trackerAuth==='undefined')return false;if(!document.getElementById('overlay').classList.contains('hidden')){closeSheet();return true;}if(!trackerAuth.ready&&trackerAuth.mode!=='login'){document.getElementById('authBack').click();return true;}if(trackerAuth.ready&&active==='settings'&&v2SettingsPage!=='root'){v2SettingsPage='root';render();return true;}if(trackerAuth.ready&&active!=='home'){navigate('home');return true;}return false;})()",v->{if(!"true".equals(v))moveTaskToBack(true);});
    }
    @Override protected void onDestroy(){destroyed=true;io.shutdownNow();if(web!=null){web.destroy();web=null;}super.onDestroy();}
}
