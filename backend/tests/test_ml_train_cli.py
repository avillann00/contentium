from app.ml import train
from app.ml.dataset import Dataset


class _FakeSessionCtx:
    async def __aenter__(self):
        return None

    async def __aexit__(self, *exc):
        return False


async def test_run_is_a_noop_below_minimum_thresholds(monkeypatch, capsys):
    small_dataset = Dataset()
    small_dataset.X = [{"a": 1.0}]
    small_dataset.groups = [1]
    for metric in small_dataset.y:
        small_dataset.y[metric] = [0.0]

    async def fake_build_real_dataset(db):
        return small_dataset

    monkeypatch.setattr(train, "AsyncSessionLocal", lambda: _FakeSessionCtx())
    monkeypatch.setattr(train, "build_real_dataset", fake_build_real_dataset)

    await train._run()

    captured = capsys.readouterr()
    assert "skipping training" in captured.out
