"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Tags } from "lucide-react";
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
import type {
  CustomerDTO,
  PriceListDTO,
  ProductDTO,
} from "../services/sales.service";

export function ProductsPricingView({
  initialProducts,
  initialPriceLists,
  customers,
  inventoryItems,
  canManage,
}: {
  initialProducts: ProductDTO[];
  initialPriceLists: PriceListDTO[];
  customers: CustomerDTO[];
  inventoryItems: { id: string; name: string; sku: string }[];
  canManage: boolean;
}) {
  const router = useRouter();
  const [products, setProducts] = useState(initialProducts);
  const [priceLists, setPriceLists] = useState(initialPriceLists);
  const [openProd, setOpenProd] = useState(false);
  const [openPL, setOpenPL] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [prodForm, setProdForm] = useState({
    sku: "",
    name: "",
    inventoryItemId: "",
    unit: "kg",
    basePrice: "1.8",
    taxRatePercent: "5",
  });

  const [plForm, setPlForm] = useState({
    code: "",
    name: "",
    customerId: "",
    productId: products[0]?.id ?? "",
    unitPrice: "1.6",
    minQuantity: "100",
    discountPercent: "5",
  });

  async function handleCreateProduct(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const { data: created } = await apiFetch<ProductDTO>(
        "/api/sales/products",
        {
          method: "POST",
          body: JSON.stringify({
            ...prodForm,
            inventoryItemId: prodForm.inventoryItemId || null,
            basePrice: Number(prodForm.basePrice),
            taxRatePercent: Number(prodForm.taxRatePercent),
          }),
        }
      );
      setProducts((prev) => [created, ...prev]);
      setOpenProd(false);
      setProdForm({ ...prodForm, sku: "", name: "" });
      toast.success(`Added product ${created.name}`);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to add product");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCreatePL(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const { data: created } = await apiFetch<PriceListDTO>(
        "/api/sales/price-lists",
        {
          method: "POST",
          body: JSON.stringify({
            code: plForm.code,
            name: plForm.name,
            customerId: plForm.customerId || null,
            items: [
              {
                productId: plForm.productId,
                unitPrice: Number(plForm.unitPrice),
                minQuantity: Number(plForm.minQuantity),
                discountPercent: Number(plForm.discountPercent),
              },
            ],
          }),
        }
      );
      setPriceLists((prev) => [created, ...prev]);
      setOpenPL(false);
      setPlForm({ ...plForm, code: "", name: "" });
      toast.success(`Created price list ${created.name}`);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to add price list");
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
              disabled={products.length === 0}
              onClick={() => setOpenPL(true)}
            >
              <Tags className="size-4" />
              New Customer Price List
            </Button>
            <Button size="sm" onClick={() => setOpenProd(true)}>
              <Plus className="size-4" />
              Add Saleable Product
            </Button>
          </>
        )}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Product Catalogue</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b bg-muted/40 text-left text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Product & SKU</th>
                  <th className="px-4 py-3">Unit</th>
                  <th className="px-4 py-3">Base Price</th>
                  <th className="px-4 py-3">Tax Rate</th>
                  <th className="px-4 py-3">Traceability</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {products.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-6 text-center text-muted-foreground">
                      No saleable products configured.
                    </td>
                  </tr>
                ) : (
                  products.map((p) => (
                    <tr key={p.id}>
                      <td className="px-4 py-3">
                        <div className="font-medium">{p.name}</div>
                        <div className="text-xs text-muted-foreground">{p.sku}</div>
                      </td>
                      <td className="px-4 py-3">{p.unit}</td>
                      <td className="px-4 py-3 font-semibold">
                        ${p.basePrice.toFixed(2)}
                      </td>
                      <td className="px-4 py-3">{p.taxRatePercent}%</td>
                      <td className="px-4 py-3">
                        <Badge variant="outline">
                          {p.requiresBatchTraceability ? "Batch Tracked" : "Standard"}
                        </Badge>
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
          <CardTitle className="text-base">Customer-Specific Price Lists</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          {priceLists.length === 0 ? (
            <p className="text-muted-foreground">No custom price lists defined yet.</p>
          ) : (
            priceLists.map((pl) => (
              <div key={pl.id} className="rounded-md border p-3">
                <div className="flex items-center justify-between">
                  <span className="font-semibold">
                    {pl.name} ({pl.code})
                  </span>
                  <Badge variant="secondary">
                    {pl.customerName ?? "All Customers"}
                  </Badge>
                </div>
                <div className="mt-2 space-y-1 text-xs text-muted-foreground">
                  {pl.items.map((item, idx) => (
                    <div key={idx}>
                      {item.productName}: ${item.unitPrice.toFixed(2)} (min{" "}
                      {item.minQuantity}, disc {item.discountPercent}%)
                    </div>
                  ))}
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      <Dialog open={openProd} onOpenChange={setOpenProd}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Saleable Product</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateProduct} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>SKU *</Label>
                <Input
                  required
                  placeholder="PRD-WHT-A"
                  value={prodForm.sku}
                  onChange={(e) =>
                    setProdForm({ ...prodForm, sku: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Name *</Label>
                <Input
                  required
                  placeholder="Winter Wheat Grade A"
                  value={prodForm.name}
                  onChange={(e) =>
                    setProdForm({ ...prodForm, name: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1 sm:col-span-2">
                <Label>Linked Inventory Item (Optional)</Label>
                <select
                  value={prodForm.inventoryItemId}
                  onChange={(e) =>
                    setProdForm({
                      ...prodForm,
                      inventoryItemId: e.target.value,
                    })
                  }
                  className="h-9 w-full rounded-md border bg-background px-3 text-sm"
                >
                  <option value="">No inventory deduction link</option>
                  {inventoryItems.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.name} ({i.sku})
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <Label>Base Price ($)</Label>
                <Input
                  type="number"
                  step="0.01"
                  required
                  value={prodForm.basePrice}
                  onChange={(e) =>
                    setProdForm({ ...prodForm, basePrice: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Tax Rate (%)</Label>
                <Input
                  type="number"
                  step="0.1"
                  value={prodForm.taxRatePercent}
                  onChange={(e) =>
                    setProdForm({ ...prodForm, taxRatePercent: e.target.value })
                  }
                />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpenProd(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                Save Product
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={openPL} onOpenChange={setOpenPL}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create Customer Price List</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreatePL} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Code *</Label>
                <Input
                  required
                  placeholder="PL-WHL-26"
                  value={plForm.code}
                  onChange={(e) => setPlForm({ ...plForm, code: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Name *</Label>
                <Input
                  required
                  placeholder="Wholesale Contract Pricing"
                  value={plForm.name}
                  onChange={(e) => setPlForm({ ...plForm, name: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Customer</Label>
                <select
                  value={plForm.customerId}
                  onChange={(e) =>
                    setPlForm({ ...plForm, customerId: e.target.value })
                  }
                  className="h-9 w-full rounded-md border bg-background px-3 text-sm"
                >
                  <option value="">All Customers</option>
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
                  value={plForm.productId}
                  onChange={(e) =>
                    setPlForm({ ...plForm, productId: e.target.value })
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
                <Label>Special Unit Price ($)</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={plForm.unitPrice}
                  onChange={(e) =>
                    setPlForm({ ...plForm, unitPrice: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Min Qty</Label>
                <Input
                  type="number"
                  value={plForm.minQuantity}
                  onChange={(e) =>
                    setPlForm({ ...plForm, minQuantity: e.target.value })
                  }
                />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpenPL(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                Create Price List
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
