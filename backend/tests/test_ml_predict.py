from datetime import date
from pathlib import Path

import pytest

from app.ml import predict, registry
from app.ml.models.xgboost_model import MetricRegressor
from app.ml.synthetic import generate_synthetic_dataset


def _snap(day: int, subscribers: int, videos: int, views: int) -> dict:
    return {
        "snapshot_date": date(2026, 8, day),
        "stats": {"subscribers": subscribers, "videos": videos, "views": views},
    }


def _isolate(monkeypatch, tmp_path: Path) -> None:
    monkeypatch.setattr(registry, "ARTIFACTS_DIR", tmp_path)
    monkeypatch.setattr(registry, "POINTER_PATH", tmp_path / "current.json")
    monkeypatch.setattr(predict, "_cache_loaded", False)
    monkeypatch.setattr(predict, "_cached_models", None)


def test_naive_forecast_needs_at_least_two_snapshots(monkeypatch, tmp_path):
    _isolate(monkeypatch, tmp_path)
    assert predict.naive_forecast([_snap(1, 100, 5, 5000)], "subscribers", 3) == []


def test_naive_forecast_extrapolates_linear_trend(monkeypatch, tmp_path):
    _isolate(monkeypatch, tmp_path)
    history = [_snap(d, 100 + (d - 1) * 10, 5, 5000) for d in range(1, 5)]  # 100,110,120,130
    points = predict.naive_forecast(history, "subscribers", 2)
    assert len(points) == 2
    assert points[0]["tier"] == "naive"
    assert points[0]["confidence"] is None
    assert points[0]["value"] == pytest.approx(140, abs=1)
    assert points[1]["value"] == pytest.approx(150, abs=1)


def test_model_forecast_returns_none_without_a_promoted_model(monkeypatch, tmp_path):
    _isolate(monkeypatch, tmp_path)
    history = [_snap(d, 100 + d, 5, 5000) for d in range(1, 5)]
    assert predict.model_forecast(history, "subscribers", 3) is None


def test_get_forecast_falls_back_to_naive_without_a_promoted_model(monkeypatch, tmp_path):
    _isolate(monkeypatch, tmp_path)
    history = [_snap(d, 100 + d, 5, 5000) for d in range(1, 5)]
    points = predict.get_forecast(history, "subscribers", 3)
    assert all(p["tier"] == "naive" for p in points)


def test_get_forecast_uses_promoted_model_when_available_and_confidence_decays(monkeypatch, tmp_path):
    _isolate(monkeypatch, tmp_path)

    ds = generate_synthetic_dataset(n_connections=10, days=30, seed=11)
    model = MetricRegressor("subscribers")
    model.fit(ds.X, ds.y["subscribers"])
    path = registry.save_candidate("subscribers", model, "test")
    registry.promote("subscribers", path, {}, {})
    monkeypatch.setattr(predict, "_cache_loaded", False)  # force reload after promotion

    history = [_snap(d, 100 + d, 5, 5000 + d * 10) for d in range(1, 10)]
    points = predict.get_forecast(history, "subscribers", 3)
    assert len(points) == 3
    assert all(p["tier"] == "model" for p in points)
    assert points[0]["confidence"] > points[-1]["confidence"]


def test_get_forecast_falls_back_per_metric_independently(monkeypatch, tmp_path):
    _isolate(monkeypatch, tmp_path)

    ds = generate_synthetic_dataset(n_connections=10, days=30, seed=12)
    model = MetricRegressor("subscribers")
    model.fit(ds.X, ds.y["subscribers"])
    path = registry.save_candidate("subscribers", model, "test")
    registry.promote("subscribers", path, {}, {})
    monkeypatch.setattr(predict, "_cache_loaded", False)

    history = [_snap(d, 100 + d, 5, 5000 + d * 10) for d in range(1, 10)]
    assert all(p["tier"] == "model" for p in predict.get_forecast(history, "subscribers", 3))
    assert all(p["tier"] == "naive" for p in predict.get_forecast(history, "videos", 3))
