FROM node:24-alpine

WORKDIR /app

COPY package*.json ./
RUN npm install

# Thêm dòng này để cài đặt các thư viện còn thiếu
RUN npm install uuid mysql2

COPY . .

EXPOSE 3000

# Lệnh chạy Vite cần thêm --host để Docker map được port
CMD ["npm", "run", "dev", "--", "--host", "0.0.0.0", "--port", "3000"]