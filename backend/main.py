
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from agent import debug_agent

app = FastAPI(
    title="Bug Detective AI Agent",
    description="An autonomous AI agent for Python debugging",
    version="1.0.0"
)

# Frontend connection
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://localhost:3000"
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"]
)


class DebugRequest(BaseModel):
    code: str = Field(min_length=1, max_length=20000)


@app.get("/")
def home():
    return {
        "message": "Bug Detective AI Agent is running!",
        "status": "active"
    }


@app.get("/health")
def health():
    return {"status": "healthy"}


@app.post("/debug")
def debug_code(request: DebugRequest):

    try:
        result = debug_agent(request.code)
        return result

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=f"Agent error: {str(error)}"
        )
