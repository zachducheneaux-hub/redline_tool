import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { ChevronRight, ChevronLeft, BookOpen, Loader2, FileText, FolderOpen, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import type { UscTitle, UscTitlesResponse, UscTitleContentsResponse, UscLookupResponse } from "@shared/schema";

interface UscBrowserProps {
  onStatuteFound: (text: string, citation: string) => void;
}

interface BreadcrumbItem {
  label: string;
  titleNumber?: string;
  href?: string;
}

export function UscBrowser({ onStatuteFound }: UscBrowserProps) {
  const { toast } = useToast();
  const [selectedTitle, setSelectedTitle] = useState<UscTitle | null>(null);
  const [breadcrumbs, setBreadcrumbs] = useState<BreadcrumbItem[]>([{ label: "U.S. Code" }]);

  const titlesQuery = useQuery<UscTitlesResponse>({
    queryKey: ["/api/uscode/titles"],
  });

  const titleContentsQuery = useQuery<UscTitleContentsResponse>({
    queryKey: ["/api/uscode/title", selectedTitle?.number],
    enabled: !!selectedTitle,
  });

  const fetchSectionMutation = useMutation({
    mutationFn: async (sectionPath: string) => {
      const match = sectionPath.match(/\/uscode\/text\/(\d+[a-zA-Z]?)\/(\d+[a-zA-Z\-]*)/);
      if (!match) {
        throw new Error("Invalid section path");
      }
      const [, title, section] = match;
      const response = await apiRequest("POST", "/api/uscode/lookup", { title, section });
      const result: UscLookupResponse = await response.json();
      if (!result.success || !result.text) {
        throw new Error(result.error || "Failed to fetch section");
      }
      return result;
    },
    onSuccess: (data) => {
      if (data.text && data.citation) {
        onStatuteFound(data.text, data.citation);
        toast({
          title: "Section loaded",
          description: `Loaded ${data.citation}`,
        });
      }
    },
    onError: (error: Error) => {
      toast({
        title: "Failed to load section",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const handleTitleClick = (title: UscTitle) => {
    setSelectedTitle(title);
    setBreadcrumbs([
      { label: "U.S. Code" },
      { label: `Title ${title.number}`, titleNumber: title.number },
    ]);
  };

  const handleBackToTitles = () => {
    setSelectedTitle(null);
    setBreadcrumbs([{ label: "U.S. Code" }]);
  };

  const handleItemClick = (item: { label: string; href: string; type: string }) => {
    if (item.type === "section" || item.href.match(/\/\d+[a-zA-Z\-]*$/)) {
      fetchSectionMutation.mutate(item.href);
    } else {
      window.open(item.href, "_blank", "noopener,noreferrer");
    }
  };

  const getItemIcon = (type: string) => {
    switch (type) {
      case "chapter":
      case "subchapter":
      case "part":
        return <FolderOpen className="w-4 h-4 text-muted-foreground" />;
      default:
        return <FileText className="w-4 h-4 text-muted-foreground" />;
    }
  };

  if (titlesQuery.isLoading) {
    return (
      <div className="flex items-center justify-center py-8">
        <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
        <span className="ml-2 text-muted-foreground">Loading U.S. Code titles...</span>
      </div>
    );
  }

  if (titlesQuery.isError) {
    return (
      <div className="text-center py-8 text-muted-foreground">
        <p>Failed to load U.S. Code titles.</p>
        <Button variant="outline" size="sm" className="mt-2" onClick={() => titlesQuery.refetch()}>
          Retry
        </Button>
      </div>
    );
  }

  const titles = titlesQuery.data?.titles || [];

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm">
          {breadcrumbs.map((crumb, index) => (
            <span key={index} className="flex items-center gap-1">
              {index > 0 && <ChevronRight className="w-3 h-3 text-muted-foreground" />}
              {index === 0 && selectedTitle ? (
                <button
                  onClick={handleBackToTitles}
                  className="text-primary hover:underline flex items-center gap-1"
                  data-testid="button-back-to-titles"
                >
                  <BookOpen className="w-4 h-4" />
                  {crumb.label}
                </button>
              ) : (
                <span className={index === breadcrumbs.length - 1 ? "font-medium" : "text-muted-foreground"}>
                  {index === 0 && <BookOpen className="w-4 h-4 inline mr-1" />}
                  {crumb.label}
                </span>
              )}
            </span>
          ))}
        </div>
        <a
          href="https://www.law.cornell.edu/uscode/text"
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors"
          data-testid="link-cornell-browser"
        >
          cornell.law.edu
          <ExternalLink className="w-3 h-3" />
        </a>
      </div>

      <ScrollArea className="h-[280px] border rounded-md">
        {!selectedTitle ? (
          <div className="p-2">
            {titles.map((title) => (
              <button
                key={title.number}
                onClick={() => handleTitleClick(title)}
                className="w-full text-left px-3 py-2 text-sm hover-elevate active-elevate-2 rounded-md flex items-center gap-2"
                data-testid={`button-title-${title.number}`}
              >
                <FolderOpen className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                <span>
                  <span className="font-medium">Title {title.number}</span>
                  <span className="text-muted-foreground"> - {title.name}</span>
                </span>
              </button>
            ))}
          </div>
        ) : (
          <div className="p-2">
            {titleContentsQuery.isLoading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
                <span className="ml-2 text-sm text-muted-foreground">Loading title contents...</span>
              </div>
            ) : titleContentsQuery.isError ? (
              <div className="text-center py-8 text-muted-foreground">
                <p className="text-sm">Failed to load title contents.</p>
                <Button variant="outline" size="sm" className="mt-2" onClick={() => titleContentsQuery.refetch()}>
                  Retry
                </Button>
              </div>
            ) : (
              <>
                <button
                  onClick={handleBackToTitles}
                  className="w-full text-left px-3 py-2 text-sm hover-elevate active-elevate-2 rounded-md flex items-center gap-2 mb-1"
                  data-testid="button-back"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>Back to all titles</span>
                </button>
                <div className="border-t my-2" />
                {(titleContentsQuery.data?.items || []).map((item, index) => (
                  <button
                    key={`${item.href}-${index}`}
                    onClick={() => handleItemClick(item)}
                    disabled={fetchSectionMutation.isPending}
                    className="w-full text-left px-3 py-2 text-sm hover-elevate active-elevate-2 rounded-md flex items-center gap-2 disabled:opacity-50"
                    data-testid={`button-item-${index}`}
                  >
                    {getItemIcon(item.type)}
                    <span className="truncate">{item.label}</span>
                    {item.type !== "section" && !item.href.match(/\/\d+[a-zA-Z\-]*$/) && (
                      <ExternalLink className="w-3 h-3 text-muted-foreground ml-auto flex-shrink-0" />
                    )}
                  </button>
                ))}
                {(titleContentsQuery.data?.items || []).length === 0 && (
                  <p className="text-sm text-muted-foreground text-center py-4">
                    No sections found. Try browsing on Cornell directly.
                  </p>
                )}
              </>
            )}
          </div>
        )}
      </ScrollArea>

      {fetchSectionMutation.isPending && (
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span>Loading section text...</span>
        </div>
      )}
    </div>
  );
}
