export const appRoot = new URL("./", import.meta.url);
export const appURL = (path = "") => new URL(path.replace(/^\//, ""), appRoot);
export const storagePrefix = (pathname, edition) => "retreat-test:" + pathname + ":" + edition + ":";
