from datetime import datetime

from pydantic import BaseModel, ConfigDict, EmailStr


class RegisterIn(BaseModel):
    email: EmailStr
    username: str
    password: str
    first_name: str
    last_name: str


class LoginIn(BaseModel):
    username: str
    password: str


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    username: str
    email: EmailStr
    first_name: str
    last_name: str
    is_pro: bool
    created_at: datetime


class LoginOut(BaseModel):
    user: UserOut
