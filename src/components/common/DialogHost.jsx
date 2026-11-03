import { useEffect, useState } from 'react';
import ConfirmDialog from '../table/ConfirmDialog';
import { setDialogHost } from '../../lib/ask';
import { useT } from '../../i18n/useI18n';

// Renders askConfirm()/askText() as the app's own dialog. One question at a
// time; a second ask while one is open cancels the first.
export default function DialogHost() {
  const t = useT();
  const [q, setQ] = useState(null);
  useEffect(() => setDialogHost((next) => setQ((prev) => {
    prev?.resolve(prev.kind === 'text' ? null : false);
    return next;
  })), []);
  if (!q) return null;
  const done = (value) => { setQ(null); q.resolve(value); };
  const isText = q.kind === 'text';
  return (
    <ConfirmDialog
      title={q.title}
      message={q.message}
      confirmLabel={q.confirmLabel || t('ok')}
      cancelLabel={t('cancel')}
      danger={!!q.danger}
      field={isText ? { value: q.value || '', placeholder: q.placeholder || '' } : undefined}
      onConfirm={(value) => {
        if (!isText) return done(true);
        const v = (value || '').trim();
        done(v ? v : null);
      }}
      onCancel={() => done(isText ? null : false)}
    />
  );
}
