package eu.buladmin.booking;

import android.view.ViewGroup;
import android.widget.LinearLayout;
import android.widget.TextView;
import java.time.DayOfWeek;
import java.time.format.TextStyle;
import java.util.ArrayList;
import java.util.List;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** Часове по дни: редакторът за работното време и за собствените часове на вид резервация. */
final class Grafik extends Gradivo {
    /** Един ден: колкото интервала трябват. Без интервали е почивен. */
    final class Den {
        private final List<String[]> chasove = new ArrayList<>();
        private final LinearLayout kade;
        Den(ViewGroup k, JSONArray a) {
            kade = slozhi(k, kolona(), 0);
            for (int i = 0; a != null && i < a.length(); i++) chasove.add(new String[] { a.optJSONArray(i).optString(0), a.optJSONArray(i).optString(1) });
            risuvay();
        }
        private void risuvay() {
            kade.removeAllViews();
            for (String[] c : chasove) {
                LinearLayout r = red();
                for (int i = 0; i < 2; i++) {
                    int n = i;
                    TextView v = tekst(c[n], 16, NAVY, a.getResources().getFont(R.font.onest_regular));
                    v.setGravity(android.view.Gravity.CENTER);
                    v.setMinHeight(dp(48));
                    v.setBackground(natiska(forma(0xFFFFFFFF, RAMKA, 8)));
                    v.setContentDescription((n == 0 ? t("от") : t("до")) + " " + c[n]);
                    katoButon(v, () -> izberiChas(c[n], x -> { c[n] = x; risuvay(); }));
                    r.addView(v, new LinearLayout.LayoutParams(0, KOLKOTO, 1));
                    if (n == 0) { TextView t = tekst(" – ", 16, SIVO, a.getResources().getFont(R.font.onest_regular)); r.addView(t); }
                }
                TextView m = tekst("×", 22, ZLE, a.getResources().getFont(R.font.onest_regular));
                m.setGravity(android.view.Gravity.CENTER);
                m.setContentDescription(t("Махнете часовете"));
                katoButon(m, () -> { chasove.remove(c); risuvay(); });
                r.addView(m, new LinearLayout.LayoutParams(dp(48), dp(48)));
                slozhi(kade, r, 6);
            }
            vrazka(kade, t("Добавете часове"), () -> { chasove.add(chasove.isEmpty() ? new String[] { "09:00", "18:00" } : new String[] { chasove.get(chasove.size() - 1)[1], "18:00" }); risuvay(); });
        }
        JSONArray json() { JSONArray r = new JSONArray(); for (String[] c : chasove) r.put(new JSONArray(List.of(c[0], c[1]))); return r; }
    }
    private final List<Den> dni = new ArrayList<>();

    Grafik(GlavnaActivity a, ViewGroup kade, JSONObject g) {
        super(a);
        for (DayOfWeek d : DayOfWeek.values()) { silno(kade, d.getDisplayName(TextStyle.FULL_STANDALONE, Ezik.lokal()), 14); dni.add(new Den(kade, g == null ? null : g.optJSONArray(String.valueOf(d.getValue())))); }
    }
    JSONObject json() {
        JSONObject o = new JSONObject();
        try { for (int i = 0; i < 7; i++) o.put(String.valueOf(i + 1), dni.get(i).json()); } catch (JSONException e) { throw new IllegalStateException(e); }
        return o;
    }
}
