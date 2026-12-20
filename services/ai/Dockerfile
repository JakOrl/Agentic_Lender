FROM python:3.11-slim

WORKDIR /app
ENV PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    AI_MODE=model \
    AI_ALLOW_FIXTURE_FALLBACK=false \
    AI_LLM_PROVIDER=none \
    AI_REQUIRE_SERVICE_TOKEN=true \
    OMP_NUM_THREADS=1 \
    OPENBLAS_NUM_THREADS=1 \
    MKL_NUM_THREADS=1

COPY requirements*.txt ./
RUN pip install --no-cache-dir -r requirements-deploy.txt
COPY *.py ./
COPY models/ ./models/
COPY evidence/ ./evidence/
COPY examples/ ./examples/

RUN useradd --create-home --uid 1000 ai && chown -R ai:ai /app
USER ai
EXPOSE 7860
CMD ["sh", "-c", "exec gunicorn --bind 0.0.0.0:${PORT:-7860} --workers 1 --threads 2 --timeout 40 app:app"]
