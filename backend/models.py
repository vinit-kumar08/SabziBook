from datetime import date
from sqlalchemy import Column, Integer, String, Float, Date, ForeignKey
from sqlalchemy.orm import relationship
from database import Base


class Vegetable(Base):
    __tablename__ = "vegetables"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, unique=True, nullable=False)
    unit = Column(String, default="kg")
    profit_percent = Column(Float, default=20)    # new
    wastage_percent = Column(Float, default=5)


class Purchase(Base):
    __tablename__ = "purchases"

    id = Column(Integer, primary_key=True, index=True)
    date = Column(Date, default=date.today)
    vegetable_id = Column(Integer, ForeignKey("vegetables.id"), nullable=False)
    quantity = Column(Float, nullable=False)
    rate = Column(Float, nullable=False)      # price per kg paid at mandi
    total = Column(Float, nullable=False)     # quantity * rate

    vegetable = relationship("Vegetable")


class Customer(Base):
    __tablename__ = "customers"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)
    phone = Column(String, nullable=True)


class Sale(Base):
    __tablename__ = "sales"

    id = Column(Integer, primary_key=True, index=True)
    date = Column(Date, default=date.today)
    vegetable_id = Column(Integer, ForeignKey("vegetables.id"), nullable=False)
    quantity = Column(Float, nullable=False)
    price = Column(Float, nullable=False)     # selling price per kg
    customer_id = Column(Integer, ForeignKey("customers.id"), nullable=True)
    payment_method = Column(String, default="cash")     # new: cash / upi / udhaar


    vegetable = relationship("Vegetable")
    customer = relationship("Customer")


class Udhaar(Base):
    __tablename__ = "udhaar"

    id = Column(Integer, primary_key=True, index=True)
    customer_id = Column(Integer, ForeignKey("customers.id"), nullable=False)
    amount = Column(Float, nullable=False)
    type = Column(String, nullable=False) 
    method = Column(String, default="cash")             # new: cash / upi (for "paid" entries)
    date = Column(Date, default=date.today)

    customer = relationship("Customer")

