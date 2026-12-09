import React, { useState } from 'react';
import {
  Plus,
  ShoppingBasket,
  Receipt,
  Check,
  CheckCircle2,
  Circle,
  Sparkles,
  Trash2,
  Loader2,
  ArrowRight,
  Upload,
} from 'lucide-react';
import type { GroceryItem, House, Member } from '../../types/homebase';
import { calculateGroceryLedger } from '../../utils/houseLogic';
import { fetchGrocerySuggestions, type GrocerySuggestion } from '../../services/aiService';
import { Card, EmptyState, ModalSheet } from '../ui/CommonUI';

interface GroceriesViewProps {
  house: House;
  currentMember: Member;
  onAddGrocery: (name: string, quantity: string) => void;
  onCheckOffGrocery: (input: {
    itemId: string;
    pricePaid: number;
    paidById: string;
    receiptImage: string | null;
    receiptNote: string;
  }) => void;
  onUncheckGrocery: (itemId: string) => void;
  onDeleteGrocery: (itemId: string) => void;
  onSettleAll: () => void;
}

export function GroceriesView({
  house,
  currentMember,
  onAddGrocery,
  onCheckOffGrocery,
  onUncheckGrocery,
  onDeleteGrocery,
  onSettleAll,
}: GroceriesViewProps) {
  const [itemName, setItemName] = useState('');
  const [itemQty, setItemQty] = useState('');

  // Check-off modal state
  const [checkModalItem, setCheckModalItem] = useState<GroceryItem | null>(null);
  const [priceInput, setPriceInput] = useState('');
  const [paidById, setPaidById] = useState(currentMember.id);
  const [receiptImage, setReceiptImage] = useState<string | null>(null);
  const [receiptNote, setReceiptNote] = useState('');

  // Receipt viewer modal
  const [viewReceiptItem, setViewReceiptItem] = useState<GroceryItem | null>(null);

  // AI suggestions
  const [aiOpen, setAiOpen] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState('');
  const [aiSuggestions, setAiSuggestions] = useState<GrocerySuggestion[]>([]);

  const neededItems = house.groceries.filter((g) => !g.checked);
  const boughtItems = house.groceries.filter((g) => g.checked);
  const ledger = calculateGroceryLedger(house.groceries, house.members);

  const getMemberName = (id: string | null) =>
    id ? house.members.find((m) => m.id === id)?.name ?? 'Housemate' : 'Housemate';

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!itemName.trim()) return;
    onAddGrocery(itemName.trim(), itemQty.trim() || '1');
    setItemName('');
    setItemQty('');
  };

  const openCheckModal = (item: GroceryItem) => {
    setCheckModalItem(item);
    setPriceInput(item.pricePaid ? String(item.pricePaid) : '');
    setPaidById(currentMember.id);
    setReceiptImage(item.receiptImage);
    setReceiptNote(item.receiptNote || '');
  };

  const handleReceiptUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setReceiptImage(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleCheckSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!checkModalItem) return;
    const parsedPrice = Number(priceInput);
    onCheckOffGrocery({
      itemId: checkModalItem.id,
      pricePaid: Number.isFinite(parsedPrice) && parsedPrice >= 0 ? parsedPrice : 0,
      paidById,
      receiptImage,
      receiptNote: receiptNote.trim(),
    });
    setCheckModalItem(null);
  };

  const handleFetchSuggestions = async () => {
    setAiOpen(true);
    setAiLoading(true);
    setAiError('');
    try {
      const res = await fetchGrocerySuggestions({
        currentItems: neededItems.map((i) => i.name),
        pastItems: boughtItems.map((i) => i.name),
        householdSize: house.members.length,
      });
      setAiSuggestions(res.suggestions || []);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Could not fetch grocery suggestions.');
    } finally {
      setAiLoading(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Shared Groceries
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Track what the house needs, upload receipts, and split bills fairly.
          </p>
        </div>

        <button
          type="button"
          onClick={handleFetchSuggestions}
          className="min-h-[44px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#191D1B] hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-200 inline-flex items-center gap-2 whitespace-nowrap shrink-0"
        >
          <Sparkles className="w-4 h-4 text-[#2B5B4E] dark:text-[#75C4AD]" />
          Suggest items running low
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Add & Checklist */}
        <div className="lg:col-span-7 space-y-5">
          {/* Quick add bar */}
          <Card>
            <form onSubmit={handleAddSubmit} className="flex flex-col sm:flex-row gap-2.5">
              <input
                type="text"
                required
                value={itemName}
                onChange={(e) => setItemName(e.target.value)}
                placeholder="Add item needed (e.g. Oat milk, dish tabs)"
                aria-label="Grocery item name"
                className="flex-1 min-h-[44px] px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111413] text-sm text-slate-900 dark:text-slate-100"
              />
              <div className="flex gap-2">
                <input
                  type="text"
                  value={itemQty}
                  onChange={(e) => setItemQty(e.target.value)}
                  placeholder="Qty (e.g. 2)"
                  aria-label="Grocery item quantity"
                  className="w-28 min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111413] text-sm text-slate-900 dark:text-slate-100"
                />
                <button
                  type="submit"
                  className="min-h-[44px] px-4 rounded-xl bg-[#2B5B4E] hover:bg-[#22493E] dark:bg-[#5BA892] dark:text-slate-950 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Plus className="w-4 h-4" />
                  Add
                </button>
              </div>
            </form>
          </Card>

          {/* Needed Items */}
          <Card>
            <div className="flex items-center justify-between gap-3 mb-3">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Needed ({neededItems.length})
              </h2>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Tap circle to mark bought &amp; log cost
              </span>
            </div>

            {neededItems.length === 0 ? (
              <EmptyState
                icon={<ShoppingBasket className="w-5 h-5" />}
                title="Grocery list is clear"
                description="Add essentials above or ask Gemini to suggest items likely running low."
              />
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {neededItems.map((item) => (
                  <div
                    key={item.id}
                    className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <button
                        type="button"
                        onClick={() => openCheckModal(item)}
                        aria-label={`Check off ${item.name}`}
                        className="min-w-[44px] min-h-[44px] -ml-2 flex items-center justify-center rounded-xl text-slate-400 hover:text-[#2B5B4E] dark:hover:text-[#75C4AD] shrink-0"
                      >
                        <Circle className="w-5 h-5" />
                      </button>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {item.name}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          {item.quantity} · Added by {getMemberName(item.addedById)}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteGrocery(item.id)}
                      aria-label={`Remove ${item.name}`}
                      className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </Card>

          {/* Purchased & Receipts */}
          <Card>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-3">
              Bought &amp; Receipts ({boughtItems.length})
            </h2>
            {boughtItems.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Checked-off items with prices and receipts appear here.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {boughtItems.map((item) => (
                  <div
                    key={item.id}
                    className="py-3 first:pt-0 last:pb-0 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <button
                        type="button"
                        onClick={() => onUncheckGrocery(item.id)}
                        aria-label={`Move ${item.name} back to needed`}
                        className="min-w-[44px] min-h-[44px] -ml-2 flex items-center justify-center rounded-xl text-[#2B5B4E] dark:text-[#75C4AD] shrink-0"
                      >
                        <CheckCircle2 className="w-5 h-5" />
                      </button>
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-700 dark:text-slate-300 line-through truncate">
                          {item.name}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          Paid by {getMemberName(item.paidById)}
                          {item.settled ? ' · Settled' : ''}
                          {item.receiptNote ? ` · ${item.receiptNote}` : ''}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {item.receiptImage ? (
                        <button
                          type="button"
                          onClick={() => setViewReceiptItem(item)}
                          className="min-h-[38px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5"
                        >
                          <Receipt className="w-3.5 h-3.5" />
                          Receipt
                        </button>
                      ) : null}
                      <span className="font-mono text-sm font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                        ${(item.pricePaid ?? 0).toFixed(2)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>

        {/* Right: Running Total & Who Owes Who Split */}
        <div className="lg:col-span-5 space-y-5">
          <Card>
            <div className="flex items-start justify-between gap-3 mb-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  House Split Summary
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Equal split across {house.members.length} members
                </p>
              </div>
              {ledger.unsettledTotal > 0 ? (
                <button
                  type="button"
                  onClick={onSettleAll}
                  className="min-h-[40px] px-3 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200 inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Check className="w-3.5 h-3.5" />
                  Mark settled
                </button>
              ) : null}
            </div>

            <div className="grid grid-cols-2 gap-3 mb-4">
              <div className="rounded-xl bg-slate-50 dark:bg-[#141816] p-3.5">
                <p className="text-xs text-slate-500 dark:text-slate-400">Open balance</p>
                <p className="text-xl font-bold font-mono text-slate-900 dark:text-slate-100 mt-1 tabular-nums">
                  ${ledger.unsettledTotal.toFixed(2)}
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 dark:bg-[#141816] p-3.5">
                <p className="text-xs text-slate-500 dark:text-slate-400">Per person</p>
                <p className="text-xl font-bold font-mono text-slate-900 dark:text-slate-100 mt-1 tabular-nums">
                  ${ledger.perMemberShare.toFixed(2)}
                </p>
              </div>
            </div>

            <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
              Who owes who
            </h3>
            {ledger.transfers.length === 0 ? (
              <div className="rounded-xl bg-slate-50 dark:bg-[#141816] px-4 py-3 text-xs text-slate-500 dark:text-slate-400">
                Everyone is square right now.
              </div>
            ) : (
              <div className="space-y-2 mb-4">
                {ledger.transfers.map((t, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl border border-slate-200/80 dark:border-slate-800 px-3.5 py-2.5 flex items-center justify-between gap-2 text-sm"
                  >
                    <span className="text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                      <span className="font-semibold">{t.fromName}</span>
                      <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
                      <span className="font-semibold">{t.toName}</span>
                    </span>
                    <span className="font-mono font-semibold text-[#2B5B4E] dark:text-[#75C4AD] tabular-nums">
                      ${t.amount.toFixed(2)}
                    </span>
                  </div>
                ))}
              </div>
            )}

            <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
              Member totals (all-time spent: ${ledger.totalSpent.toFixed(2)})
            </h3>
            <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {ledger.balances.map((b) => (
                <div key={b.memberId} className="py-2 flex items-center justify-between">
                  <span className="font-medium text-slate-700 dark:text-slate-300">
                    {b.memberName}
                  </span>
                  <span className="font-mono text-slate-600 dark:text-slate-400 tabular-nums">
                    Paid ${b.paid.toFixed(2)} ·{' '}
                    <span
                      className={
                        b.net > 0.01
                          ? 'text-[#2B5B4E] dark:text-[#75C4AD] font-semibold'
                          : b.net < -0.01
                            ? 'text-amber-700 dark:text-amber-400 font-semibold'
                            : ''
                      }
                    >
                      {b.net >= 0 ? `+$${b.net.toFixed(2)}` : `-$${Math.abs(b.net).toFixed(2)}`}
                    </span>
                  </span>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>

      {/* Check-off & Receipt Modal */}
      <ModalSheet
        open={checkModalItem !== null}
        onClose={() => setCheckModalItem(null)}
        title={`Mark Bought: ${checkModalItem?.name ?? ''}`}
        subtitle="Enter the price paid and optionally attach a receipt photo for the house split."
      >
        <form onSubmit={handleCheckSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="grocery-price"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Price paid ($)
              </label>
              <input
                id="grocery-price"
                type="number"
                step="0.01"
                min="0"
                required
                value={priceInput}
                onChange={(e) => setPriceInput(e.target.value)}
                placeholder="0.00"
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111413] font-mono text-sm text-slate-900 dark:text-slate-100"
              />
            </div>

            <div>
              <label
                htmlFor="grocery-payer"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Paid by
              </label>
              <select
                id="grocery-payer"
                value={paidById}
                onChange={(e) => setPaidById(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111413] text-sm text-slate-900 dark:text-slate-100"
              >
                {house.members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="grocery-receipt-note"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Store / note (optional)
            </label>
            <input
              id="grocery-receipt-note"
              type="text"
              value={receiptNote}
              onChange={(e) => setReceiptNote(e.target.value)}
              placeholder="e.g. Trader Joe's"
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111413] text-sm text-slate-900 dark:text-slate-100"
            />
          </div>

          <div>
            <label
              htmlFor="grocery-receipt-file"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Receipt or invoice photo (optional)
            </label>
            <label
              htmlFor="grocery-receipt-file"
              className="min-h-[48px] px-4 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/50 flex items-center justify-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300 cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              {receiptImage ? 'Replace receipt image' : 'Upload receipt photo'}
            </label>
            <input
              id="grocery-receipt-file"
              type="file"
              accept="image/*"
              onChange={handleReceiptUpload}
              className="sr-only"
            />
            {receiptImage ? (
              <div className="mt-2 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 max-h-36 flex items-center justify-center bg-slate-50 dark:bg-slate-900">
                <img
                  src={receiptImage}
                  alt="Uploaded receipt preview"
                  referrerPolicy="no-referrer"
                  className="max-h-36 object-contain"
                />
              </div>
            ) : null}
          </div>

          <button
            type="submit"
            className="w-full min-h-[48px] rounded-xl bg-[#2B5B4E] hover:bg-[#22493E] dark:bg-[#5BA892] dark:text-slate-950 text-white font-semibold text-sm transition-colors"
          >
            Save &amp; Update Split
          </button>
        </form>
      </ModalSheet>

      {/* Receipt Preview Modal */}
      <ModalSheet
        open={viewReceiptItem !== null}
        onClose={() => setViewReceiptItem(null)}
        title={`Receipt · ${viewReceiptItem?.name ?? ''}`}
        subtitle={`Paid $${(viewReceiptItem?.pricePaid ?? 0).toFixed(2)} by ${getMemberName(viewReceiptItem?.paidById ?? null)}`}
      >
        {viewReceiptItem?.receiptImage ? (
          <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 flex items-center justify-center p-2">
            <img
              src={viewReceiptItem.receiptImage}
              alt={`Receipt for ${viewReceiptItem.name}`}
              referrerPolicy="no-referrer"
              className="max-h-[60vh] object-contain rounded-lg"
            />
          </div>
        ) : null}
      </ModalSheet>

      {/* AI Grocery Suggestions Modal */}
      <ModalSheet
        open={aiOpen}
        onClose={() => setAiOpen(false)}
        title="Items Likely Running Low"
        subtitle="Suggested by Gemini from your recent house purchases."
      >
        {aiLoading ? (
          <div className="py-10 flex flex-col items-center justify-center text-center gap-3">
            <Loader2 className="w-6 h-6 animate-spin text-[#2B5B4E] dark:text-[#75C4AD]" />
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Checking past grocery patterns...
            </p>
          </div>
        ) : aiError ? (
          <div className="rounded-xl border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/30 p-4 space-y-3">
            <p className="text-sm text-red-800 dark:text-red-200">{aiError}</p>
            <button
              type="button"
              onClick={handleFetchSuggestions}
              className="min-h-[40px] px-4 rounded-xl bg-red-600 text-white text-xs font-semibold"
            >
              Retry
            </button>
          </div>
        ) : (
          <div className="space-y-2.5">
            {aiSuggestions.map((sug, idx) => {
              const alreadyOnList = house.groceries.some(
                (g) => !g.checked && g.name.toLowerCase() === sug.name.toLowerCase(),
              );
              return (
                <div
                  key={idx}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {sug.name} · <span className="font-normal text-slate-500">{sug.quantity}</span>
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {sug.reason}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={alreadyOnList}
                    onClick={() => onAddGrocery(sug.name, sug.quantity)}
                    className={`min-h-[40px] px-3 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 ${
                      alreadyOnList
                        ? 'bg-slate-100 dark:bg-slate-800 text-slate-400 cursor-default'
                        : 'bg-[#2B5B4E] hover:bg-[#22493E] dark:bg-[#5BA892] dark:text-slate-950 text-white'
                    }`}
                  >
                    {alreadyOnList ? 'Added' : '+ Add'}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </ModalSheet>
    </div>
  );
}
