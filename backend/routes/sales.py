import datetime as dt
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

import models, schemas
from database import get_db
from routes.stock import get_stock_for_date

router = APIRouter(prefix="/sales", tags=["Sales"])


@router.post("/", response_model=schemas.SaleOut)
def add_sale(data: schemas.SaleCreate, db: Session = Depends(get_db)):
    day = data.date or dt.date.today()

    if not db.get(models.Vegetable, data.vegetable_id):
        raise HTTPException(status_code=404, detail="Vegetable not found")
    if data.customer_id and not db.get(models.Customer, data.customer_id):
        raise HTTPException(status_code=404, detail="Customer not found")
    if data.payment_method == "udhaar" and not data.customer_id:
        raise HTTPException(status_code=400, detail="Choose a customer for udhaar sale")

    # Check stock
    stock = get_stock_for_date(db, day)
    item = next((s for s in stock if s["vegetable_id"] == data.vegetable_id), None)
    available = item["remaining"] if item else 0
    if data.quantity > available:
        raise HTTPException(
            status_code=400,
            detail=f"Not enough stock. Available: {available}",
        )

    sale = models.Sale(
        date=day,
        vegetable_id=data.vegetable_id,
        quantity=data.quantity,
        price=data.price,
        customer_id=data.customer_id,
        payment_method=data.payment_method,
    )
    db.add(sale)

    # Udhaar sale: record the credit in the same save
    if data.payment_method == "udhaar":
        db.add(models.Udhaar(
            customer_id=data.customer_id,
            amount=round(data.quantity * data.price, 2),
            type="given",
            date=day,
        ))

    db.commit()
    db.refresh(sale)
    return sale


@router.get("/", response_model=list[schemas.SaleOut])
def list_sales(date: dt.date | None = None, db: Session = Depends(get_db)):
    query = db.query(models.Sale)
    if date:
        query = query.filter(models.Sale.date == date)
    return query.order_by(models.Sale.id.desc()).all()


@router.delete("/{sale_id}")
def delete_sale(sale_id: int, db: Session = Depends(get_db)):
    sale = db.get(models.Sale, sale_id)
    if not sale:
        raise HTTPException(status_code=404, detail="Sale not found")
    db.delete(sale)
    db.commit()
    return {"message": "Deleted"}