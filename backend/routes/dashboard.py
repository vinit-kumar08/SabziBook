import datetime as dt
from fastapi import APIRouter, Depends
from sqlalchemy import func
from sqlalchemy.orm import Session

import models
from database import get_db
from routes.stock import get_stock_for_date

router = APIRouter(prefix="/dashboard", tags=["Dashboard"])


def sales_total(db: Session, day: dt.date):
    return (
        db.query(func.sum(models.Sale.quantity * models.Sale.price))
        .filter(models.Sale.date == day)
        .scalar()
        or 0
    )


def spent_total(db: Session, day: dt.date):
    return (
        db.query(func.sum(models.Purchase.total))
        .filter(models.Purchase.date == day)
        .scalar()
        or 0
    )


@router.get("/")
def dashboard(db: Session = Depends(get_db)):
    today = dt.date.today()
    stock = get_stock_for_date(db, today)

    total_spent = spent_total(db, today)
    total_sales = sales_total(db, today)

    # Profit = selling revenue - what the SOLD vegetables cost us
    cost_of_sold = sum(s["sold"] * s["avg_buy_rate"] for s in stock)
    profit = total_sales - cost_of_sold

    # Money still lying in unsold vegetables
    unsold_value = sum(s["remaining"] * s["avg_buy_rate"] for s in stock)

    # Pending udhaar = total given - total paid (all customers, all time)
    given = (
        db.query(func.sum(models.Udhaar.amount))
        .filter(models.Udhaar.type == "given")
        .scalar()
        or 0
    )
    paid = (
        db.query(func.sum(models.Udhaar.amount))
        .filter(models.Udhaar.type == "paid")
        .scalar()
        or 0
    )

    # Top 5 selling vegetables in the last 7 days
    week_start = today - dt.timedelta(days=6)
    top_rows = (
        db.query(
            models.Vegetable.name,
            func.sum(models.Sale.quantity),
            func.sum(models.Sale.quantity * models.Sale.price),
        )
        .join(models.Sale, models.Sale.vegetable_id == models.Vegetable.id)
        .filter(models.Sale.date >= week_start)
        .group_by(models.Vegetable.name)
        .order_by(func.sum(models.Sale.quantity).desc())
        .limit(5)
        .all()
    )
    top_selling = [
        {"name": name, "quantity_sold": round(qty, 2), "revenue": round(rev, 2)}
        for name, qty, rev in top_rows
    ]

    # Last 7 days trend (useful for a chart later)
    trend = []
    for i in range(6, -1, -1):
        day = today - dt.timedelta(days=i)
        trend.append({
            "date": day,
            "spent": round(spent_total(db, day), 2),
            "sales": round(sales_total(db, day), 2),
        })

        # Money received today, split by how it came
    sales_by_method = dict(
        db.query(models.Sale.payment_method, func.sum(models.Sale.quantity * models.Sale.price))
        .filter(models.Sale.date == today)
        .group_by(models.Sale.payment_method)
        .all()
    )
    paid_by_method = dict(
        db.query(models.Udhaar.method, func.sum(models.Udhaar.amount))
        .filter(models.Udhaar.date == today, models.Udhaar.type == "paid")
        .group_by(models.Udhaar.method)
        .all()
    )
    payments = {
        "cash_received": round((sales_by_method.get("cash") or 0) + (paid_by_method.get("cash") or 0), 2),
        "upi_received": round((sales_by_method.get("upi") or 0) + (paid_by_method.get("upi") or 0), 2),
        "udhaar_given": round(sales_by_method.get("udhaar") or 0, 2),
    }

    return {
        "date": today,
        "total_spent": round(total_spent, 2),
        "total_sales": round(total_sales, 2),
        "profit": round(profit, 2),
        "unsold_stock_value": round(unsold_value, 2),
        "pending_udhaar": round(given - paid, 2),
        "top_selling": top_selling,
        "last_7_days": trend,
        "payments": payments,
    }