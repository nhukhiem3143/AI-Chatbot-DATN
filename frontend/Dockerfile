# ---------- Build ----------
FROM node:20-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
# Các biến VITE_* được "đóng cứng" vào bundle lúc build
ARG VITE_AI_URL=
ARG VITE_CHAT_MOCK=false
ARG VITE_USE_MOCK=true
ENV VITE_AI_URL=$VITE_AI_URL VITE_CHAT_MOCK=$VITE_CHAT_MOCK VITE_USE_MOCK=$VITE_USE_MOCK
RUN npm run build

# ---------- Serve ----------
FROM nginx:1.27-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
