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

  return (
    <Card className="flex flex-col h-full">
      <CardHeader className="flex flex-row items-center justify-between gap-4 pb-4 border-b">
        <CardTitle className="text-lg font-semibold">Redlined Document</CardTitle>
        <div className="flex items-center gap-2">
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
        <div className="mb-4 flex items-center gap-4 text-sm">
          <div className="flex items-center gap-2">
            <span className="text-red-600 line-through">Deleted text</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-green-600">Added text</span>
          </div>
        </div>
        <ScrollArea className="h-[calc(100%-3rem)]">
          <div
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
