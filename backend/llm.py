import os
from dotenv import load_dotenv
from fastapi import HTTPException
from google import genai
from google.genai import types

load_dotenv()

MODEL = "gemini-3.5-flash"   # if you get a "model not found" error, check the current name in AI Studio


def ask_llm(system: str, user: str) -> str:
    key = os.getenv("GEMINI_API_KEY")
    if not key:
        raise HTTPException(status_code=500, detail="GEMINI_API_KEY missing in .env")

    client = genai.Client(api_key=key)
    try:
        response = client.models.generate_content(
            model=MODEL,
            contents=user,
            config=types.GenerateContentConfig(
                system_instruction=system,
                temperature=0,          # stable answers, important for SQL
            ),
        )
    except Exception as e:
        # Most common on free tier: too many requests per minute/day
        raise HTTPException(status_code=502, detail=f"AI request failed: {e}")

    return (response.text or "").strip()