// handoff/components/Avatar.jsx
// User initial avatar. Color hashes from name.

const COLORS = ['#d4ed1f', '#ff8a5c', '#5cc8ff', '#c084fc', '#4ade80', '#f472b6'];

function hashName(name = '') {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
  return COLORS[h % COLORS.length];
}

export function Avatar({ name = '?', size = 'md', src }) {
  const cls = 'pl-avatar' + (size === 'sm' ? ' sm' : size === 'lg' ? ' lg' : '');
  if (src) {
    return <img src={src} alt={name} className={cls} style={{ objectFit: 'cover' }} />;
  }
  const letter = name.trim()[0]?.toUpperCase() || '?';
  const bg = hashName(name);
  return <span className={cls} style={{ background: bg }}>{letter}</span>;
}

/* Usage:
   <Avatar name="Carl Palmquist" />
   <Avatar name="Linnea" size="sm" />
   <Avatar src="/users/carl.jpg" name="Carl" />
*/
