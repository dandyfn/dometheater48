
FROM python:3.12-slim

WORKDIR /app

ENV PYTHONDONTWRITEBYTECODE=1
ENV PYTHONUNBUFFERED=1

RUN groupadd --system app && useradd --system --gid app app

COPY requirements.txt .

ENV PIP_DEFAULT_TIMEOUT=120
ENV PIP_RETRIES=10

RUN pip install --no-cache-dir --retries 10 --timeout 120 -r requirements.txt

COPY --chown=app:app app/ ./app/

RUN mkdir -p /app/storage_data \
    && chown -R app:app /app

USER app

EXPOSE 8000

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
