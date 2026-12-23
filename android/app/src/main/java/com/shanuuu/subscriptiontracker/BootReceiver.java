package com.shanuuu.subscriptiontracker;
import android.content.*;
import org.json.JSONArray;
public final class BootReceiver extends BroadcastReceiver {
    @Override public void onReceive(Context c,Intent i){
        try{
            String account=ReminderReceiver.prefs(c).getString("activeAccount","");
            if(!account.isEmpty()&&ReminderReceiver.prefs(c).getBoolean("rememberActive",false))
                ReminderReceiver.schedule(c,account,new JSONArray(ReminderReceiver.prefs(c).getString("reminderEvents","[]")));
        }catch(Exception ignored){}
    }
}
