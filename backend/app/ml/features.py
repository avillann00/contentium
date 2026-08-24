import math
from datetime import date
from typing import TypedDict

METRICS = ("subscribers", "videos", "views")


class SnapshotRow(TypedDict):
    snapshot_date: date
    stats: dict[str, int | None]


def _metric_value(row: SnapshotRow, metric: str) -> float | None:
    value = row["stats"].get(metric)
    return float(value) if value is not None else None


def extract_features(history: list[SnapshotRow], as_of_index: int) -> dict[str, float] | None:
    """Feature vector as of `history[as_of_index]`, using only data available up
    to that point. Returns None if the current snapshot is missing a metric
    (nothing sane to compute from).

    Includes 1-step and 3-step deltas per metric (short-term momentum and a
    slightly longer trend window, without dozens of lag features), upload
    cadence via videos_delta_3, views-per-video, tenure since the first
    snapshot, and day-of-week.
    """
    current = history[as_of_index]
    features: dict[str, float] = {}

    for metric in METRICS:
        value = _metric_value(current, metric)
        if value is None:
            return None
        features[f"{metric}_current"] = value

        for lag, label in ((1, "delta_1"), (3, "delta_3")):
            lag_index = as_of_index - lag
            past_value = _metric_value(history[lag_index], metric) if lag_index >= 0 else None
            features[f"{metric}_{label}"] = value - past_value if past_value is not None else 0.0

    videos = features["videos_current"]
    views = features["views_current"]
    features["views_per_video"] = views / videos if videos > 0 else 0.0

    first_date = history[0]["snapshot_date"]
    features["tenure_days"] = float((current["snapshot_date"] - first_date).days)
    features["day_of_week"] = float(current["snapshot_date"].weekday())

    return features


def extract_targets(history: list[SnapshotRow], as_of_index: int) -> dict[str, float] | None:
    """log-ratio change from history[as_of_index] to history[as_of_index + 1],
    per metric. log1p keeps this numerically stable at small counts (no
    divide-by-zero, no "+100%" from a 1->2 subscriber move) and is exactly
    invertible via expm1 at prediction time.
    """
    if as_of_index + 1 >= len(history):
        return None

    current = history[as_of_index]
    nxt = history[as_of_index + 1]
    targets: dict[str, float] = {}
    for metric in METRICS:
        current_value = _metric_value(current, metric)
        next_value = _metric_value(nxt, metric)
        if current_value is None or next_value is None:
            return None
        targets[metric] = math.log1p(next_value) - math.log1p(current_value)

    return targets


def build_training_examples(
    history: list[SnapshotRow],
) -> list[tuple[dict[str, float], dict[str, float]]]:
    """Slides a window across chronologically-ascending `history`, producing one
    (features, targets) example per valid consecutive pair: `features` is
    everything knowable as of a day, `targets` is what actually happened next.
    A connection with N snapshots yields up to N-1 examples — the difference
    between "trainable" and "not" at the data volumes this app has.
    """
    if len(history) < 2:
        return []

    examples: list[tuple[dict[str, float], dict[str, float]]] = []
    for as_of_index in range(len(history) - 1):
        features = extract_features(history, as_of_index)
        targets = extract_targets(history, as_of_index)
        if features is not None and targets is not None:
            examples.append((features, targets))

    return examples
