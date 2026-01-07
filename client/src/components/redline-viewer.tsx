import { useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import type { DiffSegment } from "@shared/schema";

interface RedlineViewerProps {
  diff: DiffSegment[];
  addedCount: number;
  removedCount: number;
}

export function RedlineViewer({ diff, addedCount, removedCount }: RedlineViewerProps) {
  const renderedDiff = useMemo(() => {
    if (!diff || diff.length === 0) {
      return <span className="text-muted-foreground">No differences found.</span>;
    }
    return diff.map((segment, index) => {
      if (segment.removed) {
        return (
          <span
            key={index}
            className="bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-300 line-through"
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
            className="bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300 underline underline-offset-2"
            data-testid={`diff-added-${index}`}
          >
            {segment.value}
          </span>
        );
      }
      return (
        <span key={index} data-testid={`diff-unchanged-${index}`}>
          {segment.value}
        </span>
      );
    });
  }, [diff]);

  return (
    <Card className="flex flex-col h-full">
      <CardHeader className="flex flex-row items-center justify-between gap-4 pb-4 border-b">
        <CardTitle className="text-lg font-semibold">Redlined Document</CardTitle>
        <div className="flex items-center gap-2">
          <Badge
            variant="outline"
            className="bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-300 border-green-200 dark:border-green-800"
          >
            +{addedCount} additions
          </Badge>
          <Badge
            variant="outline"
            className="bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-300 border-red-200 dark:border-red-800"
          >
            -{removedCount} deletions
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="flex-1 pt-4 overflow-hidden">
        <div className="mb-4 flex items-center gap-4 text-sm">
          <div className="flex items-center gap-2">
            <span className="w-4 h-4 rounded bg-red-100 dark:bg-red-900/30 border border-red-200 dark:border-red-800" />
            <span className="text-muted-foreground">Deleted text</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-4 h-4 rounded bg-green-100 dark:bg-green-900/30 border border-green-200 dark:border-green-800" />
            <span className="text-muted-foreground">Added text</span>
          </div>
        </div>
        <ScrollArea className="h-[calc(100%-3rem)]">
          <div
            className="font-mono text-sm leading-relaxed whitespace-pre-wrap pr-4"
            data-testid="redline-content"
          >
            {renderedDiff}
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );
}
