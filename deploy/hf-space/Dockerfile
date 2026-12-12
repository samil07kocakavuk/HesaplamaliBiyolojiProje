FROM python:3.13-slim

RUN apt-get update \
    && apt-get install -y --no-install-recommends git \
    && rm -rf /var/lib/apt/lists/*

RUN useradd -m -u 1000 user

ENV HOME=/home/user \
    PATH=/home/user/.local/bin:$PATH \
    PORT=7860

USER user

WORKDIR $HOME/app

RUN git clone --depth 1 https://github.com/samil07kocakavuk/HesaplamaliBiyolojiProje.git .

RUN pip install --no-cache-dir --user --only-binary :all: -r src/backend/requirements.txt

EXPOSE 7860

CMD ["sh", "scripts/start.sh"]
