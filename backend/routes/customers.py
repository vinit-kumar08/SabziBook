from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func
from sqlalchemy.orm import Session

import models, schemas
from database import get_db

router = APIRouter(prefix="/customers", tags=["Customers"])


def get_balances(db: Session) -> dict[int, float]:
    """Pending udhaar per customer = total given - total paid."""
    rows = (
        db.query(
            models.Udhaar.customer_id,
            models.Udhaar.type,
            func.sum(models.Udhaar.amount),
        )
        .group_by(models.Udhaar.customer_id, models.Udhaar.type)
        .all()
    )
    balances: dict[int, float] = {}
    for customer_id, entry_type, total in rows:
        sign = 1 if entry_type == "given" else -1
        balances[customer_id] = balances.get(customer_id, 0) + sign * total
    return balances


@router.post("/", response_model=schemas.CustomerOut)
def add_customer(data: schemas.CustomerCreate, db: Session = Depends(get_db)):
    customer = models.Customer(name=data.name.strip(), phone=data.phone)
    db.add(customer)
    db.commit()
    db.refresh(customer)
    return customer


@router.get("/", response_model=list[schemas.CustomerWithBalance])
def list_customers(db: Session = Depends(get_db)):
    balances = get_balances(db)
    customers = db.query(models.Customer).order_by(models.Customer.name).all()
    return [
        schemas.CustomerWithBalance(
            id=c.id,
            name=c.name,
            phone=c.phone,
            balance=round(balances.get(c.id, 0), 2),
        )
        for c in customers
    ]


@router.get("/{customer_id}")
def customer_detail(customer_id: int, db: Session = Depends(get_db)):
    customer = db.get(models.Customer, customer_id)
    if not customer:
        raise HTTPException(status_code=404, detail="Customer not found")

    entries = (
        db.query(models.Udhaar)
        .filter(models.Udhaar.customer_id == customer_id)
        .order_by(models.Udhaar.date, models.Udhaar.id)
        .all()
    )

    # Ledger with running balance, like a passbook
    ledger = []
    running = 0.0
    for e in entries:
        running += e.amount if e.type == "given" else -e.amount
        ledger.append({
            "id": e.id,
            "date": e.date,
            "type": e.type,
            "method": e.method or "cash",      # new line
            "amount": e.amount,
            "balance_after": round(running, 2),
        })

    return {
        "id": customer.id,
        "name": customer.name,
        "phone": customer.phone,
        "balance": round(running, 2),
        "ledger": ledger,
    }