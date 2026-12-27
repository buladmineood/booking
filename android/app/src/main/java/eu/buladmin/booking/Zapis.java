package eu.buladmin.booking;

import android.view.View;
import android.widget.CheckBox;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.TextView;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.TreeSet;
import org.json.JSONObject;

/** Записването на час. */
final class Zapis extends Ekran {
    private JSONObject x;
    private List<JSONObject> vidove;
    private Izbor vid, kade, nachin;
    private ZoneId zona = ZoneId.systemDefault();
    private Long nachalo;
    private Kalendar kal;
    private TextView zonaPole, vremeto, telefonKak, sProfil, gr, zapazi;
    private LinearLayout zonata, obobshtenie, usloviyata;
    private EditText ime, imeyl, telefon, belezhka;
    private CheckBox saglasen;

    Zapis(GlavnaActivity a) { super(a, "БулАдмин Booking"); }

    @Override
    void pokazhi(boolean parviPat) {
        if (x == null) zaredi(() -> vzemi("nachalo"), this::risuvay); else profilat();
    }
    private JSONObject vidat() { for (JSONObject v : vidove) if (v.optString("id").equals(vid.izbran)) return v; return vidove.get(0); }
    private boolean chuzhbina() { return "chuzhbina".equals(kade.izbran); }
    private ZoneId zona() { return chuzhbina() ? zona : Vreme.BG; }
    private JSONObject nachinat() { return nachin.izbran == null ? null : x.optJSONObject("vsichkiNachini").optJSONObject(nachin.izbran); }

    private void risuvay(JSONObject x) {
        vidove = Json.obekti(x.optJSONArray("vidove"));
        h1(telo, t("Запазете час за разговор"));
        if (vidove.isEmpty()) { p(telo, t("В момента не приемаме резервации онлайн. Пишете ни на call@buladmin.eu.")); return; }
        this.x = x;
        malko(telo, t("Не е нужен профил. Може да преместите или откажете часа от „Моите часове“."), 6);

        LinearLayout k = karta(telo);
        h2(k, t("За какво"));
        vid = new Izbor(k, () -> { nachinite(); nachalo = null; kal.obnovi(zona(), true); obobshti(); });
        for (JSONObject v : vidove) {
            String tsena = Json.nm(v, "tsena"), op = Json.nm(v, "opisanie"), m = Ezik.broy(v.optInt("minuti"), "%d минута", "%d минути");
            vid.dobavi(v.optString("id"), Json.nm(v, "ime"), m + (tsena.isEmpty() ? "" : ", " + tsena.toLowerCase(Ezik.lokal())) + (op.isEmpty() ? "" : ". " + op));
        }
        vid.izberi(vidove.get(0).optString("id"));

        k = karta(telo);
        h2(k, t("Къде се намирате"));
        kade = new Izbor(k, () -> { nachinite(); kal.obnovi(zona(), false); obobshti(); });
        kade.dobavi("bg", t("В България"), "");
        kade.dobavi("chuzhbina", t("В чужбина"), "");
        kade.izberi(zona.equals(Vreme.BG) ? "bg" : "chuzhbina");
        zonata = slozhi(k, kolona(), 0);
        List<String> zoni = new ArrayList<>(new TreeSet<>(ZoneId.getAvailableZoneIds()));
        zoni.removeIf(z -> !z.matches("(Africa|America|Antarctica|Asia|Atlantic|Australia|Europe|Indian|Pacific)/.+"));
        List<String> imena = new ArrayList<>();
        for (String z : zoni) imena.add(Vreme.ime(ZoneId.of(z)));
        zonaPole = izbiralo(zonata, t("Часовете са показани по"), Vreme.ime(zona), v -> tarsiVSpisak(t("Часова зона"), imena, i -> { zona = ZoneId.of(zoni.get(i)); zonaPole.setText(imena.get(i)); kal.obnovi(zona(), false); obobshti(); }));
        View c = new View(a);
        k.addView(c, new LinearLayout.LayoutParams(1, dp(20)));
        h2(k, t("Как да се чуем"));
        nachin = new Izbor(k, this::obobshti);

        k = karta(telo);
        h2(k, t("Кога"));
        vremeto = malko(k, "");
        kal = new Kalendar(a, k, (ot, kray) -> vzemi("svobodni?vid=" + vid.izbran + "&ot=" + ot + "&do=" + kray), ms -> { nachalo = ms; kazhi(gr, ""); obobshti(); });

        k = karta(telo);
        h2(k, t("Вашите данни"));
        sProfil = malko(k, "", 6);
        ime = pole(k, t("Име"), "", IME, 80, null);
        imeyl = pole(k, t("Имейл"), "", IMEYL, 254, t("Тук изпращаме потвърждението."));
        telefon = pole(k, t("Телефон"), "", TELEFON, 30, null);
        telefonKak = malko(k, "");
        belezhka = pole(k, t("Накратко за случая (по желание)"), "", DALGO, 1000, t("Не пишете ЕГН и здравни данни тук."));
        ime.setAutofillHints(View.AUTOFILL_HINT_NAME); imeyl.setAutofillHints(View.AUTOFILL_HINT_EMAIL_ADDRESS); telefon.setAutofillHints(View.AUTOFILL_HINT_PHONE);

        k = karta(telo);
        h2(k, t("Проверете и запазете"));
        obobshtenie = slozhi(k, kolona(), 0);
        usloviyata = slozhi(k, kolona(), 0);
        saglasen = otmetka(k, t("Прочетох условията и как пазите личните ми данни"), false);
        vrazka(k, t("Как пазите личните ми данни"), () -> a.otvori(new LichniDanni(a)));
        gr = greshka(k);
        zapazi = buton(k, "", Vid.GLAVEN, this::zapazi);

        nachinite();
        profilat();
        obobshti();
        kal.obnovi(zona(), true);
    }
    /** Влезлият се записва с доказания си имейл. */
    private void profilat() {
        if (ime == null) return;
        boolean vlyazal = a.az != null;
        if (vlyazal) { if (st(ime).isEmpty()) ime.setText(Json.s(a.az, "ime")); imeyl.setText(Json.s(a.az, "imeyl")); }
        imeyl.setEnabled(!vlyazal);
        sProfil.setText(vlyazal ? t("Влезли сте с профила си в БУЛАДМИН.") : t("Имате профил в БУЛАДМИН? Натиснете тук, влезте и ще попълним името и имейла ви."));
        sProfil.setPaintFlags(vlyazal ? 0 : android.graphics.Paint.UNDERLINE_TEXT_FLAG | android.graphics.Paint.ANTI_ALIAS_FLAG);
        if (vlyazal) sProfil.setOnClickListener(null); else katoButon(sProfil, () -> a.otvori(new Vhod(a)));
    }
    private void nachinite() {
        List<String> n = Json.tekstove(x.optJSONObject("nachini").optJSONArray(kade.izbran));
        n.retainAll(Json.tekstove(vidat().optJSONArray("nachini")));
        String predi = nachin.izbran;
        nachin.izchisti();
        nachin.izbran = null;
        for (String k : n) { JSONObject o = x.optJSONObject("vsichkiNachini").optJSONObject(k); nachin.dobavi(k, Json.nm(o, "ime"), Json.nm(o, "kak")); }
        if (!n.isEmpty()) nachin.izberi(n.contains(predi) ? predi : n.get(0));
    }
    /** Показва наново всичко, което зависи от избора. */
    private void obobshti() {
        JSONObject v = vidat(), n = nachinat();
        boolean ch = chuzhbina();
        zonata.setVisibility(ch ? View.VISIBLE : View.GONE);
        vremeto.setText(!ch ? t("Часовете са по българско време.") : nachalo == null ? t("Изберете час. Ще видите и колко е в България.") : t("В България тогава е %s.", Vreme.chas(nachalo, Vreme.BG)));
        telefonKak.setText(n == null || !n.optBoolean("telefon") ? t("По желание, ако връзката прекъсне.") : ch ? t("С кода на държавата, например +49 151 23456789. На него ще ви се обадим.") : t("На него ще ви се обадим."));
        obobshtenie.removeAllViews();
        String tsena = Json.nm(v, "tsena");
        fakt(obobshtenie, t("Резервация"), Json.nm(v, "ime"), Ezik.broy(v.optInt("minuti"), "%d минута", "%d минути") + (tsena.isEmpty() ? "" : ", " + tsena.toLowerCase(Ezik.lokal())));
        fakt(obobshtenie, t("Кога"), nachalo == null ? t("Още не сте избрали час") : Vreme.koga(nachalo, zona()), nachalo != null && Vreme.drug(nachalo, zona()) ? t("В България: %s", Vreme.koga(nachalo, Vreme.BG)) : null);
        fakt(obobshtenie, t("Как"), n == null ? t("За избраното място няма начин за разговор. Пишете ни на call@buladmin.eu.") : Json.nm(n, "ime"), null);
        usloviyata.removeAllViews();
        String u = Json.nm(v, "usloviya");
        if (!u.isEmpty()) vazhno(usloviyata, u);
        int o = v.optInt("otkazDo");
        malko(usloviyata, o == 0 ? t("Може да преместите или откажете часа, докато започне.") : Ezik.broy(o, "Може да преместите или откажете часа до %d час по-рано.", "Може да преместите или откажете часа до %d часа по-рано."), 10);
        zapazi.setText(v.optInt("potvarzhdenie") == 1 ? t("Изпратете заявката") : t("Запазете часа"));
    }
    private void zapazi() {
        if (nachalo == null) { kazhi(gr, t("Изберете ден и час.")); return; }
        boolean gost = a.az == null;
        Object[] danni = { "vid", vidat().optInt("id"), "kade", kade.izbran, "nachin", nachin.izbran == null ? "" : nachin.izbran, "zona", zona().getId(), "nachalo", nachalo, "ime", st(ime), "imeyl", st(imeyl), "telefon", st(telefon), "belezhka", st(belezhka), "ezik", Ezik.en() ? "en" : "bg", "saglasen", saglasen.isChecked() };
        String poshta = st(imeyl);
        napravi(zapazi, gr, () -> prati("rezerviray", danni), r -> {
            String klyuch = r.optString("klyuch");
            if (gost) Sayt.dobavi(a, klyuch);
            a.izberi(a.ekip() ? 0 : 1);
            a.otvori(new Rezervatsiya(a, klyuch, t("Изпращаме писмо на %s. Ако го няма до няколко минути, проверете и нежеланата поща.", poshta)));
        }, g -> {
            kazhi(gr, g.getMessage());
            EditText e = Map.of("ime", ime, "imeyl", imeyl, "telefon", telefon).get(Json.s(g.x, "pole"));
            if (e != null) { zleVPole(e); a.kazhi(g.getMessage()); }
            if (g.e("zaet")) { nachalo = null; kal.bezIzbor(); obobshti(); }
        });
    }
}
