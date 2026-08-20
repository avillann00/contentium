from fastapi import APIRouter, HTTPException, status
from sqlalchemy import or_, select

from app.deps import CurrentUser, DbSession
from app.models.user import User
from app.schemas.user import LoginIn, LoginOut, RegisterIn, UserOut
from app.services.security import hash_password, verify_password

router = APIRouter(prefix="/users", tags=["users"])


@router.get("/me/", response_model=UserOut)
async def me(current_user: CurrentUser):
    """Reuses the NextAuth JWT bridge for identity, so this works uniformly for
    both the Google and credentials login paths (unlike the NextAuth-signed JWT
    payload itself, which is only ever populated from the credentials login
    response)."""
    return UserOut.model_validate(current_user)


@router.post("/register/", status_code=status.HTTP_201_CREATED)
async def register(payload: RegisterIn, db: DbSession):
    existing = await db.execute(
        select(User).where(or_(User.email == payload.email, User.username == payload.username))
    )
    if existing.scalar_one_or_none() is not None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="A user with that email or username already exists.",
        )

    user = User(
        email=payload.email,
        username=payload.username,
        first_name=payload.first_name,
        last_name=payload.last_name,
        hashed_password=hash_password(payload.password),
    )
    db.add(user)
    await db.commit()

    return {"message": "User successfully registered."}


@router.post("/login/", response_model=LoginOut)
async def login(payload: LoginIn, db: DbSession):
    """Validates credentials only. The frontend's NextAuth CredentialsProvider is the
    actual token issuer (it re-signs its own JWT); this endpoint never has, and should
    not gain, a real bearer-token contract of its own."""
    result = await db.execute(select(User).where(User.username == payload.username))
    user = result.scalar_one_or_none()

    if user is None or user.hashed_password is None or not verify_password(payload.password, user.hashed_password):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Unable to login with provided credentials")

    if not user.is_active:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="User is inactive.")

    return LoginOut(user=UserOut.model_validate(user))
