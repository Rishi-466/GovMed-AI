# Model card: GovBench-Clinical pipeline (MedQA paired study)

**What it is.** A multi-agent pipeline around one pretrained language model. Nothing was trained or fine-tuned in this
project. The website https://govmed.nikshith.cv shows its measured results; it runs no model.

| Item | Value |
|---|---|
| Model | `meta/llama-3.2-11b-vision-instruct`, served by NVIDIA NIM (`results/rigor_report_medqa_paired.json` → `models`) |
| Agents | Research, diagnosis (+ one revision in closed loop), grounding verifier, safety validator, consistency checker, simulated attending review: all the same LLM |
| Rules | 14 fixed contraindication rules (`src/clinical/rules.py`); they do not change the scored answer |
| Scoring | Rules: correct only if the answer maps to exactly the key option (`src/evaluation/scorer.py`) |
| Settings | Temperatures 0.1 (checks, research) and 0.2 (diagnosis, attending); seed 42 recorded on every run; at most 1,500 output tokens per call |
| Intended use | Research on whether governance checks change LLM answers. **Not** for diagnosis, treatment or any clinical decision |

## Evaluation data

300 questions from the MedQA-USMLE 4-option test split (Jin et al., 2021), sampled with
`random.Random(42).sample(range(1273), 300)`; indices and SHA-256 in `benchmarks/medqa_300.meta.json`.
Licence: MIT for the original repository (jind11/MedQA); the Hugging Face copy used (GBaker/MedQA-USMLE-4-options) is
tagged CC BY 4.0 by its uploader. This is a test-only evaluation: no split is used for training.

## Results

From `results/metrics.json` (re-scored from `results/medqa_paired.db` by `scripts/rescore_medqa.py`; equal to the report):

| Configuration | Accuracy (n = 300) |
|---|---|
| Random guess (4 options) | 25.0% |
| Majority class (always "A") | 28.0% |
| V1 no checks | 43.0% |
| V2-CL grounding verifier, closed loop | 40.0% |
| V3-CL simulated attending, closed loop | 44.7% |
| V4-CL safety validator, closed loop | 40.3% |
| V5 all checks, warnings only | 43.0% |
| V5-CL all checks, closed loop | 37.3% |

No difference from V1 is significant after Holm correction. Paired tests, AUROC of the alerts, calibration and cost
are on https://govmed.nikshith.cv/results and in `results/rigor_report_medqa_paired.json`.

## Limits

One model and provider. Exam questions, not patients. The attending review is a language model, not a human. No
clinician has rated any output. Latency includes contention on a shared endpoint. See the Limitations page.
