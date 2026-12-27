package eu.buladmin.booking;

import org.json.JSONObject;

/** Отказ от сървъра или липса на връзка, с текст за човека. */
final class Greshka extends Exception {
    final int status;
    final JSONObject x;
    Greshka(int status, String tekst, JSONObject x) { super(Ezik.t(tekst)); this.status = status; this.x = x == null ? new JSONObject() : x; }
    Greshka(String tekst) { this(0, tekst, null); }
    /** Същият отказ, но без да се отваря екранът за вход. */
    Greshka bezVhod() { return new Greshka(403, getMessage(), x); }
    boolean e(String ime) { return x.optBoolean(ime); }
}
