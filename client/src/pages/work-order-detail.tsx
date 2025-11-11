import { useEffect, useMemo, useState } from "react";
import { useLocation } from "wouter";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/lib/auth-context";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

type WorkOrder = {
  id: number;
  clientId: number;
  businessSchoolName?: string | null;
  contactName?: string | null;
  status: string;
  totalAmount: string;
  createdAt: string;
  poUrl?: string | null;
  paymentMode?: string | null;
  gstPercent?: string | null;
  createdByName?: string | null;
  createdOnDate?: string | null;
  createdOnTime?: string | null;
  proformaUrl?: string | null;
  proformaInvoiceId?: number | null;
};

export default function WorkOrderDetailPage() {
  const { toast } = useToast();
  const { user } = useAuth();
  const [loc] = useLocation();
  const idStr = useMemo(() => loc.split("/").pop() || "", [loc]);
  const workOrderId = Number(idStr);
  const [poUploadedUrl, setPoUploadedUrl] = useState<string | null>(null);
  const [showPoDialog, setShowPoDialog] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [queuedPoFileName, setQueuedPoFileName] = useState<string | null>(null);
  const [paymentMode, setPaymentMode] = useState<string | undefined>(undefined);
  const [gstPercent, setGstPercent] = useState<string>("");
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState("");

  const uploadPo = async (file: File) => {
    const form = new FormData();
    form.append('file', file);
    try {
      const res = await fetch(`/api/work-orders/${workOrderId}/upload-po`, { method: 'POST', body: form });
      if (!res.ok) throw new Error(await res.text());
      const out = await res.json();
      setPoUploadedUrl(out.poUrl || null);
      setQueuedPoFileName(null);
      toast({ title: 'PO uploaded', description: 'Your PO has been uploaded successfully.' });
      setShowPoDialog(false);
    } catch (err: any) {
      toast({ title: 'Upload failed', description: err?.message || 'Please try again', variant: 'destructive' });
    }
  };

  const { data, isLoading, refetch } = useQuery<{ workOrder: WorkOrder; items: any[] }>({
    queryKey: [`/api/work-orders/${workOrderId}`],
    enabled: Number.isFinite(workOrderId),
  });

  const {
    data: invoiceList = [],
    isLoading: invoicesLoading,
    refetch: refetchInvoices,
  } = useQuery<any[]>({
    queryKey: [`/api/invoices/work-order/${workOrderId}`],
    enabled: Number.isFinite(workOrderId),
  });

  const proformaInvoice = useMemo(
    () => (invoiceList || []).find((inv) => inv.invoiceType === "proforma"),
    [invoiceList]
  );

  // Initialize payment mode from server data
  useEffect(() => {
    if (data?.workOrder?.paymentMode && !paymentMode) {
      setPaymentMode(data.workOrder.paymentMode);
    }
    if ((data?.workOrder as any)?.gstPercent != null && gstPercent === "") {
      setGstPercent(String((data?.workOrder as any)?.gstPercent ?? "0"));
    }
  }, [data?.workOrder?.paymentMode]);

  const updateItem = useMutation({
    mutationFn: async ({ itemId, unitPrice }: { itemId: number; unitPrice: number }) => {
      const res = await fetch(`/api/work-orders/${workOrderId}/items/${itemId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ unitPrice }),
      });
      if (!res.ok) throw new Error(await res.text());
      return res.json();
    },
    onSuccess: async () => {
      await refetch();
      toast({ title: "Saved", description: "Item price updated." });
    },
    onError: (e: any) => toast({ title: "Save failed", description: e?.message || "Try again", variant: "destructive" }),
  });

  const quote = useMutation({
    mutationFn: async () => {
      if (!paymentMode) {
        throw new Error("Please select a payment type before quoting");
      }
      const gst = Number(gstPercent);
      if (isNaN(gst) || gst < 0) {
        throw new Error("Please enter a valid GST percentage (0 or more)");
      }
      const updates = (data?.items || []).map((it: any) => {
        const input = document.getElementById(`price-${it.id}`) as HTMLInputElement | null;
        const val = Number(input?.value);
        if (isNaN(val)) return null;
        return { itemId: it.id, unitPrice: val } as { itemId: number; unitPrice: number };
      }).filter(Boolean) as { itemId: number; unitPrice: number }[];

      if (updates.length > 0) {
        await Promise.all(
          updates.map(async (u) => {
            const r = await fetch(`/api/work-orders/${workOrderId}/items/${u.itemId}`, {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ unitPrice: u.unitPrice }),
            });
            if (!r.ok) throw new Error(await r.text());
            return r.json();
          })
        );
      }

      const res = await fetch(`/api/work-orders/${workOrderId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "quoted", paymentMode, gstPercent: gst, quotedById: user?.id }),
      });
      if (!res.ok) throw new Error(await res.text());
      return res.json();
    },
    onSuccess: async () => {
      await refetch();
      toast({ title: "Quote sent", description: "Client will see the updated quote." });
    },
    onError: (e: any) => toast({ title: "Failed to send quote", description: e?.message || "Try again", variant: "destructive" }),
  });

  const acceptQuote = useMutation({
    mutationFn: async () => {
      const res = await fetch(`/api/work-orders/${workOrderId}/accept`, { method: "POST" });
      if (!res.ok) throw new Error(await res.text());
      return res.json();
    },
    onSuccess: async () => {
      await refetch();
      toast({ title: "Quote accepted", description: "Awaiting manager approval of your PO. Release Order will follow." });
    },
    onError: (e: any) => toast({ title: "Failed to accept", description: e?.message || "Try again", variant: "destructive" }),
  });

  const payInvoice = useMutation({
    mutationFn: async (invoiceId: number) => {
      const res = await fetch(`/api/invoices/${invoiceId}/pay`, { method: "POST" });
      if (!res.ok) throw new Error(await res.text());
      return res.json();
    },
    onSuccess: async () => {
      await Promise.all([refetch(), refetchInvoices()]);
      toast({ title: "Payment successful", description: "Payment recorded successfully." });
    },
    onError: (err: any) => {
      toast({ title: "Payment failed", description: err?.message || "Please try again", variant: "destructive" });
    },
  });

  const rejectWo = useMutation({
    mutationFn: async () => {
      const res = await fetch(`/api/work-orders/${workOrderId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "rejected", reason: rejectReason, actorId: user?.id }),
      });
      if (!res.ok) throw new Error(await res.text());
      return res.json();
    },
    onSuccess: async () => {
      await refetch();
      setRejectOpen(false);
      setRejectReason("");
      toast({ title: "Work Order rejected", description: "The client has been notified." });
    },
    onError: (e: any) => toast({ title: "Failed to reject", description: e?.message || "Try again", variant: "destructive" }),
  });

  const items = data?.items || [];
  const wo = data?.workOrder as (WorkOrder | undefined);
  const releaseOrderId = (data as any)?.releaseOrderId || null;
  const releaseOrderStatus = (data as any)?.releaseOrderStatus || null;
  const proformaReady = Boolean(proformaInvoice);

  const PAGE_LABELS: Record<string, string> = {
    main: "Landing page",
    student_home: "Student home page",
    student_login: "Login page",
    aimcat_results_analysis: "AIMCAT results and analysis page",
    chat_pages: "Chat pages",
  };
  const humanize = (s?: string) => (s || "").replace(/[-_]/g, " ").replace(/\b\w/g, (m) => m.toUpperCase());
  const calcLocalTotal = () => {
    const sum = (items || []).reduce((acc: number, it: any) => {
      const input = document.getElementById(`price-${it.id}`) as HTMLInputElement | null;
      const val = Number(input?.value ?? it.unitPrice);
      return acc + (isNaN(val) ? 0 : val);
    }, 0);
    const gst = Number(gstPercent || (wo as any)?.gstPercent || 0);
    const gstAmt = sum * (isNaN(gst) ? 0 : gst) / 100;
    return sum + gstAmt;
  };

  const subtotalAmount = useMemo(
    () => items.reduce((sum: number, it: any) => sum + Number(it?.subtotal ?? it?.unitPrice ?? 0), 0),
    [items]
  );
  const gstPercentValue = (() => {
    const raw = Number((wo as any)?.gstPercent ?? 0);
    return isNaN(raw) ? 0 : raw;
  })();
  const gstAmount = subtotalAmount * gstPercentValue / 100;
  const totalDueAmount = subtotalAmount + gstAmount;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">{wo ? `${wo.businessSchoolName || "Client"}_Work Order` : "Work Order"}</h1>
          {wo && (
            <p className="text-muted-foreground">WO #{wo.id} • {new Date(wo.createdAt).toLocaleString()}</p>
          )}
        </div>
        {wo && (
          <div className="flex items-center gap-2">
            <Badge variant="secondary">{wo.status.replace(/_/g, " ")}</Badge>
            {Number(wo.totalAmount) > 0 || wo.status === 'quoted' ? (
              <span className="font-semibold">₹{Number(wo.totalAmount).toLocaleString()}</span>
            ) : (
              <span className="text-sm text-muted-foreground">Yet to be quoted</span>
            )}
            {wo.createdByName && (
              <span className="text-xs text-muted-foreground ml-2">Created by: {wo.createdByName}</span>
            )}
            {wo.createdOnDate && wo.createdOnTime && (
              <span className="text-xs text-muted-foreground ml-2">on {wo.createdOnDate} {wo.createdOnTime}</span>
            )}
          </div>
        )}
      </div>

      {isLoading ? (
        <div className="grid md:grid-cols-3 gap-6">
          <Skeleton className="h-64" />
          <Skeleton className="h-64 md:col-span-2" />
        </div>
      ) : !wo ? (
        <p className="text-muted-foreground">Work Order not found.</p>
      ) : (
        <div className="grid md:grid-cols-[2fr_1fr] gap-6">
          {/* Left: Items list (read-only details) */}
          <Card>
            <CardHeader>
              <CardTitle>Items</CardTitle>
              <CardDescription>All requested slots and channels</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {items.map((it: any) => {
                if (it.addonType) {
                  const addon = it.addonType === 'email' ? 'Email Campaign' : 'WhatsApp Campaign';
                  return (
                    <div key={it.id} className="flex items-center justify-between border rounded-md p-3 text-sm">
                      <div className="truncate">
                        <div className="font-medium truncate">{addon}</div>
                        <div className="text-muted-foreground">{it.startDate} → {it.endDate}</div>
                      </div>
                      <div className="text-right text-muted-foreground">
                        {((user?.role === 'manager' || user?.role === 'admin')
                          || (['quoted','client_accepted','paid','active'].includes(String(wo.status)) && Number(it.unitPrice) > 0))
                          ? `₹${Number(it.unitPrice).toLocaleString()}`
                          : 'Pending quote'}
                      </div>
                    </div>
                  );
                }

                const section = it.slot
                  ? (it.slot.mediaType === 'website'
                      ? `Website • ${PAGE_LABELS[it.slot.pageType] ?? humanize(it.slot.pageType)}`
                      : humanize(it.slot.mediaType))
                  : `Slot #${it.slotId}`;
                const place = it.slot ? humanize(String(it.slot.position)) : "—";
                const name = it.slot?.dimensions || "—";
                return (
                  <div key={it.id} className="flex items-center justify-between border rounded-md p-3 text-sm">
                    <div className="space-y-0.5 min-w-0">
                      <div className="font-medium truncate">{section}</div>
                      <div className="text-muted-foreground">Place: {place}</div>
                      <div className="text-muted-foreground">Dimensions: {name}</div>
                      <div className="text-muted-foreground">{it.startDate} → {it.endDate}</div>
                    </div>
                    <div className="text-right text-muted-foreground">
                      {((user?.role === 'manager' || user?.role === 'admin')
                        || (['quoted','client_accepted','paid','active'].includes(String(wo.status)) && Number(it.unitPrice) > 0))
                        ? `₹${Number(it.unitPrice).toLocaleString()}`
                        : 'Pending quote'}
                    </div>
                  </div>
                );
              })}
            </CardContent>
          </Card>

          {/* Right: Actions panel (role-based) */}
          {user?.role === 'manager' || user?.role === 'admin' ? (
            <Card>
              <CardHeader>
                <CardTitle>Pricing</CardTitle>
                <CardDescription>Update item prices and send/update quote</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="space-y-1">
                  <div className="text-sm font-medium">Payment Type</div>
                  <Select value={paymentMode} onValueChange={setPaymentMode}>
                    <SelectTrigger className="h-9 w-full">
                      <SelectValue placeholder="Select payment type" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="full">Prepayment</SelectItem>
                      <SelectItem value="pay_later">Postpayment</SelectItem>
                      <SelectItem value="installment">Installments</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <div className="text-sm font-medium">GST (%)</div>
                  <Input
                    value={gstPercent}
                    onChange={(e) => setGstPercent(e.target.value)}
                    placeholder="e.g., 18"
                    className="h-8 w-28"
                  />
                </div>
                {wo?.poUrl && (
                  <div className="flex items-center justify-between rounded-md border p-2 text-sm">
                    <div className="text-muted-foreground">PO</div>
                    <a className="underline" href={`/uploads/${wo.poUrl}`} target="_blank" rel="noreferrer">View PO</a>
                  </div>
                )}
                {items.map((it: any) => {
                  const label = it.addonType
                    ? (it.addonType === 'email' ? 'Email' : 'WhatsApp')
                    : (it.slot
                        ? (it.slot.mediaType === 'website'
                            ? `Website • ${PAGE_LABELS[it.slot.pageType] ?? humanize(it.slot.pageType)} • ${humanize(it.slot.position)}`
                            : `${humanize(it.slot.mediaType)} • ${humanize(it.slot.position)}`)
                        : `Slot #${it.slotId}`);
                  return (
                    <div key={it.id} className="flex items-center justify-between gap-2">
                      <div className="text-sm truncate">{label}</div>
                      <div className="flex items-center gap-2">
                        <Input
                          id={`price-${it.id}`}
                          defaultValue={Number(it.unitPrice).toString()}
                          className="w-28 h-8"
                        />
                      </div>
                    </div>
                  );
                })}

                <div className="flex items-center justify-between pt-2 border-t mt-2">
                  <div className="text-sm text-muted-foreground">Total (incl. GST)</div>
                  <div className="font-semibold">₹{calcLocalTotal().toLocaleString()}</div>
                </div>
                {wo?.poUrl && (
                  <div className="flex justify-end -mt-1">
                    <Button size="sm" variant="secondary" onClick={async () => {
                      try {
                        await fetch(`/api/work-orders/${workOrderId}/approve-po`, {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({ actorId: user?.id }),
                        }).then(r => r.ok ? r.json() : Promise.reject(r));
                        toast({ title: "PO approved", description: "Accounts notified to upload the proforma invoice." });
                      } catch {
                        toast({ title: "Failed", description: "Could not approve PO", variant: "destructive" });
                      }
                    }}>Approve PO</Button>
                  </div>
                )}
                <div className="flex justify-end">
                  <Button size="sm" onClick={() => quote.mutate()} disabled={quote.isPending}>
                    {wo.status === 'quoted' ? 'Update Quote' : 'Send Quote'}
                  </Button>
                </div>
                <div className="flex justify-end">
                  <Button size="sm" variant="destructive" onClick={() => setRejectOpen(true)}>
                    Reject Work Order
                  </Button>
                </div>
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardHeader>
                <CardTitle>Actions</CardTitle>
                <CardDescription>Manage this work order</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {wo?.poUrl && (
                  <div className="flex items-center justify-between rounded-md border p-2 text-sm">
                    <div className="text-muted-foreground">PO</div>
                    <a className="underline" href={`/uploads/${wo.poUrl}`} target="_blank" rel="noreferrer">View PO</a>
                  </div>
                )}
                <div className="flex items-center justify-between">
                  <div className="text-sm text-muted-foreground">Status</div>
                  <div className="text-sm capitalize">{wo.status.replace(/_/g, ' ')}</div>
                </div>
                {wo.paymentMode && (
                  <div className="flex items-center justify-between">
                    <div className="text-sm text-muted-foreground">Payment Type</div>
                    <div className="text-sm">
                      {wo.paymentMode === 'full' ? 'Prepayment' : wo.paymentMode === 'pay_later' ? 'Postpayment' : 'Installments'}
                    </div>
                  </div>
                )}
                <div className="flex items-center justify-between">
                  <div className="text-sm text-muted-foreground">Total</div>
                  {(['quoted','client_accepted','paid','active'].includes(String(wo.status))) && Number(wo.totalAmount) > 0 ? (
                    <div className="font-semibold">₹{Number(wo.totalAmount).toLocaleString()}</div>
                  ) : (
                    <div className="text-sm text-muted-foreground">Pending quote</div>
                  )}
                </div>

                {invoicesLoading ? (
                  <div className="rounded-md border p-3 text-sm text-muted-foreground">
                    Loading invoice details…
                  </div>
                ) : proformaInvoice ? (
                  <div className="space-y-2 border-t pt-3">
                    <div className="text-sm font-medium">Proforma Invoice</div>
                    <div className="space-y-2 rounded-md border p-3 bg-muted/40 text-sm">
                      <div className="flex items-center justify-between">
                        <span>Invoice #</span>
                        <span>{proformaInvoice.id}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span>Status</span>
                        <span className={proformaInvoice.status === 'completed' ? 'text-emerald-600 font-medium' : 'text-orange-600 font-medium'}>
                          {proformaInvoice.status === 'completed' ? 'Paid' : 'Not Paid'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span>Invoice Amount</span>
                        <span>₹{Number(proformaInvoice.amount ?? 0).toLocaleString()}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span>Subtotal</span>
                        <span>₹{subtotalAmount.toLocaleString()}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span>GST ({gstPercentValue}%)</span>
                        <span>₹{gstAmount.toLocaleString()}</span>
                      </div>
                      <div className="flex items-center justify-between font-semibold">
                        <span>Total Due</span>
                        <span>₹{totalDueAmount.toLocaleString()}</span>
                      </div>
                      {proformaInvoice.dueDate && (
                        <div className="flex items-center justify-between">
                          <span>Due Date</span>
                          <span>{new Date(proformaInvoice.dueDate).toLocaleDateString()}</span>
                        </div>
                      )}
                      <div className="flex flex-wrap gap-2 pt-1">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => window.open(`/api/invoices/${proformaInvoice.id}/pdf`, "_blank", "noopener")}
                        >
                          Download PDF
                        </Button>
                        <Button
                          size="sm"
                          onClick={() => payInvoice.mutate(proformaInvoice.id)}
                          disabled={proformaInvoice.status === 'completed' || payInvoice.isPending}
                        >
                          {proformaInvoice.status === 'completed'
                            ? 'Paid'
                            : payInvoice.isPending
                              ? 'Processing…'
                              : 'Pay Now'}
                        </Button>
                      </div>
                    </div>
                    <div className="rounded-md border p-3 text-xs text-muted-foreground bg-muted/20">
                      The amounts above include every slot and add-on in this work order. Download the invoice for a printable copy.
                    </div>
                  </div>
                ) : (
                  <div className="rounded-md border p-3 text-sm text-muted-foreground">
                    Proforma invoice will appear here once the manager approves your PO.
                  </div>
                )}

                {wo.status === 'quoted' && (
                  <>
                    <div className="flex gap-2">
                      <Button size="sm" variant="secondary" className="flex-1" onClick={async () => {
                        try {
                          await fetch(`/api/work-orders/${workOrderId}/negotiate`, { method: 'POST' }).then(r => r.ok ? r.json() : Promise.reject(r));
                          toast({ title: 'Negotiation requested', description: 'Manager has been notified.' });
                        } catch {
                          toast({ title: 'Failed', description: 'Could not send negotiation request', variant: 'destructive' });
                        }
                      }}>Negotiate</Button>
                      <Button size="sm" className="flex-1" onClick={() => setShowPoDialog(true)}>
                        {(poUploadedUrl || wo?.poUrl) ? 'Re-upload PO' : 'Upload PO'}
                      </Button>
                    </div>
                    <Button
                      size="sm"
                      className="w-full"
                      onClick={() => {
                        if (!(poUploadedUrl || wo?.poUrl)) {
                          toast({ title: 'Upload PO required', description: 'Please upload your Purchase Order, then accept the quotation.', variant: 'destructive' });
                          return;
                        }
                        acceptQuote.mutate();
                      }}
                      disabled={acceptQuote.isPending}
                    >
                      {acceptQuote.isPending ? 'Accepting…' : 'Accept Quote'}
                    </Button>
                  </>
                )}

              </CardContent>
            </Card>
          )}
        </div>
      )}
      {/* Upload PO dialog */}
      <Dialog open={showPoDialog} onOpenChange={setShowPoDialog}>
        <DialogContent className="sm:max-w-[440px]">
          <DialogHeader>
            <DialogTitle>Upload Purchase Order</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div
              className={`relative rounded-lg border-2 border-dashed p-6 text-center transition-colors ${isDragging ? 'border-primary bg-primary/5' : 'border-muted-foreground/30 hover:border-primary/60'}`}
              onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                const file = e.dataTransfer.files?.[0];
                if (file) {
                  setQueuedPoFileName(file.name);
                  uploadPo(file);
                }
              }}
            >
              <input
                id="po-file-input"
                type="file"
                accept=".pdf,image/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  setQueuedPoFileName(file.name);
                  uploadPo(file);
                }}
              />
              <label htmlFor="po-file-input" className="cursor-pointer block select-none">
                <div className="text-sm font-medium">Drag & drop your PO here</div>
                <div className="text-xs text-muted-foreground mt-1">PDF or image files are supported</div>
                <div className="inline-block mt-3 px-3 py-1.5 rounded-md border text-sm">Choose file</div>
              </label>
            </div>
            {(queuedPoFileName || poUploadedUrl) && (
              <div className="text-xs text-muted-foreground">
                {queuedPoFileName ? `Selected: ${queuedPoFileName}` : `Uploaded: ${poUploadedUrl}`}
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Reject WO dialog */}
      <Dialog open={rejectOpen} onOpenChange={setRejectOpen}>
        <DialogContent className="sm:max-w-[440px]">
          <DialogHeader>
            <DialogTitle>Reject Work Order</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="text-sm text-muted-foreground">
              Add an optional reason. The client will be notified.
            </div>
            <Textarea value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} placeholder="Reason (optional)" />
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setRejectOpen(false)}>Cancel</Button>
              <Button variant="destructive" onClick={() => rejectWo.mutate()} disabled={rejectWo.isPending}>
                {rejectWo.isPending ? "Rejecting…" : "Reject Work Order"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {wo && user?.role === 'client' && wo.status === 'client_accepted' && proformaReady && (
        <Card>
          <CardHeader>
            <CardTitle>Upload Banners</CardTitle>
            <CardDescription>Upload a banner for each slot, then submit to manager</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {releaseOrderStatus ? (
              <div className="text-xs text-muted-foreground">
                Current release order stage: <span className="font-medium text-foreground">{String(releaseOrderStatus).replace(/_/g, ' ')}</span>
              </div>
            ) : null}
            {items.filter((it: any) => !it.addonType).map((it: any) => (
              <div key={it.id} className="flex items-center justify-between gap-3 border rounded-md p-2">
                <div className="text-sm">
                  {it.slot ? `${it.slot.mediaType} • ${it.slot.pageType} • ${it.slot.position}` : `Slot #${it.slotId}`}
                </div>
                <div className="flex items-center gap-2">
                  {it.bannerUrl ? (
                    <a href={it.bannerUrl} target="_blank" rel="noreferrer" className="text-sm underline">View</a>
                  ) : (
                    <span className="text-xs text-muted-foreground">No banner</span>
                  )}
                  <input
                    type="file"
                    accept="image/*"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      const fd = new FormData();
                      fd.append('file', f);
                      try {
                        const res = await fetch(`/api/work-orders/${workOrderId}/items/${it.id}/upload-banner`, { method: 'POST', body: fd });
                        if (!res.ok) throw new Error(await res.text());
                        await refetch();
                        toast({ title: 'Banner uploaded', description: 'Image saved for this slot.' });
                      } catch (err: any) {
                        toast({ title: 'Upload failed', description: err?.message || 'Please try again', variant: 'destructive' });
                      }
                    }}
                  />
                </div>
              </div>
            ))}
            <div className="flex justify-end">
              <Button size="sm" onClick={async () => {
                try {
                  await fetch(`/api/work-orders/${workOrderId}/submit-banners`, { method: 'POST' }).then(r => r.ok ? r.json() : Promise.reject(r));
                  toast({ title: 'Submitted', description: 'Banners submitted to manager.' });
                } catch {
                  toast({ title: 'Failed', description: 'Could not submit banners', variant: 'destructive' });
                }
              }}>Submit to Manager</Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Release Order card intentionally omitted here; use Release Orders tab instead */}
    </div>
  );
}


