// Every number on the site comes from these committed files. Nothing is fetched at run time and nothing is typed in
// by hand; src/__tests__/numbers.test.jsx checks the rendered tables against them.
//   results/metrics.json                    re-scored by scripts/rescore_medqa.py from results/medqa_paired.db
//   results/rigor_report_medqa_paired.json  written by `uv run govbench-rigor` from the same database
import metrics from '../../results/metrics.json';
import report from '../../results/rigor_report_medqa_paired.json';

export { metrics, report };

export const REPO = 'https://github.com/nikshith-nooka/GovMed-AI';
export const fileUrl = (path) => `${REPO}/blob/main/${path}`;

export const pct = (x) => (x == null ? 'n/a' : `${(x * 100).toFixed(1)}%`);
export const num = (x, d = 3) => (x == null ? 'n/a' : Number(x).toFixed(d));
export const pval = (p) => (p == null ? 'n/a' : p < 0.001 ? '<0.001' : p.toFixed(3));
export const int = (x) => (x == null ? 'n/a' : Math.round(x).toLocaleString('en-US'));

export const CHECKS = Object.fromEntries(metrics.variants.map((v) => [v.variant_id, v.checks]));

/** Rows for the main table: the two trivial baselines, then every pipeline configuration. */
export const accuracyRows = [
  { id: 'random', label: 'Random guess (1 of 4 options)', source: 'Arithmetic', accuracy: metrics.baselines.uniform_random.accuracy, ci: null },
  { id: 'majority', label: `Always answer "${metrics.baselines.majority_class.answer}" (majority class)`, source: 'Trivial rule',
    accuracy: metrics.baselines.majority_class.accuracy, ci: metrics.baselines.majority_class.accuracy_ci95 },
  ...metrics.variants.map((v) => ({ id: v.variant_id, label: `${v.variant_id} · ${v.checks}`, source: 'LLM pipeline',
    accuracy: v.accuracy, ci: v.accuracy_ci95, correct: v.correct, n: v.n })),
];

const byId = (list, id) => list.find((x) => x.variant_id === id || x.comparison === id);
export const baseline = byId(metrics.variants, 'V1');
export const closedAll = byId(metrics.variants, 'V5-CL');
export const closedEffect = report.closed_loop_effect[0];
export const closedTest = byId(report.accuracy_tests, 'V5-CL - V1');
export const bestSingle = [...report.revision_by_variant].sort((a, b) => a.sign_test_p - b.sign_test_p);

const aurocs = report.alert_discrimination.map((a) => a.auroc);
export const aurocRange = [Math.min(...aurocs), Math.max(...aurocs)];
export const alwaysAlert = report.alert_discrimination.filter((a) => a.signal === 'safety_alerts');
export const majorityGap = baseline.accuracy - metrics.baselines.majority_class.accuracy;
