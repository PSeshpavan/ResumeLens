import os
import shutil
from typing import List, Optional

from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from app.rag_engine import RAGEngine

app = FastAPI(title="ResumeLens API", version="1.0")

# CORS setup
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Initialize Engines
rag_engine = RAGEngine(
    embedding_model="sentence-transformers/all-MiniLM-L6-v2",
    llm_model="HuggingFaceH4/zephyr-7b-beta", 
    vector_store_path="faiss_index",
)

class ChatRequest(BaseModel):
    query: str
    session_id: Optional[str] = None


class ChatResponse(BaseModel):
    answer: str
    sources: List[dict]

class MatchRequest(BaseModel):
    job_description: str
    target_role: Optional[str] = ""

class MatchResponse(BaseModel):
    match_score: int
    matched_skills: List[str]
    missing_skills: List[str]
    tailored_summary: str
    tailored_bullets: List[str]
    sources: List[dict]


@app.get("/")
def health_check():
    return {"status": "ok", "message": "ResumeLens API is running"}


@app.post("/ingest")
async def ingest_documents(files: List[UploadFile] = File(...)):
    """Ingest Resume PDF/TXT/MD files into the vector store."""
    try:
        saved_paths = []
        os.makedirs("data/uploads", exist_ok=True)

        for file in files:
            file_path = f"data/uploads/{file.filename}"
            with open(file_path, "wb") as buffer:
                shutil.copyfileobj(file.file, buffer)
            saved_paths.append(file_path)

        count = rag_engine.ingest(saved_paths)
        return {"message": f"Successfully ingested {len(saved_paths)} resume files. Created {count} chunks."}
    except Exception as e:
        print(f"Error ingest: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/chat", response_model=ChatResponse)
async def chat(request: ChatRequest):
    """Chat with the ingested resume."""
    try:
        response = rag_engine.chat(request.query)
        # ensure answer is always a string
        response["answer"] = str(response.get("answer", ""))
        return response
    except Exception as e:
        print(f"Error chat: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/match-jd", response_model=MatchResponse)
async def match_jd(request: MatchRequest):
    """Match resume against a Job Description."""
    try:
        response = rag_engine.match_jd(request.job_description, request.target_role)
        if "error" in response:
             raise HTTPException(status_code=400, detail=response["error"])
        return response
    except HTTPException:
        raise
    except Exception as e:
        print(f"Error match-jd: {e}")
        raise HTTPException(status_code=500, detail=str(e))
