import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { pdfFile } from '../testing/fixtures';
import { Dropzone } from './Dropzone';

afterEach(() => {
  vi.restoreAllMocks();
});

function renderDropzone(disabled = false) {
  const onSelect = vi.fn();
  render(<Dropzone disabled={disabled} onSelect={onSelect} />);
  return { onSelect, area: screen.getByLabelText('Wgrywanie pliku') };
}

describe('Dropzone', () => {
  it('mówi, jaki plik przyjmuje', () => {
    renderDropzone();

    expect(screen.getByText('Jeden plik PDF, maksymalnie 10 MB')).toBeTruthy();
  });

  it('otwiera okno wyboru pliku po kliknięciu przycisku', async () => {
    const click = vi.spyOn(HTMLInputElement.prototype, 'click');
    renderDropzone();

    await userEvent.setup().click(screen.getByRole('button', { name: 'Wybierz plik' }));

    expect(click).toHaveBeenCalledTimes(1);
  });

  it('przekazuje plik wybrany przyciskiem', async () => {
    const { onSelect } = renderDropzone();
    const file = pdfFile();

    await userEvent.setup().upload(screen.getByLabelText('Plik PDF'), file);

    expect(onSelect).toHaveBeenCalledWith([file]);
  });

  it('przyjmuje tylko pliki PDF w oknie wyboru', () => {
    renderDropzone();

    expect(screen.getByLabelText('Plik PDF').getAttribute('accept')).toBe('.pdf,application/pdf');
  });

  it('przekazuje plik upuszczony na pole', () => {
    const { onSelect, area } = renderDropzone();
    const file = pdfFile();

    fireEvent.drop(area, { dataTransfer: { files: [file] } });

    expect(onSelect).toHaveBeenCalledWith([file]);
  });

  it('przekazuje wszystkie upuszczone pliki, żeby aplikacja mogła odmówić', () => {
    const { onSelect, area } = renderDropzone();
    const files = [pdfFile('a.pdf'), pdfFile('b.pdf')];

    fireEvent.drop(area, { dataTransfer: { files } });

    expect(onSelect).toHaveBeenCalledWith(files);
  });

  it('nie pozwala przeglądarce otworzyć upuszczanego pliku', () => {
    const { area } = renderDropzone();

    // fireEvent zwraca false, gdy ktoś wywołał preventDefault.
    expect(fireEvent.dragOver(area)).toBe(false);
    expect(fireEvent.drop(area, { dataTransfer: { files: [] } })).toBe(false);
  });

  it('podświetla pole podczas przeciągania i wyłącza podświetlenie po wyjściu', () => {
    const { area } = renderDropzone();

    fireEvent.dragOver(area);
    expect(area.className).toContain('dropzone-active');

    fireEvent.dragLeave(area);
    expect(area.className).not.toContain('dropzone-active');
  });

  it('gasi podświetlenie po upuszczeniu pliku', () => {
    const { area } = renderDropzone();

    fireEvent.dragOver(area);
    fireEvent.drop(area, { dataTransfer: { files: [pdfFile()] } });

    expect(area.className).not.toContain('dropzone-active');
  });

  describe('gdy jest wyłączone', () => {
    it('blokuje przycisk', () => {
      renderDropzone(true);

      expect(screen.getByRole('button', { name: 'Wybierz plik' }).hasAttribute('disabled')).toBe(
        true,
      );
    });

    it('ignoruje upuszczony plik i nie podświetla pola', () => {
      const { onSelect, area } = renderDropzone(true);

      fireEvent.dragOver(area);
      fireEvent.drop(area, { dataTransfer: { files: [pdfFile()] } });

      expect(onSelect).not.toHaveBeenCalled();
      expect(area.className).not.toContain('dropzone-active');
    });
  });
});
