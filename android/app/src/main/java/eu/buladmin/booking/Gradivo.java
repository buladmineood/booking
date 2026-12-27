package eu.buladmin.booking;

import android.app.AlertDialog;
import android.app.DatePickerDialog;
import android.app.TimePickerDialog;
import android.content.res.ColorStateList;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.Drawable;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.RippleDrawable;
import android.os.Build;
import android.text.Editable;
import android.text.InputFilter;
import android.text.InputType;
import android.text.TextWatcher;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.ArrayAdapter;
import android.widget.CheckBox;
import android.widget.EditText;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ListView;
import android.widget.TextView;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Consumer;

/** Частите, от които се правят екраните: цветовете, шрифтът и полетата на БУЛАДМИН. */
class Gradivo {
    static final int NAVY = 0xFF10294C, ZLATO = 0xFFE0B65E, FON = 0xFFFBFAF7, PYASAK = 0xFFF3EFE6, SIVO = 0xFF4A5A73, LINIYA = 0xFFDCD7CB, RAMKA = 0xFF85806F, ZLE = 0xFFA32A20, ZLE_FON = 0xFFFAE6E3, OK = 0xFF1F6B45, OK_FON = 0xFFE3F1E9;
    enum Vid { GLAVEN, VTORI, OPASEN }

    final GlavnaActivity a;
    private static Typeface obiknoven, polucheren, cheren;

    Gradivo(GlavnaActivity a) {
        this.a = a;
        if (obiknoven == null) { obiknoven = a.getResources().getFont(R.font.onest_regular); polucheren = a.getResources().getFont(R.font.onest_semibold); cheren = a.getResources().getFont(R.font.onest_bold); }
    }

    int dp(float x) { return Math.round(x * a.getResources().getDisplayMetrics().density); }
    static String t(String bg, Object... x) { return Ezik.t(bg, x); }

    // ---- подредба
    static final int CYAL = ViewGroup.LayoutParams.MATCH_PARENT, KOLKOTO = ViewGroup.LayoutParams.WRAP_CONTENT;
    LinearLayout.LayoutParams mestya(int sh, int v, int gore) { LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(sh, v); p.topMargin = dp(gore); return p; }
    LinearLayout kolona() { LinearLayout l = new LinearLayout(a); l.setOrientation(LinearLayout.VERTICAL); return l; }
    LinearLayout red() { LinearLayout l = new LinearLayout(a); l.setGravity(Gravity.CENTER_VERTICAL); return l; }
    <V extends View> V slozhi(ViewGroup kade, V v, int gore) { kade.addView(v, mestya(CYAL, KOLKOTO, gore)); return v; }
    GradientDrawable forma(int fon, int ramka, float radius) {
        GradientDrawable g = new GradientDrawable();
        g.setColor(fon);
        g.setCornerRadius(dp(radius));
        if (ramka != 0) g.setStroke(dp(1), ramka);
        return g;
    }
    Drawable natiska(Drawable d) { return new RippleDrawable(ColorStateList.valueOf(0x33808080), d, null); }
    LinearLayout karta(ViewGroup kade) {
        LinearLayout l = kolona();
        l.setBackground(forma(Color.WHITE, LINIYA, 12));
        l.setPadding(dp(18), dp(18), dp(18), dp(18));
        return slozhi(kade, l, 16);
    }

    // ---- текст
    TextView tekst(String s, float razmer, int cvyat, Typeface shrift) {
        TextView v = new TextView(a);
        v.setText(s);
        v.setTextSize(razmer);
        v.setTextColor(cvyat);
        v.setTypeface(shrift);
        v.setLineSpacing(0, 1.15f);
        return v;
    }
    TextView p(ViewGroup kade, String s, int gore) { return slozhi(kade, tekst(s, 16, NAVY, obiknoven), gore); }
    TextView p(ViewGroup kade, String s) { return p(kade, s, 8); }
    TextView malko(ViewGroup kade, String s, int gore) { return slozhi(kade, tekst(s, 14.5f, SIVO, obiknoven), gore); }
    TextView malko(ViewGroup kade, String s) { return malko(kade, s, 4); }
    TextView silno(ViewGroup kade, String s, int gore) { return slozhi(kade, tekst(s, 16, NAVY, polucheren), gore); }
    TextView h1(ViewGroup kade, String s) { return zaglavie(kade, s, 26, 4); }
    TextView h2(ViewGroup kade, String s) { return zaglavie(kade, s, 19, 0); }
    private TextView zaglavie(ViewGroup kade, String s, float razmer, int gore) {
        TextView v = tekst(s, razmer, NAVY, cheren);
        if (Build.VERSION.SDK_INT >= 28) v.setAccessibilityHeading(true);
        return slozhi(kade, v, gore);
    }
    TextView vazhno(ViewGroup kade, String s) {
        TextView v = tekst(s, 16, NAVY, obiknoven);
        v.setBackground(forma(PYASAK, 0, 8));
        v.setPadding(dp(14), dp(12), dp(14), dp(12));
        return slozhi(kade, v, 12);
    }
    /** Празна, докато няма какво да каже. */
    TextView greshka(ViewGroup kade) {
        TextView v = tekst("", 16, ZLE, obiknoven);
        v.setVisibility(View.GONE);
        v.setAccessibilityLiveRegion(View.ACCESSIBILITY_LIVE_REGION_POLITE);
        return slozhi(kade, v, 12);
    }
    static void kazhi(TextView v, String s) { v.setText(s); v.setVisibility(s.isEmpty() ? View.GONE : View.VISIBLE); }
    /** Ред „етикет: стойност“ с дребно пояснение отдолу. */
    LinearLayout fakt(ViewGroup kade, String etiket, String stoynost, String drebno) {
        LinearLayout l = kolona();
        if (((LinearLayout) kade).getChildCount() > 0) { View c = new View(a); c.setBackgroundColor(LINIYA); l.addView(c, new LinearLayout.LayoutParams(CYAL, dp(1))); }
        malko(l, etiket, 10);
        silno(l, stoynost, 1).setTextIsSelectable(true);
        if (drebno != null && !drebno.isEmpty()) malko(l, drebno, 2);
        return slozhi(kade, l, 10);
    }
    TextView znak(String s, String sastoyanie) {
        int cvyat = sastoyanie.equals("potvardena") || sastoyanie.equals("izpalnena") ? OK : sastoyanie.equals("otkazana") || sastoyanie.equals("neyavil") ? ZLE : 0xFF80590F;
        TextView v = tekst(s, 13, cvyat, polucheren);
        v.setBackground(forma(cvyat == OK ? OK_FON : cvyat == ZLE ? ZLE_FON : PYASAK, 0, 6));
        v.setPadding(dp(8), dp(3), dp(8), dp(3));
        return v;
    }
    static String sastoyanie(String s) {
        return switch (s) { case "chaka" -> t("Чака потвърждение"); case "potvardena" -> t("Потвърдена"); case "otkazana" -> t("Отказана"); case "izpalnena" -> t("Проведена"); case "neyavil" -> t("Не се яви"); default -> s; };
    }

    // ---- бутони
    TextView buton(ViewGroup kade, String s, Vid vid, Runnable r) {
        TextView v = tekst(s, 16, vid == Vid.GLAVEN ? Color.WHITE : vid == Vid.OPASEN ? ZLE : NAVY, polucheren);
        v.setGravity(Gravity.CENTER);
        v.setMinHeight(dp(50));
        v.setPadding(dp(18), dp(12), dp(18), dp(12));
        v.setBackground(natiska(forma(vid == Vid.GLAVEN ? NAVY : Color.WHITE, vid == Vid.GLAVEN ? NAVY : vid == Vid.OPASEN ? ZLE : NAVY, 8)));
        katoButon(v, r);
        return slozhi(kade, v, 12);
    }
    TextView vrazka(ViewGroup kade, String s, Runnable r) {
        TextView v = tekst(s, 16, NAVY, obiknoven);
        v.setPaintFlags(v.getPaintFlags() | android.graphics.Paint.UNDERLINE_TEXT_FLAG);
        v.setMinHeight(dp(44));
        v.setGravity(Gravity.CENTER_VERTICAL);
        katoButon(v, r);
        kade.addView(v, mestya(KOLKOTO, KOLKOTO, 4));
        return v;
    }
    static void katoButon(View v, Runnable r) {
        v.setOnClickListener(x -> r.run());
        v.setAccessibilityDelegate(new View.AccessibilityDelegate() {
            @Override
            public void onInitializeAccessibilityNodeInfo(View w, android.view.accessibility.AccessibilityNodeInfo i) { super.onInitializeAccessibilityNodeInfo(w, i); i.setClassName("android.widget.Button"); }
        });
    }
    static void vklyuchen(View v, boolean x) { v.setEnabled(x); v.setAlpha(x ? 1 : 0.5f); }
    ImageView ikona(int koya, int cvyat) { ImageView i = new ImageView(a); i.setImageResource(koya); i.setColorFilter(cvyat); return i; }

    // ---- полета
    private void etiket(ViewGroup kade, String s, View za) {
        TextView v = silno(kade, s, 14);
        v.setId(View.generateViewId());
        if (za.getId() == View.NO_ID) za.setId(View.generateViewId());
        v.setLabelFor(za.getId());
    }
    private void ramka(View v, boolean zle) { v.setBackground(forma(Color.WHITE, zle ? ZLE : RAMKA, 8)); }
    EditText pole(ViewGroup kade, String etiket, String stoynost, int vid, int nay, String pod) {
        EditText e = new EditText(a);
        etiket(kade, etiket, e);
        e.setInputType(vid);
        boolean golyamo = (vid & InputType.TYPE_TEXT_FLAG_MULTI_LINE) != 0;
        if (golyamo) { e.setMinLines(3); e.setGravity(Gravity.TOP); }
        e.setFilters(new InputFilter[] { new InputFilter.LengthFilter(nay) });
        e.setTypeface(obiknoven);
        e.setTextSize(16);
        e.setTextColor(NAVY);
        e.setMinHeight(dp(50));
        e.setPadding(dp(14), dp(12), dp(14), dp(12));
        e.setText(stoynost);
        ramka(e, false);
        e.addTextChangedListener(new TextWatcher() {
            public void beforeTextChanged(CharSequence s, int x, int y, int z) {}
            public void onTextChanged(CharSequence s, int x, int y, int z) { ramka(e, false); }
            public void afterTextChanged(Editable s) {}
        });
        slozhi(kade, e, 6);
        if (pod != null) malko(kade, pod);
        return e;
    }
    void zleVPole(EditText e) { ramka(e, true); e.requestFocus(); }
    static String st(EditText e) { return e.getText().toString().trim(); }
    static final int IME = InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_PERSON_NAME | InputType.TYPE_TEXT_FLAG_CAP_WORDS, IMEYL = InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_EMAIL_ADDRESS, TELEFON = InputType.TYPE_CLASS_PHONE,
        TEKST = InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_CAP_SENTENCES, DALGO = TEKST | InputType.TYPE_TEXT_FLAG_MULTI_LINE, CHISLO = InputType.TYPE_CLASS_NUMBER, PAROLA = InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_PASSWORD, ADRES = InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_URI;

    CheckBox otmetka(ViewGroup kade, String s, boolean da) {
        CheckBox c = new CheckBox(a);
        c.setText(s);
        c.setChecked(da);
        c.setTypeface(obiknoven);
        c.setTextSize(16);
        c.setTextColor(NAVY);
        c.setMinHeight(dp(46));
        c.setPadding(dp(8), dp(6), 0, dp(6));
        c.setButtonTintList(ColorStateList.valueOf(NAVY));
        return slozhi(kade, c, 4);
    }
    /** Поле, което отваря списък или избор на дата. */
    TextView izbiralo(ViewGroup kade, String etiket, String stoynost, Consumer<TextView> natisnato) {
        TextView v = tekst(stoynost, 16, NAVY, obiknoven);
        if (etiket != null) etiket(kade, etiket, v);
        v.setMinHeight(dp(50));
        v.setGravity(Gravity.CENTER_VERTICAL);
        v.setPadding(dp(14), dp(12), dp(14), dp(12));
        v.setBackground(natiska(forma(Color.WHITE, RAMKA, 8)));
        katoButon(v, () -> natisnato.accept(v));
        return slozhi(kade, v, 6);
    }
    final class Spisak {
        final List<String> imena; int izbran; final TextView pole;
        Spisak(ViewGroup kade, String etiket, List<String> imena, int izbran, Runnable sled) {
            this.imena = imena; this.izbran = izbran;
            pole = izbiralo(kade, etiket, imena.isEmpty() ? "" : imena.get(izbran), v -> new AlertDialog.Builder(a).setTitle(etiket).setSingleChoiceItems(imena.toArray(new String[0]), this.izbran, (d, i) -> {
                this.izbran = i; pole().setText(imena.get(i)); d.dismiss(); if (sled != null) sled.run();
            }).show());
        }
        private TextView pole() { return pole; }
    }
    /** Дълъг списък с търсене, за часовите зони. */
    void tarsiVSpisak(String zaglavie, List<String> imena, Consumer<Integer> izbran) {
        LinearLayout l = kolona();
        l.setPadding(dp(20), dp(8), dp(20), 0);
        EditText q = pole(l, t("Търсене"), "", InputType.TYPE_CLASS_TEXT, 40, null);
        ListView s = new ListView(a);
        ArrayAdapter<String> x = new ArrayAdapter<>(a, android.R.layout.simple_list_item_1, new ArrayList<>(imena));
        s.setAdapter(x);
        l.addView(s, new LinearLayout.LayoutParams(CYAL, dp(340)));
        AlertDialog d = new AlertDialog.Builder(a).setTitle(zaglavie).setView(l).setNegativeButton(t("Затворете"), null).show();
        q.addTextChangedListener(new TextWatcher() {
            public void beforeTextChanged(CharSequence c, int i, int j, int k) {}
            public void onTextChanged(CharSequence c, int i, int j, int k) {}
            public void afterTextChanged(Editable e) { String t = e.toString().toLowerCase(); x.clear(); for (String y : imena) if (y.toLowerCase().contains(t)) x.add(y); }
        });
        s.setOnItemClickListener((p, v, i, id) -> { d.dismiss(); izbran.accept(imena.indexOf(x.getItem(i))); });
    }
    final class Data {
        LocalDate den; final TextView pole;
        Data(ViewGroup kade, String etiket, LocalDate den, boolean mozheBez) {
            this.den = den;
            pole = izbiralo(kade, etiket, ime(), v -> {
                LocalDate x = this.den != null ? this.den : Vreme.dnes(Vreme.BG);
                DatePickerDialog d = new DatePickerDialog(a, (w, g, m, y) -> zaday(LocalDate.of(g, m + 1, y)), x.getYear(), x.getMonthValue() - 1, x.getDayOfMonth());
                d.getDatePicker().setMinDate(Vreme.dnes(Vreme.BG).atTime(12, 0).toInstant(ZoneOffset.UTC).toEpochMilli() - 43_200_000L);
                if (mozheBez) d.setButton(DatePickerDialog.BUTTON_NEUTRAL, t("Без дата"), (w, i) -> zaday(null));
                d.show();
            });
        }
        private String ime() { return den == null ? t("Изберете ден") : Vreme.denSGodina(den); }
        private void zaday(LocalDate d) { den = d; pole.setText(ime()); }
    }
    final class Chas {
        String chas; final TextView pole;
        Chas(ViewGroup kade, String etiket, String chas) {
            this.chas = chas;
            pole = izbiralo(kade, etiket, ime(), v -> izberiChas(this.chas, c -> { this.chas = c; v.setText(ime()); }));
        }
        private String ime() { return chas == null ? t("Изберете час") : chas; }
    }
    void izberiChas(String sega, Consumer<String> izbran) {
        LocalTime x = sega == null ? LocalTime.of(9, 0) : LocalTime.parse(sega.equals("24:00") ? "23:59" : sega);
        new TimePickerDialog(a, (w, ch, m) -> izbran.accept(String.format(java.util.Locale.ROOT, "%02d:%02d", ch, m)), x.getHour(), x.getMinute(), true).show();
    }

    /** Избор от няколко карти, една от които е избрана. */
    final class Izbor {
        private final Map<String, LinearLayout> karti = new LinkedHashMap<>();
        private final LinearLayout kade; private final Runnable sled;
        String izbran;
        Izbor(ViewGroup kade, Runnable sled) { this.kade = slozhi(kade, kolona(), 0); this.sled = sled; }
        void izchisti() { kade.removeAllViews(); karti.clear(); }
        void dobavi(String klyuch, String ime, String opisanie) {
            LinearLayout k = kolona();
            k.setPadding(dp(16), dp(13), dp(16), dp(13));
            TextView i = silno(k, ime, 0);
            i.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_NO);
            if (!opisanie.isEmpty()) malko(k, opisanie).setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_NO);
            k.setContentDescription(opisanie.isEmpty() ? ime : ime + ". " + opisanie);
            katoButon(k, () -> { if (klyuch.equals(izbran)) return; izberi(klyuch); sled.run(); });
            karti.put(klyuch, k);
            slozhi(kade, k, 10);
        }
        void izberi(String klyuch) {
            izbran = klyuch;
            karti.forEach((x, k) -> {
                boolean da = x.equals(klyuch);
                GradientDrawable f = forma(da ? PYASAK : Color.WHITE, 0, 8);
                f.setStroke(dp(da ? 2 : 1), da ? NAVY : RAMKA);
                k.setBackground(natiska(f));
                k.setSelected(da);
            });
        }
    }
    void pitay(String zaglavie, String tekst, String da, Runnable r) {
        new AlertDialog.Builder(a).setTitle(zaglavie).setMessage(tekst).setPositiveButton(da, (d, i) -> r.run()).setNegativeButton(t("Не"), null).show();
    }
}
