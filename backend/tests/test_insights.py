from datetime import date

from app.services.insights import generate_insights


def _snap(day: int, subscribers: int, videos: int, views: int) -> dict:
    return {"snapshot_date": date(2026, 8, day), "stats": {"subscribers": subscribers, "videos": videos, "views": views}}


def test_no_history_returns_only_cold_start():
    result = generate_insights({}, [])
    ids = [item["id"] for item in result]
    assert ids == ["cold_start"]


def test_one_snapshot_adds_views_per_video_alongside_cold_start():
    current_stats = {"subscribers": 100, "videos": 5, "views": 5000}
    result = generate_insights(current_stats, [_snap(1, 100, 5, 5000)])
    ids = {item["id"] for item in result}
    assert ids == {"cold_start", "views_per_video"}


def test_zero_videos_skips_views_per_video_without_dividing_by_zero():
    current_stats = {"subscribers": 100, "videos": 0, "views": 0}
    result = generate_insights(current_stats, [])
    ids = {item["id"] for item in result}
    assert "views_per_video" not in ids


def test_two_snapshots_no_longer_shows_cold_start():
    history = [_snap(1, 100, 5, 5000), _snap(2, 110, 5, 5500)]
    result = generate_insights(history[-1]["stats"], history)
    ids = {item["id"] for item in result}
    assert "cold_start" not in ids


def test_subscriber_increase_is_positive_tone_with_percent():
    history = [_snap(1, 100, 5, 5000), _snap(2, 110, 5, 5500)]
    result = generate_insights(history[-1]["stats"], history)
    item = next(i for i in result if i["id"] == "subscriber_change")
    assert item["tone"] == "positive"
    assert "+10" in item["message"]
    assert "10.0%" in item["message"]


def test_subscriber_decrease_is_neutral_tone():
    history = [_snap(1, 100, 5, 5000), _snap(2, 95, 5, 5000)]
    result = generate_insights(history[-1]["stats"], history)
    item = next(i for i in result if i["id"] == "subscriber_change")
    assert item["tone"] == "neutral"
    assert "- 5 subscribers" in item["message"]


def test_no_subscriber_change_omits_the_item():
    history = [_snap(1, 100, 5, 5000), _snap(2, 100, 5, 5000)]
    result = generate_insights(history[-1]["stats"], history)
    ids = {item["id"] for item in result}
    assert "subscriber_change" not in ids


def test_subscriber_trend_needs_at_least_three_snapshots():
    two_snapshots = [_snap(1, 100, 5, 5000), _snap(2, 110, 5, 5500)]
    result_two = generate_insights(two_snapshots[-1]["stats"], two_snapshots)
    assert "subscriber_trend" not in {i["id"] for i in result_two}

    three_snapshots = two_snapshots + [_snap(3, 120, 5, 6000)]
    result_three = generate_insights(three_snapshots[-1]["stats"], three_snapshots)
    trend_item = next(i for i in result_three if i["id"] == "subscriber_trend")
    assert "+20" in trend_item["message"]


def test_negative_trend_has_a_space_after_the_minus_sign():
    history = [_snap(1, 100, 5, 5000), _snap(2, 90, 5, 5000), _snap(3, 19, 5, 5000)]
    result = generate_insights(history[-1]["stats"], history)
    trend_item = next(i for i in result if i["id"] == "subscriber_trend")
    assert "- 81 subscribers" in trend_item["message"]


def test_new_uploads_detected_when_video_count_increases():
    history = [_snap(1, 100, 5, 5000), _snap(2, 100, 7, 5000)]
    result = generate_insights(history[-1]["stats"], history)
    item = next(i for i in result if i["id"] == "new_uploads")
    assert "2 new videos" in item["message"]


def test_no_new_uploads_omits_the_item():
    history = [_snap(1, 100, 5, 5000), _snap(2, 100, 5, 5000)]
    result = generate_insights(history[-1]["stats"], history)
    ids = {item["id"] for item in result}
    assert "new_uploads" not in ids


def test_views_growing_faster_than_subscribers():
    # subs +5% (100 -> 105), views +100% (5000 -> 10000)
    history = [_snap(1, 100, 5, 5000), _snap(2, 105, 5, 10000)]
    result = generate_insights(history[-1]["stats"], history)
    item = next(i for i in result if i["id"] == "views_vs_subscribers")
    assert "views are growing faster" in item["message"]


def test_subscribers_growing_faster_than_views():
    # subs +50% (100 -> 150), views +5% (5000 -> 5250)
    history = [_snap(1, 100, 5, 5000), _snap(2, 150, 5, 5250)]
    result = generate_insights(history[-1]["stats"], history)
    item = next(i for i in result if i["id"] == "views_vs_subscribers")
    assert "New subscribers are outpacing" in item["message"]


def test_result_is_never_empty_even_with_no_data():
    assert len(generate_insights({}, [])) >= 1
