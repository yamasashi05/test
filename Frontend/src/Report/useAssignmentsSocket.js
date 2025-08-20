// src/hooks/useAssignmentsSocket.js
import { useEffect, useRef } from "react";
import { io } from "socket.io-client";

// เล็กๆ กันรีโหลดถี่เกิน
function throttle(fn, wait = 800) {
  let t = null;
  return (...args) => {
    if (t) return;
    t = setTimeout(() => {
      t = null;
      fn(...args);
    }, wait);
  };
}

/**
 * Minimal real-time for Assignments
 * - baseUrl: เช่น http://localhost:3000 (ใช้ REACT_APP_API_URL เดิม)
 * - token: JWT จาก localStorage
 * - username: ไว้ join room "user:{username}"
 * - enabled: เปิด/ปิดการเชื่อมต่อ
 * - onSoftReload: ให้ refetch ด้วยฟิลเตอร์ปัจจุบัน (เบาที่สุด)
 * - onPatch(payload): { id, diff } -> patch แถวที่มีแบบ inplace
 * - onDueAlert(payload): แสดง toast/แจ้งเตือนตามที่ต้องการ
 * - socketPath: ถ้าต่างจากค่าเริ่มต้น "/socket.io" ให้ส่งเข้ามา
 */
export default function useAssignmentsSocket({
  baseUrl,
  token,
  username,
  enabled = true,
  onSoftReload,
  onPatch,
  onDueAlert,
  socketPath = "/socket.io",
}) {
  const sockRef = useRef(null);

  useEffect(() => {
    if (!enabled || !baseUrl || !token || !username) return;

    const s = io(baseUrl, {
      path: socketPath,
      transports: ["websocket"],
      auth: { token }, // ตรวจสิทธิ์ที่ฝั่งเซิร์ฟเวอร์
      autoConnect: true,
      reconnection: true,
      reconnectionDelay: 500,
      reconnectionDelayMax: 5000,
    });
    sockRef.current = s;

    const softReload = throttle(() => onSoftReload && onSoftReload(), 800);

    s.on("connect", () => {
      // join room ของผู้ใช้ ลด noise
      s.emit("join", { room: `user:${username}` });
      // ถ้ามี room อื่น (team/company) ค่อย emit เพิ่มได้ที่นี่
      // s.emit("join", { room: `team:${team}` });
    });

    // เหตุการณ์เบา ๆ → ให้รีโหลดตามฟิลเตอร์ปัจจุบัน
    s.on("assignments.changed", softReload);
    s.on("assignments.created", softReload);
    s.on("assignments.deleted", softReload);

    // แบบเจาะจง แพตช์แถวเดียว
    s.on("assignments.updated", (payload) => {
      try {
        if (onPatch) onPatch(payload || {});
      } catch (_) { /* no-op */ }
    });

    // แจ้งเตือนครบกำหนด/ใกล้ครบ
    s.on("assignments.due_alert", (payload) => {
      try {
        if (onDueAlert) onDueAlert(payload || {});
      } catch (_) { /* no-op */ }
    });

    // กัน memory leak
    return () => {
      try {
        s.removeAllListeners();
        s.close();
      } catch (_) { /* no-op */ }
    };
  }, [enabled, baseUrl, token, username, onSoftReload, onPatch, onDueAlert, socketPath]);

  return sockRef; // เผื่ออยากใช้ต่อ
}
