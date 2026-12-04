export const getFileKey = (fileName: string, fileSize: number): string =>
  `${fileName}:${fileSize}`;
