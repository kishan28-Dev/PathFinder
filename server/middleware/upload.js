const multer = require('multer');
const { sendError } = require('../utils/apiResponse');

const MAX_RESUME_BYTES = 2 * 1024 * 1024; // 2 MB

// Keeps the uploaded file in memory only (req.file.buffer). Nothing is written to disk.
const resumeUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_RESUME_BYTES, files: 1 },
  fileFilter: (req, file, cb) => {
    if (file.mimetype !== 'application/pdf')
      return cb(new multer.MulterError('LIMIT_UNEXPECTED_FILE', 'resume'));
    cb(null, true);
  },
}).single('resume');

// Wraps multer so upload problems come back as friendly 400 errors.
function handleResumeUpload(req, res, next) {
  resumeUpload(req, res, (err) => {
    if (!err) {
      if (!req.file) return sendError(res, 400, 'Please choose a PDF resume to upload.');
      return next();
    }
    if (err.code === 'LIMIT_FILE_SIZE')
      return sendError(res, 400, 'The file is too large. The limit is 2 MB.');
    if (err.code === 'LIMIT_UNEXPECTED_FILE') return sendError(res, 400, 'Please upload a single PDF file.');
    return sendError(res, 400, 'Upload failed. Please try again.');
  });
}

module.exports = { handleResumeUpload, MAX_RESUME_BYTES };
