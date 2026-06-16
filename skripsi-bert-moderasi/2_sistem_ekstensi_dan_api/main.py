import re
import unicodedata
import torch
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel
from transformers import BertForSequenceClassification, BertTokenizerFast

# =============================================
# KONFIGURASI
# =============================================
MODEL_PATH = "./model/best_model"
MAX_LEN    = 128
THRESHOLD  = 0.5
DEVICE     = torch.device("cpu")

# =============================================
# LOAD MODEL & TOKENIZER
# =============================================
print("[INFO] Memuat model BERT...")
tokenizer = BertTokenizerFast.from_pretrained(MODEL_PATH)
model     = BertForSequenceClassification.from_pretrained(MODEL_PATH)
model.to(DEVICE)
model.eval()
print("[INFO] Model berhasil dimuat!")

# =============================================
# INISIALISASI FASTAPI
# =============================================
app = FastAPI(
    title="BERT Moderasi Komentar Judi Online",
    description="API untuk mendeteksi komentar promosi judi online menggunakan BERT",
    version="1.0.0"
)

# CORS — izinkan ekstensi Chrome mengakses API
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["*"]
)

@app.middleware("http")
async def add_ngrok_header(request: Request, call_next):
    response = await call_next(request)
    response.headers["ngrok-skip-browser-warning"] = "true"
    return response

# =============================================
# PREPROCESSING (sama dengan training)
# =============================================
def normalize_unicode(text):
    return unicodedata.normalize('NFKC', str(text))

def clean_text(text):
    text = re.sub(r'http\S+|www\S+', '', text)
    text = re.sub(r'@\w+', '', text)
    text = re.sub(r'#\w+', '', text)
    text = re.sub(r'\s+', ' ', text).strip()
    return text

def preprocess(text):
    text = normalize_unicode(text)
    text = clean_text(text)
    return text

# =============================================
# SCHEMA REQUEST & RESPONSE
# =============================================
class CommentRequest(BaseModel):
    comments: list[str]

class PredictionResult(BaseModel):
    comment    : str
    label      : int
    probability: float
    is_gambling: bool

# =============================================
# ENDPOINT PREDIKSI
# =============================================
@app.post("/predict", response_model=list[PredictionResult])
async def predict(request: CommentRequest):
    results = []

    for comment in request.comments:
        clean = preprocess(comment)

        encoding = tokenizer(
            clean,
            add_special_tokens=True,
            max_length=MAX_LEN,
            padding='max_length',
            truncation=True,
            return_attention_mask=True,
            return_tensors='pt'
        )

        input_ids      = encoding['input_ids'].to(DEVICE)
        attention_mask = encoding['attention_mask'].to(DEVICE)

        with torch.no_grad():
            outputs    = model(input_ids=input_ids, attention_mask=attention_mask)
            probs      = torch.softmax(outputs.logits, dim=1)
            prob_judol = probs[0][1].item()
            label      = 1 if prob_judol >= THRESHOLD else 0

        results.append(PredictionResult(
            comment    = comment,
            label      = label,
            probability= round(prob_judol, 4),
            is_gambling= label == 1
        ))

    return results

# =============================================
# ENDPOINT STATUS
# =============================================
@app.get("/")
async def root():
    return {
        "status" : "online",
        "model"  : "bert-base-multilingual-cased",
        "version": "1.0.0"
    }

@app.get("/health")
async def health():
    return {"status": "healthy"}