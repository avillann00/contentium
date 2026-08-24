import math
from datetime import date

from app.ml.features import build_training_examples, extract_features, extract_targets


def _snap(day: int, subscribers: int, videos: int, views: int) -> dict:
    return {
        "snapshot_date": date(2026, 8, day),
        "stats": {"subscribers": subscribers, "videos": videos, "views": views},
    }


def test_build_training_examples_returns_empty_below_two_snapshots():
    assert build_training_examples([]) == []
    assert build_training_examples([_snap(1, 100, 5, 5000)]) == []


def test_build_training_examples_yields_n_minus_one_pairs():
    history = [_snap(d, 100 + d, 5, 5000 + d * 10) for d in range(1, 6)]
    examples = build_training_examples(history)
    assert len(examples) == len(history) - 1


def test_extract_targets_log_ratio_math():
    history = [_snap(1, 100, 5, 5000), _snap(2, 110, 5, 5500)]
    targets = extract_targets(history, 0)
    assert targets is not None
    assert math.isclose(targets["subscribers"], math.log1p(110) - math.log1p(100))
    assert targets["videos"] == 0.0


def test_extract_targets_none_at_last_index():
    history = [_snap(1, 100, 5, 5000)]
    assert extract_targets(history, 0) is None


def test_extract_features_deltas_use_only_past_data():
    history = [_snap(d, 100 + (d - 1) * 10, 5, 5000) for d in range(1, 6)]  # 100,110,120,130,140
    features = extract_features(history, 3)
    assert features is not None
    assert features["subscribers_delta_1"] == 10
    assert features["subscribers_delta_3"] == 30


def test_extract_features_missing_lag_defaults_to_zero():
    history = [_snap(1, 100, 5, 5000), _snap(2, 110, 5, 5000)]
    features = extract_features(history, 0)
    assert features is not None
    assert features["subscribers_delta_1"] == 0.0
    assert features["subscribers_delta_3"] == 0.0


def test_extract_features_views_per_video_and_tenure():
    history = [_snap(1, 100, 10, 1000), _snap(5, 100, 10, 2000)]
    features = extract_features(history, 1)
    assert features is not None
    assert features["views_per_video"] == 200.0
    assert features["tenure_days"] == 4.0


def test_extract_features_zero_videos_no_divide_by_zero():
    history = [{"snapshot_date": date(2026, 8, 1), "stats": {"subscribers": 10, "videos": 0, "views": 0}}]
    features = extract_features(history, 0)
    assert features is not None
    assert features["views_per_video"] == 0.0


def test_extract_features_none_when_current_metric_missing():
    history = [{"snapshot_date": date(2026, 8, 1), "stats": {"subscribers": None, "videos": 5, "views": 100}}]
    assert extract_features(history, 0) is None
