const fs = require("fs");
const path = require("path");
const multer = require("multer");

const MAX_FILE_SIZE =
  5 * 1024 * 1024;

const ALLOWED_IMAGE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
];

const uploadDirectory =
  path.resolve(
    __dirname,
    "../uploads"
  );

/*
 * Git does not preserve empty directories.
 * Render can therefore start without /uploads.
 *
 * Always create it before Multer handles
 * the first multipart request.
 */
fs.mkdirSync(
  uploadDirectory,
  {
    recursive: true,
  }
);

const sanitiseFileName = (
  originalName
) => {
  const extension =
    path
      .extname(originalName)
      .toLowerCase();

  const baseName =
    path
      .basename(
        originalName,
        extension
      )
      .replace(
        /[^a-zA-Z0-9_-]/g,
        "-"
      )
      .replace(
        /-+/g,
        "-"
      )
      .replace(
        /^[-_]+|[-_]+$/g,
        ""
      )
      .slice(0, 80);

  return {
    extension,
    baseName:
      baseName || "worker-upload",
  };
};

const storage =
  multer.diskStorage({
    destination: (
      req,
      file,
      callback
    ) => {
      callback(
        null,
        uploadDirectory
      );
    },

    filename: (
      req,
      file,
      callback
    ) => {
      const {
        extension,
        baseName,
      } = sanitiseFileName(
        file.originalname
      );

      const uniqueName =
        `${Date.now()}-` +
        `${Math.round(
          Math.random() *
            1_000_000_000
        )}-` +
        `${baseName}${extension}`;

      callback(
        null,
        uniqueName
      );
    },
  });

const fileFilter = (
  req,
  file,
  callback
) => {
  if (
    !ALLOWED_IMAGE_TYPES.includes(
      file.mimetype
    )
  ) {
    const error = new Error(
      "Only JPG, PNG and WebP images are permitted"
    );

    error.status = 400;
    error.code =
      "INVALID_FILE_TYPE";

    return callback(
      error,
      false
    );
  }

  return callback(
    null,
    true
  );
};

const upload =
  multer({
    storage,
    fileFilter,

    limits: {
      fileSize:
        MAX_FILE_SIZE,

      files: 2,

      fields: 30,

      parts: 40,
    },
  });

module.exports = upload;