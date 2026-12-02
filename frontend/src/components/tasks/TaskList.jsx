import KanbanBoard from "./KanbanBoard";
import { AvatarGroup } from "../common/Avatar";
import { CheckSquareIcon, CalendarIcon, TrashIcon, FolderIcon } from "../common/Icons";
import Pagination from "../common/Pagination";
import { useAuth } from "../../context/AuthContext";
import { getAssigneeDisplay, getEntityId, getTaskPermissions } from "../../utils/taskPermissions";
import TaskStatusDropdown from "./TaskStatusDropdown";
import TaskPriorityDropdown from "./TaskPriorityDropdown";

export function TaskList({
  tasks = [],
  projects = [],
  user,
  loading = false,
  page = 1,
  totalPages = 1,
  total = 0,
  limit = 20,
  onPageChange,
  onUpdate,
  onDelete,
  onTaskClick,
  onRestrictedClick,
  viewMode = "list",
  hideProjectColumn = false,
}) {
  const { user: authUser } = useAuth();
  const effectiveUser = user || authUser;

  const gridColsClass = hideProjectColumn
    ? "lg:grid-cols-[minmax(0,2.4fr)_132px_106px_minmax(130px,1.1fr)_138px_40px]"
    : "lg:grid-cols-[minmax(0,2.1fr)_126px_102px_minmax(100px,0.9fr)_minmax(125px,1fr)_132px_40px]";

  return (
    <div className="space-y-4">
      {/* Loading state */}
      {loading && tasks.length === 0 ? (
        <div className="flex flex-col items-center justify-center p-12 text-center">
          <div className="h-6 w-6 animate-spin rounded-full border-2 border-brand border-t-transparent" />
          <p className="mt-2.5 text-sm text-text-secondary">Loading tasks...</p>
        </div>
      ) : tasks.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-border bg-surface p-10 text-center shadow-subtle">
          <div className="flex h-10 w-10 items-center justify-center rounded-md bg-surface-subtle text-text-secondary">
            <CheckSquareIcon className="h-5 w-5" />
          </div>
          <h3 className="mt-3 text-sm font-semibold text-text-primary">No tasks found</h3>
          <p className="mt-1 max-w-sm text-[13px] text-text-secondary">
            No tasks match your current filter parameters or search query.
          </p>
        </div>
      ) : viewMode === "kanban" || viewMode === "board" ? (
        <KanbanBoard
          tasks={tasks}
          projects={projects}
          user={user}
          onUpdate={onUpdate}
          onDelete={onDelete}
          onClick={onTaskClick}
        />
      ) : (
        /* Responsive Structured List View */
        <div
          className={`overflow-hidden rounded-lg border border-border bg-surface shadow-subtle transition-opacity duration-150 text-left ${
            loading ? "opacity-60" : "opacity-100"
          }`}
        >
          {/* Desktop Column Header */}
          <div
            className={`hidden lg:grid ${gridColsClass} items-center gap-3 border-b border-border bg-surface-subtle/60 px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-text-tertiary`}
          >
            <div>Task</div>
            <div>Status</div>
            <div>Priority</div>
            {!hideProjectColumn && <div>Project</div>}
            <div>Assignees</div>
            <div>Due date</div>
            <div className="text-right">
              <span className="sr-only">Actions</span>
            </div>
          </div>

          <ul className="divide-y divide-border-subtle">
            {tasks.map((task) => {
              const taskId = task._id || task.id;
              const pId = getEntityId(task.project);
              const proj = projects.find((p) => String(getEntityId(p)) === String(pId));
              const projectName = proj?.name || task.project?.name || "Workspace";

              const {
                canView,
                canChangeStatus,
                canChangePriority,
                canDeleteTask,
              } = getTaskPermissions(task, proj, effectiveUser);

              const {
                assignedUsers,
                fullLabel: allWorkersLabel,
              } = getAssigneeDisplay(task, proj);

              const isDone = task.status === "completed" || task.status === "done";
              const isOverdue =
                task.dueDate && new Date(task.dueDate) < new Date() && !isDone;

              const formattedDate = task.dueDate
                ? new Date(task.dueDate).toLocaleString(undefined, {
                    month: "short",
                    day: "numeric",
                    hour: "numeric",
                    minute: "2-digit",
                  })
                : "No deadline";

              const handleRowClick = () => {
                if (canView && onTaskClick) {
                  onTaskClick(task);
                } else if (!canView && onRestrictedClick) {
                  onRestrictedClick(task);
                }
              };

              return (
                <li key={taskId}>
                  <div
                    role={canView ? "button" : undefined}
                    tabIndex={canView ? 0 : undefined}
                    onClick={handleRowClick}
                    onKeyDown={(e) => {
                      if (canView && (e.key === "Enter" || e.key === " ")) {
                        e.preventDefault();
                        handleRowClick();
                      }
                    }}
                    className={`group flex flex-col gap-2.5 px-4 py-3 lg:grid ${gridColsClass} lg:items-center lg:gap-3 transition-colors ${
                      canView
                        ? "hover:bg-surface-subtle/50 focus-visible:bg-surface-subtle/50 focus-visible:outline-none cursor-pointer"
                        : "opacity-85 cursor-default"
                    }`}
                  >
                    {/* Task Title & Description */}
                    <div className="min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex items-center gap-2">
                          <span
                            className={`h-2 w-2 rounded-full shrink-0 ${
                              isDone
                                ? "bg-done"
                                : isOverdue
                                  ? "bg-accent"
                                  : task.status === "in-progress" || task.status === "testing"
                                    ? "bg-brand"
                                    : "bg-text-tertiary/60"
                            }`}
                          />
                          <span
                            className={`text-sm font-medium truncate transition-colors ${
                              isDone
                                ? "text-text-secondary line-through"
                                : "text-text-primary group-hover:text-brand"
                            }`}
                          >
                            {task.title}
                          </span>
                        </div>

                        {/* Mobile Delete Button */}
                        {canDeleteTask && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (window.confirm(`Delete task "${task.title}"?`)) {
                                onDelete?.(taskId);
                              }
                            }}
                            className="lg:hidden rounded p-1 text-text-tertiary hover:text-[#991B1B] hover:bg-[#FEF2F2] dark:hover:bg-[#3B0D0D] dark:hover:text-[#F87171] transition-colors cursor-pointer shrink-0"
                            title="Delete task"
                            aria-label={`Delete ${task.title}`}
                          >
                            <TrashIcon className="h-4 w-4" />
                          </button>
                        )}
                      </div>

                      {task.description && (
                        <p className="mt-0.5 pl-4 text-[12px] text-text-secondary truncate">
                          {task.description}
                        </p>
                      )}
                    </div>

                    {/* Mobile Controls & Meta */}
                    <div className="flex flex-wrap items-center gap-2 pl-4 lg:hidden">
                      <div onClick={(e) => e.stopPropagation()}>
                        <TaskStatusDropdown
                          status={task.status}
                          canEdit={canChangeStatus}
                          onUpdate={(newStatus) =>
                            onUpdate?.(taskId, { status: newStatus })
                          }
                          size="xs"
                        />
                      </div>

                      <div onClick={(e) => e.stopPropagation()}>
                        <TaskPriorityDropdown
                          priority={task.priority}
                          canEdit={canChangePriority}
                          onUpdate={(newPriority) =>
                            onUpdate?.(taskId, { priority: newPriority })
                          }
                          size="xs"
                        />
                      </div>

                      {!hideProjectColumn &&
                        (projectName === "Extra / General Tasks" ? (
                          <span className="inline-flex items-center rounded border border-brand/25 bg-brand/10 px-1.5 py-0.5 text-[11px] font-medium text-brand">
                            Extra Task
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[12px] text-text-secondary truncate max-w-[150px]">
                            <FolderIcon className="h-3.5 w-3.5 text-text-tertiary shrink-0" />
                            <span className="truncate">{projectName}</span>
                          </span>
                        ))}

                      <span
                        className={`inline-flex items-center gap-1 text-[12px] ${
                          isOverdue
                            ? "text-accent font-semibold"
                            : "text-text-secondary"
                        }`}
                      >
                        <CalendarIcon className="h-3.5 w-3.5 shrink-0" />
                        <span>{formattedDate}</span>
                      </span>

                      {assignedUsers.length > 0 && (
                        <div
                          className="flex items-center gap-1.5 min-w-0"
                          title={allWorkersLabel}
                        >
                          <AvatarGroup users={assignedUsers} size="xs" max={2} />
                          <span className="truncate text-[12px] text-text-secondary max-w-[140px]">
                            {allWorkersLabel}
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Desktop Status */}
                    <div
                      className="hidden lg:block whitespace-nowrap"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <TaskStatusDropdown
                        status={task.status}
                        canEdit={canChangeStatus}
                        onUpdate={(newStatus) =>
                          onUpdate?.(taskId, { status: newStatus })
                        }
                        size="xs"
                      />
                    </div>

                    {/* Desktop Priority */}
                    <div
                      className="hidden lg:block whitespace-nowrap"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <TaskPriorityDropdown
                        priority={task.priority}
                        canEdit={canChangePriority}
                        onUpdate={(newPriority) =>
                          onUpdate?.(taskId, { priority: newPriority })
                        }
                        size="xs"
                      />
                    </div>

                    {/* Desktop Project */}
                    {!hideProjectColumn && (
                      <div className="hidden lg:block text-[12px] text-text-secondary truncate">
                        {projectName === "Extra / General Tasks" ? (
                          <span className="inline-flex items-center rounded border border-brand/25 bg-brand/10 px-1.5 py-0.5 text-[11px] font-medium text-brand">
                            Extra Task
                          </span>
                        ) : (
                          projectName
                        )}
                      </div>
                    )}

                    {/* Desktop Assignees */}
                    <div className="hidden lg:flex items-center min-w-0">
                      {assignedUsers.length > 0 ? (
                        <div
                          className="flex items-center gap-1.5 min-w-0"
                          title={allWorkersLabel}
                        >
                          <AvatarGroup users={assignedUsers} size="xs" max={2} />
                          <span className="truncate text-[12px] font-medium text-text-primary">
                            {allWorkersLabel}
                          </span>
                        </div>
                      ) : (
                        <span className="text-[12px] text-text-tertiary">Unassigned</span>
                      )}
                    </div>

                    {/* Desktop Due Date */}
                    <div className="hidden lg:flex items-center whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1.5 text-[12px] font-medium ${
                          isOverdue
                            ? "text-accent font-semibold"
                            : "text-text-secondary"
                        }`}
                      >
                        <CalendarIcon className="h-3.5 w-3.5 shrink-0" />
                        <span>{formattedDate}</span>
                      </span>
                    </div>

                    {/* Desktop Actions */}
                    <div
                      className="hidden lg:flex justify-end"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {canDeleteTask && (
                        <button
                          type="button"
                          onClick={() => {
                            if (window.confirm(`Delete task "${task.title}"?`)) {
                              onDelete?.(taskId);
                            }
                          }}
                          className="rounded p-1 text-text-tertiary hover:text-[#991B1B] hover:bg-[#FEF2F2] dark:hover:bg-[#3B0D0D] dark:hover:text-[#F87171] transition-colors cursor-pointer"
                          title="Delete task"
                          aria-label={`Delete ${task.title}`}
                        >
                          <TrashIcon className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {/* Pagination: rendered for List/Table views when onPageChange is provided */}
      {viewMode !== "kanban" && viewMode !== "board" && onPageChange && total > 0 && (
        <Pagination
          page={page}
          totalPages={totalPages}
          total={total}
          limit={limit}
          loading={loading}
          onPageChange={onPageChange}
        />
      )}
    </div>
  );
}

export default TaskList;
