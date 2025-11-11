import { useMemo, useState } from "react";
import { useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/lib/auth-context";

export default function ReleaseOrderDetailPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [loc] = useLocation();
  const idStr = useMemo(() => loc.split("/").pop() || "", [loc]);
  const releaseOrderId = Number(idStr);

  const { data, isLoading, refetch } = useQuery<{ releaseOrder: any; items: any[]; workOrder?: any; client?: any; createdBy?: any }>({
    queryKey: [`/api/release-orders/${releaseOrderId}`],
    enabled: Number.isFinite(releaseOrderId),
  });

  const [approving, setApproving] = useState(false);
  const [uploadingInvoice, setUploadingInvoice] = useState(false);

  const ro = data?.releaseOrder;
  const items = data?.items || [];
  const wo = (data as any)?.workOrder;
  const client = (data as any)?.client;
  const createdBy = (data as any)?.createdBy;

  const PAGE_LABELS: Record<string, string> = {
    main: "Landing page",
    student_home: "Student home page",
    student_login: "Login page",
    aimcat_results_analysis: "AIMCAT results and analysis page",
    chat_pages: "Chat pages",
  };

  const humanize = (s?: string) => (s || "").replace(/[-_]/g, " ").replace(/\b\w/g, (m) => m.toUpperCase());

  const advanceReleaseOrder = async (successMessage: string, failureMessage: string) => {
    if (!Number.isFinite(releaseOrderId)) return;
    setApproving(true);
    try {
      await fetch(`/api/release-orders/${releaseOrderId}/approve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ actorId: user?.id }),
      }).then(r => r.ok ? r.json() : Promise.reject(r));
      await refetch();
      toast({ title: successMessage });
    } catch (err: any) {
      toast({ title: 'Failed', description: failureMessage, variant: 'destructive' });
    } finally {
      setApproving(false);
    }
  };

  const uploadAccountsInvoice = async (file: File) => {
    if (!Number.isFinite(releaseOrderId)) return;
    const form = new FormData();
    form.append('file', file);
    setUploadingInvoice(true);
    try {
      await fetch(`/api/release-orders/${releaseOrderId}/accounts-invoice`, {
        method: 'POST',
        body: form,
      }).then(r => r.ok ? r.json() : Promise.reject(r));
      await refetch();
      toast({ title: 'Tax invoice uploaded' });
    } catch (err: any) {
      const message = typeof err?.text === 'function' ? await err.text() : err?.message;
      toast({ title: 'Upload failed', description: message || 'Please try again', variant: 'destructive' });
    } finally {
      setUploadingInvoice(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">{ro ? `Release Order #${ro.id}` : 'Release Order'}</h1>
          {ro && (
            <p className="text-muted-foreground">WO #{ro.workOrderId} • {new Date(ro.issuedAt).toLocaleString()}</p>
          )}
        </div>
        {ro && (
          <Badge variant={ro.status === 'deployed' ? 'default' : 'secondary'}>
            {String(ro.status).replace(/_/g, ' ')}
          </Badge>
        )}
      </div>

      {isLoading ? (
        <div className="grid md:grid-cols-2 gap-6">
          <Skeleton className="h-64" />
          <Skeleton className="h-64" />
        </div>
      ) : !ro ? (
        <p className="text-muted-foreground">Release Order not found.</p>
      ) : (
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Release Summary</CardTitle>
              <CardDescription>Client and order details</CardDescription>
            </CardHeader>
            <CardContent className="grid md:grid-cols-2 gap-4 text-sm">
              <div className="space-y-1">
                <div className="text-muted-foreground">B-School Name</div>
                <div className="font-medium">{wo?.businessSchoolName || client?.businessSchoolName || client?.name || '—'}</div>
              </div>
              <div className="space-y-1">
                <div className="text-muted-foreground">PO</div>
                {wo?.poUrl ? (
                  <a className="underline" href={`/uploads/${wo.poUrl}`} target="_blank" rel="noreferrer">View PO</a>
                ) : (
                  <div>—</div>
                )}
              </div>
              <div className="space-y-1 md:col-span-2">
                <div className="text-muted-foreground">Address</div>
                <div>{client?.schoolAddress || '—'}</div>
              </div>
              <div className="space-y-1">
                <div className="text-muted-foreground">Payment Type</div>
                <div>{wo?.paymentMode === 'full' ? 'Prepayment' : wo?.paymentMode === 'pay_later' ? 'Postpayment' : wo?.paymentMode === 'installment' ? 'Installments' : '—'}</div>
              </div>
              <div className="space-y-1">
                <div className="text-muted-foreground">Stage</div>
                <div className="font-medium capitalize">{ro ? String(ro.status).replace(/_/g, ' ') : '—'}</div>
              </div>
              <div className="space-y-1">
                <div className="text-muted-foreground">Payment Status</div>
                <div className={ro?.paymentStatus === 'completed' ? 'font-medium text-emerald-600' : 'font-medium text-orange-600'}>
                  {ro?.paymentStatus === 'completed' ? 'Paid' : 'Not Paid'}
                </div>
              </div>
              <div className="space-y-1">
                <div className="text-muted-foreground">Created</div>
                <div>{new Date(ro.issuedAt).toLocaleString()}</div>
              </div>
              <div className="space-y-1">
                <div className="text-muted-foreground">Created By</div>
                <div>{createdBy?.name || '—'}</div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Items</CardTitle>
              <CardDescription>Slot details, period, and banner</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
            {items.filter((it: any) => !it.addonType).map((it: any) => {
              const section = it.slot
                ? (it.slot.mediaType === 'website'
                    ? `Website • ${PAGE_LABELS[it.slot.pageType] ?? humanize(it.slot.pageType)}`
                    : humanize(it.slot.mediaType))
                : `Slot #${it.slotId}`;
              const place = it.slot ? humanize(String(it.slot.position)) : (it.slotId ? `Slot ${it.slotId}` : "—");
              const name = it.slot?.dimensions || "—";
              return (
                <div key={it.id} className="flex items-center justify-between gap-3 border rounded-md p-3 text-sm">
                  <div className="space-y-0.5 min-w-0">
                    <div className="font-medium truncate">{section}</div>
                    <div className="text-muted-foreground">Place: {place}</div>
                    <div className="text-muted-foreground">Dimensions: {name}</div>
                    <div className="text-muted-foreground">{it.startDate} → {it.endDate}</div>
                  </div>
                  <div className="shrink-0">
                    {it.bannerUrl ? (
                      <a href={it.bannerUrl} target="_blank" rel="noreferrer" className="underline">View Banner</a>
                    ) : (
                      <span className="text-xs text-muted-foreground">No banner</span>
                    )}
                  </div>
                </div>
              );
            })}

            <div className="space-y-2 pt-2">
              {(user?.role === 'manager' || user?.role === 'admin') && ro?.status === 'pending_manager_review' && (
                <div className="flex justify-end">
                  <Button
                    size="sm"
                    onClick={() => advanceReleaseOrder('Release Order sent to VP', 'Could not send Release Order to VP')}
                    disabled={approving}
                  >
                    {approving ? 'Approving…' : 'Approve and Send to VP'}
                  </Button>
                </div>
              )}

              {(user?.role === 'vp' || user?.role === 'admin') && ro?.status === 'pending_vp_review' && (
                <div className="flex justify-end">
                  <Button
                    size="sm"
                    onClick={() => advanceReleaseOrder('Release Order sent to PV Sir', 'Could not send Release Order to PV Sir')}
                    disabled={approving}
                  >
                    {approving ? 'Approving…' : 'Approve and Send to PV Sir'}
                  </Button>
                </div>
              )}

              {(user?.role === 'pv_sir' || user?.role === 'admin') && ro?.status === 'pending_pv_review' && (
                <div className="flex justify-end">
                  <Button
                    size="sm"
                    onClick={() => advanceReleaseOrder('Release Order accepted', 'Could not accept Release Order')}
                    disabled={approving}
                  >
                    {approving ? 'Approving…' : 'Approve Release Order'}
                  </Button>
                </div>
              )}

              {ro?.status && !['pending_manager_review', 'pending_vp_review', 'pending_pv_review'].includes(String(ro.status)) && (
                <div className="text-xs text-muted-foreground text-right">
                  Current stage: {String(ro.status).replace(/_/g, ' ')}
                </div>
              )}

              {ro?.status === 'accepted' && (
                <div className="rounded-md border p-3 text-xs text-emerald-600 bg-emerald-50">
                  Release Order accepted by all approvers.
                </div>
              )}
            </div>
            </CardContent>
          </Card>

          {user?.role === 'accounts' && ro?.status === 'accepted' && (
            <Card>
              <CardHeader>
                <CardTitle>Accounts Section</CardTitle>
                <CardDescription>Upload the final tax invoice for this release order</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                {ro.accountsInvoiceUrl ? (
                  <div className="flex items-center justify-between rounded border p-3">
                    <div>
                      <div className="font-medium">Uploaded Tax Invoice</div>
                      <div className="text-xs text-muted-foreground break-all">{ro.accountsInvoiceUrl}</div>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => window.open(`/uploads/${ro.accountsInvoiceUrl}`, "_blank", "noopener")}
                    >
                      View PDF
                    </Button>
                  </div>
                ) : (
                  <div className="text-sm text-muted-foreground">
                    No tax invoice uploaded yet. Please upload the final tax invoice for bookkeeping.
                  </div>
                )}

                <div>
                  <input
                    id="accounts-invoice-upload"
                    type="file"
                    accept="application/pdf"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) uploadAccountsInvoice(file);
                    }}
                  />
                  <label htmlFor="accounts-invoice-upload">
                    <Button size="sm" disabled={uploadingInvoice}>
                      {uploadingInvoice ? "Uploading…" : ro.accountsInvoiceUrl ? "Replace Tax Invoice" : "Upload Tax Invoice"}
                    </Button>
                  </label>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}


