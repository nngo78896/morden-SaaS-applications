/**
 * TASKFLOW — Task Management (List View, Kanban Drag & Drop, Modal CRUD)
 */
(function (global) {
  'use strict';

  const {
    escapeHTML,
    formatDateShort,
    formatDateDisplay,
    getAssigneeAvatar,
    getTodayISO,
    isTaskOverdue,
    generateId,
    refreshIcons,
    showToast,
    saveState,
    recordActivity,
    formatMinutesShort,
    formatLiveElapsed,
  } = global.TaskFlow.Storage;

  const STATUS_LABELS = {
    todo: 'To Do',
    in_progress: 'In Progress',
    review: 'Review',
    completed: 'Completed',
  };

  const KANBAN_COLUMNS = [
    { key: 'todo', label: 'TO DO' },
    { key: 'in_progress', label: 'IN PROGRESS' },
    { key: 'review', label: 'REVIEW' },
    { key: 'completed', label: 'COMPLETED' },
  ];

  const PRIORITY_LABELS = {
    high: 'High',
    medium: 'Medium',
    low: 'Low',
  };

  const PRIORITY_WEIGHT = {
    high: 3,
    medium: 2,
    low: 1,
  };

  const FLAG_COLORS = ['', '#6366F1', '#10B981', '#F59E0B', '#EC4899', '#0EA5E9'];

  const FLAG_LABELS = {
    '': 'No flag',
    '#6366F1': 'Indigo flag',
    '#10B981': 'Emerald flag',
    '#F59E0B': 'Amber flag',
    '#EC4899': 'Pink flag',
    '#0EA5E9': 'Sky flag',
  };

  let draggedTaskId = null;
  let draftSubtasks = [];
  let draftTags = [];

  function renderSubtaskSummary(task) {
    const subtasks = Array.isArray(task.subtasks) ? task.subtasks : [];
    if (subtasks.length === 0) return '';
    const done = subtasks.filter((s) => s.completed).length;
    const allDone = done === subtasks.length;
    return `
      <span class="subtask-meta-chip ${allDone ? 'is-all-done' : ''}" title="${done} of ${subtasks.length} subtasks completed">
        <i data-lucide="list-checks"></i>
        <span>${done}/${subtasks.length}</span>
      </span>
    `;
  }

  function renderTimeSummary(task) {
    const estHours = Number(task.estimatedHours) || 0;
    const loggedMins = Number(task.loggedMinutes) || 0;
    if (estHours <= 0 && loggedMins <= 0) return '';

    const overEstimate = estHours > 0 && loggedMins > estHours * 60;
    const estText = estHours > 0 ? `${estHours}h est` : '';
    const loggedText = loggedMins > 0 ? formatMinutesShort(loggedMins) : '0m';
    const label = estHours > 0 ? `${loggedText} / ${estText}` : `${loggedText} logged`;

    return `
      <span class="time-chip ${overEstimate ? 'is-over-estimate' : ''}" title="Time logged vs estimated effort">
        <i data-lucide="clock"></i>
        <span>${escapeHTML(label)}</span>
      </span>
    `;
  }

  function renderTimerButton(task) {
    const isRunning = typeof task.activeTimerStartedAt === 'number' && task.activeTimerStartedAt > 0;
    if (isRunning) {
      return `
        <button
          type="button"
          class="timer-toggle-btn is-running"
          data-action="toggle-timer"
          data-task-id="${escapeHTML(task.id)}"
          aria-label="Stop timer for ${escapeHTML(task.title)}"
          title="Stop timer &amp; log time"
        >
          <i data-lucide="square"></i>
          <span data-timer-display="${escapeHTML(task.id)}">${formatLiveElapsed(task.activeTimerStartedAt)}</span>
        </button>
      `;
    }
    return `
      <button
        type="button"
        class="timer-toggle-btn"
        data-action="toggle-timer"
        data-task-id="${escapeHTML(task.id)}"
        aria-label="Start timer for ${escapeHTML(task.title)}"
        title="Start task timer"
      >
        <i data-lucide="play"></i>
        <span>Timer</span>
      </button>
    `;
  }

  function renderTaskFlagButton(task) {
    const flag = typeof task.colorFlag === 'string' && FLAG_COLORS.includes(task.colorFlag)
      ? task.colorFlag
      : '';
    const flagLabel = FLAG_LABELS[flag] || 'Color flag';
    const iconStyle = flag
      ? `style="color:${escapeHTML(flag)}; fill:${escapeHTML(flag)};"`
      : '';

    return `
      <button
        type="button"
        class="flag-btn ${flag ? 'is-flagged' : ''}"
        data-action="cycle-flag"
        data-task-id="${escapeHTML(task.id)}"
        aria-label="Cycle color flag for ${escapeHTML(task.title)} (${flagLabel})"
        title="${escapeHTML(flagLabel)} · Click to cycle"
      >
        <i data-lucide="flag" ${iconStyle}></i>
      </button>
    `;
  }

  function renderTaskTags(task, activeTag) {
    const tags = Array.isArray(task.tags) ? task.tags.filter(Boolean) : [];
    if (tags.length === 0) return '';

    const chips = tags
      .map((tag) => {
        const isActive = activeTag && activeTag !== 'all' && activeTag === tag;
        return `
          <button
            type="button"
            class="task-tag-chip ${isActive ? 'is-active' : ''}"
            data-action="filter-tag"
            data-tag="${escapeHTML(tag)}"
            title="${isActive ? 'Clear tag filter' : `Filter by ${escapeHTML(tag)}`}"
          >${escapeHTML(tag)}</button>
        `;
      })
      .join('');

    return `<div class="task-tags-row">${chips}</div>`;
  }

  function getProjectMap(state) {
    const map = new Map();
    for (const p of state.projects) {
      map.set(p.id, p);
    }
    return map;
  }

  function getWorkspaceScopedTasks(state) {
    if (!state.activeWorkspace || state.activeWorkspace === 'all') {
      return state.tasks;
    }
    const allowedProjectIds = new Set(
      state.projects
        .filter((p) => p.workspace === state.activeWorkspace)
        .map((p) => p.id)
    );
    return state.tasks.filter((t) => allowedProjectIds.has(t.projectId));
  }

  function filterAndSortTasks(tasks, filters) {
    const query = (filters.search || '').trim().toLowerCase();

    const filtered = tasks.filter((task) => {
      if (filters.status && filters.status !== 'all' && task.status !== filters.status) {
        return false;
      }
      if (filters.priority && filters.priority !== 'all' && task.priority !== filters.priority) {
        return false;
      }
      if (filters.projectId && filters.projectId !== 'all' && task.projectId !== filters.projectId) {
        return false;
      }
      if (filters.tag && filters.tag !== 'all') {
        const taskTags = Array.isArray(task.tags) ? task.tags : [];
        if (!taskTags.includes(filters.tag)) return false;
      }
      if (query) {
        const tagsStr = Array.isArray(task.tags) ? task.tags.join(' ') : '';
        const hay = `${task.title} ${task.description || ''} ${task.assignee || ''} ${tagsStr}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });

    const sortBy = filters.sortBy || 'due_asc';
    filtered.sort((a, b) => {
      if (sortBy === 'due_asc') {
        return (a.dueDate || '9999-12-31').localeCompare(b.dueDate || '9999-12-31');
      }
      if (sortBy === 'due_desc') {
        return (b.dueDate || '0000-01-01').localeCompare(a.dueDate || '0000-01-01');
      }
      if (sortBy === 'priority_desc') {
        const diff = (PRIORITY_WEIGHT[b.priority] || 0) - (PRIORITY_WEIGHT[a.priority] || 0);
        if (diff !== 0) return diff;
        return (a.dueDate || '9999-12-31').localeCompare(b.dueDate || '9999-12-31');
      }
      if (sortBy === 'title_asc') {
        return a.title.localeCompare(b.title);
      }
      return 0;
    });

    return filtered;
  }

  function populateProjectFilterDropdown(state, selectedProjectId) {
    const select = document.getElementById('tasksProjectFilter');
    if (!select) return;

    const scopedProjects =
      state.activeWorkspace === 'all'
        ? state.projects
        : state.projects.filter((p) => p.workspace === state.activeWorkspace);

    const options = ['<option value="all">All Projects</option>'];
    for (const project of scopedProjects) {
      options.push(
        `<option value="${escapeHTML(project.id)}">${escapeHTML(project.name)}</option>`
      );
    }
    select.innerHTML = options.join('');
    select.value = scopedProjects.some((p) => p.id === selectedProjectId)
      ? selectedProjectId
      : 'all';
  }

  function populateTagFilterDropdown(tasks, selectedTag) {
    const select = document.getElementById('tasksTagFilter');
    if (!select) return;

    const tagSet = new Set();
    for (const task of tasks) {
      if (Array.isArray(task.tags)) {
        for (const tag of task.tags) {
          if (tag) tagSet.add(tag);
        }
      }
    }

    const sortedTags = Array.from(tagSet).sort((a, b) => a.localeCompare(b));
    const options = ['<option value="all">All Tags</option>'];
    for (const tag of sortedTags) {
      options.push(`<option value="${escapeHTML(tag)}">${escapeHTML(tag)}</option>`);
    }
    select.innerHTML = options.join('');
    select.value = sortedTags.includes(selectedTag) ? selectedTag : 'all';
  }

  function renderPriorityBadge(priority) {
    const label = PRIORITY_LABELS[priority] || 'Medium';
    return `<span class="badge priority-${escapeHTML(priority)}">${escapeHTML(label)}</span>`;
  }

  function renderStatusBadge(status) {
    const label = STATUS_LABELS[status] || 'To Do';
    return `<span class="badge status-${escapeHTML(status)}">${escapeHTML(label)}</span>`;
  }

  function renderProjectLabel(project) {
    if (!project) {
      return '<span class="project-inline-label"><span class="project-dot" style="background:#94A3B8;"></span>Unassigned</span>';
    }
    return `
      <span class="project-inline-label">
        <span class="project-dot" style="background:${escapeHTML(project.color)};"></span>
        <span>${escapeHTML(project.name)}</span>
      </span>
    `;
  }

  function renderStatusSelect(task, extraClass = '') {
    const cls = extraClass ? `status-inline-select ${extraClass}` : 'status-inline-select';
    return `
      <select
        class="${cls}"
        data-action="change-status"
        data-task-id="${escapeHTML(task.id)}"
        aria-label="Status for ${escapeHTML(task.title)}"
      >
        <option value="todo" ${task.status === 'todo' ? 'selected' : ''}>To Do</option>
        <option value="in_progress" ${task.status === 'in_progress' ? 'selected' : ''}>In Progress</option>
        <option value="review" ${task.status === 'review' ? 'selected' : ''}>Review</option>
        <option value="completed" ${task.status === 'completed' ? 'selected' : ''}>Completed</option>
      </select>
    `;
  }

  function renderListView(container, tasks, projectMap, activeTag = 'all') {
    if (!container) return;

    if (tasks.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <div class="empty-state-icon"><i data-lucide="inbox"></i></div>
          <div class="empty-state-title">No matching tasks found</div>
          <div class="empty-state-desc">Try clearing active filters or create a new task to get started.</div>
          <button type="button" class="btn btn-primary btn-sm" data-action="create-task">
            <i data-lucide="plus"></i>
            <span>Add Task</span>
          </button>
        </div>
      `;
      refreshIcons();
      return;
    }

    const desktopRows = tasks
      .map((task) => {
        const project = projectMap.get(task.projectId);
        const overdue = isTaskOverdue(task);
        const checked = task.status === 'completed' ? 'checked' : '';
        const completedClass = task.status === 'completed' ? 'is-completed' : '';

        return `
          <tr data-task-id="${escapeHTML(task.id)}">
            <td>
              <input
                type="checkbox"
                class="task-checkbox"
                data-action="toggle-complete"
                data-task-id="${escapeHTML(task.id)}"
                aria-label="Mark ${escapeHTML(task.title)} as completed"
                ${checked}
              />
            </td>
            <td>
              <div class="task-title-cell">
                <div class="task-title-line">
                  ${renderTaskFlagButton(task)}
                  <span class="task-row-title ${completedClass}">${escapeHTML(task.title)}</span>
                </div>
                <span class="task-row-sub" style="display:inline-flex; align-items:center; gap:8px; flex-wrap:wrap;">
                  <span>${escapeHTML(task.assignee || 'Alex')}</span>
                  ${renderSubtaskSummary(task)}
                  ${renderTimeSummary(task)}
                </span>
                ${renderTaskTags(task, activeTag)}
              </div>
            </td>
            <td>${renderProjectLabel(project)}</td>
            <td>${renderPriorityBadge(task.priority)}</td>
            <td>
              <span class="date-cell ${overdue ? 'is-overdue' : ''}">
                ${escapeHTML(formatDateDisplay(task.dueDate))}${overdue ? ' (Overdue)' : ''}
              </span>
            </td>
            <td>
              ${renderStatusSelect(task)}
            </td>
            <td>
              <div class="table-actions">
                ${renderTimerButton(task)}
                <button
                  type="button"
                  class="icon-btn"
                  data-action="edit-task"
                  data-task-id="${escapeHTML(task.id)}"
                  aria-label="Edit ${escapeHTML(task.title)}"
                  title="Edit task"
                >
                  <i data-lucide="pencil"></i>
                </button>
                <button
                  type="button"
                  class="icon-btn icon-btn-danger"
                  data-action="delete-task"
                  data-task-id="${escapeHTML(task.id)}"
                  aria-label="Delete ${escapeHTML(task.title)}"
                  title="Delete task"
                >
                  <i data-lucide="trash-2"></i>
                </button>
              </div>
            </td>
          </tr>
        `;
      })
      .join('');

    const mobileCards = tasks
      .map((task) => {
        const project = projectMap.get(task.projectId);
        const overdue = isTaskOverdue(task);
        const checked = task.status === 'completed' ? 'checked' : '';
        const completedClass = task.status === 'completed' ? 'is-completed' : '';

        return `
          <div class="mobile-task-card" data-task-id="${escapeHTML(task.id)}">
            <div class="mobile-task-card-top">
              <div class="mobile-task-card-left">
                <input
                  type="checkbox"
                  class="task-checkbox"
                  data-action="toggle-complete"
                  data-task-id="${escapeHTML(task.id)}"
                  aria-label="Mark ${escapeHTML(task.title)} as completed"
                  ${checked}
                />
                <div>
                  <div class="task-title-line">
                    ${renderTaskFlagButton(task)}
                    <div class="task-row-title ${completedClass}">${escapeHTML(task.title)}</div>
                  </div>
                  <div class="task-row-sub">${renderProjectLabel(project)}</div>
                </div>
              </div>
              <div class="table-actions">
                <button
                  type="button"
                  class="icon-btn"
                  data-action="edit-task"
                  data-task-id="${escapeHTML(task.id)}"
                  aria-label="Edit ${escapeHTML(task.title)}"
                >
                  <i data-lucide="pencil"></i>
                </button>
                <button
                  type="button"
                  class="icon-btn icon-btn-danger"
                  data-action="delete-task"
                  data-task-id="${escapeHTML(task.id)}"
                  aria-label="Delete ${escapeHTML(task.title)}"
                >
                  <i data-lucide="trash-2"></i>
                </button>
              </div>
            </div>
            ${renderTaskTags(task, activeTag)}
            <div class="mobile-task-card-meta">
              ${renderPriorityBadge(task.priority)}
              ${renderStatusSelect(task)}
              <span class="date-cell ${overdue ? 'is-overdue' : ''}">
                ${escapeHTML(formatDateShort(task.dueDate))}
              </span>
              ${renderTimeSummary(task)}
              ${renderTimerButton(task)}
            </div>
          </div>
        `;
      })
      .join('');

    container.innerHTML = `
      <div class="desktop-table-wrap table-responsive">
        <table class="data-table">
          <thead>
            <tr>
              <th style="width: 44px;"><span class="sr-only">Done</span></th>
              <th>Task Title</th>
              <th>Project</th>
              <th>Priority</th>
              <th>Due Date</th>
              <th>Status</th>
              <th style="width: 96px;">Actions</th>
            </tr>
          </thead>
          <tbody>
            ${desktopRows}
          </tbody>
        </table>
      </div>
      <div class="mobile-task-cards">
        ${mobileCards}
      </div>
    `;
    refreshIcons();
  }

  function renderKanbanView(container, tasks, projectMap, activeTag = 'all') {
    if (!container) return;

    const columnsHTML = KANBAN_COLUMNS.map((col) => {
      const colTasks = tasks.filter((t) => t.status === col.key);
      const cardsHTML = colTasks
        .map((task) => {
          const project = projectMap.get(task.projectId);
          const overdue = isTaskOverdue(task);
          const completedClass = task.status === 'completed' ? 'is-completed' : '';
          const avatarUrl = getAssigneeAvatar(task.assignee);

          return `
            <article
              class="kanban-card"
              draggable="true"
              data-task-id="${escapeHTML(task.id)}"
              tabindex="0"
              aria-label="${escapeHTML(task.title)}, priority ${escapeHTML(task.priority)}"
            >
              <div class="kanban-card-top">
                <div class="kanban-card-badges">
                  ${renderPriorityBadge(task.priority)}
                  ${renderTaskFlagButton(task)}
                </div>
                <div class="table-actions">
                  <button
                    type="button"
                    class="icon-btn"
                    data-action="edit-task"
                    data-task-id="${escapeHTML(task.id)}"
                    aria-label="Edit ${escapeHTML(task.title)}"
                    title="Edit task"
                  >
                    <i data-lucide="pencil"></i>
                  </button>
                  <button
                    type="button"
                    class="icon-btn icon-btn-danger"
                    data-action="delete-task"
                    data-task-id="${escapeHTML(task.id)}"
                    aria-label="Delete ${escapeHTML(task.title)}"
                    title="Delete task"
                  >
                    <i data-lucide="trash-2"></i>
                  </button>
                </div>
              </div>
              <div class="kanban-card-title ${completedClass}">${escapeHTML(task.title)}</div>
              ${
                task.description
                  ? `<p class="kanban-card-desc">${escapeHTML(task.description)}</p>`
                  : ''
              }
              <div class="kanban-card-triage">
                ${renderProjectLabel(project)}
                ${renderStatusSelect(task, 'kanban-status-select')}
              </div>
              ${renderTaskTags(task, activeTag)}
              <div class="kanban-card-footer">
                <div class="kanban-card-meta" style="flex-wrap:wrap; gap:6px 8px;">
                  <span class="date-cell ${overdue ? 'is-overdue' : ''}">
                    ${escapeHTML(formatDateShort(task.dueDate))}
                  </span>
                  ${renderSubtaskSummary(task)}
                  ${renderTimeSummary(task)}
                  ${renderTimerButton(task)}
                </div>
                <span class="assignee-chip" title="Assigned to ${escapeHTML(task.assignee || 'Alex')}">
                  <img
                    class="assignee-avatar-sm"
                    src="${escapeHTML(avatarUrl)}"
                    alt="${escapeHTML(task.assignee || 'Alex')} avatar"
                    referrerpolicy="no-referrer"
                  />
                </span>
              </div>
            </article>
          `;
        })
        .join('');

      return `
        <section class="kanban-column" data-status="${col.key}" aria-label="${col.label} column">
          <div class="kanban-col-header">
            <div class="kanban-col-title-wrap">
              <h3 class="kanban-col-title">${col.label}</h3>
              <span class="kanban-col-count tabular-nums">${colTasks.length}</span>
            </div>
            <button
              type="button"
              class="icon-btn"
              data-action="add-in-column"
              data-status="${col.key}"
              aria-label="Add task in ${col.label}"
              title="Add task to ${col.label}"
            >
              <i data-lucide="plus"></i>
            </button>
          </div>
          <div class="kanban-cards">
            ${
              cardsHTML ||
              '<div class="empty-state" style="padding:24px 12px;"><span class="empty-state-desc">Drop a task here</span></div>'
            }
          </div>
        </section>
      `;
    }).join('');

    container.innerHTML = columnsHTML;
    refreshIcons();
  }

  function renderTasksPage(state, uiState) {
    const scoped = getWorkspaceScopedTasks(state);
    populateProjectFilterDropdown(state, uiState.taskFilters.projectId);
    populateTagFilterDropdown(scoped, uiState.taskFilters.tag);

    const filtered = filterAndSortTasks(scoped, uiState.taskFilters);
    const projectMap = getProjectMap(state);

    const listEl = document.getElementById('tasksListView');
    const kanbanEl = document.getElementById('tasksKanbanView');
    const listBtn = document.getElementById('viewModeListBtn');
    const kanbanBtn = document.getElementById('viewModeKanbanBtn');

    if (uiState.taskViewMode === 'kanban') {
      listEl.hidden = true;
      kanbanEl.hidden = false;
      listBtn.classList.remove('is-active');
      listBtn.setAttribute('aria-selected', 'false');
      kanbanBtn.classList.add('is-active');
      kanbanBtn.setAttribute('aria-selected', 'true');
      renderKanbanView(kanbanEl, filtered, projectMap, uiState.taskFilters.tag);
    } else {
      kanbanEl.hidden = true;
      listEl.hidden = false;
      kanbanBtn.classList.remove('is-active');
      kanbanBtn.setAttribute('aria-selected', 'false');
      listBtn.classList.add('is-active');
      listBtn.setAttribute('aria-selected', 'true');
      renderListView(listEl, filtered, projectMap, uiState.taskFilters.tag);
    }
  }

  function syncFlagSwatches(selectedColor) {
    const color = selectedColor || '';
    document.querySelectorAll('#taskFlagSwatches .color-swatch').forEach((btn) => {
      btn.classList.toggle('is-selected', (btn.dataset.flagColor || '') === color);
    });
  }

  function renderModalTags() {
    const listEl = document.getElementById('taskModalTagsList');
    if (!listEl) return;

    if (draftTags.length === 0) {
      listEl.innerHTML = '';
      return;
    }

    listEl.innerHTML = draftTags
      .map(
        (tag) => `
        <span class="modal-tag-pill">
          <span>${escapeHTML(tag)}</span>
          <button
            type="button"
            class="modal-tag-remove"
            data-tag-remove="${escapeHTML(tag)}"
            aria-label="Remove tag ${escapeHTML(tag)}"
          >
            <i data-lucide="x"></i>
          </button>
        </span>
      `
      )
      .join('');
    refreshIcons();
  }

  function addDraftTag(rawTag) {
    const cleaned = String(rawTag || '').trim().replace(/\s+/g, ' ').slice(0, 24);
    if (!cleaned) return;
    if (draftTags.length >= 6) {
      showToast('Up to 6 tags per task.', 'info');
      return;
    }
    const exists = draftTags.some((t) => t.toLowerCase() === cleaned.toLowerCase());
    if (exists) return;
    draftTags.push(cleaned);
    renderModalTags();
  }

  function removeDraftTag(tag) {
    draftTags = draftTags.filter((t) => t !== tag);
    renderModalTags();
  }

  function openTaskModal(state, options = {}) {
    const modal = document.getElementById('taskModal');
    const titleHeading = document.getElementById('taskModalTitle');
    const idInput = document.getElementById('taskIdInput');
    const titleInput = document.getElementById('taskTitleInput');
    const descInput = document.getElementById('taskDescInput');
    const projectSelect = document.getElementById('taskProjectInput');
    const statusSelect = document.getElementById('taskStatusInput');
    const prioritySelect = document.getElementById('taskPriorityInput');
    const dueDateInput = document.getElementById('taskDueDateInput');
    const assigneeSelect = document.getElementById('taskAssigneeInput');
    const estHoursInput = document.getElementById('taskEstimatedHoursInput');
    const loggedHoursInput = document.getElementById('taskLoggedHoursInput');
    const colorFlagInput = document.getElementById('taskColorFlagInput');

    // Clear inline validation errors
    document.getElementById('taskTitleError').textContent = '';
    document.getElementById('taskProjectError').textContent = '';
    document.getElementById('taskDueDateError').textContent = '';

    // Populate projects dropdown
    if (state.projects.length === 0) {
      projectSelect.innerHTML = '<option value="">No projects available (create one first)</option>';
    } else {
      projectSelect.innerHTML = state.projects
        .map((p) => `<option value="${escapeHTML(p.id)}">${escapeHTML(p.name)}</option>`)
        .join('');
    }

    const existing = options.taskId
      ? state.tasks.find((t) => t.id === options.taskId)
      : null;

    if (existing) {
      titleHeading.textContent = 'Edit Task';
      idInput.value = existing.id;
      titleInput.value = existing.title;
      descInput.value = existing.description || '';
      projectSelect.value = existing.projectId || (state.projects[0]?.id || '');
      statusSelect.value = existing.status || 'todo';
      prioritySelect.value = existing.priority || 'medium';
      dueDateInput.value = existing.dueDate || getTodayISO();
      assigneeSelect.value = existing.assignee || 'Alex';
      if (estHoursInput) {
        estHoursInput.value = existing.estimatedHours ? String(existing.estimatedHours) : '';
      }
      if (loggedHoursInput) {
        loggedHoursInput.value = existing.loggedMinutes
          ? String(Number((existing.loggedMinutes / 60).toFixed(2)))
          : '';
      }
      draftSubtasks = Array.isArray(existing.subtasks)
        ? existing.subtasks.map((s) => ({ ...s }))
        : [];
      draftTags = Array.isArray(existing.tags) ? existing.tags.slice() : [];
      if (colorFlagInput) {
        colorFlagInput.value = existing.colorFlag || '';
      }
      syncFlagSwatches(existing.colorFlag || '');
    } else {
      titleHeading.textContent = 'Create New Task';
      idInput.value = '';
      titleInput.value = '';
      descInput.value = '';
      projectSelect.value = options.defaultProjectId || (state.projects[0]?.id || '');
      statusSelect.value = options.defaultStatus || 'todo';
      prioritySelect.value = 'medium';
      dueDateInput.value = options.defaultDate || getTodayISO();
      assigneeSelect.value = 'Alex';
      if (estHoursInput) estHoursInput.value = '';
      if (loggedHoursInput) loggedHoursInput.value = '';
      draftSubtasks = [];
      draftTags = [];
      if (colorFlagInput) colorFlagInput.value = '';
      syncFlagSwatches('');
    }

    const newSubInput = document.getElementById('newSubtaskInput');
    if (newSubInput) newSubInput.value = '';
    const newTagInput = document.getElementById('newTaskTagInput');
    if (newTagInput) newTagInput.value = '';
    renderModalSubtasks();
    renderModalTags();

    modal.hidden = false;
    refreshIcons();
    setTimeout(() => titleInput.focus(), 20);
  }

  function renderModalSubtasks() {
    const listEl = document.getElementById('taskSubtasksList');
    const progressText = document.getElementById('subtasksProgressText');
    const progressTrack = document.getElementById('subtasksProgressTrack');
    const progressFill = document.getElementById('subtasksProgressFill');
    if (!listEl || !progressText) return;

    const total = draftSubtasks.length;
    const completed = draftSubtasks.filter((s) => s.completed).length;
    progressText.textContent = `${completed} / ${total} completed`;

    if (progressTrack && progressFill) {
      progressTrack.hidden = total === 0;
      progressFill.style.width = total === 0 ? '0%' : `${Math.round((completed / total) * 100)}%`;
    }

    if (total === 0) {
      listEl.innerHTML = '';
      return;
    }

    listEl.innerHTML = draftSubtasks
      .map(
        (sub) => `
        <li class="subtask-item" data-subtask-id="${escapeHTML(sub.id)}">
          <label class="subtask-item-label">
            <input
              type="checkbox"
              class="task-checkbox"
              data-subtask-toggle="${escapeHTML(sub.id)}"
              ${sub.completed ? 'checked' : ''}
            />
            <span class="subtask-item-text ${sub.completed ? 'is-completed' : ''}">
              ${escapeHTML(sub.title)}
            </span>
          </label>
          <button
            type="button"
            class="icon-btn icon-btn-danger subtask-remove-btn"
            data-subtask-remove="${escapeHTML(sub.id)}"
            aria-label="Remove subtask ${escapeHTML(sub.title)}"
          >
            <i data-lucide="x"></i>
          </button>
        </li>
      `
      )
      .join('');

    refreshIcons();
  }

  function addDraftSubtask(rawTitle) {
    const title = String(rawTitle || '').trim();
    if (!title) return;
    draftSubtasks.push({
      id: generateId('sub'),
      title,
      completed: false,
    });
    renderModalSubtasks();
  }

  function toggleDraftSubtask(subtaskId) {
    const item = draftSubtasks.find((s) => s.id === subtaskId);
    if (!item) return;
    item.completed = !item.completed;
    renderModalSubtasks();
  }

  function removeDraftSubtask(subtaskId) {
    draftSubtasks = draftSubtasks.filter((s) => s.id !== subtaskId);
    renderModalSubtasks();
  }

  function handleTaskFormSubmit(state, onMutate) {
    const idInput = document.getElementById('taskIdInput');
    const titleInput = document.getElementById('taskTitleInput');
    const descInput = document.getElementById('taskDescInput');
    const projectSelect = document.getElementById('taskProjectInput');
    const statusSelect = document.getElementById('taskStatusInput');
    const prioritySelect = document.getElementById('taskPriorityInput');
    const dueDateInput = document.getElementById('taskDueDateInput');
    const assigneeSelect = document.getElementById('taskAssigneeInput');

    const titleErr = document.getElementById('taskTitleError');
    const projectErr = document.getElementById('taskProjectError');
    const dateErr = document.getElementById('taskDueDateError');

    titleErr.textContent = '';
    projectErr.textContent = '';
    dateErr.textContent = '';

    const title = titleInput.value.trim();
    const projectId = projectSelect.value;
    const dueDate = dueDateInput.value;

    let valid = true;
    if (!title) {
      titleErr.textContent = 'Task title is required.';
      valid = false;
    }
    if (!projectId) {
      projectErr.textContent = 'Please create or select a project.';
      valid = false;
    }
    if (!dueDate) {
      dateErr.textContent = 'Please choose a due date.';
      valid = false;
    }

    if (!valid) return false;

    const status = statusSelect.value;
    const existingId = idInput.value;
    const today = getTodayISO();
    const estHoursVal = Math.max(
      0,
      parseFloat(document.getElementById('taskEstimatedHoursInput')?.value || '0') || 0
    );
    const loggedHoursVal = Math.max(
      0,
      parseFloat(document.getElementById('taskLoggedHoursInput')?.value || '0') || 0
    );
    const loggedMinutesVal = Math.round(loggedHoursVal * 60);
    const projectObj = state.projects.find((p) => p.id === projectId);
    const projectName = projectObj ? projectObj.name : '';

    const pendingSubInput = document.getElementById('newSubtaskInput');
    if (pendingSubInput && pendingSubInput.value.trim()) {
      addDraftSubtask(pendingSubInput.value);
      pendingSubInput.value = '';
    }
    const subtasksCopy = draftSubtasks.map((s) => ({ ...s }));

    const pendingTagInput = document.getElementById('newTaskTagInput');
    if (pendingTagInput && pendingTagInput.value.trim()) {
      addDraftTag(pendingTagInput.value);
      pendingTagInput.value = '';
    }
    const tagsCopy = draftTags.slice();
    const colorFlagVal = document.getElementById('taskColorFlagInput')?.value || '';

    if (existingId) {
      const idx = state.tasks.findIndex((t) => t.id === existingId);
      if (idx !== -1) {
        const prev = state.tasks[idx];
        state.tasks[idx] = {
          ...prev,
          title,
          description: descInput.value.trim(),
          projectId,
          status,
          priority: prioritySelect.value,
          dueDate,
          assignee: assigneeSelect.value,
          estimatedHours: estHoursVal,
          loggedMinutes: loggedMinutesVal,
          subtasks: subtasksCopy,
          tags: tagsCopy,
          colorFlag: colorFlagVal,
          completedAt:
            status === 'completed'
              ? prev.completedAt || today
              : undefined,
        };
        recordActivity(state, {
          type: status === 'completed' && prev.status !== 'completed' ? 'task_completed' : 'task_updated',
          summary:
            status === 'completed' && prev.status !== 'completed'
              ? `Completed "${title}"`
              : `Updated task "${title}"`,
          meta: projectName,
        });
        saveState(state);
        showToast('Task updated successfully.', 'success');
      }
    } else {
      const newTask = {
        id: generateId('task'),
        title,
        description: descInput.value.trim(),
        projectId,
        status,
        priority: prioritySelect.value,
        dueDate,
        assignee: assigneeSelect.value,
        estimatedHours: estHoursVal,
        loggedMinutes: loggedMinutesVal,
        activeTimerStartedAt: null,
        subtasks: subtasksCopy,
        tags: tagsCopy,
        colorFlag: colorFlagVal,
        createdAt: today,
        ...(status === 'completed' ? { completedAt: today } : {}),
      };
      state.tasks.unshift(newTask);
      recordActivity(state, {
        type: 'task_created',
        summary: `Created task "${title}"`,
        meta: projectName,
      });
      saveState(state);
      showToast('New task created.', 'success');
    }

    document.getElementById('taskModal').hidden = true;
    onMutate();
    return true;
  }

  function toggleTaskCompletion(state, taskId, onMutate) {
    const task = state.tasks.find((t) => t.id === taskId);
    if (!task) return;
    const projectObj = state.projects.find((p) => p.id === task.projectId);
    if (task.status === 'completed') {
      task.status = 'todo';
      delete task.completedAt;
      recordActivity(state, {
        type: 'task_status',
        summary: `Reopened "${task.title}"`,
        meta: projectObj ? projectObj.name : '',
      });
      showToast('Task reopened.', 'info');
    } else {
      task.status = 'completed';
      task.completedAt = getTodayISO();
      recordActivity(state, {
        type: 'task_completed',
        summary: `Completed "${task.title}"`,
        meta: projectObj ? projectObj.name : '',
      });
      showToast('Task marked as completed.', 'success');
    }
    saveState(state);
    onMutate();
  }

  function changeTaskStatus(state, taskId, newStatus, onMutate) {
    const task = state.tasks.find((t) => t.id === taskId);
    if (!task || task.status === newStatus) return;
    const projectObj = state.projects.find((p) => p.id === task.projectId);
    task.status = newStatus;
    if (newStatus === 'completed') {
      task.completedAt = getTodayISO();
    } else {
      delete task.completedAt;
    }
    recordActivity(state, {
      type: newStatus === 'completed' ? 'task_completed' : 'task_status',
      summary: `Moved "${task.title}" to ${STATUS_LABELS[newStatus] || newStatus}`,
      meta: projectObj ? projectObj.name : '',
    });
    saveState(state);
    showToast(`Moved "${task.title}" to ${STATUS_LABELS[newStatus] || newStatus}.`, 'success');
    onMutate();
  }

  function cycleTaskFlag(state, taskId, onMutate) {
    const task = state.tasks.find((t) => t.id === taskId);
    if (!task) return;
    const current = typeof task.colorFlag === 'string' ? task.colorFlag : '';
    const idx = FLAG_COLORS.indexOf(current);
    const nextColor = FLAG_COLORS[(idx + 1) % FLAG_COLORS.length];
    task.colorFlag = nextColor;
    const projectObj = state.projects.find((p) => p.id === task.projectId);
    const flagLabel = FLAG_LABELS[nextColor] || 'Flag';

    recordActivity(state, {
      type: 'task_updated',
      summary: nextColor
        ? `Set ${flagLabel.toLowerCase()} on "${task.title}"`
        : `Cleared flag on "${task.title}"`,
      meta: projectObj ? projectObj.name : '',
    });
    saveState(state);
    showToast(nextColor ? `Flag set to ${flagLabel.replace(' flag', '')}.` : 'Color flag cleared.', 'info');
    onMutate();
  }

  function toggleTaskTimer(state, taskId, onMutate) {
    const task = state.tasks.find((t) => t.id === taskId);
    if (!task) return;
    const projectObj = state.projects.find((p) => p.id === task.projectId);

    if (typeof task.activeTimerStartedAt === 'number' && task.activeTimerStartedAt > 0) {
      const elapsedMs = Math.max(0, Date.now() - task.activeTimerStartedAt);
      const addedMins = Math.max(1, Math.round(elapsedMs / 60000));
      task.loggedMinutes = (Number(task.loggedMinutes) || 0) + addedMins;
      task.activeTimerStartedAt = null;
      recordActivity(state, {
        type: 'time_logged',
        summary: `Logged ${formatMinutesShort(addedMins)} on "${task.title}"`,
        meta: projectObj ? projectObj.name : '',
      });
      saveState(state);
      showToast(`Logged ${formatMinutesShort(addedMins)} on "${task.title}".`, 'success');
    } else {
      task.activeTimerStartedAt = Date.now();
      saveState(state);
      showToast(`Started timer for "${task.title}".`, 'info');
    }
    onMutate();
  }

  function bindKanbanDragAndDrop(kanbanEl, getState, onMutate) {
    if (!kanbanEl) return;

    kanbanEl.addEventListener('dragstart', (e) => {
      if (e.target.closest('select, button, input, a')) {
        e.preventDefault();
        return;
      }
      const card = e.target.closest('.kanban-card');
      if (!card) return;
      draggedTaskId = card.dataset.taskId;
      card.classList.add('is-dragging');
      if (e.dataTransfer) {
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', draggedTaskId);
      }
    });

    kanbanEl.addEventListener('dragend', (e) => {
      const card = e.target.closest('.kanban-card');
      if (card) card.classList.remove('is-dragging');
      draggedTaskId = null;
      kanbanEl.querySelectorAll('.kanban-column.is-drag-over').forEach((col) => {
        col.classList.remove('is-drag-over');
      });
    });

    kanbanEl.addEventListener('dragover', (e) => {
      const col = e.target.closest('.kanban-column');
      if (!col) return;
      e.preventDefault();
      if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
      col.classList.add('is-drag-over');
    });

    kanbanEl.addEventListener('dragleave', (e) => {
      const col = e.target.closest('.kanban-column');
      if (!col) return;
      if (!col.contains(e.relatedTarget)) {
        col.classList.remove('is-drag-over');
      }
    });

    kanbanEl.addEventListener('drop', (e) => {
      const col = e.target.closest('.kanban-column');
      if (!col) return;
      e.preventDefault();
      col.classList.remove('is-drag-over');
      const taskId =
        draggedTaskId || (e.dataTransfer ? e.dataTransfer.getData('text/plain') : '');
      const newStatus = col.dataset.status;
      if (taskId && newStatus) {
        changeTaskStatus(getState(), taskId, newStatus, onMutate);
      }
    });
  }

  global.TaskFlow = global.TaskFlow || {};
  global.TaskFlow.Tasks = {
    STATUS_LABELS,
    PRIORITY_LABELS,
    getProjectMap,
    getWorkspaceScopedTasks,
    filterAndSortTasks,
    renderPriorityBadge,
    renderStatusBadge,
    renderProjectLabel,
    renderSubtaskSummary,
    renderTimeSummary,
    renderTimerButton,
    renderTaskFlagButton,
    renderTaskTags,
    renderTasksPage,
    openTaskModal,
    addDraftSubtask,
    toggleDraftSubtask,
    removeDraftSubtask,
    addDraftTag,
    removeDraftTag,
    syncFlagSwatches,
    handleTaskFormSubmit,
    toggleTaskCompletion,
    changeTaskStatus,
    cycleTaskFlag,
    toggleTaskTimer,
    bindKanbanDragAndDrop,
  };
})(window);
