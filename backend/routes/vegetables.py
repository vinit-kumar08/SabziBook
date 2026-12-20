from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

import models, schemas
from database import get_db

router = APIRouter(prefix="/vegetables", tags=["Vegetables"])


@router.post("/", response_model=schemas.VegetableOut)
def add_vegetable(data: schemas.VegetableCreate, db: Session = Depends(get_db)):
    name = data.name.strip().lower()
    exists = db.query(models.Vegetable).filter(models.Vegetable.name == name).first()
    if exists:
        raise HTTPException(status_code=400, detail="Vegetable already exists")

    veg = models.Vegetable(
        name=name,
        unit=data.unit,
        profit_percent=data.profit_percent,
        wastage_percent=data.wastage_percent,
    )
    db.add(veg)
    db.commit()
    db.refresh(veg)
    return veg


@router.get("/", response_model=list[schemas.VegetableOut])
def list_vegetables(db: Session = Depends(get_db)):
    return db.query(models.Vegetable).order_by(models.Vegetable.name).all()


@router.put("/{vegetable_id}", response_model=schemas.VegetableOut)
def update_vegetable(
    vegetable_id: int, data: schemas.VegetableUpdate, db: Session = Depends(get_db)
):
    veg = db.get(models.Vegetable, vegetable_id)
    if not veg:
        raise HTTPException(status_code=404, detail="Vegetable not found")

    if data.profit_percent is not None:
        veg.profit_percent = data.profit_percent
    if data.wastage_percent is not None:
        veg.wastage_percent = data.wastage_percent

    db.commit()
    db.refresh(veg)
    return veg