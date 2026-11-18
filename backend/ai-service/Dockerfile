FROM python:3.10-slim

ENV PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    PIP_NO_CACHE_DIR=1 \
    HF_HOME=/root/.cache/huggingface \
    LANG=C.UTF-8 \
    LC_ALL=C.UTF-8 \
    PYTHONIOENCODING=utf-8 \
    PYTHONUTF8=1

WORKDIR /app

# 1. Nâng cấp pip trước khi cài gói nặng
RUN pip install --no-cache-dir --upgrade pip

# 2. Torch bản CPU
RUN pip install --no-cache-dir torch --index-url https://download.pytorch.org/whl/cpu

# 3. Thư viện còn lại
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# 4. Mã nguồn
COPY . .

EXPOSE 8000

# chroma-db, abbreviations.json và cache model được mount từ docker-compose
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]