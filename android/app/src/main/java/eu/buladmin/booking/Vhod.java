package eu.buladmin.booking;

import android.content.Context;
import android.view.View;
import android.widget.CheckBox;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.TextView;

/** Влизане с профил в БУЛАДМИН. */
final class Vhod extends Ekran {
    private String z;
    Vhod(GlavnaActivity a) { super(a, Ezik.t("Вход")); }

    @Override
    void pokazhi(boolean parviPat) { if (telo.getChildCount() == 0) parola(); }

    private void parola() {
        telo.removeAllViews();
        h1(telo, t("Влезте"));
        malko(telo, t("С профила си в БУЛАДМИН. Екипът влиза оттук в календара."), 6);
        LinearLayout k = karta(telo);
        EditText imeyl = pole(k, t("Имейл"), "", IMEYL, 254, null), parola = pole(k, t("Парола"), "", PAROLA, 200, null);
        parola.setTypeface(imeyl.getTypeface());
        imeyl.setAutofillHints(View.AUTOFILL_HINT_EMAIL_ADDRESS); parola.setAutofillHints(View.AUTOFILL_HINT_PASSWORD);
        CheckBox zapomni = otmetka(k, t("Запомнете ме на този телефон"), true);
        TextView g = greshka(k), b = buton(k, t("Влезте"), Vid.GLAVEN, () -> {});
        katoButon(b, () -> {
            String m = st(imeyl), p = parola.getText().toString();
            boolean zap = zapomni.isChecked();
            if (m.isEmpty() || p.isEmpty()) { kazhi(g, t("Въведете имейл и парола.")); return; }
            Context c = a.getApplicationContext();
            napravi(b, g, () -> {
                Mrezha.bezZapomnyane(c);
                z = Vlizane.zapochni(c);
                boolean kod = z != null && Vlizane.parola(c, m, p, zap);
                if (z != null && !kod) Vlizane.prodalzhi(c, z, zap);
                return kod;
            }, kod -> { if (kod) kod(zap); else a.vlyazal(); }, greshkata(g));
        });
        vrazka(k, t("Нов профил или забравена парола"), () -> nov(st(imeyl)));
        k = karta(telo);
        h2(k, t("Или с друг акаунт"));
        malko(k, t("Google и Microsoft не позволяват вход вътре в приложения. За него се отваря браузърът на телефона и после се връщате тук."), 6);
        buton(k, "Google", Vid.VTORI, () -> a.navan(Vlizane.vBrauzara(a, "google")));
        buton(k, "Microsoft", Vid.VTORI, () -> a.navan(Vlizane.vBrauzara(a, "microsoft")));
    }
    private void kod(boolean zap) {
        telo.removeAllViews();
        h1(telo, t("Въведете кода от телефона"));
        malko(telo, t("Отворете приложението за кодове и препишете шестте цифри за БУЛАДМИН."), 6);
        LinearLayout k = karta(telo);
        EditText e = pole(k, t("Код"), "", CHISLO, 8, null);
        TextView g = greshka(k), b = buton(k, t("Влезте"), Vid.GLAVEN, () -> {});
        katoButon(b, () -> { String s = st(e); Context c = a.getApplicationContext(); napravi(b, g, () -> { Vlizane.kod(c, s, zap); Vlizane.prodalzhi(c, z, zap); return true; }, x -> a.vlyazal(), greshkata(g)); });
        vrazka(k, t("Започнете отначало"), this::parola);
    }
    private void nov(String poshta) {
        telo.removeAllViews();
        h1(telo, t("Връзка по имейл"));
        malko(telo, t("Ще ви пратим писмо с връзка. С нея правите профил или слагате нова парола. После се върнете тук и влезте."), 6);
        LinearLayout k = karta(telo);
        EditText e = pole(k, t("Имейл"), poshta, IMEYL, 254, null);
        TextView g = greshka(k), b = buton(k, t("Изпратете връзка"), Vid.GLAVEN, () -> {});
        katoButon(b, () -> { String m = st(e); Context c = a.getApplicationContext(); napravi(b, g, () -> { Vlizane.vrazka(c, m); return true; }, x -> { parola(); vazhno(telo, t("Ако адресът е верен, писмото идва до минута на %s. Вижте и в нежеланата поща.", m)); }, greshkata(g)); });
        vrazka(k, t("Назад към входа"), this::parola);
    }
    /** Тук 401 значи грешна парола, а не изтекло влизане. */
    private java.util.function.Consumer<Greshka> greshkata(TextView g) { return x -> kazhi(g, x.getMessage()); }
    @Override
    <T> void napravi(View b, TextView g, Mrezha.Rabota<T> r, java.util.function.Consumer<T> dobre, java.util.function.Consumer<Greshka> zle) {
        super.napravi(b, g, () -> { try { return r.svarshi(); } catch (Greshka x) { throw x.status == 401 ? x.bezVhod() : x; } }, dobre, zle);
    }
}
