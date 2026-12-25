/* ============================================================
   SITE MANIFEST: the single source of truth for site structure.
   site.js reads this to build the contents list, prev/next links
   and progress. Adding a page here adds it everywhere.
   ============================================================ */
window.SITE_MANIFEST = {
  title: "Math & Statistics for ML",
  subtitle: "The math behind machine learning, in plain words",
  modules: [
    {
      slug: "00-start",
      num: "M0",
      title: "Start Here",
      pages: [
        { slug: "reading-maths", title: "How to Read Math in ML" }
      ]
    },
    {
      slug: "01-linear-algebra",
      num: "M1",
      title: "Linear Algebra",
      pages: [
        { slug: "eigenvectors-and-pca", title: "Eigenvectors & the Math of PCA" }
      ]
    },
    {
      slug: "02-probability",
      num: "M2",
      title: "Probability",
      pages: [
        { slug: "probability-and-bayes", title: "Probability & Bayes' Rule" },
        { slug: "distributions", title: "Distributions: The Shapes of Random Data" },
        { slug: "mean-variance-correlation", title: "Mean, Variance & Correlation" }
      ]
    },
    {
      slug: "03-statistics",
      num: "M3",
      title: "Statistics",
      pages: [
        { slug: "sampling-and-confidence", title: "Samples, Confidence Intervals & the Bootstrap" },
        { slug: "hypothesis-tests", title: "Hypothesis Tests & p-Values" }
      ]
    },
    {
      slug: "04-training",
      num: "M4",
      title: "Math Behind Training",
      pages: [
        { slug: "maximum-likelihood", title: "Maximum Likelihood: Where Loss Functions Come From" },
        { slug: "entropy-kl-information-gain", title: "Entropy, KL Divergence & Information Gain" }
      ]
    },
    {
      slug: "05-interview",
      num: "M5",
      title: "Interview Practice",
      pages: [
        { slug: "maths-questions", title: "Math & Statistics Interview Questions" }
      ]
    }
  ]
};
