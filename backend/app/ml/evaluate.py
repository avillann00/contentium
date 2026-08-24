import random
from dataclasses import dataclass
from typing import Protocol

from app.ml.dataset import Dataset
from app.ml.features import METRICS


@dataclass
class SplitDataset:
    X: list[dict[str, float]]
    y: dict[str, list[float]]
    groups: list[int]

    @property
    def n_rows(self) -> int:
        return len(self.X)


class _Predictor(Protocol):
    def predict(self, X: list[dict[str, float]]) -> list[float]: ...


def temporal_entity_split(
    dataset: Dataset,
    entity_holdout_frac: float = 0.2,
    temporal_holdout_frac: float = 0.2,
    seed: int | None = None,
) -> tuple[SplitDataset, SplitDataset, SplitDataset]:
    """Two-part holdout, reported separately rather than merged into one number:

    1. Entity holdout - a fraction of whole connections is excluded from
       training entirely, proving the model generalizes to channels it has
       never seen.
    2. Temporal holdout - within the remaining connections, each one's most
       recent examples are held out, proving the model isn't just memorizing
       the past.

    Returns (train, eval_temporal, eval_entity).
    """
    rng = random.Random(seed)
    connection_ids = sorted(set(dataset.groups))
    rng.shuffle(connection_ids)

    n_entity_holdout = round(len(connection_ids) * entity_holdout_frac) if len(connection_ids) > 1 else 0
    entity_holdout_ids = set(connection_ids[:n_entity_holdout])

    indices_by_connection: dict[int, list[int]] = {}
    for idx, connection_id in enumerate(dataset.groups):
        indices_by_connection.setdefault(connection_id, []).append(idx)

    train_indices: list[int] = []
    temporal_holdout_indices: list[int] = []
    entity_holdout_indices: list[int] = []

    for connection_id, indices in indices_by_connection.items():
        if connection_id in entity_holdout_ids:
            entity_holdout_indices.extend(indices)
            continue
        n_temporal_holdout = round(len(indices) * temporal_holdout_frac)
        if n_temporal_holdout > 0:
            train_indices.extend(indices[:-n_temporal_holdout])
            temporal_holdout_indices.extend(indices[-n_temporal_holdout:])
        else:
            train_indices.extend(indices)

    def _subset(indices: list[int]) -> SplitDataset:
        return SplitDataset(
            X=[dataset.X[i] for i in indices],
            y={metric: [dataset.y[metric][i] for i in indices] for metric in METRICS},
            groups=[dataset.groups[i] for i in indices],
        )

    return _subset(train_indices), _subset(temporal_holdout_indices), _subset(entity_holdout_indices)


def persistence_baseline(X: list[dict[str, float]]) -> list[float]:
    """Always predicts zero change ("tomorrow looks like today") - the
    magnitude-error bar a trained model has to beat.
    """
    return [0.0] * len(X)


def rule_based_direction_baseline(X: list[dict[str, float]], metric: str) -> list[int]:
    """Direction call from the same signal insights.py's subscriber_change rule
    uses - the sign of the most recent observed delta - generalized across all
    three metrics so each has a fair directional-accuracy baseline to beat.
    """
    return [_sign(row[f"{metric}_delta_1"]) for row in X]


def _sign(value: float) -> int:
    return 1 if value > 0 else -1 if value < 0 else 0


def evaluate_predictions(predictions: list[float], targets: list[float]) -> dict[str, float]:
    n = len(targets)
    mae = sum(abs(p - t) for p, t in zip(predictions, targets)) / n
    directional_accuracy = sum(1 for p, t in zip(predictions, targets) if _sign(p) == _sign(t)) / n
    return {"mae": mae, "directional_accuracy": directional_accuracy}


def evaluate_model(model: _Predictor, split: SplitDataset, metric: str) -> dict[str, float]:
    predictions = model.predict(split.X)
    return evaluate_predictions(predictions, split.y[metric])


def is_better(
    challenger: dict[str, float],
    baseline: dict[str, float],
    mae_relative_margin: float = 0.05,
    direction_absolute_margin: float = 0.01,
) -> bool:
    """Requires a real MAE improvement and no regression in directional
    accuracy. MAE targets are log-ratios (naturally small, ~0.01-0.02 in
    practice), so the MAE margin is relative (challenger must be at least
    `mae_relative_margin` lower, not just numerically lower by some fixed
    absolute amount that wouldn't scale with the target's magnitude).
    Directional accuracy is already a 0-1 rate, so its margin stays absolute.
    """
    mae_improved = challenger["mae"] <= baseline["mae"] * (1 - mae_relative_margin)
    direction_not_worse = challenger["directional_accuracy"] >= baseline["directional_accuracy"] - direction_absolute_margin
    return mae_improved and direction_not_worse
