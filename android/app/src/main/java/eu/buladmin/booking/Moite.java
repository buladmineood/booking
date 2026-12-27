package eu.buladmin.booking;

import android.content.Context;
import android.view.Gravity;
import android.widget.LinearLayout;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.json.JSONObject;

/** Часовете на влезлия човек и тези, записани от този телефон без профил. */
final class Moite extends Ekran {
    Moite(GlavnaActivity a) { super(a, Ezik.t("Моите часове")); }

    @Override
    void pokazhi(boolean parviPat) { boolean vlyazal = a.az != null; zaredi(() -> vsichki(vlyazal), this::risuvay); }

    private List<JSONObject> vsichki(boolean vlyazal) throws Greshka {
        Context c = a.getApplicationContext();
        Map<String, JSONObject> x = new LinkedHashMap<>();
        if (vlyazal) for (JSONObject r : Json.obekti(vzemi("moite").optJSONArray("rezervatsii"))) x.put(Json.s(r, "klyuch"), r);
        for (String k : Sayt.klyuchove(c)) if (!x.containsKey(k)) {
            try { x.put(k, prati("moya", "klyuch", k)); } catch (Greshka g) { if (g.status != 404) throw g; Sayt.mahni(c, k); } // изтрита след срока за пазене
        }
        return new ArrayList<>(x.values());
    }
    private void risuvay(List<JSONObject> r) {
        List<JSONObject> pred = new ArrayList<>(), stari = new ArrayList<>();
        for (JSONObject x : r) (!x.optBoolean("minala") && ("chaka".equals(Json.s(x, "sastoyanie")) || "potvardena".equals(Json.s(x, "sastoyanie"))) ? pred : stari).add(x);
        pred.sort(Comparator.comparingLong(x -> x.optLong("nachalo")));
        stari.sort(Comparator.comparingLong(x -> -x.optLong("nachalo")));
        h1(telo, t("Моите часове"));
        if (pred.isEmpty()) p(telo, t("Нямате предстоящи часове."));
        for (JSONObject x : pred) karta(x);
        buton(telo, t("Запазете нов час"), Vid.GLAVEN, () -> a.otvori(new Zapis(a)));
        if (a.az == null) { LinearLayout k = karta(telo); p(k, t("Тук са часовете, записани от този телефон. Влезте с профила си, за да видите всички."), 0); buton(k, t("Влезте"), Vid.VTORI, () -> a.otvori(new Vhod(a))); }
        if (!stari.isEmpty()) { h2(telo, t("Минали и отказани")).setPadding(0, dp(28), 0, 0); for (JSONObject x : stari) karta(x); }
    }
    private void karta(JSONObject x) {
        String s = Json.s(x, "sastoyanie"), k = Json.s(x, "klyuch");
        LinearLayout l = karta(telo), z = red();
        l.setBackground(natiska(l.getBackground()));
        silno(l, Vreme.koga(x.optLong("nachalo"), Vreme.zona(Json.s(x, "zona"))), 0);
        malko(l, Json.nm(x, "vidIme") + ". " + Json.nm(x, "nachinIme"));
        z.addView(znak(sastoyanie(s), s));
        z.setGravity(Gravity.START);
        slozhi(l, z, 8);
        katoButon(l, () -> a.otvori(new Rezervatsiya(a, k, null)));
    }
}
