FROM node:22-slim AS web
WORKDIR /web
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

FROM python:3.12-slim
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY pyproject.toml README.md ./
COPY src/ ./src/
COPY skills/ ./skills/
COPY agents/ ./agents/
COPY data/ ./data/
COPY --from=web /web/dist ./frontend/dist
RUN pip install --no-cache-dir -e .
ENV WALLROT_DRY_RUN=true
EXPOSE 8000
CMD ["sh", "-c", "uvicorn wallrot.api:app --host 0.0.0.0 --port ${PORT:-8000}"]
