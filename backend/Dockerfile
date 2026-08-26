# --- builder: install deps into a venv, kept out of the final image's layers ---
FROM python:3.12.9-slim AS builder

WORKDIR /app

RUN python -m venv /opt/venv
ENV PATH="/opt/venv/bin:$PATH"

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt && \
    # xgboost's Linux wheel pulls in nvidia-nccl-cu13 (multi-GPU training
    # comms, ~250MB) even for pure CPU use - not needed, verified fit/predict
    # still work without it.
    pip uninstall -y nvidia-nccl-cu13

# --- runtime: just the venv + app code, non-root ---
FROM python:3.12.9-slim

RUN addgroup --system app && adduser --system --ingroup app app

COPY --from=builder /opt/venv /opt/venv
ENV PATH="/opt/venv/bin:$PATH" \
    PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

WORKDIR /app
COPY . .
RUN chmod +x entrypoint.sh && chown -R app:app /app

USER app

EXPOSE 8000

ENTRYPOINT ["./entrypoint.sh"]
