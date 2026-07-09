const fs = require("node:fs/promises");
const path = require("node:path");

function safeFilename(filename) {
  return filename.replace(/[^a-zA-Z0-9._-]/g, "-");
}

function normalizeRelativePath(filePath) {
  return filePath
    .replace(/^\/content\//, "")
    .replace(/^content\//, "")
    .replace(/^\/+/, "");
}

function urlToRelativePath(url) {
  return normalizeRelativePath(url);
}

function resolveLocalPath({ contentPath, filePath, targetDir }) {
  const relativePath = normalizeRelativePath(filePath);

  if (targetDir) {
    return path.resolve(contentPath, targetDir, relativePath);
  }

  return path.resolve(contentPath, relativePath);
}

async function saveLocalFile({ sourcePath, filename, contentPath, targetDir }) {
  const now = new Date();
  const year = String(now.getFullYear());
  const month = String(now.getMonth() + 1).padStart(2, "0");

  const safeName = safeFilename(filename);

  const relativePath = targetDir
    ? path.join(targetDir, safeName)
    : path.join("images", year, month, safeName);

  const targetPath = path.join(contentPath, relativePath);

  await fs.mkdir(path.dirname(targetPath), { recursive: true });
  await fs.copyFile(sourcePath, targetPath);

  return "/content/" + relativePath.replace(/\\/g, "/");
}

module.exports = {
  saveLocalFile,
  resolveLocalPath,
  urlToRelativePath,
};