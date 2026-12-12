
import os
from groq import Groq
from dotenv import load_dotenv

load_dotenv()

api_key = os.getenv("GROQ_API_KEY")
MODEL = os.getenv("GROQ_MODEL")

if not api_key:
    raise ValueError("GROQ_API_KEY is missing. Check your .env file.")

if not MODEL:
    raise ValueError("GROQ_MODEL is missing. Check your .env file.")

client = Groq(api_key=api_key)


def get_groq_response(messages, tools=None):
    """
    Send messages to Groq and receive an AI response.
    Supports tool calling.
    """

    request = {
        "model": MODEL,
        "messages": messages,
        "temperature": 0
    }

    if tools:
        request["tools"] = tools
        request["tool_choice"] = "auto"

    return client.chat.completions.create(**request)
