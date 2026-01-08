import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { ChevronRight, ChevronLeft, BookOpen, Loader2, FileText, FolderOpen, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import type { UscTitle, UscTitlesResponse, UscLookupResponse } from "@shared/schema";

interface UscBrowserProps {
  onStatuteFound: (text: string, citation: string) => void;
}

interface BreadcrumbItem {
  label: string;
  path: string | null;
}

interface PathItem {
  label: string;
  href: string;
  type: string;
  path: string;
}

interface PathContentsResponse {
  success: boolean;
  path?: string;
  titleName?: string;
  items?: PathItem[];
  error?: string;
}

export function UscBrowser({ onStatuteFound }: UscBrowserProps) {
  const { toast } = useToast();
  const [currentPath, setCurrentPath] = useState<string | null>(null);
  const [breadcrumbs, setBreadcrumbs] = useState<BreadcrumbItem[]>([{ label: "U.S. Code", path: null }]);

  const titlesQuery = useQuery<UscTitlesResponse>({
    queryKey: ["/api/uscode/titles"],
  });

  const pathContentsQuery = useQuery<PathContentsResponse>({
    queryKey: ["/api/uscode/path", currentPath],
    enabled: !!currentPath,
    queryFn: async () => {
      const response = await fetch(`/api/uscode/path/${currentPath}`);
      return response.json();
    },
  });

  const fetchSectionMutation = useMutation({
    mutationFn: async (sectionPath: string) => {
      const parts = sectionPath.split('/');
      if (parts.length < 2) {
        throw new Error("Invalid section path");
      }
      const title = parts[0];
      const section = parts[parts.length - 1];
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
    setCurrentPath(title.number);
    setBreadcrumbs([
      { label: "U.S. Code", path: null },
      { label: `Title ${title.number}`, path: title.number },
    ]);
  };

  const handleItemClick = (item: PathItem) => {
    const isSection = item.type === "section" || item.path.match(/\/\d+[a-zA-Z\-]*$/);
    
    if (isSection) {
      fetchSectionMutation.mutate(item.path);
    } else {
      setCurrentPath(item.path);
      setBreadcrumbs(prev => [
        ...prev,
        { label: item.label.split(' - ')[0].substring(0, 30), path: item.path },
      ]);
    }
  };

  const handleBreadcrumbClick = (crumb: BreadcrumbItem, index: number) => {
    setCurrentPath(crumb.path);
    setBreadcrumbs(prev => prev.slice(0, index + 1));
  };

  const handleBack = () => {
    if (breadcrumbs.length > 1) {
      const newBreadcrumbs = breadcrumbs.slice(0, -1);
      setBreadcrumbs(newBreadcrumbs);
      setCurrentPath(newBreadcrumbs[newBreadcrumbs.length - 1].path);
    }
  };

  const getItemIcon = (type: string) => {
    switch (type) {
      case "chapter":
      case "subchapter":
      case "part":
        return <FolderOpen className="w-4 h-4 text-muted-foreground flex-shrink-0" />;
      default:
        return <FileText className="w-4 h-4 text-muted-foreground flex-shrink-0" />;
    }
  };

  const isSection = (item: PathItem) => {
    return item.type === "section" || item.path.match(/\/\d+[a-zA-Z\-]*$/);
  };

  if (titlesQuery.isLoading) {
    return (
      <div className="flex items-center justify-center py-8">
        <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
        <span className="ml-2 text-muted-foreground">Loading U.S. Code titles...</span>
      </div>
    );
  }

  if (titlesQuery.isError || (titlesQuery.data && !titlesQuery.data.success)) {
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
  const pathItems = pathContentsQuery.data?.items || [];
  const pathError = pathContentsQuery.data?.success === false ? pathContentsQuery.data.error : null;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1 text-sm overflow-x-auto">
          {breadcrumbs.map((crumb, index) => (
            <span key={index} className="flex items-center gap-1 flex-shrink-0">
              {index > 0 && <ChevronRight className="w-3 h-3 text-muted-foreground" />}
              {index < breadcrumbs.length - 1 ? (
                <button
                  onClick={() => handleBreadcrumbClick(crumb, index)}
                  className="text-primary hover:underline flex items-center gap-1"
                  data-testid={`breadcrumb-${index}`}
                >
                  {index === 0 && <BookOpen className="w-4 h-4" />}
                  {crumb.label}
                </button>
              ) : (
                <span className="font-medium flex items-center gap-1">
                  {index === 0 && <BookOpen className="w-4 h-4" />}
                  {crumb.label}
                </span>
              )}
            </span>
          ))}
        </div>
        <a
          href={currentPath 
            ? `https://www.law.cornell.edu/uscode/text/${currentPath}` 
            : "https://www.law.cornell.edu/uscode/text"}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors flex-shrink-0"
          data-testid="link-cornell-browser"
        >
          cornell.law.edu
          <ExternalLink className="w-3 h-3" />
        </a>
      </div>

      <ScrollArea className="h-[280px] border rounded-md">
        {!currentPath ? (
          <div className="p-2">
            {titles.map((title) => (
              <button
                key={title.number}
                onClick={() => handleTitleClick(title)}
                className="w-full text-left px-3 py-2 text-sm hover-elevate active-elevate-2 rounded-md flex items-center gap-2"
                data-testid={`button-title-${title.number}`}
              >
                <FolderOpen className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                <span className="truncate">
                  <span className="font-medium">Title {title.number}</span>
                  <span className="text-muted-foreground"> - {title.name}</span>
                </span>
              </button>
            ))}
          </div>
        ) : (
          <div className="p-2">
            {pathContentsQuery.isLoading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
                <span className="ml-2 text-sm text-muted-foreground">Loading contents...</span>
              </div>
            ) : pathContentsQuery.isError || pathError ? (
              <div className="text-center py-8 text-muted-foreground">
                <p className="text-sm">{pathError || "Failed to load contents."}</p>
                <Button variant="outline" size="sm" className="mt-2" onClick={() => pathContentsQuery.refetch()}>
                  Retry
                </Button>
              </div>
            ) : (
              <>
                <button
                  onClick={handleBack}
                  className="w-full text-left px-3 py-2 text-sm hover-elevate active-elevate-2 rounded-md flex items-center gap-2 mb-1"
                  data-testid="button-back"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>Back</span>
                </button>
                <div className="border-t my-2" />
                {pathItems.length > 0 ? (
                  pathItems.map((item, index) => (
                    <button
                      key={`${item.path}-${index}`}
                      onClick={() => handleItemClick(item)}
                      disabled={fetchSectionMutation.isPending}
                      className="w-full text-left px-3 py-2 text-sm hover-elevate active-elevate-2 rounded-md flex items-center gap-2 disabled:opacity-50"
                      data-testid={`button-item-${index}`}
                    >
                      {getItemIcon(item.type)}
                      <span className="truncate flex-1">{item.label}</span>
                      {!isSection(item) && (
                        <ChevronRight className="w-3 h-3 text-muted-foreground flex-shrink-0" />
                      )}
                    </button>
                  ))
                ) : (
                  <p className="text-sm text-muted-foreground text-center py-4">
                    No items found at this level.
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
