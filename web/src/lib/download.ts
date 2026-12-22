/** Pobiera dane jako plik JSON. Nazwa pliku to nazwa PDF bez rozszerzenia. */
export function downloadJson(pdfFileName: string, data: unknown): void {
  const json = JSON.stringify(data, null, 2);
  const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `${pdfFileName.replace(/\.pdf$/i, '')}.json`;
  link.click();
  URL.revokeObjectURL(url);
}
