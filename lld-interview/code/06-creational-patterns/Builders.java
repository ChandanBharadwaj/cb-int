import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.time.Duration;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Objects;

/* Page 06 · Creational patterns: builder.
   One object, an outgoing API request, with one required part (the url) and four optional ones
   (method, body, timeout, retries) plus any number of headers. Two rules join fields together:
   a GET request has no body, and retries need a timeout (or one slow call can hang forever).
   Telescoping   a chain of constructors, each adding one more parameter. Callers pass nulls and
                 zeros for the parts they skip, by position.
   Builder       a fluent builder: set only what you need, by name; build() checks the rules once
                 and returns an immutable object.
   Record        a record with a compact constructor: enough when the fields are few.
   main() asserts that all three make the same request, and that both checks refuse bad mixes. */
public class Builders {

    /* ---------------- before: telescoping constructors ---------------- */
    static final class ApiRequestT {
        final String url, method, body;
        final Duration timeout;
        final int retries;

        ApiRequestT(String url) { this(url, "GET"); }
        ApiRequestT(String url, String method) { this(url, method, null); }
        ApiRequestT(String url, String method, String body) { this(url, method, body, null); }
        ApiRequestT(String url, String method, String body, Duration timeout) { this(url, method, body, timeout, 0); }
        ApiRequestT(String url, String method, String body, Duration timeout, int retries) {
            this.url = url; this.method = method; this.body = body; this.timeout = timeout; this.retries = retries;
        }
    }

    /* ---------------- after: a fluent builder ---------------- */
    static final class ApiRequest {
        private final String url, method, body;
        private final Duration timeout;
        private final int retries;
        private final Map<String, String> headers;

        private ApiRequest(Builder b) {                  // only the builder can call this
            this.url = b.url;
            this.method = b.method;
            this.body = b.body;
            this.timeout = b.timeout;
            this.retries = b.retries;
            this.headers = Map.copyOf(b.headers);        // the finished object cannot change
        }

        static Builder builder(String url) { return new Builder(url); }

        String url() { return url; }
        String method() { return method; }
        String body() { return body; }
        Duration timeout() { return timeout; }
        int retries() { return retries; }
        Map<String, String> headers() { return headers; }

        static final class Builder {
            private final String url;                    // required: asked for up front
            private String method = "GET";               // optional: defaults live here
            private String body;
            private Duration timeout;
            private int retries;
            private final Map<String, String> headers = new LinkedHashMap<>();

            private Builder(String url) { this.url = Objects.requireNonNull(url, "url"); }

            Builder method(String m) { this.method = Objects.requireNonNull(m); return this; }
            Builder body(String b) { this.body = b; return this; }
            Builder timeout(Duration t) { this.timeout = t; return this; }
            Builder retries(int n) {
                if (n < 0) throw new IllegalArgumentException("retries < 0");
                this.retries = n;
                return this;
            }
            Builder header(String k, String v) { headers.put(k, v); return this; }

            /* Rules that join two fields are checked here, once, before the object exists. */
            ApiRequest build() {
                if (body != null && method.equals("GET"))
                    throw new IllegalStateException("a GET request has no body");
                if (retries > 0 && timeout == null)
                    throw new IllegalStateException("retries need a timeout");
                return new ApiRequest(this);
            }
        }
    }

    /* ---------------- enough for few fields: a record with a compact constructor ---------------- */
    record ApiCall(String url, String method, String body, Duration timeout, int retries) {
        ApiCall {
            Objects.requireNonNull(url, "url");
            if (method == null) method = "GET";
            if (body != null && method.equals("GET"))
                throw new IllegalArgumentException("a GET request has no body");
            if (retries > 0 && timeout == null)
                throw new IllegalArgumentException("retries need a timeout");
        }

        ApiCall(String url) { this(url, "GET", null, null, 0); }
    }

    static boolean throwsOn(Runnable r) {
        try { r.run(); return false; } catch (RuntimeException e) { return true; }
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        // Telescoping: to set retries, the caller must also pass every parameter before it.
        ApiRequestT t = new ApiRequestT("https://api.shop.in/orders", "GET", null, Duration.ofSeconds(2), 3);
        // Builder: only what you need, by name, in any order.
        ApiRequest b = ApiRequest.builder("https://api.shop.in/orders")
                .retries(3)
                .timeout(Duration.ofSeconds(2))
                .header("Accept", "application/json")
                .build();
        ApiCall r = new ApiCall("https://api.shop.in/orders", "GET", null, Duration.ofSeconds(2), 3);
        assert t.url.equals(b.url()) && t.method.equals(b.method()) && t.timeout.equals(b.timeout()) && t.retries == b.retries();
        assert r.url().equals(b.url()) && r.retries() == b.retries() && r.body() == null;
        assert b.headers().equals(Map.of("Accept", "application/json"));
        assert throwsOn(() -> b.headers().put("X", "y"));                 // the result is immutable

        // Telescoping happily builds a request the rules forbid; builder and record refuse.
        ApiRequestT bad = new ApiRequestT("https://x", "GET", null, null, 3);
        assert bad.retries == 3 && bad.timeout == null;
        assert throwsOn(() -> ApiRequest.builder("https://x").retries(3).build());
        assert throwsOn(() -> ApiRequest.builder("https://x").body("{}").build());
        assert ApiRequest.builder("https://x").method("POST").body("{}").build().body().equals("{}");
        assert throwsOn(() -> new ApiCall("https://x", "GET", "{}", null, 0));
        assert throwsOn(() -> new ApiCall("https://x", null, null, null, 2));
        assert new ApiCall("https://x").method().equals("GET");
        assert throwsOn(() -> ApiRequest.builder(null));

        // The JDK's own builders: the same shape.
        HttpClient client = HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(2))
                .followRedirects(HttpClient.Redirect.NORMAL)
                .build();
        HttpRequest req = HttpRequest.newBuilder(URI.create("https://api.shop.in/orders"))
                .timeout(Duration.ofSeconds(2))
                .header("Accept", "application/json")
                .GET()
                .build();
        assert client.connectTimeout().orElseThrow().equals(Duration.ofSeconds(2));
        assert req.headers().firstValue("Accept").orElseThrow().equals("application/json");
        String s = new StringBuilder("Order ").append("O-").append(7).toString();
        assert s.equals("Order O-7");

        System.out.println("telescoping: new ApiRequestT(url, \"GET\", null, 2s, 3), and it accepts retries with no timeout");
        System.out.println("builder: builder(url).retries(3).timeout(2s).build(); bad mixes refused");
        System.out.println("record: same checks in a compact constructor");
        System.out.println("Builders: OK");
    }
}
