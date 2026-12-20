import datetime as dt
from pydantic import BaseModel, ConfigDict, Field
from typing import Literal

class VegetableCreate(BaseModel):
    name: str
    unit: str = "kg"
    profit_percent: float = Field(default=20, ge=0)
    wastage_percent: float = Field(default=5, ge=0, lt=100)


class VegetableUpdate(BaseModel):
    profit_percent: float | None = Field(default=None, ge=0)
    wastage_percent: float | None = Field(default=None, ge=0, lt=100)


class VegetableOut(VegetableCreate):
    model_config = ConfigDict(from_attributes=True)
    id: int


class PurchaseCreate(BaseModel):
    vegetable_id: int
    quantity: float = Field(gt=0)   # must be more than 0
    rate: float = Field(gt=0)       # price per kg paid at mandi
    date: dt.date | None = None     # empty means today


class PurchaseOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    date: dt.date
    vegetable_id: int
    quantity: float
    rate: float
    total: float
    vegetable: VegetableOut

class SaleCreate(BaseModel):
    vegetable_id: int
    quantity: float = Field(gt=0)
    price: float = Field(gt=0)
    customer_id: int | None = None
    payment_method: Literal["cash", "upi", "udhaar"] = "cash"
    date: dt.date | None = None


class SaleOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    date: dt.date
    vegetable_id: int
    quantity: float
    price: float
    customer_id: int | None
    payment_method: str
    vegetable: VegetableOut


class PriceRequest(BaseModel):
    buying_rate: float = Field(gt=0)
    transport_per_kg: float = Field(default=0, ge=0)
    wastage_percent: float = Field(default=0, ge=0, lt=100)
    profit_percent: float = Field(default=0, ge=0)

class CustomerCreate(BaseModel):
    name: str
    phone: str | None = None


class CustomerOut(CustomerCreate):
    model_config = ConfigDict(from_attributes=True)
    id: int


class CustomerWithBalance(CustomerOut):
    balance: float      # pending udhaar


class UdhaarCreate(BaseModel):
    customer_id: int
    amount: float = Field(gt=0)
    type: Literal["given", "paid"]
    method: Literal["cash", "upi"] = "cash"      # how the payment came
    date: dt.date | None = None


class UdhaarOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    customer_id: int
    amount: float
    type: str
    method: str | None = None
    date: dt.date