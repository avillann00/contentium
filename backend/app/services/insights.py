from typing import Literal, TypedDict


class InsightItem(TypedDict):
    id: str
    tone: Literal["positive", "neutral", "info"]
    message: str


class _Snapshot(TypedDict):
    snapshot_date: object
    stats: dict


def generate_insights(current_stats: dict, history: list[_Snapshot]) -> list[InsightItem]:
    """Pure and deterministic by design — no DB/HTTP calls, no external API. This
    is the intended swap point for a future LLM-backed generator with the same
    signature; call sites should never need to change.

    `history` is chronologically ascending: [{"snapshot_date": date, "stats": {...}}, ...].
    Each rule below is independently guarded on the data it needs, so the
    function degrades gracefully from as little as zero/one snapshots (only the
    cold-start and views-per-video rules can fire) up through a full history.
    """
    insights: list[InsightItem] = []

    if len(history) < 2:
        insights.append({
            "id": "cold_start",
            "tone": "info",
            "message": "Not enough history yet — insights get richer the more often you check in. Come back after your next visit to see trends.",
        })

    videos = current_stats.get("videos")
    views = current_stats.get("views")
    if videos and views is not None:
        avg = views / videos
        if avg < 1_000:
            tier = "there's room to grow your reach per video"
        elif avg < 10_000:
            tier = "solid reach for your upload volume"
        else:
            tier = "strong reach for your upload volume"
        insights.append({
            "id": "views_per_video",
            "tone": "neutral",
            "message": f"You're averaging {avg:,.0f} views per upload — {tier}.",
        })

    if len(history) >= 2:
        prev_stats = history[-2]["stats"]
        latest_stats = history[-1]["stats"]

        prev_subs = prev_stats.get("subscribers")
        latest_subs = latest_stats.get("subscribers")
        if prev_subs is not None and latest_subs is not None:
            delta = latest_subs - prev_subs
            if delta != 0:
                tone: Literal["positive", "neutral"] = "positive" if delta > 0 else "neutral"
                pct_phrase = f" (up {delta / prev_subs * 100:.1f}%)" if prev_subs > 0 and delta > 0 else ""
                sign = "+" if delta > 0 else "- "
                insights.append({
                    "id": "subscriber_change",
                    "tone": tone,
                    "message": f"{sign}{abs(delta)} subscribers since your last check-in{pct_phrase}.",
                })

        if len(history) >= 3:
            first_subs = history[0]["stats"].get("subscribers")
            if first_subs is not None and latest_subs is not None:
                trend_delta = latest_subs - first_subs
                trend_sign = "+" if trend_delta > 0 else "- " if trend_delta < 0 else ""
                insights.append({
                    "id": "subscriber_trend",
                    "tone": "positive" if trend_delta > 0 else "neutral",
                    "message": f"{trend_sign}{abs(trend_delta)} subscribers since you connected this account.",
                })

        prev_videos = prev_stats.get("videos")
        latest_videos = latest_stats.get("videos")
        if prev_videos is not None and latest_videos is not None:
            video_delta = latest_videos - prev_videos
            if video_delta > 0:
                insights.append({
                    "id": "new_uploads",
                    "tone": "info",
                    "message": f"You published {video_delta} new video{'s' if video_delta != 1 else ''} since your last check-in.",
                })

        prev_views = prev_stats.get("views")
        latest_views = latest_stats.get("views")
        if prev_views and latest_views is not None and prev_subs and latest_subs is not None:
            views_growth = (latest_views - prev_views) / prev_views
            subs_growth = (latest_subs - prev_subs) / prev_subs
            if views_growth > subs_growth and views_growth > 0:
                insights.append({
                    "id": "views_vs_subscribers",
                    "tone": "positive",
                    "message": "Your views are growing faster than your subscribers — recent content is reaching more people than usual.",
                })
            elif subs_growth > views_growth and subs_growth > 0:
                insights.append({
                    "id": "views_vs_subscribers",
                    "tone": "positive",
                    "message": "New subscribers are outpacing your view growth — discovery is working, keep an eye on engagement.",
                })

    return insights
