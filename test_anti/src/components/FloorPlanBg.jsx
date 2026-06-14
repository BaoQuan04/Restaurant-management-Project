import React from 'react';

function Plant({ cx, cy, r = 13, opacity = 0.82 }) {
  return (
    <g opacity={opacity}>
      <circle cx={cx} cy={cy} r={r} fill="#5e924a"/>
      <circle cx={cx} cy={cy} r={r * 0.38} fill="#3d6e2e"/>
      {[0, 60, 120, 180, 240, 300].map(deg => {
        const rad = (deg * Math.PI) / 180;
        return (
          <line key={deg}
            x1={cx + Math.cos(rad) * (r * 0.38)} y1={cy + Math.sin(rad) * (r * 0.38)}
            x2={cx + Math.cos(rad) * (r * 0.92)} y2={cy + Math.sin(rad) * (r * 0.92)}
            stroke="#3d6e2e" strokeWidth="1.4"
          />
        );
      })}
    </g>
  );
}

function Window({ x1, y1, x2, y2, dir = 'h' }) {
  const isH = dir === 'h';
  const mid = isH ? (x1 + x2) / 2 : (y1 + y2) / 2;
  return (
    <g>
      {isH ? (
        <>
          <line x1={x1} y1={y1} x2={x2} y2={y1} stroke="#faf7f0" strokeWidth="10"/>
          <rect x={x1} y={0} width={x2 - x1} height="8" fill="#b8dff0" opacity="0.9"/>
          <line x1={x1} y1="1"   x2={x2} y2="1"   stroke="#4a8cb0" strokeWidth="1.5"/>
          <line x1={x1} y1="6.5" x2={x2} y2="6.5" stroke="#4a8cb0" strokeWidth="1.5"/>
          <line x1={mid} y1="0"  x2={mid} y2="8"   stroke="#4a8cb0" strokeWidth="1"/>
        </>
      ) : (
        <>
          <line x1="900" y1={y1} x2="900" y2={y2} stroke="#faf7f0" strokeWidth="10"/>
          <rect x="892" y={y1} width="8" height={y2 - y1} fill="#b8dff0" opacity="0.9"/>
          <line x1="893"   y1={y1} x2="893"   y2={y2} stroke="#4a8cb0" strokeWidth="1.5"/>
          <line x1="898.5" y1={y1} x2="898.5" y2={y2} stroke="#4a8cb0" strokeWidth="1.5"/>
          <line x1="892" y1={mid} x2="900" y2={mid} stroke="#4a8cb0" strokeWidth="1"/>
        </>
      )}
    </g>
  );
}

export default function FloorPlanBg({ className = 'floor-plan-bg' }) {
  const vipX = 158;
  return (
    <svg className={className} viewBox="0 0 900 550" preserveAspectRatio="none">
      <defs>
        <pattern id="fpTile" width="50" height="50" patternUnits="userSpaceOnUse">
          <rect width="50" height="50" fill="none" stroke="#e6e0d6" strokeWidth="0.5"/>
        </pattern>
      </defs>

      {/* Nền sàn */}
      <rect x="0" y="0" width="900" height="550" fill="#faf7f0"/>
      <rect x="0" y="0" width="900" height="550" fill="url(#fpTile)" opacity="0.45"/>
      <rect x="0" y="0" width={vipX} height="550" fill="#fdf6e3" opacity="0.6"/>

      {/* Tường ngoài */}
      <line x1="0"   y1="4"   x2="900" y2="4"   stroke="#1c1c1c" strokeWidth="8"/>
      <line x1="4"   y1="0"   x2="4"   y2="550" stroke="#1c1c1c" strokeWidth="8"/>
      <line x1="896" y1="0"   x2="896" y2="550" stroke="#1c1c1c" strokeWidth="8"/>
      <line x1="0"   y1="546" x2="620" y2="546" stroke="#1c1c1c" strokeWidth="8"/>
      <line x1="820" y1="546" x2="900" y2="546" stroke="#1c1c1c" strokeWidth="8"/>

      {/* Cửa sổ – tường trên */}
      <Window x1={230} x2={310} dir="h"/>
      <Window x1={400} x2={480} dir="h"/>
      <Window x1={560} x2={640} dir="h"/>
      <Window x1={720} x2={800} dir="h"/>

      {/* Cửa sổ – tường phải */}
      <Window y1={130} y2={210} dir="v"/>
      <Window y1={310} y2={390} dir="v"/>

      {/* Chậu cây */}
      <Plant cx={876} cy={22}  r={12}/>
      <Plant cx={838} cy={524} r={12}/>
      <Plant cx={690} cy={22}  r={10}/>
      <Plant cx={602} cy={524} r={11}/>
      <Plant cx={225} cy={526} r={11} opacity={0.75}/>
      <Plant cx={330} cy={22}  r={10} opacity={0.58}/>

      {/* Lối vào */}
      <line x1="620" y1="546" x2="620" y2="524" stroke="#555" strokeWidth="2"/>
      <path d="M620,524 A22,22 0 0,0 642,546" fill="none" stroke="#bbb" strokeWidth="1.5" strokeDasharray="4,2"/>
      <line x1="820" y1="546" x2="820" y2="524" stroke="#555" strokeWidth="2"/>
      <path d="M820,524 A22,22 0 0,1 798,546" fill="none" stroke="#bbb" strokeWidth="1.5" strokeDasharray="4,2"/>
      <rect x="642" y="530" width="156" height="16" rx="2" fill="#c4aa84" opacity="0.6"/>
      <line x1="652" y1="534" x2="788" y2="534" stroke="#a89060" strokeWidth="1" opacity="0.7"/>
      <line x1="652" y1="539" x2="788" y2="539" stroke="#a89060" strokeWidth="1" opacity="0.7"/>
      <text x="720" y="543" textAnchor="middle" fontSize="8" fontFamily="sans-serif" fill="#7a6040" letterSpacing="0.8" opacity="0.75">LỐI VÀO</text>
    </svg>
  );
}
