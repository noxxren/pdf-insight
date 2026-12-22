import { afterEach, describe, expect, it, vi } from 'vitest';
import { downloadJson } from './download';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function stubDownload() {
  const blobs: Blob[] = [];
  const createObjectURL = vi.fn((blob: Blob) => {
    blobs.push(blob);
    return 'blob:wynik';
  });
  const revokeObjectURL = vi.fn();
  vi.stubGlobal('URL', Object.assign(URL, { createObjectURL, revokeObjectURL }));
  const links: HTMLAnchorElement[] = [];
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    links.push(this);
  });
  return { blobs, links, revokeObjectURL };
}

describe('downloadJson', () => {
  it('pobiera plik o nazwie PDF-a z rozszerzeniem .json', () => {
    const { links } = stubDownload();

    downloadJson('Umowa 14.PDF', { a: 1 });

    expect(links).toHaveLength(1);
    expect(links[0]?.download).toBe('Umowa 14.json');
    expect(links[0]?.href).toBe('blob:wynik');
  });

  it('zapisuje czytelny JSON z wcięciami i polskimi znakami', async () => {
    const { blobs } = stubDownload();

    downloadJson('a.pdf', { zażółć: 'gęślą' });

    expect(await blobs[0]?.text()).toBe('{\n  "zażółć": "gęślą"\n}');
    expect(blobs[0]?.type).toBe('application/json');
  });

  it('zwalnia adres pliku po pobraniu', () => {
    const { revokeObjectURL } = stubDownload();

    downloadJson('a.pdf', {});

    expect(revokeObjectURL).toHaveBeenCalledWith('blob:wynik');
  });
});
