import { useEffect } from 'react';

export default function HUD({ health, maxHealth, score, onLock }: { health: number; maxHealth: number; score: number; onLock: () => void; }) {
  const pct = Math.max(0, Math.min(1, health / maxHealth));

  useEffect(() => {
    const handleClick = () => {
      const el = document.body as any;
      if (el.requestPointerLock) el.requestPointerLock();
    };
    document.addEventListener('click', handleClick);
    return () => document.removeEventListener('click', handleClick);
  }, []);

  return (
    <>
      <div className="hud">
        <div className="panel" style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
          <div className="healthbar"><div className="healthfill" style={{ width: `${pct * 100}%` }} /></div>
          <div>HP {Math.ceil(health)} / {maxHealth}</div>
        </div>
        <div className="panel">Score: {score}</div>
      </div>
      <div className="instructions">
        WASD to move, Mouse to look, Click to lock pointer and attack
      </div>
      <div className="center"><div className="crosshair" /></div>
    </>
  );
}
