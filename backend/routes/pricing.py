from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
import datetime as dt

import models, schemas
from database import get_db
from routes.stock import get_stock_for_date

router = APIRouter(prefix="/pricing", tags=["Pricing"])


def calculate_price(buying_rate, transport_per_kg, wastage_percent, profit_percent):
    cost = buying_rate + transport_per_kg
    cost_with_wastage = cost / (1 - wastage_percent / 100)
    selling_price = cost_with_wastage * (1 + profit_percent / 100)
    return {
        "buying_rate": buying_rate,
        "transport_per_kg": transport_per_kg,
        "cost_per_kg": round(cost, 2),
        "cost_after_wastage": round(cost_with_wastage, 2),
        "selling_price": round(selling_price, 2),
        "profit_per_kg": round(selling_price - cost_with_wastage, 2),
    }


@router.post("/calculate")
def calculate(data: schemas.PriceRequest):
    return calculate_price(
        data.buying_rate,
        data.transport_per_kg,
        data.wastage_percent,
        data.profit_percent,
    )


@router.get("/suggest-today")
def suggest_today(transport_per_kg: float = 1, db: Session = Depends(get_db)):
    """Suggested selling price for every vegetable bought today,
    using each vegetable's own profit % and wastage %."""
    stock = get_stock_for_date(db, dt.date.today())
    result = []
    for s in stock:
        if s["bought"] <= 0:
            continue
        veg = db.get(models.Vegetable, s["vegetable_id"])
        price = calculate_price(
            s["avg_buy_rate"],
            transport_per_kg,
            veg.wastage_percent,
            veg.profit_percent,
        )
        result.append({
            "vegetable": veg.name,
            "profit_percent": veg.profit_percent,
            "wastage_percent": veg.wastage_percent,
            **price,
        })
    return result