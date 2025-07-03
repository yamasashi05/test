import axios from 'axios';
import { Button } from 'react-bootstrap';

function ExportCustomRentButton({ selectedIds }) {
  const token = localStorage.getItem('token');

  const handleExportCustomRent = async () => {
    if (!selectedIds || selectedIds.length === 0) {
      alert('กรุณาเลือกรายการที่ต้องการ Export');
      return;
    }

    try {
      const response = await axios.post(
        `${process.env.REACT_APP_API_URL}/api/export/export-custom-rent`, // เปลี่ยนเป็น IP จริงของคุณ
        { ids: selectedIds },
        {
          responseType: 'blob',
          headers: {
            Authorization: `Bearer ${token}`
          }
        }
      );

      const blob = new Blob([response.data], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', 'rent_export.xlsx');
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (error) {
      console.error('❌ Export failed:', error);
      alert('Export ไม่สำเร็จ');
    }
  };

  return (
    <Button
      variant="success"
      className="mb-3 ms-2"
      onClick={handleExportCustomRent}
      disabled={selectedIds.length === 0}
    >
      📊 Export รายงานค่าเช่าแบบใหม่
    </Button>
  );
}

export default ExportCustomRentButton;
