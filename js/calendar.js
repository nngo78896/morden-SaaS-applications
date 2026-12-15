/**
 * TASKFLOW — Monthly Calendar & Day Task Panel
 */
(function (global) {
  'use strict';

  const {
    escapeHTML,
    toISODate,
    getTodayISO,
    formatDateDisplay,
    refreshIcons,
  } = global.TaskFlow.Storage;

  const {
    getWorkspaceScopedTasks,
    getProjectMap,
    renderPriorityBadge,
    renderStatusBadge,
    renderProjectLabel,
  } = global.TaskFlow.Tasks;

  const calendarState = {
    year: new Date().getFullYear(),
    month: new Date().getMonth(),
    selectedDate: getTodayISO(),
  };

  function navigateMonth(delta) {
    const d = new Date(calendarState.year, calendarState.month + delta, 1);
    calendarState.year = d.getFullYear();
    calendarState.month = d.getMonth();
  }

  function jumpToToday() {
    const now = new Date();
    calendarState.year = now.getFullYear();
    calendarState.month = now.getMonth();
    calendarState.selectedDate = toISODate(now);
  }

  function setSelectedDate(isoDate) {
    calendarState.selectedDate = isoDate;
    const parts = isoDate.split('-').map(Number);
    if (parts.length === 3) {
      calendarState.year = parts[0];
      calendarState.month = parts[1] - 1;
    }
  }

  function getSelectedDate() {
    return calendarState.selectedDate;
  }

  function renderCalendarPage(state) {
    const monthTitle = document.getElementById('calendarMonthTitle');
    const grid = document.getElementById('calendarGrid');
    if (!monthTitle || !grid) return;

    const firstDay = new Date(calendarState.year, calendarState.month, 1);
    monthTitle.textContent = firstDay.toLocaleDateString('en-US', {
      month: 'long',
      year: 'numeric',
    });

    const scopedTasks = getWorkspaceScopedTasks(state);
    const tasksByDate = new Map();
    for (const task of scopedTasks) {
      if (!task.dueDate) continue;
      if (!tasksByDate.has(task.dueDate)) {
        tasksByDate.set(task.dueDate, []);
      }
      tasksByDate.get(task.dueDate).push(task);
    }

    const startWeekday = firstDay.getDay(); // 0 = Sun
    const gridStart = new Date(calendarState.year, calendarState.month, 1 - startWeekday);
    const todayISO = getTodayISO();

    const cellsHTML = [];
    for (let i = 0; i < 42; i++) {
      const cellDate = new Date(gridStart);
      cellDate.setDate(gridStart.getDate() + i);
      const iso = toISODate(cellDate);
      const isCurrentMonth = cellDate.getMonth() === calendarState.month;
      const isToday = iso === todayISO;
      const isSelected = iso === calendarState.selectedDate;
      const dayTasks = tasksByDate.get(iso) || [];

      const visibleChips = dayTasks
        .slice(0, 2)
        .map(
          (t) =>
            `<span class="calendar-task-chip priority-${escapeHTML(t.priority)}" title="${escapeHTML(t.title)}">${escapeHTML(t.title)}</span>`
        )
        .join('');

      const overflowChip =
        dayTasks.length > 2
          ? `<span class="calendar-more-label">+${dayTasks.length - 2} more</span>`
          : '';

      cellsHTML.push(`
        <button
          type="button"
          class="calendar-cell ${isCurrentMonth ? '' : 'is-outside'} ${isToday ? 'is-today' : ''} ${isSelected ? 'is-selected' : ''}"
          data-date="${iso}"
          role="gridcell"
          aria-selected="${isSelected ? 'true' : 'false'}"
          aria-label="${escapeHTML(formatDateDisplay(iso))}, ${dayTasks.length} tasks"
        >
          <span class="calendar-day-num">${cellDate.getDate()}</span>
          <div class="calendar-task-chips">
            ${visibleChips}
            ${overflowChip}
          </div>
        </button>
      `);
    }

    grid.innerHTML = cellsHTML.join('');
    renderSelectedDatePanel(state, tasksByDate);
  }

  function renderSelectedDatePanel(state, tasksByDate) {
    const labelEl = document.getElementById('calendarSelectedDateLabel');
    const listEl = document.getElementById('calendarDayTasksList');
    if (!labelEl || !listEl) return;

    const selected = calendarState.selectedDate;
    labelEl.textContent = formatDateDisplay(selected);

    const dayTasks = tasksByDate.get(selected) || [];
    const projectMap = getProjectMap(state);

    if (dayTasks.length === 0) {
      listEl.innerHTML = `
        <div class="empty-state" style="padding: 28px 12px;">
          <div class="empty-state-icon"><i data-lucide="calendar-check"></i></div>
          <div class="empty-state-title">No tasks due on this date</div>
          <div class="empty-state-desc">Click "Add Task" above to schedule a task for ${escapeHTML(formatDateDisplay(selected))}.</div>
        </div>
      `;
      refreshIcons();
      return;
    }

    listEl.innerHTML = dayTasks
      .map((task) => {
        const project = projectMap.get(task.projectId);
        const completedClass = task.status === 'completed' ? 'is-completed' : '';
        const checked = task.status === 'completed' ? 'checked' : '';

        return `
          <div class="calendar-day-task-card" data-task-id="${escapeHTML(task.id)}">
            <div class="calendar-day-task-top">
              <div class="mobile-task-card-left">
                <input
                  type="checkbox"
                  class="task-checkbox"
                  data-action="toggle-complete"
                  data-task-id="${escapeHTML(task.id)}"
                  aria-label="Toggle ${escapeHTML(task.title)}"
                  ${checked}
                />
                <span class="task-row-title ${completedClass}">${escapeHTML(task.title)}</span>
              </div>
              <button
                type="button"
                class="icon-btn"
                data-action="edit-task"
                data-task-id="${escapeHTML(task.id)}"
                aria-label="Edit ${escapeHTML(task.title)}"
              >
                <i data-lucide="pencil"></i>
              </button>
            </div>
            <div class="mobile-task-card-meta">
              ${renderPriorityBadge(task.priority)}
              ${renderStatusBadge(task.status)}
              ${renderProjectLabel(project)}
            </div>
          </div>
        `;
      })
      .join('');

    refreshIcons();
  }

  global.TaskFlow = global.TaskFlow || {};
  global.TaskFlow.Calendar = {
    navigateMonth,
    jumpToToday,
    setSelectedDate,
    getSelectedDate,
    renderCalendarPage,
  };
})(window);
