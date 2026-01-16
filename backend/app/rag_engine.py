import os
from typing import List, Dict, Any, Optional, Tuple

from langchain_community.document_loaders import PyPDFLoader, TextLoader, UnstructuredMarkdownLoader
from langchain_text_splitters import RecursiveCharacterTextSplitter
from langchain_community.vectorstores import FAISS
from langchain_huggingface import HuggingFaceEmbeddings
from langchain_core.prompts import PromptTemplate

from huggingface_hub import InferenceClient


class RAGEngine:
    def __init__(
        self,
        embedding_model: str = "sentence-transformers/all-MiniLM-L6-v2",
        llm_model: str = "mistralai/Mistral-7B-Instruct-v0.2",
        vector_store_path: str = "faiss_index",
    ):
        # Embeddings
        self.embeddings = HuggingFaceEmbeddings(model_name=embedding_model)

        # LLM (HF Chat Completions)
        self.repo_id = llm_model
        self.hf_token = os.getenv("HUGGINGFACEHUB_API_TOKEN", "")
        self.hf_client: Optional[InferenceClient] = None

        if not self.hf_token:
            print("WARNING: HUGGINGFACEHUB_API_TOKEN is not set. LLM calls will fail.")
        else:
            self.hf_client = InferenceClient(token=self.hf_token)

        # Vector store
        self.vector_store_path = vector_store_path
        self.vector_store: Optional[FAISS] = None
        self._load_vector_store()

    def _load_vector_store(self) -> None:
        faiss_file = os.path.join(self.vector_store_path, "index.faiss")
        pkl_file = os.path.join(self.vector_store_path, "index.pkl")

        if os.path.exists(faiss_file) and os.path.exists(pkl_file):
            try:
                self.vector_store = FAISS.load_local(
                    self.vector_store_path,
                    self.embeddings,
                    allow_dangerous_deserialization=True,
                )
            except Exception as e:
                print(f"Could not load vector store: {e}")
                self.vector_store = None
        else:
            self.vector_store = None

    def ingest(self, file_paths: List[str]) -> int:
        documents = []
        for path in file_paths:
            ext = path.split(".")[-1].lower()
            if ext == "pdf":
                loader = PyPDFLoader(path)
            elif ext == "md":
                loader = UnstructuredMarkdownLoader(path)
            else:
                loader = TextLoader(path)

            documents.extend(loader.load())

        text_splitter = RecursiveCharacterTextSplitter(chunk_size=1000, chunk_overlap=100)
        chunks = text_splitter.split_documents(documents)

        if self.vector_store is None:
            self.vector_store = FAISS.from_documents(chunks, self.embeddings)
        else:
            self.vector_store.add_documents(chunks)

        os.makedirs(self.vector_store_path, exist_ok=True)
        self.vector_store.save_local(self.vector_store_path)
        return len(chunks)

    def _call_llm_chat(self, prompt: str) -> str:
        if not self.hf_client:
            return "Error communicating with LLM: HUGGINGFACEHUB_API_TOKEN not set."

        try:
            resp = self.hf_client.chat.completions.create(
                model=self.repo_id,
                messages=[
                    {
                        "role": "system",
                        "content": (
                            "You are a helpful assistant. Answer ONLY using the provided context. "
                            'If the answer is not in the context, say: "Not found in provided documents".'
                        ),
                    },
                    {"role": "user", "content": prompt},
                ],
                temperature=0.1,
                max_tokens=512,
            )
            content = resp.choices[0].message.content
            return (content or "").strip()
        except Exception as e:
            return f"Error communicating with LLM: {str(e)}"

    def chat(self, query: str) -> Dict[str, Any]:
        if not self.vector_store:
            return {"answer": "System not ready. No resume ingested.", "sources": []}

        # 1) Retrieve
        docs_and_scores: List[Tuple[Any, float]] = self.vector_store.similarity_search_with_score(query, k=3)
        context_text = "\n\n".join([doc.page_content for doc, _score in docs_and_scores]).strip()

        if not context_text:
            return {"answer": "Not found in provided resume.", "sources": []}

        # 2) Prompt
        prompt_template = """You are a helpful career assistant. Use the following resume context to answer the question.
Rules:
1. Answer ONLY using the provided resume context.
2. Do NOT invent companies, dates, or skills.
3. If the answer is not in the context, say "Not found in resume".
4. If asked to summarize, use only facts present in the text.

Resume Context:
{context}

Question: {question}

Answer:"""
        prompt = PromptTemplate(template=prompt_template, input_variables=["context", "question"])
        final_prompt = prompt.format(context=context_text, question=query)

        # 3) Generate (chat-based)
        answer = self._call_llm_chat(final_prompt)

        # 4) Sources
        sources = []
        for doc, score in docs_and_scores:
            src = doc.metadata.get("source", "unknown")
            sources.append(
                {
                    "filename": os.path.basename(src),
                    "chunk_text": (doc.page_content[:200] + "...") if len(doc.page_content) > 200 else doc.page_content,
                    "score": float(score),
                }
            )

        return {"answer": answer, "sources": sources}

    def _extract_keywords(self, text: str) -> set:
        import re
        # Enhanced heuristic without heavy NLP libs
        text = text.lower()
        
        # 1. Preset Bigrams to preserve (common tech stack) - fast check
        bigrams = [
            "machine learning", "artificial intelligence", "deep learning",
            "data science", "computer vision", "natural language processing",
            "react js", "angular js", "vue js", "node js", 
            "spring boot", "ci cd", "amazon web services", "google cloud",
            "microsoft azure", "rest api", "api design", "system design",
            "generative ai", "large language models", "rag", "langchain", "llamaindex"
        ]
        
        found_bigrams = set()
        for bg in bigrams:
            if bg in text:
                found_bigrams.add(bg)
        
        # 2. Tokenize cleaned text
        # Replace non-alphanumeric (keep only a-z 0-9) with space
        clean_text = re.sub(r'[^a-z0-9\s]', ' ', text)
        words = clean_text.split()
        
        # 3. Enhanced Stopwords
        stopwords = {
            "and", "the", "in", "of", "to", "a", "is", "for", "with", "on", "at", "by", "an", "or", "as", "be", "are",
            "this", "that", "it", "from", "your", "you", "we", "our", "us", "will", "can", "has", "have", "had",
            "role", "job", "description", "candidate", "experience", "skills", "ability", "years", "knowledge",
            "work", "team", "responsibilities", "requirements", "qualifications", "preferred", "plus", "must",
            "strong", "proficient", "familiarity", "understanding", "working", "environment", "degree", "bachelor",
            "master", "science", "engineering", "computer", "related", "field", "excellent", "communication",
            "written", "verbal", "problem", "solving", "analytical", "proven", "track", "record", "etc", "building",
            "design", "development", "developing", "create", "support", "systems", "using", "decision", "functions",
            "feature", "business", "helping", "tasks", "into", "data", "project", "own", "reporting", "responsible",
            "involve", "refining", "computational", "assist", "associate", "clean", "cleaning", "make", "making"
        }
        
        keywords = {w for w in words if w not in stopwords and len(w) > 2 and not w.isdigit()}
        
        return keywords.union(found_bigrams)

    def match_jd(self, job_description: str, target_role: str = "") -> Dict[str, Any]:
        if not self.vector_store:
            return {"error": "No resume loaded"}
        
        # 1. Extract Keywords from JD
        jd_keywords = self._extract_keywords(job_description)
        if target_role:
             jd_keywords.update(self._extract_keywords(target_role))
        
        # 2. Retrieve relevant resume sections using JD content
        # We search for the JD text itself to find semantic matches
        search_query = f"{target_role} {job_description}"[:512] # truncate for search
        docs_and_scores = self.vector_store.similarity_search_with_score(search_query, k=5)
        
        resume_context = "\n".join([d.page_content for d, _ in docs_and_scores])
        resume_keywords = self._extract_keywords(resume_context)
        
        # 3. Calculate Match Score
        # Intersection of important keywords
        matched = jd_keywords.intersection(resume_keywords)
        missing = jd_keywords - resume_keywords
        
        if not jd_keywords:
            score = 0
        else:
            score = int((len(matched) / len(jd_keywords)) * 100)
        
        # 4. Generate Tailored Content via LLM
        prompt_template = """You are an expert resume writer. 
Task: Tailor a summary and 3 bullet points for the Candidate based ONLY on their Resume Context and the target Job Description.

Rules:
1. Use ONLY facts from the Resume Context. Do NOT invent skills or experiences.
2. Align the language to the Job Description keywords where valid.
3. If the candidate lacks a skill, do not claim it.

Job Description:
{jd}

Resume Context:
{resume_context}

Output Format:
Summary: [2-3 sentences]
Bullets:
- [Bullet 1]
- [Bullet 2]
- [Bullet 3]
"""
        prompt = PromptTemplate(template=prompt_template, input_variables=["jd", "resume_context"])
        final_prompt = prompt.format(jd=job_description[:1000], resume_context=resume_context)
        
        generated_text = self._call_llm_chat(final_prompt)
        
        # Parse output (naive)
        summary = ""
        bullets = []
        lines = generated_text.split('\n')
        current_section = None
        
        for line in lines:
            line = line.strip()
            if line.startswith("Summary:"):
                summary = line.replace("Summary:", "").strip()
                current_section = "summary"
            elif line.startswith("Bullets:"):
                current_section = "bullets"
            elif line.startswith("-") and current_section == "bullets":
                bullets.append(line.replace("-", "").strip())
            elif current_section == "summary" and line:
                summary += " " + line
        
        # Sources
        sources = []
        for doc, search_score in docs_and_scores:
            sources.append({
                "filename": os.path.basename(doc.metadata.get("source", "unknown")),
                "chunk_text": doc.page_content[:200] + "...",
                "score": float(search_score)
            })

        return {
            "match_score": score,
            "matched_skills": list(matched),
            "missing_skills": list(missing),
            "tailored_summary": summary,
            "tailored_bullets": bullets[:3],
            "sources": sources
        }
