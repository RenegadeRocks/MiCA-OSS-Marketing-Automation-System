# check=skip=SecretsUsedInArgOrEnv
# (That line silences a false alarm: the Supabase anon key is public by design,
# and Row Level Security in supabase/schema.sql is what protects the data.)
#
# MiCA as a self-hosted web app: builds the site, then serves it with nginx
# (which also relays image requests to Replicate). Easiest with Docker Compose:
#   cp .env.example .env   # fill in your Supabase URL and anon key
#   docker compose up -d --build
# See "Put MiCA online" in the README.

FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .

# Vite bakes VITE_* settings into the site at build time, so they are build
# arguments, not runtime environment variables.
ARG VITE_SUPABASE_URL
ARG VITE_SUPABASE_ANON_KEY
ARG VITE_OPENROUTER_MODEL
ARG VITE_HIDE_DEMO_CONTROLS
ARG VITE_FORCE_DEMO_MODE
ARG VITE_N8N_CAMPAIGN_LAUNCH_WEBHOOK
ARG VITE_N8N_SEND_TEST_EMAIL_WEBHOOK
# AI keys are deliberately not build arguments: anything baked into the site
# can be read by anyone who opens it. Each user adds their keys in Settings.
RUN npm run build

# This variant of the official nginx image runs as a non-root user on port 8080.
FROM nginxinc/nginx-unprivileged:stable-alpine
# Lets the config look up Replicate's address with this machine's DNS servers.
ENV NGINX_ENTRYPOINT_LOCAL_RESOLVERS=1
COPY docker/nginx.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=5s \
  CMD wget -q -O /dev/null http://127.0.0.1:8080/ || exit 1
