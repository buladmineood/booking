package eu.buladmin.booking;

import android.graphics.Color;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.LinearLayout;
import android.widget.TextView;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;
import java.util.TreeMap;
import java.util.function.Consumer;
import org.json.JSONArray;
import org.json.JSONObject;

/** Месечен календар със свободните часове. Ползва се при записване и при преместване. */
final class Kalendar extends Gradivo {
    interface Izvor { JSONObject vzemi(LocalDate ot, LocalDate kray) throws Greshka; }
    private static final int NAPRED = 365;
    private final LinearLayout kade;
    private final Izvor izvor;
    private final Consumer<Long> izbran;
    private ZoneId zona = Vreme.BG;
    private YearMonth mesets = YearMonth.now(Vreme.BG);
    private LocalDate den;
    private Long izbor;
    private TreeMap<LocalDate, List<Long>> po = new TreeMap<>();
    private int broyach;
    private boolean tarsi = true;

    Kalendar(GlavnaActivity a, ViewGroup kade, Izvor izvor, Consumer<Long> izbran) { super(a); this.kade = slozhi(kade, kolona(), 8); this.izvor = izvor; this.izbran = izbran; }

    void obnovi(ZoneId z, boolean otnachalo) {
        zona = z;
        if (otnachalo) { mesets = YearMonth.now(z); den = null; izbor = null; tarsi = true; }
        else if (izbor != null) { den = Vreme.den(izbor, z); mesets = YearMonth.from(den); }
        else den = null;
        zaredi();
    }
    void bezIzbor() { izbor = null; zaredi(); }

    private void zaredi() {
        int n = ++broyach;
        YearMonth pravi = mesets;
        kade.setAlpha(0.5f);
        if (kade.getChildCount() == 0) malko(kade, t("Зареждане…"));
        Mrezha.pusni(() -> izvor.vzemi(pravi.atDay(1).minusDays(1), pravi.atEndOfMonth().plusDays(1)), x -> {
            if (n != broyach || a.isDestroyed()) return;
            kade.setAlpha(1);
            po = new TreeMap<>();
            List<Long> vsichki = new ArrayList<>();
            JSONArray c = x.optJSONArray("chasove");
            for (int i = 0; c != null && i < c.length(); i++) {
                long ms = c.optLong(i);
                vsichki.add(ms);
                LocalDate d = Vreme.den(ms, zona);
                if (YearMonth.from(d).equals(pravi)) po.computeIfAbsent(d, y -> new ArrayList<>()).add(ms);
            }
            // При първо отваряне показваме най-близкия месец със свободни часове.
            if (tarsi && po.isEmpty() && mesets.isBefore(krayniyat())) { mesets = mesets.plusMonths(1); zaredi(); return; }
            tarsi = false;
            if (den == null || !po.containsKey(den)) den = po.isEmpty() ? null : po.firstKey();
            if (izbor != null && !vsichki.contains(izbor)) { izbor = null; izbran.accept(null); }
            risuvay();
        }, g -> {
            if (n != broyach || a.isDestroyed()) return;
            kade.setAlpha(1);
            kade.removeAllViews();
            kazhi(greshka(kade), g.getMessage());
            buton(kade, t("Опитайте пак"), Vid.VTORI, this::zaredi);
        });
    }
    private YearMonth krayniyat() { return YearMonth.from(LocalDate.now(zona).plusDays(NAPRED)); }

    private void risuvay() {
        kade.removeAllViews();
        LinearLayout g = red();
        strelka(g, "‹", t("Предишен месец"), mesets.isAfter(YearMonth.now(zona)), -1);
        TextView m = tekst(Vreme.mesets(mesets.atDay(1)), 17, NAVY, a.getResources().getFont(R.font.onest_semibold));
        m.setGravity(Gravity.CENTER);
        g.addView(m, new LinearLayout.LayoutParams(0, KOLKOTO, 1));
        strelka(g, "›", t("Следващ месец"), mesets.isBefore(krayniyat()), 1);
        slozhi(kade, g, 4);

        LocalDate ponedelnik = mesets.atDay(1).minusDays(mesets.atDay(1).getDayOfWeek().getValue() - 1);
        LinearLayout r = red();
        for (int i = 0; i < 7; i++) { TextView d = tekst(Vreme.sedmichen(ponedelnik.plusDays(i)), 13, SIVO, a.getResources().getFont(R.font.onest_regular)); d.setGravity(Gravity.CENTER); r.addView(d, new LinearLayout.LayoutParams(0, KOLKOTO, 1)); }
        slozhi(kade, r, 10);
        for (LocalDate s = ponedelnik; !YearMonth.from(s).isAfter(mesets); s = s.plusDays(7)) {
            LinearLayout sedmitsa = red();
            for (int i = 0; i < 7; i++) {
                LocalDate d = s.plusDays(i);
                boolean tuk = YearMonth.from(d).equals(mesets), ima = po.containsKey(d);
                View v = !tuk ? new View(a) : kletka(String.valueOf(d.getDayOfMonth()), d.equals(den), ima, 0);
                if (tuk) {
                    v.setContentDescription(Vreme.den(d) + (ima ? "" : ", " + t("няма свободни часове")));
                    if (ima) katoButon(v, () -> { den = d; risuvay(); }); else v.setEnabled(false);
                }
                LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(0, dp(44), 1);
                p.setMargins(dp(2), dp(2), dp(2), dp(2));
                sedmitsa.addView(v, p);
            }
            slozhi(kade, sedmitsa, 0);
        }
        if (den == null) { vazhno(kade, t("Няма свободни часове този месец. Вижте следващия.")); return; }
        silno(kade, Vreme.den(den), 16);
        List<Long> c = po.get(den);
        for (int i = 0; i < c.size(); i += 3) {
            LinearLayout l = red();
            for (int k = i; k < i + 3; k++) {
                LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(0, dp(48), 1);
                p.setMargins(dp(3), dp(3), dp(3), dp(3));
                if (k >= c.size()) { l.addView(new View(a), p); continue; }
                long ms = c.get(k);
                TextView v = kletka(Vreme.chas(ms, zona), izbor != null && izbor == ms, true, RAMKA);
                katoButon(v, () -> { izbor = ms; risuvay(); izbran.accept(ms); });
                l.addView(v, p);
            }
            slozhi(kade, l, 0);
        }
    }
    private TextView kletka(String s, boolean izbrana, boolean ima, int ramka) {
        TextView v = tekst(s, 16, izbrana ? Color.WHITE : ima ? NAVY : 0xFF9A9FA9, a.getResources().getFont(ima ? R.font.onest_semibold : R.font.onest_regular));
        v.setGravity(Gravity.CENTER);
        if (izbrana) v.setBackground(forma(NAVY, 0, 8)); else if (ima) v.setBackground(natiska(forma(ramka == 0 ? PYASAK : Color.WHITE, ramka, 8)));
        v.setSelected(izbrana);
        return v;
    }
    private void strelka(LinearLayout l, String s, String ime, boolean mozhe, int n) {
        TextView v = tekst(s, 24, NAVY, a.getResources().getFont(R.font.onest_regular));
        v.setGravity(Gravity.CENTER);
        v.setBackground(natiska(forma(Color.WHITE, LINIYA, 8)));
        v.setContentDescription(ime);
        katoButon(v, () -> { mesets = mesets.plusMonths(n); den = null; zaredi(); });
        vklyuchen(v, mozhe);
        l.addView(v, new LinearLayout.LayoutParams(dp(48), dp(48)));
    }
}
