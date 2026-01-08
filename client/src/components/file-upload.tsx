import { useState, useCallback } from "react";
import { Upload, FileText, X, Loader2 } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import type { DetectedCitation } from "@shared/schema";

interface FileUploadProps {
  onTextExtracted: (text: string, filename: string, citations?: DetectedCitation[]) => void;
  isLoading: boolean;
  setIsLoading: (loading: boolean) => void;
}

export function FileUpload({ onTextExtracted, isLoading, setIsLoading }: FileUploadProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const validateFile = (file: File): boolean => {
    const validTypes = [
      "application/pdf",
      "application/msword",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ];
    const extension = file.name.toLowerCase().split(".").pop();
    const validExtensions = ["pdf", "doc", "docx"];

    if (!validTypes.includes(file.type) && !validExtensions.includes(extension || "")) {
      setError("Please upload a PDF or Word document (.pdf, .doc, .docx)");
      return false;
    }

    if (file.size > 10 * 1024 * 1024) {
      setError("File size must be less than 10MB");
      return false;
    }

    setError(null);
    return true;
  };

  const uploadFile = async (file: File) => {
    setIsLoading(true);
    setError(null);

    const formData = new FormData();
    formData.append("file", file);

    try {
      const response = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });

      const result = await response.json();

      if (result.success && result.text) {
        onTextExtracted(result.text, result.filename || file.name, result.citations);
      } else {
        setError(result.error || "Failed to extract text from document");
      }
    } catch (err) {
      setError("Failed to upload file. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragging(false);

      const file = e.dataTransfer.files[0];
      if (file && validateFile(file)) {
        setSelectedFile(file);
        uploadFile(file);
      }
    },
    [onTextExtracted]
  );

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && validateFile(file)) {
      setSelectedFile(file);
      uploadFile(file);
    }
  };

  const clearFile = () => {
    setSelectedFile(null);
    setError(null);
  };

  const getFileIcon = (filename: string) => {
    const ext = filename.toLowerCase().split(".").pop();
    return ext === "pdf" ? "PDF" : "DOC";
  };

  return (
    <Card
      className={`relative p-8 transition-all duration-200 ${
        isDragging
          ? "border-primary border-2 border-dashed bg-primary/5"
          : "border-2 border-dashed"
      }`}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      data-testid="file-upload-zone"
    >
      <input
        type="file"
        accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        onChange={handleFileSelect}
        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
        disabled={isLoading}
        data-testid="input-file-upload"
      />

      <div className="flex flex-col items-center justify-center gap-4 text-center">
        {isLoading ? (
          <>
            <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center">
              <Loader2 className="w-8 h-8 text-primary animate-spin" />
            </div>
            <div>
              <p className="text-base font-medium">Processing document...</p>
              <p className="text-sm text-muted-foreground mt-1">
                Extracting text from {selectedFile?.name}
              </p>
            </div>
          </>
        ) : selectedFile ? (
          <>
            <div className="w-16 h-16 rounded-full bg-accent flex items-center justify-center">
              <FileText className="w-8 h-8 text-accent-foreground" />
            </div>
            <div className="flex items-center gap-2">
              <Badge variant="secondary" className="text-xs">
                {getFileIcon(selectedFile.name)}
              </Badge>
              <span className="font-medium text-sm">{selectedFile.name}</span>
              <Button
                variant="ghost"
                size="icon"
                className="h-6 w-6"
                onClick={(e) => {
                  e.stopPropagation();
                  clearFile();
                }}
                data-testid="button-clear-file"
              >
                <X className="w-4 h-4" />
              </Button>
            </div>
          </>
        ) : (
          <>
            <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center">
              <Upload className="w-8 h-8 text-muted-foreground" />
            </div>
            <div>
              <p className="text-base font-medium">
                Drop your legislative document here
              </p>
              <p className="text-sm text-muted-foreground mt-1">
                or click to browse
              </p>
            </div>
            <div className="flex items-center gap-2 mt-2">
              <Badge variant="outline" className="text-xs">
                PDF
              </Badge>
              <Badge variant="outline" className="text-xs">
                DOC
              </Badge>
              <Badge variant="outline" className="text-xs">
                DOCX
              </Badge>
            </div>
          </>
        )}

        {error && (
          <p className="text-sm text-destructive mt-2" data-testid="text-upload-error">
            {error}
          </p>
        )}
      </div>
    </Card>
  );
}
