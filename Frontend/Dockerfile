# ---------- Stage 1: Build React app ----------
FROM node:20-bullseye AS builder
WORKDIR /app

# ติดตั้ง deps แบบ reproducible และกินแรมน้อยกว่า
COPY package*.json ./
RUN npm ci --legacy-peer-deps

# ลดงานตอน build + เพิ่ม heap
ENV GENERATE_SOURCEMAP=false
ENV NODE_OPTIONS=--max-old-space-size=6144

# ✅ คัดลอกโค้ดทั้งหมด (รวม .env สำหรับฝั่ง frontend ถ้าจำเป็น)
COPY . .

# บังคับใช้ heap ที่ตั้งไว้ระหว่าง build
RUN node --max-old-space-size=6144 node_modules/.bin/react-scripts build

# ---------- Stage 2: Serve with NGINX ----------
FROM nginx:1.27-alpine

# ถ้ามี nginx.conf ของคุณเองอยู่แล้ว เก็บบรรทัดนี้ไว้
COPY nginx.conf /etc/nginx/conf.d/default.conf

COPY --from=builder /app/build /usr/share/nginx/html
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
