// The module and the application entry points are installed in the same directory.
export const appRoot = new URL('./', import.meta.url);
export const appURL = (path = '') => new URL(path.replace(/^\//, ''), appRoot);
