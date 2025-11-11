import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Check } from "lucide-react";
import type { Slot } from "@shared/schema";
import { cn } from "@/lib/utils";

const PAGE_LABELS: Record<string, string> = {
  main: "Landing page",
  student_home: "Student home page",
  student_login: "Login page",
  aimcat_results_analysis: "AIMCAT results and analysis page",
  chat_pages: "Chat pages",
};

interface SlotGridProps {
  slots: Slot[];
  selectedSlots?: number[];
  onSlotSelect?: (slot: Slot) => void;
  onSlotInfo?: (slot: Slot) => void;
  selectable?: boolean;
  mediaType?: "all" | "website" | "mobile" | "email" | "magazine";
}

const getGridColumns = (mediaType: string) => {
  switch (mediaType) {
    case "website":
      // Two cards per row for maximum readability
      return "grid-cols-1 sm:grid-cols-2 lg:grid-cols-2";
    case "mobile":
      return "grid-cols-1 sm:grid-cols-2";
    case "magazine":
      return "grid-cols-1 sm:grid-cols-2";
    case "email":
      return "grid-cols-1 sm:grid-cols-2";
    default:
      return "grid-cols-1 sm:grid-cols-2";
  }
};

export function SlotGrid({ slots, selectedSlots = [], onSlotSelect, onSlotInfo, selectable = false, mediaType = "all" }: SlotGridProps) {
  return (
    <div className={cn("grid gap-5", getGridColumns(mediaType))}>
      {slots.map((slot) => {
        const isSelected = selectedSlots.includes(slot.id);
        const isAvailable = slot.status === "available";
        const isBooked = slot.status === "booked";
        const isPending = slot.status === "pending";
        const readablePosition = String(slot.position).replace(/[-_]/g, " ").replace(/\b\w/g, (m) => m.toUpperCase());
        const readablePage = PAGE_LABELS[slot.pageType] ?? slot.pageType.replace(/_/g, " ");
        
        return (
          <Card
            key={slot.id}
            data-testid={`card-slot-${slot.id}`}
            onClick={() => {
              if (selectable && isAvailable && onSlotSelect) {
                onSlotSelect(slot);
              }
            }}
            className={cn(
              "relative overflow-hidden transition-all duration-200 border rounded-2xl aspect-square p-4 flex flex-col",
              isAvailable && "bg-white dark:bg-card hover:shadow-xl hover:translate-y-[-2px] cursor-pointer",
              isBooked && "bg-[#8E8E93] text-white cursor-not-allowed",
              isPending && "bg-gray-200 text-gray-800 cursor-not-allowed",
              isSelected && "bg-[#7334AE] border-[#7334AE] text-white shadow-lg",
              isPending && "animate-pulse-border",
              !isAvailable && !isBooked && !isPending && "opacity-75"
            )}
          >
            {isBooked && (
              <div 
                className="absolute inset-0 opacity-20 pointer-events-none"
                style={{
                  backgroundImage: `repeating-linear-gradient(
                    45deg,
                    #8E8E93,
                    #8E8E93 10px,
                    transparent 10px,
                    transparent 20px
                  )`
                }}
              />
            )}

            {isSelected && (
              <div className="absolute top-2 right-2 bg-white text-[#7334AE] rounded-full p-1">
                <Check className="h-4 w-4" />
              </div>
            )}

            <CardHeader className="p-0 pb-2 relative">
              <div className="flex items-start gap-3 pr-14">
                <div className="flex-1 min-w-0">
                  <div className={cn("text-[11px] uppercase tracking-wide text-muted-foreground whitespace-nowrap overflow-hidden text-ellipsis", (isSelected || isBooked) && "text-white/70")}>{slot.mediaType} • {readablePage}</div>
                  <CardTitle className={cn("mt-1 text-lg md:text-xl whitespace-nowrap overflow-hidden text-ellipsis", (isSelected || isBooked) && "text-white")}>
                    {readablePosition}
                  </CardTitle>
                </div>
              </div>
              {!isAvailable && (
                <Badge
                  variant={
                    isBooked ? "secondary" :
                    isPending ? "outline" :
                    "destructive"
                  }
                  className={cn(
                    "absolute top-0 right-0 text-[11px] px-2 py-0.5 whitespace-nowrap",
                    isPending && "animate-pulse",
                    isSelected && "bg-white text-[#7334AE]"
                  )}
                >
                  {slot.status}
                </Badge>
              )}
            </CardHeader>

            <CardContent className="p-0 flex-1 flex flex-col justify-between">
              <div className="space-y-2">
                <div className="flex items-center justify-between text-sm gap-3">
                  <span className={cn("text-muted-foreground whitespace-nowrap", (isSelected || isBooked) && "text-white/70")}>Dimensions</span>
                  <span className={cn("font-medium whitespace-nowrap overflow-hidden text-ellipsis text-right", (isSelected || isBooked) && "text-white")}>{slot.dimensions}</span>
                </div>

                {slot.magazinePageNumber && (
                  <div className="flex justify-between text-sm">
                    <span className={cn("text-muted-foreground", (isSelected || isBooked) && "text-white/70")}>Page:</span>
                    <span className={cn("font-medium", (isSelected || isBooked) && "text-white")}>{slot.magazinePageNumber}</span>
                  </div>
                )}

                <div className="flex items-center pt-2 border-t gap-3">
                  <div className="flex-1" />
                  {onSlotInfo && (
                    <Button 
                      onClick={(e) => {
                        e.stopPropagation();
                        onSlotInfo(slot);
                      }} 
                      size="sm"
                      variant="outline"
                      className="shrink-0 whitespace-nowrap"
                      data-testid={`button-info-${slot.id}`}
                    >
                      Info
                    </Button>
                  )}
                  
                  {isBooked && (
                    <Badge variant="secondary">Reserved</Badge>
                  )}
                  
                  {isPending && (
                    <Badge variant="outline" className="border-blue-500 text-blue-500">
                      Processing
                    </Badge>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
