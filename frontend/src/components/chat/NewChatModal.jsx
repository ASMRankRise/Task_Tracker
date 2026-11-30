import { useEffect, useMemo, useRef, useState } from "react";
import Modal from "../common/Modal";
import Alert from "../common/Alert";
import { Avatar } from "../common/Avatar";
import { RoleBadge } from "../common/Badge";
import { CheckIcon, RotateCwIcon, SearchIcon } from "../common/Icons";
import { getEntityId } from "./chatHelpers";

export function NewChatModal({
  isOpen,
  onClose,
  users = [],
  loadingUsers = false,
  onReloadUsers,
  onlineIds = [],
  currentUserId,
  onStartDirect,
  onCreateGroup,
}) {
  const [mode, setMode] = useState("direct"); // "direct" | "group"
  const [search, setSearch] = useState("");
  const [groupName, setGroupName] = useState("");
  const [selectedIds, setSelectedIds] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const groupNameInputRef = useRef(null);

  useEffect(() => {
    if (!isOpen) {
      setError("");
      setSearch("");
      setSubmitting(false);
    }
  }, [isOpen]);

  useEffect(() => {
    if (isOpen && mode === "group") {
      groupNameInputRef.current?.focus();
    }
  }, [isOpen, mode]);

  const allOtherMembers = useMemo(
    () =>
      users.filter((u) => {
        const id = getEntityId(u);
        return Boolean(id && id !== String(currentUserId));
      }),
    [users, currentUserId],
  );

  const availableMembers = useMemo(() => {
    const q = search.toLowerCase().trim();
    if (!q) return allOtherMembers;
    return allOtherMembers.filter(
      (u) =>
        u.name?.toLowerCase().includes(q) ||
        u.role?.toLowerCase().includes(q),
    );
  }, [allOtherMembers, search]);

  const allVisibleSelected =
    availableMembers.length > 0 &&
    availableMembers.every((m) => selectedIds.includes(getEntityId(m)));

  const toggleMember = (id) => {
    if (!id || submitting) return;
    setError("");
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const handleToggleSelectAll = () => {
    if (submitting || availableMembers.length === 0) return;
    setError("");
    const visibleIds = availableMembers.map((m) => getEntityId(m)).filter(Boolean);
    if (allVisibleSelected) {
      const visibleSet = new Set(visibleIds);
      setSelectedIds((prev) => prev.filter((id) => !visibleSet.has(id)));
    } else {
      setSelectedIds((prev) => [...new Set([...prev, ...visibleIds])]);
    }
  };

  const handleSelectDirect = async (targetId) => {
    if (submitting) return;
    setError("");
    setSubmitting(true);
    try {
      await onStartDirect(targetId);
      onClose();
    } catch (err) {
      setError(err.response?.data?.message || "Could not start direct chat.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateGroupSubmit = async (e) => {
    e?.preventDefault();
    if (mode !== "group" || submitting) return;
    setError("");

    const trimmedName = groupName.trim();
    if (!trimmedName || trimmedName.length < 2) {
      setError("Please enter a group name (at least 2 characters).");
      groupNameInputRef.current?.focus();
      return;
    }

    if (selectedIds.length === 0) {
      setError("Please select at least one team member below to create a group.");
      return;
    }

    setSubmitting(true);
    try {
      await onCreateGroup({
        name: trimmedName,
        participantIds: selectedIds,
      });
      setGroupName("");
      setSelectedIds([]);
      onClose();
    } catch (err) {
      setError(err.response?.data?.message || "Failed to create group chat.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Start New Conversation" size="md">
      <form onSubmit={handleCreateGroupSubmit} className="space-y-4 text-left">
        {/* Mode Tabs */}
        <div className="grid grid-cols-2 gap-1 rounded-md border border-border bg-surface-subtle p-1 text-[13px]">
          <button
            type="button"
            onClick={() => {
              setMode("direct");
              setError("");
            }}
            className={`rounded px-3 py-1.5 font-medium transition-colors cursor-pointer ${
              mode === "direct"
                ? "bg-surface text-text-primary shadow-subtle"
                : "text-text-secondary hover:text-text-primary"
            }`}
          >
            Direct Message
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("group");
              setError("");
            }}
            className={`rounded px-3 py-1.5 font-medium transition-colors cursor-pointer ${
              mode === "group"
                ? "bg-surface text-text-primary shadow-subtle"
                : "text-text-secondary hover:text-text-primary"
            }`}
          >
            Create Group
          </button>
        </div>

        {error && <Alert type="error" message={error} />}

        {mode === "group" && (
          <div>
            <label
              htmlFor="new-group-name"
              className="mb-1 block text-[13px] font-medium text-text-secondary"
            >
              Group Name
            </label>
            <input
              id="new-group-name"
              ref={groupNameInputRef}
              type="text"
              value={groupName}
              onChange={(e) => {
                setGroupName(e.target.value);
                if (error) setError("");
              }}
              maxLength={80}
              placeholder="e.g. Frontend Sync, QA Team"
              className="h-9 w-full rounded-md border border-border bg-surface px-3 text-sm text-text-primary outline-none focus:border-brand shadow-subtle"
            />
          </div>
        )}

        <div className="space-y-2">
          {mode === "group" && (
            <div className="flex items-center justify-between">
              <span className="text-[13px] font-medium text-text-secondary">
                Select Team Members
              </span>
              {availableMembers.length > 0 && (
                <button
                  type="button"
                  onClick={handleToggleSelectAll}
                  className="text-[12px] font-medium text-brand hover:underline cursor-pointer"
                >
                  {allVisibleSelected ? "Clear selection" : "Select all"}
                </button>
              )}
            </div>
          )}

          <div className="relative">
            <SearchIcon className="absolute left-3 top-2.5 h-4 w-4 text-text-tertiary" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") e.preventDefault();
              }}
              placeholder="Search team members..."
              className="h-9 w-full rounded-md border border-border bg-surface pl-9 pr-3 text-sm text-text-primary outline-none focus:border-brand shadow-subtle"
            />
          </div>
        </div>

        <div className="max-h-64 overflow-y-auto divide-y divide-border-subtle rounded-md border border-border">
          {loadingUsers && users.length === 0 ? (
            <div className="p-6 text-center text-sm text-text-secondary">
              Loading team members...
            </div>
          ) : availableMembers.length === 0 ? (
            <div className="p-6 text-center space-y-2">
              <p className="text-sm text-text-secondary">
                {search
                  ? "No matching team members found."
                  : "No other team members found in this workspace."}
              </p>
              {!search && onReloadUsers && (
                <button
                  type="button"
                  onClick={() => void onReloadUsers()}
                  className="inline-flex items-center gap-1.5 text-[12px] font-medium text-brand hover:underline cursor-pointer"
                >
                  <RotateCwIcon className="h-3.5 w-3.5" />
                  <span>Refresh members</span>
                </button>
              )}
            </div>
          ) : (
            availableMembers.map((member) => {
              const id = getEntityId(member);
              const isOnline = onlineIds.includes(id);
              const isSelected = selectedIds.includes(id);

              return (
                <button
                  key={id}
                  type="button"
                  role={mode === "group" ? "checkbox" : undefined}
                  aria-checked={mode === "group" ? isSelected : undefined}
                  disabled={submitting}
                  onClick={() =>
                    mode === "direct" ? handleSelectDirect(id) : toggleMember(id)
                  }
                  className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 text-left transition-colors cursor-pointer disabled:opacity-60 ${
                    mode === "group" && isSelected
                      ? "bg-brand/10 hover:bg-brand/15"
                      : "hover:bg-surface-subtle"
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {mode === "group" && (
                      <span
                        aria-hidden="true"
                        className={`pointer-events-none flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors ${
                          isSelected
                            ? "border-brand bg-brand text-brand-text"
                            : "border-border bg-surface"
                        }`}
                      >
                        {isSelected && <CheckIcon className="h-3 w-3 stroke-[3]" />}
                      </span>
                    )}

                    <div className="relative shrink-0">
                      <Avatar user={member} size="sm" showTooltip={false} />
                      {isOnline && (
                        <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-emerald-500 ring-2 ring-surface" />
                      )}
                    </div>

                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-text-primary">
                        {member.name}
                      </p>
                      <p className="text-[11px] text-text-tertiary">
                        {isOnline ? "Online now" : "Offline"}
                      </p>
                    </div>
                  </div>

                  <RoleBadge role={member.role} size="xs" />
                </button>
              );
            })
          )}
        </div>

        {mode === "group" && (
          <div className="flex items-center justify-between pt-2 border-t border-border">
            <span className="text-[12px] text-text-secondary">
              {selectedIds.length} {selectedIds.length === 1 ? "member" : "members"} selected
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={submitting}
                onClick={onClose}
                className="h-9 rounded-md border border-border bg-surface px-3.5 text-[13px] font-medium text-text-secondary hover:text-text-primary disabled:opacity-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="h-9 rounded-md bg-brand enabled:hover:bg-brand-hover text-brand-text px-4 text-[13px] font-medium shadow-subtle transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                {submitting ? "Creating..." : "Create Group"}
              </button>
            </div>
          </div>
        )}
      </form>
    </Modal>
  );
}

export default NewChatModal;
