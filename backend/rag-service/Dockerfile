FROM python:3.10-slim

ENV PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    PIP_NO_CACHE_DIR=1 \
    HF_HOME=/root/.cache/huggingface

WORKDIR /app

# 1. Nâng cấp pip lên phiên bản mới nhất trước khi cài đặt gói nặng
RUN pip install --no-cache-dir --upgrade pip

# 2. Cài đặt Torch bản CPU
RUN pip install --no-cache-dir torch --index-url https://download.pytorch.org/whl/cpu

# 3. Cài đặt các thư viện còn lại từ requirements.txt
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# 4. Sao chép mã nguồn script
COPY build_db.py .

# input/ và chroma-db/ được mount từ ngoài vào
CMD ["python", "build_db.py"]