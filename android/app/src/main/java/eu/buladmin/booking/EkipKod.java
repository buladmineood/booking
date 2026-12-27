package eu.buladmin.booking;

import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.TextView;

/** Вторият код за екипа, когато профилът е без код от телефона. */
final class EkipKod extends Ekran {
    EkipKod(GlavnaActivity a) { super(a, Ezik.t("Код за вход")); }

    @Override
    void pokazhi(boolean parviPat) {
        if (!parviPat) return;
        h1(telo, t("Код за вход"));
        p(telo, t("Влязохте без код от телефона. Ще изпратим код на %s.", Json.s(a.az, "imeyl")));
        malko(telo, t("За да не го правите всеки път, включете код от телефона в профила си в БУЛАДМИН."));
        LinearLayout k = karta(telo);
        TextView g = greshka(k), b = buton(k, t("Изпратете код"), Vid.GLAVEN, () -> {});
        LinearLayout f = slozhi(k, kolona(), 0);
        katoButon(b, () -> napravi(b, g, () -> prati("operator/kod"), x -> {
            b.setText(t("Изпратете нов код"));
            f.removeAllViews();
            EditText e = pole(f, t("Код от писмото"), "", CHISLO, 7, null);
            TextView gk = greshka(f), v = buton(f, t("Влезте"), Vid.GLAVEN, () -> {});
            katoButon(v, () -> { String s = st(e); napravi(v, gk, () -> prati("operator/proverikod", "kod", s), y -> a.zapochni(null)); });
        }));
        vrazka(telo, t("Изход"), a::izlez);
    }
}
