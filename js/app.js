/**
 * TASKFLOW — Application Controller, Dashboard, Navigation, Settings & Event Delegation
 */
(function (global) {
  'use strict';

  const Storage = global.TaskFlow.Storage;
  const Tasks = global.TaskFlow.Tasks;
  const Projects = global.TaskFlow.Projects;
  const Calendar = global.TaskFlow.Calendar;

  const PAGE_TITLES = {
    dashboard: 'Dashboard',
    tasks: 'My Tasks',
    projects: 'Projects',
    calendar: 'Calendar',
    settings: 'Settings',
  };

  let state = Storage.loadState();

  const uiState = {
    activePage: 'dashboard',
    taskViewMode: 'list',
    taskFilters: {
      search: '',
      status: 'all',
      priority: 'all',
      projectId: 'all',
      tag: 'all',
      sortBy: 'due_asc',
    },
    confirmCallback: null,
  };

  /* ========================================================================
     Theme & Profile Synchronization
     ======================================================================== */

  function applyTheme(theme) {
    const resolved = theme === 'dark' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', resolved);

    const accountLabel = document.getElementById('accountThemeLabel');
    if (accountLabel) {
      accountLabel.textContent =
        resolved === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode';
    }

    const lightBtn = document.getElementById('themeLightBtn');
    const darkBtn = document.getElementById('themeDarkBtn');
    if (lightBtn && darkBtn) {
      lightBtn.classList.toggle('is-active', resolved === 'light');
      darkBtn.classList.toggle('is-active', resolved === 'dark');
    }
  }

  function syncUserProfileUI() {
    const user = state.user;
    const firstName = (user.name || 'Alex').trim().split(/\s+/)[0] || 'Alex';

    const sidebarName = document.getElementById('sidebarUserName');
    const sidebarEmail = document.getElementById('sidebarUserEmail');
    const sidebarAvatar = document.getElementById('sidebarUserAvatar');
    const topbarAvatar = document.getElementById('topbarUserAvatar');
    const greeting = document.getElementById('dashboardGreeting');
    const settingsPreview = document.getElementById('settingsAvatarPreview');
    const nameInput = document.getElementById('profileNameInput');
    const emailInput = document.getElementById('profileEmailInput');

    if (sidebarName) sidebarName.textContent = user.name;
    if (sidebarEmail) sidebarEmail.textContent = user.email;
    if (sidebarAvatar) sidebarAvatar.src = user.avatar;
    if (topbarAvatar) topbarAvatar.src = user.avatar;
    if (greeting) greeting.textContent = `Good morning, ${firstName} 👋`;
    if (settingsPreview) settingsPreview.src = user.avatar;
    if (nameInput && document.activeElement !== nameInput) nameInput.value = user.name;
    if (emailInput && document.activeElement !== emailInput) emailInput.value = user.email;

    document.querySelectorAll('.avatar-choice-btn').forEach((btn) => {
      btn.classList.toggle('is-selected', btn.dataset.avatarUrl === user.avatar);
    });
  }

  function syncSidebarBadgesAndWorkspace() {
    const scopedTasks = Tasks.getWorkspaceScopedTasks(state);
    const scopedProjects =
      state.activeWorkspace === 'all'
        ? state.projects
        : state.projects.filter((p) => p.workspace === state.activeWorkspace);

    const tasksCountEl = document.getElementById('navTasksCount');
    const projectsCountEl = document.getElementById('navProjectsCount');
    if (tasksCountEl) tasksCountEl.textContent = String(scopedTasks.length);
    if (projectsCountEl) projectsCountEl.textContent = String(scopedProjects.length);

    document.querySelectorAll('#workspaceList .workspace-item').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.workspace === state.activeWorkspace);
    });

    const breadcrumb = document.getElementById('topbarBreadcrumb');
    if (breadcrumb) {
      breadcrumb.textContent = Storage.WORKSPACE_LABELS[state.activeWorkspace] || 'All Workspaces';
    }
  }

  /* ========================================================================
     Dashboard Rendering
     ======================================================================== */

  function renderDashboardPage() {
    const scopedTasks = Tasks.getWorkspaceScopedTasks(state);
    const projectMap = Tasks.getProjectMap(state);

    const total = scopedTasks.length;
    const completed = scopedTasks.filter((t) => t.status === 'completed').length;
    const inProgress = scopedTasks.filter((t) => t.status === 'in_progress').length;
    const overdue = scopedTasks.filter((t) => Storage.isTaskOverdue(t)).length;
    const completionPct = total === 0 ? 0 : Math.round((completed / total) * 100);

    // 1. Statistics Cards
    const statsGrid = document.getElementById('dashboardStatsGrid');
    if (statsGrid) {
      const stats = [
        {
          label: 'Total Tasks',
          value: total,
          desc: 'All assigned tasks',
          trend: `${scopedTasks.filter((t) => t.status !== 'completed').length} active`,
          trendClass: '',
          icon: 'layers',
          iconClass: 'stat-icon-primary',
        },
        {
          label: 'Completed',
          value: completed,
          desc: 'Tasks successfully finished',
          trend: `${completionPct}% rate`,
          trendClass: 'is-positive',
          icon: 'check-circle-2',
          iconClass: 'stat-icon-success',
        },
        {
          label: 'In Progress',
          value: inProgress,
          desc: 'Currently working on',
          trend: 'Active sprint',
          trendClass: 'is-warning',
          icon: 'clock',
          iconClass: 'stat-icon-warning',
        },
        {
          label: 'Overdue',
          value: overdue,
          desc: 'Tasks past their deadline',
          trend: overdue > 0 ? 'Needs attention' : 'All on track',
          trendClass: overdue > 0 ? 'is-danger' : 'is-positive',
          icon: 'alert-triangle',
          iconClass: 'stat-icon-danger',
        },
      ];

      statsGrid.innerHTML = stats
        .map(
          (item) => `
          <article class="stat-card">
            <div class="stat-top">
              <span class="stat-label">${Storage.escapeHTML(item.label)}</span>
              <span class="stat-icon ${item.iconClass}">
                <i data-lucide="${item.icon}"></i>
              </span>
            </div>
            <div class="stat-value tabular-nums">${item.value}</div>
            <div class="stat-footer">
              <span>${Storage.escapeHTML(item.desc)}</span>
              <span class="stat-trend ${item.trendClass}">${Storage.escapeHTML(item.trend)}</span>
            </div>
          </article>
        `
        )
        .join('');
    }

    // 2. Weekly Productivity Chart
    const pctEl = document.getElementById('weeklyCompletionPct');
    if (pctEl) pctEl.textContent = `${completionPct}%`;

    const chartEl = document.getElementById('weeklyProductivityChart');
    if (chartEl) {
      const weekDates = Storage.getCurrentWeekDates();
      const todayISO = Storage.getTodayISO();
      const dayNames = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

      const counts = weekDates.map((iso) =>
        scopedTasks.filter((t) => t.status === 'completed' && t.completedAt === iso).length
      );
      const maxVal = Math.max(4, ...counts);

      const barsHTML = counts
        .map((count, idx) => {
          const heightPct = Math.round((count / maxVal) * 100);
          const isToday = weekDates[idx] === todayISO;
          return `
            <div class="chart-col ${isToday ? 'is-today' : ''}">
              <div class="chart-bar-track">
                <div
                  class="chart-bar-fill"
                  style="height: ${Math.max(8, heightPct)}%;"
                  title="${dayNames[idx]}: ${count} completed"
                >
                  <span class="chart-bar-value">${count}</span>
                </div>
              </div>
            </div>
          `;
        })
        .join('');

      const labelsHTML = dayNames
        .map((name, idx) => {
          const isToday = weekDates[idx] === todayISO;
          return `<span class="chart-day-label ${isToday ? 'is-today' : ''}">${name}</span>`;
        })
        .join('');

      chartEl.innerHTML = `
        <div class="weekly-chart-bars">${barsHTML}</div>
        <div class="chart-day-labels">${labelsHTML}</div>
      `;
    }

    // 3. Upcoming Deadlines
    const deadlinesList = document.getElementById('upcomingDeadlinesList');
    if (deadlinesList) {
      const upcoming = scopedTasks
        .filter((t) => t.status !== 'completed')
        .slice()
        .sort((a, b) => (a.dueDate || '9999-12-31').localeCompare(b.dueDate || '9999-12-31'))
        .slice(0, 5);

      if (upcoming.length === 0) {
        deadlinesList.innerHTML = `
          <li class="empty-state" style="padding: 28px 12px;">
            <span class="empty-state-title">All caught up</span>
            <span class="empty-state-desc">No pending task deadlines in this workspace.</span>
          </li>
        `;
      } else {
        deadlinesList.innerHTML = upcoming
          .map((task) => {
            const overdueTask = Storage.isTaskOverdue(task);
            return `
              <li>
                <button
                  type="button"
                  class="deadline-item"
                  data-action="edit-task"
                  data-task-id="${Storage.escapeHTML(task.id)}"
                >
                  <div class="deadline-info">
                    <div class="deadline-title">${Storage.escapeHTML(task.title)}</div>
                    <div class="deadline-date ${overdueTask ? 'is-overdue' : ''}">
                      ${Storage.escapeHTML(Storage.formatDateDisplay(task.dueDate))}${overdueTask ? ' · Overdue' : ''}
                    </div>
                  </div>
                  ${Tasks.renderPriorityBadge(task.priority)}
                </button>
              </li>
            `;
          })
          .join('');
      }
    }

    // 4. Recent Tasks Table
    const recentContainer = document.getElementById('recentTasksContainer');
    if (recentContainer) {
      const recentTasks = scopedTasks.slice(0, 6);
      if (recentTasks.length === 0) {
        recentContainer.innerHTML = `
          <div class="empty-state">
            <div class="empty-state-icon"><i data-lucide="clipboard-list"></i></div>
            <div class="empty-state-title">No tasks yet</div>
            <div class="empty-state-desc">Create your first task to track progress on the dashboard.</div>
            <button type="button" class="btn btn-primary btn-sm" data-action="create-task">
              <i data-lucide="plus"></i>
              <span>Add Task</span>
            </button>
          </div>
        `;
      } else {
        const rowsHTML = recentTasks
          .map((task) => {
            const project = projectMap.get(task.projectId);
            const overdueTask = Storage.isTaskOverdue(task);
            const completedClass = task.status === 'completed' ? 'is-completed' : '';
            const checked = task.status === 'completed' ? 'checked' : '';

            return `
              <tr data-task-id="${Storage.escapeHTML(task.id)}">
                <td>
                  <div style="display:flex; align-items:center; gap:10px;">
                    <input
                      type="checkbox"
                      class="task-checkbox"
                      data-action="toggle-complete"
                      data-task-id="${Storage.escapeHTML(task.id)}"
                      aria-label="Toggle ${Storage.escapeHTML(task.title)}"
                      ${checked}
                    />
                    <span class="task-row-title ${completedClass}">${Storage.escapeHTML(task.title)}</span>
                  </div>
                </td>
                <td>${Tasks.renderProjectLabel(project)}</td>
                <td>${Tasks.renderPriorityBadge(task.priority)}</td>
                <td>
                  <span class="date-cell ${overdueTask ? 'is-overdue' : ''}">
                    ${Storage.escapeHTML(Storage.formatDateDisplay(task.dueDate))}
                  </span>
                </td>
                <td>${Tasks.renderStatusBadge(task.status)}</td>
                <td>
                  <div class="table-actions">
                    <button
                      type="button"
                      class="icon-btn"
                      data-action="edit-task"
                      data-task-id="${Storage.escapeHTML(task.id)}"
                      aria-label="Edit ${Storage.escapeHTML(task.title)}"
                    >
                      <i data-lucide="pencil"></i>
                    </button>
                    <button
                      type="button"
                      class="icon-btn icon-btn-danger"
                      data-action="delete-task"
                      data-task-id="${Storage.escapeHTML(task.id)}"
                      aria-label="Delete ${Storage.escapeHTML(task.title)}"
                    >
                      <i data-lucide="trash-2"></i>
                    </button>
                  </div>
                </td>
              </tr>
            `;
          })
          .join('');

        const mobileHTML = recentTasks
          .map((task) => {
            const project = projectMap.get(task.projectId);
            const overdueTask = Storage.isTaskOverdue(task);
            const completedClass = task.status === 'completed' ? 'is-completed' : '';
            const checked = task.status === 'completed' ? 'checked' : '';

            return `
              <div class="mobile-task-card">
                <div class="mobile-task-card-top">
                  <div class="mobile-task-card-left">
                    <input
                      type="checkbox"
                      class="task-checkbox"
                      data-action="toggle-complete"
                      data-task-id="${Storage.escapeHTML(task.id)}"
                      aria-label="Toggle ${Storage.escapeHTML(task.title)}"
                      ${checked}
                    />
                    <div>
                      <div class="task-row-title ${completedClass}">${Storage.escapeHTML(task.title)}</div>
                      <div class="task-row-sub">${Tasks.renderProjectLabel(project)}</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    class="icon-btn"
                    data-action="edit-task"
                    data-task-id="${Storage.escapeHTML(task.id)}"
                    aria-label="Edit ${Storage.escapeHTML(task.title)}"
                  >
                    <i data-lucide="pencil"></i>
                  </button>
                </div>
                <div class="mobile-task-card-meta">
                  ${Tasks.renderPriorityBadge(task.priority)}
                  ${Tasks.renderStatusBadge(task.status)}
                  <span class="date-cell ${overdueTask ? 'is-overdue' : ''}">
                    ${Storage.escapeHTML(Storage.formatDateShort(task.dueDate))}
                  </span>
                </div>
              </div>
            `;
          })
          .join('');

        recentContainer.innerHTML = `
          <div class="desktop-table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Task Name</th>
                  <th>Project</th>
                  <th>Priority</th>
                  <th>Due Date</th>
                  <th>Status</th>
                  <th style="width:96px;">Actions</th>
                </tr>
              </thead>
              <tbody>${rowsHTML}</tbody>
            </table>
          </div>
          <div class="mobile-task-cards">${mobileHTML}</div>
        `;
      }
    }

    // 5. Activity Audit Log Feed
    renderDashboardAuditLog();

    Storage.refreshIcons();
  }

  function renderDashboardAuditLog() {
    const listEl = document.getElementById('dashboardAuditLog');
    const countEl = document.getElementById('auditLogCount');
    if (!listEl) return;

    const logs = Array.isArray(state.activityLog) ? state.activityLog : [];
    if (countEl) {
      countEl.textContent = `${logs.length} ${logs.length === 1 ? 'event' : 'events'}`;
    }

    if (logs.length === 0) {
      listEl.innerHTML = `
        <li class="empty-state" style="padding: 28px 12px;">
          <span class="empty-state-title">No recent activity</span>
          <span class="empty-state-desc">Task and project updates will appear here in chronological order.</span>
        </li>
      `;
      return;
    }

    const iconConfig = {
      task_created: { icon: 'plus-circle', cls: 'audit-icon-create' },
      project_created: { icon: 'folder-plus', cls: 'audit-icon-create' },
      task_completed: { icon: 'check-circle-2', cls: 'audit-icon-complete' },
      task_status: { icon: 'arrow-right-circle', cls: 'audit-icon-update' },
      task_updated: { icon: 'pencil', cls: 'audit-icon-update' },
      project_updated: { icon: 'folder-pen', cls: 'audit-icon-update' },
      task_deleted: { icon: 'trash-2', cls: 'audit-icon-delete' },
      project_deleted: { icon: 'folder-minus', cls: 'audit-icon-delete' },
      time_logged: { icon: 'clock', cls: 'audit-icon-time' },
    };

    listEl.innerHTML = logs
      .slice(0, 10)
      .map((entry) => {
        const cfg = iconConfig[entry.type] || { icon: 'activity', cls: 'audit-icon-update' };
        const metaPart = entry.meta
          ? `<span aria-hidden="true">·</span><span>${Storage.escapeHTML(entry.meta)}</span>`
          : '';
        return `
          <li class="audit-log-item">
            <div class="audit-log-left">
              <span class="audit-log-icon ${cfg.cls}" aria-hidden="true">
                <i data-lucide="${cfg.icon}"></i>
              </span>
              <div class="audit-log-content">
                <div class="audit-log-summary">${Storage.escapeHTML(entry.summary)}</div>
                <div class="audit-log-meta">
                  <span>${Storage.escapeHTML(entry.actor || 'Alex Morgan')}</span>
                  ${metaPart}
                </div>
              </div>
            </div>
            <span class="audit-log-time tabular-nums">${Storage.escapeHTML(Storage.formatRelativeTime(entry.timestamp))}</span>
          </li>
        `;
      })
      .join('');
  }

  /* ========================================================================
     Analytics & Time Tracking Report Modal
     ======================================================================== */

  function renderAnalyticsReport() {
    const bodyEl = document.getElementById('analyticsModalBody');
    const subtitleEl = document.getElementById('analyticsModalSubtitle');
    if (!bodyEl) return;

    const scopedTasks = Tasks.getWorkspaceScopedTasks(state);
    const scopedProjects =
      state.activeWorkspace === 'all'
        ? state.projects
        : state.projects.filter((p) => p.workspace === state.activeWorkspace);
    const workspaceName = Storage.WORKSPACE_LABELS[state.activeWorkspace] || 'All Workspaces';

    if (subtitleEl) {
      subtitleEl.textContent = `${workspaceName} · Productivity trends, hours logged per project, and completion velocity`;
    }

    const totalTasks = scopedTasks.length;
    const completedTasks = scopedTasks.filter((t) => t.status === 'completed').length;
    const activeTasks = scopedTasks.filter((t) => t.status !== 'completed').length;
    const overdueTasks = scopedTasks.filter((t) => Storage.isTaskOverdue(t)).length;
    const completionRate = totalTasks === 0 ? 0 : Math.round((completedTasks / totalTasks) * 100);

    const totalLoggedMins = scopedTasks.reduce((sum, t) => sum + (Number(t.loggedMinutes) || 0), 0);
    const totalEstHours = scopedTasks.reduce((sum, t) => sum + (Number(t.estimatedHours) || 0), 0);
    const totalLoggedHours = totalLoggedMins / 60;
    const varianceHours = totalLoggedHours - totalEstHours;
    const varianceSign = varianceHours >= 0 ? '+' : '-';
    const varianceText =
      totalEstHours > 0
        ? `${varianceSign}${Math.abs(varianceHours).toFixed(1)}h vs est`
        : 'No estimates set';

    const weekDates = Storage.getCurrentWeekDates();
    const todayISO = Storage.getTodayISO();
    const dayNames = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    const dailyCompletions = weekDates.map((iso) =>
      scopedTasks.filter((t) => t.status === 'completed' && t.completedAt === iso).length
    );
    const weekCompletedTotal = dailyCompletions.reduce((a, b) => a + b, 0);
    const weeklyVelocity = (weekCompletedTotal / 7).toFixed(1);

    // 1. Hours Logged per Project
    const projectBuckets = scopedProjects.map((project) => {
      const pTasks = scopedTasks.filter((t) => t.projectId === project.id);
      const mins = pTasks.reduce((sum, t) => sum + (Number(t.loggedMinutes) || 0), 0);
      const est = pTasks.reduce((sum, t) => sum + (Number(t.estimatedHours) || 0), 0);
      return {
        id: project.id,
        name: project.name,
        color: project.color || '#6366F1',
        loggedHours: mins / 60,
        estHours: est,
        taskCount: pTasks.length,
      };
    });

    const unassignedTasks = scopedTasks.filter(
      (t) => !scopedProjects.some((p) => p.id === t.projectId)
    );
    if (unassignedTasks.length > 0) {
      const mins = unassignedTasks.reduce((sum, t) => sum + (Number(t.loggedMinutes) || 0), 0);
      const est = unassignedTasks.reduce((sum, t) => sum + (Number(t.estimatedHours) || 0), 0);
      projectBuckets.push({
        id: 'unassigned',
        name: 'Unassigned',
        color: '#94A3B8',
        loggedHours: mins / 60,
        estHours: est,
        taskCount: unassignedTasks.length,
      });
    }

    projectBuckets.sort((a, b) => b.loggedHours - a.loggedHours || b.estHours - a.estHours);
    const maxProjectHours = Math.max(
      1,
      ...projectBuckets.map((b) => Math.max(b.loggedHours, b.estHours))
    );

    const projectHoursHTML =
      projectBuckets.length === 0
        ? '<p class="analytics-empty">No projects in this workspace yet.</p>'
        : projectBuckets
            .map((bucket) => {
              const loggedPct = Math.min(100, Math.round((bucket.loggedHours / maxProjectHours) * 100));
              const utilPct =
                bucket.estHours > 0
                  ? Math.round((bucket.loggedHours / bucket.estHours) * 100)
                  : bucket.loggedHours > 0
                    ? 100
                    : 0;
              const isOver = bucket.estHours > 0 && bucket.loggedHours > bucket.estHours;

              return `
                <div class="project-hours-row">
                  <div class="project-hours-head">
                    <span class="project-hours-name">
                      <span class="project-dot" style="background:${Storage.escapeHTML(bucket.color)};"></span>
                      <span>${Storage.escapeHTML(bucket.name)}</span>
                    </span>
                    <span class="project-hours-nums tabular-nums">
                      ${bucket.loggedHours.toFixed(1)}h / ${bucket.estHours.toFixed(1)}h est
                      <span class="project-hours-util ${isOver ? 'is-over' : ''}">(${utilPct}%)</span>
                    </span>
                  </div>
                  <div class="progress-track">
                    <div
                      class="progress-fill"
                      style="width:${loggedPct}%; background:${Storage.escapeHTML(bucket.color)};"
                    ></div>
                  </div>
                </div>
              `;
            })
            .join('');

    // 2. Completion Velocity Chart (SVG bars + cumulative moving trend polyline)
    const maxDaily = Math.max(3, ...dailyCompletions);
    const svgW = 360;
    const svgH = 156;
    const padL = 22;
    const padR = 16;
    const padT = 18;
    const padB = 28;
    const plotW = svgW - padL - padR;
    const plotH = svgH - padT - padB;
    const stepX = plotW / 7;
    const barW = 24;

    let runningSum = 0;
    const movingAvg = dailyCompletions.map((val, idx) => {
      runningSum += val;
      return runningSum / (idx + 1);
    });
    const maxTrend = Math.max(maxDaily, ...movingAvg);

    const gridLines = [0, 0.5, 1]
      .map((ratio) => {
        const y = (padT + plotH * (1 - ratio)).toFixed(1);
        return `<line x1="${padL}" y1="${y}" x2="${svgW - padR}" y2="${y}" class="velocity-grid-line" />`;
      })
      .join('');

    const barsAndLabels = dailyCompletions
      .map((count, idx) => {
        const cx = padL + stepX * idx + stepX / 2;
        const barH = Math.max(count > 0 ? 6 : 2, (count / maxDaily) * plotH);
        const x = (cx - barW / 2).toFixed(1);
        const y = (padT + plotH - barH).toFixed(1);
        const isToday = weekDates[idx] === todayISO;
        return `
          <g class="${isToday ? 'is-today' : ''}">
            <rect
              x="${x}"
              y="${y}"
              width="${barW}"
              height="${barH.toFixed(1)}"
              rx="5"
              class="velocity-bar ${count === 0 ? 'is-zero' : ''}"
            >
              <title>${dayNames[idx]}: ${count} completed</title>
            </rect>
            <text x="${cx.toFixed(1)}" y="${(Number(y) - 5).toFixed(1)}" text-anchor="middle" class="velocity-val-label">${count}</text>
            <text x="${cx.toFixed(1)}" y="${svgH - 8}" text-anchor="middle" class="velocity-day-label ${isToday ? 'is-today' : ''}">${dayNames[idx]}</text>
          </g>
        `;
      })
      .join('');

    const polylinePoints = movingAvg
      .map((avg, idx) => {
        const cx = padL + stepX * idx + stepX / 2;
        const cy = padT + plotH - (avg / maxTrend) * plotH;
        return `${cx.toFixed(1)},${cy.toFixed(1)}`;
      })
      .join(' ');

    const trendDots = movingAvg
      .map((avg, idx) => {
        const cx = padL + stepX * idx + stepX / 2;
        const cy = padT + plotH - (avg / maxTrend) * plotH;
        return `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="3.2" class="velocity-trend-dot" />`;
      })
      .join('');

    // 3. Priority & Top Tags Breakdown
    const priorityRows = [
      { key: 'high', label: 'High Priority', cls: 'priority-high' },
      { key: 'medium', label: 'Medium Priority', cls: 'priority-medium' },
      { key: 'low', label: 'Low Priority', cls: 'priority-low' },
    ]
      .map((p) => {
        const matching = scopedTasks.filter((t) => t.priority === p.key);
        const count = matching.length;
        const done = matching.filter((t) => t.status === 'completed').length;
        const hrs = matching.reduce((sum, t) => sum + (Number(t.loggedMinutes) || 0), 0) / 60;
        const pct = totalTasks === 0 ? 0 : Math.round((count / totalTasks) * 100);
        return `
          <div class="breakdown-row">
            <div class="breakdown-row-top">
              <span class="badge ${p.cls}">${p.label}</span>
              <span class="breakdown-nums tabular-nums">${count} tasks (${done} done) · ${hrs.toFixed(1)}h</span>
            </div>
            <div class="progress-track">
              <div class="progress-fill" style="width:${pct}%; background:var(--color-primary);"></div>
            </div>
          </div>
        `;
      })
      .join('');

    const tagStatsMap = new Map();
    for (const t of scopedTasks) {
      if (!Array.isArray(t.tags)) continue;
      for (const tag of t.tags) {
        if (!tag) continue;
        const prev = tagStatsMap.get(tag) || { tag, count: 0, mins: 0 };
        prev.count += 1;
        prev.mins += Number(t.loggedMinutes) || 0;
        tagStatsMap.set(tag, prev);
      }
    }
    const topTags = Array.from(tagStatsMap.values())
      .sort((a, b) => b.mins - a.mins || b.count - a.count)
      .slice(0, 6);

    const topTagsHTML =
      topTags.length === 0
        ? '<p class="analytics-empty">Add tags to tasks to track time and volume by topic.</p>'
        : topTags
            .map(
              (item) => `
              <div class="tag-stat-row">
                <span class="tag-stat-name">${Storage.escapeHTML(item.tag)}</span>
                <span class="tag-stat-meta tabular-nums">${item.count} ${item.count === 1 ? 'task' : 'tasks'} · ${(item.mins / 60).toFixed(1)}h</span>
              </div>
            `
            )
            .join('');

    bodyEl.innerHTML = `
      <div class="analytics-kpi-grid">
        <div class="analytics-kpi-card">
          <span class="analytics-kpi-label">Hours Logged</span>
          <span class="analytics-kpi-value tabular-nums">${totalLoggedHours.toFixed(1)}h</span>
          <span class="analytics-kpi-meta tabular-nums">${Storage.formatMinutesShort(totalLoggedMins)} total tracked</span>
        </div>
        <div class="analytics-kpi-card">
          <span class="analytics-kpi-label">Estimated Effort</span>
          <span class="analytics-kpi-value tabular-nums">${totalEstHours.toFixed(1)}h</span>
          <span class="analytics-kpi-meta tabular-nums">${Storage.escapeHTML(varianceText)}</span>
        </div>
        <div class="analytics-kpi-card">
          <span class="analytics-kpi-label">Completion Rate</span>
          <span class="analytics-kpi-value tabular-nums">${completionRate}%</span>
          <span class="analytics-kpi-meta tabular-nums">${completedTasks} done · ${activeTasks} active · ${overdueTasks} overdue</span>
        </div>
        <div class="analytics-kpi-card">
          <span class="analytics-kpi-label">Weekly Velocity</span>
          <span class="analytics-kpi-value tabular-nums">${weeklyVelocity}/day</span>
          <span class="analytics-kpi-meta tabular-nums">${weekCompletedTotal} completed this week</span>
        </div>
      </div>

      <div class="analytics-grid-2">
        <section class="analytics-panel" aria-label="Hours logged per project">
          <div class="analytics-panel-head">
            <h3 class="analytics-panel-title">Hours Logged per Project</h3>
            <span class="analytics-panel-sub">Logged vs estimated hours</span>
          </div>
          <div class="project-hours-list">${projectHoursHTML}</div>
        </section>

        <section class="analytics-panel" aria-label="Completion velocity chart">
          <div class="analytics-panel-head">
            <h3 class="analytics-panel-title">Completion Velocity</h3>
            <span class="analytics-panel-sub">Daily completions &amp; moving trend</span>
          </div>
          <div class="velocity-chart-wrap">
            <svg class="velocity-svg" viewBox="0 0 ${svgW} ${svgH}" role="img" aria-label="Weekly completion velocity chart">
              ${gridLines}
              ${barsAndLabels}
              <polyline points="${polylinePoints}" fill="none" class="velocity-trend-line" />
              ${trendDots}
            </svg>
            <div class="velocity-legend">
              <span class="velocity-legend-item"><span class="legend-swatch-bar"></span>Daily Completed</span>
              <span class="velocity-legend-item"><span class="legend-swatch-line"></span>Velocity Trend</span>
            </div>
          </div>
        </section>
      </div>

      <div class="analytics-grid-2">
        <section class="analytics-panel" aria-label="Productivity trends by priority">
          <div class="analytics-panel-head">
            <h3 class="analytics-panel-title">Workload by Priority</h3>
            <span class="analytics-panel-sub">Distribution &amp; logged hours</span>
          </div>
          <div class="breakdown-list">${priorityRows}</div>
        </section>

        <section class="analytics-panel" aria-label="Top tags summary">
          <div class="analytics-panel-head">
            <h3 class="analytics-panel-title">Top Tags &amp; Time</h3>
            <span class="analytics-panel-sub">Hours logged by label</span>
          </div>
          <div class="tag-stats-list">${topTagsHTML}</div>
        </section>
      </div>
    `;
  }

  function openAnalyticsModal() {
    const modal = document.getElementById('analyticsModal');
    if (!modal) return;
    closeAllPopovers();
    renderAnalyticsReport();
    modal.hidden = false;
    Storage.refreshIcons();
  }

  function csvCell(val) {
    const str = String(val == null ? '' : val);
    if (/[",\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  }

  function exportAnalyticsCSV() {
    const scopedTasks = Tasks.getWorkspaceScopedTasks(state);
    const projectMap = Tasks.getProjectMap(state);
    const headers = [
      'Title',
      'Project',
      'Status',
      'Priority',
      'Assignee',
      'Tags',
      'Color Flag',
      'Estimated Hours',
      'Logged Hours',
      'Due Date',
      'Completed Date',
    ];
    const rows = scopedTasks.map((t) => {
      const proj = projectMap.get(t.projectId);
      const loggedHrs = ((Number(t.loggedMinutes) || 0) / 60).toFixed(2);
      return [
        t.title,
        proj ? proj.name : 'Unassigned',
        Tasks.STATUS_LABELS[t.status] || t.status,
        Tasks.PRIORITY_LABELS[t.priority] || t.priority,
        t.assignee || 'Alex',
        Array.isArray(t.tags) ? t.tags.join('; ') : '',
        t.colorFlag || '',
        Number(t.estimatedHours) || 0,
        loggedHrs,
        t.dueDate || '',
        t.completedAt || '',
      ]
        .map(csvCell)
        .join(',');
    });

    const csvContent = [headers.map(csvCell).join(','), ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `taskflow-analytics-${Storage.getTodayISO()}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    Storage.showToast('Analytics CSV report downloaded.', 'success');
  }

  /* ========================================================================
     Notifications & Global Search
     ======================================================================== */

  function getActiveAlerts() {
    const todayISO = Storage.getTodayISO();
    const dismissed = new Set(state.dismissedAlertIds || []);
    return Tasks.getWorkspaceScopedTasks(state)
      .filter(
        (t) =>
          t.status !== 'completed' &&
          t.dueDate &&
          t.dueDate <= todayISO &&
          !dismissed.has(t.id)
      )
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  }

  function renderNotifications() {
    const alerts = getActiveAlerts();
    const badge = document.getElementById('notificationCount');
    const list = document.getElementById('notificationsList');

    if (badge) {
      badge.textContent = String(alerts.length);
      badge.hidden = alerts.length === 0;
    }

    if (!list) return;
    if (alerts.length === 0) {
      list.innerHTML = `
        <div class="empty-state" style="padding: 22px 12px;">
          <span class="empty-state-title">No urgent alerts</span>
          <span class="empty-state-desc">Overdue and due-today tasks will appear here.</span>
        </div>
      `;
      return;
    }

    list.innerHTML = alerts
      .slice(0, 8)
      .map((t) => {
        const isOver = Storage.isTaskOverdue(t);
        return `
          <button
            type="button"
            class="notification-row"
            data-action="edit-task"
            data-task-id="${Storage.escapeHTML(t.id)}"
          >
            <span class="notification-row-title">${Storage.escapeHTML(t.title)}</span>
            <span class="notification-row-meta">
              ${isOver ? 'Overdue' : 'Due today'} · ${Storage.escapeHTML(Storage.formatDateDisplay(t.dueDate))}
            </span>
          </button>
        `;
      })
      .join('');
  }

  function renderGlobalSearchDropdown(query) {
    const dropdown = document.getElementById('globalSearchResults');
    if (!dropdown) return;

    const q = query.trim().toLowerCase();
    if (!q) {
      dropdown.hidden = true;
      dropdown.innerHTML = '';
      return;
    }

    const projectMap = Tasks.getProjectMap(state);
    const matches = state.tasks
      .filter((t) => {
        const proj = projectMap.get(t.projectId);
        const tagsStr = Array.isArray(t.tags) ? t.tags.join(' ') : '';
        const hay = `${t.title} ${t.description || ''} ${t.assignee || ''} ${proj ? proj.name : ''} ${tagsStr}`.toLowerCase();
        return hay.includes(q);
      })
      .slice(0, 6);

    if (matches.length === 0) {
      dropdown.innerHTML = `<div style="padding:12px; font-size:13px; color:var(--color-text-secondary);">No tasks matching "${Storage.escapeHTML(query)}"</div>`;
    } else {
      dropdown.innerHTML = matches
        .map((t) => {
          const proj = projectMap.get(t.projectId);
          return `
            <button
              type="button"
              class="search-result-item"
              data-action="edit-task"
              data-task-id="${Storage.escapeHTML(t.id)}"
            >
              <span class="search-result-title">${Storage.escapeHTML(t.title)}</span>
              <span class="search-result-meta">${Storage.escapeHTML(proj ? proj.name : 'Task')}</span>
            </button>
          `;
        })
        .join('');
    }
    dropdown.hidden = false;
  }

  /* ========================================================================
     Navigation & Full Render Orchestrator
     ======================================================================== */

  function navigateToPage(page) {
    if (!PAGE_TITLES[page]) return;
    uiState.activePage = page;

    document.querySelectorAll('.page-view').forEach((section) => {
      const isMatch = section.id === `page-${page}`;
      section.hidden = !isMatch;
      section.classList.toggle('is-active', isMatch);
    });

    document.querySelectorAll('.nav-item[data-page]').forEach((btn) => {
      const isCurrent = btn.dataset.page === page;
      btn.classList.toggle('is-active', isCurrent);
      if (isCurrent) {
        btn.setAttribute('aria-current', 'page');
      } else {
        btn.removeAttribute('aria-current');
      }
    });

    const titleEl = document.getElementById('topbarTitle');
    if (titleEl) titleEl.textContent = PAGE_TITLES[page];

    closeMobileSidebar();
    renderAll();
  }

  function renderAll() {
    applyTheme(state.theme);
    syncUserProfileUI();
    syncSidebarBadgesAndWorkspace();
    renderNotifications();

    if (uiState.activePage === 'dashboard') {
      renderDashboardPage();
    } else if (uiState.activePage === 'tasks') {
      Tasks.renderTasksPage(state, uiState);
    } else if (uiState.activePage === 'projects') {
      Projects.renderProjectsPage(state);
    } else if (uiState.activePage === 'calendar') {
      Calendar.renderCalendarPage(state);
    }
  }

  function openMobileSidebar() {
    document.getElementById('sidebar')?.classList.add('is-open');
    document.getElementById('sidebarBackdrop')?.classList.add('is-open');
    document.getElementById('mobileMenuBtn')?.setAttribute('aria-expanded', 'true');
  }

  function closeMobileSidebar() {
    document.getElementById('sidebar')?.classList.remove('is-open');
    document.getElementById('sidebarBackdrop')?.classList.remove('is-open');
    document.getElementById('mobileMenuBtn')?.setAttribute('aria-expanded', 'false');
  }

  function openConfirmModal({ title, message, confirmLabel = 'Confirm', onConfirm }) {
    const modal = document.getElementById('confirmModal');
    document.getElementById('confirmModalTitle').textContent = title;
    document.getElementById('confirmModalMessage').textContent = message;
    const actionBtn = document.getElementById('confirmModalActionBtn');
    actionBtn.textContent = confirmLabel;
    uiState.confirmCallback = onConfirm;
    modal.hidden = false;
    setTimeout(() => actionBtn.focus(), 20);
  }

  function closeAllModals() {
    document.querySelectorAll('.modal-backdrop').forEach((m) => {
      m.hidden = true;
    });
    uiState.confirmCallback = null;
  }

  function closeAllPopovers() {
    const accPop = document.getElementById('accountPopover');
    const notifPop = document.getElementById('notificationsPopover');
    const searchPop = document.getElementById('globalSearchResults');
    if (accPop) accPop.hidden = true;
    if (notifPop) notifPop.hidden = true;
    if (searchPop) searchPop.hidden = true;
    document.getElementById('accountMenuBtn')?.setAttribute('aria-expanded', 'false');
    document.getElementById('notificationBtn')?.setAttribute('aria-expanded', 'false');
  }

  /* ========================================================================
     JSON Export & Import
     ======================================================================== */

  function exportTasksAsJSON() {
    const payload = {
      exportedAt: new Date().toISOString(),
      app: 'TASKFLOW',
      projects: state.projects,
      tasks: state.tasks,
      activityLog: state.activityLog || [],
      user: state.user,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `taskflow-backup-${Storage.getTodayISO()}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    Storage.showToast('Exported tasks & projects as JSON.', 'success');
  }

  function handleImportJSONFile(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (!parsed || !Array.isArray(parsed.tasks) || !Array.isArray(parsed.projects)) {
          Storage.showToast('Invalid JSON format. Expected tasks and projects arrays.', 'error');
          return;
        }
        state.projects = parsed.projects;
        state.tasks = parsed.tasks.map((t) => ({
          ...t,
          subtasks: Array.isArray(t.subtasks) ? t.subtasks : [],
          tags: Array.isArray(t.tags) ? t.tags.filter(Boolean) : [],
          colorFlag: typeof t.colorFlag === 'string' ? t.colorFlag : '',
          estimatedHours: typeof t.estimatedHours === 'number' ? t.estimatedHours : 0,
          loggedMinutes: typeof t.loggedMinutes === 'number' ? t.loggedMinutes : 0,
          activeTimerStartedAt:
            typeof t.activeTimerStartedAt === 'number' ? t.activeTimerStartedAt : null,
        }));
        if (Array.isArray(parsed.activityLog)) {
          state.activityLog = parsed.activityLog;
        } else {
          Storage.recordActivity(state, {
            type: 'task_updated',
            summary: `Imported ${parsed.tasks.length} tasks from JSON backup`,
          });
        }
        if (parsed.user && parsed.user.name) {
          state.user = { ...state.user, ...parsed.user };
        }
        Storage.saveState(state);
        renderAll();
        Storage.showToast(`Imported ${parsed.tasks.length} tasks successfully.`, 'success');
      } catch (err) {
        console.error('JSON import error:', err);
        Storage.showToast('Could not parse the selected JSON file.', 'error');
      }
    };
    reader.readAsText(file);
  }

  /* ========================================================================
     Event Wiring
     ======================================================================== */

  function bindEvents() {
    // Sidebar Navigation
    document.querySelectorAll('.nav-item[data-page], [data-nav-page]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        const page = btn.dataset.page || btn.dataset.navPage;
        if (page) navigateToPage(page);
      });
    });

    // Jump links ("View all tasks", "View calendar", "Open Board")
    document.querySelectorAll('[data-nav-jump]').forEach((btn) => {
      btn.addEventListener('click', () => {
        navigateToPage(btn.dataset.navJump);
      });
    });

    document.getElementById('dashboardViewTasksBtn')?.addEventListener('click', () => {
      uiState.taskViewMode = 'kanban';
      navigateToPage('tasks');
    });

    document.getElementById('openAnalyticsReportBtn')?.addEventListener('click', () => {
      openAnalyticsModal();
    });

    document.getElementById('exportAnalyticsCsvBtn')?.addEventListener('click', () => {
      exportAnalyticsCSV();
    });

    // Workspaces switching
    document.getElementById('workspaceList')?.addEventListener('click', (e) => {
      const btn = e.target.closest('.workspace-item');
      if (!btn) return;
      state.activeWorkspace = btn.dataset.workspace || 'all';
      Storage.saveState(state);
      closeMobileSidebar();
      renderAll();
      Storage.showToast(
        `Switched to ${Storage.WORKSPACE_LABELS[state.activeWorkspace] || 'Workspace'}.`,
        'info'
      );
    });

    // Mobile drawer
    document.getElementById('mobileMenuBtn')?.addEventListener('click', openMobileSidebar);
    document.getElementById('sidebarCloseBtn')?.addEventListener('click', closeMobileSidebar);
    document.getElementById('sidebarBackdrop')?.addEventListener('click', closeMobileSidebar);

    // Topbar Add Task & Tasks Page Add Task
    document.getElementById('topbarAddTaskBtn')?.addEventListener('click', () => {
      Tasks.openTaskModal(state);
    });
    document.getElementById('tasksAddBtn')?.addEventListener('click', () => {
      Tasks.openTaskModal(state);
    });
    document.getElementById('topbarAvatarBtn')?.addEventListener('click', () => {
      navigateToPage('settings');
    });

    // Account popover
    document.getElementById('accountMenuBtn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      const pop = document.getElementById('accountPopover');
      const willOpen = pop.hidden;
      closeAllPopovers();
      pop.hidden = !willOpen;
      e.currentTarget.setAttribute('aria-expanded', String(willOpen));
    });

    document.getElementById('accountPopover')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-account-action]');
      if (!btn) return;
      const action = btn.dataset.accountAction;
      closeAllPopovers();
      if (action === 'profile') {
        navigateToPage('settings');
      } else if (action === 'theme') {
        state.theme = state.theme === 'dark' ? 'light' : 'dark';
        Storage.saveState(state);
        applyTheme(state.theme);
      } else if (action === 'shortcuts') {
        const shortcutsModal = document.getElementById('shortcutsModal');
        if (shortcutsModal) shortcutsModal.hidden = false;
      } else if (action === 'export') {
        exportTasksAsJSON();
      }
    });

    // Notifications popover
    document.getElementById('notificationBtn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      const pop = document.getElementById('notificationsPopover');
      const willOpen = pop.hidden;
      closeAllPopovers();
      pop.hidden = !willOpen;
      e.currentTarget.setAttribute('aria-expanded', String(willOpen));
    });

    document.getElementById('markAllReadBtn')?.addEventListener('click', () => {
      const alerts = getActiveAlerts();
      const set = new Set(state.dismissedAlertIds || []);
      alerts.forEach((a) => set.add(a.id));
      state.dismissedAlertIds = Array.from(set);
      Storage.saveState(state);
      renderNotifications();
      Storage.showToast('Notifications dismissed.', 'info');
    });

    // Global Search
    const globalSearch = document.getElementById('globalSearchInput');
    globalSearch?.addEventListener('input', (e) => {
      renderGlobalSearchDropdown(e.target.value);
    });
    globalSearch?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        uiState.taskFilters.search = globalSearch.value.trim();
        const tasksSearchInput = document.getElementById('tasksSearchInput');
        if (tasksSearchInput) tasksSearchInput.value = uiState.taskFilters.search;
        document.getElementById('globalSearchResults').hidden = true;
        navigateToPage('tasks');
      }
    });

    // My Tasks View Mode Toggle
    document.querySelectorAll('[data-view-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        uiState.taskViewMode = btn.dataset.viewMode;
        Tasks.renderTasksPage(state, uiState);
      });
    });

    // My Tasks Filters & Sorting
    document.getElementById('tasksSearchInput')?.addEventListener('input', (e) => {
      uiState.taskFilters.search = e.target.value;
      Tasks.renderTasksPage(state, uiState);
    });
    document.getElementById('tasksStatusFilter')?.addEventListener('change', (e) => {
      uiState.taskFilters.status = e.target.value;
      Tasks.renderTasksPage(state, uiState);
    });
    document.getElementById('tasksPriorityFilter')?.addEventListener('change', (e) => {
      uiState.taskFilters.priority = e.target.value;
      Tasks.renderTasksPage(state, uiState);
    });
    document.getElementById('tasksProjectFilter')?.addEventListener('change', (e) => {
      uiState.taskFilters.projectId = e.target.value;
      Tasks.renderTasksPage(state, uiState);
    });
    document.getElementById('tasksTagFilter')?.addEventListener('change', (e) => {
      uiState.taskFilters.tag = e.target.value;
      Tasks.renderTasksPage(state, uiState);
    });
    document.getElementById('tasksSortSelect')?.addEventListener('change', (e) => {
      uiState.taskFilters.sortBy = e.target.value;
      Tasks.renderTasksPage(state, uiState);
    });
    document.getElementById('tasksClearFiltersBtn')?.addEventListener('click', () => {
      uiState.taskFilters = {
        search: '',
        status: 'all',
        priority: 'all',
        projectId: 'all',
        tag: 'all',
        sortBy: 'due_asc',
      };
      document.getElementById('tasksSearchInput').value = '';
      document.getElementById('tasksStatusFilter').value = 'all';
      document.getElementById('tasksPriorityFilter').value = 'all';
      document.getElementById('tasksProjectFilter').value = 'all';
      const tagFilterEl = document.getElementById('tasksTagFilter');
      if (tagFilterEl) tagFilterEl.value = 'all';
      document.getElementById('tasksSortSelect').value = 'due_asc';
      Tasks.renderTasksPage(state, uiState);
    });

    // Kanban Drag and Drop
    Tasks.bindKanbanDragAndDrop(
      document.getElementById('tasksKanbanView'),
      () => state,
      renderAll
    );

    // Projects Page Actions
    document.getElementById('addProjectBtn')?.addEventListener('click', () => {
      Projects.openProjectModal(state);
    });

    document.getElementById('projectColorSwatches')?.addEventListener('click', (e) => {
      const btn = e.target.closest('.color-swatch');
      if (!btn) return;
      const color = btn.dataset.color;
      document.getElementById('projectColorInput').value = color;
      Projects.syncColorSwatches(color);
    });

    // Calendar Controls
    document.getElementById('calendarPrevBtn')?.addEventListener('click', () => {
      Calendar.navigateMonth(-1);
      Calendar.renderCalendarPage(state);
    });
    document.getElementById('calendarNextBtn')?.addEventListener('click', () => {
      Calendar.navigateMonth(1);
      Calendar.renderCalendarPage(state);
    });
    document.getElementById('calendarTodayBtn')?.addEventListener('click', () => {
      Calendar.jumpToToday();
      Calendar.renderCalendarPage(state);
    });
    document.getElementById('calendarGrid')?.addEventListener('click', (e) => {
      const cell = e.target.closest('.calendar-cell');
      if (!cell || !cell.dataset.date) return;
      Calendar.setSelectedDate(cell.dataset.date);
      Calendar.renderCalendarPage(state);
    });
    document.getElementById('calendarAddForDateBtn')?.addEventListener('click', () => {
      Tasks.openTaskModal(state, { defaultDate: Calendar.getSelectedDate() });
    });

    // Settings: Profile
    document.querySelectorAll('.avatar-choice-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const url = btn.dataset.avatarUrl;
        document.getElementById('settingsAvatarPreview').src = url;
        document.querySelectorAll('.avatar-choice-btn').forEach((b) => {
          b.classList.toggle('is-selected', b === btn);
        });
      });
    });

    document.getElementById('profileSettingsForm')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const nameInput = document.getElementById('profileNameInput');
      const emailInput = document.getElementById('profileEmailInput');
      const nameErr = document.getElementById('profileNameError');
      const emailErr = document.getElementById('profileEmailError');

      nameErr.textContent = '';
      emailErr.textContent = '';

      const name = nameInput.value.trim();
      const email = emailInput.value.trim();
      let valid = true;

      if (!name) {
        nameErr.textContent = 'Full name is required.';
        valid = false;
      }
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        emailErr.textContent = 'Enter a valid email address.';
        valid = false;
      }
      if (!valid) return;

      const selectedAvatarBtn = document.querySelector('.avatar-choice-btn.is-selected');
      state.user = {
        name,
        email,
        avatar: selectedAvatarBtn ? selectedAvatarBtn.dataset.avatarUrl : state.user.avatar,
      };
      Storage.saveState(state);
      renderAll();
      Storage.showToast('Profile settings saved.', 'success');
    });

    // Settings: Appearance
    document.querySelectorAll('[data-theme-choice]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.theme = btn.dataset.themeChoice === 'dark' ? 'dark' : 'light';
        Storage.saveState(state);
        applyTheme(state.theme);
        Storage.showToast(`Switched to ${state.theme} mode.`, 'info');
      });
    });

    // Settings: Data Management
    document.getElementById('exportJsonBtn')?.addEventListener('click', exportTasksAsJSON);

    document.getElementById('importJsonBtn')?.addEventListener('click', () => {
      document.getElementById('importJsonInput')?.click();
    });

    document.getElementById('importJsonInput')?.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (file) {
        handleImportJSONFile(file);
        e.target.value = '';
      }
    });

    document.getElementById('resetDemoBtn')?.addEventListener('click', () => {
      openConfirmModal({
        title: 'Restore Demo Data',
        message:
          'This will replace your current tasks and projects with the default 24-task TaskFlow demo dataset.',
        confirmLabel: 'Restore Demo Data',
        onConfirm: () => {
          state = Storage.resetToDemoData();
          renderAll();
          Storage.showToast('Demo data restored.', 'success');
        },
      });
    });

    document.getElementById('clearDataBtn')?.addEventListener('click', () => {
      openConfirmModal({
        title: 'Clear All Data',
        message:
          'Are you sure you want to remove all tasks and projects from LocalStorage? This cannot be undone.',
        confirmLabel: 'Clear Everything',
        onConfirm: () => {
          state = Storage.clearWorkspaceData(state);
          renderAll();
          Storage.showToast('All tasks and projects cleared.', 'info');
        },
      });
    });

    // Subtask Checklist inside Task Modal
    const newSubtaskInput = document.getElementById('newSubtaskInput');
    document.getElementById('addSubtaskBtn')?.addEventListener('click', () => {
      if (!newSubtaskInput) return;
      Tasks.addDraftSubtask(newSubtaskInput.value);
      newSubtaskInput.value = '';
      newSubtaskInput.focus();
    });

    newSubtaskInput?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        Tasks.addDraftSubtask(newSubtaskInput.value);
        newSubtaskInput.value = '';
      }
    });

    document.getElementById('taskSubtasksList')?.addEventListener('change', (e) => {
      const toggle = e.target.closest('[data-subtask-toggle]');
      if (toggle) {
        Tasks.toggleDraftSubtask(toggle.dataset.subtaskToggle);
      }
    });

    document.getElementById('taskSubtasksList')?.addEventListener('click', (e) => {
      const removeBtn = e.target.closest('[data-subtask-remove]');
      if (removeBtn) {
        Tasks.removeDraftSubtask(removeBtn.dataset.subtaskRemove);
      }
    });

    // Tags & Color Flags inside Task Modal
    const newTagInput = document.getElementById('newTaskTagInput');
    document.getElementById('addTaskTagBtn')?.addEventListener('click', () => {
      if (!newTagInput) return;
      Tasks.addDraftTag(newTagInput.value);
      newTagInput.value = '';
      newTagInput.focus();
    });

    newTagInput?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        Tasks.addDraftTag(newTagInput.value);
        newTagInput.value = '';
      }
    });

    document.getElementById('taskModalTagsList')?.addEventListener('click', (e) => {
      const removeBtn = e.target.closest('[data-tag-remove]');
      if (removeBtn) {
        Tasks.removeDraftTag(removeBtn.dataset.tagRemove);
      }
    });

    document.getElementById('taskFlagSwatches')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-flag-color]');
      if (!btn) return;
      const color = btn.dataset.flagColor || '';
      const hiddenInput = document.getElementById('taskColorFlagInput');
      if (hiddenInput) hiddenInput.value = color;
      Tasks.syncFlagSwatches(color);
    });

    // Quick-log Time Buttons inside Task Modal
    document.querySelector('.time-quick-actions')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-quick-time]');
      if (!btn) return;
      const mins = parseInt(btn.dataset.quickTime, 10) || 0;
      const loggedInput = document.getElementById('taskLoggedHoursInput');
      if (!loggedInput || mins <= 0) return;
      const currentHours = Math.max(0, parseFloat(loggedInput.value) || 0);
      const nextHours = Number((currentHours + mins / 60).toFixed(2));
      loggedInput.value = String(nextHours);
    });

    // Modals Submit
    document.getElementById('taskForm')?.addEventListener('submit', (e) => {
      e.preventDefault();
      Tasks.handleTaskFormSubmit(state, renderAll);
    });

    document.getElementById('projectForm')?.addEventListener('submit', (e) => {
      e.preventDefault();
      Projects.handleProjectFormSubmit(state, renderAll);
    });

    document.getElementById('confirmModalActionBtn')?.addEventListener('click', () => {
      const cb = uiState.confirmCallback;
      closeAllModals();
      if (typeof cb === 'function') cb();
    });

    // Modal close via button or backdrop click
    document.addEventListener('click', (e) => {
      const closeBtn = e.target.closest('[data-close-modal]');
      if (closeBtn) {
        const modalId = closeBtn.dataset.closeModal;
        const modal = document.getElementById(modalId);
        if (modal) modal.hidden = true;
        if (modalId === 'confirmModal') uiState.confirmCallback = null;
        return;
      }

      if (e.target.classList && e.target.classList.contains('modal-backdrop')) {
        e.target.hidden = true;
        if (e.target.id === 'confirmModal') uiState.confirmCallback = null;
        return;
      }

      // Close popovers when clicking outside
      if (
        !e.target.closest('.notification-anchor') &&
        !e.target.closest('.sidebar-footer') &&
        !e.target.closest('.topbar-search')
      ) {
        closeAllPopovers();
      }
    });

    // Global Keyboard Shortcuts & Escape handling
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        closeAllModals();
        closeAllPopovers();
        closeMobileSidebar();
        if (document.activeElement === document.getElementById('globalSearchInput')) {
          document.getElementById('globalSearchInput').blur();
        }
        return;
      }

      if (e.ctrlKey || e.metaKey || e.altKey) return;

      const target = e.target;
      const isEditingField =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if (isEditingField) return;

      const hasOpenModal = Boolean(document.querySelector('.modal-backdrop:not([hidden])'));
      if (hasOpenModal) return;

      const key = e.key.toLowerCase();

      if (e.key === '/') {
        e.preventDefault();
        closeAllPopovers();
        const globalSearchInput = document.getElementById('globalSearchInput');
        if (globalSearchInput && globalSearchInput.offsetParent !== null) {
          globalSearchInput.focus();
          globalSearchInput.select();
        } else {
          navigateToPage('tasks');
          setTimeout(() => document.getElementById('tasksSearchInput')?.focus(), 20);
        }
        return;
      }

      if (key === 'n') {
        e.preventDefault();
        closeAllPopovers();
        Tasks.openTaskModal(state);
        return;
      }

      if (e.key === '?') {
        e.preventDefault();
        closeAllPopovers();
        const shortcutsModal = document.getElementById('shortcutsModal');
        if (shortcutsModal) shortcutsModal.hidden = false;
        return;
      }

      if (key === 'l') {
        e.preventDefault();
        uiState.taskViewMode = 'list';
        navigateToPage('tasks');
        return;
      }

      if (key === 'k') {
        e.preventDefault();
        uiState.taskViewMode = 'kanban';
        navigateToPage('tasks');
        return;
      }

      if (key === 'r') {
        e.preventDefault();
        openAnalyticsModal();
        return;
      }

      const pageShortcuts = {
        '1': 'dashboard',
        '2': 'tasks',
        '3': 'projects',
        '4': 'calendar',
        '5': 'settings',
      };

      if (pageShortcuts[e.key]) {
        e.preventDefault();
        closeAllPopovers();
        navigateToPage(pageShortcuts[e.key]);
      }
    });

    // Global Event Delegation for Task & Project actions across all views
    document.addEventListener('change', (e) => {
      const toggleEl = e.target.closest('[data-action="toggle-complete"]');
      if (toggleEl) {
        Tasks.toggleTaskCompletion(state, toggleEl.dataset.taskId, renderAll);
        return;
      }

      const statusSelect = e.target.closest('[data-action="change-status"]');
      if (statusSelect) {
        Tasks.changeTaskStatus(state, statusSelect.dataset.taskId, statusSelect.value, renderAll);
      }
    });

    document.addEventListener('click', (e) => {
      const actionEl = e.target.closest('[data-action]');
      if (actionEl) {
        const action = actionEl.dataset.action;
        const taskId = actionEl.dataset.taskId;
        const projectId = actionEl.dataset.projectId;

        if (action === 'edit-task' && taskId) {
          closeAllPopovers();
          Tasks.openTaskModal(state, { taskId });
        } else if (action === 'cycle-flag' && taskId) {
          Tasks.cycleTaskFlag(state, taskId, renderAll);
        } else if (action === 'filter-tag') {
          const tag = actionEl.dataset.tag;
          if (tag) {
            uiState.taskFilters.tag = uiState.taskFilters.tag === tag ? 'all' : tag;
            const tagFilterEl = document.getElementById('tasksTagFilter');
            if (tagFilterEl) tagFilterEl.value = uiState.taskFilters.tag;
            if (uiState.activePage !== 'tasks') {
              navigateToPage('tasks');
            } else {
              Tasks.renderTasksPage(state, uiState);
            }
          }
        } else if (action === 'toggle-timer' && taskId) {
          Tasks.toggleTaskTimer(state, taskId, renderAll);
        } else if (action === 'delete-task' && taskId) {
          const target = state.tasks.find((t) => t.id === taskId);
          const proj = target ? state.projects.find((p) => p.id === target.projectId) : null;
          openConfirmModal({
            title: 'Delete Task',
            message: `Delete "${target ? target.title : 'this task'}"? This action cannot be undone.`,
            confirmLabel: 'Delete Task',
            onConfirm: () => {
              state.tasks = state.tasks.filter((t) => t.id !== taskId);
              if (target) {
                Storage.recordActivity(state, {
                  type: 'task_deleted',
                  summary: `Deleted task "${target.title}"`,
                  meta: proj ? proj.name : '',
                });
              }
              Storage.saveState(state);
              renderAll();
              Storage.showToast('Task deleted.', 'info');
            },
          });
        } else if (action === 'create-task') {
          Tasks.openTaskModal(state);
        } else if (action === 'add-in-column') {
          Tasks.openTaskModal(state, { defaultStatus: actionEl.dataset.status || 'todo' });
        } else if (action === 'edit-project' && projectId) {
          Projects.openProjectModal(state, projectId);
        } else if (action === 'delete-project' && projectId) {
          const proj = state.projects.find((p) => p.id === projectId);
          const count = state.tasks.filter((t) => t.projectId === projectId).length;
          openConfirmModal({
            title: 'Delete Project',
            message: `Delete "${proj ? proj.name : 'this project'}" and its ${count} associated task${count === 1 ? '' : 's'}?`,
            confirmLabel: 'Delete Project',
            onConfirm: () => {
              state.projects = state.projects.filter((p) => p.id !== projectId);
              state.tasks = state.tasks.filter((t) => t.projectId !== projectId);
              if (proj) {
                Storage.recordActivity(state, {
                  type: 'project_deleted',
                  summary: `Deleted project "${proj.name}"`,
                  meta: proj.category || '',
                });
              }
              if (uiState.taskFilters.projectId === projectId) {
                uiState.taskFilters.projectId = 'all';
              }
              Storage.saveState(state);
              renderAll();
              Storage.showToast('Project deleted.', 'info');
            },
          });
        } else if (action === 'view-project-tasks' && projectId) {
          uiState.taskFilters.projectId = projectId;
          navigateToPage('tasks');
        }
        return;
      }

      if (e.target.closest('#emptyCreateProjectBtn')) {
        Projects.openProjectModal(state);
      }
    });
  }

  function startLiveTimerTicker() {
    setInterval(() => {
      const runningTasks = state.tasks.filter(
        (t) => typeof t.activeTimerStartedAt === 'number' && t.activeTimerStartedAt > 0
      );
      if (runningTasks.length === 0) return;

      for (const task of runningTasks) {
        const displayEls = document.querySelectorAll(`[data-timer-display="${task.id}"]`);
        if (displayEls.length > 0) {
          const formatted = Storage.formatLiveElapsed(task.activeTimerStartedAt);
          displayEls.forEach((el) => {
            el.textContent = formatted;
          });
        }
      }
    }, 1000);
  }

  /* ========================================================================
     Bootstrap
     ======================================================================== */

  document.addEventListener('DOMContentLoaded', () => {
    bindEvents();
    renderAll();
    startLiveTimerTicker();
    Storage.refreshIcons();
  });
})(window);
