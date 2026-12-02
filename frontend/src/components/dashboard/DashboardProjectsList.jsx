import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { AvatarGroup } from "../common/Avatar";
import {
  ChevronRightIcon,
  FolderIcon,
  SearchIcon,
} from "../common/Icons";

const getEntityId = (entity) => {
  if (!entity) return "";
  if (typeof entity === "object") {
    return String(entity._id || entity.id || entity.userId || "").trim();
  }
  return String(entity).trim();
};

export function DashboardProjectsList({
  projects = [],
  tasks = [],
  currentUser,
  onSelectProject,
  title = "Projects",
  subtitle = "Select a project to view tasks, members, and details",
  countSuffix,
  emptyMessage = "No projects available yet.",
  showViewAllLink = true,
}) {
  const [search, setSearch] = useState("");

  const currentUserId = getEntityId(currentUser);
  const isSuperAdmin = currentUser?.role === "superadmin";

  const projectRows = useMemo(() => {
    const now = new Date();
    const tasksByProject = new Map();

    for (const task of tasks) {
      const pid = getEntityId(task.project);
      if (!pid) continue;
      if (!tasksByProject.has(pid)) {
        tasksByProject.set(pid, { total: 0, completed: 0, overdue: 0 });
      }
      const stats = tasksByProject.get(pid);
      stats.total += 1;
      const isDone = task.status === "completed" || task.status === "done";
      if (isDone) {
        stats.completed += 1;
      } else if (task.dueDate && new Date(task.dueDate) < now) {
        stats.overdue += 1;
      }
    }

    return projects.map((proj) => {
      const pId = getEntityId(proj);
      const stats = tasksByProject.get(pId) || { total: 0, completed: 0, overdue: 0 };
      const pct = stats.total > 0 ? Math.round((stats.completed / stats.total) * 100) : 0;

      const isOwner = currentUserId !== "" && getEntityId(proj.owner) === currentUserId;
      const isHead = currentUserId !== "" && getEntityId(proj.projectHead) === currentUserId;

      let roleLabel = "Member";
      let roleTone = "bg-surface-subtle text-text-secondary border-border";

      if (isSuperAdmin) {
        roleLabel = "Super Admin";
        roleTone = "bg-surface-subtle text-text-primary border-border";
      } else if (isOwner) {
        roleLabel = "Owner";
        roleTone = "bg-brand/10 text-brand border-brand/25";
      } else if (isHead) {
        roleLabel = "Project Head";
        roleTone = "bg-accent-subtle/60 text-accent-text border-accent/25";
      }

      const members = Array.isArray(proj.members) ? proj.members : [];
      const ownerName =
        proj.owner?.name?.split(" ")[0] ||
        proj.owner?.email?.split("@")[0] ||
        "";

      return {
        proj,
        pId,
        stats,
        pct,
        roleLabel,
        roleTone,
        members,
        ownerName,
      };
    });
  }, [projects, tasks, currentUserId, isSuperAdmin]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return projectRows;
    return projectRows.filter(({ proj, roleLabel }) => {
      return (
        proj.name?.toLowerCase().includes(q) ||
        proj.description?.toLowerCase().includes(q) ||
        roleLabel.toLowerCase().includes(q)
      );
    });
  }, [projectRows, search]);

  const countText = countSuffix
    ? `${projects.length} ${countSuffix}`
    : `${projects.length} ${projects.length === 1 ? "project" : "projects"}`;

  return (
    <section className="rounded-lg border border-border bg-surface shadow-subtle overflow-hidden text-left">
      {/* Section Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-border px-4 py-3.5 sm:px-5">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <FolderIcon className="w-4 h-4 text-text-secondary shrink-0" />
            <h3 className="text-sm font-semibold text-text-primary truncate">
              {title}
            </h3>
            <span className="rounded-md border border-border bg-surface-subtle px-2 py-0.5 text-[11px] font-medium text-text-secondary shrink-0">
              {countText}
            </span>
          </div>
          <p className="mt-0.5 text-[12px] text-text-secondary">
            {subtitle}
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          {projects.length > 4 && (
            <div className="relative w-full sm:w-52">
              <SearchIcon className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-text-tertiary" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter projects..."
                aria-label="Filter dashboard projects"
                className="h-8 w-full rounded-md border border-border bg-surface-subtle/50 pl-8 pr-2.5 text-xs text-text-primary placeholder:text-text-tertiary outline-none focus:border-brand focus:bg-surface transition-colors"
              />
            </div>
          )}

          {showViewAllLink && (
            <Link
              to="/projects"
              className="inline-flex items-center gap-1 text-[12px] font-medium text-brand hover:underline whitespace-nowrap"
            >
              <span>All projects</span>
              <ChevronRightIcon className="w-3.5 h-3.5" />
            </Link>
          )}
        </div>
      </div>

      {/* Empty State */}
      {projects.length === 0 ? (
        <div className="px-4 py-8 text-center text-sm text-text-secondary">
          {emptyMessage}
        </div>
      ) : filteredRows.length === 0 ? (
        <div className="px-4 py-8 text-center text-sm text-text-secondary">
          <p>No projects match &ldquo;{search}&rdquo;.</p>
          <button
            type="button"
            onClick={() => setSearch("")}
            className="mt-2 text-xs font-medium text-brand hover:underline cursor-pointer"
          >
            Clear filter
          </button>
        </div>
      ) : (
        <div>
          {/* Desktop Column Header */}
          <div className="hidden md:grid md:grid-cols-12 items-center gap-4 border-b border-border-subtle bg-surface-subtle/60 px-5 py-2 text-[11px] font-semibold uppercase tracking-wider text-text-tertiary">
            <div className="col-span-5">Project</div>
            <div className="col-span-2">Role</div>
            <div className="col-span-2">Team</div>
            <div className="col-span-3 text-right pr-6">Progress</div>
          </div>

          {/* Flat Structured List */}
          <ul className="divide-y divide-border-subtle">
            {filteredRows.map(({ proj, pId, stats, pct, roleLabel, roleTone, members, ownerName }) => {
              const handleActivate = () => onSelectProject?.(pId);

              return (
                <li key={pId}>
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={handleActivate}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        handleActivate();
                      }
                    }}
                    className="group flex flex-col gap-2.5 px-4 py-3 sm:px-5 md:grid md:grid-cols-12 md:items-center md:gap-4 hover:bg-surface-subtle/60 focus-visible:bg-surface-subtle/60 focus-visible:outline-none transition-colors cursor-pointer"
                  >
                    {/* Project Name & Description */}
                    <div className="md:col-span-5 min-w-0 flex items-start justify-between gap-2 md:block">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className={`h-2 w-2 rounded-full shrink-0 ${
                              stats.overdue > 0
                                ? "bg-accent"
                                : pct === 100 && stats.total > 0
                                  ? "bg-done"
                                  : "bg-brand"
                            }`}
                          />
                          <h4 className="text-sm font-semibold text-text-primary group-hover:text-brand transition-colors truncate">
                            {proj.name}
                          </h4>
                        </div>
                        <p className="mt-0.5 pl-4 text-[12px] text-text-secondary truncate">
                          {proj.description || "No description provided."}
                        </p>
                      </div>

                      {/* Mobile Role Badge */}
                      <span
                        className={`md:hidden shrink-0 rounded-md border px-2 py-0.5 text-[11px] font-medium ${roleTone}`}
                      >
                        {roleLabel}
                      </span>
                    </div>

                    {/* Desktop Role */}
                    <div className="hidden md:flex md:col-span-2 items-center">
                      <span
                        className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium ${roleTone}`}
                      >
                        {roleLabel}
                      </span>
                    </div>

                    {/* Team */}
                    <div className="hidden md:flex md:col-span-2 items-center gap-2 min-w-0">
                      {members.length > 0 ? (
                        <>
                          <AvatarGroup users={members} max={3} size="xs" />
                          <span className="text-[12px] text-text-secondary whitespace-nowrap">
                            {members.length}
                          </span>
                        </>
                      ) : (
                        <span className="text-[12px] text-text-tertiary truncate">
                          {ownerName ? `Lead: ${ownerName}` : "No members"}
                        </span>
                      )}
                    </div>

                    {/* Progress & Tasks + Chevron */}
                    <div className="md:col-span-3 pl-4 md:pl-0 flex items-center justify-between md:justify-end gap-3">
                      <div className="flex-1 md:flex-initial md:w-44 min-w-0">
                        <div className="flex items-center justify-between gap-2 text-[11px] mb-1">
                          <span className="text-text-secondary truncate">
                            {stats.completed}/{stats.total} tasks
                            {stats.overdue > 0 && (
                              <span className="ml-1.5 font-medium text-accent">
                                • {stats.overdue} overdue
                              </span>
                            )}
                          </span>
                          <span className="font-mono font-semibold text-text-primary shrink-0">
                            {pct}%
                          </span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-surface-subtle overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-300 ${
                              pct === 100 && stats.total > 0 ? "bg-done" : "bg-brand"
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span className="md:hidden text-[11px] text-text-tertiary">
                          {members.length} {members.length === 1 ? "member" : "members"}
                        </span>
                        <ChevronRightIcon className="w-4 h-4 text-text-tertiary group-hover:text-brand group-hover:translate-x-0.5 transition-all" />
                      </div>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}

export default DashboardProjectsList;
