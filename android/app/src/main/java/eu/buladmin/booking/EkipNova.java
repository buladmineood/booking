package eu.buladmin.booking;

import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.TextView;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import org.json.JSONObject;

/** Час, който екипът записва вместо клиента. */
final class EkipNova extends Ekran {
    private final LocalDate den;
    EkipNova(GlavnaActivity a) { this(a, null); }
    EkipNova(GlavnaActivity a, LocalDate den) { super(a, Ezik.t("Нова резервация")); this.den = den != null && den.isBefore(Vreme.dnes(Vreme.BG)) ? null : den; }

    @Override
    void pokazhi(boolean parviPat) { if (parviPat) zaredi(() -> vzemi("operator/nastroyki"), this::risuvay); }
    private void risuvay(JSONObject n) {
        List<JSONObject> vidove = Json.obekti(n.optJSONArray("vidove"));
        vidove.removeIf(v -> v.optInt("aktiven") == 0);
        if (vidove.isEmpty()) { p(telo, t("Няма вид резервация, който се предлага. Добавете го от „Видове резервации“.")); return; }
        List<String> imena = new ArrayList<>(), mesta = List.of("bg", "chuzhbina"), nachini = new ArrayList<>(), nachinImena = new ArrayList<>();
        for (JSONObject v : vidove) imena.add(Json.s(v, "ime") + ", " + Ezik.broy(v.optInt("minuti"), "%d минута", "%d минути"));
        n.optJSONObject("vsichkiNachini").keys().forEachRemaining(k -> { nachini.add(k); nachinImena.add(Json.nm(n.optJSONObject("vsichkiNachini").optJSONObject(k), "ime")); });
        LinearLayout k = karta(telo);
        Spisak vid = new Spisak(k, t("Вид"), imena, 0, null);
        Data d = new Data(k, t("Ден"), den, false);
        Chas c = new Chas(k, t("Час"), null);
        malko(k, t("Часът е по българско време."));
        Spisak kade = new Spisak(k, t("Къде е клиентът"), List.of(t("В България"), t("В чужбина")), 0, null), nachin = new Spisak(k, t("Как"), nachinImena, 0, null);
        k = karta(telo);
        EditText ime = pole(k, t("Име"), "", IME, 80, null), telefon = pole(k, t("Телефон"), "", TELEFON, 30, null), imeyl = pole(k, t("Имейл"), "", IMEYL, 254, t("Без имейл клиентът не получава писма.")), belezhka = pole(k, t("За случая"), "", DALGO, 1000, null);
        TextView g = greshka(k), b = buton(k, t("Запишете часа"), Vid.GLAVEN, () -> {});
        katoButon(b, () -> {
            if (d.den == null || c.chas == null) { kazhi(g, t("Изберете ден и час.")); return; }
            sIzvan(b, g, "operator/nova", Json.ot("vid", vidove.get(vid.izbran).optInt("id"), "data", d.den.toString(), "chas", c.chas, "kade", mesta.get(kade.izbran), "nachin", nachini.get(nachin.izbran), "ime", st(ime), "telefon", st(telefon), "imeyl", st(imeyl), "belezhka", st(belezhka)), x -> a.zameni(new EkipRezervatsiya(a, Json.s(x, "id"), t("Часът е записан."))));
        });
    }
}
