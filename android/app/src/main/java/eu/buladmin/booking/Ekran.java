package eu.buladmin.booking;

import android.view.Gravity;
import android.view.View;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.ScrollView;
import android.widget.TextView;
import java.util.function.Consumer;
import org.json.JSONObject;

/** Един екран на приложението. Прави се от собствени части и сам взима данните си. */
abstract class Ekran extends Gradivo {
    final String ime;
    final ScrollView vidim;
    final LinearLayout telo;
    private int broyach;

    Ekran(GlavnaActivity a, String ime) {
        super(a);
        this.ime = ime;
        telo = kolona();
        telo.setPadding(dp(18), dp(16), dp(18), dp(28));
        vidim = new ScrollView(a);
        vidim.setFillViewport(true);
        vidim.setBackgroundColor(FON);
        vidim.addView(telo);
    }
    /** Вика се при отваряне и при всяко връщане на екрана. */
    abstract void pokazhi(boolean parviPat);

    void chakay() {
        telo.removeAllViews();
        ProgressBar p = new ProgressBar(a);
        p.setIndeterminateTintList(android.content.res.ColorStateList.valueOf(NAVY));
        p.setContentDescription(t("Зареждане…"));
        LinearLayout.LayoutParams m = mestya(dp(44), dp(44), 60);
        m.gravity = Gravity.CENTER_HORIZONTAL;
        telo.addView(p, m);
    }
    /** Взима данни и рисува екрана. При липса на връзка показва какво е станало и бутон за нов опит. */
    <T> void zaredi(Mrezha.Rabota<T> r, Consumer<T> risuvay) {
        int n = ++broyach;
        if (telo.getChildCount() == 0) chakay();
        Mrezha.pusni(r, x -> { if (n == broyach && !a.isDestroyed()) { telo.removeAllViews(); risuvay.accept(x); } }, g -> {
            if (n != broyach || a.isDestroyed()) return;
            if (a.iskaVhod(g)) return;
            telo.removeAllViews();
            h1(telo, g.status == 0 ? t("Няма връзка") : t("Не се отвори"));
            p(telo, g.getMessage());
            buton(telo, t("Опитайте пак"), Vid.GLAVEN, () -> { chakay(); zaredi(r, risuvay); });
        });
    }
    /** Действие от бутон: спира го, докато отговорът дойде, и показва грешката под него. */
    <T> void napravi(View b, TextView greshka, Mrezha.Rabota<T> r, Consumer<T> dobre, Consumer<Greshka> zle) {
        if (!b.isEnabled()) return;
        vklyuchen(b, false);
        kazhi(greshka, "");
        a.skriyKlaviaturata();
        Mrezha.pusni(r, x -> { if (a.isDestroyed()) return; vklyuchen(b, true); dobre.accept(x); }, g -> {
            if (a.isDestroyed()) return;
            vklyuchen(b, true);
            if (a.iskaVhod(g)) return;
            if (zle != null) zle.accept(g); else { kazhi(greshka, g.getMessage()); pokazhiGo(greshka); }
        });
    }
    <T> void napravi(View b, TextView greshka, Mrezha.Rabota<T> r, Consumer<T> dobre) { napravi(b, greshka, r, dobre, null); }
    void pokazhiGo(View v) { v.post(() -> v.requestRectangleOnScreen(new android.graphics.Rect(0, 0, v.getWidth(), v.getHeight() + dp(80)))); }

    JSONObject vzemi(String pat) throws Greshka { return Mrezha.vzemi(a.getApplicationContext(), pat); }
    JSONObject prati(String pat, Object... x) throws Greshka { return Mrezha.prati(a.getApplicationContext(), pat, Json.ot(x)); }

    /** Включване на известията за един час или за екипа. */
    void izvestiyata(LinearLayout kade, String pat, String klyuch, String opisanie) {
        LinearLayout k = karta(kade);
        h2(k, t("Известия на този телефон"));
        TextView s = malko(k, opisanie, 6), g = greshka(k);
        TextView b = buton(k, t("Включете"), Vid.VTORI, () -> {});
        vklyuchen(b, false);
        boolean[] da = { false };
        Consumer<JSONObject> risuvay = x -> {
            if (a.isDestroyed()) return;
            da[0] = x.optBoolean("vklyucheni");
            s.setText(da[0] ? t("Включени са.") + " " + opisanie : opisanie);
            b.setText(da[0] ? t("Изключете") : t("Включете"));
            vklyuchen(b, true);
        };
        katoButon(b, () -> napravi(b, g, () -> prati(pat, "klyuch", klyuch, "vklyuchi", !da[0]), x -> { risuvay.accept(x); if (da[0]) a.iskaIzvestiya(); }));
        Mrezha.pusni(() -> prati(pat, "klyuch", klyuch), risuvay, x -> { if (!a.isDestroyed()) kazhi(g, x.getMessage()); });
    }

    /** Ред от списък на екипа, който отваря резервацията. */
    void redRezervatsiya(JSONObject r, boolean sDen) { redRezervatsiya(telo, r, sDen); }
    void redRezervatsiya(LinearLayout kade, JSONObject r, boolean sDen) {
        String s = Json.s(r, "sastoyanie"), id = Json.s(r, "id");
        LinearLayout k = karta(kade), z = red();
        k.setPadding(dp(16), dp(13), dp(16), dp(13));
        k.setBackground(natiska(k.getBackground()));
        long n = r.optLong("nachalo");
        silno(k, (sDen ? Vreme.kasoKoga(n, Vreme.BG) : Vreme.chas(n, Vreme.BG) + "–" + Vreme.chas(r.optLong("kray"), Vreme.BG)) + "  " + Json.s(r, "ime"), 0);
        malko(k, Json.s(r, "vidIme") + ". " + t(Json.s(r, "nachinIme")));
        z.addView(znak(sastoyanie(s), s));
        slozhi(k, z, 8);
        katoButon(k, () -> a.otvori(new EkipRezervatsiya(a, id, null)));
    }
    /** Час извън работното време се записва само ако човекът потвърди. */
    void sIzvan(View b, TextView g, String pat, JSONObject danni, Consumer<JSONObject> dobre) {
        napravi(b, g, () -> Mrezha.prati(a.getApplicationContext(), pat, danni), dobre, x -> {
            if (!x.e("izvan")) { kazhi(g, x.getMessage()); pokazhiGo(g); return; }
            pitay(t("Извън работното време"), t("Часът е извън работното време. Да го запишем ли въпреки това?"), t("Запишете го"), () -> { try { danni.put("izvan", true); } catch (org.json.JSONException e) { throw new IllegalStateException(e); } sIzvan(b, g, pat, danni, dobre); });
        });
    }
}
