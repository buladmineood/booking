package eu.buladmin.booking;

import android.Manifest;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.view.inputmethod.InputMethodManager;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;
import android.window.OnBackInvokedDispatcher;
import java.util.ArrayList;
import java.util.List;
import java.util.function.Supplier;
import org.json.JSONObject;

/** Приложението: горна лента, екран и долно меню. Клиентът и екипът имат различно меню. */
public class GlavnaActivity extends Activity {
    private record Razdel(int ikona, String ime, Supplier<Ekran> ekran) {}

    private Gradivo g;
    private FrameLayout myasto;
    private LinearLayout menyu;
    private TextView zaglavie;
    private ImageView nazad;
    private final List<Ekran> put = new ArrayList<>();
    private List<Razdel> razdeli = List.of();
    private int razdel;
    /** Влезлият човек: { ime, imeyl, ekip } или null. */
    JSONObject az;
    int chakat;

    @Override
    protected void attachBaseContext(Context c) { super.attachBaseContext(Ezik.sreda(c)); }

    @Override
    protected void onCreate(Bundle zapazeno) {
        super.onCreate(zapazeno);
        g = new Gradivo(this);
        LinearLayout ram = g.kolona();
        ram.setBackgroundColor(Gradivo.NAVY);
        // От Android 15 екранът стига до ръбовете: отдръпваме се от лентите и от клавиатурата.
        if (Build.VERSION.SDK_INT >= 30) ram.setOnApplyWindowInsetsListener((v, i) -> {
            Insets x = i.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
            v.setPadding(x.left, x.top, x.right, x.bottom);
            boolean klaviatura = i.isVisible(WindowInsets.Type.ime());
            v.post(() -> menyu.setVisibility(klaviatura || razdeli.isEmpty() ? View.GONE : View.VISIBLE));
            return WindowInsets.CONSUMED;
        });
        ram.addView(gore(), new LinearLayout.LayoutParams(Gradivo.CYAL, g.dp(60)));
        myasto = new FrameLayout(this);
        myasto.setBackgroundColor(Gradivo.FON);
        ram.addView(myasto, new LinearLayout.LayoutParams(Gradivo.CYAL, 0, 1));
        menyu = g.red();
        menyu.setBackgroundColor(Color.WHITE);
        menyu.setVisibility(View.GONE);
        ram.addView(menyu, new LinearLayout.LayoutParams(Gradivo.CYAL, g.dp(66)));
        setContentView(ram);
        if (Build.VERSION.SDK_INT >= 33) getOnBackInvokedDispatcher().registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::nazad);
        Intent i = zapazeno == null ? getIntent() : null;
        zapochni(() -> { if (i != null) otvoriOt(i); });
    }
    private View gore() {
        LinearLayout l = g.red();
        l.setPadding(g.dp(8), 0, g.dp(16), 0);
        FrameLayout f = new FrameLayout(this);
        nazad = g.ikona(R.drawable.i_nazad, Color.WHITE);
        nazad.setPadding(g.dp(12), g.dp(12), g.dp(12), g.dp(12));
        nazad.setContentDescription(Ezik.t("Назад"));
        Gradivo.katoButon(nazad, this::nazad);
        f.addView(nazad);
        l.addView(f, new LinearLayout.LayoutParams(g.dp(48), g.dp(48)));
        zaglavie = g.tekst("", 19, Color.WHITE, getResources().getFont(R.font.onest_semibold));
        zaglavie.setMaxLines(1);
        zaglavie.setEllipsize(android.text.TextUtils.TruncateAt.END);
        l.addView(zaglavie, new LinearLayout.LayoutParams(0, Gradivo.KOLKOTO, 1));
        return l;
    }

    // ---- начало и влизане
    /** Пита кой е влязъл и показва неговото меню. */
    void zapochni(Runnable sled) {
        Context c = getApplicationContext();
        razdeli = List.of();
        menyu.setVisibility(View.GONE);
        put.clear();
        dobavi(new Ekran(this, "БулАдмин Booking") {
            @Override void pokazhi(boolean parviPat) {
                if (parviPat) zaredi(() -> koy(c), x -> { az = x; napraviMenyu(); izberi(0); if (sled != null) sled.run(); });
            }
        });
    }
    private static JSONObject koy(Context c) throws Greshka {
        String predi = Mrezha.biskvitka(c, Sayt.ADRES, Mrezha.SESIYA);
        JSONObject x = Mrezha.vzemi(c, "nachalo").optJSONObject("az");
        return x == null && Mrezha.podnovi(c, predi) ? Mrezha.vzemi(c, "nachalo").optJSONObject("az") : x;
    }
    boolean ekip() { return az != null && az.optBoolean("ekip"); }
    /** След вход: екипът отива в календара си, клиентът се връща там, откъдето е тръгнал. */
    void vlyazal() {
        Context c = getApplicationContext();
        Mrezha.pusni(() -> koy(c), x -> {
            if (isDestroyed()) return;
            az = x;
            if (ekip() || put.size() < 2) { zapochni(null); return; }
            put.removeIf(e -> e instanceof Vhod);
            if (put.isEmpty()) zapochni(null); else pokazhi(false);
        }, z -> { if (!isDestroyed()) zapochni(null); });
    }
    void izlez() {
        Context c = getApplicationContext();
        Mrezha.pusni(() -> { Vlizane.izlez(c); return true; }, x -> { if (!isDestroyed()) zapochni(null); }, z -> {});
    }
    /** Когато данните искат вход или код, отваря нужния екран. */
    boolean iskaVhod(Greshka x) {
        if (x.status != 401) return false;
        if (x.e("kod")) { if (!(gorniyat() instanceof EkipKod)) otvori(new EkipKod(this)); }
        else { az = null; Mrezha.bezSesiya(getApplicationContext()); if (!(gorniyat() instanceof Vhod)) otvori(new Vhod(this)); }
        return true;
    }

    // ---- менюто
    private void napraviMenyu() {
        razdeli = ekip() ? List.of(new Razdel(R.drawable.i_kalendar, Ezik.t("Календар"), () -> new EkipKalendar(this)), new Razdel(R.drawable.i_chasovnik, Ezik.t("Чакат"), () -> new EkipSpisak(this, true)), new Razdel(R.drawable.i_tarsene, Ezik.t("Търсене"), () -> new EkipSpisak(this, false)), new Razdel(R.drawable.i_menyu, Ezik.t("Още"), () -> new Oshte(this)))
            : List.of(new Razdel(R.drawable.i_kalendar, Ezik.t("Запазване"), () -> new Zapis(this)), new Razdel(R.drawable.i_spisak, Ezik.t("Моите часове"), () -> new Moite(this)), new Razdel(R.drawable.i_chovek, Ezik.t("Профил"), () -> new Oshte(this)));
        menyu.setVisibility(View.VISIBLE);
        risuvayMenyu();
    }
    void risuvayMenyu() {
        menyu.removeAllViews();
        for (int i = 0; i < razdeli.size(); i++) {
            Razdel r = razdeli.get(i);
            boolean tuk = i == razdel;
            int n = i, cvyat = tuk ? Gradivo.NAVY : Gradivo.SIVO;
            LinearLayout l = g.kolona();
            l.setGravity(Gravity.CENTER);
            l.addView(g.ikona(r.ikona, cvyat), new LinearLayout.LayoutParams(g.dp(24), g.dp(24)));
            boolean broy = ekip() && i == 1 && chakat > 0;
            TextView t = g.tekst(broy ? r.ime + " (" + chakat + ")" : r.ime, 12.5f, cvyat, getResources().getFont(tuk ? R.font.onest_bold : R.font.onest_regular));
            t.setMaxLines(1);
            l.addView(t, g.mestya(Gradivo.KOLKOTO, Gradivo.KOLKOTO, 3));
            l.setBackground(g.natiska(g.forma(tuk ? Gradivo.PYASAK : Color.WHITE, 0, 0)));
            l.setSelected(tuk);
            Gradivo.katoButon(l, () -> izberi(n));
            menyu.addView(l, new LinearLayout.LayoutParams(0, Gradivo.CYAL, 1));
        }
    }
    void izberi(int i) {
        razdel = i;
        put.clear();
        risuvayMenyu();
        dobavi(razdeli.get(i).ekran.get());
    }

    // ---- екраните един върху друг
    private Ekran gorniyat() { return put.isEmpty() ? null : put.get(put.size() - 1); }
    void otvori(Ekran e) { dobavi(e); }
    private void dobavi(Ekran e) { put.add(e); pokazhi(true); }
    private void pokazhi(boolean parviPat) {
        Ekran e = gorniyat();
        skriyKlaviaturata();
        myasto.removeAllViews();
        myasto.addView(e.vidim);
        zaglavie.setText(e.ime);
        boolean dolu = put.size() > 1;
        nazad.setVisibility(dolu ? View.VISIBLE : View.GONE);
        ((View) nazad.getParent()).setLayoutParams(new LinearLayout.LayoutParams(g.dp(dolu ? 48 : 10), g.dp(48)));
        e.pokazhi(parviPat);
    }
    void nazad() {
        if (put.size() > 1) { put.remove(put.size() - 1); pokazhi(false); }
        else if (razdel != 0 && !razdeli.isEmpty()) izberi(0);
        else moveTaskToBack(true);
    }
    /** Заменя горния екран, за да не се връща човек в изпратена форма. */
    void zameni(Ekran e) { if (!put.isEmpty()) put.remove(put.size() - 1); dobavi(e); }

    // ---- отвън: писмо, известие и връщане от браузъра
    @Override
    protected void onNewIntent(Intent i) { super.onNewIntent(i); setIntent(i); if (i.getData() != null) { if (razdeli.isEmpty()) zapochni(() -> otvoriOt(i)); else otvoriOt(i); } }
    /** Друго приложение може да подаде всякакъв адрес, затова се приемат само тези три вида. */
    private void otvoriOt(Intent i) {
        Uri u = i.getData();
        if (u == null) return;
        String kray = String.valueOf(u.getFragment());
        if ("eu.buladmin.booking".equals(u.getScheme()) && "vhod".equals(u.getHost())) {
            Context c = getApplicationContext();
            String kod = u.getQueryParameter("kod");
            Mrezha.pusni(() -> { Vlizane.otBrauzara(c, kod); return true; }, x -> vlyazal(), x -> kazhi(x.getMessage()));
        } else if (Sayt.nash(u) && "/rezervatsiya/".equals(u.getPath()) && kray.matches("[\\w.-]{20,200}")) otvori(new Rezervatsiya(this, kray, null));
        else if (Sayt.nash(u) && "/operator/".equals(u.getPath()) && kray.matches("r=[0-9a-f]{32}") && ekip()) otvori(new EkipRezervatsiya(this, kray.substring(2), null));
    }
    void navan(Uri u) {
        try { startActivity(new Intent(Intent.ACTION_VIEW, u).addCategory(Intent.CATEGORY_BROWSABLE)); } catch (ActivityNotFoundException e) { kazhi(Ezik.t("Няма приложение, което да го отвори.")); }
    }
    void navan(String u) { navan(Uri.parse(u)); }
    void pusni(Intent i) { try { startActivity(i); } catch (ActivityNotFoundException e) { kazhi(Ezik.t("Няма приложение, което да го отвори.")); } }
    void kazhi(String s) { Toast.makeText(this, s, Toast.LENGTH_LONG).show(); }

    // ---- телефонът
    void iskaIzvestiya() {
        Izvestiya.pusni(this);
        if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) requestPermissions(new String[] { Manifest.permission.POST_NOTIFICATIONS }, 1);
    }
    @Override
    public void onRequestPermissionsResult(int n, String[] p, int[] r) {
        super.onRequestPermissionsResult(n, p, r);
        if (r.length > 0 && r[0] != PackageManager.PERMISSION_GRANTED) kazhi(Ezik.t("Разрешете известията от настройките на телефона."));
    }
    void skriyKlaviaturata() {
        View v = getCurrentFocus();
        if (v != null) { getSystemService(InputMethodManager.class).hideSoftInputFromWindow(v.getWindowToken(), 0); v.clearFocus(); }
    }
    @Override
    protected void onStart() { super.onStart(); Izvestiya.proveriSega(this); }
    @Override
    @SuppressWarnings("deprecation") // за Android под 13
    public void onBackPressed() { nazad(); }
}
