// src/components/Card6DonutPie.jsx
import React, { useMemo, useRef } from 'react';
import { Doughnut, Pie } from 'react-chartjs-2';
import { Chart as ChartJS } from 'chart.js/auto';

/* ---------- helpers ---------- */
function hm(mins) {
  const m = Number(mins || 0);
  const h = Math.floor(m / 60);
  const mm = m % 60;
  return `${h}h ${mm}m`;
}
function pct(value, total) {
  if (!total) return '0%';
  return `${Math.round((Number(value || 0) / total) * 100)}%`;
}

/** พาสเทลนุ่มๆ (HSL) */
function pastelPalette(n, s = 60, l = 80) {
  const arr = [];
  for (let i = 0; i < n; i++) {
    const h = Math.round((360 / Math.max(n, 1)) * i);
    arr.push(`hsl(${h} ${s}% ${l}%)`);
  }
  return arr;
}
function darker(color, amt = 12) {
  const m = color?.match?.(/^hsl\((\d+)\s+(\d+)%\s+(\d+)%\)$/i);
  if (!m) return color;
  const h = m[1], s = m[2], l = Math.max(0, Math.min(100, Number(m[3]) - amt));
  return `hsl(${h} ${s}% ${l}%)`;
}

/* center text plugin (แสดง total) — ใส่การ์ดกัน undefined */
const centerText = {
  id: 'centerText',
  afterDraw(chart, _args, opts) {
    try {
      if (!opts?.text) return;
      const ctx = chart?.ctx;
      const ca = chart?.chartArea;
      if (!ctx || !ca) return;

      const hasDs0 = Array.isArray(chart?.data?.datasets) && chart.data.datasets.length > 0;
      if (!hasDs0) return;

      const meta = chart?.getDatasetMeta ? chart.getDatasetMeta(0) : null;

      let x = (ca.left + ca.right) / 2;
      let y = (ca.top + ca.bottom) / 2;

      // ถ้ามี arc element อย่างน้อย ใช้ตำแหน่งของมัน (แต่ถ้าไม่มี ใช้ center ของ chartArea)
      if (meta && Array.isArray(meta.data) && meta.data[0] && meta.data[0].x != null && meta.data[0].y != null) {
        x = meta.data[0].x;
        y = meta.data[0].y;
      }

      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = opts.color || '#334155';
      ctx.font = `600 ${opts.fontSize || 16}px/1 sans-serif`;
      ctx.fillText(opts.text, x, y - 6);
      if (opts.subText) {
        ctx.font = `400 ${Math.max((opts.fontSize || 16) - 2, 10)}px/1 sans-serif`;
        ctx.fillStyle = opts.subColor || '#64748b';
        ctx.fillText(opts.subText, x, y + 12);
      }
      ctx.restore();
    } catch {
      // เงียบไว้ ไม่ให้ทำให้กราฟพัง
    }
  }
};

export default function Card6DonutPie({ basis }) {
  const donutRef = useRef(null);
  const pieRef = useRef(null);

  const perUser = Array.isArray(basis?.per_user) ? basis.per_user : [];
  const totalMinutes = Number(basis?.total_minutes_all || 0);
  const totalEntries = Number(basis?.total_entries_all || 0);
  const totalOT = Number(basis?.total_ot_minutes || 0);

  const labels = useMemo(() => perUser.map(u => u?.username ?? '—'), [perUser]);
  const minutesData = useMemo(() => perUser.map(u => Number(u?.total_minutes || 0)), [perUser]);
  const entriesData = useMemo(() => perUser.map(u => Number(u?.entry_count || 0)), [perUser]);

  const doughnutColors = useMemo(() => {
    const base = pastelPalette(Math.max(perUser.length, 1), 60, 80);
    return {
      bg: base,
      border: base.map(c => darker(c, 18)),
      hover: base.map(c => darker(c, 8)),
    };
  }, [perUser.length]);

  const pieColors = useMemo(() => {
    const base = pastelPalette(Math.max(perUser.length, 1), 55, 78);
    return {
      bg: base,
      border: base.map(c => darker(c, 16)),
      hover: base.map(c => darker(c, 6)),
    };
  }, [perUser.length]);

  const donutData = useMemo(() => ({
    labels,
    datasets: [{
      label: 'Minutes',
      data: minutesData,
      backgroundColor: doughnutColors.bg,
      hoverBackgroundColor: doughnutColors.hover,
      borderColor: doughnutColors.border,
      borderWidth: 1,
      cutout: '65%',
      spacing: 2,
    }],
  }), [labels, minutesData, doughnutColors]);

  const pieData = useMemo(() => ({
    labels,
    datasets: [{
      label: 'Entries',
      data: entriesData,
      backgroundColor: pieColors.bg,
      hoverBackgroundColor: pieColors.hover,
      borderColor: pieColors.border,
      borderWidth: 1,
      spacing: 2,
    }],
  }), [labels, entriesData, pieColors]);

  // รวม helper ที่ tooltip ใช้แบบปลอดภัย
  function safeTotalFromCtx(ctx) {
    try {
      const dsIndex = typeof ctx?.datasetIndex === 'number' ? ctx.datasetIndex : 0;
      const ds = ctx?.chart?.data?.datasets?.[dsIndex];
      const arr = Array.isArray(ds?.data) ? ds.data : [];
      return arr.reduce((a, b) => a + (Number(b) || 0), 0);
    } catch {
      return 0;
    }
  }

  const common = {
    responsive: true,
    maintainAspectRatio: false,
    animation: { duration: 300 },
    plugins: {
      legend: { position: 'right', labels: { boxWidth: 16, boxHeight: 16, usePointStyle: true, pointStyle: 'circle' } },
      tooltip: {
        callbacks: {
          label: (ctx) => {
            const val = Number(ctx?.parsed ?? 0);
            const total = safeTotalFromCtx(ctx);
            if (ctx?.dataset?.label === 'Minutes') {
              return ` ${ctx?.label ?? ''}: ${hm(val)} (${pct(val, total)})`;
            }
            return ` ${ctx?.label ?? ''}: ${val} entries (${pct(val, total)})`;
          }
        }
      }
    }
  };

  if (!perUser.length) {
    return <div className="text-muted">No chart data.</div>;
  }

  return (
    <div className="row g-3">
      <div className="col-lg-6">
        <div className="p-2 rounded-3" style={{background:'#fff', border:'1px solid #e5e7eb'}}>
          <div className="d-flex justify-content-between align-items-center mb-2">
            <div className="utsd-metric-label">Time Share by User</div>
            <span className="badge bg-light text-dark border">{hm(totalMinutes)} total</span>
          </div>
          <div style={{height: 320}}>
            <Doughnut
              ref={donutRef}
              data={donutData}
              options={{
                ...common,
                plugins: {
                  ...common.plugins,
                  centerText: {
                    text: hm(totalMinutes),
                    subText: 'Total',
                    fontSize: 16,
                    color: '#0f172a',
                    subColor: '#64748b'
                  }
                }
              }}
              plugins={[centerText]}
            />
          </div>
          <div className="small text-muted mt-2">
            รวม OT: <span className="text-danger fw-semibold">{hm(totalOT)}</span>
          </div>
        </div>
      </div>

      <div className="col-lg-6">
        <div className="p-2 rounded-3" style={{background:'#fff', border:'1px solid #e5e7eb'}}>
          <div className="d-flex justify-content-between align-items-center mb-2">
            <div className="utsd-metric-label">Entry Share by User</div>
            <span className="badge bg-light text-dark border">{totalEntries} entries</span>
          </div>
          <div style={{height: 320}}>
            <Pie
              ref={pieRef}
              data={pieData}
              options={common}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
