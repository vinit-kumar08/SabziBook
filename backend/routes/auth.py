import os
import time
import hmac
import datetime as dt

import jwt
from dotenv import load_dotenv
from fastapi import APIRouter, Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel

load_dotenv()

SECRET_KEY = os.getenv("SECRET_KEY")
SHOP_PASSWORD = os.getenv("SHOP_PASSWORD")
if not SECRET_KEY or not SHOP_PASSWORD:
    raise RuntimeError("Set SECRET_KEY and SHOP_PASSWORD in backend/.env")

TOKEN_DAYS = 30
MAX_FAILS = 10          # wrong attempts allowed...
WINDOW_SECONDS = 600    # ...within 10 minutes

router = APIRouter(prefix="/auth", tags=["Auth"])
bearer = HTTPBearer(auto_error=False)
failed_attempts: list[float] = []


class LoginRequest(BaseModel):
    password: str


def make_token() -> str:
    payload = {
        "sub": "shopkeeper",
        "exp": dt.datetime.now(dt.timezone.utc) + dt.timedelta(days=TOKEN_DAYS),
    }
    return jwt.encode(payload, SECRET_KEY, algorithm="HS256")


def require_login(credentials: HTTPAuthorizationCredentials | None = Depends(bearer)):
    """Add this to any route that must be private."""
    if credentials is None:
        raise HTTPException(status_code=401, detail="Login required")
    try:
        jwt.decode(credentials.credentials, SECRET_KEY, algorithms=["HS256"])
    except jwt.PyJWTError:
        raise HTTPException(status_code=401, detail="Invalid or expired login")


@router.post("/login")
def login(data: LoginRequest):
    now = time.time()
    failed_attempts[:] = [t for t in failed_attempts if now - t < WINDOW_SECONDS]
    if len(failed_attempts) >= MAX_FAILS:
        raise HTTPException(status_code=429, detail="Too many wrong attempts. Try again in 10 minutes.")

    # compare_digest avoids leaking information through response timing
    if not hmac.compare_digest(data.password.encode(), SHOP_PASSWORD.encode()):
        failed_attempts.append(now)
        raise HTTPException(status_code=401, detail="Wrong password")

    return {"token": make_token()}