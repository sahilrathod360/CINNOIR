"use client";

import { useState } from "react";
import { X, Plus, Check, FolderPlus } from "lucide-react";
import { useCinnoirStore } from "@/store/useCinnoirStore";

interface AddToCollectionModalProps {
  isOpen: boolean;
  onClose: () => void;
  mediaId: string;
  title: string;
}

export default function AddToCollectionModal({
  isOpen,
  onClose,
  mediaId,
  title,
}: AddToCollectionModalProps) {
  const { customLists, createCustomList, addItemToCustomList, removeItemFromCustomList, showToast } =
    useCinnoirStore();
  const [newListName, setNewListName] = useState("");
  const [isPrivate, setIsPrivate] = useState(false);

  if (!isOpen) return null;

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newListName.trim();
    if (!trimmed) return;
    createCustomList(trimmed, "", isPrivate, [mediaId]);
    setNewListName("");
    showToast("Added to Collection", `${title} added to "${trimmed}"`, "gold");
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-xl bg-[#111214] border border-[#24272B] p-5 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <FolderPlus className="w-4 h-4 text-[#92979E]" />
            <h3 className="text-sm font-bold text-[#E4E5E7]">Add to Collection</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#92979E] hover:text-[#E4E5E7] cursor-pointer"
            aria-label="Close collection modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs text-[#92979E] truncate">{title}</p>

        {customLists.length > 0 && (
          <div className="space-y-1.5 max-h-48 overflow-y-auto">
            {customLists.map((list) => {
              const inList = list.itemIds.includes(mediaId);
              return (
                <button
                  key={list.id}
                  type="button"
                  onClick={() => {
                    if (inList) {
                      removeItemFromCustomList(list.id, mediaId);
                    } else {
                      addItemToCustomList(list.id, mediaId);
                      showToast("Added to Collection", `${title} added to "${list.title}"`, "gold");
                    }
                  }}
                  className={`w-full px-3 py-2 rounded-lg border text-left text-xs flex items-center justify-between transition-colors cursor-pointer ${
                    inList
                      ? "bg-[#791B24]/25 border-[#791B24] text-[#E4E5E7]"
                      : "bg-[#08090A] border-[#24272B] text-[#92979E] hover:text-[#E4E5E7]"
                  }`}
                >
                  <span className="truncate font-medium">{list.title}</span>
                  {inList ? <Check className="w-3.5 h-3.5 shrink-0" /> : <Plus className="w-3.5 h-3.5 shrink-0" />}
                </button>
              );
            })}
          </div>
        )}

        <form onSubmit={handleCreate} className="pt-3 border-t border-[#24272B] space-y-2.5">
          <div className="flex gap-2">
            <input
              type="text"
              value={newListName}
              onChange={(e) => setNewListName(e.target.value)}
              placeholder="New collection name..."
              className="flex-1 px-3 py-2 rounded-lg bg-[#08090A] border border-[#24272B] text-xs text-[#E4E5E7] placeholder:text-[#92979E] focus:outline-none focus:border-[#92979E]"
            />
            <button
              type="submit"
              disabled={!newListName.trim()}
              className="px-3.5 py-2 rounded-lg bg-[#791B24] hover:bg-[#96232E] disabled:opacity-40 text-[#E4E5E7] text-xs font-semibold transition-colors cursor-pointer"
            >
              Create
            </button>
          </div>
          <label className="inline-flex items-center gap-2 text-[11px] text-[#92979E] cursor-pointer">
            <input
              type="checkbox"
              checked={isPrivate}
              onChange={(e) => setIsPrivate(e.target.checked)}
              className="accent-[#791B24]"
            />
            <span>Private collection</span>
          </label>
        </form>
      </div>
    </div>
  );
}
