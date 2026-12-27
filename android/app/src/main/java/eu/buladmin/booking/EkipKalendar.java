package eu.buladmin.booking;

import android.graphics.Color;
import android.view.Gravity;
import android.widget.LinearLayout;
import android.widget.TextView;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import org.json.JSONArray;
import org.json.JSONObject;

/** Седмицата на екипа: дните отгоре, часовете за избрания ден отдолу. */
final class EkipKalendar extends Ekran {
    private LocalDate den = Vreme.dnes(Vreme.BG);
    EkipKalendar(GlavnaActivity a) { super(a, Ezik.t("Календар")); }

    private LocalDate ponedelnik() { return den.minusDays(den.getDayOfWeek().getValue() - 1); }
    @Override
    void pokazhi(boolean parviPat) {
        LocalDate p = ponedelnik();
        zaredi(() -> prati("operator/spisak", "ot", p.toString(), "do", p.plusDays(6).toString()), this::risuvay);
    }
    private void risuvay(JSONObject x) {
        a.chakat = x.optInt("chakat");
        a.risuvayMenyu();
        telo.removeAllViews();
        List<JSONObject> r = new ArrayList<>();
        for (JSONObject y : Json.obekti(x.optJSONArray("rezervatsii"))) if (!"otkazana".equals(Json.s(y, "sastoyanie"))) r.add(y);
        LinearLayout g = red();
        strelka(g, "‹", t("Предишна седмица"), -7);
        TextView m = tekst(Vreme.kasoDen(ponedelnik()) + " – " + Vreme.kasoDen(ponedelnik().plusDays(6)), 16, NAVY, a.getResources().getFont(R.font.onest_semibold));
        m.setGravity(Gravity.CENTER);
        g.addView(m, new LinearLayout.LayoutParams(0, KOLKOTO, 1));
        strelka(g, "›", t("Следваща седмица"), 7);
        slozhi(telo, g, 0);
        LinearLayout dni = red();
        for (int i = 0; i < 7; i++) {
            LocalDate d = ponedelnik().plusDays(i);
            int broy = 0;
            for (JSONObject y : r) if (Vreme.den(y.optLong("nachalo"), Vreme.BG).equals(d)) broy++;
            boolean tuk = d.equals(den), otvoreno = chasove(x, d).length() > 0;
            LinearLayout k = kolona();
            k.setGravity(Gravity.CENTER);
            k.setPadding(0, dp(8), 0, dp(8));
            k.setBackground(natiska(forma(tuk ? NAVY : d.equals(Vreme.dnes(Vreme.BG)) ? PYASAK : Color.WHITE, tuk ? NAVY : LINIYA, 8)));
            for (String[] s : new String[][] { { Vreme.sedmichen(d), "13" }, { String.valueOf(d.getDayOfMonth()), "18" }, { broy == 0 ? otvoreno ? "·" : "–" : String.valueOf(broy), "13" } }) {
                TextView v = tekst(s[0], Float.parseFloat(s[1]), tuk ? Color.WHITE : otvoreno || broy > 0 ? NAVY : SIVO, a.getResources().getFont(s[1].equals("18") ? R.font.onest_bold : R.font.onest_regular));
                v.setGravity(Gravity.CENTER);
                k.addView(v, new LinearLayout.LayoutParams(CYAL, KOLKOTO));
            }
            k.setContentDescription(Vreme.den(d) + ", " + (broy == 0 ? t("няма резервации") : Ezik.broy(broy, "%d резервация", "%d резервации")));
            k.setSelected(tuk);
            katoButon(k, () -> { den = d; risuvay(x); });
            LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(0, KOLKOTO, 1);
            p.setMargins(dp(2), 0, dp(2), 0);
            dni.addView(k, p);
        }
        slozhi(telo, dni, 12);
        h2(telo, Vreme.den(den)).setPadding(0, dp(18), 0, 0);
        String belezhka = Json.s(x.optJSONObject("dni").optJSONObject(den.toString()), "belezhka");
        malko(telo, (EkipVreme.intervali(chasove(x, den)).isEmpty() ? t("Почивен ден") : t("Работно време: %s", EkipVreme.intervali(chasove(x, den)))) + (belezhka.isEmpty() ? "" : ". " + belezhka));
        boolean ima = false;
        for (JSONObject y : r) if (Vreme.den(y.optLong("nachalo"), Vreme.BG).equals(den)) { redRezervatsiya(y, false); ima = true; }
        if (!ima) p(telo, t("Няма резервации."), 14);
        LocalDate d = den;
        buton(telo, t("Нова резервация"), Vid.GLAVEN, () -> a.otvori(new EkipNova(a, d)));
        if (!den.equals(Vreme.dnes(Vreme.BG))) vrazka(telo, t("Към днес"), () -> kam(Vreme.dnes(Vreme.BG)));
    }
    private static JSONArray chasove(JSONObject x, LocalDate d) { JSONArray c = x.optJSONObject("dni").optJSONObject(d.toString()).optJSONArray("chasove"); return c == null ? new JSONArray() : c; }
    void kam(LocalDate d) { den = d; telo.setAlpha(0.6f); pokazhi(false); telo.setAlpha(1); }
    private void strelka(LinearLayout l, String s, String ime, int n) {
        TextView v = tekst(s, 24, NAVY, a.getResources().getFont(R.font.onest_regular));
        v.setGravity(Gravity.CENTER);
        v.setBackground(natiska(forma(Color.WHITE, LINIYA, 8)));
        v.setContentDescription(ime);
        katoButon(v, () -> kam(den.plusDays(n)));
        l.addView(v, new LinearLayout.LayoutParams(dp(48), dp(48)));
    }
}
