import json
from pathlib import Path
from typing import Self

import xgboost as xgb


class MetricRegressor:
    """Predicts one metric's log1p-ratio change to the next snapshot. Callers
    invert the prediction via expm1 to recover an absolute value.

    Feature order is fixed at fit time (sorted key order) and persisted
    alongside the model so inference always matches training, regardless of
    what order a caller's dict happens to iterate in.
    """

    def __init__(self, metric_name: str) -> None:
        self.metric_name = metric_name
        self._feature_names: list[str] = []
        self._model = xgb.XGBRegressor(
            n_estimators=100,
            max_depth=3,
            learning_rate=0.1,
            objective="reg:squarederror",
        )

    def _to_rows(self, X: list[dict[str, float]]) -> list[list[float]]:
        return [[row[name] for name in self._feature_names] for row in X]

    def fit(self, X: list[dict[str, float]], y: list[float]) -> None:
        self._feature_names = sorted(X[0].keys())
        self._model.fit(self._to_rows(X), y)

    def predict(self, X: list[dict[str, float]]) -> list[float]:
        return [float(v) for v in self._model.predict(self._to_rows(X))]

    def save(self, path: Path) -> None:
        path.parent.mkdir(parents=True, exist_ok=True)
        self._model.save_model(str(path.with_suffix(".xgb.json")))
        path.with_suffix(".meta.json").write_text(
            json.dumps({"metric_name": self.metric_name, "feature_names": self._feature_names})
        )

    @classmethod
    def load(cls, path: Path) -> Self:
        meta = json.loads(path.with_suffix(".meta.json").read_text())
        instance = cls(meta["metric_name"])
        instance._feature_names = meta["feature_names"]
        instance._model.load_model(str(path.with_suffix(".xgb.json")))
        return instance
