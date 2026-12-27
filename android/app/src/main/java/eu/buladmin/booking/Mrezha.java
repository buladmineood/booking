package eu.buladmin.booking;

import android.content.Context;
import android.content.SharedPreferences;
import android.os.Handler;
import android.os.Looper;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.function.Consumer;
import org.json.JSONException;
import org.json.JSONObject;

/** Връзката с данните в Cloudflare. Само заявки за данни: екрани оттам не се зареждат. */
final class Mrezha {
    interface Rabota<T> { T svarshi() throws Greshka; }
    static final class Otgovor { int status; String kam, telo; }

    static final String SESIYA = "__Host-booking_sesiya", ID_SESIYA = "__Host-id_sesiya";
    private static final ExecutorService NISHKI = Executors.newFixedThreadPool(4);
    private static final Handler EKRAN = new Handler(Looper.getMainLooper());
    private static final Object VHOD = new Object();

    private Mrezha() {}

    /** Работата е извън екрана, отговорът се връща на него. */
    static <T> void pusni(Rabota<T> r, Consumer<T> dobre, Consumer<Greshka> zle) {
        NISHKI.execute(() -> {
            try { T x = r.svarshi(); EKRAN.post(() -> dobre.accept(x)); } catch (Greshka g) { EKRAN.post(() -> zle.accept(g)); }
        });
    }

    static JSONObject vzemi(Context c, String pat) throws Greshka { return booking(c, pat, null); }
    static JSONObject prati(Context c, String pat, JSONObject telo) throws Greshka { return booking(c, pat, telo == null ? new JSONObject() : telo); }

    private static JSONObject booking(Context c, String pat, JSONObject telo) throws Greshka {
        String predi = biskvitka(c, Sayt.ADRES, SESIYA);
        try { return json(c, Sayt.ADRES, pat, telo); } catch (Greshka g) {
            // Влизането в booking е за 12 часа. Запомненият профил го подновява сам.
            if (g.status != 401 || g.e("kod") || !podnovi(c, predi)) throw g;
            return json(c, Sayt.ADRES, pat, telo);
        }
    }
    /** true, ако човекът пак е влязъл. Няколко заявки наведнъж подновяват само веднъж. */
    static boolean podnovi(Context c, String predi) {
        synchronized (VHOD) {
            String sega = biskvitka(c, Sayt.ADRES, SESIYA);
            if (sega != null && !sega.equals(predi)) return true;
            if (!zapomnen(c)) return false;
            try { return Vlizane.zapochni(c) == null; } catch (Greshka g) { return false; }
        }
    }
    static boolean zapomnen(Context c) { return biskvitka(c, Sayt.ID, ID_SESIYA) != null; }
    static void bezSesiya(Context c) { Sayt.pamet(c).edit().remove("b|" + Sayt.ADRES + "|" + SESIYA).apply(); }
    static void bezZapomnyane(Context c) { Sayt.pamet(c).edit().remove("b|" + Sayt.ID + "|" + ID_SESIYA).apply(); }

    /** Заявка към api на booking или id. Връща данните или хвърля отказа с текста от сървъра. */
    static JSONObject json(Context c, String kade, String pat, JSONObject telo) throws Greshka {
        Otgovor r = surovo(c, kade + "/api/" + pat, telo);
        JSONObject x;
        try { x = new JSONObject(r.telo); } catch (JSONException e) { throw new Greshka(r.status, "Нещо се обърка. Опитайте пак след малко.", null); }
        if (r.status < 200 || r.status > 299) throw new Greshka(r.status, x.optString("greshka", "Нещо се обърка. Опитайте пак след малко."), x);
        return x;
    }
    static Otgovor surovo(Context c, String adres, JSONObject telo) throws Greshka {
        String kade = adres.startsWith(Sayt.ID + "/") ? Sayt.ID : adres.startsWith(Sayt.ADRES + "/") ? Sayt.ADRES : null;
        if (kade == null) throw new Greshka("Нещо се обърка. Опитайте пак след малко."); // бисквитките не отиват другаде
        try {
            HttpURLConnection v = (HttpURLConnection) new URL(adres).openConnection();
            try {
                v.setConnectTimeout(15_000);
                v.setReadTimeout(20_000);
                v.setInstanceFollowRedirects(false);
                v.setUseCaches(false);
                v.setRequestProperty("User-Agent", "BulAdminBooking/" + BuildConfig.VERSION_NAME + " (Android)");
                v.setRequestProperty("Cookie", biskvitki(c, kade));
                if (telo != null) {
                    v.setRequestMethod("POST");
                    v.setDoOutput(true);
                    v.setRequestProperty("Content-Type", "application/json");
                    v.getOutputStream().write(telo.toString().getBytes("UTF-8"));
                }
                Otgovor r = new Otgovor();
                r.status = v.getResponseCode();
                r.kam = v.getHeaderField("Location");
                for (Map.Entry<String, List<String>> h : v.getHeaderFields().entrySet()) if ("set-cookie".equalsIgnoreCase(h.getKey())) for (String b : h.getValue()) zapomni(c, kade, b);
                InputStream s = r.status >= 400 ? v.getErrorStream() : v.getInputStream();
                ByteArrayOutputStream b = new ByteArrayOutputStream();
                if (s != null) try (s) { byte[] x = new byte[8192]; for (int n; (n = s.read(x)) > 0;) b.write(x, 0, n); }
                r.telo = b.toString("UTF-8");
                return r;
            } finally { v.disconnect(); }
        } catch (IOException e) { throw new Greshka("Няма връзка. Проверете интернета и опитайте пак."); }
    }

    // ---- бисквитките на booking и id, всяка само към своя сайт
    static String biskvitka(Context c, String kade, String ime) { return Sayt.pamet(c).getString("b|" + kade + "|" + ime, null); }
    private static String biskvitki(Context c, String kade) {
        StringBuilder s = new StringBuilder();
        if (kade.equals(Sayt.ADRES)) s.append("__Host-booking_telefon=").append(Sayt.telefon(c));
        String nachalo = "b|" + kade + "|";
        for (Map.Entry<String, ?> x : Sayt.pamet(c).getAll().entrySet()) if (x.getKey().startsWith(nachalo)) s.append(s.length() > 0 ? "; " : "").append(x.getKey().substring(nachalo.length())).append('=').append(x.getValue());
        return s.toString();
    }
    private static synchronized void zapomni(Context c, String kade, String red) {
        String[] chasti = red.split(";");
        int r = chasti[0].indexOf('=');
        if (r < 1) return;
        String ime = "b|" + kade + "|" + chasti[0].substring(0, r).trim(), stoynost = chasti[0].substring(r + 1).trim();
        boolean kray = stoynost.isEmpty();
        for (String x : chasti) if (x.trim().equalsIgnoreCase("Max-Age=0")) kray = true;
        SharedPreferences.Editor e = Sayt.pamet(c).edit();
        if (kray) e.remove(ime); else e.putString(ime, stoynost);
        e.apply();
    }
    /** Забравя влезлия човек. Остава само знакът, по който id познава телефона. */
    static void zabravi(Context c) {
        SharedPreferences.Editor e = Sayt.pamet(c).edit();
        for (String k : Sayt.pamet(c).getAll().keySet()) if (k.startsWith("b|") && !k.endsWith("ustroystvo")) e.remove(k);
        e.apply();
    }
}
