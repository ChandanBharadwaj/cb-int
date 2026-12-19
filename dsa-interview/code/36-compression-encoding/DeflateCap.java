import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.Random;
import java.util.zip.DataFormatException;
import java.util.zip.Deflater;
import java.util.zip.Inflater;

/**
 * DEFLATE through java.util.zip (the zlib library): compress at a chosen level,
 * and decompress untrusted input with a cap on the output size, so a tiny
 * "decompression bomb" cannot fill the heap.
 */
public class DeflateCap {

    static byte[] deflate(byte[] input, int level) {
        Deflater d = new Deflater(level);              // 1 = fastest, 9 = smallest, 6 = zlib's default
        try {
            d.setInput(input);
            d.finish();
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buf = new byte[8192];
            while (!d.finished()) out.write(buf, 0, d.deflate(buf));
            return out.toByteArray();
        } finally {
            d.end();                                   // free native memory now, not at garbage collection
        }
    }

    static byte[] inflate(byte[] input, int maxOut) throws DataFormatException {
        Inflater inf = new Inflater();
        try {
            inf.setInput(input);
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buf = new byte[8192];
            while (!inf.finished()) {
                int n = inf.inflate(buf);
                if (n == 0 && (inf.needsInput() || inf.needsDictionary())) throw new DataFormatException("truncated input");
                out.write(buf, 0, n);
                if (out.size() > maxOut) throw new DataFormatException("output over " + maxOut + " bytes: refusing");
            }
            return out.toByteArray();
        } finally {
            inf.end();
        }
    }

    public static void main(String[] args) throws Exception {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        // Repetitive log text shrinks a lot; a higher level is never larger here.
        StringBuilder sb = new StringBuilder();
        Random rnd = new Random(36);
        String[] paths = { "/api/users", "/api/orders", "/health", "/api/cart" };
        for (int i = 0; i < 2000; i++)
            sb.append("2026-12-19T10:").append(10 + i % 50).append(" GET ").append(paths[rnd.nextInt(4)]).append(' ').append(rnd.nextInt(10) == 0 ? 500 : 200).append('\n');
        byte[] log = sb.toString().getBytes(StandardCharsets.UTF_8);
        byte[] fast = deflate(log, 1), small = deflate(log, 9);
        assert small.length <= fast.length : "level 9 should not be larger than level 1";
        assert log.length / small.length >= 5 : "log text should compress at least 5x, got " + log.length / small.length;
        assert Arrays.equals(inflate(small, log.length), log) && Arrays.equals(inflate(fast, log.length), log);

        // Random bytes do not compress: DEFLATE falls back to stored blocks and adds a few bytes.
        byte[] noise = new byte[100_000];
        rnd.nextBytes(noise);
        byte[] z = deflate(noise, 9);
        assert z.length >= noise.length && z.length < noise.length + 100 : z.length;

        // A bomb: 50 MB of zeros becomes about 50 KB. With a 1 MB cap, decompression stops early.
        byte[] bomb = deflate(new byte[50_000_000], 9);
        assert bomb.length < 100_000 : "zeros compress about 1000 to 1, got " + bomb.length;
        boolean refused = false;
        try { inflate(bomb, 1_000_000); } catch (DataFormatException e) { refused = true; }
        assert refused : "the cap must stop a 50 MB expansion";

        // Truncated input is an error, not a silent short result.
        boolean truncated = false;
        try { inflate(Arrays.copyOf(small, small.length / 2), log.length); } catch (DataFormatException e) { truncated = true; }
        assert truncated;
        System.out.println("DeflateCap: all checks passed. " + log.length + "-byte log -> " + fast.length + " B (level 1), " + small.length
                + " B (level 9); 50 MB of zeros -> " + bomb.length + " B, refused above 1 MB");
    }
}
