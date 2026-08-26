import stripe
from fastapi import APIRouter, HTTPException, Request, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.deps import CurrentUser, DbSession
from app.models.user import User

router = APIRouter(prefix="/payments", tags=["payments"])
settings = get_settings()
stripe.api_key = settings.stripe_secret_key

ACTIVE_SUBSCRIPTION_STATUSES = {"active", "trialing"}


async def _set_is_pro(db: AsyncSession, user_id: str | None, is_pro: bool) -> None:
    if not user_id:
        return
    result = await db.execute(select(User).where(User.id == int(user_id)))
    user = result.scalar_one_or_none()
    if user is not None:
        user.is_pro = is_pro
        await db.commit()


@router.post("/stripe/create-checkout-session/")
async def create_checkout_session(current_user: CurrentUser):
    try:
        session = stripe.checkout.Session.create(
            payment_method_types=["card"],
            mode="subscription",
            line_items=[{"price": settings.stripe_price_id, "quantity": 1}],
            customer_email=current_user.email,
            success_url=settings.stripe_success_url,
            cancel_url=settings.stripe_cancel_url,
            metadata={"user_id": str(current_user.id)},
            # Checkout Session metadata does NOT propagate to the Subscription it
            # creates — this is what lets later subscription-lifecycle webhook
            # events (cancel/renewal) identify the user the same way.
            subscription_data={"metadata": {"user_id": str(current_user.id)}},
        )
        return {"url": session.url}
    except Exception as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))


@router.post("/stripe/webhook/")
async def stripe_webhook(request: Request, db: DbSession):
    payload = await request.body()
    sig_header = request.headers.get("stripe-signature")

    try:
        event = stripe.Webhook.construct_event(payload, sig_header, settings.stripe_secret_webhook)
    except (ValueError, stripe.error.SignatureVerificationError):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST)

    obj = event["data"]["object"]
    event_type = event["type"]
    user_id = obj.get("metadata", {}).get("user_id")

    if event_type == "checkout.session.completed":
        await _set_is_pro(db, user_id, True)
    elif event_type == "customer.subscription.deleted":
        await _set_is_pro(db, user_id, False)
    elif event_type == "customer.subscription.updated":
        await _set_is_pro(db, user_id, obj.get("status") in ACTIVE_SUBSCRIPTION_STATUSES)

    return {"status": "ok"}
