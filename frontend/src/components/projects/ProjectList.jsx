import { useState } from "react";
import { AvatarGroup } from "../common/Avatar";
import Modal from "../common/Modal";
import Alert from "../common/Alert";
import {
  FolderIcon,
  UsersIcon,
  EditIcon,
  TrashIcon,
  SearchIcon,
  ChevronRightIcon,
  CalendarIcon,
} from "../common/Icons";
import MemberManagementModal from "./MemberManagementModal";
import { useAuth } from "../../context/AuthContext";

export function ProjectList({
  projects = [],
  tasks = [],
  user,
  loading = false,
  onRefresh,
  onSelectProject,
  onUpdateProject,
  onDeleteProject,
  onAddMember,
  onRemoveMember,
  onAssignProjectHead,
  onRemoveProjectHead,
}) {
  const [search, setSearch] = useState("");
  const [editingProject, setEditingProject] = useState(null);
  const [editForm, setEditForm] = useState({ name: "", description: "" });
  const [updating, setUpdating] = useState(false);
  const [manageMembersProject, setManageMembersProject] = useState(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const { user: authUser } = useAuth();
  const effectiveUser = user || authUser;
  const getEntityId = (entity) => {
    if (!entity) return "";
    if (typeof entity === "object") {
      return String(entity._id || entity.id || entity.userId || "").trim();
    }
    return String(entity).trim();
  };
  const getId = getEntityId;

  const isSuperAdmin = effectiveUser?.role === "superadmin";
  const userId = getEntityId(effectiveUser);

  const isProjectOwner = (p) =>
    userId !== "" && getId(p?.owner) === userId;

  const isProjectHead = (p) =>
    userId !== "" && getId(p?.projectHead) === userId;


  const canManage = (p) => isSuperAdmin || isProjectOwner(p);

  // Filter projects by search
  const filteredProjects = projects.filter((p) => {
    const q = search.toLowerCase().trim();
    if (!q) return true;
    return (
      p.name?.toLowerCase().includes(q) ||
      p.description?.toLowerCase().includes(q) ||
      p.owner?.name?.toLowerCase().includes(q) ||
      p.owner?.email?.toLowerCase().includes(q)
    );
  });

  const handleEditClick = (e, p) => {
    e.stopPropagation();
    setEditingProject(p);
    setEditForm({
      name: p.name || "",
      description: p.description || "",
    });
    setError("");
    setSuccess("");
  };

  const handleUpdate = async (e) => {
    e.preventDefault();
    if (!editingProject) return;

    setError("");
    setSuccess("");
    setUpdating(true);

    try {
      const pId = getId(editingProject);
      await onUpdateProject?.(pId, {
        name: editForm.name.trim(),
        description: editForm.description.trim(),
      });
      setSuccess("Project updated successfully.");
      setEditingProject(null);
      await onRefresh?.();
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || "Failed to update project.");
    } finally {
      setUpdating(false);
    }
  };

  return (
    <div className="space-y-4 text-left">
      {/* Search Bar & Counter */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-md">
          <SearchIcon className="absolute left-3 top-2.5 h-4 w-4 text-text-tertiary" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search projects by name, description, owner..."
            className="h-9 w-full rounded-md border border-border bg-surface py-1.5 pl-9 pr-3 text-sm text-text-primary placeholder:text-text-tertiary outline-none focus:border-brand focus:ring-1 focus:ring-brand transition-colors shadow-subtle"
          />
        </div>

        <div className="text-[13px] text-text-secondary">
          Showing <span className="font-semibold text-text-primary">{filteredProjects.length}</span> of{" "}
          <span className="font-semibold text-text-primary">{projects.length}</span> {projects.length === 1 ? "project" : "projects"}
        </div>
      </div>

      {error && <Alert type="error" message={error} />}
      {success && <Alert type="success" message={success} />}

      {/* Responsive List or Empty State */}
      {loading && projects.length === 0 ? (
        <div className="flex flex-col items-center justify-center p-14 text-center">
          <div className="h-6 w-6 animate-spin rounded-full border-2 border-brand border-t-transparent" />
          <p className="mt-2.5 text-sm text-text-secondary">Loading projects...</p>
        </div>
      ) : filteredProjects.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-border bg-surface p-10 text-center shadow-subtle">
          <div className="flex h-10 w-10 items-center justify-center rounded-md bg-surface-subtle text-text-secondary">
            <FolderIcon className="h-5 w-5" />
          </div>
          <h3 className="mt-3 text-sm font-semibold text-text-primary">
            {search ? "No matching projects" : "No projects yet"}
          </h3>
          <p className="mt-1 max-w-sm text-[13px] text-text-secondary">
            {search
              ? "Try adjusting your search query."
              : "No projects yet. Create one to start adding tasks."}
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border border-border bg-surface shadow-subtle">
          {/* Desktop Column Header */}
          <div className="hidden lg:grid lg:grid-cols-[minmax(0,2.4fr)_110px_minmax(130px,1.15fr)_minmax(150px,1.3fr)_120px] items-center gap-4 border-b border-border bg-surface-subtle/60 px-5 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-text-tertiary">
            <div>Project</div>
            <div>Role</div>
            <div>Team &amp; Lead</div>
            <div>Progress</div>
            <div className="text-right">Actions</div>
          </div>

          <ul className="divide-y divide-border-subtle">
            {filteredProjects.map((project) => {
              const pId = getId(project);
              const owner = project.owner;
              const ownerName =
                owner?.name?.split(" ")[0] || owner?.email?.split("@")[0] || "User";
              const members = Array.isArray(project.members) ? project.members : [];
              const canEdit = canManage(project);
              const isOwner = isProjectOwner(project);
              const isHead = isProjectHead(project);

              // Calculate task progress for this project
              const now = new Date();
              const projTasks = tasks.filter(
                (t) => String(getId(t.project)) === String(pId)
              );
              const totalProjTasks = projTasks.length;
              const doneProjTasks = projTasks.filter(
                (t) => t.status === "completed" || t.status === "done"
              ).length;
              const overdueProjTasks = projTasks.filter(
                (t) =>
                  t.dueDate &&
                  new Date(t.dueDate) < now &&
                  t.status !== "completed" &&
                  t.status !== "done"
              ).length;
              const progress =
                totalProjTasks > 0
                  ? Math.round((doneProjTasks / totalProjTasks) * 100)
                  : 0;

              const roleLabel = isOwner
                ? "Owner"
                : isHead
                  ? "Project Head"
                  : "Member";
              const roleClass = isOwner
                ? "bg-brand/10 text-brand border-brand/25"
                : isHead
                  ? "bg-accent-subtle/60 text-accent-text border-accent/25"
                  : "bg-surface-subtle text-text-secondary border-border";

              const createdDateLabel = project.createdAt
                ? new Date(project.createdAt).toLocaleDateString()
                : "Active";

              const handleOpen = () => onSelectProject?.(project);

              const actionButtons = (
                <div
                  className="flex items-center justify-end gap-1 shrink-0"
                  onClick={(e) => e.stopPropagation()}
                >
                  {canEdit && (
                    <button
                      type="button"
                      onClick={(e) => handleEditClick(e, project)}
                      className="rounded-md p-1.5 text-text-tertiary hover:bg-surface-subtle hover:text-text-primary transition-colors cursor-pointer"
                      title="Edit project"
                      aria-label={`Edit ${project.name}`}
                    >
                      <EditIcon className="h-3.5 w-3.5" />
                    </button>
                  )}

                  {canEdit && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setManageMembersProject(project);
                      }}
                      className="rounded-md p-1.5 text-text-tertiary hover:bg-surface-subtle hover:text-text-primary transition-colors cursor-pointer"
                      title="Manage members"
                      aria-label={`Manage members for ${project.name}`}
                    >
                      <UsersIcon className="h-3.5 w-3.5" />
                    </button>
                  )}

                  {canEdit && (
                    <button
                      type="button"
                      onClick={async (e) => {
                        e.stopPropagation();
                        const confirmed = window.confirm(
                          `Delete project "${project.name}" and all associated tasks?`
                        );
                        if (confirmed) {
                          await onDeleteProject?.(pId);
                        }
                      }}
                      className="rounded-md p-1.5 text-text-tertiary hover:bg-[#FEF2F2] hover:text-[#991B1B] dark:hover:bg-[#3B0D0D] dark:hover:text-[#F87171] transition-colors cursor-pointer"
                      title="Delete project"
                      aria-label={`Delete ${project.name}`}
                    >
                      <TrashIcon className="h-3.5 w-3.5" />
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleOpen();
                    }}
                    className="rounded-md p-1 text-text-tertiary group-hover:text-brand group-hover:translate-x-0.5 transition-all cursor-pointer"
                    title="Open project"
                    aria-label={`Open ${project.name}`}
                  >
                    <ChevronRightIcon className="h-4 w-4" />
                  </button>
                </div>
              );

              return (
                <li key={pId}>
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={handleOpen}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        handleOpen();
                      }
                    }}
                    className="group flex flex-col gap-3 px-4 py-3.5 sm:px-5 lg:grid lg:grid-cols-[minmax(0,2.4fr)_110px_minmax(130px,1.15fr)_minmax(150px,1.3fr)_120px] lg:items-center lg:gap-4 hover:bg-surface-subtle/50 focus-visible:bg-surface-subtle/50 focus-visible:outline-none transition-colors cursor-pointer text-left"
                  >
                    {/* Project Name, Description & Date */}
                    <div className="min-w-0">
                      <div className="flex items-start justify-between gap-2 lg:block">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className={`h-2 w-2 rounded-full shrink-0 ${
                                overdueProjTasks > 0
                                  ? "bg-accent"
                                  : progress === 100 && totalProjTasks > 0
                                    ? "bg-done"
                                    : "bg-brand"
                              }`}
                            />
                            <h3 className="text-sm font-semibold text-text-primary group-hover:text-brand transition-colors truncate font-heading">
                              {project.name}
                            </h3>
                            <span className="hidden sm:inline-flex items-center gap-1 text-[11px] text-text-tertiary shrink-0">
                              <CalendarIcon className="w-3 h-3" />
                              <span>{createdDateLabel}</span>
                            </span>
                          </div>
                          <p className="mt-0.5 pl-4 text-[12px] text-text-secondary truncate">
                            {project.description || "No project description provided."}
                          </p>
                        </div>

                        {/* Mobile/Tablet Role Badge */}
                        <span
                          className={`lg:hidden shrink-0 rounded-md border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap ${roleClass}`}
                        >
                          {roleLabel}
                        </span>
                      </div>
                    </div>

                    {/* Desktop Role */}
                    <div className="hidden lg:flex items-center">
                      <span
                        className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap ${roleClass}`}
                      >
                        {roleLabel}
                      </span>
                    </div>

                    {/* Desktop Team & Lead */}
                    <div className="hidden lg:flex flex-col gap-1 min-w-0">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <AvatarGroup users={members} max={3} size="xs" />
                        <span className="text-[12px] text-text-secondary whitespace-nowrap">
                          {members.length} {members.length === 1 ? "member" : "members"}
                        </span>
                      </div>
                      <span className="text-[11px] text-text-tertiary truncate">
                        Lead: <span className="font-medium text-text-secondary">{ownerName}</span>
                      </span>
                    </div>

                    {/* Progress Bar & Task Ratio */}
                    <div className="pl-4 lg:pl-0 min-w-0">
                      <div className="flex items-center justify-between gap-2 text-[11px] mb-1">
                        <span className="text-text-secondary truncate">
                          {totalProjTasks > 0
                            ? `${doneProjTasks}/${totalProjTasks} tasks`
                            : "No tasks yet"}
                          {overdueProjTasks > 0 && (
                            <span className="ml-1.5 font-medium text-accent">
                              • {overdueProjTasks} overdue
                            </span>
                          )}
                        </span>
                        <span className="font-mono font-semibold text-text-primary shrink-0">
                          {progress}%
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-surface-subtle overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${
                            progress === 100 && totalProjTasks > 0 ? "bg-done" : "bg-brand"
                          }`}
                          style={{ width: `${progress}%` }}
                        />
                      </div>
                    </div>

                    {/* Mobile/Tablet Meta + Actions Row */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pl-4 pt-1 border-t border-border-subtle/70 lg:hidden">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-text-secondary">
                        <div className="flex items-center gap-1.5">
                          <AvatarGroup users={members} max={3} size="xs" />
                          <span>
                            {members.length} {members.length === 1 ? "member" : "members"}
                          </span>
                        </div>
                        <span className="text-text-tertiary">
                          Lead: <span className="font-medium text-text-primary">{ownerName}</span>
                        </span>
                        <span className="sm:hidden inline-flex items-center gap-1 text-[11px] text-text-tertiary">
                          <CalendarIcon className="w-3 h-3" />
                          <span>{createdDateLabel}</span>
                        </span>
                      </div>

                      {actionButtons}
                    </div>

                    {/* Desktop Actions */}
                    <div className="hidden lg:flex items-center justify-end">
                      {actionButtons}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {/* Edit Project Modal */}
      {editingProject && (
        <Modal
          isOpen={Boolean(editingProject)}
          onClose={() => setEditingProject(null)}
          title="Edit project"
          subtitle="Modify project title and description"
        >
          <form onSubmit={handleUpdate} className="space-y-4">
            <div>
              <label className="block text-[13px] font-medium text-text-secondary mb-1">
                Project name
              </label>
              <input
                type="text"
                required
                maxLength={50}
                value={editForm.name}
                onChange={(e) => setEditForm((prev) => ({ ...prev, name: e.target.value }))}
                className="h-9 w-full rounded-md border border-border bg-surface px-3 text-sm text-text-primary outline-none focus:border-brand focus:ring-1 focus:ring-brand transition-colors shadow-subtle"
              />
            </div>

            <div>
              <label className="block text-[13px] font-medium text-text-secondary mb-1">
                Description
              </label>
              <textarea
                rows={3}
                value={editForm.description}
                onChange={(e) => setEditForm((prev) => ({ ...prev, description: e.target.value }))}
                className="w-full rounded-md border border-border bg-surface p-3 text-sm text-text-primary outline-none focus:border-brand focus:ring-1 focus:ring-brand transition-colors resize-none shadow-subtle"
              />
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-border">
              <button
                type="button"
                onClick={() => setEditingProject(null)}
                className="h-9 rounded-md border border-border bg-surface px-3.5 text-[13px] font-medium text-text-primary hover:bg-surface-subtle transition-colors shadow-subtle cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={updating}
                className="h-9 rounded-md bg-brand hover:bg-brand-hover px-4 text-[13px] font-medium text-brand-text shadow-subtle transition-colors disabled:opacity-50 cursor-pointer"
              >
                {updating ? "Saving..." : "Save changes"}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Member Management Modal */}
      {manageMembersProject && (
        <MemberManagementModal
          isOpen={Boolean(manageMembersProject)}
          onClose={() => setManageMembersProject(null)}
          project={manageMembersProject}
          currentUser={user}
          canManage={canManage(manageMembersProject)}
          onAddMember={onAddMember}
          onRemoveMember={onRemoveMember}
          canRemoveMember={canManage(manageMembersProject)}
          onAssignProjectHead={onAssignProjectHead}
          onRemoveProjectHead={onRemoveProjectHead}
        />
      )}
    </div>
  );
}

export default ProjectList;
