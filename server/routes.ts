import type { Express } from "express";
import { createServer, type Server } from "http";
import multer from "multer";
import * as Diff from "diff";
import { createRequire } from "module";
import * as cheerio from "cheerio";
import { compareRequestSchema, uscLookupRequestSchema, type UscTitle, type UscTitlesResponse, type UscTitleContentsResponse, type DetectedCitation } from "@shared/schema";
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

// Extract U.S. Code citations from text using multiple patterns
function extractCitations(text: string): DetectedCitation[] {
  const citations: DetectedCitation[] = [];
  const seen = new Set<string>();

  // Pattern 1: "42 U.S.C. § 1983" or "42 USC § 1983" or "42 U.S.C. 1983"
  const pattern1 = /\b(\d+[A-Za-z]?)\s*(?:U\.?S\.?C\.?|USC)\s*(?:§|sec(?:tion)?\.?)?\s*(\d+[A-Za-z0-9\-]*)/gi;
  
  // Pattern 2: "section 552 of title 5" or "Section 1983 of Title 42"
  const pattern2 = /\bsection\s+(\d+[A-Za-z0-9\-]*)\s+of\s+title\s+(\d+[A-Za-z]?)/gi;
  
  // Pattern 3: "title 42, section 1983" or "Title 18 Section 1001"
  const pattern3 = /\btitle\s+(\d+[A-Za-z]?),?\s*(?:§|section)?\s*(\d+[A-Za-z0-9\-]*)/gi;
  
  // Pattern 4: "amending 42 USC 1983" or "amends 26 U.S.C. 501"
  const pattern4 = /\bamend(?:ing|s|ed)?\s+(\d+[A-Za-z]?)\s*(?:U\.?S\.?C\.?|USC)\s*(?:§|sec(?:tion)?\.?)?\s*(\d+[A-Za-z0-9\-]*)/gi;

  const addCitation = (title: string, section: string, matchText: string, fullText: string, matchIndex: number) => {
    const key = `${title}-${section}`;
    if (seen.has(key)) return;
    seen.add(key);
    
    // Get context (50 chars before and after)
    const start = Math.max(0, matchIndex - 50);
    const end = Math.min(fullText.length, matchIndex + matchText.length + 50);
    const context = fullText.substring(start, end).replace(/\s+/g, ' ').trim();
    
    citations.push({
      title: title.trim(),
      section: section.trim(),
      citation: `${title} U.S.C. § ${section}`,
      context: context.length > 0 ? `...${context}...` : undefined,
    });
  };

  // Execute all patterns
  let match;
  
  // Pattern 1: title section format
  while ((match = pattern1.exec(text)) !== null) {
    addCitation(match[1], match[2], match[0], text, match.index);
  }
  
  // Pattern 2: section of title format (note: reversed order)
  while ((match = pattern2.exec(text)) !== null) {
    addCitation(match[2], match[1], match[0], text, match.index);
  }
  
  // Pattern 3: title, section format
  while ((match = pattern3.exec(text)) !== null) {
    addCitation(match[1], match[2], match[0], text, match.index);
  }
  
  // Pattern 4: amending format
  while ((match = pattern4.exec(text)) !== null) {
    addCitation(match[1], match[2], match[0], text, match.index);
  }

  log(`Extracted ${citations.length} citations from text`);
  return citations;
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

      // Extract any U.S. Code citations from the document
      const citations = extractCitations(extractedText);

      return res.json({
        success: true,
        text: extractedText,
        filename: originalname,
        citations: citations.length > 0 ? citations : undefined,
      });
    } catch (error: any) {
      log(`Upload error: ${error.message}`);
      return res.status(500).json({
        success: false,
        error: error.message || "Failed to process document",
      });
    }
  });

  // U.S. Code lookup endpoint
  app.post("/api/uscode/lookup", async (req, res) => {
    try {
      const parseResult = uscLookupRequestSchema.safeParse(req.body);

      if (!parseResult.success) {
        return res.status(400).json({
          success: false,
          error: parseResult.error.errors[0]?.message || "Invalid request",
        });
      }

      const { title, section } = parseResult.data;
      
      // Clean up title and section - remove any non-numeric prefixes
      const cleanTitle = title.replace(/[^\d]/g, '');
      const cleanSection = section.trim();
      
      if (!cleanTitle) {
        return res.status(400).json({
          success: false,
          error: "Please enter a valid title number (e.g., 42)",
        });
      }

      // Cornell LII URL format
      const url = `https://www.law.cornell.edu/uscode/text/${cleanTitle}/${cleanSection}`;
      
      log(`Fetching U.S. Code: Title ${cleanTitle}, Section ${cleanSection}`);

      const response = await fetch(url);
      
      if (!response.ok) {
        if (response.status === 404) {
          return res.status(404).json({
            success: false,
            error: `Could not find ${cleanTitle} U.S.C. § ${cleanSection}. Please check the title and section numbers.`,
          });
        }
        throw new Error(`Failed to fetch statute: ${response.status}`);
      }

      const html = await response.text();
      
      // Use cheerio for robust HTML parsing
      const $ = cheerio.load(html);
      
      // Extract the title
      let statuteTitle = $('h1.title, #page_title').first().text().trim();
      
      // Extract statute text from the main content area
      // Cornell LII structure: div.text > div.section > div.content contains the statute
      let statuteText = "";
      
      // Try the text container first (contains the entire statute)
      const textDiv = $('div.text').first();
      if (textDiv.length) {
        // Get the section content, excluding sourceCredit
        const sectionDiv = textDiv.find('.section').first();
        if (sectionDiv.length) {
          // Clone and remove the sourceCredit before getting text
          const clone = sectionDiv.clone();
          clone.find('.sourceCredit').remove();
          statuteText = clone.text().trim();
        } else {
          statuteText = textDiv.text().trim();
        }
      }
      
      // Fallback: try the active tab pane
      if (!statuteText) {
        const tabPane = $('.tab-pane.active').first();
        if (tabPane.length) {
          // Get text but exclude navigation
          const clone = tabPane.clone();
          clone.find('#prevnext, .sourceCredit').remove();
          const textContent = clone.find('.text').first();
          if (textContent.length) {
            statuteText = textContent.text().trim();
          } else {
            statuteText = clone.text().trim();
          }
        }
      }
      
      // Fallback: try getting all .content divs within the section
      if (!statuteText) {
        const section = $('.section').first();
        if (section.length) {
          const clone = section.clone();
          clone.find('.sourceCredit').remove();
          statuteText = clone.text().trim();
        }
      }
      
      // Clean up whitespace
      statuteText = statuteText
        .replace(/\n\s*\n\s*\n/g, '\n\n')
        .replace(/[ \t]+/g, ' ')
        .trim();

      if (!statuteText || statuteText.length < 20) {
        return res.status(404).json({
          success: false,
          error: `Could not extract text for ${cleanTitle} U.S.C. § ${cleanSection}. The section may not exist or the format has changed.`,
        });
      }

      // Prepend title if available
      const citation = `${cleanTitle} U.S.C. § ${cleanSection}`;
      const fullText = statuteTitle 
        ? `${statuteTitle}\n\n${statuteText}` 
        : statuteText;
        
      log(`Successfully fetched ${citation} (${fullText.length} characters)`);

      return res.json({
        success: true,
        text: fullText,
        citation,
      });
    } catch (error: any) {
      log(`U.S. Code lookup error: ${error.message}`);
      return res.status(500).json({
        success: false,
        error: error.message || "Failed to fetch statute",
      });
    }
  });

  // Batch U.S. Code lookup endpoint - fetch multiple sections at once
  app.post("/api/uscode/batch-lookup", async (req, res) => {
    try {
      const { citations } = req.body as { citations: Array<{ title: string; section: string }> };
      
      if (!citations || !Array.isArray(citations) || citations.length === 0) {
        return res.status(400).json({
          success: false,
          error: "Please provide an array of citations to look up",
        });
      }

      if (citations.length > 10) {
        return res.status(400).json({
          success: false,
          error: "Maximum 10 citations can be looked up at once",
        });
      }

      log(`Batch looking up ${citations.length} citations...`);

      const results: Array<{
        title: string;
        section: string;
        citation: string;
        text?: string;
        error?: string;
      }> = [];

      // Fetch each citation (with some parallelism)
      for (const cite of citations) {
        const cleanTitle = cite.title.replace(/[^\d]/g, '');
        const cleanSection = cite.section.trim();
        
        if (!cleanTitle || !cleanSection) {
          results.push({
            title: cite.title,
            section: cite.section,
            citation: `${cite.title} U.S.C. § ${cite.section}`,
            error: "Invalid title or section number",
          });
          continue;
        }

        try {
          const url = `https://www.law.cornell.edu/uscode/text/${cleanTitle}/${cleanSection}`;
          const response = await fetch(url);
          
          if (!response.ok) {
            results.push({
              title: cleanTitle,
              section: cleanSection,
              citation: `${cleanTitle} U.S.C. § ${cleanSection}`,
              error: response.status === 404 ? "Section not found" : `Fetch failed: ${response.status}`,
            });
            continue;
          }

          const html = await response.text();
          const $ = cheerio.load(html);
          
          let statuteTitle = $('h1.title, #page_title').first().text().trim();
          let statuteText = "";
          
          const textDiv = $('div.text').first();
          if (textDiv.length) {
            const sectionDiv = textDiv.find('.section').first();
            if (sectionDiv.length) {
              const clone = sectionDiv.clone();
              clone.find('.sourceCredit').remove();
              statuteText = clone.text().trim();
            } else {
              statuteText = textDiv.text().trim();
            }
          }
          
          statuteText = statuteText
            .replace(/\n\s*\n\s*\n/g, '\n\n')
            .replace(/[ \t]+/g, ' ')
            .trim();

          if (statuteText && statuteText.length >= 20) {
            const fullText = statuteTitle 
              ? `${statuteTitle}\n\n${statuteText}` 
              : statuteText;
            results.push({
              title: cleanTitle,
              section: cleanSection,
              citation: `${cleanTitle} U.S.C. § ${cleanSection}`,
              text: fullText,
            });
          } else {
            results.push({
              title: cleanTitle,
              section: cleanSection,
              citation: `${cleanTitle} U.S.C. § ${cleanSection}`,
              error: "Could not extract text from section",
            });
          }
        } catch (err: any) {
          results.push({
            title: cleanTitle,
            section: cleanSection,
            citation: `${cleanTitle} U.S.C. § ${cleanSection}`,
            error: err.message || "Fetch failed",
          });
        }
      }

      const successful = results.filter(r => r.text).length;
      log(`Batch lookup complete: ${successful}/${citations.length} successful`);

      // Combine all successful texts into one (without artificial headers that would show as deletions)
      const successfulResults = results.filter(r => r.text);
      const combinedText = successfulResults.length === 1
        ? successfulResults[0].text  // Single statute: just use the text directly
        : successfulResults.map(r => r.text).join('\n\n');

      return res.json({
        success: true,
        results,
        combinedText: combinedText || undefined,
        successCount: successful,
        failCount: citations.length - successful,
      });
    } catch (error: any) {
      log(`Batch lookup error: ${error.message}`);
      return res.status(500).json({
        success: false,
        error: error.message || "Failed to fetch statutes",
      });
    }
  });

  // Cache for U.S. Code titles list
  let titlesCache: { titles: UscTitle[]; timestamp: number } | null = null;
  const CACHE_TTL = 24 * 60 * 60 * 1000; // 24 hours

  // U.S. Code titles list endpoint
  app.get("/api/uscode/titles", async (_req, res) => {
    try {
      // Check cache
      if (titlesCache && Date.now() - titlesCache.timestamp < CACHE_TTL) {
        return res.json({ success: true, titles: titlesCache.titles });
      }

      log("Fetching U.S. Code titles from Cornell LII...");
      const response = await fetch("https://www.law.cornell.edu/uscode/text");
      
      if (!response.ok) {
        throw new Error(`Failed to fetch titles: ${response.status}`);
      }

      const html = await response.text();
      const $ = cheerio.load(html);
      
      const titles: UscTitle[] = [];
      
      // Parse title links from the page
      $('a[href*="/uscode/text/"]').each((_i, el) => {
        const $el = $(el);
        const href = $el.attr("href") || "";
        const text = $el.text().trim();
        
        // Match pattern like "TITLE 1 - GENERAL PROVISIONS"
        const match = text.match(/^TITLE\s+(\d+[a-zA-Z]?)\s*[-–]\s*(.+)$/i);
        if (match) {
          const number = match[1];
          const name = match[2].trim();
          titles.push({
            number,
            name,
            href: href.startsWith("http") ? href : `https://www.law.cornell.edu${href}`,
          });
        }
      });

      if (titles.length === 0) {
        throw new Error("Could not parse titles from Cornell LII");
      }

      // Cache the results
      titlesCache = { titles, timestamp: Date.now() };
      log(`Fetched ${titles.length} U.S. Code titles`);

      return res.json({ success: true, titles } as UscTitlesResponse);
    } catch (error: any) {
      log(`Titles fetch error: ${error.message}`);
      return res.status(500).json({
        success: false,
        error: error.message || "Failed to fetch titles",
      } as UscTitlesResponse);
    }
  });

  // Cache for title contents
  const titleContentsCache: Map<string, { items: any[]; titleName: string; timestamp: number }> = new Map();

  // U.S. Code path contents endpoint - handles any path depth
  app.get("/api/uscode/path/*", async (req, res) => {
    try {
      const pathParts = (req.params as Record<string, string>)[0]; // e.g., "42/chapter-1"
      const cacheKey = pathParts;
      
      // Check cache
      const cached = titleContentsCache.get(cacheKey);
      if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
        return res.json({
          success: true,
          path: pathParts,
          titleName: cached.titleName,
          items: cached.items,
        });
      }

      log(`Fetching contents for path: ${pathParts}...`);
      const url = `https://www.law.cornell.edu/uscode/text/${pathParts}`;
      const response = await fetch(url);
      
      if (!response.ok) {
        if (response.status === 404) {
          return res.status(404).json({
            success: false,
            error: `Path ${pathParts} not found`,
          });
        }
        throw new Error(`Failed to fetch: ${response.status}`);
      }

      const html = await response.text();
      const $ = cheerio.load(html);
      
      const titleName = $('h1.title, #page_title').first().text().trim();
      const items: Array<{ label: string; href: string; type: string; path: string }> = [];
      
      // Parse links to child items
      $('a[href*="/uscode/text/"]').each((_i, el) => {
        const $el = $(el);
        const href = $el.attr("href") || "";
        const text = $el.text().trim();
        
        if (!text || text.toLowerCase().includes("prev") || text.toLowerCase().includes("next")) {
          return;
        }
        
        // Extract path from href
        const pathMatch = href.match(/\/uscode\/text\/(.+)$/);
        if (!pathMatch) return;
        
        const itemPath = pathMatch[1];
        
        // Skip if it's not a child of current path (for title pages, skip other titles)
        if (!itemPath.startsWith(pathParts.split('/')[0])) return;
        
        let type = "section";
        const lowerText = text.toLowerCase();
        if (lowerText.includes("chapter")) type = "chapter";
        else if (lowerText.includes("subchapter")) type = "subchapter";
        else if (lowerText.includes("part ")) type = "part";
        else if (text.match(/^§\s*\d+/)) type = "section";
        
        const fullHref = href.startsWith("http") ? href : `https://www.law.cornell.edu${href}`;
        
        if (!items.some(item => item.path === itemPath)) {
          items.push({
            label: text,
            href: fullHref,
            type,
            path: itemPath,
          });
        }
      });

      titleContentsCache.set(cacheKey, { items, titleName, timestamp: Date.now() });
      log(`Fetched ${items.length} items for path ${pathParts}`);

      return res.json({
        success: true,
        path: pathParts,
        titleName,
        items,
      });
    } catch (error: any) {
      log(`Path contents fetch error: ${error.message}`);
      return res.status(500).json({
        success: false,
        error: error.message || "Failed to fetch path contents",
      });
    }
  });

  // U.S. Code title contents endpoint
  app.get("/api/uscode/title/:titleNumber", async (req, res) => {
    try {
      const { titleNumber } = req.params;
      const cleanTitle = titleNumber.replace(/[^\d]/g, '') || titleNumber;
      
      // Check cache
      const cached = titleContentsCache.get(cleanTitle);
      if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
        return res.json({
          success: true,
          titleNumber: cleanTitle,
          titleName: cached.titleName,
          items: cached.items,
        });
      }

      log(`Fetching contents for Title ${cleanTitle}...`);
      const url = `https://www.law.cornell.edu/uscode/text/${cleanTitle}`;
      const response = await fetch(url);
      
      if (!response.ok) {
        if (response.status === 404) {
          return res.status(404).json({
            success: false,
            error: `Title ${cleanTitle} not found`,
          });
        }
        throw new Error(`Failed to fetch title: ${response.status}`);
      }

      const html = await response.text();
      const $ = cheerio.load(html);
      
      // Get title name
      const titleName = $('h1.title, #page_title').first().text().trim();
      
      const items: Array<{ label: string; href: string; type: string }> = [];
      
      // Parse the table of contents - look for section links within this title
      // Cornell structure varies: some titles have chapters, some have parts, some go directly to sections
      
      // First try to get chapters or parts
      $('a[href*="/uscode/text/' + cleanTitle + '/"]').each((_i, el) => {
        const $el = $(el);
        const href = $el.attr("href") || "";
        const text = $el.text().trim();
        
        // Skip navigation links and empty
        if (!text || text.toLowerCase().includes("prev") || text.toLowerCase().includes("next")) {
          return;
        }
        
        // Determine type based on text content
        let type = "section";
        const lowerText = text.toLowerCase();
        if (lowerText.includes("chapter")) type = "chapter";
        else if (lowerText.includes("subchapter")) type = "subchapter";
        else if (lowerText.includes("part")) type = "part";
        else if (text.match(/^§\s*\d+/)) type = "section";
        
        const fullHref = href.startsWith("http") ? href : `https://www.law.cornell.edu${href}`;
        
        // Avoid duplicates
        if (!items.some(item => item.href === fullHref)) {
          items.push({
            label: text,
            href: fullHref,
            type,
          });
        }
      });

      // Cache results
      titleContentsCache.set(cleanTitle, { items, titleName, timestamp: Date.now() });
      log(`Fetched ${items.length} items for Title ${cleanTitle}`);

      return res.json({
        success: true,
        titleNumber: cleanTitle,
        titleName,
        items,
      } as UscTitleContentsResponse);
    } catch (error: any) {
      log(`Title contents fetch error: ${error.message}`);
      return res.status(500).json({
        success: false,
        error: error.message || "Failed to fetch title contents",
      } as UscTitleContentsResponse);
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
