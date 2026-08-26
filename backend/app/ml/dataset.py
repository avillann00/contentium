from dataclasses import dataclass, field

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.ml.features import METRICS, SnapshotRow, build_training_examples
from app.models.social import ConnectionStat

MIN_ROWS_FOR_TRAINING = 30
MIN_CONNECTIONS_FOR_TRAINING = 5


@dataclass
class Dataset:
    X: list[dict[str, float]] = field(default_factory=list)
    y: dict[str, list[float]] = field(default_factory=lambda: {metric: [] for metric in METRICS})
    groups: list[int] = field(default_factory=list)  # connection_id per row, for entity-aware splitting

    @property
    def n_rows(self) -> int:
        return len(self.X)

    @property
    def n_connections(self) -> int:
        return len(set(self.groups))


def examples_by_connection_to_dataset(
    examples_by_connection: dict[int, list[tuple[dict[str, float], dict[str, float]]]],
) -> Dataset:
    dataset = Dataset()
    for connection_id, examples in examples_by_connection.items():
        for features, targets in examples:
            dataset.X.append(features)
            dataset.groups.append(connection_id)
            for metric in METRICS:
                dataset.y[metric].append(targets[metric])
    return dataset


async def build_real_dataset(db: AsyncSession) -> Dataset:
    result = await db.execute(
        select(ConnectionStat).order_by(ConnectionStat.connection_id, ConnectionStat.snapshot_date.asc())
    )
    rows = result.scalars().all()

    history_by_connection: dict[int, list[SnapshotRow]] = {}
    for row in rows:
        history_by_connection.setdefault(row.connection_id, []).append(
            {"snapshot_date": row.snapshot_date, "stats": row.stats}
        )

    examples_by_connection = {
        connection_id: build_training_examples(history)
        for connection_id, history in history_by_connection.items()
    }
    return examples_by_connection_to_dataset(examples_by_connection)
