import { describe, it, expect, vi, beforeEach } from 'vitest';

// Kort `lib-upload-resize-and-cap`: varje uppladdning går genom samma läsare.
// En fil som nekas försvinner aldrig tyst; den nämns i EN notis efteråt.

vi.mock('../../src/utils/resizeImage', () => ({
  readImageFile: vi.fn(async (file) => (file.size > 25 * 1024 * 1024 ? { error: 'too-large' }
    : file.name.endsWith('.heic') ? { error: 'unreadable' }
    : { dataUrl: `data:image/jpeg;base64,${file.name}`, width: 1600, height: 1200 })),
}));
vi.mock('../../src/i18n/useI18n', () => ({ default: { getState: () => ({ lang: 'sv' }) } }));
const notice = vi.fn();
vi.mock('../../src/lib/notice', () => ({ notice: (...a) => notice(...a) }));

import { readImageFiles, readOneImage } from '../../src/lib/imageUpload';

const f = (name, size = 1000) => ({ name, size, type: 'image/jpeg' });

beforeEach(() => notice.mockClear());

describe('readImageFiles', () => {
  it('läser det som går, hoppar över resten och säger det i en notis', async () => {
    const progress = [];
    const out = await readImageFiles([f('a.jpg'), f('stor.jpg', 30 * 1024 * 1024), f('b.heic'), f('c.jpg')], { onEach: (d, n) => progress.push(`${d}/${n}`) });
    expect(out.map((o) => o.file.name)).toEqual(['a.jpg', 'c.jpg']);
    expect(progress).toEqual(['1/4', '2/4', '3/4', '4/4']);
    expect(notice).toHaveBeenCalledTimes(1);
    expect(notice.mock.calls[0][0]).toMatch(/1 bild\(er\) var större än 25 MB/);
    expect(notice.mock.calls[0][0]).toMatch(/1 fil\(er\) gick inte att läsa/);
  });

  it('ingen notis när allt gick in', async () => {
    await readImageFiles([f('a.jpg')]);
    expect(notice).not.toHaveBeenCalled();
  });

  it('readOneImage ger tom sträng för en nekad fil', async () => {
    expect(await readOneImage(f('stor.jpg', 30 * 1024 * 1024))).toBe('');
    expect(await readOneImage(f('a.jpg'))).toMatch(/^data:image\/jpeg/);
  });
});
