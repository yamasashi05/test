// src/components/DepartmentsBar.jsx
import React, { useMemo, useRef } from 'react';
import { Bar } from 'react-chartjs-2';
import { Chart as ChartJS } from 'chart.js/auto';

function hm(mins) {
  const m = Number(mins || 0);
  const h = Math.floor(m / 60);
  const mm = m % 60;
  return `${h}h ${mm}m`;
}
function hmColon(mins) {
  const m = Number(mins || 0);
  const h = Math.floor(m / 60);
  const mm = String(m % 60).padStart(2, '0');
  return `${h}:${mm}`;
}
function numberWithCommas(x) {
  const n = Number(x || 0);
  return n.toLocaleString();
}
function pastelPalette(n, s = 55, l = 78) {
  const arr = [];
  const N = Math.max(n, 1);
  for (let i = 0; i < N; i++) {
    const h = Math.round((360 / N) * i);
    arr.push(`hsl(${h} ${s}% ${l}%)`);
  }
  return arr;
}
function darker(color, amt = 14) {
  const m = color?.match?.(/^hsl\((\d+)\s+(\d+)%\s+(\d+)%\)$/i);
  if (!m) return color;
  const h = m[1], s = m[2], l = Math.max(0, Math.min(100, Number(m[3]) - amt));
  return `hsl(${h} ${s}% ${l}%)`;
}
function truncateLabel(str, max = 16) {
  const s = String(str ?? '');
  return s.length > max ? s.slice(0, max - 1) + '…' : s;
}

export default function DepartmentsBar({ items, onBarClick }) {
  const barRef = useRef(null);
  const safeItems = Array.isArray(items) ? items : [];

  // label เต็มจาก backend (name_th/name_en/code หรือ 'Unassigned')
  const rawLabels = useMemo(
    () => safeItems.map(it => (it?.department ?? '').toString().trim() || 'N/A'),
    [safeItems]
  );
  const labels = rawLabels;
  const minutes = useMemo(() => safeItems.map(it => Number(it?.minutes || 0)), [safeItems]);

  const colors = useMemo(() => {
    const base = pastelPalette(labels.length, 55, 78);
    return {
      bg: base,
      border: base.map(c => darker(c, 18)),
      hover: base.map(c => darker(c, 6)),
    };
  }, [labels.length]);

  const data = useMemo(() => ({
    labels: labels.map(l => truncateLabel(l, 18)),
    datasets: [{
      label: 'Minutes (H:MM)',
      data: minutes,
      backgroundColor: colors.bg,
      hoverBackgroundColor: colors.hover,
      borderColor: colors.border,
      borderWidth: 1.5,
      borderRadius: 8,
      maxBarThickness: 42,
      minBarLength: 2,
    }]
  }), [labels, minutes, colors]);

  const suggestedMax = useMemo(() => {
    const max = Math.max(...minutes, 0);
    return max > 0 ? Math.ceil(max * 1.1) : undefined;
  }, [minutes]);

  const options = useMemo(() => ({
    responsive: true,
    maintainAspectRatio: false,
    animation: { duration: 280, easing: 'easeOutCubic' },
    onClick: (evt) => {
      const chart = barRef.current;
      try {
        const points = chart?.getElementsAtEventForMode?.(evt, 'nearest', { intersect: true }, true) || [];
        if (points.length > 0) {
          const idx = points[0].index;
          const dep = rawLabels[idx];
          onBarClick?.(dep);
        }
      } catch { /* noop */ }
    },
    onHover: (evt, elements) => {
      const target = evt?.native?.target || evt?.target;
      if (!target) return;
      target.style.cursor = elements?.length ? 'pointer' : 'default';
    },
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: 'rgba(255,255,255,0.96)',
        titleColor: '#0f172a',
        bodyColor: '#0f172a',
        borderColor: '#e2e8f0',
        borderWidth: 1,
        padding: 10,
        displayColors: false,
        callbacks: {
          title: (items) => {
            const i = items?.[0]?.dataIndex ?? 0;
            return labels[i] ?? '';
          },
          // แสดงเป็น "510 min (8:30)"
          label: (ctx) => {
            const v = Number(ctx?.parsed?.y ?? 0);
            return ` ${numberWithCommas(v)} min (${hmColon(v)})`;
          },
        },
      },
      title: { display: false },
    },
    layout: { padding: { top: 6, left: 0, right: 6, bottom: 0 } },
    scales: {
      x: {
        grid: { display: false },
        ticks: {
          color: '#64748b',
          font: { weight: '600' },
          maxRotation: 0,
          autoSkip: true,
          callback: function(value, index) {
            const lbl = this.getLabelForValue(index) || '';
            return truncateLabel(lbl, 18);
          },
        },
      },
      y: {
        grid: { color: '#eef2f7' },
        ticks: {
          color: '#64748b',
          // แสดงเป็น "510 (8:30)"
          callback: (val) => {
            const v = Number(val || 0);
            return `${numberWithCommas(v)} (${hmColon(v)})`;
          },
        },
        beginAtZero: true,
        suggestedMax,
        title: {
          display: true,
          text: 'Minutes (H:MM)',
          color: '#64748b',
          font: { weight: '600' },
        },
      },
    },
  }), [rawLabels, labels, onBarClick, suggestedMax]);

  if (!safeItems.length) {
    return <div className="text-muted">No department data.</div>;
  }

  return (
    <div style={{ height: 360 }}>
      <Bar ref={barRef} data={data} options={options} />
    </div>
  );
}
