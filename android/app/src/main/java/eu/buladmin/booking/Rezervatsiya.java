package eu.buladmin.booking;

import android.content.Intent;
import android.net.Uri;
import android.provider.CalendarContract;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.TextView;
import java.time.ZoneId;
import org.json.JSONObject;

/** Един час на клиента: подробности, преместване и отказ. */
final class Rezervatsiya extends Ekran {
    private final String klyuch;
    private String saobshtenie;
    private JSONObject r;
    private LinearLayout promyana;

    Rezervatsiya(GlavnaActivity a, String klyuch, String saobshtenie) { super(a, Ezik.t("Вашият час")); this.klyuch = klyuch; this.saobshtenie = saobshtenie; }

    @Override
    void pokazhi(boolean parviPat) {
        boolean nova = saobshtenie != null;
        zaredi(() -> prati("moya", "klyuch", klyuch), x -> {
            risuvay(x);
            // Връзката за Google Meet се прави няколко секунди след записването.
            if (nova && x.optBoolean("meet") && Json.s(x, "vrazka").isEmpty() && "potvardena".equals(Json.s(x, "sastoyanie"))) vidim.postDelayed(() -> Mrezha.pusni(() -> prati("moya", "klyuch", klyuch), y -> { if (!a.isDestroyed() && !Json.s(y, "vrazka").isEmpty() && promyana.getChildCount() == 0) pak(y, null); }, g -> {}), 6000);
        });
    }
    private void pak(JSONObject x, String s) { saobshtenie = s; telo.removeAllViews(); risuvay(x); if (s != null) vidim.scrollTo(0, 0); }
    private ZoneId zona() { return Vreme.zona(Json.s(r, "zona")); }

    private void risuvay(JSONObject x) {
        r = x;
        String sast = Json.s(r, "sastoyanie"), vrazka = Json.s(r, "vrazka");
        long nachalo = r.optLong("nachalo");
        boolean minala = r.optBoolean("minala"), aktivna = sast.equals("chaka") || sast.equals("potvardena"), predstoi = aktivna && !minala, mozhe = r.optBoolean("mozhe");
        h1(telo, switch (sast) { case "chaka" -> t("Заявката ви чака потвърждение"); case "potvardena" -> minala ? t("Часът е минал") : t("Часът ви е запазен"); case "otkazana" -> t("Часът е отказан"); case "izpalnena" -> t("Срещата е проведена"); default -> t("Срещата не се състоя"); });
        if (saobshtenie != null) vazhno(telo, saobshtenie);
        LinearLayout k = karta(telo), f = slozhi(k, kolona(), 0);
        fakt(f, t("Резервация"), Json.nm(r, "vidIme"), "№ " + r.optInt("nomer"));
        LinearLayout z = red();
        z.addView(znak(sastoyanie(sast), sast));
        slozhi(f, z, 6);
        fakt(f, t("Кога"), Vreme.koga(nachalo, zona()), Vreme.drug(nachalo, zona()) ? t("В България: %s", Vreme.koga(nachalo, Vreme.BG)) : null);
        fakt(f, t("Как"), Json.nm(r, "nachinIme"), !predstoi ? null : !r.optBoolean("meet") ? Json.nm(r, "kak") : vrazka.isEmpty() ? t("Връзката ще се появи тук и ще я получите по имейл.") : vrazka);
        if (predstoi && !vrazka.isEmpty()) buton(k, t("Влезте в срещата"), Vid.GLAVEN, () -> a.navan(vrazka));
        fakt(f, t("За кого"), Json.s(r, "ime"), String.join("\n", java.util.stream.Stream.of(Json.s(r, "imeyl"), Json.s(r, "telefon")).filter(s -> !s.isEmpty()).toArray(String[]::new)));
        if (!Json.s(r, "belezhka").isEmpty()) fakt(f, t("Бележка"), Json.s(r, "belezhka"), null);
        if (!Json.s(r, "prichina").isEmpty()) fakt(f, t("Причина"), Json.s(r, "prichina"), null);
        if (mozhe) buton(k, t("Преместете за друг час"), Vid.VTORI, this::premesti);
        if (predstoi) buton(k, t("Добавете в календара"), Vid.VTORI, this::vKalendara);
        if (mozhe) buton(k, t("Откажете часа"), Vid.OPASEN, this::otkazhi);
        if (!aktivna) buton(k, t("Запазете друг час"), Vid.GLAVEN, () -> a.otvori(new Zapis(a)));
        if (predstoi) {
            if (mozhe) malko(k, t("Може да го промените до %s.", Vreme.koga(r.optLong("srok"), zona())), 12);
            else { malko(k, t("Срокът за промяна изтече. Ако нещо се случи, пишете ни."), 12); vrazka(k, Sayt.POSHTA, () -> a.navan("mailto:" + Sayt.POSHTA)); }
        }
        promyana = slozhi(telo, kolona(), 0);
        if (predstoi) izvestiyata(telo, "moya/telefon", klyuch, t("Съобщаваме, ако променим часа ви, и ви напомняме за него."));
        if (!Json.s(r, "usloviya").isEmpty()) { k = karta(telo); h2(k, t("Условия")); p(k, Json.s(r, "usloviya")); }
    }
    private void premesti() {
        promyana.removeAllViews();
        LinearLayout k = karta(promyana);
        h2(k, t("Изберете нов час"));
        malko(k, zona().equals(Vreme.BG) ? t("Часовете са по българско време.") : t("Часовете са по %s.", Vreme.ime(zona())));
        Long[] nov = { null };
        LinearLayout mk = slozhi(k, kolona(), 0);
        TextView g = greshka(k), da = buton(k, t("Изберете час"), Vid.GLAVEN, () -> {});
        vklyuchen(da, false);
        Kalendar kal = new Kalendar(a, mk, (ot, kray) -> prati("moya/svobodni", "klyuch", klyuch, "ot", ot.toString(), "do", kray.toString()), ms -> { nov[0] = ms; vklyuchen(da, ms != null); da.setText(ms == null ? t("Изберете час") : t("Преместете за %s", Vreme.kasoKoga(ms, zona()))); });
        katoButon(da, () -> napravi(da, g, () -> prati("moya/premesti", "klyuch", klyuch, "nachalo", nov[0]), x -> pak(x, "chaka".equals(Json.s(x, "sastoyanie")) ? t("Получихме новия час. Ще ви пишем, когато го потвърдим.") : t("Часът е преместен. Изпратихме ви писмо с новия.")), x -> { kazhi(g, x.getMessage()); if (x.e("zaet")) kal.bezIzbor(); }));
        buton(k, t("Оставете стария"), Vid.VTORI, () -> promyana.removeAllViews());
        kal.obnovi(zona(), true);
        kamPromyanata();
    }
    private void otkazhi() {
        promyana.removeAllViews();
        LinearLayout k = karta(promyana);
        h2(k, t("Да откажем ли часа?"));
        EditText e = pole(k, t("Причина (по желание)"), "", DALGO, 300, null);
        TextView g = greshka(k), da = buton(k, t("Да, откажете го"), Vid.OPASEN, () -> {});
        katoButon(da, () -> { String s = st(e); napravi(da, g, () -> prati("moya/otkazhi", "klyuch", klyuch, "prichina", s), x -> pak(x, t("Отказахме часа. Изпратихме ви писмо."))); });
        buton(k, t("Не, оставете го"), Vid.VTORI, () -> promyana.removeAllViews());
        kamPromyanata();
    }
    private void kamPromyanata() { promyana.post(() -> vidim.smoothScrollTo(0, promyana.getTop())); }
    private void vKalendara() {
        a.pusni(new Intent(Intent.ACTION_INSERT, CalendarContract.Events.CONTENT_URI).putExtra(CalendarContract.EXTRA_EVENT_BEGIN_TIME, r.optLong("nachalo")).putExtra(CalendarContract.EXTRA_EVENT_END_TIME, r.optLong("kray"))
            .putExtra(CalendarContract.Events.TITLE, (Ezik.en() ? "BULADMIN: " : "БУЛАДМИН: ") + Json.nm(r, "vidIme")).putExtra(CalendarContract.Events.EVENT_LOCATION, Json.s(r, "vrazka")).putExtra(CalendarContract.Events.DESCRIPTION, Json.nm(r, "nachinIme")));
    }
}
