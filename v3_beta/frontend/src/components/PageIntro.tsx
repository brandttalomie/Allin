interface PageIntroProps {
  kicker: string;
  title: string;
  description: string;
}

export function PageIntro({ kicker, title, description }: PageIntroProps) {
  return (
    <div className="panel hero">
      <span className="kicker">{kicker}</span>
      <h2 style={{ margin: 0 }}>{title}</h2>
      <p className="muted" style={{ margin: 0 }}>{description}</p>
    </div>
  );
}
