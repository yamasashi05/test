import React, { useState } from "react";

const ZoomableImage = ({ src }) => {
  const [scale, setScale] = useState(1);
  const [translate, setTranslate] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const [origin, setOrigin] = useState({ x: 0, y: 0 });

  const handleWheel = (e) => {
    e.preventDefault();
    const newScale = Math.min(Math.max(0.5, scale + e.deltaY * -0.001), 5);
    setScale(newScale);
  };

  const handleMouseDown = (e) => {
    setDragging(true);
    setOrigin({ x: e.clientX - translate.x, y: e.clientY - translate.y });
  };

  const handleMouseMove = (e) => {
    if (!dragging) return;
    setTranslate({
      x: e.clientX - origin.x,
      y: e.clientY - origin.y,
    });
  };

  const handleMouseUp = () => setDragging(false);

  return (
    <div
      onWheel={handleWheel}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
      style={{
        display: "flex",
        justifyContent: "center",
        alignItems: "center",
        width: "100vw",
        height: "100vh",
        overflow: "hidden",
        cursor: dragging ? "grabbing" : "grab",
      }}
    >
      <img
        src={src}
        alt="Zoomable"
        style={{
          transform: `scale(${scale}) translate(${translate.x / scale}px, ${translate.y / scale}px)`,
          transformOrigin: "center center",
          transition: dragging ? "none" : "transform 0.1s ease-out",
          maxWidth: "100%",
          maxHeight: "100%",
          objectFit: "contain",
          userSelect: "none",
          border: "none",
        }}
        draggable="false"
      />
    </div>
  );
};

export default ZoomableImage;
