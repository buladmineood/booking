package eu.buladmin.booking;

import android.content.Context;
import android.net.Uri;
import org.json.JSONObject;

/** Влизане с профил в БУЛАДМИН от екраните на приложението: същите стъпки, които прави и браузърът, но без него. */
final class Vlizane {
    private static final String NE = "Влизането не успя. Опитайте пак.";
    private Vlizane() {}

    /** Връща номера на започнатото влизане или null, ако запомненият профил е влязъл направо. */
    static String zapochni(Context c) throws Greshka {
        String kam = Mrezha.surovo(c, Sayt.ADRES + "/api/auth/buladmin/start", null).kam;
        if (kam == null || !kam.startsWith(Sayt.ID + "/oauth/authorize?")) throw new Greshka(NE);
        String sled = Mrezha.surovo(c, kam, null).kam;
        if (sled == null) throw new Greshka(NE);
        if (sled.startsWith(Sayt.ADRES + "/")) { zavarshi(c, sled); return null; }
        String z = Uri.parse(sled).getQueryParameter("z");
        if (z == null) throw new Greshka(NE);
        return z;
    }
    /** true, ако профилът иска и код от телефона. */
    static boolean parola(Context c, String imeyl, String parola, boolean zapomni) throws Greshka {
        return Mrezha.json(c, Sayt.ID, "parola", Json.ot("imeyl", imeyl, "parola", parola, "zapomni", zapomni)).optBoolean("kod");
    }
    static void kod(Context c, String kod, boolean zapomni) throws Greshka { Mrezha.json(c, Sayt.ID, "vtorikod", Json.ot("kod", kod, "zapomni", zapomni)); }
    static void prodalzhi(Context c, String z, boolean zapomni) throws Greshka {
        JSONObject x = Mrezha.json(c, Sayt.ID, "prodalzhi", Json.ot("z", z));
        zavarshi(c, x.optString("kam"));
        if (!zapomni) Mrezha.bezZapomnyane(c);
    }
    private static void zavarshi(Context c, String kam) throws Greshka {
        if (!kam.startsWith(Sayt.ADRES + "/api/auth/buladmin/callback?")) throw new Greshka(NE);
        String sled = Mrezha.surovo(c, kam, null).kam;
        if (sled == null || sled.contains("greshka")) throw new Greshka(NE);
    }
    /** Нов профил или забравена парола: връзка по пощата, с която човекът слага парола. */
    static void vrazka(Context c, String imeyl) throws Greshka { Mrezha.json(c, Sayt.ID, "vrazka", Json.ot("imeyl", imeyl)); }

    /** Google и Microsoft не пускат вход вътре в приложения. Браузърът влиза и връща код, който важи само с нашата проба. */
    static Uri vBrauzara(Context c, String koy) {
        String proba = Sayt.slucheen();
        Sayt.pamet(c).edit().putString("proba", proba).apply();
        return Uri.parse(Sayt.ADRES + "/api/auth/buladmin/start?app=" + Sayt.otpechatak(proba) + "&idp=" + koy);
    }
    static void otBrauzara(Context c, String kod) throws Greshka {
        String proba = Sayt.pamet(c).getString("proba", null);
        Sayt.pamet(c).edit().remove("proba").apply();
        if (proba == null || kod == null) throw new Greshka(NE);
        String kam = Mrezha.surovo(c, Uri.parse(Sayt.ADRES + "/api/auth/prilozhenie").buildUpon().appendQueryParameter("kod", kod).appendQueryParameter("proba", proba).build().toString(), null).kam;
        if (kam == null || kam.contains("greshka")) throw new Greshka(NE);
    }
    static void izlez(Context c) {
        try { Mrezha.json(c, Sayt.ADRES, "izlez", new JSONObject()); } catch (Greshka g) { /* без връзка: телефонът пак забравя */ }
        try { Mrezha.json(c, Sayt.ID, "izlez", new JSONObject()); } catch (Greshka g) { /* същото */ }
        Mrezha.zabravi(c);
    }
}
