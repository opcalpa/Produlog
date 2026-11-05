import { useEffect, useRef } from 'react';
import useSyncStore from '../../store/useSyncStore';
import useWorkspaceStore from '../../store/useWorkspaceStore';
import { resumePendingImport } from '../../lib/applyStoreImport';

// Slutför en butiksimport som valde "Ett nytt varumärke" (kort
// `tbl-member-url-import-asks-target`). Bytet laddar om sidan; importen
// väntar i sessionStorage och körs här, men först när molnets första
// hydrering är KLAR (`synced`). Annars skriver molnets tomma rader över
// importen efteråt — exakt den kapplöpning som syntes när Goatlane räddades
// 2026-11-05 (första återställningen åts upp av hydreringen).
export default function PendingImportRunner() {
  const synced = useSyncStore((s) => s.synced);
  const activeId = useWorkspaceStore((s) => s.activeId);
  const ran = useRef(false);
  useEffect(() => {
    if (!synced || !activeId || ran.current) return;
    ran.current = true;
    resumePendingImport().catch(() => {});
  }, [synced, activeId]);
  return null;
}
