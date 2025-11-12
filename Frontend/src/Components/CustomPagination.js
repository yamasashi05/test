import React, { useState, useEffect } from "react";
import { Pagination } from "react-bootstrap";

/**
 * CustomPagination Component
 * 
 * Props:
 * - totalPages: จำนวนหน้าทั้งหมด
 * - currentPage: หน้าปัจจุบัน
 * - onPageChange: ฟังก์ชัน callback (รับ newPage)
 * - disabled: ถ้า true จะปิดการคลิกทั้งหมด
 */
const CustomPagination = ({ totalPages = 1, currentPage = 1, onPageChange, disabled = false }) => {
  const [pages, setPages] = useState([]);

  useEffect(() => {
    const visiblePages = [];
    const maxVisible = 5;

    if (totalPages <= maxVisible) {
      for (let i = 1; i <= totalPages; i++) visiblePages.push(i);
    } else {
      let start = Math.max(1, currentPage - 2);
      let end = Math.min(totalPages, start + maxVisible - 1);

      if (end - start < maxVisible - 1) {
        start = Math.max(1, end - maxVisible + 1);
      }

      for (let i = start; i <= end; i++) visiblePages.push(i);
    }

    setPages(visiblePages);
  }, [totalPages, currentPage]);

  const handlePageClick = (page) => {
    if (!disabled && page !== currentPage && page >= 1 && page <= totalPages) {
      onPageChange(page);
    }
  };

  return (
    <Pagination className="justify-content-center mt-3">
      <Pagination.First onClick={() => handlePageClick(1)} disabled={currentPage === 1 || disabled} />
      <Pagination.Prev onClick={() => handlePageClick(currentPage - 1)} disabled={currentPage === 1 || disabled} />

      {pages[0] > 1 && <Pagination.Ellipsis disabled />}

      {pages.map((num) => (
        <Pagination.Item
          key={num}
          active={num === currentPage}
          disabled={disabled}
          onClick={() => handlePageClick(num)}
        >
          {num}
        </Pagination.Item>
      ))}

      {pages[pages.length - 1] < totalPages && <Pagination.Ellipsis disabled />}

      <Pagination.Next
        onClick={() => handlePageClick(currentPage + 1)}
        disabled={currentPage === totalPages || disabled}
      />
      <Pagination.Last
        onClick={() => handlePageClick(totalPages)}
        disabled={currentPage === totalPages || disabled}
      />
    </Pagination>
  );
};

export default CustomPagination;
