package eu.buladmin.booking;

import android.widget.LinearLayout;
import android.widget.TextView;
import java.util.ArrayList;
import java.util.List;
import org.json.JSONObject;

/** Видовете резервации, които се предлагат на клиентите. */
final class EkipVidove extends Ekran {
    EkipVidove(GlavnaActivity a) { super(a, Ezik.t("Видове резервации")); }

    @Override
    void pokazhi(boolean parviPat) { zaredi(() -> vzemi("operator/nastroyki"), this::risuvay); }
    private void risuvay(JSONObject n) {
        buton(telo, t("Нов вид"), Vid.GLAVEN, () -> a.otvori(new EkipVid(a, n, null)));
        for (JSONObject v : Json.obekti(n.optJSONArray("vidove"))) {
            LinearLayout k = karta(telo), z = red();
            boolean da = v.optInt("aktiven") == 1;
            h2(k, Json.s(v, "ime"));
            z.addView(znak(da ? t("Предлага се") : t("Скрит"), da ? "potvardena" : ""));
            slozhi(k, z, 6);
            List<String> imena = new ArrayList<>();
            for (String x : Json.tekstove(v.optJSONArray("nachini"))) imena.add(Json.nm(n.optJSONObject("vsichkiNachini").optJSONObject(x), "ime"));
            malko(k, Ezik.broy(v.optInt("minuti"), "%d минута", "%d минути") + (Json.s(v, "tsena").isEmpty() ? "" : ", " + Json.s(v, "tsena")) + ". " + String.join(", ", imena) + ".", 8);
            malko(k, v.optInt("potvarzhdenie") == 1 ? t("Чака потвърждение от екипа.") : t("Записва се веднага."));
            TextView g = greshka(k);
            buton(k, t("Променете"), Vid.VTORI, () -> a.otvori(new EkipVid(a, n, v)));
            int pred = v.optInt("predstoyat");
            TextView b = buton(k, t("Изтрийте"), Vid.OPASEN, () -> {});
            katoButon(b, () -> pitay(t("Да изтрием ли „%s“?", Json.s(v, "ime")), t("Не може да се върне. Ако искате само да го спрете за малко, махнете „Предлага се на клиентите“.") + (pred == 0 ? "" : "\n\n" + Ezik.broy(pred, "По него има %d предстояща резервация. Тя остава в календара.", "По него има %d предстоящи резервации. Те остават в календара.")), t("Изтрийте вида"), () -> napravi(b, g, () -> prati("operator/iztriyvid", "id", v.optInt("id")), x -> pokazhi(false))));
        }
    }
}
