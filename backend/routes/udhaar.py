import datetime as dt
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

import models, schemas
from database import get_db
from routes.customers import get_balances

router = APIRouter(prefix="/udhaar", tags=["Udhaar"])


@router.post("/", response_model=schemas.UdhaarOut)
def add_entry(data: schemas.UdhaarCreate, db: Session = Depends(get_db)):
    if not db.get(models.Customer, data.customer_id):
        raise HTTPException(status_code=404, detail="Customer not found")

    # A customer cannot pay back more than they owe
    if data.type == "paid":
        pending = get_balances(db).get(data.customer_id, 0)
        if data.amount > pending:
            raise HTTPException(
                status_code=400,
                detail=f"Customer only owes {round(pending, 2)}",
            )

    entry = models.Udhaar(
        customer_id=data.customer_id,
        amount=data.amount,
        type=data.type,
        method=data.method,          # new line
        date=data.date or dt.date.today(),
    )
    db.add(entry)
    db.commit()
    db.refresh(entry)
    return entry


@router.get("/pending")
def pending_list(db: Session = Depends(get_db)):
    """Customers who still owe money, biggest amount first."""
    balances = get_balances(db)
    result = []
    for customer in db.query(models.Customer).all():
        balance = round(balances.get(customer.id, 0), 2)
        if balance > 0:
            result.append({
                "customer_id": customer.id,
                "name": customer.name,
                "phone": customer.phone,
                "pending": balance,
            })
    result.sort(key=lambda x: x["pending"], reverse=True)
    return {
        "total_pending": round(sum(r["pending"] for r in result), 2),
        "customers": result,
    }


@router.delete("/{entry_id}")
def delete_entry(entry_id: int, db: Session = Depends(get_db)):
    entry = db.get(models.Udhaar, entry_id)
    if not entry:
        raise HTTPException(status_code=404, detail="Entry not found")
    db.delete(entry)
    db.commit()
    return {"message": "Deleted"}