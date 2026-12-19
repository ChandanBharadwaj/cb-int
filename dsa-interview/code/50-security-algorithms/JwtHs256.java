import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.*;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;

/**
 * FOR LEARNING ONLY. A minimal HS256 JWT signer and a verifier that makes the checks libraries make.
 * In Spring use spring-boot-starter-oauth2-resource-server (Nimbus) and configure issuer, audience, algorithm.
 * The verifier PINS the algorithm: it never lets the token's header choose how it is checked.
 */
public class JwtHs256 {
    static final Base64.Encoder B64 = Base64.getUrlEncoder().withoutPadding();
    static final Base64.Decoder D64 = Base64.getUrlDecoder();

    static byte[] hmac(byte[] key, String data) throws Exception {
        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec(key, "HmacSHA256"));
        return mac.doFinal(data.getBytes(StandardCharsets.US_ASCII));
    }

    static String b64(String json) { return B64.encodeToString(json.getBytes(StandardCharsets.UTF_8)); }

    static String sign(String headerJson, String claimsJson, byte[] key) throws Exception {
        String input = b64(headerJson) + "." + b64(claimsJson);
        return input + "." + B64.encodeToString(hmac(key, input));
    }

    /** Returns "ok" or the reason the token is rejected. */
    static String verify(String jwt, byte[] key, String issuer, String audience, long nowSec) throws Exception {
        if (key.length < 32) return "key shorter than 256 bits";          // HS256 needs a 256-bit secret
        String[] p = jwt.split("\\.", -1);
        if (p.length != 3) return "not three parts";
        Map<String, Object> header = parse(new String(D64.decode(p[0]), StandardCharsets.UTF_8));
        if (!"HS256".equals(header.get("alg"))) return "alg not allowed: " + header.get("alg"); // pinned
        byte[] want = hmac(key, p[0] + "." + p[1]);
        if (!MessageDigest.isEqual(want, D64.decode(p[2]))) return "bad signature";            // constant time
        Map<String, Object> c = parse(new String(D64.decode(p[1]), StandardCharsets.UTF_8));  // only now trust it
        long skew = 60;                                                    // seconds of clock tolerance
        if (!(c.get("exp") instanceof Long exp)) return "no exp";
        if (nowSec > exp + skew) return "expired";
        if (c.get("nbf") instanceof Long nbf && nowSec + skew < nbf) return "not yet valid";
        if (!issuer.equals(c.get("iss"))) return "wrong issuer";
        Object aud = c.get("aud");
        boolean audOk = audience.equals(aud) || (aud instanceof List<?> l && l.contains(audience));
        if (!audOk) return "wrong audience";
        return "ok";
    }

    /** A tiny parser for flat JSON objects: strings, integers, booleans, arrays of strings. */
    static Map<String, Object> parse(String s) {
        Map<String, Object> m = new LinkedHashMap<>();
        int[] i = {0};
        expect(s, i, '{');
        while (peek(s, i) != '}') {
            String k = str(s, i);
            expect(s, i, ':');
            char ch = peek(s, i);
            Object v;
            if (ch == '"') v = str(s, i);
            else if (ch == '[') {
                List<String> l = new ArrayList<>(); i[0]++;
                while (peek(s, i) != ']') { l.add(str(s, i)); if (peek(s, i) == ',') i[0]++; }
                i[0]++; v = l;
            } else {
                int st = i[0];
                while (i[0] < s.length() && ",}".indexOf(s.charAt(i[0])) < 0) i[0]++;
                String t = s.substring(st, i[0]).trim();
                v = t.equals("true") || t.equals("false") ? (Object) Boolean.valueOf(t) : (Object) Long.valueOf(t);
            }
            m.put(k, v);
            if (peek(s, i) == ',') i[0]++;
        }
        return m;
    }
    static char peek(String s, int[] i) { while (Character.isWhitespace(s.charAt(i[0]))) i[0]++; return s.charAt(i[0]); }
    static void expect(String s, int[] i, char c) { if (peek(s, i) != c) throw new IllegalArgumentException("bad json"); i[0]++; }
    static String str(String s, int[] i) {
        expect(s, i, '"');
        int st = i[0];
        while (s.charAt(i[0]) != '"') i[0]++;
        return s.substring(st, i[0]++);
    }

    public static void main(String[] args) throws Exception {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        byte[] key = "0123456789abcdef0123456789abcdef".getBytes(StandardCharsets.UTF_8);  // 32 bytes
        String hdr = "{\"alg\":\"HS256\",\"typ\":\"JWT\"}";
        long now = 1_800_000_000L;
        String claims = "{\"sub\":\"42\",\"iss\":\"https://auth.example\",\"aud\":\"orders-api\",\"exp\":" + (now + 600) + "}";
        String good = sign(hdr, claims, key);
        assert verify(good, key, "https://auth.example", "orders-api", now).equals("ok");

        // payload edited (sub 42 -> 1), signature kept
        String[] parts = good.split("\\.");
        String edited = parts[0] + "." + b64(claims.replace("\"42\"", "\"1\"")) + "." + parts[2];
        assert verify(edited, key, "https://auth.example", "orders-api", now).equals("bad signature");

        // alg=none with an empty signature
        String none = b64("{\"alg\":\"none\"}") + "." + b64(claims) + ".";
        assert verify(none, key, "https://auth.example", "orders-api", now).startsWith("alg not allowed");

        // algorithm confusion: header says RS256; a verifier that trusted the header would pick another check
        String rs = sign("{\"alg\":\"RS256\"}", claims, key);
        assert verify(rs, key, "https://auth.example", "orders-api", now).startsWith("alg not allowed");

        assert verify(good, key, "https://auth.example", "orders-api", now + 600 + 61).equals("expired");
        assert verify(good, key, "https://auth.example", "orders-api", now + 600 + 59).equals("ok");      // skew
        assert verify(good, key, "https://auth.example", "billing-api", now).equals("wrong audience");
        assert verify(good, key, "https://evil.example", "orders-api", now).equals("wrong issuer");
        assert verify(good, "short".getBytes(StandardCharsets.UTF_8), "https://auth.example", "orders-api", now)
                .equals("key shorter than 256 bits");
        String list = sign(hdr, claims.replace("\"orders-api\"", "[\"web\",\"orders-api\"]"), key);
        assert verify(list, key, "https://auth.example", "orders-api", now).equals("ok");
        String noExp = sign(hdr, "{\"iss\":\"https://auth.example\",\"aud\":\"orders-api\"}", key);
        assert verify(noExp, key, "https://auth.example", "orders-api", now).equals("no exp");
        System.out.println("JwtHs256: all checks passed");
    }
}
