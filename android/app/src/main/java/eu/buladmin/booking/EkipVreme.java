package eu.buladmin.booking;

import android.widget.CheckBox;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.TextView;
import java.time.LocalDate;
import org.json.JSONArray;
import org.json.JSONObject;

/** Седмичният график, отпуските и празниците. */
final class EkipVreme extends Ekran {
    private String saobshtenie;
    EkipVreme(GlavnaActivity a) { super(a, Ezik.t("Работно време")); }

    static String intervali(JSONArray c) {
        StringBuilder s = new StringBuilder();
        for (int i = 0; c != null && i < c.length(); i++) s.append(i > 0 ? ", " : "").append(c.optJSONArray(i).optString(0)).append("–").append(c.optJSONArray(i).optString(1));
        return s.toString();
    }
    @Override
    void pokazhi(boolean parviPat) { zaredi(() -> vzemi("operator/nastroyki"), this::risuvay); }
    private void sled(String s) { saobshtenie = s; pokazhi(false); vidim.scrollTo(0, 0); }

    private void risuvay(JSONObject n) {
        if (saobshtenie != null) { vazhno(telo, saobshtenie); saobshtenie = null; }
        LinearLayout k = karta(telo);
        h2(k, t("Всяка седмица"));
        Grafik g = new Grafik(a, k, n.optJSONObject("grafik"));
        CheckBox pr = otmetka(k, t("Официалните празници са почивни дни"), n.optBoolean("praznitsi"));
        TextView gr = greshka(k), b = buton(k, t("Запазете графика"), Vid.GLAVEN, () -> {});
        katoButon(b, () -> { JSONObject x = Json.ot("grafik", g.json(), "praznitsi", pr.isChecked()); napravi(b, gr, () -> Mrezha.prati(a.getApplicationContext(), "operator/grafik", x), y -> sled(t("Графикът е запазен. Записаните часове не се променят."))); });

        k = karta(telo);
        h2(k, t("Почивни дни и друго време"));
        malko(k, t("За отпуск или ден с различни часове. Има предимство пред графика и празниците."), 6);
        Data ot = new Data(k, t("От"), null, false), kray = new Data(k, t("До (по желание)"), null, true);
        EditText bel = pole(k, t("Бележка за екипа"), "", TEKST, 80, null);
        silno(k, t("Часове"), 14);
        malko(k, t("Без часове денят е почивен."));
        Grafik.Den d = g.new Den(k, null);
        TextView gi = greshka(k), bi = buton(k, t("Добавете"), Vid.GLAVEN, () -> {});
        katoButon(bi, () -> {
            if (ot.den == null) { kazhi(gi, t("Изберете ден.")); return; }
            JSONObject x = Json.ot("ot", ot.den.toString(), "do", kray.den == null ? "" : kray.den.toString(), "belezhka", st(bel), "chasove", d.json());
            napravi(bi, gi, () -> Mrezha.prati(a.getApplicationContext(), "operator/izklyuchenie", x), y -> { int i = y.optInt("izvan"); sled(i == 0 ? t("Запазено.") : Ezik.broy(i, "Запазено. %d записана резервация е извън новото време. Променете я от календара.", "Запазено. %d записани резервации са извън новото време. Променете ги от календара.")); });
        });
        if (n.optJSONArray("izklyucheniya").length() > 0) {
            k = karta(telo);
            h2(k, t("Въведени дни"));
            for (JSONObject i : Json.obekti(n.optJSONArray("izklyucheniya"))) {
                String c = intervali(i.optJSONArray("chasove")), z = Json.s(i, "belezhka"), data = Json.s(i, "data");
                fakt2(k, Vreme.denSGodina(LocalDate.parse(data)), (c.isEmpty() ? t("Почивен ден") : c) + (z.isEmpty() ? "" : ". " + z));
                TextView gm = greshka(k);
                TextView[] m = { null };
                m[0] = vrazka(k, t("Махнете"), () -> napravi(m[0], gm, () -> prati("operator/mahniizklyuchenie", "data", data), y -> sled(t("Денят е пак по графика."))));
            }
        }
        if (n.optBoolean("praznitsi")) {
            k = karta(telo);
            h2(k, t("Предстоящи празници"));
            malko(k, t("Затворени са сами. Ако Министерският съвет размени работни дни, въведете ги по-горе."), 6);
            JSONArray p = n.optJSONArray("praznichni");
            for (int i = 0; i < p.length(); i++) fakt2(k, Vreme.denSGodina(LocalDate.parse(p.optJSONArray(i).optString(0))), p.optJSONArray(i).optString(1));
        }
    }
    private void fakt2(LinearLayout k, String s, String d) { silno(k, s, 12); malko(k, d, 1); }
}
