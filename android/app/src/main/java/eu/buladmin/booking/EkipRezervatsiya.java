package eu.buladmin.booking;

import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.TextView;
import org.json.JSONObject;

/** Една резервация през очите на екипа. */
final class EkipRezervatsiya extends Ekran {
    private final String id;
    private String saobshtenie;
    private JSONObject r;
    private LinearLayout forma;
    private TextView gr;

    EkipRezervatsiya(GlavnaActivity a, String id, String saobshtenie) { super(a, Ezik.t("Резервация")); this.id = id; this.saobshtenie = saobshtenie; }

    @Override
    void pokazhi(boolean parviPat) { zaredi(() -> prati("operator/edna", "id", id), this::risuvay); }
    private void sled(String s) { saobshtenie = s; pokazhi(false); vidim.scrollTo(0, 0); }

    private void risuvay(JSONObject x) {
        r = x;
        String sast = Json.s(r, "sastoyanie"), nachin = Json.s(r, "nachin"), vrazka = Json.s(r, "vrazka"), telefon = Json.s(r, "telefon"), imeyl = Json.s(r, "imeyl"), zona = Json.s(r, "zona");
        long nachalo = r.optLong("nachalo");
        boolean aktivna = sast.equals("chaka") || sast.equals("potvardena"), pochnala = nachalo <= System.currentTimeMillis();
        h1(telo, Json.s(r, "ime"));
        if (saobshtenie != null) { vazhno(telo, saobshtenie); saobshtenie = null; }
        LinearLayout k = karta(telo), f = slozhi(k, kolona(), 0), z = red();
        fakt(f, t("Резервация"), Json.s(r, "vidIme"), "№ " + r.optInt("nomer") + ", " + Ezik.broy(r.optInt("minuti"), "%d минута", "%d минути"));
        z.addView(znak(sastoyanie(sast), sast));
        slozhi(f, z, 6);
        fakt(f, t("Кога"), Vreme.koga(nachalo, Vreme.BG), zona.equals("Europe/Sofia") ? null : t("При клиента: %s", Vreme.koga(nachalo, Vreme.zona(zona)) + ", " + Vreme.ime(Vreme.zona(zona))));
        fakt(f, t("Как"), t(Json.s(r, "nachinIme")), t(Json.s(r, "kadeIme")) + (vrazka.isEmpty() ? "" : "\n" + vrazka));
        if ("en".equals(Json.s(r, "ezik"))) fakt(f, t("Език на клиента"), t("Английски"), null);
        if (!telefon.isEmpty()) fakt(f, t("Телефон"), telefon, null);
        if (!imeyl.isEmpty()) fakt(f, t("Имейл"), imeyl, r.optBoolean("chakaPismo") ? t("Има писмо, което още не е тръгнало.") : null);
        if (!Json.s(r, "belezhka").isEmpty()) fakt(f, t("Случаят"), Json.s(r, "belezhka"), null);
        if (!Json.s(r, "prichina").isEmpty()) fakt(f, t("Причина"), Json.s(r, "prichina"), null);

        gr = greshka(k);
        String cifri = telefon.replace("+", "");
        if (sast.equals("chaka")) deystvie(k, t("Потвърдете"), Vid.GLAVEN, "potvardi", null, t("Часът е потвърден. Клиентът получава писмо."));
        if (aktivna && !vrazka.isEmpty()) buton(k, t("Влезте в срещата"), Vid.GLAVEN, () -> a.navan(vrazka));
        if (nachin.equals("whatsapp") && !cifri.isEmpty()) buton(k, t("Отворете в WhatsApp"), Vid.VTORI, () -> a.navan("https://wa.me/" + cifri));
        if (nachin.equals("viber") && !cifri.isEmpty()) buton(k, t("Отворете във Viber"), Vid.VTORI, () -> a.navan("viber://chat?number=%2B" + cifri));
        if (!telefon.isEmpty()) buton(k, t("Обадете се"), Vid.VTORI, () -> a.pusni(new android.content.Intent(android.content.Intent.ACTION_DIAL, android.net.Uri.parse("tel:" + telefon))));
        if (!imeyl.isEmpty()) buton(k, t("Пишете имейл"), Vid.VTORI, () -> a.navan("mailto:" + imeyl));
        if (pochnala && (sast.equals("potvardena") || sast.equals("izpalnena") || sast.equals("neyavil"))) {
            if (!sast.equals("izpalnena")) deystvie(k, t("Срещата е проведена"), Vid.VTORI, "ishod", "izpalnena", t("Записано."));
            if (!sast.equals("neyavil")) deystvie(k, t("Клиентът не се яви"), Vid.VTORI, "ishod", "neyavil", t("Записано."));
            if (!sast.equals("potvardena")) deystvie(k, t("Върнете като предстояща"), Vid.VTORI, "ishod", "potvardena", t("Записано."));
        }
        if (aktivna) { buton(k, t("Преместете"), Vid.VTORI, this::premesti); buton(k, t("Откажете"), Vid.OPASEN, this::otkazhi); }
        forma = slozhi(telo, kolona(), 0);

        if (nachin.equals("meet") && sast.equals("potvardena") && !pochnala) {
            k = karta(telo);
            h2(k, vrazka.isEmpty() ? t("Няма връзка за Google Meet") : t("Сменете връзката за Google Meet"));
            EditText e = pole(k, t("Връзка"), "", ADRES, 200, t("Празно поле прави нова от свързания акаунт в Google. Клиентът получава писмо."));
            e.setHint("https://meet.google.com/abc-defg-hij");
            TextView g = greshka(k), b = buton(k, t("Запазете връзката"), Vid.VTORI, () -> {});
            katoButon(b, () -> { String s = st(e); napravi(b, g, () -> prati("operator/vrazka", "id", id, "vrazka", s), y -> sled(t("Връзката е запазена."))); });
        }
        k = karta(telo);
        h2(k, t("Вътрешна бележка"));
        EditText e = pole(k, t("Вижда я само екипът"), Json.s(r, "vatreshna"), DALGO, 2000, null);
        TextView g = greshka(k), b = buton(k, t("Запазете бележката"), Vid.VTORI, () -> {});
        katoButon(b, () -> { String s = st(e); napravi(b, g, () -> prati("operator/belezhka", "id", id, "vatreshna", s), y -> sled(t("Бележката е запазена."))); });
        k = karta(telo);
        h2(k, t("История"));
        for (JSONObject h : Json.obekti(r.optJSONArray("hod"))) { malko(k, Vreme.kasoKoga(h.optLong("koga"), Vreme.BG) + ", " + Json.s(h, "koy") + (h.optInt("ekip") == 1 ? " (" + t("екип") + ")" : ""), 12); p(k, Json.s(h, "kakvo"), 1); }
    }
    private void deystvie(LinearLayout k, String ime, Vid vid, String koe, String ishod, String gotovo) {
        TextView b = buton(k, ime, vid, () -> {});
        katoButon(b, () -> napravi(b, gr, () -> ishod == null ? prati("operator/" + koe, "id", id) : prati("operator/" + koe, "id", id, "ishod", ishod), x -> sled(gotovo)));
    }
    private void premesti() {
        forma.removeAllViews();
        LinearLayout k = karta(forma);
        long n = r.optLong("nachalo");
        h2(k, t("Нов час"));
        Data d = new Data(k, t("Ден"), Vreme.den(n, Vreme.BG), false);
        Chas c = new Chas(k, t("Час"), Vreme.chas(n, Vreme.BG));
        malko(k, t("Българско време. Клиентът получава писмо с новия час."), 8);
        TextView g = greshka(k), b = buton(k, t("Преместете часа"), Vid.GLAVEN, () -> {});
        katoButon(b, () -> sIzvan(b, g, "operator/premesti", Json.ot("id", id, "data", d.den.toString(), "chas", c.chas), x -> sled(t("Часът е преместен."))));
        kamFormata();
    }
    private void otkazhi() {
        forma.removeAllViews();
        LinearLayout k = karta(forma);
        h2(k, t("Да откажем ли часа?"));
        EditText e = pole(k, t("Причина (клиентът я вижда в писмото)"), "", DALGO, 300, null);
        TextView g = greshka(k), b = buton(k, t("Да, откажете го"), Vid.OPASEN, () -> {});
        katoButon(b, () -> { String s = st(e); napravi(b, g, () -> prati("operator/otkazhi", "id", id, "prichina", s), x -> sled(t("Часът е отказан."))); });
        buton(k, t("Не, оставете го"), Vid.VTORI, () -> forma.removeAllViews());
        kamFormata();
    }
    private void kamFormata() { forma.post(() -> vidim.smoothScrollTo(0, forma.getTop())); }
}
