"""Retrains the per-metric forecast regressors from real ConnectionStat data
and promotes any that beat both baselines and the current champion.

Run as: python -m app.ml.train

A no-op (clean exit, no error) is the expected outcome until real usage
accumulates past MIN_ROWS_FOR_TRAINING / MIN_CONNECTIONS_FOR_TRAINING - this
script is meant to be safe to run on a schedule from day one.
"""

import asyncio
from datetime import datetime, timezone

from app.database import AsyncSessionLocal
from app.ml import registry
from app.ml.dataset import MIN_CONNECTIONS_FOR_TRAINING, MIN_ROWS_FOR_TRAINING, build_real_dataset
from app.ml.evaluate import (
    evaluate_model,
    evaluate_predictions,
    is_better,
    persistence_baseline,
    rule_based_direction_baseline,
    temporal_entity_split,
)
from app.ml.features import METRICS
from app.ml.models.xgboost_model import MetricRegressor


async def _run() -> None:
    async with AsyncSessionLocal() as db:
        dataset = await build_real_dataset(db)

    print(f"Dataset: {dataset.n_rows} rows across {dataset.n_connections} connections.")
    if dataset.n_rows < MIN_ROWS_FOR_TRAINING or dataset.n_connections < MIN_CONNECTIONS_FOR_TRAINING:
        print(
            f"Below minimum thresholds (need >= {MIN_ROWS_FOR_TRAINING} rows and "
            f">= {MIN_CONNECTIONS_FOR_TRAINING} connections) - skipping training. "
            "This is expected until enough real usage has accumulated."
        )
        return

    train, eval_temporal, eval_entity = temporal_entity_split(dataset)
    trained_at = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    current = registry.load_current()

    for metric in METRICS:
        print(f"\n--- {metric} ---")
        model = MetricRegressor(metric)
        model.fit(train.X, train.y[metric])

        holdout_results: dict[str, dict[str, float]] = {}
        promotable = True

        for name, split in (("temporal", eval_temporal), ("entity", eval_entity)):
            if split.n_rows == 0:
                print(f"  {name} holdout empty - skipping (need more connections/history first).")
                promotable = False
                continue

            challenger_metrics = evaluate_model(model, split, metric)
            persistence_metrics = evaluate_predictions(persistence_baseline(split.X), split.y[metric])
            rule_metrics = evaluate_predictions(rule_based_direction_baseline(split.X, metric), split.y[metric])
            holdout_results[name] = challenger_metrics

            print(f"  {name}: challenger={challenger_metrics}")
            print(f"  {name}: persistence_baseline={persistence_metrics} rule_baseline={rule_metrics}")

            if not (is_better(challenger_metrics, persistence_metrics) and is_better(challenger_metrics, rule_metrics)):
                promotable = False

            if current and metric in current.models:
                champion_metrics = evaluate_model(current.models[metric], split, metric)
                print(f"  {name}: current_champion={champion_metrics}")
                if not is_better(challenger_metrics, champion_metrics):
                    promotable = False

        if promotable:
            path = registry.save_candidate(metric, model, trained_at)
            registry.promote(
                metric,
                path,
                holdout_results,
                {"n_rows": dataset.n_rows, "n_connections": dataset.n_connections},
            )
            print(f"  -> Promoted {metric} model.")
        else:
            print("  -> Did not beat baseline/champion on all holdouts - not promoted.")


def main() -> None:
    asyncio.run(_run())


if __name__ == "__main__":
    main()
