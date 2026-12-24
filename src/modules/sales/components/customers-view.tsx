"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Search, Users } from "lucide-react";
import { toast } from "sonner";
import { EmptyState } from "@/components/shared/empty-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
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
  CUSTOMER_CATEGORIES,
  formatSalesLabel,
} from "../constants/sales.constants";
import type { CustomerDTO } from "../services/sales.service";

export function CustomersView({
  initialCustomers,
  canManage,
}: {
  initialCustomers: CustomerDTO[];
  canManage: boolean;
}) {
  const router = useRouter();
  const [customers, setCustomers] = useState(initialCustomers);
  const [search, setSearch] = useState("");
  const [openModal, setOpenModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    customerCode: "",
    name: "",
    category: "wholesaler",
    contactName: "",
    email: "",
    phone: "",
    billingCity: "",
    deliveryCity: "",
    creditLimit: "25000",
    paymentTermsDays: "30",
  });

  const filtered = customers.filter((c) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      c.name.toLowerCase().includes(q) ||
      c.customerCode.toLowerCase().includes(q)
    );
  });

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const { data: created } = await apiFetch<CustomerDTO>(
        "/api/sales/customers",
        {
          method: "POST",
          body: JSON.stringify({
            customerCode: form.customerCode,
            name: form.name,
            category: form.category,
            contactName: form.contactName || null,
            email: form.email || null,
            phone: form.phone || null,
            billingAddress: { city: form.billingCity || null },
            deliveryAddress: { city: form.deliveryCity || null },
            creditLimit: Number(form.creditLimit),
            paymentTermsDays: Number(form.paymentTermsDays),
          }),
        }
      );
      setCustomers((prev) => [created, ...prev]);
      setOpenModal(false);
      setForm({ ...form, customerCode: "", name: "", contactName: "", email: "", phone: "" });
      toast.success(`Registered customer ${created.name}`);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to create customer");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-64">
          <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search customers..."
            className="pl-8"
          />
        </div>
        {canManage && (
          <Button size="sm" onClick={() => setOpenModal(true)}>
            <Plus className="size-4" />
            Register Customer
          </Button>
        )}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No customers registered"
          description="Add wholesalers, supermarkets, distributors, or exporters to manage pricing, sales orders, and credit balances."
        />
      ) : (
        <Card>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b bg-muted/40 text-left text-xs uppercase text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3">Customer</th>
                    <th className="px-4 py-3">Category & Contact</th>
                    <th className="px-4 py-3">Orders / Revenue</th>
                    <th className="px-4 py-3">Credit Terms</th>
                    <th className="px-4 py-3 text-right">Outstanding</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {filtered.map((c) => (
                    <tr key={c.id} className="hover:bg-muted/20">
                      <td className="px-4 py-3">
                        <div className="font-medium">{c.name}</div>
                        <div className="text-xs text-muted-foreground">
                          {c.customerCode}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <Badge variant="outline">
                          {formatSalesLabel(c.category)}
                        </Badge>
                        <div className="mt-1 text-muted-foreground">
                          {c.contactName ?? "—"} · {c.email ?? c.phone ?? ""}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium">
                          ${c.totalRevenue.toLocaleString()}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {c.orderCount} order(s)
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">
                        Net {c.paymentTermsDays}d · Limit $
                        {c.creditLimit.toLocaleString()}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold">
                        ${c.outstandingBalance.toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      <Dialog open={openModal} onOpenChange={setOpenModal}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Register Customer</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreate} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Customer Code *</Label>
                <Input
                  required
                  placeholder="CUS-001"
                  value={form.customerCode}
                  onChange={(e) =>
                    setForm({ ...form, customerCode: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Business Name *</Label>
                <Input
                  required
                  placeholder="Valley Fresh Supermarkets"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Category</Label>
                <select
                  value={form.category}
                  onChange={(e) =>
                    setForm({ ...form, category: e.target.value })
                  }
                  className="h-9 w-full rounded-md border bg-background px-3 text-sm"
                >
                  {CUSTOMER_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {formatSalesLabel(c)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <Label>Contact Name</Label>
                <Input
                  value={form.contactName}
                  onChange={(e) =>
                    setForm({ ...form, contactName: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Email</Label>
                <Input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Phone</Label>
                <Input
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Billing City</Label>
                <Input
                  value={form.billingCity}
                  onChange={(e) =>
                    setForm({ ...form, billingCity: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Delivery City</Label>
                <Input
                  value={form.deliveryCity}
                  onChange={(e) =>
                    setForm({ ...form, deliveryCity: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Credit Limit ($)</Label>
                <Input
                  type="number"
                  min="0"
                  value={form.creditLimit}
                  onChange={(e) =>
                    setForm({ ...form, creditLimit: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Payment Terms (days)</Label>
                <Input
                  type="number"
                  min="0"
                  value={form.paymentTermsDays}
                  onChange={(e) =>
                    setForm({ ...form, paymentTermsDays: e.target.value })
                  }
                />
              </div>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setOpenModal(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                Register Customer
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
