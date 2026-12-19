import java.util.ArrayList;
import java.util.List;

public class BstInsertDelete {

    static class TreeNode {
        int val;
        TreeNode left, right;
        TreeNode(int val) { this.val = val; }
    }

    // LeetCode 701. Walk down by comparing; the empty spot where the walk ends
    // is where the key belongs. O(h).
    static TreeNode insert(TreeNode node, int key) {
        if (node == null) return new TreeNode(key);       // empty spot: the key goes here
        if (key < node.val) node.left = insert(node.left, key);
        else if (key > node.val) node.right = insert(node.right, key);
        return node;                                      // equal: already present
    }

    // LeetCode 450. Three cases by number of children. O(h).
    static TreeNode delete(TreeNode node, int key) {
        if (node == null) return null;                    // key is not in the tree
        if (key < node.val) node.left = delete(node.left, key);
        else if (key > node.val) node.right = delete(node.right, key);
        else {
            if (node.left == null) return node.right;     // case 1 or 2
            if (node.right == null) return node.left;     // case 2
            TreeNode next = node.right;                   // case 3: in-order successor
            while (next.left != null) next = next.left;
            node.val = next.val;                          // copy its key up
            node.right = delete(node.right, next.val);    // remove it from below
        }
        return node;
    }

    static void inorder(TreeNode n, List<Integer> out) {
        if (n == null) return;
        inorder(n.left, out); out.add(n.val); inorder(n.right, out);
    }
    static List<Integer> keys(TreeNode root) { List<Integer> o = new ArrayList<>(); inorder(root, o); return o; }
    static int height(TreeNode n) { return n == null ? -1 : 1 + Math.max(height(n.left), height(n.right)); }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");
        TreeNode root = null;
        for (int k : new int[]{8, 3, 10, 1, 6, 14, 4, 7, 13}) root = insert(root, k);
        assert keys(root).equals(List.of(1, 3, 4, 6, 7, 8, 10, 13, 14));
        assert height(root) == 3;
        root = insert(root, 6);                                   // duplicate: no change
        assert keys(root).size() == 9;
        root = delete(root, 1);                                   // case 1: leaf
        assert keys(root).equals(List.of(3, 4, 6, 7, 8, 10, 13, 14));
        root = delete(root, 14);                                  // case 2: one child
        assert keys(root).equals(List.of(3, 4, 6, 7, 8, 10, 13));
        assert root.right.right.val == 13;
        root = delete(root, 8);                                   // case 3: two children, at the root
        assert root.val == 10 && keys(root).equals(List.of(3, 4, 6, 7, 10, 13));
        root = delete(root, 99);                                  // absent key
        assert keys(root).size() == 6;
        for (int k : new int[]{3, 4, 6, 7, 10, 13}) root = delete(root, k);
        assert root == null;
        TreeNode chain = null;                                    // sorted input degenerates
        for (int k = 1; k <= 7; k++) chain = insert(chain, k);
        assert height(chain) == 6;
        System.out.println("BstInsertDelete: OK");
    }
}
