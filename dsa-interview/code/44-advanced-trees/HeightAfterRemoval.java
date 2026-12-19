import java.util.*;

/**
 * LeetCode 2458 — Height of Binary Tree After Subtree Removal Queries. A removed subtree is one
 * block of entry times, so the answer is the deepest node before or after that block.
 * Mirrors pages/44-advanced-trees.html#lc2458.
 */
public class HeightAfterRemoval {

    static class TreeNode {
        int val; TreeNode left, right;
        TreeNode(int val) { this.val = val; }
    }

    static class Solution {
        public int[] treeQueries(TreeNode root, int[] queries) {
            int[] tin = new int[100_001], tout = new int[100_001];
            List<Integer> depthAt = new ArrayList<>();       // depth of the node with entry time t
            Deque<TreeNode> nodes = new ArrayDeque<>();
            Deque<Integer> depths = new ArrayDeque<>();
            nodes.push(root); depths.push(0);
            while (!nodes.isEmpty()) {                       // iterative: the tree may be a long chain
                TreeNode v = nodes.pop();
                int d = depths.pop();
                if (d < 0) { tout[v.val] = depthAt.size() - 1; continue; }   // exit marker
                tin[v.val] = depthAt.size();
                depthAt.add(d);
                nodes.push(v); depths.push(-1);              // come back here to close v
                if (v.right != null) { nodes.push(v.right); depths.push(d + 1); }
                if (v.left != null) { nodes.push(v.left); depths.push(d + 1); }
            }
            int m = depthAt.size();
            int[] pre = new int[m + 1], suf = new int[m + 1];  // max depth before t / from t on
            for (int t = 0; t < m; t++) pre[t + 1] = Math.max(pre[t], depthAt.get(t));
            for (int t = m - 1; t >= 0; t--) suf[t] = Math.max(suf[t + 1], depthAt.get(t));
            int[] ans = new int[queries.length];
            for (int i = 0; i < queries.length; i++) {
                int q = queries[i];
                ans[i] = Math.max(pre[tin[q]], suf[tout[q] + 1]);   // everything outside the block
            }
            return ans;
        }
    }

    static TreeNode build(Integer[] a) {                     // LeetCode level-order format
        TreeNode root = new TreeNode(a[0]);
        ArrayDeque<TreeNode> q = new ArrayDeque<>(List.of(root));
        int i = 1;
        while (i < a.length) {
            TreeNode p = q.poll();
            if (i < a.length && a[i] != null) { p.left = new TreeNode(a[i]); q.add(p.left); }
            i++;
            if (i < a.length && a[i] != null) { p.right = new TreeNode(a[i]); q.add(p.right); }
            i++;
        }
        return root;
    }

    static int heightWithout(TreeNode t, int removed) {
        if (t == null || t.val == removed) return -1;
        return 1 + Math.max(heightWithout(t.left, removed), heightWithout(t.right, removed));
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");
        Solution s = new Solution();
        TreeNode r1 = build(new Integer[]{1, 3, 4, 2, null, 6, 5, null, null, null, null, null, 7});
        assert Arrays.equals(s.treeQueries(r1, new int[]{4}), new int[]{2});
        TreeNode r2 = build(new Integer[]{5, 8, 9, 2, 1, 3, 7, 4, 6});
        assert Arrays.equals(s.treeQueries(r2, new int[]{3, 2, 4, 8}), new int[]{3, 2, 3, 2});
        Random rnd = new Random(10);
        for (int r = 0; r < 200; r++) {
            int n = 2 + rnd.nextInt(30);
            TreeNode[] nd = new TreeNode[n + 1];
            for (int v = 1; v <= n; v++) nd[v] = new TreeNode(v);
            for (int v = 2; v <= n; v++) {                   // attach to a random free slot
                while (true) {
                    TreeNode p = nd[1 + rnd.nextInt(v - 1)];
                    if (rnd.nextBoolean() && p.left == null) { p.left = nd[v]; break; }
                    if (p.right == null) { p.right = nd[v]; break; }
                }
            }
            int[] qs = new int[10];
            for (int i = 0; i < 10; i++) qs[i] = 2 + rnd.nextInt(n - 1);
            int[] got = s.treeQueries(nd[1], qs);
            for (int i = 0; i < 10; i++) assert got[i] == heightWithout(nd[1], qs[i]);
        }
        // a chain of 100,000 nodes: recursion depth would be 100,000
        TreeNode[] chain = new TreeNode[100_001];
        for (int v = 1; v <= 100_000; v++) chain[v] = new TreeNode(v);
        for (int v = 1; v < 100_000; v++) chain[v].left = chain[v + 1];
        assert Arrays.equals(s.treeQueries(chain[1], new int[]{2, 50_000}), new int[]{0, 49_998});
        System.out.println("HeightAfterRemoval: all tests passed");
    }
}
