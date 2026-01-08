import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Search, BookOpen, Loader2, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import type { UscLookupResponse } from "@shared/schema";

interface UscLookupProps {
  onStatuteFound: (text: string, citation: string) => void;
}

export function UscLookup({ onStatuteFound }: UscLookupProps) {
  const { toast } = useToast();
  const [title, setTitle] = useState("");
  const [section, setSection] = useState("");

  const getCornellUrl = () => {
    if (title.trim() && section.trim()) {
      return `https://www.law.cornell.edu/uscode/text/${title.trim()}/${section.trim()}`;
    }
    return "https://www.law.cornell.edu/uscode/text";
  };

  const lookupMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", "/api/uscode/lookup", {
        title,
        section,
      });
      const result: UscLookupResponse = await response.json();
      
      if (!result.success || !result.text) {
        throw new Error(result.error || "Failed to fetch statute");
      }
      
      return result;
    },
    onSuccess: (data) => {
      if (data.text && data.citation) {
        onStatuteFound(data.text, data.citation);
        toast({
          title: "Statute found",
          description: `Loaded ${data.citation}`,
        });
      }
    },
    onError: (error: Error) => {
      toast({
        title: "Lookup failed",
        description: error.message || "Could not find the requested statute",
        variant: "destructive",
      });
    },
  });

  const handleLookup = () => {
    if (!title.trim()) {
      toast({
        title: "Missing title",
        description: "Please enter a U.S. Code title number",
        variant: "destructive",
      });
      return;
    }
    if (!section.trim()) {
      toast({
        title: "Missing section",
        description: "Please enter a section number",
        variant: "destructive",
      });
      return;
    }
    lookupMutation.mutate();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && title.trim() && section.trim()) {
      handleLookup();
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2 text-sm">
        <div className="flex items-center gap-2 text-muted-foreground">
          <BookOpen className="w-4 h-4" />
          <span>Look up U.S. Federal Code</span>
        </div>
        <a 
          href="https://www.law.cornell.edu/uscode/text"
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors"
          data-testid="link-cornell-lii"
        >
          cornell.law.edu
          <ExternalLink className="w-3 h-3" />
        </a>
      </div>
      
      <div className="flex flex-wrap items-end gap-3">
        <div className="space-y-1.5 flex-1 min-w-[80px]">
          <Label htmlFor="usc-title" className="text-xs">
            Title
          </Label>
          <Input
            id="usc-title"
            placeholder="e.g., 42"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onKeyDown={handleKeyDown}
            className="font-mono"
            data-testid="input-usc-title"
          />
        </div>
        
        <div className="space-y-1.5 flex-[2] min-w-[120px]">
          <Label htmlFor="usc-section" className="text-xs">
            Section
          </Label>
          <Input
            id="usc-section"
            placeholder="e.g., 1983"
            value={section}
            onChange={(e) => setSection(e.target.value)}
            onKeyDown={handleKeyDown}
            className="font-mono"
            data-testid="input-usc-section"
          />
        </div>
        
        <Button
          onClick={handleLookup}
          disabled={!title.trim() || !section.trim() || lookupMutation.isPending}
          className="gap-2"
          data-testid="button-usc-lookup"
        >
          {lookupMutation.isPending ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Searching...
            </>
          ) : (
            <>
              <Search className="w-4 h-4" />
              Look Up
            </>
          )}
        </Button>
        
        <Button
          variant="outline"
          asChild
          className="gap-2"
          data-testid="button-open-cornell"
        >
          <a 
            href={getCornellUrl()} 
            target="_blank" 
            rel="noopener noreferrer"
          >
            <ExternalLink className="w-4 h-4" />
            Browse Cornell
          </a>
        </Button>
      </div>
      
      <p className="text-xs text-muted-foreground">
        Enter a title and section to fetch statute text, or click "Browse Cornell" to explore the U.S. Code directly.
      </p>
    </div>
  );
}
