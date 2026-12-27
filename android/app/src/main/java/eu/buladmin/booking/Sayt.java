package eu.buladmin.booking;

import android.content.Context;
import android.content.SharedPreferences;
import android.net.Uri;
import android.util.Base64;
import java.security.MessageDigest;
import java.security.SecureRandom;

/** Адресите и тайните на приложението. */
final class Sayt {
    static final String ID = "id.buladmin.eu", ADRES = BuildConfig.ADRES; // booking.buladmin.eu, а при проба в емулатор localhost
    static final String UA = " BulAdminBooking/" + BuildConfig.VERSION_NAME;

    private Sayt() {}

    /** Точно нашият сайт, а не негов подобен адрес. */
    static boolean nash(Uri u) { return ADRES.equals(u.getScheme() + "://" + u.getAuthority()); }

    static SharedPreferences pamet(Context c) { return c.getSharedPreferences("booking", Context.MODE_PRIVATE); }

    static String slucheen() {
        byte[] b = new byte[32];
        new SecureRandom().nextBytes(b);
        StringBuilder s = new StringBuilder();
        for (byte x : b) s.append(String.format("%02x", x));
        return s.toString();
    }

    /** По нея сървърът познава телефона, когато пита за известия. */
    static String biskvitka(Context c) {
        SharedPreferences p = pamet(c);
        String t = p.getString("telefon", null);
        if (t == null) p.edit().putString("telefon", t = slucheen()).apply();
        return "__Host-booking_telefon=" + t;
    }

    static String otpechatak(String t) {
        try {
            byte[] b = MessageDigest.getInstance("SHA-256").digest(t.getBytes("UTF-8"));
            return Base64.encodeToString(b, Base64.URL_SAFE | Base64.NO_PADDING | Base64.NO_WRAP);
        } catch (Exception e) { throw new IllegalStateException(e); }
    }
}
