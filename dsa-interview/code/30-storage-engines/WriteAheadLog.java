import java.io.ByteArrayOutputStream;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.zip.CRC32;

/**
 * Write-ahead log: every change is appended here before it is applied anywhere else.
 * Record layout:  [4 bytes length] [4 bytes CRC-32 of the payload] [payload].
 * After a crash, replay reads records from the start and stops at the first one that is cut short or damaged.
 * This version keeps the "file" in a byte array so the test can cut it and corrupt it.
 */
public class WriteAheadLog {
    private final ByteArrayOutputStream file = new ByteArrayOutputStream();

    public void append(String record) {
        byte[] payload = record.getBytes(StandardCharsets.UTF_8);
        ByteBuffer header = ByteBuffer.allocate(8);
        header.putInt(payload.length).putInt(crc(payload));
        file.writeBytes(header.array());
        file.writeBytes(payload);
        // A real log now calls fsync (or batches several appends into one fsync) before saying "committed".
    }

    public byte[] bytes() { return file.toByteArray(); }

    private static int crc(byte[] payload) {
        CRC32 c = new CRC32();
        c.update(payload);
        return (int) c.getValue();
    }

    /** Recovery: return every complete, undamaged record, in order. Stop at the first bad one. */
    public static List<String> replay(byte[] log) {
        List<String> out = new ArrayList<>();
        ByteBuffer buf = ByteBuffer.wrap(log);
        while (buf.remaining() >= 8) {
            int len = buf.getInt(), expected = buf.getInt();
            if (len < 0 || len > buf.remaining()) break;        // torn write: the crash cut this record short
            byte[] payload = new byte[len];
            buf.get(payload);
            if (crc(payload) != expected) break;                // damaged bytes: trust nothing from here on
            out.add(new String(payload, StandardCharsets.UTF_8));
        }
        return out;
    }

    // ---- test harness ----
    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        WriteAheadLog wal = new WriteAheadLog();
        wal.append("PUT user:1 alice");
        wal.append("PUT user:2 bob");
        wal.append("DEL user:1");
        byte[] log = wal.bytes();

        // 1. A clean log replays completely and in order.
        assert replay(log).equals(List.of("PUT user:1 alice", "PUT user:2 bob", "DEL user:1"));
        assert replay(new byte[0]).isEmpty();

        // 2. Crash in the middle of the last append: every possible cut point keeps a clean prefix.
        int thirdStart = log.length - (8 + "DEL user:1".length());
        for (int cut = thirdStart; cut < log.length; cut++) {
            List<String> got = replay(Arrays.copyOf(log, cut));
            assert got.equals(List.of("PUT user:1 alice", "PUT user:2 bob")) : "cut at " + cut + " gave " + got;
        }

        // 3. A flipped bit inside the second record: replay keeps the first record and stops.
        byte[] damaged = log.clone();
        damaged[8 + "PUT user:1 alice".length() + 8 + 3] ^= 0x40;
        assert replay(damaged).equals(List.of("PUT user:1 alice")) : "must stop at the damaged record";

        // 4. Replaying into a map rebuilds the state that was in memory.
        java.util.TreeMap<String, String> memtable = new java.util.TreeMap<>();
        for (String rec : replay(log)) {
            String[] p = rec.split(" ", 3);
            if (p[0].equals("PUT")) memtable.put(p[1], p[2]); else memtable.remove(p[1]);
        }
        assert memtable.equals(java.util.Map.of("user:2", "bob")) : memtable.toString();

        System.out.println("WriteAheadLog: OK (" + log.length + " bytes, 3 records, torn and damaged tails handled)");
    }
}
