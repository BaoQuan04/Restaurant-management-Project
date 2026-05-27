import "./map.css";

type SeatStatus = "available" | "unavailable" | "selected" | "occupied";

interface Seat {
    label: string;
    status: SeatStatus;
}

const statusLabel: Record<SeatStatus, string> = {
    available: "Available",
    unavailable: "Unavailable",
    selected: "Selected",
    occupied: "Occupied",
};

// Hàng 1: ghế ở cột chẵn (2,4,6,8)
const row1: (Seat | null)[] = [
    null, { label: "M-01", status: "available" },
    null, { label: "M-01", status: "available" },
    null, { label: "M-01", status: "available" },
    null, { label: "M-01", status: "selected" },
];

// Hàng 2 & 4: ghế ở cột lẻ (3,5,7)
const row2and4: (Seat | null)[] = [
    null, null,
    { label: "M-01", status: "available" }, null,
    { label: "M-01", status: "available" }, null,
    { label: "M-01", status: "available" }, null,
];

const row3: (Seat | null)[] = [
    null,
    { label: "M-01", status: "available" }, null,
    { label: "M-01", status: "available" }, null,
    { label: "M-01", status: "available" }, null,
];


// Hàng 3: 3 ô nhóm — ô 1 chứa 1 ghế, ô 2 chứa 2 ghế, ô 3 rỗng
const row3Groups: Seat[][] = [
    [{ label: "M-01", status: "available" }],
    [{ label: "M-01", status: "available" }, { label: "M-01", status: "available" }],
    [],
];

function SeatCell({ seat }: { seat: Seat }) {
    return (
        <div className={`seat-cell seat-${seat.status}`}>
            <div className="seat-box">{seat.label}</div>
            <span className="seat-label">{statusLabel[seat.status]}</span>
        </div>
    );
}

function IndividualRow({ cells }: { cells: (Seat | null)[] }) {
    return (
        <div className="row-individual">
            {cells.map((seat, i) =>
                seat === null ? (
                    <div key={i} className="seat-empty" />
                ) : (
                    <SeatCell key={i} seat={seat} />
                )
            )}
        </div>
    );
}

function IndividualRow3({ cells }: { cells: (Seat | null)[] }) {
    return (
        <div className="row-individual-for-row-3">
            {cells.map((seat, i) =>
                seat === null ? (
                    <div key={i} className="seat-empty" />
                ) : (
                    <SeatCell key={i} seat={seat} />
                )
            )}
        </div>
    );
}


export function Show_map() {
    return (
        <div className="map-wrapper">
            <IndividualRow cells={row1} />
            <IndividualRow cells={row2and4} />
            <IndividualRow3 cells={row3} />
            <IndividualRow cells={row2and4} />
        </div>
    );
}
