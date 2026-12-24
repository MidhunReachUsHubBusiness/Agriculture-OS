"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, DollarSign, FileText, Plus, Truck } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiFetch } from "@/lib/utils/api-client";
import {
  formatSalesLabel,
  SALES_PAYMENT_METHODS,
} from "../constants/sales.constants";
import type {
  DeliveryDTO,
  InvoiceDTO,
  PaymentDTO,
  SalesOrderDTO,
  SalesReturnDTO,
} from "../services/sales.service";

export function DeliveriesBillingView({
  initialDeliveries,
  initialInvoices,
  initialPayments,
  initialReturns,
  orders,
  canManage,
}: {
  initialDeliveries: DeliveryDTO[];
  initialInvoices: InvoiceDTO[];
  initialPayments: PaymentDTO[];
  initialReturns: SalesReturnDTO[];
  orders: SalesOrderDTO[];
  canManage: boolean;
}) {
  const router = useRouter();
  const [deliveries, setDeliveries] = useState(initialDeliveries);
  const [invoices, setInvoices] = useState(initialInvoices);
  const [payments, setPayments] = useState(initialPayments);
  const [returns] = useState(initialReturns);

  const [openDel, setOpenDel] = useState(false);
  const [openInv, setOpenInv] = useState(false);
  const [payTarget, setPayTarget] = useState<InvoiceDTO | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [todayStr] = useState(() => new Date().toISOString().slice(0, 10));

  const approvedOrders = orders.filter(
    (o) => o.status === "approved" || o.status === "dispatched"
  );

  const [delForm, setDelForm] = useState({
    deliveryNumber: "",
    salesOrderId: approvedOrders[0]?.id ?? "",
    scheduledDate: todayStr,
    driverName: "",
    vehicleNumber: "",
  });

  const [invForm, setInvForm] = useState({
    invoiceNumber: "",
    salesOrderId: orders[0]?.id ?? "",
  });

  const [payForm, setPayForm] = useState({
    receiptNumber: "",
    amount: "",
    method: "bank_transfer",
    reference: "",
  });

  async function handleScheduleDelivery(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const { data: created } = await apiFetch<DeliveryDTO>(
        "/api/sales/deliveries",
        { method: "POST", body: JSON.stringify(delForm) }
      );
      setDeliveries((prev) => [created, ...prev]);
      setOpenDel(false);
      setDelForm({ ...delForm, deliveryNumber: "" });
      toast.success(`Scheduled delivery ${created.deliveryNumber}`);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Delivery failed");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDeliveryStatus(
    del: DeliveryDTO,
    status: "dispatched" | "delivered"
  ) {
    try {
      const { data: updated } = await apiFetch<DeliveryDTO>(
        `/api/sales/deliveries/${del.id}/status`,
        {
          method: "PATCH",
          body: JSON.stringify({
            status,
            receivedByName: status === "delivered" ? "Customer Receiver" : null,
          }),
        }
      );
      setDeliveries((prev) =>
        prev.map((d) => (d.id === del.id ? updated : d))
      );
      toast.success(
        status === "dispatched"
          ? `Dispatched ${del.deliveryNumber} & deducted warehouse inventory`
          : `Delivery ${del.deliveryNumber} confirmed`
      );
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Status update failed");
    }
  }

  async function handleCreateInvoice(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const { data: created } = await apiFetch<InvoiceDTO>(
        "/api/sales/invoices",
        { method: "POST", body: JSON.stringify(invForm) }
      );
      setInvoices((prev) => [created, ...prev]);
      setOpenInv(false);
      setInvForm({ ...invForm, invoiceNumber: "" });
      toast.success(`Issued invoice ${created.invoiceNumber}`);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Invoice failed");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRecordPayment(e: React.FormEvent) {
    e.preventDefault();
    if (!payTarget) return;
    setSubmitting(true);
    try {
      const { data: created } = await apiFetch<PaymentDTO>(
        "/api/sales/payments",
        {
          method: "POST",
          body: JSON.stringify({
            receiptNumber: payForm.receiptNumber,
            invoiceId: payTarget.id,
            amount: Number(payForm.amount),
            method: payForm.method,
            reference: payForm.reference || null,
          }),
        }
      );
      setPayments((prev) => [created, ...prev]);
      setInvoices((prev) =>
        prev.map((inv) => {
          if (inv.id !== payTarget.id) return inv;
          const paid = Number((inv.paidAmount + created.amount).toFixed(2));
          const due = Math.max(
            0,
            Number((inv.totalAmount - paid - inv.creditedAmount).toFixed(2))
          );
          return {
            ...inv,
            paidAmount: paid,
            balanceDue: due,
            status: due <= 0.01 ? "paid" : "partially_paid",
          };
        })
      );
      setPayTarget(null);
      toast.success(`Recorded payment receipt ${created.receiptNumber}`);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Payment failed");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap justify-end gap-2">
        {canManage && (
          <>
            <Button
              variant="outline"
              size="sm"
              disabled={orders.length === 0}
              onClick={() => setOpenInv(true)}
            >
              <FileText className="size-4" />
              Issue Invoice
            </Button>
            <Button
              size="sm"
              disabled={approvedOrders.length === 0}
              onClick={() => setOpenDel(true)}
            >
              <Plus className="size-4" />
              Schedule Delivery
            </Button>
          </>
        )}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Truck className="size-4 text-primary" />
            Deliveries, Dispatch & Transport
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b bg-muted/40 text-left text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Delivery / Order</th>
                  <th className="px-4 py-3">Customer & Warehouse</th>
                  <th className="px-4 py-3">Driver / Vehicle</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {deliveries.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-6 text-center text-muted-foreground">
                      No deliveries scheduled yet.
                    </td>
                  </tr>
                ) : (
                  deliveries.map((d) => (
                    <tr key={d.id}>
                      <td className="px-4 py-3">
                        <div className="font-medium">{d.deliveryNumber}</div>
                        <div className="text-xs text-muted-foreground">
                          {d.orderNumber}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <div className="font-medium">{d.customerName}</div>
                        <div className="text-muted-foreground">
                          {d.warehouseName}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">
                        {d.driverName ?? "Unassigned"} ·{" "}
                        {d.vehicleNumber ?? "TBD"}
                      </td>
                      <td className="px-4 py-3">
                        <Badge
                          variant={
                            d.status === "delivered" ? "default" : "secondary"
                          }
                        >
                          {formatSalesLabel(d.status)}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right">
                        {canManage && (
                          <div className="flex justify-end gap-1.5">
                            {(d.status === "scheduled" ||
                              d.status === "assigned") && (
                              <Button
                                size="sm"
                                onClick={() =>
                                  handleDeliveryStatus(d, "dispatched")
                                }
                              >
                                <Truck className="size-3.5" />
                                Dispatch (Deduct Stock)
                              </Button>
                            )}
                            {d.status === "dispatched" && (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() =>
                                  handleDeliveryStatus(d, "delivered")
                                }
                              >
                                <CheckCircle2 className="size-3.5" />
                                Confirm Delivery
                              </Button>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Sales Invoices & Receivables</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b bg-muted/40 text-left text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Invoice / Order</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Total</th>
                  <th className="px-4 py-3">Paid / Balance</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {invoices.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-6 text-center text-muted-foreground">
                      No invoices issued yet.
                    </td>
                  </tr>
                ) : (
                  invoices.map((inv) => (
                    <tr key={inv.id}>
                      <td className="px-4 py-3">
                        <div className="font-medium">{inv.invoiceNumber}</div>
                        <div className="text-xs text-muted-foreground">
                          {inv.orderNumber}
                        </div>
                      </td>
                      <td className="px-4 py-3">{inv.customerName}</td>
                      <td className="px-4 py-3 font-medium">
                        ${inv.totalAmount.toLocaleString()}
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <div>Paid: ${inv.paidAmount.toLocaleString()}</div>
                        <div className="font-semibold text-amber-700">
                          Due: ${inv.balanceDue.toLocaleString()}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <Badge
                          variant={inv.status === "paid" ? "default" : "secondary"}
                        >
                          {formatSalesLabel(inv.status)}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right">
                        {canManage && inv.balanceDue > 0.01 && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setPayTarget(inv);
                              setPayForm({
                                receiptNumber: `RCP-${Date.now().toString().slice(-4)}`,
                                amount: String(inv.balanceDue),
                                method: "bank_transfer",
                                reference: "",
                              });
                            }}
                          >
                            <DollarSign className="size-3.5" />
                            Record Payment
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Payment Receipts</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {payments.length === 0 ? (
              <p className="text-muted-foreground">No payment receipts yet.</p>
            ) : (
              payments.map((p) => (
                <div key={p.id} className="flex justify-between border-b pb-2 last:border-0">
                  <div>
                    <div className="font-medium">
                      {p.receiptNumber} · {p.invoiceNumber}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {p.customerName} ({formatSalesLabel(p.method)})
                    </div>
                  </div>
                  <div className="font-semibold text-emerald-700">
                    ${p.amount.toLocaleString()}
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Sales Returns</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {returns.length === 0 ? (
              <p className="text-muted-foreground">No sales returns recorded.</p>
            ) : (
              returns.map((r) => (
                <div key={r.id} className="flex justify-between border-b pb-2 last:border-0">
                  <div>
                    <div className="font-medium">
                      {r.returnNumber} · {r.productName}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {r.customerName} · {r.reason}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-semibold text-destructive">
                      -${r.creditAmount.toLocaleString()}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {r.quantityReturned} returned
                    </div>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      <Dialog open={openDel} onOpenChange={setOpenDel}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Schedule Delivery & Assign Transport</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleScheduleDelivery} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Delivery Number *</Label>
                <Input
                  required
                  placeholder="DEL-2026-01"
                  value={delForm.deliveryNumber}
                  onChange={(e) =>
                    setDelForm({ ...delForm, deliveryNumber: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Approved Sales Order *</Label>
                <select
                  value={delForm.salesOrderId}
                  onChange={(e) =>
                    setDelForm({ ...delForm, salesOrderId: e.target.value })
                  }
                  className="h-9 w-full rounded-md border bg-background px-3 text-sm"
                >
                  {approvedOrders.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.orderNumber} — {o.customerName}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <Label>Driver Name</Label>
                <Input
                  value={delForm.driverName}
                  onChange={(e) =>
                    setDelForm({ ...delForm, driverName: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Vehicle Number</Label>
                <Input
                  placeholder="CA-TRK-882"
                  value={delForm.vehicleNumber}
                  onChange={(e) =>
                    setDelForm({ ...delForm, vehicleNumber: e.target.value })
                  }
                />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpenDel(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                Schedule
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={openInv} onOpenChange={setOpenInv}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Issue Sales Invoice</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateInvoice} className="space-y-3">
            <div className="space-y-1">
              <Label>Invoice Number *</Label>
              <Input
                required
                placeholder="INV-2026-01"
                value={invForm.invoiceNumber}
                onChange={(e) =>
                  setInvForm({ ...invForm, invoiceNumber: e.target.value })
                }
              />
            </div>
            <div className="space-y-1">
              <Label>Sales Order *</Label>
              <select
                value={invForm.salesOrderId}
                onChange={(e) =>
                  setInvForm({ ...invForm, salesOrderId: e.target.value })
                }
                className="h-9 w-full rounded-md border bg-background px-3 text-sm"
              >
                {orders.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.orderNumber} — {o.customerName} (${o.totalAmount})
                  </option>
                ))}
              </select>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpenInv(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                Issue Invoice
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(payTarget)}
        onOpenChange={(open) => {
          if (!open) setPayTarget(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              Record Payment — {payTarget?.invoiceNumber}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleRecordPayment} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Receipt Number *</Label>
                <Input
                  required
                  value={payForm.receiptNumber}
                  onChange={(e) =>
                    setPayForm({ ...payForm, receiptNumber: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Amount (Due: ${payTarget?.balanceDue}) *</Label>
                <Input
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  value={payForm.amount}
                  onChange={(e) =>
                    setPayForm({ ...payForm, amount: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1 sm:col-span-2">
                <Label>Method</Label>
                <select
                  value={payForm.method}
                  onChange={(e) =>
                    setPayForm({ ...payForm, method: e.target.value })
                  }
                  className="h-9 w-full rounded-md border bg-background px-3 text-sm"
                >
                  {SALES_PAYMENT_METHODS.map((m) => (
                    <option key={m} value={m}>
                      {formatSalesLabel(m)}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setPayTarget(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                Record Payment
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
