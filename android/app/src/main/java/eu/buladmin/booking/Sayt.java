package eu.buladmin.booking;

import android.content.Context;
import android.content.SharedPreferences;
import android.net.Uri;
import android.util.Base64;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

/** Адресите на данните и малкото, което се пази на телефона. */
final class Sayt {
    static final String ADRES = BuildConfig.ADRES, ID = BuildConfig.ID; // booking и id в Cloudflare, а при проба localhost
    static final String POSHTA = "call@buladmin.eu";
    private static final int NAY_MNOGO_KLYUCHOVE = 12;

    private Sayt() {}

    static SharedPreferences pamet(Context c) { return c.getSharedPreferences("booking", Context.MODE_PRIVATE); }
    static boolean nash(Uri u) { return ADRES.equals(u.getScheme() + "://" + u.getAuthority()); }

    static String slucheen() {
        byte[] b = new byte[32];
        new SecureRandom().nextBytes(b);
        StringBuilder s = new StringBuilder();
        for (byte x : b) s.append(String.format(java.util.Locale.ROOT, "%02x", x));
        return s.toString();
    }
    static String otpechatak(String t) {
        try {
            byte[] b = MessageDigest.getInstance("SHA-256").digest(t.getBytes("UTF-8"));
            return Base64.encodeToString(b, Base64.URL_SAFE | Base64.NO_PADDING | Base64.NO_WRAP);
        } catch (Exception e) { throw new IllegalStateException(e); }
    }
    /** По него сървърът познава телефона, когато приложението пита за известия. */
    static String telefon(Context c) {
        SharedPreferences p = pamet(c);
        String t = p.getString("telefon", null);
        if (t == null) p.edit().putString("telefon", t = slucheen()).apply();
        return t;
    }

    /** Ключовете към часовете, записани от този телефон: така и без профил човек ги вижда в приложението. */
    static List<String> klyuchove(Context c) {
        String s = pamet(c).getString("klyuchove", "");
        return s.isEmpty() ? new ArrayList<>() : new ArrayList<>(Arrays.asList(s.split("\n")));
    }
    static void dobavi(Context c, String klyuch) {
        List<String> x = klyuchove(c);
        x.remove(klyuch);
        x.add(0, klyuch);
        zapishi(c, x.size() > NAY_MNOGO_KLYUCHOVE ? x.subList(0, NAY_MNOGO_KLYUCHOVE) : x);
    }
    static void mahni(Context c, String klyuch) { List<String> x = klyuchove(c); if (x.remove(klyuch)) zapishi(c, x); }
    private static void zapishi(Context c, List<String> x) { pamet(c).edit().putString("klyuchove", String.join("\n", x)).apply(); }
}
