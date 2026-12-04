// YouTube's default avatar: the first letter of the name on a colour picked from the name.
const COLORS = ['#e64a19', '#5e35b1', '#00897b', '#3949ab', '#c2185b', '#7cb342', '#f4511e', '#039be5', '#8e24aa', '#6d4c41', '#00acc1', '#ef6c00'];

function colorFor(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = (hash * 31 + name.charCodeAt(i)) | 0;
  return COLORS[Math.abs(hash) % COLORS.length];
}

export function Avatar({ name, size, className = '' }: { name: string; size: number; className?: string }) {
  return (
    <span
      className={`avatar ${className}`}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.5), background: colorFor(name) }}
      aria-hidden="true"
    >
      {name.trim().charAt(0).toUpperCase()}
    </span>
  );
}
