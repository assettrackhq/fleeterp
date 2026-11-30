/** Hands a file the app already holds to the browser as a download. */
export const downloadFile = (file: File): void => {
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');

  link.href = url;
  link.download = file.name;
  link.click();
  URL.revokeObjectURL(url);
};
