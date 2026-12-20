import datetime as dt
from collections import defaultdict
from statistics import mean

from fastapi import APIRouter, Depends
from sqlalchemy import func
from sqlalchemy.orm import Session

import models
from database import get_db

router = APIRouter(prefix="/suggestions", tags=["Suggestions"])

LOOKBACK_DAYS = 30
RECENT_DAYS = 14


@router.get("/buying")
def buying_suggestion(for_date: dt.date | None = None, db: Session = Depends(get_db)):
    """How much of each vegetable to buy. Default: for tomorrow."""
    today = dt.date.today()
    target = for_date or today + dt.timedelta(days=1)
    start = today - dt.timedelta(days=LOOKBACK_DAYS)

    bought_rows = (
        db.query(
            models.Purchase.vegetable_id,
            models.Purchase.date,
            func.sum(models.Purchase.quantity),
            func.sum(models.Purchase.total),
        )
        .filter(models.Purchase.date >= start, models.Purchase.date < today)
        .group_by(models.Purchase.vegetable_id, models.Purchase.date)
        .all()
    )
    sold_rows = (
        db.query(
            models.Sale.vegetable_id,
            models.Sale.date,
            func.sum(models.Sale.quantity),
        )
        .filter(models.Sale.date >= start, models.Sale.date < today)
        .group_by(models.Sale.vegetable_id, models.Sale.date)
        .all()
    )
    sold = {(vid, d): qty for vid, d, qty in sold_rows}

    history = defaultdict(list)
    all_dates = set()
    for vid, d, qty, total in bought_rows:
        all_dates.add(d)
        history[vid].append({
            "date": d,
            "bought": qty,
            "sold": sold.get((vid, d), 0),
            "rate": total / qty,
        })

    suggestions = []
    for vid, days in history.items():
        days.sort(key=lambda x: x["date"])
        if (today - days[-1]["date"]).days > 7:
            continue   # not bought for a week, probably out of season

        veg = db.get(models.Vegetable, vid)

        # Demand per day (sold-out days are corrected upward)
        soldout_days = 0
        demands = []
        leftovers = []
        for day in days:
            demand = day["sold"]
            if day["sold"] >= 0.97 * day["bought"]:
                soldout_days += 1
                demand = day["sold"] * 1.15
            demands.append((day["date"], demand))
            leftovers.append((day["bought"] - day["sold"]) / day["bought"])

        recent = demands[-RECENT_DAYS:]
        same_weekday = [d for dt_, d in recent if dt_.weekday() == target.weekday()]
        if len(same_weekday) >= 2:
            base = mean(same_weekday)
            basis = f"average of {len(same_weekday)} recent {target.strftime('%A')}s"
        else:
            base = mean(d for _, d in recent)
            basis = f"average of last {len(recent)} days"

        soldout_rate = soldout_days / len(days)
        avg_leftover = mean(leftovers)

        buffer = 0.0
        notes = [basis]
        if soldout_rate >= 0.3:
            buffer = 0.10
            notes.append("often sells out, added 10% extra")
        if avg_leftover > 0.2:
            notes.append(f"usually {round(avg_leftover * 100)}% is left unsold, do not overbuy")

        quantity = max(1, round(base * (1 + buffer)))

        # Rate trend
        last_rate = days[-1]["rate"]
        avg_rate = mean(d["rate"] for d in days[-7:])
        trend = (last_rate - avg_rate) / avg_rate * 100
        rate_note = None
        if trend > 10:
            rate_note = f"Last rate is {round(trend)}% above your recent average, consider buying a bit less"
        elif trend < -10:
            rate_note = f"Last rate is {round(abs(trend))}% below your recent average, good time to buy"

        n = len(days)
        suggestions.append({
            "vegetable_id": vid,
            "vegetable": veg.name,
            "suggested_quantity": quantity,
            "avg_sold_per_day": round(mean(d["sold"] for d in days), 1),
            "last_rate": round(last_rate, 2),
            "rate_note": rate_note,
            "confidence": "low" if n < 3 else "medium" if n < 7 else "good",
            "days_of_history": n,
            "reason": ", ".join(notes),
        })

    suggestions.sort(key=lambda x: x["suggested_quantity"], reverse=True)

    message = None
    if len(all_dates) < 3:
        message = "Very little history yet. Suggestions will get better after a week of daily entries."

    return {
        "for_date": target,
        "days_of_data": len(all_dates),
        "message": message,
        "suggestions": suggestions,
    }