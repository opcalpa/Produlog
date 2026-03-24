import { useState } from 'react';
import useTableStore from '../../store/useTableStore';
import ImageCell from './ImageCell';
import ImageLibraryCell from './ImageLibraryCell';

export default function TableRow({ row, headers, skuColumnIndex, onPreviewImage }) {
  const { updateCell, removeRow, duplicateRow } = useTableStore();
  const [editing, setEditing] = useState(false);

  const sku = skuColumnIndex >= 0 ? row.cells[skuColumnIndex] : null;

  return (
    <tr className="hover:bg-gray-50">
      <td className="border border-gray-300 px-2 py-1 text-center whitespace-nowrap sticky left-0 z-10 bg-white">
        <div className="flex items-center gap-1 justify-center">
          <button
            onClick={() => setEditing(!editing)}
            className={`p-1 rounded ${
              editing
                ? 'text-green-600 hover:bg-green-50'
                : 'text-gray-400 hover:text-indigo-600 hover:bg-indigo-50'
            }`}
            title={editing ? 'Save' : 'Edit'}
          >
            {editing ? (
              <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor"><path d="M13.854 3.646a.5.5 0 0 1 0 .708l-7 7a.5.5 0 0 1-.708 0l-3.5-3.5a.5.5 0 1 1 .708-.708L6.5 10.293l6.646-6.647a.5.5 0 0 1 .708 0z"/></svg>
            ) : (
              <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor"><path d="M12.146.854a.5.5 0 0 1 .708 0l2.292 2.292a.5.5 0 0 1 0 .708l-9.5 9.5a.5.5 0 0 1-.168.11l-3.5 1.5a.5.5 0 0 1-.65-.65l1.5-3.5a.5.5 0 0 1 .11-.168l9.5-9.5zM11.207 2.5 13.5 4.793 14.793 3.5 12.5 1.207 11.207 2.5zm1.586 3L10.5 3.207 3 10.707V11h.5a.5.5 0 0 1 .5.5v.5h.5a.5.5 0 0 1 .5.5v.5h.293l7.5-7.5z"/></svg>
            )}
          </button>
          <button
            onClick={() => duplicateRow(row.id)}
            className="text-xs px-1.5 py-0.5 rounded bg-gray-200 hover:bg-gray-300 text-gray-700"
            title="Duplicate row"
          >
            +
          </button>
          <button
            onClick={() => removeRow(row.id)}
            className="text-xs px-1.5 py-0.5 rounded bg-red-100 hover:bg-red-200 text-red-600"
            title="Remove row"
          >
            -
          </button>
        </div>
      </td>
      {headers.map((header, ci) => (
        <td key={header.id} className="border border-gray-300 px-3 py-1 text-sm">
          {header.type === 'image-library' ? (
            <ImageLibraryCell
              matchValue={sku}
              folderId={header.imageType}
              matchField="sku"
              onPreview={onPreviewImage}
            />
          ) : header.type === 'image' ? (
            <ImageCell
              value={row.cells[ci] ?? ''}
              editing={editing}
              onChange={(val) => updateCell(row.id, ci, val)}
            />
          ) : editing ? (
            <input
              type="text"
              value={row.cells[ci] ?? ''}
              onChange={(e) => updateCell(row.id, ci, e.target.value)}
              className="border rounded px-1 py-0.5 text-sm w-full"
            />
          ) : (
            <span>{row.cells[ci] ?? ''}</span>
          )}
        </td>
      ))}
      <td className="border border-gray-300" />
    </tr>
  );
}
