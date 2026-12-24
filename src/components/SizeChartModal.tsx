"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { Spinner } from "./Spinner";
import styles from "./SizeChartModal.module.css";

export type SizeChartNote = {
  label: string;
  description: string;
};

export type SizeChartRow = {
  id: number | string;
  sizeLabel: string;
  order: number;
  measurementsCm: Record<string, string | number>;
  measurementsIn: Record<string, string | number>;
};

export type SizeChartData = {
  id: number | string;
  name: string;
  slug: string;
  garmentType: string;
  toleranceNote: string;
  diagramImage: string | null;
  defaultUnit: "cm" | "in";
  columns: string[];
  notesHeading: string;
  howToMeasure: SizeChartNote[];
  rows: SizeChartRow[];
};

type Props = {
  productName: string;
  selectedSize?: string;
  chart: SizeChartData | null;
  loading?: boolean;
  error?: string;
  onClose: () => void;
};

function ShirtMeasurementDiagram() {
  return (
    <div className={styles.diagram} aria-label="Shirt measurement guide showing sleeve length, front length, chest, and shoulder">
      <svg viewBox="0 0 640 270" role="img" aria-label="Front and back shirt diagram with measurement guides">
        <defs>
          <marker id="sc-arrow" viewBox="0 0 8 8" refX="4" refY="4" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
            <path d="M1 1.5L6.5 4L1 6.5" fill="none" stroke="#c52f3b" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
          </marker>
        </defs>

        {/* FRONT VIEW */}
        <g transform="translate(18, 12)">
          {/* Collar */}
          <path d="M126 16 Q150 28 174 16 L186 28 Q168 48 150 38 Q132 48 114 28 Z" fill="#fff" stroke="#2d2b29" strokeWidth="1.3" strokeLinejoin="round" />
          <path d="M126 16 Q150 6 174 16" fill="none" stroke="#2d2b29" strokeWidth="1.2" />
          {/* Body */}
          <path d="M114 28 L72 48 L48 122 L88 134 L94 102 L92 222 Q150 242 208 222 L206 102 L212 134 L252 122 L228 48 L186 28" fill="#fff" stroke="#2d2b29" strokeWidth="1.3" strokeLinejoin="round" />
          {/* Sleeves seam */}
          <path d="M94 102 L72 48 M206 102 L228 48" fill="none" stroke="#2d2b29" strokeWidth="0.9" opacity="0.6" />
          {/* Center placket & buttons */}
          <line x1="146" y1="38" x2="146" y2="232" stroke="#2d2b29" strokeWidth="0.9" />
          <line x1="154" y1="38" x2="154" y2="232" stroke="#2d2b29" strokeWidth="0.9" />
          {[58, 92, 126, 160, 194].map((cy) => (
            <circle key={cy} cx="150" cy={cy} r="2.2" fill="#fff" stroke="#2d2b29" strokeWidth="0.9" />
          ))}
          {/* Hem seam */}
          <path d="M92 216 Q150 236 208 216" fill="none" stroke="#2d2b29" strokeWidth="0.7" opacity="0.45" />

          {/* Measurement: Sleeve Length */}
          <line x1="60" y1="48" x2="36" y2="118" stroke="#c52f3b" strokeWidth="1.1" strokeDasharray="3 2.5" markerStart="url(#sc-arrow)" markerEnd="url(#sc-arrow)" />
          <text x="20" y="76" fontSize="9.5" fontWeight="600" fill="#242323" textAnchor="middle">SLEEVE</text>
          <text x="20" y="88" fontSize="9.5" fontWeight="600" fill="#242323" textAnchor="middle">LENGTH</text>

          {/* Measurement: Front Length */}
          <line x1="168" y1="32" x2="168" y2="226" stroke="#c52f3b" strokeWidth="1.1" strokeDasharray="3 2.5" markerStart="url(#sc-arrow)" markerEnd="url(#sc-arrow)" />
          <text x="176" y="72" fontSize="9.5" fontWeight="600" fill="#242323">FRONT</text>
          <text x="176" y="84" fontSize="9.5" fontWeight="600" fill="#242323">LENGTH</text>

          {/* Measurement: Chest */}
          <line x1="94" y1="122" x2="206" y2="122" stroke="#c52f3b" strokeWidth="1.1" strokeDasharray="3 2.5" markerStart="url(#sc-arrow)" markerEnd="url(#sc-arrow)" />
          <text x="150" y="116" fontSize="9.5" fontWeight="600" fill="#242323" textAnchor="middle">CHEST</text>
        </g>

        {/* BACK VIEW */}
        <g transform="translate(332, 12)">
          {/* Collar back */}
          <path d="M114 26 Q150 10 186 26 L180 14 Q150 4 120 14 Z" fill="#fff" stroke="#2d2b29" strokeWidth="1.3" strokeLinejoin="round" />
          {/* Body */}
          <path d="M114 26 L72 48 L48 122 L88 134 L94 102 L92 222 Q150 242 208 222 L206 102 L212 134 L252 122 L228 48 L186 26" fill="#fff" stroke="#2d2b29" strokeWidth="1.3" strokeLinejoin="round" />
          {/* Back yoke & sleeve seams */}
          <line x1="84" y1="78" x2="216" y2="78" stroke="#2d2b29" strokeWidth="0.9" opacity="0.65" />
          <path d="M94 102 L72 48 M206 102 L228 48" fill="none" stroke="#2d2b29" strokeWidth="0.9" opacity="0.6" />
          {/* Hem seam */}
          <path d="M92 216 Q150 236 208 216" fill="none" stroke="#2d2b29" strokeWidth="0.7" opacity="0.45" />

          {/* Measurement: Shoulder */}
          <line x1="74" y1="50" x2="226" y2="50" stroke="#c52f3b" strokeWidth="1.1" strokeDasharray="3 2.5" markerStart="url(#sc-arrow)" markerEnd="url(#sc-arrow)" />
          <text x="150" y="64" fontSize="9.5" fontWeight="600" fill="#242323" textAnchor="middle">SHOULDER</text>
        </g>
      </svg>
    </div>
  );
}

export function SizeChartModal({
  productName,
  selectedSize,
  chart,
  loading = false,
  error = "",
  onClose,
}: Props) {
  const [unit, setUnit] = useState<"cm" | "in">(chart?.defaultUnit ?? "cm");
  const [hoveredRow, setHoveredRow] = useState<string | number | null>(null);
  const [hoveredCol, setHoveredCol] = useState<number | null>(null);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const lenis = (window as unknown as { __lenis?: { stop: () => void; start: () => void } }).__lenis;
    lenis?.stop();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      lenis?.start();
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [onClose]);

  const activeSizeLower = (selectedSize ?? "").trim().toLowerCase();

  return (
    <div
      className={styles.overlay}
      role="dialog"
      aria-modal="true"
      aria-labelledby="size-chart-title"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className={styles.modal}>
        <header className={styles.header}>
          <div className={styles.heading}>
            <h2 id="size-chart-title">{productName}</h2>
            <p>{chart?.name || "Size Chart"}</p>
          </div>
          <button
            type="button"
            className={styles.closeBtn}
            onClick={onClose}
            aria-label="Close size chart"
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none">
              <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
            </svg>
          </button>
        </header>

        <div className={styles.body}>
          {loading ? (
            <Spinner />
          ) : error ? (
            <p className={styles.error} role="alert">{error}</p>
          ) : !chart ? (
            <p className={styles.status}>Size chart is not available for this product.</p>
          ) : (
            <>
              {chart.toleranceNote && (
                <p className={styles.toleranceNote}>{chart.toleranceNote}</p>
              )}

              {chart.diagramImage ? (
                <div className={styles.diagramImageWrap}>
                  <Image
                    src={chart.diagramImage}
                    alt={`${chart.name} measurement guide`}
                    width={640}
                    height={280}
                    unoptimized
                  />
                </div>
              ) : chart.garmentType === "shirt" ? (
                <ShirtMeasurementDiagram />
              ) : null}

              <div className={styles.unitToggle} role="tablist" aria-label="Measurement unit">
                <button
                  type="button"
                  role="tab"
                  aria-selected={unit === "cm"}
                  className={unit === "cm" ? styles.activeUnit : ""}
                  onClick={() => setUnit("cm")}
                >
                  CM
                </button>
                <span aria-hidden="true">|</span>
                <button
                  type="button"
                  role="tab"
                  aria-selected={unit === "in"}
                  className={unit === "in" ? styles.activeUnit : ""}
                  onClick={() => setUnit("in")}
                >
                  INCHES
                </button>
              </div>

              <div className={styles.tableWrap}>
                <table
                  className={styles.table}
                  onMouseLeave={() => {
                    setHoveredRow(null);
                    setHoveredCol(null);
                  }}
                >
                  <thead>
                    <tr>
                      <th scope="col" aria-label="Size" />
                      {chart.columns.map((col, colIdx) => (
                        <th
                          key={col}
                          scope="col"
                          className={hoveredCol === colIdx ? styles.hoveredColHead : ""}
                        >
                          {col}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {chart.rows.map((row) => {
                      const values = unit === "cm" ? row.measurementsCm : row.measurementsIn;
                      const isSelected = Boolean(activeSizeLower) && row.sizeLabel.trim().toLowerCase() === activeSizeLower;
                      const isHoveredRow = hoveredRow === row.id;
                      return (
                        <tr
                          key={row.id}
                          className={`${isSelected ? styles.selectedRow : ""} ${isHoveredRow ? styles.hoveredRow : ""}`}
                        >
                          <th
                            scope="row"
                            onMouseEnter={() => {
                              setHoveredRow(row.id);
                              setHoveredCol(null);
                            }}
                          >
                            {row.sizeLabel}
                          </th>
                          {chart.columns.map((col, colIdx) => {
                            const isHoveredCol = hoveredCol === colIdx;
                            const isIntersect = isHoveredRow && isHoveredCol;
                            return (
                              <td
                                key={col}
                                className={
                                  isIntersect
                                    ? styles.hoveredCell
                                    : isHoveredCol
                                      ? styles.hoveredCol
                                      : ""
                                }
                                onMouseEnter={() => {
                                  setHoveredRow(row.id);
                                  setHoveredCol(colIdx);
                                }}
                              >
                                {values[col] ?? "—"}
                              </td>
                            );
                          })}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {chart.howToMeasure.length > 0 && (
                <div className={styles.notes}>
                  {chart.notesHeading && <h3>{chart.notesHeading}</h3>}
                  <ul>
                    {chart.howToMeasure.map((note, idx) => (
                      <li key={`${idx}-${note.label}`}>
                        {note.label ? <strong>{note.label}: </strong> : null}
                        <span>{note.description}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
