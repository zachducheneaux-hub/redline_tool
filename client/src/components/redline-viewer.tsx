import { useMemo, useRef, useCallback } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Download, FileText, File } from "lucide-react";
import { jsPDF } from "jspdf";
import { Document, Packer, Paragraph, TextRun } from "docx";
import { saveAs } from "file-saver";
import type { DiffSegment } from "@shared/schema";

interface RedlineViewerProps {
  diff: DiffSegment[];
  addedCount: number;
  removedCount: number;
}

export function RedlineViewer({ diff, addedCount, removedCount }: RedlineViewerProps) {
  const contentRef = useRef<HTMLDivElement>(null);

  const renderedDiff = useMemo(() => {
    if (!diff || diff.length === 0) {
      return <span className="text-gray-500">No differences found.</span>;
    }
    return diff.map((segment, index) => {
      if (segment.removed) {
        return (
          <span
            key={index}
            className="text-red-600 line-through"
            data-testid={`diff-removed-${index}`}
          >
            {segment.value}
          </span>
        );
      }
      if (segment.added) {
        return (
          <span
            key={index}
            className="text-green-600"
            data-testid={`diff-added-${index}`}
          >
            {segment.value}
          </span>
        );
      }
      return (
        <span key={index} className="text-black" data-testid={`diff-unchanged-${index}`}>
          {segment.value}
        </span>
      );
    });
  }, [diff]);

  const downloadTxt = useCallback(() => {
    if (!diff || diff.length === 0) return;
    
    let text = "REDLINED DOCUMENT\n";
    text += "=================\n\n";
    text += `Additions: ${addedCount} | Deletions: ${removedCount}\n\n`;
    text += "Legend: [+added text+] [-deleted text-]\n";
    text += "----------------------------------------\n\n";
    
    diff.forEach(segment => {
      if (segment.added) {
        text += `[+${segment.value}+]`;
      } else if (segment.removed) {
        text += `[-${segment.value}-]`;
      } else {
        text += segment.value;
      }
    });
    
    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    saveAs(blob, "redlined-document.txt");
  }, [diff, addedCount, removedCount]);

  const downloadPdf = useCallback(() => {
    if (!diff || diff.length === 0) return;
    
    const doc = new jsPDF();
    const pageWidth = doc.internal.pageSize.getWidth();
    const margin = 20;
    const maxWidth = pageWidth - margin * 2;
    let yPos = 20;
    const lineHeight = 6;
    
    doc.setFontSize(16);
    doc.setFont("helvetica", "bold");
    doc.text("Redlined Document", margin, yPos);
    yPos += 10;
    
    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(0, 128, 0);
    doc.text(`+${addedCount} additions`, margin, yPos);
    doc.setTextColor(255, 0, 0);
    doc.text(`-${removedCount} deletions`, margin + 40, yPos);
    yPos += 10;
    
    doc.setTextColor(0, 0, 0);
    doc.line(margin, yPos, pageWidth - margin, yPos);
    yPos += 10;
    
    doc.setFontSize(11);
    
    diff.forEach(segment => {
      const text = segment.value;
      
      if (segment.added) {
        doc.setTextColor(0, 128, 0);
      } else if (segment.removed) {
        doc.setTextColor(255, 0, 0);
      } else {
        doc.setTextColor(0, 0, 0);
      }
      
      const lines = doc.splitTextToSize(text, maxWidth);
      lines.forEach((line: string) => {
        if (yPos > doc.internal.pageSize.getHeight() - 20) {
          doc.addPage();
          yPos = 20;
        }
        doc.text(line, margin, yPos);
        if (line.trim()) yPos += lineHeight;
      });
    });
    
    doc.save("redlined-document.pdf");
  }, [diff, addedCount, removedCount]);

  const downloadDocx = useCallback(async () => {
    if (!diff || diff.length === 0) return;
    
    const children: Paragraph[] = [];
    
    children.push(
      new Paragraph({
        children: [
          new TextRun({
            text: "Redlined Document",
            bold: true,
            size: 32,
          }),
        ],
      })
    );
    
    children.push(
      new Paragraph({
        children: [
          new TextRun({
            text: `+${addedCount} additions`,
            color: "008000",
            size: 20,
          }),
          new TextRun({
            text: "  ",
          }),
          new TextRun({
            text: `-${removedCount} deletions`,
            color: "FF0000",
            size: 20,
          }),
        ],
      })
    );
    
    children.push(new Paragraph({ children: [] }));
    
    const textRuns: TextRun[] = [];
    diff.forEach(segment => {
      if (segment.added) {
        textRuns.push(
          new TextRun({
            text: segment.value,
            color: "008000",
          })
        );
      } else if (segment.removed) {
        textRuns.push(
          new TextRun({
            text: segment.value,
            color: "FF0000",
            strike: true,
          })
        );
      } else {
        textRuns.push(
          new TextRun({
            text: segment.value,
          })
        );
      }
    });
    
    children.push(
      new Paragraph({
        children: textRuns,
      })
    );
    
    const docxDoc = new Document({
      sections: [
        {
          children,
        },
      ],
    });
    
    const blob = await Packer.toBlob(docxDoc);
    saveAs(blob, "redlined-document.docx");
  }, [diff, addedCount, removedCount]);

  const hasContent = diff && diff.length > 0;

  return (
    <Card className="flex flex-col h-full">
      <CardHeader className="flex flex-row items-center justify-between gap-4 pb-4 border-b flex-wrap">
        <CardTitle className="text-lg font-semibold">Redlined Document</CardTitle>
        <div className="flex items-center gap-2 flex-wrap">
          <Badge
            variant="outline"
            className="bg-green-50 text-green-700 border-green-200"
          >
            +{addedCount} additions
          </Badge>
          <Badge
            variant="outline"
            className="bg-red-50 text-red-700 border-red-200"
          >
            -{removedCount} deletions
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="flex-1 pt-4 overflow-hidden">
        <div className="mb-4 flex items-center justify-between gap-4 text-sm flex-wrap">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <span className="text-red-600 line-through">Deleted text</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-green-600">Added text</span>
            </div>
          </div>
          {hasContent && (
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={downloadTxt}
                data-testid="button-download-txt"
              >
                <FileText className="w-4 h-4 mr-1" />
                TXT
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={downloadPdf}
                data-testid="button-download-pdf"
              >
                <File className="w-4 h-4 mr-1" />
                PDF
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={downloadDocx}
                data-testid="button-download-docx"
              >
                <Download className="w-4 h-4 mr-1" />
                DOCX
              </Button>
            </div>
          )}
        </div>
        <ScrollArea className="h-[calc(100%-3rem)]">
          <div
            ref={contentRef}
            className="bg-white p-6 rounded-md border text-base leading-relaxed whitespace-pre-wrap pr-4"
            style={{ fontFamily: "'Times New Roman', Times, serif" }}
            data-testid="redline-content"
          >
            {renderedDiff}
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );
}
