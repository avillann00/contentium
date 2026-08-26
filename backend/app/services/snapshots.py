from datetime import date, datetime, timezone

from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.social import ConnectionStat


async def capture_snapshot_if_needed(
    db: AsyncSession, connection_id: int, stats: dict, snapshot_date: date | None = None
) -> None:
    """Best-effort, race-safe (ON CONFLICT DO NOTHING keyed on the unique
    (connection_id, snapshot_date) constraint) insert-or-skip. `snapshot_date`
    is an injectable seam so tests can simulate "a different day" without
    freezing real time."""
    snapshot_date = snapshot_date or datetime.now(timezone.utc).date()
    stmt = (
        pg_insert(ConnectionStat)
        .values(connection_id=connection_id, snapshot_date=snapshot_date, stats=stats)
        .on_conflict_do_nothing(index_elements=["connection_id", "snapshot_date"])
    )
    await db.execute(stmt)
    await db.commit()
