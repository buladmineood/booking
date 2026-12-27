package eu.buladmin.booking;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;

/** Дати и часове в зоната на човека или в българско време. */
final class Vreme {
    static final ZoneId BG = ZoneId.of("Europe/Sofia");
    private Vreme() {}
    static ZoneId zona(String z) { try { return ZoneId.of(z); } catch (Exception e) { return BG; } }
    private static String kato(String vid, java.time.temporal.TemporalAccessor x) { return DateTimeFormatter.ofPattern(vid, Ezik.lokal()).format(x); }
    static LocalDate den(long ms, ZoneId z) { return Instant.ofEpochMilli(ms).atZone(z).toLocalDate(); }
    static LocalDate dnes(ZoneId z) { return LocalDate.now(z); }
    static String chas(long ms, ZoneId z) { return kato("HH:mm", Instant.ofEpochMilli(ms).atZone(z)); }
    /** „вторник, 29 декември 2026, 08:00 ч.“ */
    static String koga(long ms, ZoneId z) { return kato("EEEE, d MMMM yyyy, HH:mm", Instant.ofEpochMilli(ms).atZone(z)) + (Ezik.en() ? "" : " ч."); }
    static String kasoKoga(long ms, ZoneId z) { return kato("d MMM yyyy, HH:mm", Instant.ofEpochMilli(ms).atZone(z)) + (Ezik.en() ? "" : " ч."); }
    static String den(LocalDate d) { return kato("EEEE, d MMMM", d); }
    static String denSGodina(LocalDate d) { return kato("EEEE, d MMMM yyyy", d); }
    static String kasoDen(LocalDate d) { return kato("d MMM yyyy", d); }
    static String mesets(LocalDate d) { return kato("LLLL yyyy", d); }
    static String sedmichen(LocalDate d) { return kato("EEE", d).replace(".", ""); }
    static boolean drug(long ms, ZoneId z) { return !z.getRules().getOffset(Instant.ofEpochMilli(ms)).equals(BG.getRules().getOffset(Instant.ofEpochMilli(ms))); }
    static String ime(ZoneId z) { return z.getId().replace('_', ' ').replace("/", ", "); }
}
