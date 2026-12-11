# syntax=docker/dockerfile:1
# Frontend image: the Vite build served by unprivileged nginx. In Kubernetes the Ingress
# sends /api, /admin, /static, /media and /swagger to Django and everything else here.

FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run build

FROM nginxinc/nginx-unprivileged:1.30-alpine
COPY nginx/default.conf /etc/nginx/conf.d/default.conf
COPY nginx/security-headers.conf /etc/nginx/snippets/security-headers.conf
COPY --from=build /app/dist /usr/share/nginx/html
# UID 101 (nginx) from the base image; listens on 8080, writes only to /tmp.
EXPOSE 8080
