/** XLSX parsing stays in the host UI bridge, outside the reusable Ramadan module. */
export async function readXlsxRows(file: File): Promise<unknown[][]> {
  const { readSheet } = await import("read-excel-file/browser");
  return readSheet(file, 1);
}
