package eu.buladmin.booking;

import android.text.InputType;
import android.view.inputmethod.EditorInfo;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.TextView;
import java.util.List;
import org.json.JSONObject;

/** Заявките, които чакат потвърждение, или търсене в резервациите. */
final class EkipSpisak extends Ekran {
    private final boolean chakat;
    private EditText q;
    private LinearLayout namereni;
    private TextView g, b;
    EkipSpisak(GlavnaActivity a, boolean chakat) { super(a, chakat ? Ezik.t("Чакат потвърждение") : Ezik.t("Търсене")); this.chakat = chakat; }

    @Override
    void pokazhi(boolean parviPat) {
        if (chakat) { zaredi(() -> prati("operator/tarsi", "chakat", true), x -> { List<JSONObject> r = Json.obekti(x.optJSONArray("rezervatsii")); a.chakat = r.size(); a.risuvayMenyu(); h1(telo, t("Чакат потвърждение")); spisak(telo, r); }); return; }
        if (!parviPat) { if (!st(q).isEmpty()) tarsi(); return; }
        q = pole(telo, t("Име, имейл, телефон или номер на резервация"), "", InputType.TYPE_CLASS_TEXT, 80, null);
        q.setImeOptions(EditorInfo.IME_ACTION_SEARCH);
        q.setOnEditorActionListener((v, d, e) -> { tarsi(); return true; });
        g = greshka(telo);
        b = buton(telo, t("Търсете"), Vid.GLAVEN, this::tarsi);
        namereni = slozhi(telo, kolona(), 8);
    }
    private void tarsi() { String s = st(q); napravi(b, g, () -> prati("operator/tarsi", "q", s), x -> { namereni.removeAllViews(); spisak(namereni, Json.obekti(x.optJSONArray("rezervatsii"))); }); }
    private void spisak(LinearLayout kade, List<JSONObject> r) { if (r.isEmpty()) p(kade, t("Няма резервации."), 14); for (JSONObject x : r) redRezervatsiya(kade, x, true); }
}
