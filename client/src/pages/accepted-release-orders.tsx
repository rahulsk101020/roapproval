import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useLocation } from "wouter";

export default function AcceptedReleaseOrdersPage() {
  const [, navigate] = useLocation();
  const { data = [], isLoading } = useQuery<Array<{ releaseOrder: any; items: any[] }>>({
    queryKey: ["/api/release-orders", { status: "accepted" }],
  });

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold">Accepted Release Orders</h1>
        <p className="text-muted-foreground">Fully approved release orders ready for deployment.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Accepted R.O.</CardTitle>
          <CardDescription>Release orders approved by Manager, VP Sir, and PV Sir.</CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-3">
              {[...Array(5)].map((_, i) => (
                <Skeleton key={i} className="h-16 w-full" />
              ))}
            </div>
          ) : data.length === 0 ? (
            <p className="text-center text-muted-foreground py-8">No accepted release orders yet.</p>
          ) : (
            <div className="space-y-2">
              {data.map(({ releaseOrder, items }) => (
                <Card
                  key={releaseOrder.id}
                  className="hover:shadow-sm transition cursor-pointer"
                  onClick={() => navigate(`/release-orders/${releaseOrder.id}`)}
                >
                  <CardHeader className="flex flex-row items-center justify-between">
                    <div>
                      <CardTitle>RO #{releaseOrder.id} • WO #{releaseOrder.workOrderId}</CardTitle>
                      <CardDescription>
                        {new Date(releaseOrder.issuedAt).toLocaleString()} • {items.length} item{items.length === 1 ? "" : "s"}
                      </CardDescription>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant="default">Accepted</Badge>
                      <Badge variant={releaseOrder.paymentStatus === 'completed' ? 'default' : 'outline'}>
                        {releaseOrder.paymentStatus === 'completed' ? 'Paid' : 'Not Paid'}
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="text-sm text-muted-foreground">Click to view slot details and download banners.</div>
                    <div className="text-xs text-muted-foreground mt-2">
                      Tax Invoice: {releaseOrder.accountsInvoiceUrl ? 'Uploaded' : 'Pending'}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}


