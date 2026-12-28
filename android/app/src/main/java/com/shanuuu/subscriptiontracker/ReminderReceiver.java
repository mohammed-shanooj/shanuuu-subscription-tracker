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
    static PendingIntent alarm(Context c,int id,String account,String name,String kind,String price,String due,String eventKey){
        Intent i=new Intent(c,ReminderReceiver.class).putExtra("account",account).putExtra("name",name).putExtra("kind",kind).putExtra("price",price).putExtra("due",due).putExtra("eventKey",eventKey).putExtra("id",id);
        return PendingIntent.getBroadcast(c,id,i,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
    }
    static void cancelScheduled(Context c){
        AlarmManager am=c.getSystemService(AlarmManager.class);
        try{JSONArray ids=new JSONArray(prefs(c).getString("alarmIds","[]"));for(int i=0;i<ids.length();i++)am.cancel(alarm(c,ids.getInt(i),"","","","","",""));}catch(Exception ignored){}
    }
    static synchronized void cancelAll(Context c){
        cancelScheduled(c);
        prefs(c).edit().remove("alarmIds").remove("reminderEvents").apply();
        manager(c).cancelAll();
    }
    static JSONObject delivered(Context c,String account){
        try{return new JSONObject(prefs(c).getString("deliveredReminders."+account,"{}"));}catch(Exception e){return new JSONObject();}
    }
    static synchronized JSONObject schedule(Context c,String account,JSONArray events){return schedule(c,account,events,false);}
    static synchronized JSONObject schedule(Context c,String account,JSONArray events,boolean repair){
        AlarmManager am=c.getSystemService(AlarmManager.class);
        cancelScheduled(c);
        JSONArray scheduled=new JSONArray();int total=0,errors=0;long next=0;boolean enabled=granted(c);
        Set<Integer> used=new HashSet<>();
        ArrayList<JSONObject> candidates=new ArrayList<>();
        for(int i=0;i<events.length()&&i<5000;i++){JSONObject e=events.optJSONObject(i);if(e!=null)candidates.add(e);}
        candidates.sort(Comparator.comparing(e->e.optString("date")));
        JSONObject history=delivered(c,account),retained=new JSONObject();
        ZoneId zone=ZoneId.systemDefault();LocalDate today=LocalDate.now(zone);long now=System.currentTimeMillis();
        for(JSONObject event:candidates)try{
            String date=event.getString("date"),eventKey=event.optString("id")+"."+date;
            LocalDate due=LocalDate.parse(date);
            if(due.isBefore(today))continue;
            // Keep receipt of alerts actually delivered to avoid duplicates after reopening.
            if(history.has(eventKey)){retained.put(eventKey,history.get(eventKey));continue;}
            long intended=due.minusDays(1).atTime(9,0).atZone(zone).toInstant().toEpochMilli();
            long when=intended<=now?now+5000:intended;
            total++;
            if(!enabled||scheduled.length()>=200)continue;
            int id=(account+eventKey).hashCode();while(!used.add(id))id++;
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,when,alarm(c,id,account,event.optString("name"),event.optString("kind"),event.optString("price"),date,eventKey));
            scheduled.put(id);if(next==0||when<next)next=when;
        }catch(Exception ignored){errors++;}
        prefs(c).edit().putString("alarmIds",scheduled.toString()).putString("reminderEvents",events.toString()).putString("deliveredReminders."+account,retained.toString()).apply();
        String auth=enabled?"authorized":Build.VERSION.SDK_INT>=33&&!prefs(c).getBoolean("askedNotifications",false)?"notDetermined":"denied";
        return AccountService.obj("authorization",auth,"pending",scheduled.length(),"total",total,"nextReminder",next,"errors",errors,"alertsEnabled",enabled&&manager(c).getNotificationChannel(CHANNEL).getImportance()>=NotificationManager.IMPORTANCE_DEFAULT);
    }
    static void notify(Context c,int id,String title,String content){
        if(!granted(c))return;
        Intent i=new Intent(c,MainActivity.class);PendingIntent tap=PendingIntent.getActivity(c,0,i,PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
        Notification n=new Notification.Builder(c,CHANNEL).setSmallIcon(android.R.drawable.ic_dialog_info).setContentTitle(title).setContentText(content).setStyle(new Notification.BigTextStyle().bigText(content)).setContentIntent(tap).setVisibility(Notification.VISIBILITY_PRIVATE).setAutoCancel(true).build();
        manager(c).notify(id,n);
    }
    @Override public void onReceive(Context c,Intent i){
        synchronized(ReminderReceiver.class){
            String account=prefs(c).getString("activeAccount","");
            if(account.isEmpty()||!account.equals(i.getStringExtra("account"))||!granted(c))return;
            String due=i.getStringExtra("due"),key=i.getStringExtra("eventKey"),when="Tomorrow";
            if(due!=null&&!due.isEmpty()){
                try{LocalDate date=LocalDate.parse(due),today=LocalDate.now();if(date.isBefore(today))return;when=date.equals(today)?"Today":date.equals(today.plusDays(1))?"Tomorrow":date.toString();}catch(Exception e){return;}
            }
            JSONObject history=delivered(c,account);
            if(key!=null&&history.has(key))return;
            notify(c,i.getIntExtra("id",0),i.getStringExtra("name"),i.getStringExtra("kind")+" · "+when+" · "+i.getStringExtra("price"));
            if(key!=null)try{history.put(key,System.currentTimeMillis());prefs(c).edit().putString("deliveredReminders."+account,history.toString()).apply();}catch(Exception ignored){}
        }
    }
}
