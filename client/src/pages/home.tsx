import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { FileText, Scale, ArrowRight, RotateCcw, Download, Sparkles, Check, X, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { useToast } from "@/hooks/use-toast";
import { FileUpload } from "@/components/file-upload";
import { TextInputPanel } from "@/components/text-input-panel";
import { RedlineViewer } from "@/components/redline-viewer";
import { ThemeToggle } from "@/components/theme-toggle";
import { UscLookup } from "@/components/uscode-lookup";
import { UscBrowser } from "@/components/usc-browser";
import { apiRequest } from "@/lib/queryClient";
import type { ComparisonResult, DetectedCitation } from "@shared/schema";

export default function Home() {
  const { toast } = useToast();
  const [originalText, setOriginalText] = useState("");
  const [proposedText, setProposedText] = useState("");
  const [proposedFilename, setProposedFilename] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [activeTab, setActiveTab] = useState("input");
  const [comparisonResult, setComparisonResult] = useState<ComparisonResult | null>(null);
  const [originalCitation, setOriginalCitation] = useState<string | null>(null);
  
  // Citation detection state
  const [detectedCitations, setDetectedCitations] = useState<DetectedCitation[]>([]);
  const [selectedCitations, setSelectedCitations] = useState<Set<string>>(new Set());
  const [isFetchingStatutes, setIsFetchingStatutes] = useState(false);

  const compareMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", "/api/compare", {
        originalText,
        proposedText,
      });
      const result = await response.json();
      
      // Check if response indicates an error
      if (result.success === false || result.error) {
        throw new Error(result.error || "Failed to compare documents");
      }
      
      // Validate that we have the expected diff data
      if (!result.diff || !Array.isArray(result.diff)) {
        throw new Error("Invalid response from server");
      }
      
      return result as ComparisonResult;
    },
    onSuccess: (data) => {
      setComparisonResult(data);
      setActiveTab("result");
      toast({
        title: "Comparison complete",
        description: `Found ${data.addedCount} additions and ${data.removedCount} deletions`,
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Comparison failed",
        description: error.message || "Unable to compare documents",
        variant: "destructive",
      });
    },
  });

  const handleTextExtracted = (text: string, filename: string, citations?: DetectedCitation[]) => {
    setProposedText(text);
    setProposedFilename(filename);
    
    // Handle detected citations
    if (citations && citations.length > 0) {
      setDetectedCitations(citations);
      // Select all by default
      setSelectedCitations(new Set(citations.map(c => `${c.title}-${c.section}`)));
      toast({
        title: "Document processed",
        description: `Found ${citations.length} statute reference${citations.length > 1 ? 's' : ''} in ${filename}`,
      });
    } else {
      setDetectedCitations([]);
      setSelectedCitations(new Set());
      toast({
        title: "Document processed",
        description: `Successfully extracted text from ${filename}`,
      });
    }
  };

  const toggleCitation = (citation: DetectedCitation) => {
    const key = `${citation.title}-${citation.section}`;
    const newSelected = new Set(selectedCitations);
    if (newSelected.has(key)) {
      newSelected.delete(key);
    } else {
      newSelected.add(key);
    }
    setSelectedCitations(newSelected);
  };

  const fetchSelectedStatutes = async () => {
    const selected = detectedCitations.filter(c => 
      selectedCitations.has(`${c.title}-${c.section}`)
    );
    
    if (selected.length === 0) {
      toast({
        title: "No citations selected",
        description: "Please select at least one statute reference to fetch",
        variant: "destructive",
      });
      return;
    }

    setIsFetchingStatutes(true);
    try {
      const response = await apiRequest("POST", "/api/uscode/batch-lookup", {
        citations: selected.map(c => ({ title: c.title, section: c.section })),
      });
      const result = await response.json();

      if (result.success && result.combinedText) {
        setOriginalText(result.combinedText);
        // Find first successful result for citation label
        const successfulResult = result.results?.find((r: any) => r.text);
        setOriginalCitation(
          result.successCount === 1 
            ? successfulResult?.citation 
            : `${result.successCount} sections`
        );
        
        // Clear the detection panel
        setDetectedCitations([]);
        setSelectedCitations(new Set());
        
        toast({
          title: "Statutes fetched",
          description: `Successfully retrieved ${result.successCount} of ${selected.length} section${selected.length > 1 ? 's' : ''}`,
        });
      } else {
        toast({
          title: "Fetch failed",
          description: result.error || "Could not retrieve statute text",
          variant: "destructive",
        });
      }
    } catch (error: any) {
      toast({
        title: "Fetch failed",
        description: error.message || "Could not retrieve statute text",
        variant: "destructive",
      });
    } finally {
      setIsFetchingStatutes(false);
    }
  };

  const dismissCitations = () => {
    setDetectedCitations([]);
    setSelectedCitations(new Set());
  };

  const handleCompare = () => {
    if (!originalText.trim()) {
      toast({
        title: "Missing original text",
        description: "Please enter the current statute text",
        variant: "destructive",
      });
      return;
    }
    if (!proposedText.trim()) {
      toast({
        title: "Missing proposed text",
        description: "Please upload or paste the proposed legislative changes",
        variant: "destructive",
      });
      return;
    }
    compareMutation.mutate();
  };

  const handleReset = () => {
    setOriginalText("");
    setProposedText("");
    setProposedFilename(null);
    setOriginalCitation(null);
    setComparisonResult(null);
    setActiveTab("input");
    setDetectedCitations([]);
    setSelectedCitations(new Set());
  };

  const handleStatuteFound = (text: string, citation: string) => {
    setOriginalText(text);
    setOriginalCitation(citation);
  };

  const handleDownload = () => {
    if (!comparisonResult) return;

    let content = "LEGISLATIVE REDLINE COMPARISON\n";
    content += "================================\n\n";
    content += `Additions: ${comparisonResult.addedCount}\n`;
    content += `Deletions: ${comparisonResult.removedCount}\n\n`;
    content += "REDLINED TEXT:\n";
    content += "--------------\n\n";

    comparisonResult.diff.forEach((segment) => {
      if (segment.removed) {
        content += `[-${segment.value}-]`;
      } else if (segment.added) {
        content += `[+${segment.value}+]`;
      } else {
        content += segment.value;
      }
    });

    const blob = new Blob([content], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "redline-comparison.txt";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    toast({
      title: "Download started",
      description: "Your redline comparison has been downloaded",
    });
  };

  const canCompare = originalText.trim() && proposedText.trim();

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-50 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="container mx-auto px-4 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-primary flex items-center justify-center">
              <Scale className="w-5 h-5 text-primary-foreground" />
            </div>
            <div>
              <h1 className="text-lg font-semibold leading-none">Legislative Redliner</h1>
              <p className="text-xs text-muted-foreground mt-0.5">
                Compare and redline statute changes
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {comparisonResult && (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleReset}
                  data-testid="button-reset"
                >
                  <RotateCcw className="w-4 h-4 mr-2" />
                  New Comparison
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={handleDownload}
                  data-testid="button-download"
                >
                  <Download className="w-4 h-4 mr-2" />
                  Download
                </Button>
              </>
            )}
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8">
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <TabsList>
              <TabsTrigger value="input" data-testid="tab-input">
                <FileText className="w-4 h-4 mr-2" />
                Input Documents
              </TabsTrigger>
              <TabsTrigger
                value="result"
                disabled={!comparisonResult}
                data-testid="tab-result"
              >
                <Scale className="w-4 h-4 mr-2" />
                Redline Result
              </TabsTrigger>
            </TabsList>

            {activeTab === "input" && (
              <Button
                onClick={handleCompare}
                disabled={!canCompare || compareMutation.isPending}
                className="gap-2"
                data-testid="button-compare"
              >
                {compareMutation.isPending ? (
                  <>Processing...</>
                ) : (
                  <>
                    Generate Redline
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </Button>
            )}
          </div>

          <TabsContent value="input" className="space-y-6 mt-0">
            <div className="grid lg:grid-cols-2 gap-6">
              <div className="space-y-4">
                <Card className="mb-4">
                  <CardContent className="p-4">
                    <Tabs defaultValue="search" className="space-y-4">
                      <TabsList className="grid w-full grid-cols-2">
                        <TabsTrigger value="search" data-testid="tab-search">
                          Search
                        </TabsTrigger>
                        <TabsTrigger value="browse" data-testid="tab-browse">
                          Browse
                        </TabsTrigger>
                      </TabsList>
                      <TabsContent value="search" className="mt-0">
                        <UscLookup onStatuteFound={handleStatuteFound} />
                      </TabsContent>
                      <TabsContent value="browse" className="mt-0">
                        <UscBrowser onStatuteFound={handleStatuteFound} />
                      </TabsContent>
                    </Tabs>
                  </CardContent>
                </Card>
                
                <TextInputPanel
                  title="Current Statute"
                  description="Look up a statute above or paste the existing statutory text"
                  placeholder="Enter or paste the current statutory language here..."
                  value={originalText}
                  onChange={(text) => {
                    setOriginalText(text);
                    if (originalCitation) setOriginalCitation(null);
                  }}
                  badge={originalCitation || undefined}
                  testId="textarea-original"
                />
              </div>

              <div className="space-y-4">
                <Card className="mb-4">
                  <CardContent className="p-4">
                    <h3 className="text-sm font-medium mb-3">
                      Upload Proposed Changes
                    </h3>
                    <FileUpload
                      onTextExtracted={handleTextExtracted}
                      isLoading={isUploading}
                      setIsLoading={setIsUploading}
                    />
                  </CardContent>
                </Card>

                {detectedCitations.length > 0 && (
                  <Card className="border-primary/50 bg-primary/5">
                    <CardHeader className="pb-2">
                      <div className="flex items-center justify-between gap-4">
                        <div className="flex items-center gap-2">
                          <Sparkles className="w-4 h-4 text-primary" />
                          <CardTitle className="text-sm">Detected Statute References</CardTitle>
                        </div>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={dismissCitations}
                          data-testid="button-dismiss-citations"
                        >
                          <X className="w-4 h-4" />
                        </Button>
                      </div>
                      <CardDescription className="text-xs">
                        Select which statutes to fetch automatically for comparison
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="pt-0">
                      <div className="space-y-2 mb-4">
                        {detectedCitations.map((citation) => {
                          const key = `${citation.title}-${citation.section}`;
                          const isSelected = selectedCitations.has(key);
                          return (
                            <div
                              key={key}
                              className="flex items-start gap-3 p-2 rounded-md hover-elevate cursor-pointer"
                              onClick={() => toggleCitation(citation)}
                              data-testid={`citation-item-${key}`}
                            >
                              <Checkbox
                                checked={isSelected}
                                onClick={(e) => e.stopPropagation()}
                                onCheckedChange={() => toggleCitation(citation)}
                                data-testid={`checkbox-citation-${key}`}
                              />
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <Badge variant="secondary" className="text-xs">
                                    {citation.citation}
                                  </Badge>
                                </div>
                                {citation.context && (
                                  <p className="text-xs text-muted-foreground mt-1 line-clamp-2">
                                    {citation.context}
                                  </p>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                      <div className="flex items-center justify-between gap-2 pt-2 border-t">
                        <span className="text-xs text-muted-foreground">
                          {selectedCitations.size} of {detectedCitations.length} selected
                        </span>
                        <Button
                          size="sm"
                          onClick={fetchSelectedStatutes}
                          disabled={selectedCitations.size === 0 || isFetchingStatutes}
                          data-testid="button-fetch-statutes"
                        >
                          {isFetchingStatutes ? (
                            <>
                              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                              Fetching...
                            </>
                          ) : (
                            <>
                              <Check className="w-4 h-4 mr-2" />
                              Fetch & Compare
                            </>
                          )}
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                )}

                <TextInputPanel
                  title="Proposed Text"
                  description="Text extracted from uploaded document or paste manually"
                  placeholder="Upload a document above or paste proposed legislative text here..."
                  value={proposedText}
                  onChange={setProposedText}
                  badge={proposedFilename || undefined}
                  testId="textarea-proposed"
                />
              </div>
            </div>

            {!originalText && !proposedText && (
              <Card className="border-dashed">
                <CardContent className="py-12 text-center">
                  <div className="w-16 h-16 mx-auto rounded-full bg-muted flex items-center justify-center mb-4">
                    <Scale className="w-8 h-8 text-muted-foreground" />
                  </div>
                  <h3 className="text-lg font-medium mb-2">
                    Ready to Compare Legislative Text
                  </h3>
                  <p className="text-sm text-muted-foreground max-w-md mx-auto">
                    Enter the current statute on the left, then upload or paste the
                    proposed changes on the right. Click "Generate Redline" to see a
                    comparison with additions and deletions highlighted.
                  </p>
                </CardContent>
              </Card>
            )}
          </TabsContent>

          <TabsContent value="result" className="mt-0">
            {comparisonResult && (
              <div className="h-[calc(100vh-16rem)]">
                <RedlineViewer
                  diff={comparisonResult.diff}
                  addedCount={comparisonResult.addedCount}
                  removedCount={comparisonResult.removedCount}
                />
              </div>
            )}
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}
