"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Plus } from "lucide-react";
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
import { formatSalesLabel } from "../constants/sales.constants";
import type {
  CustomerDTO,
  ProductDTO,
  QuotationDTO,
  SalesOrderDTO,
} from "../services/sales.service";

export function OrdersQuotesView({
  initialOrders,
  initialQuotes,
  customers,
  products,
  warehouses,
  harvestBatches,
  canManage,
}: {
  initialOrders: SalesOrderDTO[];
  initialQuotes: QuotationDTO[];
  customers: CustomerDTO[];
  products: ProductDTO[];
  warehouses: { id: string; name: string }[];
  harvestBatches: { id: string; batchCode: string; cropName: string }[];
  canManage: boolean;
}) {
  const router = useRouter();
  const [orders, setOrders] = useState(initialOrders);
  const [quotes, setQuotes] = useState(initialQuotes);
  const [openOrder, setOpenOrder] = useState(false);
  const [openQuote, setOpenQuote] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [todayStr] = useState(() => new Date().toISOString().slice(0, 10));

  const [orderForm, setOrderForm] = useState({
    orderNumber: "",
    customerId: customers[0]?.id ?? "",
    warehouseId: warehouses[0]?.id ?? "",
    productId: products[0]?.id ?? "",
    harvestBatchId: "",
    quantity: "100",
    discountPercent: "0",
    isCreditSale: true,
    orderDate: todayStr,
  });

  const [quoteForm, setQuoteForm] = useState({
    quoteNumber: "",
    customerId: customers[0]?.id ?? "",
    productId: products[0]?.id ?? "",
    quantity: "250",
    validUntil: todayStr,
  });

  async function handleCreateOrder(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const { data: created } = await apiFetch<SalesOrderDTO>(
        "/api/sales/orders",
        {
          method: "POST",
          body: JSON.stringify({
            orderNumber: orderForm.orderNumber,
            customerId: orderForm.customerId,
            warehouseId: orderForm.warehouseId,
            orderDate: orderForm.orderDate,
            isCreditSale: orderForm.isCreditSale,
            items: [
              {
                productId: orderForm.productId,
                harvestBatchId: orderForm.harvestBatchId || null,
                quantity: Number(orderForm.quantity),
                discountPercent: Number(orderForm.discountPercent),
              },
            ],
          }),
        }
      );
      setOrders((prev) => [created, ...prev]);
      setOpenOrder(false);
      setOrderForm({ ...orderForm, orderNumber: "" });
      toast.success(`Created sales order ${created.orderNumber} (inventory unchanged until dispatch)`);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to create order");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleApprove(order: SalesOrderDTO) {
    try {
      const { data: updated } = await apiFetch<SalesOrderDTO>(
        `/api/sales/orders/${order.id}/approve`,
        { method: "POST" }
      );
      setOrders((prev) =>
        prev.map((o) => (o.id === order.id ? updated : o))
      );
      toast.success(`Order ${order.orderNumber} approved for delivery scheduling`);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Approval failed");
    }
  }

  async function handleCreateQuote(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const { data: created } = await apiFetch<QuotationDTO>(
        "/api/sales/quotations",
        {
          method: "POST",
          body: JSON.stringify({
            quoteNumber: quoteForm.quoteNumber,
            customerId: quoteForm.customerId,
            quoteDate: todayStr,
            validUntil: quoteForm.validUntil,
            items: [
              {
                productId: quoteForm.productId,
                quantity: Number(quoteForm.quantity),
              },
            ],
          }),
        }
      );
      setQuotes((prev) => [created, ...prev]);
      setOpenQuote(false);
      setQuoteForm({ ...quoteForm, quoteNumber: "" });
      toast.success(`Created quotation ${created.quoteNumber}`);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to create quote");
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
              disabled={customers.length === 0 || products.length === 0}
              onClick={() => setOpenQuote(true)}
            >
              <Plus className="size-4" />
              New Quotation
            </Button>
            <Button
              size="sm"
              disabled={
                customers.length === 0 ||
                products.length === 0 ||
                warehouses.length === 0
              }
              onClick={() => setOpenOrder(true)}
            >
              <Plus className="size-4" />
              Create Sales Order
            </Button>
          </>
        )}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Sales Orders</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b bg-muted/40 text-left text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Order & Customer</th>
                  <th className="px-4 py-3">Line Items & Batch Trace</th>
                  <th className="px-4 py-3">Total</th>
                  <th className="px-4 py-3">Inventory Status</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {orders.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-muted-foreground">
                      No sales orders yet.
                    </td>
                  </tr>
                ) : (
                  orders.map((o) => (
                    <tr key={o.id} className="hover:bg-muted/20">
                      <td className="px-4 py-3">
                        <div className="font-medium">{o.orderNumber}</div>
                        <div className="text-xs text-muted-foreground">
                          {o.customerName} · {o.warehouseName}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs">
                        {o.items.map((l) => (
                          <div key={l.id}>
                            {l.productNameSnapshot} ({l.orderedQuantity}{" "}
                            {l.unitSnapshot})
                            {l.batchCodeSnapshot && (
                              <span className="ml-1 font-mono text-primary">
                                [{l.batchCodeSnapshot}]
                              </span>
                            )}
                          </div>
                        ))}
                      </td>
                      <td className="px-4 py-3 font-semibold">
                        ${o.totalAmount.toLocaleString()}
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <Badge variant={o.inventoryDeducted ? "default" : "outline"}>
                          {o.inventoryDeducted
                            ? "Deducted on Dispatch"
                            : "Reserved (Pending Dispatch)"}
                        </Badge>
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant="secondary">
                          {formatSalesLabel(o.status)}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right">
                        {canManage &&
                          (o.status === "draft" ||
                            o.status === "pending_approval") && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleApprove(o)}
                            >
                              <CheckCircle2 className="size-3.5" />
                              Approve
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

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Customer Quotations</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          {quotes.length === 0 ? (
            <p className="text-muted-foreground">No quotations created yet.</p>
          ) : (
            quotes.map((q) => (
              <div
                key={q.id}
                className="flex items-center justify-between border-b pb-2 last:border-0"
              >
                <div>
                  <span className="font-medium">{q.quoteNumber}</span> ·{" "}
                  {q.customerName}
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-semibold">
                    ${q.totalAmount.toLocaleString()}
                  </span>
                  <Badge variant="outline">{formatSalesLabel(q.status)}</Badge>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      <Dialog open={openOrder} onOpenChange={setOpenOrder}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create Sales Order</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateOrder} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Order Number *</Label>
                <Input
                  required
                  placeholder="SO-2026-01"
                  value={orderForm.orderNumber}
                  onChange={(e) =>
                    setOrderForm({ ...orderForm, orderNumber: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Customer *</Label>
                <select
                  value={orderForm.customerId}
                  onChange={(e) =>
                    setOrderForm({ ...orderForm, customerId: e.target.value })
                  }
                  className="h-9 w-full rounded-md border bg-background px-3 text-sm"
                >
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <Label>Source Warehouse *</Label>
                <select
                  value={orderForm.warehouseId}
                  onChange={(e) =>
                    setOrderForm({ ...orderForm, warehouseId: e.target.value })
                  }
                  className="h-9 w-full rounded-md border bg-background px-3 text-sm"
                >
                  {warehouses.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <Label>Product *</Label>
                <select
                  value={orderForm.productId}
                  onChange={(e) =>
                    setOrderForm({ ...orderForm, productId: e.target.value })
                  }
                  className="h-9 w-full rounded-md border bg-background px-3 text-sm"
                >
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} (${p.basePrice})
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1 sm:col-span-2">
                <Label>Traceable Harvest Batch (Optional)</Label>
                <select
                  value={orderForm.harvestBatchId}
                  onChange={(e) =>
                    setOrderForm({
                      ...orderForm,
                      harvestBatchId: e.target.value,
                    })
                  }
                  className="h-9 w-full rounded-md border bg-background px-3 text-sm"
                >
                  <option value="">No specific batch selected</option>
                  {harvestBatches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.batchCode} ({b.cropName})
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <Label>Quantity *</Label>
                <Input
                  type="number"
                  step="0.1"
                  required
                  value={orderForm.quantity}
                  onChange={(e) =>
                    setOrderForm({ ...orderForm, quantity: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Discount (%)</Label>
                <Input
                  type="number"
                  step="0.1"
                  min="0"
                  max="100"
                  value={orderForm.discountPercent}
                  onChange={(e) =>
                    setOrderForm({
                      ...orderForm,
                      discountPercent: e.target.value,
                    })
                  }
                />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpenOrder(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                Create Order
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={openQuote} onOpenChange={setOpenQuote}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>New Customer Quotation</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateQuote} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Quote Number *</Label>
                <Input
                  required
                  placeholder="QT-2026-01"
                  value={quoteForm.quoteNumber}
                  onChange={(e) =>
                    setQuoteForm({ ...quoteForm, quoteNumber: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Customer *</Label>
                <select
                  value={quoteForm.customerId}
                  onChange={(e) =>
                    setQuoteForm({ ...quoteForm, customerId: e.target.value })
                  }
                  className="h-9 w-full rounded-md border bg-background px-3 text-sm"
                >
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <Label>Product *</Label>
                <select
                  value={quoteForm.productId}
                  onChange={(e) =>
                    setQuoteForm({ ...quoteForm, productId: e.target.value })
                  }
                  className="h-9 w-full rounded-md border bg-background px-3 text-sm"
                >
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <Label>Quantity *</Label>
                <Input
                  type="number"
                  required
                  value={quoteForm.quantity}
                  onChange={(e) =>
                    setQuoteForm({ ...quoteForm, quantity: e.target.value })
                  }
                />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpenQuote(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                Create Quotation
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
