import os
import time

# Shop runs on Indian time. Hosting servers use UTC, which would give the wrong "today".
os.environ.setdefault("TZ", "Asia/Kolkata")
if hasattr(time, "tzset"):      # Linux servers only; Windows already uses your PC's time
    time.tzset()

from fastapi import Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware
from database import engine, Base
import models
from routes import (
    auth, vegetables, purchases, stock, sales, pricing,
    dashboard, customers, udhaar, suggestions, ai,
)
from routes.auth import require_login

Base.metadata.create_all(bind=engine)

app = FastAPI(title="SabziBook AI")

origins = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:8081",      # Expo web
    "http://127.0.0.1:8081",
    "http://localhost:19006",     # older Expo web port
    "http://127.0.0.1:19006",
]
frontend_url = os.getenv("FRONTEND_URL")        # set this after deploying the frontend
if frontend_url:
    origins.append(frontend_url.rstrip("/"))

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_origin_regex=r"http://(localhost|127\.0\.0\.1):\d+",   # any local port
    allow_methods=["*"],
    allow_headers=["*"],
)

protected = [Depends(require_login)]

app.include_router(auth.router)                       # login is open
app.include_router(vegetables.router, dependencies=protected)
app.include_router(purchases.router, dependencies=protected)
app.include_router(stock.router, dependencies=protected)
app.include_router(sales.router, dependencies=protected)
app.include_router(pricing.router, dependencies=protected)
app.include_router(dashboard.router, dependencies=protected)
app.include_router(customers.router, dependencies=protected)
app.include_router(udhaar.router, dependencies=protected)
app.include_router(suggestions.router, dependencies=protected)
app.include_router(ai.router, dependencies=protected)


@app.get("/")
def home():
    return {"message": "SabziBook AI backend is running"}