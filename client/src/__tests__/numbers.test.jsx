// Every number on the site must be the one in the committed results files.
import { describe, expect, it, afterEach } from 'vitest';
import { cleanup, render, within } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { Overview, Results } from '../Screens.jsx';

const load = (name) => JSON.parse(readFileSync(`../results/${name}`, 'utf8'));
const metrics = load('metrics.json');
const report = load('rigor_report_medqa_paired.json');
const pct = (x) => `${(x * 100).toFixed(1)}%`;
const pval = (p) => (p < 0.001 ? '<0.001' : p.toFixed(3));

afterEach(cleanup);

const accuracyCell = (container, id) => container.querySelector(`tr[data-row="${id}"] [data-cell="accuracy"]`).textContent;

describe('numbers come from results/', () => {
  it('accuracy table = results/metrics.json (baselines and every configuration)', () => {
    const { container } = render(<Results />);
    expect(accuracyCell(container, 'random')).toBe(pct(metrics.baselines.uniform_random.accuracy));
    expect(accuracyCell(container, 'majority')).toBe(pct(metrics.baselines.majority_class.accuracy));
    for (const v of metrics.variants) {
      expect(accuracyCell(container, v.variant_id)).toBe(pct(v.accuracy));
      expect(v.matches_report).toBe(true);
      expect(v.accuracy).toBe(report.variants.find((r) => r.variant_id === v.variant_id).accuracy_valid_gold);
    }
  });
  it('paired tests = results/rigor_report_medqa_paired.json', () => {
    const { container } = render(<Results />);
    for (const t of report.accuracy_tests) {
      const cells = [...container.querySelectorAll(`tr[data-row="${t.comparison}"] td`)].map((c) => c.textContent);
      expect(cells).toEqual([t.comparison, pct(t.accuracy_diff), `${pct(t.accuracy_diff_ci95_low)} – ${pct(t.accuracy_diff_ci95_high)}`,
        String(t.only_v1_correct), String(t.only_variant_correct), pval(t.mcnemar_exact_p), pval(t.mcnemar_exact_p_holm)]);
    }
  });
  it('overview headline numbers', () => {
    const { container } = render(<Overview />);
    const text = container.textContent;
    const ce = report.closed_loop_effect[0];
    expect(text).toContain(`fixed ${ce.within_run_fixed} answers and broke ${ce.within_run_broken}`);
    expect(text).toContain(`from ${pct(ce.accuracy_open)} to ${pct(ce.accuracy_closed)}`);
    const au = report.alert_discrimination.map((a) => a.auroc);
    expect(text).toContain(`AUROC ${Math.min(...au).toFixed(3)} to ${Math.max(...au).toFixed(3)}`);
    within(container).getAllByText(pct(metrics.baselines.majority_class.accuracy));
  });
  it('no result is typed into the screens by hand', () => {
    for (const f of ['src/Screens.jsx', 'src/App.jsx']) {
      const src = readFileSync(f, 'utf8');
      const text = [...src.matchAll(/>([^<>{}]+)</g)].map((m) => m[1]).join('\n');
      // Allowed: the interval level ("95% interval") and a licence version ("CC BY 4.0"); neither is a result.
      const found = (text.match(/\d+\.\d+|\d+\s?%/g) || []).filter((m) => !['95%', '4.0'].includes(m));
      expect(found, f).toEqual([]);
    }
  });
  it('no clinical feature: nothing on the site takes a question', () => {
    render(<Overview />);
    render(<Results />);
    expect(document.querySelectorAll('input, textarea, form')).toHaveLength(0);
  });
  it('docs/MODEL_CARD.md accuracy table = results/metrics.json', () => {
    const card = readFileSync('../docs/MODEL_CARD.md', 'utf8');
    const row = (start) => card.split('\n').find((l) => l.startsWith(`| ${start}`))?.split('|')[2].trim();
    expect(row('Random guess')).toBe(pct(metrics.baselines.uniform_random.accuracy));
    expect(row('Majority class')).toBe(pct(metrics.baselines.majority_class.accuracy));
    for (const v of metrics.variants) expect(row(`${v.variant_id} `), v.variant_id).toBe(pct(v.accuracy));
  });
});
