# --- Build/runtime image ---
FROM python:3.11-slim AS runtime
WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends git \
    && rm -rf /var/lib/apt/lists/*

COPY pageindex-service/requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

# Vendor the unmodified open-source PageIndex tree-building library (MIT licensed)
# from its upstream repo, since it is not published to PyPI under this name.
RUN git clone --depth 1 https://github.com/VectifyAI/PageIndex.git /tmp/pageindex-src \
    && cp -r /tmp/pageindex-src/pageindex ./pageindex \
    && rm -rf /tmp/pageindex-src

COPY pageindex-service/ .
EXPOSE 8001
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8001"]
