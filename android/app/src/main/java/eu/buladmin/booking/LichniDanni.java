package eu.buladmin.booking;

import android.text.Html;
import android.text.method.LinkMovementMethod;
import android.widget.TextView;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;

/** Текстът за личните данни е в самото приложение и се чете и без връзка. */
final class LichniDanni extends Ekran {
    LichniDanni(GlavnaActivity a) { super(a, Ezik.t("Лични данни")); }

    @Override
    void pokazhi(boolean parviPat) {
        if (!parviPat) return;
        try (InputStream s = a.getResources().openRawResource(Ezik.en() ? R.raw.lichni_en : R.raw.lichni_bg)) {
            ByteArrayOutputStream b = new ByteArrayOutputStream();
            byte[] x = new byte[8192];
            for (int n; (n = s.read(x)) > 0;) b.write(x, 0, n);
            TextView v = p(telo, "", 0);
            v.setText(Html.fromHtml(b.toString("UTF-8"), Html.FROM_HTML_MODE_LEGACY));
            v.setLinkTextColor(NAVY);
            v.setMovementMethod(LinkMovementMethod.getInstance());
        } catch (IOException e) { throw new IllegalStateException(e); }
    }
}
