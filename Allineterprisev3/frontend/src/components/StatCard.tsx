interface StatCardProps {
  label: string;
  value: string | number;
  foot?: string;
}

export function StatCard({ label, value, foot }: StatCardProps) {
  return (
    <div className="card">
      <div className="muted" style={{ fontSize: 12, textTransform: "uppercase", fontWeight: 800 }}>
        {label}
      </div>
      <div style={{ fontSize: 28, fontWeight: 800, marginTop: 8 }}>{value}</div>
      {foot ? <div className="muted" style={{ marginTop: 8, fontSize: 13 }}>{foot}</div> : null}
    </div>
  );
}
