FROM node:24-alpine

WORKDIR /app

COPY package*.json ./
RUN npm install

# Cài thêm nodemailer và dotenv
RUN npm install uuid mysql2 nodemailer dotenv

COPY . .

EXPOSE 3000

CMD ["npm", "run", "dev", "--", "--host", "0.0.0.0", "--port", "3000"]