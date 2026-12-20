import re
import datetime as dt

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError

from database import engine
from llm import ask_llm

router = APIRouter(prefix="/ai", tags=["AI"])

DIALECT = engine.dialect.name      # "sqlite" or "postgresql"

TABLES = """
Tables:
vegetables(id, name, unit, profit_percent, wastage_percent)
purchases(id, date, vegetable_id, quantity, rate, total)   -- mandi buying; rate = price per kg paid; total = quantity*rate
sales(id, date, vegetable_id, quantity, price, customer_id, payment_method) -- price = selling price per kg; revenue = quantity*price; payment_method is 'cash', 'upi' or 'udhaar'
customers(id, name, phone)
udhaar(id, customer_id, amount, type, method, date)         -- type is 'given' (credit) or 'paid' (money returned); method is 'cash' or 'upi' for paid entries                 -- type is 'given' (credit) or 'paid' (money returned)
"""


def build_rules(today: str) -> str:
    if DIALECT == "sqlite":
        date_rule = (
            f"Dates are stored as 'YYYY-MM-DD' text. Today is '{today}'. "
            f"For relative dates use date('{today}', '-7 days') style."
        )
        name_rule = "Match names with LIKE and COLLATE NOCASE."
    else:
        date_rule = (
            f"Dates are DATE columns. Today is DATE '{today}'. "
            f"For relative dates use DATE '{today}' - 7 style. Never use CURRENT_DATE or NOW()."
        )
        name_rule = "Match names with ILIKE."

    return f"""Rules:
- {date_rule}
- {name_rule}
- Pending udhaar of a customer = SUM(amount where type='given') - SUM(amount where type='paid').
- Sales revenue = SUM(quantity * price). Spent at mandi = SUM(total) from purchases.
- Vegetable names are lowercase. Customer names are capitalised.
- Join vegetables and customers by id to show names, never show raw ids.
"""


FORBIDDEN = re.compile(
    r"\b(insert|update|delete|drop|alter|create|attach|detach|pragma|replace|vacuum|reindex"
    r"|truncate|grant|revoke|copy|call)\b|\bpg_\w*",
    re.IGNORECASE,
)


class ChatRequest(BaseModel):
    question: str


def clean_sql(raw: str) -> str:
    raw = re.sub(r"```(?:sql)?", "", raw).strip()
    return raw.rstrip(";").strip()


def is_safe(sql: str) -> bool:
    lowered = sql.lower()
    return (
        (lowered.startswith("select") or lowered.startswith("with"))
        and ";" not in sql
        and not FORBIDDEN.search(sql)
    )


def plain(value):
    """Turn Decimal / date values into simple text or numbers for the AI."""
    if value is None or isinstance(value, (int, float, str)):
        return value
    return str(value)


def run_query(sql: str, limit: int = 50):
    with engine.connect() as conn:
        # The database itself refuses any write
        if DIALECT == "sqlite":
            conn.exec_driver_sql("PRAGMA query_only = ON")
        else:
            conn.exec_driver_sql("SET TRANSACTION READ ONLY")

        # text() treats ":" as a parameter, so escape it
        result = conn.execute(text(sql.replace(":", "\\:")))
        columns = list(result.keys())
        rows = [tuple(plain(v) for v in row) for row in result.fetchmany(limit)]
        return columns, rows


@router.post("/chat")
def chat(req: ChatRequest):
    question = req.question.strip()
    if not question:
        raise HTTPException(status_code=400, detail="Empty question")

    today = dt.date.today().isoformat()

    # Step 1: question -> SQL
    sql_prompt = (
        f"You write {DIALECT} queries for a vegetable shop database.\n{TABLES}\n{build_rules(today)}\n"
        "'Kal' means yesterday, 'aaj' means today. The question may be in English, Hindi or Hinglish.\n"
        "Reply with ONE read-only SELECT query and nothing else. "
        "If the question cannot be answered from this data, reply with exactly: NO_QUERY"
    )
    sql = clean_sql(ask_llm(sql_prompt, question))

    if sql == "NO_QUERY":
        return {
            "answer": "Sorry, I can only answer questions about your shop data (buying, sales, stock and udhaar).",
            "sql": None,
        }

    if not is_safe(sql):
        raise HTTPException(status_code=400, detail="Unsafe query blocked")

    # Step 2: run it
    try:
        columns, rows = run_query(sql)
    except SQLAlchemyError as e:
        print("AI query failed:", e)      # full error only in your server log
        raise HTTPException(status_code=400, detail="Could not run that query. Try asking in a different way.")

    # Step 3: result -> simple answer
    result_text = f"Columns: {columns}\nRows: {rows}" if rows else "No rows found."
    answer_prompt = (
        "You are the assistant of a vegetable shopkeeper in India. "
        "Answer the question using ONLY the query result given. "
        "Reply in the same language as the question (English, Hindi or Hinglish). "
        "Keep it short and simple, use Rs for money, and never mention SQL."
    )
    answer = ask_llm(answer_prompt, f"Question: {question}\n\nQuery result:\n{result_text}")

    return {"answer": answer, "sql": sql, "rows": len(rows)}