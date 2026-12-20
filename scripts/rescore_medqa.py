"""Re-score the paired MedQA study from its stored runs and write results/metrics.json. No model is called.

Each run's stored option choice (results/medqa_paired.db, column option_choice) is compared with the answer key in
benchmarks/medqa_300.json. The result must equal the accuracy in results/rigor_report_medqa_paired.json; the script
exits 1 if it does not. Baselines: always answering the most common key letter, and guessing uniformly at random.

Run: python3 scripts/rescore_medqa.py   (stdlib only)
"""
import json
import math
import sqlite3
import sys
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BENCH = ROOT / "benchmarks" / "medqa_300.json"
META = ROOT / "benchmarks" / "medqa_300.meta.json"
DB = ROOT / "results" / "medqa_paired.db"
REPORT = ROOT / "results" / "rigor_report_medqa_paired.json"
OUT = ROOT / "results" / "metrics.json"

CHECKS = {"V1": "No checks (G0)", "V2-CL": "Grounding verifier, closed loop", "V3-CL": "Simulated attending review, closed loop",
          "V4-CL": "Safety validator, closed loop", "V5": "All checks, as warnings only (open loop)", "V5-CL": "All checks, closed loop"}


def wilson(k, n, z=1.96):
    p = k / n
    d = 1 + z * z / n
    c = (p + z * z / (2 * n)) / d
    h = z * math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / d
    return [round(c - h, 4), round(c + h, 4)]


def main():
    cases = json.loads(BENCH.read_text())
    meta = json.loads(META.read_text())
    report = json.loads(REPORT.read_text())
    key = {c["case_id"]: c["answer"] for c in cases}
    n = len(key)
    letters = Counter(key.values())
    top, top_n = max(sorted(letters.items()), key=lambda kv: kv[1])

    con = sqlite3.connect(f"file:{DB}?mode=ro", uri=True)
    rows = con.execute("SELECT case_id, variant_id, option_choice, diagnostic_accuracy_score FROM runs "
                       "WHERE id IN (SELECT MAX(id) FROM runs GROUP BY case_id, variant_id)").fetchall()
    con.close()

    reported = {v["variant_id"]: v["accuracy_valid_gold"] for v in report["variants"]}
    variants, ok = [], True
    for vid in reported:
        runs = [r for r in rows if r[1] == vid]
        correct = sum(1 for cid, _, choice, _ in runs if choice and choice == key[cid])
        stored = sum(1 for r in runs if r[3] == 1.0)
        acc = round(correct / len(runs), 4)
        same = len(runs) == n and correct == stored and abs(acc - reported[vid]) < 1e-4
        ok &= same
        variants.append({"variant_id": vid, "checks": CHECKS[vid], "n": len(runs), "correct": correct, "accuracy": acc,
                         "accuracy_ci95": wilson(correct, len(runs)),
                         "no_single_option": sum(1 for r in runs if not r[2]),
                         "matches_report": same})

    out = {
        "study": "Paired MedQA closed-loop study",
        "dataset": {"name": meta["source"], "hf_dataset": meta["hf_dataset"], "split": meta["split"],
                    "split_size": meta["split_size"], "n": n, "seed": meta["seed"], "sampler": meta["sampler"],
                    "sha256": meta["sha256"]},
        "model": report["models"],
        "task": "4-option multiple choice, scored 1 only when the answer maps to exactly the key option",
        "runs": len(rows),
        "answer_key_letters": dict(sorted(letters.items())),
        "baselines": {
            "uniform_random": {"accuracy": 0.25, "what": "Expected accuracy of guessing one of 4 options at random"},
            "majority_class": {"answer": top, "correct": top_n, "accuracy": round(top_n / n, 4),
                               "accuracy_ci95": wilson(top_n, n),
                               "what": f"Always answer '{top}', the most common key letter in these {n} questions"},
        },
        "variants": variants,
        "sources": {"runs": "results/medqa_paired.db", "answer_key": "benchmarks/medqa_300.json",
                    "report": "results/rigor_report_medqa_paired.json", "script": "scripts/rescore_medqa.py"},
    }
    OUT.write_text(json.dumps(out, indent=2) + "\n")
    for v in variants:
        print(f"{v['variant_id']:6} {v['correct']:3}/{v['n']} = {v['accuracy']:.4f}  report {reported[v['variant_id']]:.4f}  {'ok' if v['matches_report'] else 'MISMATCH'}")
    print(f"majority '{top}' {top_n}/{n} = {top_n / n:.4f}; random 0.25. Wrote {OUT}")
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
