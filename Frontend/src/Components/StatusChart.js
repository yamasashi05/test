import React, { useState, useRef } from 'react';
import {
  Chart as ChartJS,
  BarElement,
  CategoryScale,
  LinearScale,
  ArcElement,
  RadialLinearScale,
  Tooltip,
  Legend
} from 'chart.js';
import { Bar, Pie, Doughnut, PolarArea } from 'react-chartjs-2';
import './StatusChart.css';

ChartJS.register(
  BarElement,
  CategoryScale,
  LinearScale,
  ArcElement,
  RadialLinearScale,
  Tooltip,
  Legend
);

const progressLabels = {
  accountant: "บันทึกบัญชี",
  reviewer: "ผู้สอบทาน",
  drafter: "ผู้ Draft",
  dbd_borjor5: "นำส่งบอจ.5 (DBD)",
  dbd_submission: "นำส่งงบการเงิน (DBD)",
  rd_pnd50: "ภ.ง.ด.50 (RD)",
  aorn_submission: "ส่งงบพี่อ้อน",
  invoice_service: "เลขที่ Invoice ค่าทำ",
  invoice_exam: "เลขที่ Invoice ค่าสอบ"
};

const chartTypes = {
  bar: Bar,
  pie: Pie,
  doughnut: Doughnut,
  polar: PolarArea
};

const getBootstrapColor = (status) => {
  switch (status) {
    case 'เสร็จสิ้นแล้ว': return 'success';
    case 'กำลังดำเนินการ': return 'warning';
    case 'ยังไม่มีการดำเนินงาน': return 'secondary';
    default: return 'light';
  }
};

export default function StatusChart({ summary, paymentSummary, onChartClick, onPaymentClick }) {
  const [selectedChart, setSelectedChart] = useState('bar');
  const chartRef = useRef();
  const statuses = ["ยังไม่มีการดำเนินงาน", "กำลังดำเนินการ", "เสร็จสิ้นแล้ว"];
  const labels = Object.keys(summary).map(key => progressLabels[key]);
  const paymentChartRef = useRef();

  const handlePaymentClick = (event) => {
    const chart = paymentChartRef.current;
    if (!chart) return;
    const elements = chart.getElementsAtEventForMode(event.nativeEvent, 'nearest', { intersect: true }, true);
    if (elements.length > 0 && onPaymentClick) {
      const index = elements[0].index;
      const label = ['ชำระแล้ว', 'ยังไม่ชำระ'][index];
      // 🔁 คล้ายกับการ filter แบบ step::status โดยใช้ payment::label
      onPaymentClick(`${label}`);
    }
  };

  const datasetByStatus = statuses.map((status, index) => ({
    label: status,
    data: Object.keys(summary).map(key => summary[key]?.[status] || 0),
    backgroundColor: ['#e0e0e0', '#ffd666', '#95de64'][index]
  }));

  const stackedData = { labels, datasets: datasetByStatus };

  const pieValues = statuses.map(status =>
    Object.values(summary).reduce((total, field) => total + (field[status] || 0), 0)
  );

  const firstKey = Object.keys(summary)[0];
  const totalCount = summary[firstKey]
    ? Object.values(summary[firstKey]).reduce((sum, val) => sum + val, 0)
    : 0;

  const pieData = {
    labels: statuses,
    datasets: [{
      data: pieValues,
      backgroundColor: ['#e0e0e0', '#ffd666', '#95de64']
    }]
  };

  const handleExport = () => {
    const url = chartRef.current.toBase64Image();
    const link = document.createElement('a');
    link.href = url;
    link.download = 'status-chart.png';
    link.click();
  };

  const handleChartClick = (evt, elements) => {
    if (elements.length > 0) {
      const datasetIndex = elements[0].datasetIndex;
      const index = elements[0].index;
      const status = statuses[datasetIndex];
      const stepKey = Object.keys(summary)[index];
      if (onChartClick) onChartClick({ stepKey, status });
    }
  };

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { position: 'top' },
      tooltip: {
        callbacks: {
          label: function (context) {
            const value = context.raw;
            const percent = ((value / totalCount) * 100).toFixed(1);
            return `${context.label}: ${value} บริษัท (${percent}%)`;
          }
        }
      }
    },
    onClick: handleChartClick,
    scales: selectedChart === 'bar' ? {
      y: {
        beginAtZero: true,
        title: { display: true, text: 'จำนวนบริษัท' }
      }
    } : undefined
  };

  const ChartComponent = chartTypes[selectedChart];

  return (
    <div className="container my-4 fade-in">
      <div className="row g-4">
        <div className="col-12">
          <div className="row g-4 align-items-stretch">
            <div className="col-12 col-md-8 col-xl-8">
              <div style={{ minHeight: '300px' }}>
                <ChartComponent
                  ref={chartRef}
                  data={selectedChart === 'bar' ? stackedData : pieData}
                  options={chartOptions}
                />
              </div>
            </div>

            {paymentSummary && (
              <div className="col-12 col-md-4 col-xl-4 d-flex">
                <div className="card w-100 shadow-sm border-0 text-center p-3 fade-in d-flex flex-column justify-content-center">
                  <h5 className="fw-bold text-success mb-3">💰 การชำระเงิน</h5>
                  <div style={{ width: '100%', maxWidth: '180px', margin: 'auto' }} onClick={handlePaymentClick}>
                    <Pie
                      ref={paymentChartRef}
                      data={{
                        labels: ['ชำระแล้ว', 'ยังไม่ชำระ'],
                        datasets: [{
                          data: [
                            paymentSummary['ชำระแล้ว'] || 0,
                            paymentSummary['ยังไม่ชำระ'] || 0
                          ],
                          backgroundColor: ['#28a745', '#dc3545'],
                          borderWidth: 1
                        }]
                      }}
                    />
                    <div className="mt-3">
                      <p className="mb-0 text-muted">
                        รวมทั้งหมด <strong>{paymentSummary['ชำระแล้ว'] + paymentSummary['ยังไม่ชำระ']}</strong> บริษัท
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

        </div>

        <div className="col-12">
          <div className="card shadow-sm p-4">
            <h5 className="text-primary mb-3">📋 สรุปตามแต่ละขั้นตอน</h5>
            <div className="row g-3">
              {Object.entries(summary).map(([step, values]) => (
                <div className="col-12 col-sm-6 col-md-4 col-lg-3" key={step}>
                  <div className="card h-100 border-0 shadow-sm fade-in">
                    <div className="card-body">
                      <h6 className="card-title fw-bold text-primary mb-3">{progressLabels[step]}</h6>
                      {statuses.map(status => (
                        <div key={status} className="d-flex justify-content-between align-items-center py-1">
                          <span className="text-secondary">{status}</span>
                          <span className={`badge bg-${getBootstrapColor(status)} rounded-pill`}>
                            {values[status] || 0}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
