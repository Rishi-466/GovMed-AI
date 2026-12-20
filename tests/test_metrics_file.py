"""results/metrics.json (shown on the website) must be what scripts/rescore_medqa.py computes from the stored runs."""
import json
import runpy
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def test_metrics_json_is_reproduced_from_stored_runs(tmp_path):
    committed = json.loads((ROOT / "results" / "metrics.json").read_text())
    mod = runpy.run_path(str(ROOT / "scripts" / "rescore_medqa.py"))
    out = tmp_path / "metrics.json"
    mod["main"].__globals__["OUT"] = out
    assert mod["main"]() == 0
    assert json.loads(out.read_text()) == committed
    assert all(v["matches_report"] for v in committed["variants"])
    assert committed["baselines"]["majority_class"]["accuracy"] < min(v["accuracy"] for v in committed["variants"])
