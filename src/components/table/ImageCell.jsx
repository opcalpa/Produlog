import { useRef } from 'react';
import { readOneImage } from '../../lib/imageUpload';

export default function ImageCell({ value, editing, onChange }) {
  const fileRef = useRef(null);

  function handleFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    readOneImage(file).then((src) => { if (src) onChange(src); });
  }

  if (!editing) {
    return value ? (
      <img
        src={value}
        alt=""
        className="h-10 w-10 object-cover rounded"
      />
    ) : (
      <span className="pl-mono text-xs" style={{ color: 'var(--fg-4)' }}>No image</span>
    );
  }

  return (
    <div className="flex flex-col gap-1">
      {value && (
        <img src={value} alt="" className="h-10 w-10 object-cover rounded" />
      )}
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Image URL"
        className="pl-mono px-1 py-0.5 text-xs w-full"
      />
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        onChange={handleFile}
        className="pl-mono text-xs w-full"
        style={{ color: 'var(--fg-3)' }}
      />
    </div>
  );
}
