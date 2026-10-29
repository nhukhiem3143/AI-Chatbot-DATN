FROM python:3.10-slim

ENV PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    PIP_NO_CACHE_DIR=1

WORKDIR /app

RUN pip install --no-cache-dir --upgrade pip

COPY requirements.txt .
# fastapi + uvicorn cho app.py; phần còn lại (scikit-learn, joblib, numpy...) lấy từ requirements.txt của bạn
RUN pip install --no-cache-dir -r requirements.txt fastapi "uvicorn[standard]"

COPY . .

EXPOSE 8001

# models/, config/, logs/ được mount từ docker-compose. Train: docker compose run --rm intent-train
CMD ["uvicorn", "app:app", "--host", "0.0.0.0", "--port", "8001"]