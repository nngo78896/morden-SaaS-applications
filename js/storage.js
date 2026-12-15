/**
 * TASKFLOW — Storage, Demo Data Seeding & Shared Utilities
 */
(function (global) {
  'use strict';

  const STORAGE_KEY = 'taskflow_app_state_v1';

  const AVATARS = {
    Alex: '/assets/images/avatar_alex_1797322610701.jpg',
    Maya: '/assets/images/avatar_maya_1797322610616.jpg',
    Jordan: '/assets/images/avatar_jordan_1797322611592.jpg',
  };

  const WORKSPACE_LABELS = {
    all: 'All Workspaces',
    personal: 'Personal Workspace',
    design: 'Design Team',
    development: 'Development Team',
  };

  function toISODate(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  function getTodayISO() {
    return toISODate(new Date());
  }

  function offsetDateISO(daysOffset) {
    const d = new Date();
    d.setHours(12, 0, 0, 0);
    d.setDate(d.getDate() + daysOffset);
    return toISODate(d);
  }

  function getCurrentWeekDates() {
    const now = new Date();
    now.setHours(12, 0, 0, 0);
    const dayOfWeek = now.getDay(); // 0 = Sun, 1 = Mon ...
    const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
    const monday = new Date(now);
    monday.setDate(now.getDate() + diffToMonday);

    const dates = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(monday);
      d.setDate(monday.getDate() + i);
      dates.push(toISODate(d));
    }
    return dates;
  }

  function createDemoData() {
    const week = getCurrentWeekDates();
    const today = getTodayISO();

    const projects = [
      {
        id: 'project_001',
        name: 'Website Redesign',
        description: 'Redesign the company marketing website with updated brand typography, responsive navigation, and faster checkout flows.',
        category: 'Design',
        workspace: 'design',
        color: '#6366F1',
        dueDate: offsetDateISO(15),
      },
      {
        id: 'project_002',
        name: 'Mobile App Development',
        description: 'Build cross-platform iOS and Android productivity client with offline sync and push deadline reminders.',
        category: 'Development',
        workspace: 'development',
        color: '#10B981',
        dueDate: offsetDateISO(28),
      },
      {
        id: 'project_003',
        name: 'Marketing Campaign',
        description: 'Plan Q1 product launch messaging, lifecycle email templates, and customer case study landing assets.',
        category: 'Marketing',
        workspace: 'personal',
        color: '#F59E0B',
        dueDate: offsetDateISO(10),
      },
    ];

    // 24 realistic tasks: 12 completed, 8 in_progress, 4 overdue (todo / review with past due dates)
    const tasks = [
      // Website Redesign (8 tasks: 6 completed, 1 in_progress, 1 overdue)
      {
        id: 'task_001',
        title: 'Design responsive homepage hero',
        description: 'Create desktop and mobile grid layouts for the primary hero and product preview section.',
        projectId: 'project_001',
        status: 'completed',
        priority: 'high',
        dueDate: offsetDateISO(-1),
        assignee: 'Alex',
        estimatedHours: 4,
        loggedMinutes: 210,
        tags: ['UI', 'Landing'],
        colorFlag: '#6366F1',
        createdAt: offsetDateISO(-8),
        completedAt: week[0],
      },
      {
        id: 'task_002',
        title: 'Audit color contrast tokens',
        description: 'Verify WCAG AA contrast ratios across light and dark mode surfaces for all interactive controls.',
        projectId: 'project_001',
        status: 'completed',
        priority: 'medium',
        dueDate: offsetDateISO(0),
        assignee: 'Maya',
        createdAt: offsetDateISO(-7),
        completedAt: week[0],
      },
      {
        id: 'task_003',
        title: 'Build pricing comparison table',
        description: 'Implement responsive three-tier plan matrix with annual and monthly billing notes.',
        projectId: 'project_001',
        status: 'completed',
        priority: 'medium',
        dueDate: offsetDateISO(1),
        assignee: 'Maya',
        createdAt: offsetDateISO(-6),
        completedAt: week[1],
      },
      {
        id: 'task_004',
        title: 'Finalize navigation drawer states',
        description: 'Polish keyboard focus trap and slide-out animation for tablet and mobile viewports.',
        projectId: 'project_001',
        status: 'completed',
        priority: 'high',
        dueDate: offsetDateISO(2),
        assignee: 'Alex',
        createdAt: offsetDateISO(-6),
        completedAt: week[1],
      },
      {
        id: 'task_005',
        title: 'Optimize SVG product illustrations',
        description: 'Compress hero vector diagrams and verify crisp rendering on high-DPI displays.',
        projectId: 'project_001',
        status: 'completed',
        priority: 'low',
        dueDate: offsetDateISO(3),
        assignee: 'Maya',
        createdAt: offsetDateISO(-5),
        completedAt: week[2],
      },
      {
        id: 'task_006',
        title: 'Write semantic footer landmarks',
        description: 'Structure company links, newsletter form labels, and accessibility landmarks.',
        projectId: 'project_001',
        status: 'completed',
        priority: 'low',
        dueDate: offsetDateISO(4),
        assignee: 'Alex',
        createdAt: offsetDateISO(-5),
        completedAt: week[3],
      },
      {
        id: 'task_007',
        title: 'Review interactive prototype with stakeholders',
        description: 'Collect sign-off feedback on checkout flow and typography scale before handoff.',
        projectId: 'project_001',
        status: 'in_progress',
        priority: 'high',
        dueDate: offsetDateISO(2),
        assignee: 'Alex',
        estimatedHours: 3,
        loggedMinutes: 90,
        tags: ['Prototype', 'Review'],
        colorFlag: '#F59E0B',
        createdAt: offsetDateISO(-3),
        subtasks: [
          { id: 'sub_001', title: 'Export clickable Figma flow links', completed: true },
          { id: 'sub_002', title: 'Walk through mobile checkout steps', completed: true },
          { id: 'sub_003', title: 'Log stakeholder revision notes', completed: false },
          { id: 'sub_004', title: 'Confirm final sign-off for engineering handoff', completed: false },
        ],
      },
      {
        id: 'task_008',
        title: 'Update OpenGraph social preview cards',
        description: 'Generate 1200x630 social sharing images and verify meta tag previews.',
        projectId: 'project_001',
        status: 'review',
        priority: 'high',
        dueDate: offsetDateISO(-2),
        assignee: 'Maya',
        estimatedHours: 2,
        loggedMinutes: 135,
        tags: ['SEO', 'Assets'],
        colorFlag: '#EC4899',
        createdAt: offsetDateISO(-9),
        subtasks: [
          { id: 'sub_005', title: 'Design 1200x630 OpenGraph banner', completed: true },
          { id: 'sub_006', title: 'Verify Twitter & LinkedIn card tags', completed: false },
        ],
      },

      // Mobile App Development (11 tasks: 3 completed, 6 in_progress, 2 overdue)
      {
        id: 'task_009',
        title: 'Set up offline LocalStorage sync queue',
        description: 'Persist pending task mutations locally and reconcile timestamps upon reconnection.',
        projectId: 'project_002',
        status: 'completed',
        priority: 'high',
        dueDate: offsetDateISO(-2),
        assignee: 'Jordan',
        createdAt: offsetDateISO(-10),
        completedAt: week[2],
      },
      {
        id: 'task_010',
        title: 'Implement biometric lock screen',
        description: 'Add optional Face ID / Touch ID prompt when opening sensitive team workspaces.',
        projectId: 'project_002',
        status: 'completed',
        priority: 'medium',
        dueDate: offsetDateISO(0),
        assignee: 'Jordan',
        createdAt: offsetDateISO(-8),
        completedAt: week[4],
      },
      {
        id: 'task_011',
        title: 'Configure push notification payloads',
        description: 'Define structured payload schema for deadline alerts and task assignment updates.',
        projectId: 'project_002',
        status: 'completed',
        priority: 'medium',
        dueDate: offsetDateISO(1),
        assignee: 'Alex',
        createdAt: offsetDateISO(-7),
        completedAt: week[4],
      },
      {
        id: 'task_012',
        title: 'Build Kanban swipe gestures for touch',
        description: 'Support smooth horizontal column scrolling and card drag reordering on mobile.',
        projectId: 'project_002',
        status: 'in_progress',
        priority: 'high',
        dueDate: offsetDateISO(1),
        assignee: 'Jordan',
        estimatedHours: 6,
        loggedMinutes: 180,
        tags: ['Mobile', 'Touch'],
        colorFlag: '#10B981',
        createdAt: offsetDateISO(-4),
        subtasks: [
          { id: 'sub_007', title: 'Add CSS scroll-snap to Kanban columns', completed: true },
          { id: 'sub_008', title: 'Test card drag handles on 375px viewport', completed: false },
          { id: 'sub_009', title: 'Verify accessible keyboard fallback controls', completed: false },
        ],
      },
      {
        id: 'task_013',
        title: 'Optimize task list virtual scrolling',
        description: 'Ensure 60fps scroll performance when rendering workspaces with 500+ active tasks.',
        projectId: 'project_002',
        status: 'in_progress',
        priority: 'medium',
        dueDate: offsetDateISO(4),
        assignee: 'Jordan',
        estimatedHours: 5,
        loggedMinutes: 75,
        tags: ['Performance'],
        colorFlag: '#0EA5E9',
        createdAt: offsetDateISO(-3),
      },
      {
        id: 'task_014',
        title: 'Integrate recurring task scheduler',
        description: 'Allow weekly and monthly repeat intervals when creating deadline-driven tasks.',
        projectId: 'project_002',
        status: 'in_progress',
        priority: 'medium',
        dueDate: offsetDateISO(6),
        assignee: 'Alex',
        createdAt: offsetDateISO(-2),
      },
      {
        id: 'task_015',
        title: 'Add dark mode adaptive splash screen',
        description: 'Match launch screen background tokens with user OS theme preference.',
        projectId: 'project_002',
        status: 'in_progress',
        priority: 'low',
        dueDate: offsetDateISO(8),
        assignee: 'Maya',
        createdAt: offsetDateISO(-2),
      },
      {
        id: 'task_016',
        title: 'Write end-to-end calendar date tests',
        description: 'Cover month boundary transitions, leap years, and timezone-safe ISO formatting.',
        projectId: 'project_002',
        status: 'in_progress',
        priority: 'medium',
        dueDate: offsetDateISO(5),
        assignee: 'Jordan',
        createdAt: offsetDateISO(-1),
      },
      {
        id: 'task_017',
        title: 'Refine search filter debouncing',
        description: 'Keep instant client-side filtering responsive while avoiding unnecessary DOM reflows.',
        projectId: 'project_002',
        status: 'in_progress',
        priority: 'low',
        dueDate: offsetDateISO(9),
        assignee: 'Jordan',
        createdAt: offsetDateISO(-1),
      },
      {
        id: 'task_018',
        title: 'Patch Android keyboard overlap on modals',
        description: 'Ensure form submit actions remain visible above the soft keyboard on 375px screens.',
        projectId: 'project_002',
        status: 'todo',
        priority: 'high',
        dueDate: offsetDateISO(-1),
        assignee: 'Jordan',
        createdAt: offsetDateISO(-6),
      },
      {
        id: 'task_019',
        title: 'Resolve iOS Safari sticky header jitter',
        description: 'Stabilize top navigation bar height during rapid overscroll bounce.',
        projectId: 'project_002',
        status: 'todo',
        priority: 'medium',
        dueDate: offsetDateISO(-3),
        assignee: 'Alex',
        createdAt: offsetDateISO(-8),
      },

      // Marketing Campaign (5 tasks: 3 completed, 1 in_progress, 1 overdue)
      {
        id: 'task_020',
        title: 'Draft Q1 launch announcement post',
        description: 'Outline product highlights, workflow wins, and customer quotes for release day.',
        projectId: 'project_003',
        status: 'completed',
        priority: 'high',
        dueDate: offsetDateISO(-1),
        assignee: 'Alex',
        createdAt: offsetDateISO(-7),
        completedAt: week[5],
      },
      {
        id: 'task_021',
        title: 'Design onboarding email sequence',
        description: 'Create 3-part welcome series showcasing Kanban boards and deadline calendar.',
        projectId: 'project_003',
        status: 'completed',
        priority: 'medium',
        dueDate: offsetDateISO(1),
        assignee: 'Maya',
        createdAt: offsetDateISO(-5),
        completedAt: week[5],
      },
      {
        id: 'task_022',
        title: 'Prepare customer spotlight interview questions',
        description: 'Finalize interview guide with remote design agency team leads.',
        projectId: 'project_003',
        status: 'completed',
        priority: 'low',
        dueDate: offsetDateISO(2),
        assignee: 'Alex',
        createdAt: offsetDateISO(-4),
        completedAt: today,
      },
      {
        id: 'task_023',
        title: 'Schedule social media launch graphics',
        description: 'Prepare square and landscape feature visuals for product launch week.',
        projectId: 'project_003',
        status: 'in_progress',
        priority: 'medium',
        dueDate: offsetDateISO(3),
        assignee: 'Maya',
        createdAt: offsetDateISO(-2),
      },
      {
        id: 'task_024',
        title: 'Approve paid newsletter sponsorship copy',
        description: 'Review final CTA copy and tracking links before publication cutoff.',
        projectId: 'project_003',
        status: 'todo',
        priority: 'high',
        dueDate: offsetDateISO(-4),
        assignee: 'Alex',
        createdAt: offsetDateISO(-9),
      },
    ];

    const nowMs = Date.now();
    const activityLog = [
      {
        id: 'act_001',
        type: 'task_completed',
        actor: 'Alex Morgan',
        summary: 'Completed "Prepare customer spotlight interview questions"',
        meta: 'Marketing Campaign',
        timestamp: new Date(nowMs - 18 * 60 * 1000).toISOString(),
      },
      {
        id: 'act_002',
        type: 'time_logged',
        actor: 'Jordan',
        summary: 'Logged 1h 30m on "Build Kanban swipe gestures for touch"',
        meta: 'Mobile App Development',
        timestamp: new Date(nowMs - 55 * 60 * 1000).toISOString(),
      },
      {
        id: 'act_003',
        type: 'task_status',
        actor: 'Maya',
        summary: 'Moved "Update OpenGraph social preview cards" to Review',
        meta: 'Website Redesign',
        timestamp: new Date(nowMs - 3 * 60 * 60 * 1000).toISOString(),
      },
      {
        id: 'act_004',
        type: 'task_created',
        actor: 'Alex Morgan',
        summary: 'Created task "Schedule social media launch graphics"',
        meta: 'Marketing Campaign',
        timestamp: new Date(nowMs - 6 * 60 * 60 * 1000).toISOString(),
      },
      {
        id: 'act_005',
        type: 'project_updated',
        actor: 'Alex Morgan',
        summary: 'Updated milestone target date for "Website Redesign"',
        meta: 'Design',
        timestamp: new Date(nowMs - 22 * 60 * 60 * 1000).toISOString(),
      },
    ];

    return {
      user: {
        name: 'Alex Morgan',
        email: 'alex@taskflow.io',
        avatar: AVATARS.Alex,
      },
      theme: 'light',
      activeWorkspace: 'all',
      dismissedAlertIds: [],
      projects,
      tasks,
      activityLog,
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        const seeded = createDemoData();
        saveState(seeded);
        return seeded;
      }
      const parsed = JSON.parse(raw);
      return normalizeState(parsed);
    } catch (err) {
      console.error('Failed to read TaskFlow state from LocalStorage:', err);
      const fallback = createDemoData();
      saveState(fallback);
      return fallback;
    }
  }

  function normalizeState(parsed) {
    const defaults = createDemoData();
    return {
      user: {
        name: parsed?.user?.name || defaults.user.name,
        email: parsed?.user?.email || defaults.user.email,
        avatar: parsed?.user?.avatar || defaults.user.avatar,
      },
      theme: parsed?.theme === 'dark' ? 'dark' : 'light',
      activeWorkspace: parsed?.activeWorkspace || 'all',
      dismissedAlertIds: Array.isArray(parsed?.dismissedAlertIds) ? parsed.dismissedAlertIds : [],
      projects: Array.isArray(parsed?.projects) ? parsed.projects : defaults.projects,
      tasks: Array.isArray(parsed?.tasks)
        ? parsed.tasks.map((t) => ({
            ...t,
            subtasks: Array.isArray(t.subtasks) ? t.subtasks : [],
            tags: Array.isArray(t.tags) ? t.tags : [],
            colorFlag: typeof t.colorFlag === 'string' ? t.colorFlag : '',
            estimatedHours: typeof t.estimatedHours === 'number' ? t.estimatedHours : 0,
            loggedMinutes: typeof t.loggedMinutes === 'number' ? t.loggedMinutes : 0,
            activeTimerStartedAt:
              typeof t.activeTimerStartedAt === 'number' ? t.activeTimerStartedAt : null,
          }))
        : defaults.tasks,
      activityLog: Array.isArray(parsed?.activityLog) ? parsed.activityLog : defaults.activityLog,
    };
  }

  function saveState(state) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (err) {
      console.error('Failed to persist TaskFlow state:', err);
    }
  }

  function resetToDemoData() {
    const seeded = createDemoData();
    saveState(seeded);
    return seeded;
  }

  function clearWorkspaceData(currentState) {
    const cleared = {
      ...currentState,
      dismissedAlertIds: [],
      projects: [],
      tasks: [],
      activityLog: [],
    };
    saveState(cleared);
    return cleared;
  }

  function recordActivity(state, { type, summary, meta = '', actor }) {
    if (!state) return;
    if (!Array.isArray(state.activityLog)) {
      state.activityLog = [];
    }
    state.activityLog.unshift({
      id: generateId('act'),
      type: type || 'task_updated',
      actor: actor || state.user?.name || 'Alex Morgan',
      summary,
      meta,
      timestamp: new Date().toISOString(),
    });
    if (state.activityLog.length > 60) {
      state.activityLog.length = 60;
    }
  }

  function generateId(prefix) {
    const rand = Math.random().toString(36).slice(2, 7);
    return `${prefix}_${Date.now().toString(36)}_${rand}`;
  }

  function escapeHTML(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function isTaskOverdue(task) {
    if (!task || task.status === 'completed' || !task.dueDate) return false;
    return task.dueDate < getTodayISO();
  }

  function formatDateDisplay(isoDate) {
    if (!isoDate) return 'No date';
    const parts = isoDate.split('-').map(Number);
    if (parts.length !== 3) return isoDate;
    const d = new Date(parts[0], parts[1] - 1, parts[2]);
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  }

  function formatDateShort(isoDate) {
    if (!isoDate) return '—';
    const parts = isoDate.split('-').map(Number);
    if (parts.length !== 3) return isoDate;
    const d = new Date(parts[0], parts[1] - 1, parts[2]);
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  }

  function getAssigneeAvatar(name) {
    return AVATARS[name] || AVATARS.Alex;
  }

  function formatMinutesShort(totalMinutes) {
    const mins = Math.max(0, Math.round(totalMinutes || 0));
    if (mins === 0) return '0m';
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    if (h === 0) return `${m}m`;
    if (m === 0) return `${h}h`;
    return `${h}h ${m}m`;
  }

  function formatLiveElapsed(startedAtMs) {
    const elapsedSec = Math.max(0, Math.floor((Date.now() - startedAtMs) / 1000));
    const hrs = Math.floor(elapsedSec / 3600);
    const mins = Math.floor((elapsedSec % 3600) / 60);
    const secs = elapsedSec % 60;
    if (hrs > 0) {
      return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
    }
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }

  function formatRelativeTime(isoTimestamp) {
    if (!isoTimestamp) return '';
    const diffSec = Math.max(0, Math.floor((Date.now() - new Date(isoTimestamp).getTime()) / 1000));
    if (diffSec < 60) return 'Just now';
    if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
    if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
    const d = new Date(isoTimestamp);
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  }

  function refreshIcons() {
    if (global.lucide && typeof global.lucide.createIcons === 'function') {
      global.lucide.createIcons();
    }
  }

  function showToast(message, type = 'info') {
    const container = document.getElementById('toastContainer');
    if (!container) return;

    const iconName =
      type === 'success' ? 'check-circle-2' : type === 'error' ? 'alert-circle' : 'info';

    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.innerHTML = `
      <i data-lucide="${iconName}" class="toast-icon"></i>
      <span>${escapeHTML(message)}</span>
    `;
    container.appendChild(toast);
    refreshIcons();

    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(6px)';
      toast.style.transition = 'opacity 180ms ease, transform 180ms ease';
      setTimeout(() => toast.remove(), 200);
    }, 3200);
  }

  // Expose shared namespace
  global.TaskFlow = global.TaskFlow || {};
  global.TaskFlow.Storage = {
    STORAGE_KEY,
    AVATARS,
    WORKSPACE_LABELS,
    toISODate,
    getTodayISO,
    offsetDateISO,
    getCurrentWeekDates,
    loadState,
    saveState,
    resetToDemoData,
    clearWorkspaceData,
    recordActivity,
    generateId,
    escapeHTML,
    isTaskOverdue,
    formatDateDisplay,
    formatDateShort,
    getAssigneeAvatar,
    formatMinutesShort,
    formatLiveElapsed,
    formatRelativeTime,
    refreshIcons,
    showToast,
  };
})(window);
