// RegistrationPaper.js
import React from "react";
import "./RegistrationPaper.css";


export default function RegistrationPaper({ data = {}, items = [], company = {}, copyType = 'original' }) {

    const fmt = n =>
        (+n || 0).toLocaleString(undefined, { minimumFractionDigits: 2 });

    const fmtDate = d =>
        d ? new Date(d).toLocaleDateString("th-TH", {
            year: "numeric", month: "short", day: "numeric"
        }) : "-";

    // แบ่งหน้าเหมือน invoice
    const chunkSize = 10;
    const pages = [];
    for (let i = 0; i < items.length; i += chunkSize) {
        pages.push(items.slice(i, i + chunkSize));
    }

    return (
        <>
            {pages.map((pageItems, pageIndex) => {
                const emptyRowCount = Math.max(0, chunkSize - pageItems.length);

                return (
                    <div key={pageIndex} className="regpaper-a4" style={{ position: "relative" }}>

                        {/* HEADER */}
                        <div className="regpaper-header">
                           <img src={process.env.PUBLIC_URL + "/favicon.jpg"} alt="logo" className="regpaper-logo" />


                            <div className="regpaper-head-right">
                                <div className="regpaper-title">
                                    ใบงานทะเบียน <span className="en">Registration Form</span> |
                                    {copyType === "original" ? " ต้นฉบับ" : " สำเนา"}
                                </div>

                                <div>เลขที่เอกสาร: <b>{data.regis_no || "-"}</b></div>
                                <div>วันที่สร้าง: <b>{fmtDate(data.created_at)}</b></div>
                            </div>
                        </div>

                        {/* COMPANY INFO */}
                        <div className="regpaper-company">
                            <div className="name">{company.company_name}</div>
                            <div className="addr">{company.address}</div>
                            <div className="tax">เลขที่ผู้เสียภาษี {company.tax_id}</div>
                            <div className="contact">
                                📞 {company.tel} ✉ {company.email}
                            </div>
                        </div>

                        {/* USER INFO */}
                        <div className="regpaper-meta">
                            <div>
                                <b>ชื่องานทะเบียน:</b> {data.title}
                            </div>
                            <div>
                                <b>ประเภทงาน:</b> {data.type_name}
                            </div>
                            <div>
                                <b>ผู้รับผิดชอบ:</b> {data.created_by_username}
                            </div>
                        </div>

                        {/* TABLE */}
                        <table className="regpaper-table">
                            <thead>
                                <tr>
                                    <th style={{ width: 50 }}>ลำดับ</th>
                                    <th>รายการ</th>
                                    <th style={{ width: 80 }}>จำนวน</th>
                                    <th style={{ width: 120 }}>หมายเหตุ</th>
                                </tr>
                            </thead>

                            <tbody>
                                {pageItems.map((it, idx) => (
                                    <tr key={idx}>
                                        <td>{(pageIndex * chunkSize) + idx + 1}</td>
                                        <td>{it.name}</td>
                                        <td className="text-center">{it.qty || "-"}</td>
                                        <td>{it.remark || "-"}</td>
                                    </tr>
                                ))}

                                {/* empty rows */}
                                {Array.from({ length: emptyRowCount }).map((_, i) => (
                                    <tr key={`empty-${i}`}>
                                        <td>&nbsp;</td>
                                        <td></td>
                                        <td></td>
                                        <td></td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>

                        {/* FINAL PAGE ONLY */}
                        {pageIndex === pages.length - 1 && (
                            <>
                                <div className="regpaper-sign">
                                    <div>
                                        <div className="sign-line"></div>
                                        <div>ผู้จัดทำ / Prepared By</div>
                                        <div>วันที่ __________________</div>
                                    </div>

                                    <div>
                                        <div className="sign-line"></div>
                                        <div>ผู้อนุมัติ / Approved By</div>
                                        <div>วันที่ __________________</div>
                                    </div>
                                </div>
                            </>
                        )}

                        {/* PAGE NUMBER */}
                        <div className="regpaper-page">
                            หน้า {pageIndex + 1} / {pages.length}
                        </div>
                    </div>
                );
            })}
        </>
    );
}
