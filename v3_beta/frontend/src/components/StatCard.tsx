interface StatCardProps {
  label: string;
  value: string | number;
  foot?: string;
  tone?: "default" | "blue" | "green" | "gold" | "orange";
}

export function StatCard({ label, value, foot, tone = "default" }: StatCardProps) {
  return (
    <div className={`card stat-card stat-card-${tone}`}>
      <div className="muted" style={{ fontSize: 12, textTransform: "uppercase", fontWeight: 800 }}>
        {label}
      </div>
      <div className="stat-card-value" style={{ fontSize: 28, fontWeight: 800, marginTop: 8 }}>{value}</div>
      {foot ? <div className="muted" style={{ marginTop: 8, fontSize: 13 }}>{foot}</div> : null}
    </div>
  );
}
