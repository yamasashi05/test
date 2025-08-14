# Step 1: Build React app
FROM node:18 AS builder
WORKDIR /app

COPY package*.json ./
RUN npm install

# ✅ รวมทุกไฟล์ในโปรเจกต์ รวมถึง .env
COPY . . 
ENV NODE_OPTIONS=--max-old-space-size=4096

RUN npm run build

# Step 2: Serve with NGINX
FROM nginx:alpine

COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/build /usr/share/nginx/html
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
