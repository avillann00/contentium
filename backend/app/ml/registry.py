import json
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path

from app.ml.models.xgboost_model import MetricRegressor

ARTIFACTS_DIR = Path(__file__).parent / "artifacts"
POINTER_PATH = ARTIFACTS_DIR / "current.json"


def save_candidate(metric: str, model: MetricRegressor, trained_at: str) -> Path:
    """Writes a trained candidate to disk without promoting it. Returns the
    artifact base path, for passing to `promote` if it wins evaluation.
    """
    path = ARTIFACTS_DIR / f"{metric}_{trained_at}"
    model.save(path)
    return path


@dataclass
class LoadedModels:
    models: dict[str, MetricRegressor]
    metadata: dict


def load_current() -> LoadedModels | None:
    """Returns None if nothing has ever been promoted - the expected state for
    a while, not an error.
    """
    if not POINTER_PATH.exists():
        return None
    pointer = json.loads(POINTER_PATH.read_text())
    models: dict[str, MetricRegressor] = {}
    for metric, entry in pointer.get("metrics", {}).items():
        artifact_path = Path(entry["path"])
        if artifact_path.with_suffix(".xgb.json").exists():
            models[metric] = MetricRegressor.load(artifact_path)
    if not models:
        return None
    return LoadedModels(models=models, metadata=pointer)


def promote(metric: str, candidate_path: Path, holdout_metrics: dict, dataset_stats: dict) -> None:
    """Atomically updates current.json's pointer for one metric only - each
    metric is promoted independently, so e.g. a promoted `subscribers` model
    can coexist with `videos`/`views` still falling back to the naive tier.
    Rollback is just pointing this back at a prior artifact (never deleted).
    """
    ARTIFACTS_DIR.mkdir(parents=True, exist_ok=True)
    pointer = json.loads(POINTER_PATH.read_text()) if POINTER_PATH.exists() else {"metrics": {}}
    pointer["metrics"][metric] = {
        "path": str(candidate_path),
        "promoted_at": datetime.now(timezone.utc).isoformat(),
        "holdout_metrics": holdout_metrics,
        "dataset_stats": dataset_stats,
    }

    tmp_path = POINTER_PATH.with_suffix(".json.tmp")
    tmp_path.write_text(json.dumps(pointer, indent=2))
    tmp_path.replace(POINTER_PATH)  # atomic rename on POSIX
