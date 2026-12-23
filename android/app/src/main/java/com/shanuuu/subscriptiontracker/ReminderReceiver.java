package com.shanuuu.subscriptiontracker;

import android.Manifest;
import android.app.*;
import android.content.*;
import android.content.pm.PackageManager;
import android.os.Build;
import org.json.*;
import java.time.*;
import java.util.*;

public final class ReminderReceiver extends BroadcastReceiver {
    static final String CHANNEL="renewal_reminders";
    static android.content.SharedPreferences prefs(Context c){return c.getSharedPreferences("tracker",Context.MODE_PRIVATE);}
    static NotificationManager manager(Context c){return c.getSystemService(NotificationManager.class);}
    static void channel(Context c){manager(c).createNotificationChannel(new NotificationChannel(CHANNEL,"Subscription reminders",NotificationManager.IMPORTANCE_DEFAULT));}
    static boolean granted(Context c){channel(c);return (Build.VERSION.SDK_INT<33||c.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)==PackageManager.PERMISSION_GRANTED)&&manager(c).areNotificationsEnabled()&&manager(c).getNotificationChannel(CHANNEL).getImportance()!=NotificationManager.IMPORTANCE_NONE;}
    static PendingIntent alarm(Context c,int id,String account,String name,String kind,String price){
        Intent i=new Intent(c,ReminderReceiver.class).putExtra("account",account).putExtra("name",name).putExtra("kind",kind).putExtra("price",price).putExtra("id",id);
        return PendingIntent.getBroadcast(c,id,i,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
    }
    static synchronized void cancelAll(Context c){
        AlarmManager am=c.getSystemService(AlarmManager.class);
        try{JSONArray ids=new JSONArray(prefs(c).getString("alarmIds","[]"));for(int i=0;i<ids.length();i++)am.cancel(alarm(c,ids.getInt(i),"","","",""));}catch(Exception ignored){}
        prefs(c).edit().remove("alarmIds").remove("reminderEvents").apply();
        manager(c).cancelAll();
    }
    static synchronized JSONObject schedule(Context c,String account,JSONArray events){
        // Cancel old alarms but keep notifications already delivered.
        AlarmManager am=c.getSystemService(AlarmManager.class);
        try{JSONArray ids=new JSONArray(prefs(c).getString("alarmIds","[]"));for(int i=0;i<ids.length();i++)am.cancel(alarm(c,ids.getInt(i),"","","",""));}catch(Exception ignored){}
        JSONArray scheduled=new JSONArray();int total=0;boolean enabled=granted(c);
        Set<Integer> used=new HashSet<>();
        ArrayList<JSONObject> candidates=new ArrayList<>();
        for(int i=0;i<events.length()&&i<5000;i++){JSONObject e=events.optJSONObject(i);if(e!=null)candidates.add(e);}
        candidates.sort(Comparator.comparing(e->e.optString("date")));
        for(JSONObject event:candidates)try{
            long when=LocalDate.parse(event.getString("date")).minusDays(1).atTime(9,0).atZone(ZoneId.systemDefault()).toInstant().toEpochMilli();
            if(when<=System.currentTimeMillis())continue;total++;
            if(!enabled||scheduled.length()>=200)continue;
            int id=(account+event.optString("id")+event.optString("date")).hashCode();while(!used.add(id))id++;
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,when,alarm(c,id,account,event.optString("name"),event.optString("kind"),event.optString("price")));
            scheduled.put(id);
        }catch(Exception ignored){}
        prefs(c).edit().putString("alarmIds",scheduled.toString()).putString("reminderEvents",events.toString()).apply();
        String auth=enabled?"authorized":Build.VERSION.SDK_INT>=33&&!prefs(c).getBoolean("askedNotifications",false)?"notDetermined":"denied";
        return AccountService.obj("authorization",auth,"pending",scheduled.length(),"total",total);
    }
    static void notify(Context c,int id,String title,String content){
        if(!granted(c))return;
        Intent i=new Intent(c,MainActivity.class);PendingIntent tap=PendingIntent.getActivity(c,0,i,PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
        Notification n=new Notification.Builder(c,CHANNEL).setSmallIcon(android.R.drawable.ic_dialog_info).setContentTitle(title).setContentText(content).setStyle(new Notification.BigTextStyle().bigText(content)).setContentIntent(tap).setVisibility(Notification.VISIBILITY_PRIVATE).setAutoCancel(true).build();
        manager(c).notify(id,n);
    }
    @Override public void onReceive(Context c,Intent i){
        String account=prefs(c).getString("activeAccount","");
        if(account.isEmpty()||!account.equals(i.getStringExtra("account")))return;
        notify(c,i.getIntExtra("id",0),i.getStringExtra("name"),i.getStringExtra("kind")+" · Tomorrow · "+i.getStringExtra("price"));
    }
}
