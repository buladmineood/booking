package eu.buladmin.booking;

import android.content.Context;
import android.content.res.Configuration;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.util.Locale;
import org.json.JSONObject;

/** Български по подразбиране, английски по избор. Текстовете се пишат на български, преводът е в res/raw/en.json. */
final class Ezik {
    private static JSONObject dumi;
    private static boolean en;
    private Ezik() {}

    static boolean en() { return en; }
    static Locale lokal() { return en ? Locale.UK : new Locale("bg", "BG"); }
    static synchronized void zaredi(Context c) {
        en = "en".equals(Sayt.pamet(c).getString("ezik", "bg"));
        if (!en || dumi != null) return;
        try (InputStream s = c.getResources().openRawResource(R.raw.en)) {
            ByteArrayOutputStream b = new ByteArrayOutputStream();
            byte[] x = new byte[8192];
            for (int n; (n = s.read(x)) > 0;) b.write(x, 0, n);
            dumi = new JSONObject(b.toString("UTF-8"));
        } catch (Exception e) { throw new IllegalStateException(e); }
    }
    static void smeni(Context c, boolean naEn) { Sayt.pamet(c).edit().putString("ezik", naEn ? "en" : "bg").commit(); zaredi(c); }
    /** Прозорците на Android, като избора на дата, също следват избрания език. */
    static Context sreda(Context c) {
        zaredi(c);
        Configuration k = new Configuration(c.getResources().getConfiguration());
        k.setLocale(lokal());
        return c.createConfigurationContext(k);
    }
    static String t(String bg, Object... x) {
        String s = en && dumi != null ? dumi.optString(bg, bg) : bg;
        return x.length == 0 ? s : String.format(lokal(), s, x);
    }
    /** „1 минута“, „30 минути“. */
    static String broy(int n, String edno, String mnogo) { return t(n == 1 ? edno : mnogo, n); }
}
