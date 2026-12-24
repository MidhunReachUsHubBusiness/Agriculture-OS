"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRightLeft, Landmark, Plus, Tag, Wallet } from "lucide-react";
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
  EXPENSE_CATEGORY_GROUPS,
  FINANCE_ACCOUNT_TYPES,
  FINANCIAL_PAYMENT_METHODS,
  FINANCIAL_TXN_TYPES,
  formatFinanceLabel,
} from "../constants/finance.constants";
import type {
  ExpenseCategoryDTO,
  FinanceAccountDTO,
  FinancialTransactionDTO,
} from "../services/finance.service";

export function FinanceTransactionsView({
  initialAccounts,
  initialCategories,
  initialTransactions,
  farms,
  cycles,
  canManage,
}: {
  initialAccounts: FinanceAccountDTO[];
  initialCategories: ExpenseCategoryDTO[];
  initialTransactions: FinancialTransactionDTO[];
  farms: { id: string; name: string }[];
  cycles: { id: string; name: string }[];
  canManage: boolean;
}) {
  const router = useRouter();
  const [accounts, setAccounts] = useState(initialAccounts);
  const [categories, setCategories] = useState(initialCategories);
  const [transactions, setTransactions] = useState(initialTransactions);

  const [openAcc, setOpenAcc] = useState(false);
  const [openCat, setOpenCat] = useState(false);
  const [openTxn, setOpenTxn] = useState(false);
  const [openTransfer, setOpenTransfer] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [todayStr] = useState(() => new Date().toISOString().slice(0, 10));

  const [accForm, setAccForm] = useState({
    accountCode: "",
    name: "",
    accountType: "bank",
    bankName: "",
    openingBalance: "0",
  });

  const [catForm, setCatForm] = useState({
    code: "",
    name: "",
    group: "irrigation",
  });

  const [txnForm, setTxnForm] = useState({
    transactionCode: "",
    transactionType: "expense",
    amount: "",
    transactionDate: todayStr,
    accountId: accounts[0]?.id ?? "",
    expenseCategoryId: categories[0]?.id ?? "",
    farmId: "",
    cultivationCycleId: "",
    paymentMethod: "bank_transfer",
    description: "",
  });

  const [trfForm, setTrfForm] = useState({
    fromAccountId: accounts[0]?.id ?? "",
    toAccountId: accounts[1]?.id ?? "",
    amount: "",
    description: "Internal cash/bank transfer",
  });

  async function handleCreateAccount(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const { data: created } = await apiFetch<FinanceAccountDTO>(
        "/api/finance/accounts",
        {
          method: "POST",
          body: JSON.stringify({
            ...accForm,
            openingBalance: Number(accForm.openingBalance),
          }),
        }
      );
      setAccounts((prev) => [...prev, created]);
      setOpenAcc(false);
      setAccForm({ ...accForm, accountCode: "", name: "", bankName: "" });
      toast.success(`Created account ${created.name}`);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to create account");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCreateCategory(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const { data: created } = await apiFetch<ExpenseCategoryDTO>(
        "/api/finance/categories",
        { method: "POST", body: JSON.stringify(catForm) }
      );
      setCategories((prev) => [...prev, created]);
      setOpenCat(false);
      setCatForm({ ...catForm, code: "", name: "" });
      toast.success(`Created category ${created.name}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to create category");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCreateTxn(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const { data: created } = await apiFetch<FinancialTransactionDTO>(
        "/api/finance/transactions",
        {
          method: "POST",
          body: JSON.stringify({
            ...txnForm,
            amount: Number(txnForm.amount),
            expenseCategoryId: txnForm.expenseCategoryId || null,
            farmId: txnForm.farmId || null,
            cultivationCycleId: txnForm.cultivationCycleId || null,
            sourceType: "manual",
          }),
        }
      );
      setTransactions((prev) => [created, ...prev]);
      const delta = created.direction === "inflow" ? created.amount : -created.amount;
      setAccounts((prev) =>
        prev.map((a) =>
          a.id === created.accountId
            ? { ...a, currentBalance: Number((a.currentBalance + delta).toFixed(2)) }
            : a
        )
      );
      setOpenTxn(false);
      setTxnForm({ ...txnForm, transactionCode: "", amount: "", description: "" });
      toast.success(`Recorded transaction ${created.transactionCode}`);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Transaction failed");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleTransfer(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      await apiFetch("/api/finance/transfers", {
        method: "POST",
        body: JSON.stringify({
          ...trfForm,
          amount: Number(trfForm.amount),
        }),
      });
      setOpenTransfer(false);
      toast.success("Account transfer completed");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Transfer failed");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap justify-end gap-2">
        {canManage && (
          <>
            <Button variant="outline" size="sm" onClick={() => setOpenCat(true)}>
              <Tag className="size-4" />
              Expense Category
            </Button>
            <Button variant="outline" size="sm" onClick={() => setOpenAcc(true)}>
              <Landmark className="size-4" />
              New Cash/Bank Account
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={accounts.length < 2}
              onClick={() => setOpenTransfer(true)}
            >
              <ArrowRightLeft className="size-4" />
              Transfer Funds
            </Button>
            <Button
              size="sm"
              disabled={accounts.length === 0}
              onClick={() => setOpenTxn(true)}
            >
              <Plus className="size-4" />
              Record Income / Expense
            </Button>
          </>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {accounts.length === 0 ? (
          <Card className="sm:col-span-2 lg:col-span-4">
            <CardContent className="py-6 text-center text-sm text-muted-foreground">
              Create your first Cash or Bank account to record income, expenses, and transfers.
            </CardContent>
          </Card>
        ) : (
          accounts.map((a) => (
            <Card key={a.id}>
              <CardContent className="pt-4">
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1">
                    {a.accountType === "cash" ? (
                      <Wallet className="size-3.5" />
                    ) : (
                      <Landmark className="size-3.5" />
                    )}
                    {formatFinanceLabel(a.accountType)}
                  </span>
                  <span className="font-mono">{a.accountCode}</span>
                </div>
                <div className="mt-1 font-medium">{a.name}</div>
                <div className="mt-2 text-2xl font-bold">
                  ${a.currentBalance.toLocaleString()}
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Financial Transactions Ledger</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b bg-muted/40 text-left text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Code & Date</th>
                  <th className="px-4 py-3">Type & Category</th>
                  <th className="px-4 py-3">Description & Allocation</th>
                  <th className="px-4 py-3">Account</th>
                  <th className="px-4 py-3 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {transactions.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-muted-foreground">
                      No financial transactions recorded yet.
                    </td>
                  </tr>
                ) : (
                  transactions.map((t) => (
                    <tr key={t.id}>
                      <td className="px-4 py-3">
                        <div className="font-mono text-xs font-medium">
                          {t.transactionCode}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {new Date(t.transactionDate).toLocaleDateString()}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <Badge
                          variant={
                            t.direction === "inflow" ? "default" : "secondary"
                          }
                        >
                          {formatFinanceLabel(t.transactionType)}
                        </Badge>
                        {t.categoryName && (
                          <div className="mt-1 text-muted-foreground">
                            {t.categoryName}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div>{t.description}</div>
                        <div className="text-xs text-muted-foreground">
                          {t.farmName ?? "Org-wide"}
                          {t.cycleName ? ` · Cycle: ${t.cycleName}` : ""}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">
                        {t.accountName}
                      </td>
                      <td
                        className={`px-4 py-3 text-right font-semibold ${
                          t.direction === "inflow"
                            ? "text-emerald-700"
                            : "text-destructive"
                        }`}
                      >
                        {t.direction === "inflow" ? "+" : "-"}$
                        {t.amount.toLocaleString()}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <Dialog open={openAcc} onOpenChange={setOpenAcc}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create Cash or Bank Account</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateAccount} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Account Code *</Label>
                <Input
                  required
                  placeholder="BANK-OPS"
                  value={accForm.accountCode}
                  onChange={(e) =>
                    setAccForm({ ...accForm, accountCode: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Type</Label>
                <select
                  value={accForm.accountType}
                  onChange={(e) =>
                    setAccForm({ ...accForm, accountType: e.target.value })
                  }
                  className="h-9 w-full rounded-md border bg-background px-3 text-sm"
                >
                  {FINANCE_ACCOUNT_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {formatFinanceLabel(t)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1 sm:col-span-2">
                <Label>Account Name *</Label>
                <Input
                  required
                  placeholder="Primary Operating Checking"
                  value={accForm.name}
                  onChange={(e) =>
                    setAccForm({ ...accForm, name: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Bank Name (Optional)</Label>
                <Input
                  value={accForm.bankName}
                  onChange={(e) =>
                    setAccForm({ ...accForm, bankName: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Opening Balance ($)</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={accForm.openingBalance}
                  onChange={(e) =>
                    setAccForm({ ...accForm, openingBalance: e.target.value })
                  }
                />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpenAcc(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                Create Account
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={openCat} onOpenChange={setOpenCat}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create Expense Category</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateCategory} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Code *</Label>
                <Input
                  required
                  placeholder="EXP-IRR"
                  value={catForm.code}
                  onChange={(e) =>
                    setCatForm({ ...catForm, code: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Cost Group</Label>
                <select
                  value={catForm.group}
                  onChange={(e) =>
                    setCatForm({ ...catForm, group: e.target.value })
                  }
                  className="h-9 w-full rounded-md border bg-background px-3 text-sm"
                >
                  {EXPENSE_CATEGORY_GROUPS.map((g) => (
                    <option key={g} value={g}>
                      {formatFinanceLabel(g)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1 sm:col-span-2">
                <Label>Category Name *</Label>
                <Input
                  required
                  placeholder="Canal Irrigation Water & Pumping"
                  value={catForm.name}
                  onChange={(e) =>
                    setCatForm({ ...catForm, name: e.target.value })
                  }
                />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpenCat(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                Create Category
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={openTxn} onOpenChange={setOpenTxn}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Record Financial Transaction</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateTxn} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Transaction Code *</Label>
                <Input
                  required
                  placeholder="FIN-2026-01"
                  value={txnForm.transactionCode}
                  onChange={(e) =>
                    setTxnForm({ ...txnForm, transactionCode: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Type</Label>
                <select
                  value={txnForm.transactionType}
                  onChange={(e) =>
                    setTxnForm({ ...txnForm, transactionType: e.target.value })
                  }
                  className="h-9 w-full rounded-md border bg-background px-3 text-sm"
                >
                  {FINANCIAL_TXN_TYPES.filter((t) => !t.startsWith("transfer")).map(
                    (t) => (
                      <option key={t} value={t}>
                        {formatFinanceLabel(t)}
                      </option>
                    )
                  )}
                </select>
              </div>
              <div className="space-y-1">
                <Label>Account *</Label>
                <select
                  value={txnForm.accountId}
                  onChange={(e) =>
                    setTxnForm({ ...txnForm, accountId: e.target.value })
                  }
                  className="h-9 w-full rounded-md border bg-background px-3 text-sm"
                >
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} (${a.currentBalance})
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <Label>Amount ($) *</Label>
                <Input
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  value={txnForm.amount}
                  onChange={(e) =>
                    setTxnForm({ ...txnForm, amount: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Category</Label>
                <select
                  value={txnForm.expenseCategoryId}
                  onChange={(e) =>
                    setTxnForm({
                      ...txnForm,
                      expenseCategoryId: e.target.value,
                    })
                  }
                  className="h-9 w-full rounded-md border bg-background px-3 text-sm"
                >
                  <option value="">None / General</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <Label>Payment Method</Label>
                <select
                  value={txnForm.paymentMethod}
                  onChange={(e) =>
                    setTxnForm({ ...txnForm, paymentMethod: e.target.value })
                  }
                  className="h-9 w-full rounded-md border bg-background px-3 text-sm"
                >
                  {FINANCIAL_PAYMENT_METHODS.map((m) => (
                    <option key={m} value={m}>
                      {formatFinanceLabel(m)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <Label>Farm Allocation</Label>
                <select
                  value={txnForm.farmId}
                  onChange={(e) =>
                    setTxnForm({ ...txnForm, farmId: e.target.value })
                  }
                  className="h-9 w-full rounded-md border bg-background px-3 text-sm"
                >
                  <option value="">Org-wide</option>
                  {farms.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <Label>Cultivation Cycle</Label>
                <select
                  value={txnForm.cultivationCycleId}
                  onChange={(e) =>
                    setTxnForm({
                      ...txnForm,
                      cultivationCycleId: e.target.value,
                    })
                  }
                  className="h-9 w-full rounded-md border bg-background px-3 text-sm"
                >
                  <option value="">None</option>
                  {cycles.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1 sm:col-span-2">
                <Label>Description *</Label>
                <Input
                  required
                  placeholder="Pump electricity & canal irrigation tariff"
                  value={txnForm.description}
                  onChange={(e) =>
                    setTxnForm({ ...txnForm, description: e.target.value })
                  }
                />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpenTxn(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                Record Transaction
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={openTransfer} onOpenChange={setOpenTransfer}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Transfer Between Cash & Bank Accounts</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleTransfer} className="space-y-3">
            <div className="space-y-1">
              <Label>From Account</Label>
              <select
                value={trfForm.fromAccountId}
                onChange={(e) =>
                  setTrfForm({ ...trfForm, fromAccountId: e.target.value })
                }
                className="h-9 w-full rounded-md border bg-background px-3 text-sm"
              >
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} (${a.currentBalance})
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <Label>To Account</Label>
              <select
                value={trfForm.toAccountId}
                onChange={(e) =>
                  setTrfForm({ ...trfForm, toAccountId: e.target.value })
                }
                className="h-9 w-full rounded-md border bg-background px-3 text-sm"
              >
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} (${a.currentBalance})
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <Label>Amount ($) *</Label>
              <Input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={trfForm.amount}
                onChange={(e) =>
                  setTrfForm({ ...trfForm, amount: e.target.value })
                }
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpenTransfer(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                Transfer Funds
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
