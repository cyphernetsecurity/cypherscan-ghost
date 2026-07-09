const path = require("node:path");
const fs = require("node:fs");
const fsp = require("node:fs/promises");
const os = require("node:os");
const GhostStorageBase = require("ghost-storage-base");

const { getConfig } = require("./config");
const { log } = require("./logger");
const CypherScanClient = require("./client");
const {
  saveLocalFile,
  resolveLocalPath,
  urlToRelativePath,
} = require("./local-storage");

class CypherScanStorage extends GhostStorageBase {
  constructor(options = {}) {
    super();

    this.config = getConfig(options);
    this.client = new CypherScanClient(this.config);

    log(this.config.debug, "[CypherScan] Ghost adapter initialized");
  }

  async getFileSize(file) {
    if (typeof file.size === "number" && file.size > 0) {
      return file.size;
    }

    if (file.path) {
      const stat = await fsp.stat(file.path);
      return stat.size;
    }

    return 0;
  }

  async save(file, targetDir) {
    const filename =
      file.name ||
      file.originalname ||
      path.basename(file.path || "upload.bin");

    const contentType = file.type || file.mimetype || "application/octet-stream";

    if (!file.path) {
      throw new Error("Missing file.path");
    }

    const sizeBytes = await this.getFileSize(file);

    await this.scanFile({
      filePath: file.path,
      filename,
      contentType,
      sizeBytes,
    });

    const savedUrl = await saveLocalFile({
      sourcePath: file.path,
      filename,
      contentPath: this.config.contentPath,
      targetDir,
    });

    log(this.config.debug, `[CypherScan] Saved locally: ${savedUrl}`);

    return savedUrl;
  }

  async saveRaw(buffer, filename, targetDir) {
    const safeName = filename || "upload.bin";
    const tempDir = await fsp.mkdtemp(path.join(os.tmpdir(), "cypherscan-ghost-"));
    const tempPath = path.join(tempDir, safeName);

    try {
      await fsp.writeFile(tempPath, buffer);

      return await this.save(
        {
          path: tempPath,
          name: safeName,
          size: Buffer.isBuffer(buffer) ? buffer.length : 0,
          type: "application/octet-stream",
        },
        targetDir
      );
    } finally {
      await fsp.rm(tempDir, { recursive: true, force: true });
    }
  }

  async scanFile({ filePath, filename, contentType, sizeBytes }) {
    log(this.config.debug, "[CypherScan] Scan started");
    log(this.config.debug, `File: ${filename}`);
    log(this.config.debug, `Type: ${contentType}`);
    log(this.config.debug, `Size: ${sizeBytes} bytes`);

    try {
      const result = await this.client.scanFile({
        filePath,
        filename,
        contentType,
        sizeBytes,
      });

      log(this.config.debug, "[CypherScan] Scan completed");
      log(this.config.debug, `Verdict: ${result.verdict}`);
      log(this.config.debug, `Blocked: ${result.blocked ? "yes" : "no"}`);

      if (result.scanId) {
        log(this.config.debug, `Scan ID: ${result.scanId}`);
      }

      if (result.reason) {
        log(this.config.debug, `Reason: ${result.reason}`);
      }

      if (Array.isArray(result.threats) && result.threats.length > 0) {
        log(this.config.debug, `Threats: ${result.threats.join(", ")}`);
      }

      if (result.blocked) {
        const blockedError = new Error(
          `CypherScan blocked upload: ${
            result.reason || result.verdict || "unsafe file"
          }`
        );

        blockedError.code = "CYPHERSCAN_BLOCKED";
        throw blockedError;
      }
    } catch (error) {
      log(this.config.debug, "[CypherScan] Scan error:", error.message);

      if (error.code === "CYPHERSCAN_BLOCKED") {
        throw error;
      }

      if (!this.config.failOpen) {
        throw error;
      }

      log(
        this.config.debug,
        "[CypherScan] failOpen enabled, allowing upload despite scan error"
      );
    }
  }

  serve() {
    const imagesPath = path.resolve(this.config.contentPath, "images");

    return function cypherscanServe(req, res, next) {
      const requestPath = decodeURIComponent(req.url || "");
      const cleanPath = requestPath.split("?")[0].replace(/^\/+/, "");
      const filePath = path.resolve(imagesPath, cleanPath);

      if (!filePath.startsWith(imagesPath + path.sep)) {
        res.statusCode = 400;
        return res.end("Invalid path");
      }

      fs.createReadStream(filePath)
        .on("error", next)
        .pipe(res);
    };
  }

  async exists(filePath, targetDir) {
    try {
      const localPath = resolveLocalPath({
        contentPath: this.config.contentPath,
        filePath,
        targetDir,
      });

      await fsp.access(localPath);
      return true;
    } catch {
      return false;
    }
  }

  async delete(filePath, targetDir) {
    const localPath = resolveLocalPath({
      contentPath: this.config.contentPath,
      filePath,
      targetDir,
    });

    await fsp.rm(localPath, { force: true });
  }

  async read(filePath, targetDir) {
    const localPath = resolveLocalPath({
      contentPath: this.config.contentPath,
      filePath,
      targetDir,
    });

    return fsp.readFile(localPath);
  }

  urlToPath(url) {
    return urlToRelativePath(url);
  }
}

module.exports = CypherScanStorage;