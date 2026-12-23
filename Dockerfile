FROM node:22-bookworm-slim

# yt-dlp é o plano B quando a extração direta do YouTube falha
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg python3 python3-pip ca-certificates \
    && pip install --break-system-packages --no-cache-dir -U yt-dlp \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY . .

ENV NODE_ENV=production
USER node
EXPOSE 8000
CMD ["node", "src/index.js"]
