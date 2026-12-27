package eu.buladmin.booking;

import java.util.ArrayList;
import java.util.Collection;
import java.util.List;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** Дребни помощници за данните от сървъра. */
final class Json {
    private Json() {}
    static JSONObject ot(Object... x) {
        JSONObject o = new JSONObject();
        try { for (int i = 0; i < x.length; i += 2) o.put((String) x[i], x[i + 1] instanceof Collection<?> k ? new JSONArray(k) : x[i + 1]); } catch (JSONException e) { throw new IllegalArgumentException(e); }
        return o;
    }
    static List<JSONObject> obekti(JSONArray a) {
        List<JSONObject> r = new ArrayList<>();
        for (int i = 0; a != null && i < a.length(); i++) if (a.optJSONObject(i) != null) r.add(a.optJSONObject(i));
        return r;
    }
    static List<String> tekstove(JSONArray a) {
        List<String> r = new ArrayList<>();
        for (int i = 0; a != null && i < a.length(); i++) r.add(a.optString(i));
        return r;
    }
    /** Празният низ и липсващото са едно и също; null от сървъра не става „null“. */
    static String s(JSONObject o, String k) { return o == null || o.isNull(k) ? "" : o.optString(k); }
    /** Текст, който екипът въвежда на два езика. Без превод се показва българският. */
    static String nm(JSONObject o, String k) { String en = Ezik.en() ? s(o, k + "En") : ""; return en.isEmpty() ? s(o, k) : en; }
}
