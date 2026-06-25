require("dotenv").config();
const express = require("express");
const multer = require("multer");
const path = require("path");
const fs = require("fs");

const { extractText } = require("./extractText");
const { extractCandidateProfile, scoreAgainstJobDescription } = require("./aiClient");
const { sendHrSummary } = require("./emailer");

const app = express();
const PORT = process.env.PORT || 3000;

// --- Storage setup ---
const uploadDir = path.join(__dirname, "..", "uploads");
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

const upload = multer({
  dest: uploadDir,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
  fileFilter: (req, file, cb) => {
    const allowed = [".pdf", ".docx", ".txt"];
    const ext = path.extname(file.originalname).toLowerCase();
    if (!allowed.includes(ext)) {
      return cb(new Error(`Unsupported file type: ${ext}`));
    }
    cb(null, true);
  },
});

app.use(express.static(path.join(__dirname, "..", "public")));
app.use(express.json());

// --- Simple results history (in-memory; swap for a DB later) ---
const history = [];

app.get("/api/history", (req, res) => res.json(history));

app.post("/api/screen", upload.single("resume"), async (req, res) => {
  const file = req.file;
  const jobDescription = req.body.jobDescription;

  if (!file) return res.status(400).json({ error: "No resume file uploaded." });
  if (!jobDescription || jobDescription.trim().length < 20) {
    return res
      .status(400)
      .json({ error: "Please provide a job description (at least a sentence or two)." });
  }

  // Rename uploaded file to keep its original extension (multer strips it by default)
  const ext = path.extname(file.originalname);
  const filePath = `${file.path}${ext}`;
  fs.renameSync(file.path, filePath);

  try {
    console.log(`[1/4] Extracting text from ${file.originalname}...`);
    const resumeText = await extractText(filePath);

    if (!resumeText || resumeText.trim().length < 30) {
      throw new Error("Extracted resume text is too short or empty — check the file.");
    }

    console.log("[2/4] Extracting structured candidate profile via AI...");
    const candidate = await extractCandidateProfile(resumeText);

    console.log("[3/4] Scoring candidate against job description...");
    const score = await scoreAgainstJobDescription(candidate, jobDescription);

    console.log("[4/4] Emailing HR summary...");
    let emailStatus = "skipped";
    try {
      await sendHrSummary({ candidate, score, fileName: file.originalname });
      emailStatus = "sent";
    } catch (emailErr) {
      console.error("Email send failed:", emailErr.message);
      emailStatus = `failed: ${emailErr.message}`;
    }

    const result = {
      fileName: file.originalname,
      candidate,
      score,
      emailStatus,
      processedAt: new Date().toISOString(),
    };
    history.unshift(result);

    res.json(result);
  } catch (err) {
    console.error("Pipeline error:", err);
    res.status(500).json({ error: err.message });
  } finally {
    // Clean up uploaded file after processing
    fs.unlink(filePath, () => {});
  }
});

app.listen(PORT, () => {
  console.log(`AI Resume Screening Automation running at http://localhost:${PORT}`);
});
