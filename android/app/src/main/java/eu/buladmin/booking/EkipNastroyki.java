package eu.buladmin.booking;

import android.widget.CheckBox;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.TextView;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.json.JSONObject;

/** Настройките. Всеки включва известията си, останалото е за управителите. */
final class EkipNastroyki extends Ekran {
    private String saobshtenie;
    EkipNastroyki(GlavnaActivity a) { super(a, Ezik.t("Настройки")); }

    @Override
    void pokazhi(boolean parviPat) { zaredi(() -> vzemi("operator/nastroyki"), this::risuvay); }
    private void sled(String s) { saobshtenie = s; pokazhi(false); vidim.scrollTo(0, 0); }

    private void risuvay(JSONObject n) {
        if (saobshtenie != null) { vazhno(telo, saobshtenie); saobshtenie = null; }
        izvestiyata(telo, "operator/telefon", "", t("За всяка нова резервация и когато клиент премести или откаже часа си."));
        if (!n.optBoolean("upravitel")) { malko(telo, t("Останалото променя само управител."), 16); return; }
        JSONObject s = n.optJSONObject("nastroyki"), vsichki = n.optJSONObject("vsichkiNachini");
        LinearLayout k = karta(telo);
        h2(k, t("Как се чуваме"));
        Map<String, Map<String, CheckBox>> izbor = new LinkedHashMap<>();
        for (String m : new String[] { "bg", "chuzhbina" }) {
            silno(k, m.equals("bg") ? t("В България") : t("В чужбина"), 14);
            List<String> sega = Json.tekstove(s.optJSONObject("nachini").optJSONArray(m));
            Map<String, CheckBox> x = new LinkedHashMap<>();
            LinearLayout kk = k;
            vsichki.keys().forEachRemaining(i -> x.put(i, otmetka(kk, Json.nm(vsichki.optJSONObject(i), "ime"), sega.contains(i))));
            izbor.put(m, x);
        }
        EditText mesta = pole(k, t("Срещи по едно и също време"), s.optString("mesta"), CHISLO, 2, t("Колко души от екипа приемат едновременно.")), nap = pole(k, t("Напомняне, часа по-рано"), s.optString("napomnyane"), CHISLO, 3, t("0 го изключва.")),
            pazi = pole(k, t("Пазим резервациите, месеца"), s.optString("pazi"), CHISLO, 2, t("След това се изтриват сами. Ако го смените, поправете срока и в „Лични данни“.")), izv = pole(k, t("Обща поща за известия"), Json.s(s, "izvestiya"), IMEYL, 254, t("Празно: booking@buladmin.eu. Операторите и управителите получават известията и на своя имейл."));
        TextView g = greshka(k), b = buton(k, t("Запазете"), Vid.GLAVEN, () -> {});
        katoButon(b, () -> {
            JSONObject x = Json.ot("mesta", st(mesta), "napomnyane", st(nap), "pazi", st(pazi), "izvestiya", st(izv), "nachini", Json.ot("bg", izbrani(izbor.get("bg")), "chuzhbina", izbrani(izbor.get("chuzhbina"))));
            napravi(b, g, () -> Mrezha.prati(a.getApplicationContext(), "operator/nastroyki", x), y -> sled(t("Запазено.")));
        });

        JSONObject go = n.optJSONObject("google");
        k = karta(telo);
        h2(k, "Google Meet");
        boolean svarzan = go.optBoolean("svarzan");
        p(k, !go.optBoolean("vklyuchen") ? t("Ключовете за Google не са въведени на сървъра. Връзките се слагат на ръка от резервацията.") : svarzan ? t("Свързан от %s. Всяка потвърдена среща получава своя връзка.", Vreme.kasoKoga(go.optLong("ot"), Vreme.BG)) : t("Не е свързан. Докато не е, връзките се слагат на ръка от резервацията."));
        TextView gg = greshka(k);
        kazhi(gg, t(Json.s(go, "greshka")));
        if (go.optBoolean("vklyuchen")) {
            malko(k, t("Google иска свързването да стане в браузър. Отваря се страницата с настройките, там натиснете бутона за Google."), 10);
            buton(k, svarzan ? t("Свържете друг акаунт") : t("Свържете акаунт в Google"), Vid.VTORI, () -> a.navan(Sayt.ADRES + "/operator/#nastroyki"));
            if (svarzan) { TextView[] m = { null }; m[0] = vrazka(k, t("Изключете Google Meet"), () -> pitay(t("Да изключим ли Google Meet?"), t("Новите срещи няма да получават връзка сами."), t("Изключете"), () -> napravi(m[0], gg, () -> prati("operator/izklyuchigoogle"), y -> sled(t("Google Meet е изключен."))))); }
        }

        k = karta(telo);
        h2(k, t("Екип"));
        malko(k, t("Влизат с профила си в БУЛАДМИН с този имейл и с код от телефона или от пощата. Виждат резервациите и графика и получават писмо при промяна от клиент."), 6);
        TextView ge = greshka(k);
        for (JSONObject e : Json.obekti(n.optJSONArray("ekip"))) {
            String m = Json.s(e, "imeyl");
            silno(k, m, 14);
            TextView[] v = { null };
            v[0] = vrazka(k, t("Махнете"), () -> pitay(t("Да махнем ли този служител?"), m, t("Махнете"), () -> napravi(v[0], ge, () -> prati("operator/izvadi", "imeyl", m), y -> sled(t("Служителят вече няма достъп.")))));
        }
        EditText nov = pole(k, t("Имейл на служител"), "", IMEYL, 254, null);
        TextView bn = buton(k, t("Добавете"), Vid.VTORI, () -> {});
        katoButon(bn, () -> { String m = st(nov); napravi(bn, ge, () -> prati("operator/ekip", "imeyl", m), y -> sled(t("Служителят е добавен."))); });
    }
    private static List<String> izbrani(Map<String, CheckBox> x) { List<String> r = new ArrayList<>(); x.forEach((k, c) -> { if (c.isChecked()) r.add(k); }); return r; }
}
