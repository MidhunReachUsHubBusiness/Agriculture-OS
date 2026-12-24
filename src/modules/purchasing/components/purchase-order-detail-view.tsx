"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Ban,
  CheckCircle2,
  CreditCard,
  FileText,
  PackageCheck,
  RotateCcw,
} from "lucide-react";
import { toast } from "sonner";
import { FormFieldWrapper } from "@/components/shared/form-field";
import { FormModal } from "@/components/shared/form-modal";
import { StatCard } from "@/components/shared/stat-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { apiFetch } from "@/lib/utils/api-client";
import {
  PAYMENT_METHODS,
  formatInventoryLabel,
} from "@/modules/inventory/constants/inventory.constants";
import type {
  GoodsReceiptDTO,
  PurchaseOrderDTO,
} from "../services/purchasing.service";

export function PurchaseOrderDetailView({
  order,
  receipts,
  canManage,
}: {
  order: PurchaseOrderDTO;
  receipts: GoodsReceiptDTO[];
  canManage: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  // Goods receipt modal state
  const [receiveOpen, setReceiveOpen] = useState(false);
  const [receiptNumber, setReceiptNumber] = useState(() => {
    const suffix = Date.now().toString(36).toUpperCase().slice(-4);
    return `GRN-${order.orderNumber}-${suffix}`;
  });
  const [deliveryNoteNumber, setDeliveryNoteNumber] = useState("");
  const [receivedDate, setReceivedDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [grnRows, setGrnRows] = useState(() =>
    order.items
      .filter((l) => l.remainingQuantity > 0)
      .map((l) => ({
        purchaseOrderItemId: l.id,
        itemName: l.itemNameSnapshot,
        remaining: l.remainingQuantity,
        qty: String(l.remainingQuantity),
        batchNumber: `LOT-${l.skuSnapshot}-${new Date().getFullYear()}`,
        expiryDate: "",
        unitCost: String(l.unitPrice),
      }))
  );

  // Invoice modal
  const [invOpen, setInvOpen] = useState(false);
  const [invNumber, setInvNumber] = useState("");
  const [invDate, setInvDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [invAmount, setInvAmount] = useState(String(order.totalAmount));
  const [invNotes, setInvNotes] = useState("");

  // Payment modal
  const [payOpen, setPayOpen] = useState(false);
  const [payRef, setPayRef] = useState("");
  const [payDate, setPayDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [payAmount, setPayAmount] = useState(
    String(Math.max(0, order.invoicedAmount - order.paidAmount))
  );
  const [payMethod, setPayMethod] = useState("bank_transfer");

  // Return modal
  const [retOpen, setRetOpen] = useState(false);
  const [retNum, setRetNum] = useState(() => `RET-${order.orderNumber}`);
  const [retLineId, setRetLineId] = useState(
    order.items.find((i) => i.receivedQuantity > i.returnedQuantity)?.id ?? ""
  );
  const [retQty, setRetQty] = useState("1");
  const [retRefund, setRetRefund] = useState("0");
  const [retReason, setRetReason] = useState("");

  async function handleApprove() {
    setBusy(true);
    try {
      await apiFetch(`/api/purchasing/orders/${order.id}/approve`, {
        method: "POST",
      });
      toast.success("Purchase order approved & issued");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to approve");
    } finally {
      setBusy(false);
    }
  }

  async function handleCancel() {
    setBusy(true);
    try {
      await apiFetch(`/api/purchasing/orders/${order.id}/cancel`, {
        method: "POST",
      });
      toast.success("Purchase order cancelled");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Cannot cancel order");
    } finally {
      setBusy(false);
    }
  }

  async function handlePostReceipt() {
    const activeLines = grnRows.filter((r) => Number(r.qty) > 0);
    if (activeLines.length === 0) {
      toast.error("Specify positive received quantity for at least one line");
      return;
    }

    setBusy(true);
    try {
      await apiFetch("/api/purchasing/receipts", {
        method: "POST",
        body: JSON.stringify({
          receiptNumber,
          purchaseOrderId: order.id,
          receivedDate,
          deliveryNoteNumber: deliveryNoteNumber || null,
          items: activeLines.map((l) => ({
            purchaseOrderItemId: l.purchaseOrderItemId,
            quantityReceived: Number(l.qty),
            batchNumber: l.batchNumber,
            expiryDate: l.expiryDate || null,
            unitCost: Number(l.unitCost),
          })),
        }),
      });
      toast.success("Goods receipt posted and inventory batches updated");
      setReceiveOpen(false);
      router.refresh();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to post goods receipt"
      );
    } finally {
      setBusy(false);
    }
  }

  async function handlePostInvoice() {
    setBusy(true);
    try {
      await apiFetch(`/api/purchasing/orders/${order.id}/invoices`, {
        method: "POST",
        body: JSON.stringify({
          invoiceNumber: invNumber,
          invoiceDate: invDate,
          amount: Number(invAmount),
          notes: invNotes || null,
        }),
      });
      toast.success("Supplier invoice recorded");
      setInvOpen(false);
      router.refresh();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to record invoice"
      );
    } finally {
      setBusy(false);
    }
  }

  async function handlePostPayment() {
    setBusy(true);
    try {
      await apiFetch(`/api/purchasing/orders/${order.id}/payments`, {
        method: "POST",
        body: JSON.stringify({
          paymentReference: payRef,
          paymentDate: payDate,
          amount: Number(payAmount),
          method: payMethod,
        }),
      });
      toast.success("Supplier payment recorded");
      setPayOpen(false);
      router.refresh();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to record payment"
      );
    } finally {
      setBusy(false);
    }
  }

  async function handlePostReturn() {
    setBusy(true);
    try {
      await apiFetch(`/api/purchasing/orders/${order.id}/returns`, {
        method: "POST",
        body: JSON.stringify({
          returnNumber: retNum,
          purchaseOrderItemId: retLineId,
          quantity: Number(retQty),
          refundAmount: Number(retRefund) || 0,
          reason: retReason,
        }),
      });
      toast.success("Purchase return posted & inventory deducted");
      setRetOpen(false);
      router.refresh();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to record return"
      );
    } finally {
      setBusy(false);
    }
  }

  const canApprove =
    canManage &&
    (order.status === "draft" ||
      order.status === "requisition_pending" ||
      order.status === "approved");
  const canReceive =
    canManage &&
    (order.status === "ordered" ||
      order.status === "approved" ||
      order.status === "partially_received") &&
    order.items.some((i) => i.remainingQuantity > 0);
  const canReturn =
    canManage &&
    order.items.some((i) => i.receivedQuantity > i.returnedQuantity);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="outline" className="capitalize">
            {formatInventoryLabel(order.documentType)}
          </Badge>
          <Badge
            variant={
              order.status === "received"
                ? "default"
                : order.status === "cancelled"
                  ? "destructive"
                  : "secondary"
            }
            className="capitalize"
          >
            {formatInventoryLabel(order.status)}
          </Badge>
          <Badge variant="outline" className="capitalize">
            Billing: {formatInventoryLabel(order.invoiceStatus)}
          </Badge>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canApprove && (
            <Button size="sm" disabled={busy} onClick={handleApprove}>
              <CheckCircle2 className="size-4" />
              Approve & Place Order
            </Button>
          )}
          {canReceive && (
            <Button size="sm" onClick={() => setReceiveOpen(true)}>
              <PackageCheck className="size-4" />
              Receive Goods (GRN)
            </Button>
          )}
          {canManage && order.status !== "cancelled" && (
            <>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setInvOpen(true)}
              >
                <FileText className="size-4" />
                Record Invoice
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setPayOpen(true)}
              >
                <CreditCard className="size-4" />
                Pay Supplier
              </Button>
            </>
          )}
          {canReturn && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => setRetOpen(true)}
            >
              <RotateCcw className="size-4" />
              Purchase Return
            </Button>
          )}
          {canManage &&
            order.status !== "partially_received" &&
            order.status !== "received" &&
            order.status !== "cancelled" && (
              <Button
                size="sm"
                variant="destructive"
                disabled={busy}
                onClick={handleCancel}
              >
                <Ban className="size-4" />
                Cancel
              </Button>
            )}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Order Total"
          value={`$${order.totalAmount.toLocaleString()}`}
          subtitle={`Subtotal $${order.subtotalAmount} + Tax $${order.taxAmount}`}
        />
        <StatCard
          title="Supplier & Warehouse"
          value={order.supplierName}
          subtitle={`Receiving Warehouse: ${order.warehouseName}`}
        />
        <StatCard
          title="Invoiced vs. Paid"
          value={`$${order.paidAmount.toLocaleString()}`}
          subtitle={`Invoiced: $${order.invoicedAmount.toLocaleString()}`}
        />
        <StatCard
          title="Goods Receipts & Returns"
          value={`${receipts.length} GRN(s)`}
          subtitle={`Returned Value: $${order.returnedAmount.toLocaleString()}`}
        />
      </div>

      <Tabs defaultValue="lines" className="space-y-4">
        <TabsList>
          <TabsTrigger value="lines">
            Order Lines ({order.items.length})
          </TabsTrigger>
          <TabsTrigger value="receipts">
            Goods Receipts ({receipts.length})
          </TabsTrigger>
          <TabsTrigger value="billing">
            Invoices & Payments ({order.supplierInvoices.length + order.payments.length})
          </TabsTrigger>
          <TabsTrigger value="returns">
            Returns ({order.returns.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="lines">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Ordered Items & Fulfillment</CardTitle>
              <CardDescription>
                Requested by {order.requestedByName}
                {order.approvedByName
                  ? ` · Approved by ${order.approvedByName}`
                  : ""}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-left text-xs uppercase text-muted-foreground">
                      <th className="py-2 pr-4">Item / SKU</th>
                      <th className="py-2 pr-4">Ordered</th>
                      <th className="py-2 pr-4">Received</th>
                      <th className="py-2 pr-4">Returned</th>
                      <th className="py-2 pr-4">Remaining</th>
                      <th className="py-2 pr-4">Unit Price</th>
                      <th className="py-2">Line Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {order.items.map((l) => (
                      <tr key={l.id} className="border-b last:border-0">
                        <td className="py-2.5 pr-4">
                          <Link
                            href={`/inventory/items/${l.itemId}`}
                            className="font-medium text-primary hover:underline"
                          >
                            {l.itemNameSnapshot}
                          </Link>
                          <p className="font-mono text-xs text-muted-foreground">
                            {l.skuSnapshot}
                          </p>
                        </td>
                        <td className="py-2.5 pr-4">
                          {l.orderedQuantity} {l.unitSnapshot}
                        </td>
                        <td className="py-2.5 pr-4 text-primary font-medium">
                          {l.receivedQuantity} {l.unitSnapshot}
                        </td>
                        <td className="py-2.5 pr-4 text-muted-foreground">
                          {l.returnedQuantity} {l.unitSnapshot}
                        </td>
                        <td className="py-2.5 pr-4 font-semibold">
                          {l.remainingQuantity} {l.unitSnapshot}
                        </td>
                        <td className="py-2.5 pr-4">${l.unitPrice.toFixed(2)}</td>
                        <td className="py-2.5 font-medium">
                          ${l.lineTotal.toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="receipts">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Posted Goods Receipts</CardTitle>
            </CardHeader>
            <CardContent>
              {receipts.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No goods received yet against this order.
                </p>
              ) : (
                <div className="space-y-3">
                  {receipts.map((g) => (
                    <div key={g.id} className="rounded-lg border p-3 text-sm space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="font-mono font-semibold">
                          {g.receiptNumber}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {g.receivedDate.slice(0, 10)} · By {g.receivedByName} · $
                          {g.totalReceivedValue.toLocaleString()}
                        </span>
                      </div>
                      <ul className="text-xs text-muted-foreground space-y-0.5">
                        {g.items.map((gi, idx) => (
                          <li key={idx}>
                            {gi.itemNameSnapshot}: {gi.quantityReceived} units · Batch{" "}
                            <span className="font-mono">{gi.batchNumber}</span>
                            {gi.expiryDate
                              ? ` · Exp ${gi.expiryDate.slice(0, 10)}`
                              : ""}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="billing" className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Supplier Invoices</CardTitle>
            </CardHeader>
            <CardContent>
              {order.supplierInvoices.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No invoices recorded.
                </p>
              ) : (
                <div className="divide-y text-sm">
                  {order.supplierInvoices.map((inv) => (
                    <div key={inv.id} className="py-2 flex justify-between">
                      <div>
                        <p className="font-medium">{inv.invoiceNumber}</p>
                        <p className="text-xs text-muted-foreground">
                          {inv.invoiceDate.slice(0, 10)} · By{" "}
                          {inv.recordedByName}
                        </p>
                      </div>
                      <span className="font-semibold">
                        ${inv.amount.toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Payments Made</CardTitle>
            </CardHeader>
            <CardContent>
              {order.payments.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No payments recorded.
                </p>
              ) : (
                <div className="divide-y text-sm">
                  {order.payments.map((p) => (
                    <div key={p.id} className="py-2 flex justify-between">
                      <div>
                        <p className="font-medium">{p.paymentReference}</p>
                        <p className="text-xs text-muted-foreground">
                          {p.paymentDate.slice(0, 10)} ·{" "}
                          {formatInventoryLabel(p.method)}
                        </p>
                      </div>
                      <span className="font-semibold text-primary">
                        ${p.amount.toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="returns">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Purchase Returns</CardTitle>
            </CardHeader>
            <CardContent>
              {order.returns.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No purchase returns recorded.
                </p>
              ) : (
                <div className="divide-y text-sm">
                  {order.returns.map((r) => (
                    <div key={r.id} className="py-2 flex justify-between">
                      <div>
                        <p className="font-mono font-medium">{r.returnNumber}</p>
                        <p className="text-xs text-muted-foreground">
                          Qty: {r.quantity} · {r.reason} · {r.returnedAt.slice(0, 10)}
                        </p>
                      </div>
                      <span className="font-semibold">
                        Credit ${r.refundAmount.toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <FormModal
        open={receiveOpen}
        onOpenChange={setReceiveOpen}
        title={`Post Goods Receipt — ${order.orderNumber}`}
        description={`Stock will be received atomically into ${order.warehouseName}.`}
        size="xl"
      >
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <FormFieldWrapper id="grn-num" label="Receipt #" required>
              <Input
                id="grn-num"
                value={receiptNumber}
                onChange={(e) => setReceiptNumber(e.target.value)}
              />
            </FormFieldWrapper>
            <FormFieldWrapper id="grn-date" label="Received Date" required>
              <Input
                id="grn-date"
                type="date"
                value={receivedDate}
                onChange={(e) => setReceivedDate(e.target.value)}
              />
            </FormFieldWrapper>
            <FormFieldWrapper id="grn-dn" label="Delivery Note #">
              <Input
                id="grn-dn"
                value={deliveryNoteNumber}
                onChange={(e) => setDeliveryNoteNumber(e.target.value)}
              />
            </FormFieldWrapper>
          </div>

          <div className="space-y-2">
            {grnRows.map((row, idx) => (
              <div
                key={row.purchaseOrderItemId}
                className="grid gap-2 sm:grid-cols-4 items-end rounded-md border p-2.5 bg-muted/20"
              >
                <div>
                  <p className="text-xs font-semibold">{row.itemName}</p>
                  <p className="text-[11px] text-muted-foreground">
                    Remaining: {row.remaining}
                  </p>
                </div>
                <FormFieldWrapper id={`grn-qty-${idx}`} label="Receive Qty">
                  <Input
                    id={`grn-qty-${idx}`}
                    type="number"
                    step="0.01"
                    min="0"
                    max={row.remaining}
                    value={row.qty}
                    onChange={(e) =>
                      setGrnRows((prev) =>
                        prev.map((r, i) =>
                          i === idx ? { ...r, qty: e.target.value } : r
                        )
                      )
                    }
                  />
                </FormFieldWrapper>
                <FormFieldWrapper id={`grn-batch-${idx}`} label="Batch #">
                  <Input
                    id={`grn-batch-${idx}`}
                    value={row.batchNumber}
                    onChange={(e) =>
                      setGrnRows((prev) =>
                        prev.map((r, i) =>
                          i === idx ? { ...r, batchNumber: e.target.value } : r
                        )
                      )
                    }
                  />
                </FormFieldWrapper>
                <FormFieldWrapper id={`grn-exp-${idx}`} label="Expiry Date">
                  <Input
                    id={`grn-exp-${idx}`}
                    type="date"
                    value={row.expiryDate}
                    onChange={(e) =>
                      setGrnRows((prev) =>
                        prev.map((r, i) =>
                          i === idx ? { ...r, expiryDate: e.target.value } : r
                        )
                      )
                    }
                  />
                </FormFieldWrapper>
              </div>
            ))}
          </div>

          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setReceiveOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handlePostReceipt} disabled={busy}>
              {busy ? "Posting..." : "Post Goods Receipt"}
            </Button>
          </div>
        </div>
      </FormModal>

      <FormModal
        open={invOpen}
        onOpenChange={setInvOpen}
        title="Record Supplier Invoice"
        size="md"
      >
        <div className="space-y-4">
          <FormFieldWrapper id="inv-num" label="Invoice Number" required>
            <Input
              id="inv-num"
              value={invNumber}
              onChange={(e) => setInvNumber(e.target.value)}
            />
          </FormFieldWrapper>
          <div className="grid gap-3 sm:grid-cols-2">
            <FormFieldWrapper id="inv-date" label="Invoice Date" required>
              <Input
                id="inv-date"
                type="date"
                value={invDate}
                onChange={(e) => setInvDate(e.target.value)}
              />
            </FormFieldWrapper>
            <FormFieldWrapper id="inv-amt" label="Amount" required>
              <Input
                id="inv-amt"
                type="number"
                step="0.01"
                value={invAmount}
                onChange={(e) => setInvAmount(e.target.value)}
              />
            </FormFieldWrapper>
          </div>
          <FormFieldWrapper id="inv-notes" label="Notes">
            <Textarea
              id="inv-notes"
              rows={2}
              value={invNotes}
              onChange={(e) => setInvNotes(e.target.value)}
            />
          </FormFieldWrapper>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setInvOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handlePostInvoice} disabled={busy}>
              Save Invoice
            </Button>
          </div>
        </div>
      </FormModal>

      <FormModal
        open={payOpen}
        onOpenChange={setPayOpen}
        title="Record Supplier Payment"
        size="md"
      >
        <div className="space-y-4">
          <FormFieldWrapper id="pay-ref" label="Payment Reference" required>
            <Input
              id="pay-ref"
              value={payRef}
              onChange={(e) => setPayRef(e.target.value)}
              placeholder="ACH-2026-8841"
            />
          </FormFieldWrapper>
          <div className="grid gap-3 sm:grid-cols-3">
            <FormFieldWrapper id="pay-date" label="Date" required>
              <Input
                id="pay-date"
                type="date"
                value={payDate}
                onChange={(e) => setPayDate(e.target.value)}
              />
            </FormFieldWrapper>
            <FormFieldWrapper id="pay-amt" label="Amount" required>
              <Input
                id="pay-amt"
                type="number"
                step="0.01"
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
              />
            </FormFieldWrapper>
            <FormFieldWrapper id="pay-method" label="Method">
              <Select
                value={payMethod}
                onValueChange={(v) => {
                  if (v) setPayMethod(v);
                }}
              >
                <SelectTrigger id="pay-method">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PAYMENT_METHODS.map((pm) => (
                    <SelectItem key={pm} value={pm}>
                      {formatInventoryLabel(pm)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormFieldWrapper>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setPayOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handlePostPayment} disabled={busy}>
              Record Payment
            </Button>
          </div>
        </div>
      </FormModal>

      <FormModal
        open={retOpen}
        onOpenChange={setRetOpen}
        title="Process Purchase Return"
        description="Deduct returned goods from warehouse inventory and apply supplier credit."
        size="md"
      >
        <div className="space-y-4">
          <FormFieldWrapper id="ret-num" label="Return Number" required>
            <Input
              id="ret-num"
              value={retNum}
              onChange={(e) => setRetNum(e.target.value)}
            />
          </FormFieldWrapper>
          <FormFieldWrapper id="ret-line" label="Order Item to Return" required>
            <Select
              value={retLineId}
              onValueChange={(v) => {
                if (v) setRetLineId(v);
              }}
            >
              <SelectTrigger id="ret-line">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {order.items
                  .filter((i) => i.receivedQuantity > i.returnedQuantity)
                  .map((i) => (
                    <SelectItem key={i.id} value={i.id}>
                      {i.itemNameSnapshot} (Returnable:{" "}
                      {i.receivedQuantity - i.returnedQuantity} {i.unitSnapshot})
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
          </FormFieldWrapper>
          <div className="grid gap-3 sm:grid-cols-2">
            <FormFieldWrapper id="ret-qty" label="Return Quantity" required>
              <Input
                id="ret-qty"
                type="number"
                step="0.01"
                min="0.01"
                value={retQty}
                onChange={(e) => setRetQty(e.target.value)}
              />
            </FormFieldWrapper>
            <FormFieldWrapper id="ret-refund" label="Refund / Credit Amount">
              <Input
                id="ret-refund"
                type="number"
                step="0.01"
                min="0"
                value={retRefund}
                onChange={(e) => setRetRefund(e.target.value)}
              />
            </FormFieldWrapper>
          </div>
          <FormFieldWrapper id="ret-reason" label="Return Reason" required>
            <Textarea
              id="ret-reason"
              rows={2}
              value={retReason}
              onChange={(e) => setRetReason(e.target.value)}
              placeholder="Damaged packaging or failed lab germination spec..."
            />
          </FormFieldWrapper>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setRetOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handlePostReturn}
              disabled={busy}
            >
              Confirm Return
            </Button>
          </div>
        </div>
      </FormModal>
    </div>
  );
}
