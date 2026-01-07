import type { Express } from "express";
import { createServer, type Server } from "http";
import multer from "multer";
import * as Diff from "diff";
import { createRequire } from "module";
import { compareRequestSchema } from "@shared/schema";
import { log } from "./index";

// Use createRequire for CommonJS modules in ESM context
const require = createRequire(import.meta.url);
const pdfParse = require("pdf-parse");
const mammoth = require("mammoth");

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB limit
  },
  fileFilter: (_req, file, cb) => {
    const allowedMimes = [
      "application/pdf",
      "application/msword",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ];
    const allowedExtensions = ["pdf", "doc", "docx"];
    const extension = file.originalname.toLowerCase().split(".").pop() || "";

    if (allowedMimes.includes(file.mimetype) || allowedExtensions.includes(extension)) {
      cb(null, true);
    } else {
      cb(new Error("Invalid file type. Please upload a PDF or Word document."));
    }
  },
});

async function extractTextFromPdf(buffer: Buffer): Promise<string> {
  try {
    const data = await pdfParse(buffer);
    return data.text.trim();
  } catch (error) {
    log(`PDF extraction error: ${error}`);
    throw new Error("Failed to extract text from PDF");
  }
}

async function extractTextFromDocx(buffer: Buffer): Promise<string> {
  try {
    const result = await mammoth.extractRawText({ buffer });
    return result.value.trim();
  } catch (error) {
    log(`DOCX extraction error: ${error}`);
    throw new Error("Failed to extract text from Word document");
  }
}

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  // File upload endpoint
  app.post("/api/upload", upload.single("file"), async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({
          success: false,
          error: "No file uploaded",
        });
      }

      const { buffer, originalname, mimetype } = req.file;
      const extension = originalname.toLowerCase().split(".").pop() || "";
      let extractedText = "";

      log(`Processing file: ${originalname} (${mimetype})`);

      if (mimetype === "application/pdf" || extension === "pdf") {
        extractedText = await extractTextFromPdf(buffer);
      } else if (
        mimetype === "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
        extension === "docx"
      ) {
        extractedText = await extractTextFromDocx(buffer);
      } else if (mimetype === "application/msword" || extension === "doc") {
        // For older .doc files, try mammoth (it may work for some)
        try {
          extractedText = await extractTextFromDocx(buffer);
        } catch {
          return res.status(400).json({
            success: false,
            error: "Legacy .doc format is not fully supported. Please convert to .docx or PDF.",
          });
        }
      } else {
        return res.status(400).json({
          success: false,
          error: "Unsupported file format",
        });
      }

      if (!extractedText || extractedText.length === 0) {
        return res.status(400).json({
          success: false,
          error: "Could not extract any text from the document. It may be empty or contain only images.",
        });
      }

      log(`Extracted ${extractedText.length} characters from ${originalname}`);

      return res.json({
        success: true,
        text: extractedText,
        filename: originalname,
      });
    } catch (error: any) {
      log(`Upload error: ${error.message}`);
      return res.status(500).json({
        success: false,
        error: error.message || "Failed to process document",
      });
    }
  });

  // Text comparison endpoint
  app.post("/api/compare", (req, res) => {
    try {
      const parseResult = compareRequestSchema.safeParse(req.body);

      if (!parseResult.success) {
        return res.status(400).json({
          success: false,
          error: parseResult.error.errors[0]?.message || "Invalid request",
        });
      }

      const { originalText, proposedText } = parseResult.data;

      // Use word-level diff for better legal document comparison
      const diffResult = Diff.diffWords(originalText, proposedText);

      let addedCount = 0;
      let removedCount = 0;

      const diff = diffResult.map((part) => {
        if (part.added) {
          addedCount += part.value.split(/\s+/).filter(Boolean).length;
        }
        if (part.removed) {
          removedCount += part.value.split(/\s+/).filter(Boolean).length;
        }
        return {
          value: part.value,
          added: part.added || false,
          removed: part.removed || false,
        };
      });

      log(`Comparison complete: ${addedCount} additions, ${removedCount} deletions`);

      return res.json({
        originalText,
        proposedText,
        diff,
        addedCount,
        removedCount,
      });
    } catch (error: any) {
      log(`Comparison error: ${error.message}`);
      return res.status(500).json({
        success: false,
        error: error.message || "Failed to compare documents",
      });
    }
  });

  return httpServer;
}
