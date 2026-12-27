package eu.buladmin.booking;

import android.widget.LinearLayout;

/** Профилът, езикът и останалите екрани. */
final class Oshte extends Ekran {
    Oshte(GlavnaActivity a) { super(a, a.ekip() ? Ezik.t("Още") : Ezik.t("Профил")); }

    @Override
    void pokazhi(boolean parviPat) {
        telo.removeAllViews();
        LinearLayout k;
        if (a.ekip()) {
            k = karta(telo);
            h2(k, t("Екип"));
            buton(k, t("Нова резервация"), Vid.GLAVEN, () -> a.otvori(new EkipNova(a)));
            buton(k, t("Видове резервации"), Vid.VTORI, () -> a.otvori(new EkipVidove(a)));
            buton(k, t("Работно време"), Vid.VTORI, () -> a.otvori(new EkipVreme(a)));
            buton(k, t("Настройки"), Vid.VTORI, () -> a.otvori(new EkipNastroyki(a)));
        }
        k = karta(telo);
        h2(k, t("Профил"));
        if (a.az == null) {
            p(k, t("Без профил виждате часовете, записани от този телефон. С профил виждате всички."));
            buton(k, t("Влезте"), Vid.GLAVEN, () -> a.otvori(new Vhod(a)));
        } else {
            silno(k, Json.s(a.az, "ime"), 8);
            malko(k, Json.s(a.az, "imeyl"), 2);
            if (a.ekip()) buton(k, t("Моите лични часове"), Vid.VTORI, () -> a.otvori(new Moite(a)));
            buton(k, t("Изход"), Vid.VTORI, a::izlez);
        }
        k = karta(telo);
        h2(k, t("Език"));
        Izbor[] ezik = { null };
        ezik[0] = new Izbor(k, () -> { Ezik.smeni(a, "en".equals(ezik[0].izbran)); a.recreate(); });
        ezik[0].dobavi("bg", "Български", "");
        ezik[0].dobavi("en", "English", "");
        ezik[0].izberi(Ezik.en() ? "en" : "bg");
        k = karta(telo);
        h2(k, t("За приложението"));
        vrazka(k, t("Как пазите личните ми данни"), () -> a.otvori(new LichniDanni(a)));
        vrazka(k, Sayt.POSHTA, () -> a.navan("mailto:" + Sayt.POSHTA));
        malko(k, t("БУЛАДМИН ЕООД, версия %s", BuildConfig.VERSION_NAME), 8);
    }
}
