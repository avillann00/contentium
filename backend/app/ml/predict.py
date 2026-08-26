import math
from datetime import timedelta
from typing import Literal, TypedDict

import numpy as np

from app.ml import registry
from app.ml.features import METRICS, SnapshotRow, extract_features


class ForecastPoint(TypedDict):
    snapshot_date: object  # date
    value: float
    tier: Literal["naive", "model"]
    confidence: float | None


_cache_loaded = False
_cached_models: registry.LoadedModels | None = None


def _get_current_models() -> registry.LoadedModels | None:
    """Loaded once per process and cached - a new promotion (from a separate
    training run) only takes effect on the next deploy/restart. Acceptable at
    this scale; revisit if/when retraining is wired to run automatically
    inside the same long-lived process.
    """
    global _cache_loaded, _cached_models
    if not _cache_loaded:
        _cached_models = registry.load_current()
        _cache_loaded = True
    return _cached_models


def naive_forecast(history: list[SnapshotRow], metric: str, steps: int) -> list[ForecastPoint]:
    """Tier 1, always available: a simple linear fit over this channel's own
    last few real points for `metric`, extrapolated forward `steps` days.
    Needs only this channel's own >=2 real snapshots - no pooled data, no
    trained artifact required.
    """
    known = [(i, row["stats"].get(metric)) for i, row in enumerate(history)]
    known = [(i, v) for i, v in known if v is not None]
    if len(known) < 2:
        return []

    window = known[-14:]  # recent window only, so an old outlier doesn't dominate the fit
    xs = np.array([i for i, _ in window], dtype=float)
    ys = np.array([v for _, v in window], dtype=float)
    slope, intercept = np.polyfit(xs, ys, 1)

    last_index = known[-1][0]
    last_date = history[last_index]["snapshot_date"]

    points: list[ForecastPoint] = []
    for step in range(1, steps + 1):
        projected_index = last_index + step
        value = max(0.0, float(slope * projected_index + intercept))
        points.append(
            {
                "snapshot_date": last_date + timedelta(days=step),
                "value": value,
                "tier": "naive",
                "confidence": None,
            }
        )
    return points


def model_forecast(history: list[SnapshotRow], metric: str, steps: int) -> list[ForecastPoint] | None:
    """Tier 2: the promoted pooled MetricRegressor for `metric`, applied
    recursively - predict step t+1, feed it back in as if real to predict
    t+2, and so on. Returns None if no model is promoted for this metric.

    Simplification: only `metric` is advanced between steps; the other two
    metrics in the working history are carried forward unchanged (this
    connection may not have promoted models for them at all). Fine for a
    preliminary single-metric forecast; a joint multi-metric recursive
    forecast is a reasonable future improvement, not required for this.
    """
    current_models = _get_current_models()
    if current_models is None or metric not in current_models.models:
        return None

    model = current_models.models[metric]
    working_history = list(history)
    points: list[ForecastPoint] = []

    for step in range(1, steps + 1):
        features = extract_features(working_history, len(working_history) - 1)
        if features is None:
            break

        predicted_log_ratio = model.predict([features])[0]
        current_value = working_history[-1]["stats"][metric]
        next_value = max(0.0, math.expm1(math.log1p(current_value) + predicted_log_ratio))
        next_date = working_history[-1]["snapshot_date"] + timedelta(days=1)

        # Coarse, decays with horizon - makes compounding recursive error
        # visible to the caller rather than implying step 3 is as sure as step 1.
        confidence = max(0.0, 1.0 - 0.15 * step)

        points.append(
            {
                "snapshot_date": next_date,
                "value": next_value,
                "tier": "model",
                "confidence": confidence,
            }
        )

        next_stats = dict(working_history[-1]["stats"])
        next_stats[metric] = next_value
        working_history = working_history + [{"snapshot_date": next_date, "stats": next_stats}]

    return points or None


def get_forecast(history: list[SnapshotRow], metric: str, steps: int = 3) -> list[ForecastPoint]:
    """Tries the trained pooled model first, falls back to the naive per-channel
    extrapolation - so a chart always has something to show, always marked as
    a forecast regardless of which tier produced it.
    """
    assert metric in METRICS
    model_points = model_forecast(history, metric, steps)
    if model_points:
        return model_points
    return naive_forecast(history, metric, steps)
