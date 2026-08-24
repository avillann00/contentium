import random
from datetime import date, timedelta

from app.ml.dataset import Dataset, examples_by_connection_to_dataset
from app.ml.features import SnapshotRow, build_training_examples


def _generate_channel_history(days: int, rng: random.Random) -> list[SnapshotRow]:
    subs = rng.randint(50, 5000)
    videos = rng.randint(5, 50)
    views = subs * rng.randint(20, 200)

    history: list[SnapshotRow] = []
    start = date(2026, 1, 1)
    for day in range(days):
        subs += max(0, round(rng.gauss(subs * 0.01, subs * 0.02 + 1)))
        views += max(0, round(rng.gauss(views * 0.015, views * 0.03 + 5)))
        if rng.random() < 0.1:
            videos += 1
            views += round(views * 0.02)  # small bump from a fresh upload
        history.append(
            {
                "snapshot_date": start + timedelta(days=day),
                "stats": {"subscribers": subs, "videos": videos, "views": views},
            }
        )
    return history


def generate_synthetic_dataset(n_connections: int = 20, days: int = 60, seed: int | None = None) -> Dataset:
    """Fake multi-week channel histories for exercising the training pipeline
    end to end before real data is plentiful.

    PIPELINE SMOKE-TESTING ONLY. A model trained on this has learned our own
    growth-curve assumptions back, not reality — never pass this dataset into
    a promotion-eligible evaluation, and never surface anything trained on it
    to a real user.
    """
    rng = random.Random(seed)
    examples_by_connection = {
        connection_id: build_training_examples(_generate_channel_history(days, rng))
        for connection_id in range(n_connections)
    }
    return examples_by_connection_to_dataset(examples_by_connection)
