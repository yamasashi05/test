import React, { useState, useEffect } from "react";
import { Pagination } from "react-bootstrap";

const CustomPagination = ({ totalPages, currentPage, onPageChange }) => {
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

  return (
    <Pagination className="justify-content-center mt-3">
      <Pagination.First onClick={() => onPageChange(1)} disabled={currentPage === 1} />
      <Pagination.Prev onClick={() => onPageChange(currentPage - 1)} disabled={currentPage === 1} />

      {pages[0] > 1 && <Pagination.Ellipsis disabled />}

      {pages.map((num) => (
        <Pagination.Item
          key={num}
          active={num === currentPage}
          onClick={() => onPageChange(num)}
        >
          {num}
        </Pagination.Item>
      ))}

      {pages[pages.length - 1] < totalPages && <Pagination.Ellipsis disabled />}

      <Pagination.Next
        onClick={() => onPageChange(currentPage + 1)}
        disabled={currentPage === totalPages}
      />
      <Pagination.Last
        onClick={() => onPageChange(totalPages)}
        disabled={currentPage === totalPages}
      />
    </Pagination>
  );
};

export default CustomPagination;
