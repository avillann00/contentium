import pytest

from app.ml.dataset import Dataset
from app.ml.evaluate import (
    evaluate_predictions,
    is_better,
    persistence_baseline,
    rule_based_direction_baseline,
    temporal_entity_split,
)


def _fake_dataset(n_connections: int, rows_per_connection: int) -> Dataset:
    dataset = Dataset()
    for connection_id in range(n_connections):
        for i in range(rows_per_connection):
            dataset.X.append({"subscribers_delta_1": float(i - rows_per_connection // 2)})
            dataset.groups.append(connection_id)
            for metric in ("subscribers", "videos", "views"):
                dataset.y[metric].append(float(i) * 0.01)
    return dataset


def test_temporal_entity_split_no_leakage_between_entity_holdout_and_the_rest():
    dataset = _fake_dataset(n_connections=10, rows_per_connection=10)
    train, temporal, entity = temporal_entity_split(dataset, seed=1)
    assert set(train.groups).isdisjoint(set(entity.groups))
    assert set(temporal.groups).isdisjoint(set(entity.groups))


def test_temporal_entity_split_preserves_total_row_count():
    dataset = _fake_dataset(n_connections=10, rows_per_connection=10)
    train, temporal, entity = temporal_entity_split(dataset, seed=1)
    assert train.n_rows + temporal.n_rows + entity.n_rows == dataset.n_rows


def test_persistence_baseline_is_always_zero():
    X = [{"a": 1.0}, {"a": 2.0}]
    assert persistence_baseline(X) == [0.0, 0.0]


def test_rule_based_direction_baseline_matches_delta_sign():
    X = [{"subscribers_delta_1": 5.0}, {"subscribers_delta_1": -3.0}, {"subscribers_delta_1": 0.0}]
    assert rule_based_direction_baseline(X, "subscribers") == [1, -1, 0]


def test_evaluate_predictions_mae_and_directional_accuracy():
    predictions = [1.0, -1.0, 0.5]
    targets = [1.0, 1.0, -0.5]
    result = evaluate_predictions(predictions, targets)
    assert result["mae"] == pytest.approx(1.0)
    assert result["directional_accuracy"] == pytest.approx(1 / 3)


def test_is_better_requires_relative_mae_margin_not_just_any_improvement():
    challenger = {"mae": 0.0099, "directional_accuracy": 0.6}
    baseline = {"mae": 0.01, "directional_accuracy": 0.6}
    assert not is_better(challenger, baseline, mae_relative_margin=0.5)
    assert is_better(challenger, baseline, mae_relative_margin=0.001)


def test_is_better_rejects_regression_in_directional_accuracy():
    challenger = {"mae": 0.001, "directional_accuracy": 0.4}
    baseline = {"mae": 0.01, "directional_accuracy": 0.6}
    assert not is_better(challenger, baseline)
