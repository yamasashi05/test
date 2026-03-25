// src/socket.js
// ─────────────────────────────────────────────────────────────
// Socket.IO Singleton — ป้องกัน connection ซ้ำซ้อน
// ใช้ร่วมกันทุก component แทนการ io() ใหม่ทุกครั้ง
//
// วิธีใช้ในทุกไฟล์:
//   import getSocket from "../socket";   // ปรับ path ตามตำแหน่งไฟล์
//   const socket = getSocket();
// ─────────────────────────────────────────────────────────────

import { io } from "socket.io-client";

let socket = null;

export function getSocket() {
  if (socket && socket.connected) return socket;

  // ถ้า disconnect อยู่ให้ destroy ก่อนสร้างใหม่
  if (socket) {
    socket.removeAllListeners();
    socket.disconnect();
    socket = null;
  }

  const token = localStorage.getItem("token");
  const API_URL =
    process.env.REACT_APP_API_URL || "http://192.168.0.118:3000";

  socket = io(API_URL, {
    auth: { token },                          // JWT ส่งตอน handshake
    transports: ["polling", "websocket"],     // polling ก่อน แล้ว upgrade
    reconnection: true,
    reconnectionDelay: 3000,
    reconnectionAttempts: 5,
    timeout: 10000,
  });

  socket.on("connect_error", (err) => {
    // เงียบ — ไม่ spam console
    if (process.env.NODE_ENV === "development") {
      console.warn("[socket] connect_error:", err.message);
    }
  });

  return socket;
}

// อัปเดต token (เช่น หลัง login ใหม่)
export function refreshSocketToken() {
  if (socket) {
    socket.removeAllListeners();
    socket.disconnect();
    socket = null;
  }
  return getSocket();
}

// รองรับทั้ง 2 รูปแบบเดิมในโค้ด:
// 1. import getSocket from "../socket"; const socket = getSocket();
// 2. import socket from "../socket"; socket.on(...)
getSocket.on = (...args) => getSocket().on(...args);
getSocket.off = (...args) => getSocket().off(...args);
getSocket.emit = (...args) => getSocket().emit(...args);
getSocket.once = (...args) => getSocket().once(...args);
getSocket.connect = (...args) => getSocket().connect(...args);
getSocket.disconnect = (...args) => getSocket().disconnect(...args);
Object.defineProperty(getSocket, "io", {
  get() {
    return getSocket().io;
  },
});
Object.defineProperty(getSocket, "connected", {
  get() {
    return getSocket().connected;
  },
});
Object.defineProperty(getSocket, "id", {
  get() {
    return getSocket().id;
  },
});

export default getSocket;
