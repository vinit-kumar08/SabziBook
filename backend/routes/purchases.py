import datetime as dt
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func
from sqlalchemy.orm import Session

import models, schemas
from database import get_db

router = APIRouter(prefix="/purchases", tags=["Purchases"])


@router.post("/", response_model=schemas.PurchaseOut)
def add_purchase(data: schemas.PurchaseCreate, db: Session = Depends(get_db)):
    veg = db.get(models.Vegetable, data.vegetable_id)
    if not veg:
        raise HTTPException(status_code=404, detail="Vegetable not found")

    purchase = models.Purchase(
        date=data.date or dt.date.today(),
        vegetable_id=data.vegetable_id,
        quantity=data.quantity,
        rate=data.rate,
        total=round(data.quantity * data.rate, 2),
    )
    db.add(purchase)
    db.commit()
    db.refresh(purchase)
    return purchase


@router.get("/", response_model=list[schemas.PurchaseOut])
def list_purchases(date: dt.date | None = None, db: Session = Depends(get_db)):
    """All purchases, or only one day's list: /purchases/?date=2026-12-19"""
    query = db.query(models.Purchase)
    if date:
        query = query.filter(models.Purchase.date == date)
    return query.order_by(models.Purchase.date.desc(), models.Purchase.id.desc()).all()


@router.get("/today")
def today_summary(db: Session = Depends(get_db)):
    today = dt.date.today()
    items = db.query(models.Purchase).filter(models.Purchase.date == today).all()
    total_spent = db.query(func.sum(models.Purchase.total)).filter(
        models.Purchase.date == today
    ).scalar() or 0

    return {
        "date": today,
        "total_spent": total_spent,
        "items": [schemas.PurchaseOut.model_validate(i) for i in items],
    }


@router.put("/{purchase_id}", response_model=schemas.PurchaseOut)
def update_purchase(purchase_id: int, data: schemas.PurchaseCreate, db: Session = Depends(get_db)):
    purchase = db.get(models.Purchase, purchase_id)
    if not purchase:
        raise HTTPException(status_code=404, detail="Purchase not found")

    purchase.vegetable_id = data.vegetable_id
    purchase.quantity = data.quantity
    purchase.rate = data.rate
    purchase.total = round(data.quantity * data.rate, 2)
    if data.date:
        purchase.date = data.date
    db.commit()
    db.refresh(purchase)
    return purchase


@router.delete("/{purchase_id}")
def delete_purchase(purchase_id: int, db: Session = Depends(get_db)):
    purchase = db.get(models.Purchase, purchase_id)
    if not purchase:
        raise HTTPException(status_code=404, detail="Purchase not found")
    db.delete(purchase)
    db.commit()
    return {"message": "Deleted"}