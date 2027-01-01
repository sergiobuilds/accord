export function LogoMark({ size = 18 }: { size?: number }) {
  return <img className="logo-mark" src="/brand/accord-icon-gold.svg" width={size} height={size} alt="" />;
}

export function Logo({ size = 18, word = true }: { size?: number; word?: boolean }) {
  return (
    <span className="logo-lockup" aria-label="ACCORD" role="img">
      <LogoMark size={size} />
      {word ? <span className="logo-word" aria-hidden="true">ACCORD</span> : null}
    </span>
  );
}
