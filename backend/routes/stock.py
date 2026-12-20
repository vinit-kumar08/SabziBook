import datetime as dt
from fastapi import APIRouter, Depends
from sqlalchemy import func
from sqlalchemy.orm import Session

import models
from database import get_db

router = APIRouter(prefix="/stock", tags=["Stock"])


def get_stock_for_date(db: Session, day: dt.date):
    bought_rows = (
        db.query(
            models.Purchase.vegetable_id,
            func.sum(models.Purchase.quantity),
            func.sum(models.Purchase.total),
        )
        .filter(models.Purchase.date == day)
        .group_by(models.Purchase.vegetable_id)
        .all()
    )
    sold_rows = (
        db.query(models.Sale.vegetable_id, func.sum(models.Sale.quantity))
        .filter(models.Sale.date == day)
        .group_by(models.Sale.vegetable_id)
        .all()
    )

    bought = {vid: (qty, total) for vid, qty, total in bought_rows}
    sold = {vid: qty for vid, qty in sold_rows}

    result = []
    for veg in db.query(models.Vegetable).order_by(models.Vegetable.name).all():
        b_qty, b_total = bought.get(veg.id, (0, 0))
        s_qty = sold.get(veg.id, 0)
        if b_qty == 0 and s_qty == 0:
            continue
        result.append({
            "vegetable_id": veg.id,
            "name": veg.name,
            "bought": b_qty,
            "sold": s_qty,
            "remaining": round(b_qty - s_qty, 2),
            "avg_buy_rate": round(b_total / b_qty, 2) if b_qty else 0,
        })
    return result


@router.get("/")
def stock(date: dt.date | None = None, db: Session = Depends(get_db)):
    day = date or dt.date.today()
    return {"date": day, "stock": get_stock_for_date(db, day)}