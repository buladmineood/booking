package eu.buladmin.booking;

import android.view.View;
import android.widget.CheckBox;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.TextView;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.json.JSONException;
import org.json.JSONObject;

/** Промяна или нов вид резервация. */
final class EkipVid extends Ekran {
    private final JSONObject n, v;
    private final Map<String, EditText> poleta = new LinkedHashMap<>();
    EkipVid(GlavnaActivity a, JSONObject n, JSONObject v) { super(a, v == null ? Ezik.t("Нов вид") : Ezik.t("Промяна на вид")); this.n = n; this.v = v; }

    private void chislo(LinearLayout k, String klyuch, String etiket, int nachalno) { poleta.put(klyuch, pole(k, etiket, String.valueOf(v == null ? nachalno : v.optInt(klyuch)), CHISLO, 4, null)); }
    private void duma(LinearLayout k, String klyuch, String etiket, int vid, int nay, String pod) { poleta.put(klyuch, pole(k, etiket, Json.s(v, klyuch), vid, nay, pod)); }

    @Override
    void pokazhi(boolean parviPat) {
        if (!parviPat) return;
        LinearLayout k = karta(telo);
        h2(k, t("На български"));
        duma(k, "ime", t("Име"), TEKST, 80, null);
        duma(k, "opisanie", t("Описание"), DALGO, 500, null);
        duma(k, "tsena", t("Цена"), TEKST, 60, t("Показва се като текст, например „Безплатно“ или „50 €“. Плащане онлайн няма."));
        duma(k, "usloviya", t("Условия"), DALGO, 3000, t("Клиентът ги потвърждава, преди да запази час, и ги получава в писмото."));
        k = karta(telo);
        h2(k, t("На английски"));
        malko(k, t("За клиентите, които изберат английски в приложението. Празно поле се показва на български."), 6);
        duma(k, "imeEn", t("Име"), TEKST, 80, null);
        duma(k, "opisanieEn", t("Описание"), DALGO, 500, null);
        duma(k, "tsenaEn", t("Цена"), TEKST, 60, null);
        duma(k, "usloviyaEn", t("Условия"), DALGO, 3000, null);
        k = karta(telo);
        h2(k, t("Начини за разговор"));
        Map<String, CheckBox> nachini = new LinkedHashMap<>();
        List<String> sega = v == null ? List.of("telefon", "whatsapp", "meet") : Json.tekstove(v.optJSONArray("nachini"));
        LinearLayout kn = k;
        n.optJSONObject("vsichkiNachini").keys().forEachRemaining(x -> nachini.put(x, otmetka(kn, Json.nm(n.optJSONObject("vsichkiNachini").optJSONObject(x), "ime"), sega.contains(x))));
        malko(k, t("Предлагат се само тези, които са включени и в „Настройки“ за държавата на клиента."));
        k = karta(telo);
        h2(k, t("Време"));
        chislo(k, "minuti", t("Времетраене, минути"), 30);
        chislo(k, "pauza", t("Пауза след срещата, минути"), 0);
        chislo(k, "stapka", t("Начални часове през, минути"), 30);
        chislo(k, "predizvestie", t("Най-малко предварително, часа"), 4);
        chislo(k, "napred", t("Най-много напред, дни"), 60);
        chislo(k, "otkazDo", t("Промяна и отказ до, часа по-рано"), 4);
        k = karta(telo);
        CheckBox potv = otmetka(k, t("Екипът потвърждава всяка резервация"), v != null && v.optInt("potvarzhdenie") == 1), aktiven = otmetka(k, t("Предлага се на клиентите"), v == null || v.optInt("aktiven") == 1);
        JSONObject svoy = v == null ? null : v.optJSONObject("grafik");
        CheckBox sv = otmetka(k, t("Собствени часове вместо общото работно време"), svoy != null);
        LinearLayout kg = slozhi(k, kolona(), 0);
        Grafik g = new Grafik(a, kg, svoy != null ? svoy : n.optJSONObject("grafik"));
        kg.setVisibility(svoy != null ? View.VISIBLE : View.GONE);
        sv.setOnCheckedChangeListener((x, da) -> kg.setVisibility(da ? View.VISIBLE : View.GONE));
        TextView gr = greshka(k), b = buton(k, t("Запазете"), Vid.GLAVEN, () -> {});
        katoButon(b, () -> {
            List<String> izbrani = new ArrayList<>();
            nachini.forEach((x, c) -> { if (c.isChecked()) izbrani.add(x); });
            JSONObject t = Json.ot("nachini", izbrani, "potvarzhdenie", potv.isChecked(), "aktiven", aktiven.isChecked(), "grafik", sv.isChecked() ? g.json() : JSONObject.NULL);
            try { if (v != null) t.put("id", v.optInt("id")); for (Map.Entry<String, EditText> x : poleta.entrySet()) t.put(x.getKey(), st(x.getValue())); } catch (JSONException e) { throw new IllegalStateException(e); }
            napravi(b, gr, () -> Mrezha.prati(a.getApplicationContext(), "operator/vid", t), x -> { a.kazhi(Ezik.t("Запазено. Важи за новите резервации.")); a.nazad(); });
        });
    }
}
