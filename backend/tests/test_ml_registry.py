from pathlib import Path

from app.ml import registry
from app.ml.models.xgboost_model import MetricRegressor


def _isolate(monkeypatch, tmp_path: Path) -> None:
    monkeypatch.setattr(registry, "ARTIFACTS_DIR", tmp_path)
    monkeypatch.setattr(registry, "POINTER_PATH", tmp_path / "current.json")


def _fit_dummy(metric: str) -> MetricRegressor:
    model = MetricRegressor(metric)
    model.fit([{"a": float(i)} for i in range(5)], [float(i) * 0.1 for i in range(5)])
    return model


def test_load_current_returns_none_with_empty_artifacts_dir(monkeypatch, tmp_path):
    _isolate(monkeypatch, tmp_path)
    assert registry.load_current() is None


def test_save_and_promote_roundtrip(monkeypatch, tmp_path):
    _isolate(monkeypatch, tmp_path)

    model = _fit_dummy("subscribers")
    path = registry.save_candidate("subscribers", model, "20260101T000000Z")
    registry.promote("subscribers", path, {"mae": 0.01}, {"n_rows": 10})

    loaded = registry.load_current()
    assert loaded is not None
    assert "subscribers" in loaded.models
    assert loaded.metadata["metrics"]["subscribers"]["holdout_metrics"] == {"mae": 0.01}


def test_promote_only_overwrites_the_given_metric(monkeypatch, tmp_path):
    _isolate(monkeypatch, tmp_path)

    subs_path = registry.save_candidate("subscribers", _fit_dummy("subscribers"), "t1")
    registry.promote("subscribers", subs_path, {}, {})

    videos_path = registry.save_candidate("videos", _fit_dummy("videos"), "t1")
    registry.promote("videos", videos_path, {}, {})

    loaded = registry.load_current()
    assert loaded is not None
    assert set(loaded.models.keys()) == {"subscribers", "videos"}

    # subscribers' entry should be untouched by promoting videos
    assert loaded.metadata["metrics"]["subscribers"]["path"] == str(subs_path)
