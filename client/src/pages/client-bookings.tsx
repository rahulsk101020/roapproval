import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth-context";
import { useLocation } from "wouter";

const PAGE_LABELS: Record<string, string> = {
  main: "Landing page",
  student_home: "Student home page",
  student_login: "Login page",
  aimcat_results_analysis: "AIMCAT results and analysis page",
  chat_pages: "Chat pages",
};

export default function ClientBookings() {
  const { user } = useAuth();
  const [, navigate] = useLocation();
  const { data, isLoading } = useQuery<{ workOrder: any; items: any[] }[]>({
    queryKey: ["/api/work-orders", { clientId: user?.id }],
    enabled: !!user?.id,
  });

  const sorted = useMemo(
    () => (data || []).slice().sort((a, b) => (new Date(b.workOrder.createdAt).getTime() - new Date(a.workOrder.createdAt).getTime())),
    [data]
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">My Bookings</h1>
        <p className="text-muted-foreground">Track the status of your requests and bookings</p>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {[...Array(3)].map((_, i) => (
            <Skeleton key={i} className="h-24 w-full" />
          ))}
        </div>
      ) : sorted.length === 0 ? (
        <p className="text-muted-foreground">No work orders yet. Select slots (including Email/WhatsApp) and raise a request from the dashboard.</p>
      ) : (
        <div className="space-y-3">
          {sorted.map(({ workOrder, items }) => (
            <Card key={workOrder.id} className="hover:shadow-sm transition cursor-pointer" onClick={() => navigate(`/work-orders/${workOrder.id}`)}>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle>Work Order #{workOrder.id}</CardTitle>
                  <CardDescription>
                    {new Date(workOrder.createdAt).toLocaleString()} • {items.length} item{items.length !== 1 ? "s" : ""}
                  </CardDescription>
                </div>
                <Badge variant={workOrder.status === 'draft' ? 'secondary' : workOrder.status === 'paid' || workOrder.status === 'active' ? 'default' : 'outline'}>
                  {String(workOrder.status).replace(/_/g, " ")}
                </Badge>
              </CardHeader>
              <CardContent>
                <div className="text-sm text-muted-foreground">
                  {workOrder.proformaUrl && workOrder.status === 'client_accepted' ? (
                    <div className="flex items-center justify-between">
                      <span className="text-green-600 font-medium">Banners can now be uploaded</span>
                      <Button size="sm" onClick={(e) => {
                        e.stopPropagation();
                        navigate(`/work-orders/${workOrder.id}`);
                      }}>
                        Upload Banners
                      </Button>
                    </div>
                  ) : (!workOrder.paymentMode || workOrder.status !== 'quoted') && (
                    <span>Click to view details</span>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}


