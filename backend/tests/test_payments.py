from unittest.mock import MagicMock, patch

from sqlalchemy import select

from app.models.user import User


async def test_create_checkout_session_success(client, auth_header):
    fake_session = MagicMock(id="cs_test_123")
    with patch("app.routers.payments.stripe.checkout.Session.create", return_value=fake_session):
        response = await client.post(
            "/payments/stripe/create-checkout-session/", headers=auth_header("payer@example.com")
        )

    assert response.status_code == 200
    assert response.json() == {"sessionId": "cs_test_123"}


async def test_create_checkout_session_stripe_error_returns_400(client, auth_header):
    with patch("app.routers.payments.stripe.checkout.Session.create", side_effect=Exception("boom")):
        response = await client.post(
            "/payments/stripe/create-checkout-session/", headers=auth_header("payer2@example.com")
        )

    assert response.status_code == 400


async def test_webhook_bad_signature_rejected(client):
    with patch("app.routers.payments.stripe.Webhook.construct_event", side_effect=ValueError("bad sig")):
        response = await client.post("/payments/stripe/webhook/", content=b"{}")

    assert response.status_code == 400


async def test_webhook_checkout_completed_marks_user_pro(client, db_session, auth_header):
    await client.get("/socials/connections/", headers=auth_header("proupgrade@example.com"))
    user = (
        await db_session.execute(select(User).where(User.email == "proupgrade@example.com"))
    ).scalar_one()
    assert user.is_pro is False

    event = {
        "type": "checkout.session.completed",
        "data": {"object": {"metadata": {"user_id": str(user.id)}}},
    }
    with patch("app.routers.payments.stripe.Webhook.construct_event", return_value=event):
        response = await client.post(
            "/payments/stripe/webhook/", content=b"{}", headers={"stripe-signature": "sig"}
        )

    assert response.status_code == 200
    await db_session.refresh(user)
    assert user.is_pro is True
