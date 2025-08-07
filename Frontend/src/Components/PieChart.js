import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from "recharts";

function DashboardTeamManager() {
  const pieData1 = [
    { name: "PEAK Product AS-01", value: 252577.57 },
    { name: "PEAK Product AS-02", value: 116982.24 },
    { name: "Finspire GX-01", value: 32677.57 },
    { name: "อื่น ๆ", value: 32346.73 },
  ];
  const pieData2 = [
    { name: "ลูกค้าช่องทางออนไลน์ 1", value: 366228.97 },
    { name: "บริษัท สังคมสุขภาพ จำกัด", value: 39196.26 },
    { name: "บริษัท สรรพสินค้าเซ็นทรัล", value: 29158.88 },
  ];
  const pieData3 = [
    { name: "PEAK Product AS-01", value: 434584.11 },
  ];

  const pieColors1 = ["#3dd9e3", "#aaf2fa", "#bdf7fa", "#bdbdbd"];
  const pieColors2 = ["#3d5be3", "#8f91ffff", "#bdc1faff", "#bdbdbd"];
  const pieColors3 = ["#fcff46ff", "#f5fc98ff", "#efffc2ff", "#bdbdbd"];
  return (
    <>

      <div
        style={{ padding: "32px", background: "#f5f6fa", minHeight: "100vh" }}
      >
        
        {/* Dashboard 3 อันเรียงในแถวเดียว */}
        <div
          style={{
            display: "flex",
            gap: 75,
            justifyContent: "center",
            marginTop: 32,
          }}
        >
          {/* Dashboard 1 */}
          <div
            style={{
              width: 500,
              background: "#fff",
              borderRadius: 12,
              boxShadow: "0 2px 8px #eee",
              padding: 24,
            }}
          >
            {/* ...existing code... (dashboard 1 content) */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                marginBottom: 16,
              }}
            >
              <h2
                style={{
                  color: "#3a3a3a",
                  margin: 0,
                  fontSize: 20,
                  fontWeight: 600,
                }}
              >
                ขายอะไรดีที่สุด
              </h2>
              <span
                style={{
                  color: "#bdbdbd",
                  marginLeft: 8,
                  cursor: "pointer",
                  fontSize: 18,
                }}
              >
                ?
              </span>
            </div>
            <div
              style={{
                display: "flex",
                gap: 16,
                marginBottom: 24,
                width: "10%",
              }}
            >
              <select
                style={{
                  flex: 1,
                  padding: "8px 12px",
                  borderRadius: 6,
                  border: "1px solid #d1d5db",
                  fontSize: 16,
                }}
              >
                <option>เดือนนี้</option>
                <option>เดือนที่แล้ว</option>
                <option>ปีนี้</option>
              </select>
            </div>
            <div style={{ display: "flex", gap: 16 }}>
              {/* Pie Chart (Recharts) */}
              <div
                style={{
                  width: 200,
                  height: 200,
                  position: "relative",
                  marginRight: 24,
                  marginTop: 30,
                }}
              >
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={pieData1}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={50}
                      outerRadius={100}
                      fill="#8884d8"
                      paddingAngle={2}
                      label={false}
                    >
                      {pieData1.map((entry, index) => (
                        <Cell
                          key={`cell-${index}`}
                          fill={pieColors1[index % pieColors1.length]}
                        />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              {/* Summary */}
              <div style={{ flex: 1, textAlign: "right", marginTop: -75 }}>
                <div
                  style={{
                    fontSize: 32,
                    fontWeight: 600,
                    color: "#222",
                    textAlign: "right",
                  }}
                >
                </div>
                {/* Product List */}
                <div style={{ marginTop: 8, textAlign: "right", marginTop: -45}}>
                  {/* ...existing code... (product list) */}
                  <div>
                    <span style={{ flex: 1, color: "#222", fontWeight: 300, textAlign: "right", fontSize: 24 }}>
                      ยอดรวม
                    </span>
                  </div>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "flex-end"
                    }}
                  >
                    <span style={{ fontWeight: 500, color: "#222", textAlign: "right", marginBottom: 24, fontSize: 24, marginTop: 6 }}>
                      252,577.57{" "}
                      <span style={{ fontSize: 18, color: "#888" }}>บาท</span>
                      <div
                    style={{
                      color: "#e74c3c",
                      fontSize: 14,
                      marginLeft: 20,
                      marginTop: -8,
                      textAlign: "right"
                    }}
                  >
                    -11.93% MoM
                  </div>
                    </span>
                    
                  </div>
                  <div>
                    <span style={{ flex: 1, color: "#222", fontWeight: 300, textAlign: "right", fontSize: 14 }}>
                      PEAK Product AS-01
                    </span>
                  </div>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      marginBottom: -5,
                      justifyContent: "flex-end"
                    }}
                  >
                    <span
                      style={{
                        width: 12,
                        height: 12,
                        borderRadius: 6,
                        background: "#3dd9e3",
                        display: "inline-block",
                        marginRight: 8,
                      }}
                    ></span>
                    <span style={{ fontWeight: 500, color: "#222", textAlign: "right" }}>
                      252,577.57{" "}
                      <span style={{ fontSize: 13, color: "#888" }}>บาท</span>
                    </span>
                  </div>
                  <div
                    style={{
                      color: "#e74c3c",
                      fontSize: 14,
                      marginLeft: 20,
                      marginBottom: 8,
                      textAlign: "right"
                    }}
                  >
                    -11.93% MoM
                  </div>
                  <div>
                    <span style={{ flex: 1, color: "#222", fontWeight: 300, textAlign: "right", fontSize: 14 }}>
                      PEAK Product AS-02
                    </span>
                  </div>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      marginBottom: -5,
                      justifyContent: "flex-end"
                    }}
                  >
                    <span
                      style={{
                        width: 12,
                        height: 12,
                        borderRadius: 6,
                        background: "#aaf2fa",
                        display: "inline-block",
                        marginRight: 8,
                      }}
                    ></span>
                    <span style={{ fontWeight: 500, color: "#222", textAlign: "right" }}>
                      116,982.24{" "}
                      <span style={{ fontSize: 13, color: "#888" }}>บาท</span>
                    </span>
                  </div>
                  <div
                    style={{
                      color: "#27ae60",
                      fontSize: 14,
                      marginLeft: 20,
                      marginBottom: 8,
                      textAlign: "right"
                    }}
                  >
                    +3.97% MoM
                  </div>
                  <div>
                    <span style={{ flex: 1, color: "#222", fontWeight: 300, textAlign: "right", fontSize: 14 }}>
                      Finspire GX-01
                    </span>
                  </div>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      marginBottom: -5,
                      justifyContent: "flex-end"
                    }}
                  >
                    <span
                      style={{
                        width: 12,
                        height: 12,
                        borderRadius: 6,
                        background: "#bdf7fa",
                        display: "inline-block",
                        marginRight: 8,
                      }}
                    ></span>
                    <span style={{ fontWeight: 500, color: "#222", textAlign: "right" }}>
                      32,677.57{" "}
                      <span style={{ fontSize: 13, color: "#888" }}>บาท</span>
                    </span>
                  </div>
                  <div
                    style={{
                      color: "#27ae60",
                      fontSize: 14,
                      marginLeft: 20,
                      marginBottom: 8,
                      textAlign: "right"
                    }}
                  >
                    +2.94% MoM
                  </div>
                  <div>
                    <span style={{ flex: 1, color: "#222", fontWeight: 300, textAlign: "right", fontSize: 14 }}>
                      อื่น ๆ
                    </span>
                  </div>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      marginBottom: 6,
                      justifyContent: "flex-end"
                    }}
                  >
                    <span
                      style={{
                        width: 12,
                        height: 12,
                        borderRadius: 6,
                        background: "#bdbdbd",
                        display: "inline-block",
                        marginRight: 8,
                      }}
                    ></span>
                    <span style={{ fontWeight: 600, color: "#222", textAlign: "right" }}>
                      32,346.73{" "}
                      <span style={{ fontSize: 13, color: "#888" }}>บาท</span>
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
          {/* Dashboard 2 */}
          <div
            style={{
              width: 500,
              background: "#fff",
              borderRadius: 12,
              boxShadow: "0 2px 8px #eee",
              padding: 24,
            }}
          >
            {/* ...existing code... (dashboard 1 content) */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                marginBottom: 16,
              }}
            >
              <h2
                style={{
                  color: "#3a3a3a",
                  margin: 0,
                  fontSize: 20,
                  fontWeight: 600,
                }}
              >
                ขายใครได้มากที่สุด
              </h2>
              <span
                style={{
                  color: "#bdbdbd",
                  marginLeft: 8,
                  cursor: "pointer",
                  fontSize: 18,
                }}
              >
                ?
              </span>
            </div>
            <div
              style={{
                display: "flex",
                gap: 16,
                marginBottom: 24,
                width: "10%",
              }}
            >
              <select
                style={{
                  flex: 1,
                  padding: "8px 12px",
                  borderRadius: 6,
                  border: "1px solid #d1d5db",
                  fontSize: 16,
                }}
              >
                <option>เดือนนี้</option>
                <option>เดือนที่แล้ว</option>
                <option>ปีนี้</option>
              </select>
            </div>
            <div style={{ display: "flex", gap: 16 }}>
              {/* Pie Chart (Recharts) */}
              <div
                style={{
                  width: 200,
                  height: 200,
                  position: "relative",
                  marginRight: 24,
                  marginTop: 30,
                }}
              >
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={pieData2}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={50}
                      outerRadius={100}
                      fill="#8884d8"
                      paddingAngle={2}
                      label={false}
                    >
                      {pieData2.map((entry, index) => (
                        <Cell
                          key={`cell-${index}`}
                          fill={pieColors2[index % pieColors2.length]}
                        />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              {/* Summary */}
              <div style={{ flex: 1, textAlign: "right", marginTop: -75 }}>
                <div
                  style={{
                    fontSize: 32,
                    fontWeight: 600,
                    color: "#222",
                    textAlign: "right",
                  }}
                >
                </div>
                {/* Product List */}
                <div style={{ marginTop: 8, textAlign: "right", marginTop: -45}}>
                  {/* ...existing code... (product list) */}
                  <div>
                    <span style={{ flex: 1, color: "#222", fontWeight: 300, textAlign: "right", fontSize: 24 }}>
                      ยอดรวม
                    </span>
                  </div>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "flex-end"
                    }}
                  >
                    <span style={{ fontWeight: 500, color: "#222", textAlign: "right", marginBottom: 24, fontSize: 24, marginTop: 6 }}>
                      434,584.11{" "}
                      <span style={{ fontSize: 18, color: "#888" }}>บาท</span>
                      <div
                    style={{
                      color: "#e74c3c",
                      fontSize: 14,
                      marginLeft: 20,
                      marginTop: -8,
                      textAlign: "right"
                    }}
                  >
                    -11.93% MoM
                  </div>
                    </span>
                    
                  </div>
                  <div>
                    <span style={{ flex: 1, color: "#222", fontWeight: 300, textAlign: "right", fontSize: 14 }}>
                      ลูกค้าช่องทางออนไลน์ 1
                    </span>
                  </div>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      marginBottom: -5,
                      justifyContent: "flex-end"
                    }}
                  >
                    <span
                      style={{
                        width: 12,
                        height: 12,
                        borderRadius: 6,
                        background: "#3d5be3",
                        display: "inline-block",
                        marginRight: 8,
                      }}
                    ></span>
                    <span style={{ fontWeight: 500, color: "#222", textAlign: "right" }}>
                      252,577.57{" "}
                      <span style={{ fontSize: 13, color: "#888" }}>บาท</span>
                    </span>
                  </div>
                  <div
                    style={{
                      color: "#e74c3c",
                      fontSize: 14,
                      marginLeft: 20,
                      marginBottom: 8,
                      textAlign: "right"
                    }}
                  >
                    -11.93% MoM
                  </div>
                  <div>
                    <span style={{ flex: 1, color: "#222", fontWeight: 300, textAlign: "right", fontSize: 14 }}>
                      บริษัท สังคมสุขภาพ จำกัด
                    </span>
                  </div>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      marginBottom: -5,
                      justifyContent: "flex-end"
                    }}
                  >
                    <span
                      style={{
                        width: 12,
                        height: 12,
                        borderRadius: 6,
                        background: "#8f91ffff",
                        display: "inline-block",
                        marginRight: 8,
                      }}
                    ></span>
                    <span style={{ fontWeight: 500, color: "#222", textAlign: "right" }}>
                      116,982.24{" "}
                      <span style={{ fontSize: 13, color: "#888" }}>บาท</span>
                    </span>
                  </div>
                  <div
                    style={{
                      color: "#27ae60",
                      fontSize: 14,
                      marginLeft: 20,
                      marginBottom: 8,
                      textAlign: "right"
                    }}
                  >
                    +3.97% MoM
                  </div>
                  <div>
                    <span style={{ flex: 1, color: "#222", fontWeight: 300, textAlign: "right", fontSize: 14 }}>
                      บริษัท สรรพสินค้าเซ็นทรัล
                    </span>
                  </div>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      marginBottom: -5,
                      justifyContent: "flex-end"
                    }}
                  >
                    <span
                      style={{
                        width: 12,
                        height: 12,
                        borderRadius: 6,
                        background: "#bdc1faff",
                        display: "inline-block",
                        marginRight: 8,
                      }}
                    ></span>
                    <span style={{ fontWeight: 500, color: "#222", textAlign: "right" }}>
                      32,677.57{" "}
                      <span style={{ fontSize: 13, color: "#888" }}>บาท</span>
                    </span>
                  </div>
                  <div
                    style={{
                      color: "#27ae60",
                      fontSize: 14,
                      marginLeft: 20,
                      marginBottom: 8,
                      textAlign: "right"
                    }}
                  >
                    +2.94% MoM
                  </div>
                </div>
              </div>
            </div>
          </div>
          {/* Dashboard 3 */}
          <div
            style={{
              width: 500,
              background: "#fff",
              borderRadius: 12,
              boxShadow: "0 2px 8px #eee",
              padding: 24,
            }}
          >
            {/* ...existing code... (dashboard 1 content) */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                marginBottom: 16,
              }}
            >
              <h2
                style={{
                  color: "#3a3a3a",
                  margin: 0,
                  fontSize: 20,
                  fontWeight: 600,
                }}
              >
                รายได้อะไรมากที่สุด
              </h2>
              <span
                style={{
                  color: "#bdbdbd",
                  marginLeft: 8,
                  cursor: "pointer",
                  fontSize: 18,
                }}
              >
                ?
              </span>
            </div>
            <div
              style={{
                display: "flex",
                gap: 16,
                marginBottom: 24,
                width: "10%",
              }}
            >
              <select
                style={{
                  flex: 1,
                  padding: "8px 12px",
                  borderRadius: 6,
                  border: "1px solid #d1d5db",
                  fontSize: 16,
                }}
              >
                <option>เดือนนี้</option>
                <option>เดือนที่แล้ว</option>
                <option>ปีนี้</option>
              </select>
            </div>
            <div style={{ display: "flex", gap: 16 }}>
              {/* Pie Chart (Recharts) */}
              <div
                style={{
                  width: 200,
                  height: 200,
                  position: "relative",
                  marginRight: 24,
                  marginTop: 30,
                }}
              >
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={pieData3}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={50}
                      outerRadius={100}
                      fill="#8884d8"
                      paddingAngle={2}
                      label={false}
                    >
                      {pieData3.map((entry, index) => (
                        <Cell
                          key={`cell-${index}`}
                          fill={pieColors3[index % pieColors3.length]}
                        />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              {/* Summary */}
              <div style={{ flex: 1, textAlign: "right", marginTop: -75 }}>
                <div
                  style={{
                    fontSize: 32,
                    fontWeight: 600,
                    color: "#222",
                    textAlign: "right",
                  }}
                >
                </div>
                {/* Product List */}
                <div style={{ marginTop: 8, textAlign: "right", marginTop: -45}}>
                  {/* ...existing code... (product list) */}
                  <div>
                    <span style={{ flex: 1, color: "#222", fontWeight: 300, textAlign: "right", fontSize: 24 }}>
                      ยอดรวม
                    </span>
                  </div>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "flex-end"
                    }}
                  >
                    <span style={{ fontWeight: 500, color: "#222", textAlign: "right", marginBottom: 24, fontSize: 24, marginTop: 6 }}>
                      252,577.57{" "}
                      <span style={{ fontSize: 18, color: "#888" }}>บาท</span>
                      <div
                    style={{
                      color: "#e74c3c",
                      fontSize: 14,
                      marginLeft: 20,
                      marginTop: -8,
                      textAlign: "right"
                    }}
                  >
                    -11.93% MoM
                  </div>
                    </span>
                    
                  </div>
                  <div>
                    <span style={{ flex: 1, color: "#222", fontWeight: 300, textAlign: "right", fontSize: 14 }}>
                      PEAK Product AS-01
                    </span>
                  </div>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      marginBottom: -5,
                      justifyContent: "flex-end"
                    }}
                  >
                    <span
                      style={{
                        width: 12,
                        height: 12,
                        borderRadius: 6,
                        background: "#e0e33dff",
                        display: "inline-block",
                        marginRight: 8,
                      }}
                    ></span>
                    <span style={{ fontWeight: 500, color: "#222", textAlign: "right" }}>
                      252,577.57{" "}
                      <span style={{ fontSize: 13, color: "#888" }}>บาท</span>
                    </span>
                  </div>
                  <div
                    style={{
                      color: "#e74c3c",
                      fontSize: 14,
                      marginLeft: 20,
                      marginBottom: 8,
                      textAlign: "right"
                    }}
                  >
                    -11.93% MoM
                  </div>
                  <div>
                    <span style={{ flex: 1, color: "#222", fontWeight: 300, textAlign: "right", fontSize: 14 }}>
                      PEAK Product AS-02
                    </span>
                  </div>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      marginBottom: -5,
                      justifyContent: "flex-end"
                    }}
                  >
                    <span
                      style={{
                        width: 12,
                        height: 12,
                        borderRadius: 6,
                        background: "#f4fd75ff",
                        display: "inline-block",
                        marginRight: 8,
                      }}
                    ></span>
                    <span style={{ fontWeight: 500, color: "#222", textAlign: "right" }}>
                      116,982.24{" "}
                      <span style={{ fontSize: 13, color: "#888" }}>บาท</span>
                    </span>
                  </div>
                  <div
                    style={{
                      color: "#27ae60",
                      fontSize: 14,
                      marginLeft: 20,
                      marginBottom: 8,
                      textAlign: "right"
                    }}
                  >
                    +3.97% MoM
                  </div>
                  <div>
                    <span style={{ flex: 1, color: "#222", fontWeight: 300, textAlign: "right", fontSize: 14 }}>
                      Finspire GX-01
                    </span>
                  </div>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      marginBottom: -5,
                      justifyContent: "flex-end"
                    }}
                  >
                    <span
                      style={{
                        width: 12,
                        height: 12,
                        borderRadius: 6,
                        background: "#eafabdff",
                        display: "inline-block",
                        marginRight: 8,
                      }}
                    ></span>
                    <span style={{ fontWeight: 500, color: "#222", textAlign: "right" }}>
                      32,677.57{" "}
                      <span style={{ fontSize: 13, color: "#888" }}>บาท</span>
                    </span>
                  </div>
                  <div
                    style={{
                      color: "#27ae60",
                      fontSize: 14,
                      marginLeft: 20,
                      marginBottom: 8,
                      textAlign: "right"
                    }}
                  >
                    +2.94% MoM
                  </div>
                  <div>
                    <span style={{ flex: 1, color: "#222", fontWeight: 300, textAlign: "right", fontSize: 14 }}>
                      อื่น ๆ
                    </span>
                  </div>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      marginBottom: 6,
                      justifyContent: "flex-end"
                    }}
                  >
                    <span
                      style={{
                        width: 12,
                        height: 12,
                        borderRadius: 6,
                        background: "#bdbdbd",
                        display: "inline-block",
                        marginRight: 8,
                      }}
                    ></span>
                    <span style={{ fontWeight: 600, color: "#222", textAlign: "right" }}>
                      32,346.73{" "}
                      <span style={{ fontSize: 13, color: "#888" }}>บาท</span>
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

export default DashboardTeamManager;
