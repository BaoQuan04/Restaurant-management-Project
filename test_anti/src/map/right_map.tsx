import "./right_map.css";
import { useState } from "react";

type SeatType = "V" | "N";

interface Seat {
    id: string;
    label: string;
    type: SeatType;
}

function SeatCell({
    seat,
    selected,
    onClick,
}: {
    seat: Seat;
    selected: boolean;
    onClick: () => void;
}) {
    return (
        <div
            className={`rm-seat rm-seat-${seat.type} ${selected ? "rm-seat-selected" : ""}`}
            onClick={onClick}
        >
            <div className="rm-seat-box">{seat.label}</div>
            <span className="rm-seat-label">{selected ? "Selected" : "Available"}</span>
        </div>
    );
}

const leftSeats: Seat[] = [
    { id: "V-8-01", label: "V-8-01", type: "V" },
    { id: "V-8-02", label: "V-8-02", type: "V" },
    { id: "V-8-03", label: "V-8-03", type: "V" },
    { id: "V-8-04", label: "V-8-04", type: "V" },
];

// 7 columns (1-indexed), null = empty cell
// Row 1: cols 2, 4, 6
// Row 2: cols 3, 5
// Row 3: cols 3, 5
// Row 4: cols 4, 5
const rightRows: (Seat | null)[][] = [
    [null, { id: "N-4-03", label: "N-4-03", type: "N" }, null, { id: "N-4-02", label: "N-4-02", type: "N" }, null, { id: "N-4-01", label: "N-4-01", type: "N" }, null],
    [null, null, { id: "N-8-02", label: "N-8-02", type: "N" }, null, { id: "N-8-01", label: "N-8-01", type: "N" }, null, null],
    [null, null, { id: "N-8-04", label: "N-8-04", type: "N" }, null, { id: "N-8-03", label: "N-8-03", type: "N" }, null, null],
    [null, null, null, { id: "V-4-02", label: "V-4-02", type: "V" }, { id: "V-4-01", label: "V-4-01", type: "V" }, null, null],
];

export function RightMap() {
    const [selectedId, setSelectedId] = useState<string | null>("V-8-04");

    const toggle = (id: string) =>
        setSelectedId((prev) => (prev === id ? null : id));

    return (
        <div className="rm-wrapper">
            {/* Left column — 1 col × 4 rows, each in a bordered cell */}
            <div className="rm-left">
                {leftSeats.map((seat) => (
                    <div
                        key={seat.id}
                        className={`rm-left-cell ${selectedId === seat.id ? "rm-left-cell-selected" : ""}`}
                    >
                        <SeatCell
                            seat={seat}
                            selected={selectedId === seat.id}
                            onClick={() => toggle(seat.id)}
                        />
                    </div>
                ))}
            </div>

            {/* Right grid — 7 cols × 4 rows */}
            <div className="rm-right">
                {rightRows.map((row, rowIdx) => (
                    <div key={rowIdx} className="rm-row">
                        {row.map((seat, colIdx) => {
                            if (!seat) return <div key={colIdx} className="rm-empty" />;

                            // Row 4: V-type seats get individual bordered cells
                            if (rowIdx === 3) {
                                return (
                                    <div
                                        key={colIdx}
                                        className={`rm-bordered-cell ${selectedId === seat.id ? "rm-bordered-cell-selected" : ""}`}
                                    >
                                        <SeatCell
                                            seat={seat}
                                            selected={selectedId === seat.id}
                                            onClick={() => toggle(seat.id)}
                                        />
                                    </div>
                                );
                            }

                            return (
                                <SeatCell
                                    key={colIdx}
                                    seat={seat}
                                    selected={selectedId === seat.id}
                                    onClick={() => toggle(seat.id)}
                                />
                            );
                        })}
                    </div>
                ))}
            </div>
        </div>
    );
}
