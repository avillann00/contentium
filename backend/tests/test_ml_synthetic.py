from app.ml.synthetic import generate_synthetic_dataset


def test_generate_synthetic_dataset_shape():
    ds = generate_synthetic_dataset(n_connections=5, days=15, seed=1)
    assert ds.n_connections == 5
    assert ds.n_rows == 5 * (15 - 1)
    assert set(ds.y.keys()) == {"subscribers", "videos", "views"}
    assert len(ds.y["subscribers"]) == ds.n_rows


def test_generate_synthetic_dataset_is_deterministic_with_seed():
    ds1 = generate_synthetic_dataset(n_connections=3, days=10, seed=99)
    ds2 = generate_synthetic_dataset(n_connections=3, days=10, seed=99)
    assert ds1.y["subscribers"] == ds2.y["subscribers"]


def test_generate_synthetic_dataset_values_are_non_degenerate():
    ds = generate_synthetic_dataset(n_connections=10, days=30, seed=5)
    assert any(v != 0.0 for v in ds.y["subscribers"])
