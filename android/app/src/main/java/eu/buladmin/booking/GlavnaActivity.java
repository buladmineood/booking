package eu.buladmin.booking;

import android.Manifest;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.CalendarContract;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.webkit.CookieManager;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;
import android.window.OnBackInvokedDispatcher;

/** Екраните на booking.buladmin.eu вътре в приложението. Всичко извън booking и id се отваря другаде. */
public class GlavnaActivity extends Activity {
    private WebView ekran;
    private View bezVrazka;
    private String posleden = Sayt.ADRES + "/?app";
    private boolean greshka;

    @Override
    protected void onCreate(Bundle zapazeno) {
        super.onCreate(zapazeno);
        FrameLayout ram = new FrameLayout(this);
        ram.setBackgroundColor(getColor(R.color.navy));
        ekran = new WebView(this);
        ekran.setBackgroundColor(getColor(R.color.fon));
        ram.addView(ekran);
        ram.addView(bezVrazka = bezVrazka());
        setContentView(ram);
        // От Android 15 екранът стига до ръбовете: отдръпваме се от лентите и от клавиатурата.
        if (Build.VERSION.SDK_INT >= 30) ram.setOnApplyWindowInsetsListener((v, i) -> {
            Insets x = i.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
            v.setPadding(x.left, x.top, x.right, x.bottom);
            return WindowInsets.CONSUMED;
        });
        if (Build.VERSION.SDK_INT >= 33) getOnBackInvokedDispatcher().registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::nazad);

        WebSettings n = ekran.getSettings();
        n.setJavaScriptEnabled(true);
        n.setDomStorageEnabled(true);
        n.setAllowFileAccess(false);
        n.setAllowContentAccess(false);
        n.setUserAgentString(n.getUserAgentString() + Sayt.UA);
        CookieManager.getInstance().setCookie(Sayt.ADRES, Sayt.biskvitka(this) + "; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=31536000");
        ekran.setWebChromeClient(new WebChromeClient());
        ekran.setWebViewClient(new Klient());
        if (zapazeno == null || ekran.restoreState(zapazeno) == null) otvori(getIntent());
    }

    @Override
    protected void onNewIntent(Intent i) { super.onNewIntent(i); setIntent(i); if (i.getData() != null) otvori(i); }
    @Override
    protected void onSaveInstanceState(Bundle b) { super.onSaveInstanceState(b); ekran.saveState(b); }
    @Override
    protected void onStart() { super.onStart(); Izvestiya.proveriSega(this); }
    @Override
    protected void onPause() { super.onPause(); CookieManager.getInstance().flush(); }
    @Override
    protected void onDestroy() { ((ViewGroup) ekran.getParent()).removeView(ekran); ekran.destroy(); super.onDestroy(); }
    @Override
    @SuppressWarnings("deprecation") // за Android под 13
    public void onBackPressed() { nazad(); }

    private void nazad() {
        if (bezVrazka.getVisibility() != View.VISIBLE && ekran.canGoBack()) ekran.goBack(); else moveTaskToBack(true);
    }

    /** Друго приложение може да ни подаде всякакъв адрес, затова се отварят само резервация и екранът на екипа. */
    private void otvori(Intent i) {
        Uri u = i.getData();
        if (u != null && "eu.buladmin.booking".equals(u.getScheme()) && "vhod".equals(u.getHost())) {
            String proba = Sayt.pamet(this).getString("proba", null), kod = u.getQueryParameter("kod");
            Sayt.pamet(this).edit().remove("proba").apply();
            if (proba != null && kod != null) zaredi(Uri.parse(Sayt.ADRES + "/api/auth/prilozhenie").buildUpon().appendQueryParameter("kod", kod).appendQueryParameter("proba", proba).build().toString());
            return;
        }
        String pat = u == null ? null : u.getPath();
        boolean nash = u != null && "https".equals(u.getScheme()) && Sayt.BOOKING.equals(u.getAuthority()) && pat != null && (pat.equals("/rezervatsiya/") || pat.equals("/operator/"));
        zaredi(nash ? u.toString() : Sayt.ADRES + "/?app");
    }

    private void zaredi(String adres) { posleden = adres; bezVrazka.setVisibility(View.GONE); ekran.loadUrl(adres); }

    /** Google и Microsoft не пускат вход вътре в приложения. Браузърът влиза и връща код, който важи само с нашата проба. */
    private void vhodVBrauzara(String koy) {
        String proba = Sayt.slucheen();
        Sayt.pamet(this).edit().putString("proba", proba).apply();
        navan(Uri.parse(Sayt.ADRES + "/api/auth/buladmin/start?app=" + Sayt.otpechatak(proba) + "&idp=" + koy));
    }

    private void navan(Uri u) {
        try { startActivity(new Intent(Intent.ACTION_VIEW, u).addCategory(Intent.CATEGORY_BROWSABLE)); }
        catch (ActivityNotFoundException e) { Toast.makeText(this, R.string.nyama_prilozhenie, Toast.LENGTH_LONG).show(); }
    }

    /** Това, което страницата иска от телефона. */
    private void otStranitsata(Uri u) {
        if ("izvestiya".equals(u.getHost())) {
            Izvestiya.pusni(this);
            if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) requestPermissions(new String[] { Manifest.permission.POST_NOTIFICATIONS }, 1);
        } else if ("kalendar".equals(u.getHost())) {
            try {
                startActivity(new Intent(Intent.ACTION_INSERT, CalendarContract.Events.CONTENT_URI)
                    .putExtra(CalendarContract.EXTRA_EVENT_BEGIN_TIME, Long.parseLong(u.getQueryParameter("ot")))
                    .putExtra(CalendarContract.EXTRA_EVENT_END_TIME, Long.parseLong(u.getQueryParameter("do")))
                    .putExtra(CalendarContract.Events.TITLE, u.getQueryParameter("ime"))
                    .putExtra(CalendarContract.Events.EVENT_LOCATION, u.getQueryParameter("kade"))
                    .putExtra(CalendarContract.Events.DESCRIPTION, u.getQueryParameter("opisanie")));
            } catch (ActivityNotFoundException | NumberFormatException e) { Toast.makeText(this, R.string.nyama_prilozhenie, Toast.LENGTH_LONG).show(); }
        }
    }

    @Override
    public void onRequestPermissionsResult(int n, String[] p, int[] r) {
        super.onRequestPermissionsResult(n, p, r);
        if (r.length > 0 && r[0] != PackageManager.PERMISSION_GRANTED) Toast.makeText(this, R.string.izvestiya_spreni, Toast.LENGTH_LONG).show();
    }

    private View bezVrazka() {
        LinearLayout l = new LinearLayout(this);
        l.setOrientation(LinearLayout.VERTICAL);
        l.setGravity(Gravity.CENTER);
        l.setBackgroundColor(getColor(R.color.fon));
        int otstap = (int) (24 * getResources().getDisplayMetrics().density);
        l.setPadding(otstap, otstap, otstap, otstap);
        TextView t = new TextView(this);
        t.setText(R.string.bez_vrazka);
        t.setTextSize(18);
        t.setTextColor(getColor(R.color.navy));
        t.setGravity(Gravity.CENTER);
        t.setPadding(0, 0, 0, otstap);
        Button b = new Button(this);
        b.setText(R.string.pak);
        b.setAllCaps(false);
        b.setTextColor(Color.WHITE);
        b.setBackgroundColor(getColor(R.color.navy));
        b.setPadding(otstap, 0, otstap, 0);
        b.setOnClickListener(v -> zaredi(posleden));
        l.addView(t);
        l.addView(b, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, 2 * otstap));
        l.setVisibility(View.GONE);
        return l;
    }

    private final class Klient extends WebViewClient {
        @Override
        public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest z) {
            Uri u = z.getUrl();
            String kade = u.getAuthority(), pat = String.valueOf(u.getPath());
            String ot = String.valueOf(Uri.parse(String.valueOf(v.getUrl())).getAuthority());
            if ("prilozhenie".equals(u.getScheme())) { if (Sayt.BOOKING.equals(ot)) otStranitsata(u); return true; }
            if ("https".equals(u.getScheme()) && Sayt.ID.equals(kade)) {
                for (String koy : new String[] { "google", "microsoft" }) if (pat.equals("/api/oauth/" + koy + "/nachalo")) { vhodVBrauzara(koy); return true; }
                return false;
            }
            if ("https".equals(u.getScheme()) && Sayt.BOOKING.equals(kade)) {
                // Свързването на Google Meet също минава през Google и иска браузър, в който управителят е влязъл.
                if (pat.equals("/api/google/nachalo")) { navan(Uri.parse(Sayt.ADRES + "/operator/#nastroyki")); return true; }
                return false;
            }
            // Други сайтове, телефони, поща, Meet, WhatsApp и Viber. Само след натискане от човека и без intent: и file:.
            String s = String.valueOf(u.getScheme());
            if (s.equals("https") || s.equals("http") || s.equals("tel") || s.equals("mailto") || s.equals("viber")) navan(u);
            return true;
        }
        @Override
        public void onPageStarted(WebView v, String adres, android.graphics.Bitmap b) { greshka = false; }
        @Override
        public void onReceivedError(WebView v, WebResourceRequest z, WebResourceError e) {
            if (!z.isForMainFrame()) return;
            greshka = true;
            posleden = z.getUrl().getPath() != null && z.getUrl().getPath().startsWith("/api/") ? Sayt.ADRES + "/?app" : z.getUrl().toString();
            bezVrazka.setVisibility(View.VISIBLE);
        }
        @Override
        public void onPageFinished(WebView v, String adres) { if (!greshka) bezVrazka.setVisibility(View.GONE); }
        @Override
        public boolean onRenderProcessGone(WebView v, android.webkit.RenderProcessGoneDetail d) { recreate(); return true; }
    }
}
