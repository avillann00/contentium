from pathlib import Path
from typing import Protocol, Self


class ForecastModel(Protocol):
    """The interface training/evaluation/registry code depends on. A future
    sequence model (LSTM/GRU) implements this identically, so nothing above
    this layer needs to change to add a second challenger.
    """

    def fit(self, X: list[dict[str, float]], y: list[float]) -> None: ...

    def predict(self, X: list[dict[str, float]]) -> list[float]: ...

    def save(self, path: Path) -> None: ...

    @classmethod
    def load(cls, path: Path) -> Self: ...
