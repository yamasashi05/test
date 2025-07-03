# ใช้ Node.js base image
FROM node:18

# ตั้ง working directory
WORKDIR /app

# คัดลอก package.json และ package-lock.json
COPY package*.json ./

# ติดตั้ง dependencies
RUN npm install

# คัดลอกไฟล์ทั้งหมดเข้า container
COPY . .

# เปิดพอร์ต 3000
EXPOSE 3000

# ใช้ nodemon สำหรับ dev
CMD ["npm", "run", "dev"]
