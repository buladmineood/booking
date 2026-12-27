import com.android.apksig.ApkSigner;
import com.android.apksig.ApkVerifier;
import java.io.*;
import java.nio.file.*;
import java.security.*;
import java.security.cert.X509Certificate;
import java.util.List;

/** Подписва APK и проверява резултата. Пуска се от podpishi.mjs. */
public class Podpis {
    public static void main(String[] a) throws Exception {
        char[] parola = Files.readString(Path.of(a[3])).trim().toCharArray();
        KeyStore k = KeyStore.getInstance("PKCS12");
        try (InputStream v = new FileInputStream(a[2])) { k.load(v, parola); }
        var s = new ApkSigner.SignerConfig.Builder("CERT", (PrivateKey) k.getKey(a[4], parola), List.of((X509Certificate) k.getCertificate(a[4]))).build();
        File gotov = new File(a[1]);
        new ApkSigner.Builder(List.of(s)).setInputApk(new File(a[0])).setOutputApk(gotov).setV1SigningEnabled(false).setV2SigningEnabled(true).setV3SigningEnabled(true).build().sign();
        var r = new ApkVerifier.Builder(gotov).build().verify();
        if (!r.isVerified()) { gotov.delete(); throw new IllegalStateException("Подписът не е верен: " + r.getErrors()); }
        System.out.println("Подписан и проверен, " + gotov.length() / 1024 + " KB");
    }
}
