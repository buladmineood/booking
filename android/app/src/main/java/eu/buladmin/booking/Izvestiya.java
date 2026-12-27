package eu.buladmin.booking;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.job.JobInfo;
import android.app.job.JobParameters;
import android.app.job.JobScheduler;
import android.app.job.JobService;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.util.Log;
import org.json.JSONObject;

/** Пита сървъра за нови известия на около 15 минути, колкото най-често позволява Android, и при всяко отваряне. */
public class Izvestiya extends JobService {
    private static final int RABOTA = 1;
    private static final String KANAL = "chasove";

    static void pusni(Context c) {
        c.getSystemService(JobScheduler.class).schedule(new JobInfo.Builder(RABOTA, new ComponentName(c, Izvestiya.class))
            .setPeriodic(15 * 60_000L).setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).setPersisted(true).build());
        Sayt.pamet(c).edit().putBoolean("izvestiya", true).apply();
        kanal(c);
    }

    static void proveriSega(Context c) {
        Context a = c.getApplicationContext();
        if (Sayt.pamet(a).getBoolean("izvestiya", false)) new Thread(() -> proveri(a)).start();
    }

    @Override
    public boolean onStartJob(JobParameters p) {
        new Thread(() -> { proveri(getApplicationContext()); jobFinished(p, false); }).start();
        return true;
    }
    @Override
    public boolean onStopJob(JobParameters p) { return false; }

    private static void kanal(Context c) {
        c.getSystemService(NotificationManager.class).createNotificationChannel(new NotificationChannel(KANAL, c.getString(R.string.kanal), NotificationManager.IMPORTANCE_HIGH));
    }

    private static void proveri(Context c) {
        try {
            JSONObject o = Mrezha.json(c, Sayt.ADRES, "telefon/novi", null);
            for (JSONObject x : Json.obekti(o.optJSONArray("izvestiya"))) pokazhi(c, x);
            if (!o.optBoolean("oshte")) { c.getSystemService(JobScheduler.class).cancel(RABOTA); Sayt.pamet(c).edit().putBoolean("izvestiya", false).apply(); }
        } catch (Exception e) { Log.w("booking", "Известията не се провериха: " + e); }
    }

    private static void pokazhi(Context c, JSONObject x) throws Exception {
        kanal(c);
        String etiket = x.getString("etiket");
        Intent i = new Intent(c, GlavnaActivity.class).setAction(Intent.ACTION_VIEW).setData(Uri.parse(Sayt.ADRES + x.getString("adres")));
        PendingIntent p = PendingIntent.getActivity(c, etiket.hashCode(), i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        c.getSystemService(NotificationManager.class).notify(etiket, 1, new Notification.Builder(c, KANAL)
            .setSmallIcon(R.drawable.izvestie).setColor(c.getColor(R.color.navy)).setContentTitle(x.getString("zaglavie")).setContentText(x.getString("tekst"))
            .setStyle(new Notification.BigTextStyle().bigText(x.getString("tekst"))).setContentIntent(p).setAutoCancel(true).build());
    }
}
