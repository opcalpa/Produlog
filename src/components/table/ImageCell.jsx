import { useRef } from 'react';

export default function ImageCell({ value, editing, onChange }) {
  const fileRef = useRef(null);

  function handleFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => onChange(reader.result);
    reader.readAsDataURL(file);
  }

  if (!editing) {
    return value ? (
      <img
        src={value}
        alt=""
        className="h-10 w-10 object-cover rounded"
      />
    ) : (
      <span className="text-gray-400 text-xs">No image</span>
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
        className="border rounded px-1 py-0.5 text-xs w-full"
      />
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        onChange={handleFile}
        className="text-xs w-full"
      />
    </div>
  );
}
