# Static frontend image for Trivy. The APIs still run on Vercel and Supabase.
FROM nginxinc/nginx-unprivileged:mainline-alpine@sha256:b5047b9b76845eac124358373c6852377c52e4b05834a47647e955dd91cb8f1e

USER root
RUN apk upgrade --no-cache
USER 101

COPY /*.html /usr/share/nginx/html/
COPY lib/applecms-playback.js /usr/share/nginx/html/lib/applecms-playback.js
