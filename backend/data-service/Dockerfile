FROM node:24-alpine

WORKDIR /app

COPY package*.json ./
RUN npm install

COPY . .

EXPOSE 3000

# Lệnh chạy Vite cần thêm --host để Docker map được port
CMD ["npm", "run", "dev", "--", "--host", "0.0.0.0", "--port", "3000"]