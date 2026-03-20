export default function TocAutoContent({ categories }) {
  return (
    <div style={{ padding: 40, fontFamily: 'Georgia, serif' }}>
      <h1
        style={{
          fontSize: 28,
          fontWeight: 'bold',
          textAlign: 'center',
          marginBottom: 40,
          color: '#1e293b',
        }}
      >
        Table of Contents
      </h1>
      <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
        {categories.map((name, i) => (
          <li
            key={i}
            style={{
              fontSize: 16,
              padding: '8px 0',
              borderBottom: '1px solid #e2e8f0',
              color: '#334155',
            }}
          >
            {name}
          </li>
        ))}
      </ul>
      {categories.length === 0 && (
        <p style={{ color: '#94a3b8', textAlign: 'center', marginTop: 20 }}>
          Enable "Group by Category" to populate this list.
        </p>
      )}
    </div>
  );
}
