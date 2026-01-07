import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";

interface TextInputPanelProps {
  title: string;
  description: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
  badge?: string;
  readOnly?: boolean;
  testId: string;
}

export function TextInputPanel({
  title,
  description,
  placeholder,
  value,
  onChange,
  badge,
  readOnly = false,
  testId,
}: TextInputPanelProps) {
  const wordCount = value.trim() ? value.trim().split(/\s+/).length : 0;
  const charCount = value.length;

  return (
    <Card className="flex flex-col h-full">
      <CardHeader className="pb-3 border-b">
        <div className="flex items-center justify-between gap-2">
          <CardTitle className="text-lg font-semibold">{title}</CardTitle>
          {badge && (
            <Badge variant="secondary" className="text-xs">
              {badge}
            </Badge>
          )}
        </div>
        <CardDescription className="text-sm">{description}</CardDescription>
      </CardHeader>
      <CardContent className="flex-1 pt-4 flex flex-col gap-3">
        <ScrollArea className="flex-1">
          <Textarea
            placeholder={placeholder}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            readOnly={readOnly}
            className="min-h-[300px] h-full resize-none font-mono text-sm leading-relaxed border-0 focus-visible:ring-0 bg-transparent"
            data-testid={testId}
          />
        </ScrollArea>
        <div className="flex items-center justify-end gap-4 text-xs text-muted-foreground border-t pt-3">
          <span>{wordCount.toLocaleString()} words</span>
          <span>{charCount.toLocaleString()} characters</span>
        </div>
      </CardContent>
    </Card>
  );
}
