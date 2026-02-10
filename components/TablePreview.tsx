'use client';

import { useMemo } from 'react';

type Row = Record<string, unknown>;

type Props = {
  rows: Row[];
  onEdit: (rowIndex: number, key: string, value: string) => void;
  onlyUncertain: boolean;
};

export default function TablePreview({ rows, onEdit, onlyUncertain }: Props) {
  const headers = useMemo(() => Array.from(new Set(rows.flatMap((r) => Object.keys(r)))), [rows]);

  const filtered = useMemo(() => {
    if (!onlyUncertain) return rows;
    return rows.filter((row) =>
      Object.entries(row).some(([k, v]) => k.endsWith('_confidence') && typeof v === 'number' && v < 0.7)
    );
  }, [rows, onlyUncertain]);

  if (!rows.length) return null;

  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>{headers.map((h) => <th key={h}>{h}</th>)}</tr>
        </thead>
        <tbody>
          {filtered.map((row, rowIndex) => (
            <tr key={rowIndex}>
              {headers.map((key) => {
                const editable = !key.endsWith('_confidence') && !key.endsWith('_evidence');
                return (
                  <td key={key}>
                    {editable ? (
                      <input
                        className="cell-edit"
                        value={String(row[key] ?? '')}
                        onChange={(e) => onEdit(rowIndex, key, e.target.value)}
                      />
                    ) : (
                      String(row[key] ?? '')
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
