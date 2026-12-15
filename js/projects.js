/**
 * TASKFLOW — Project Management View & Modal CRUD
 */
(function (global) {
  'use strict';

  const {
    escapeHTML,
    formatDateDisplay,
    getTodayISO,
    generateId,
    refreshIcons,
    showToast,
    saveState,
    recordActivity,
  } = global.TaskFlow.Storage;

  function renderProjectsPage(state) {
    const grid = document.getElementById('projectsGrid');
    if (!grid) return;

    const scopedProjects =
      state.activeWorkspace === 'all'
        ? state.projects
        : state.projects.filter((p) => p.workspace === state.activeWorkspace);

    if (scopedProjects.length === 0) {
      grid.innerHTML = `
        <div class="card settings-card-wide empty-state">
          <div class="empty-state-icon"><i data-lucide="folder-kanban"></i></div>
          <div class="empty-state-title">No projects in this workspace</div>
          <div class="empty-state-desc">Create a project to organize related tasks, deadlines, and team progress.</div>
          <button type="button" class="btn btn-primary btn-sm" id="emptyCreateProjectBtn">
            <i data-lucide="folder-plus"></i>
            <span>Create Project</span>
          </button>
        </div>
      `;
      refreshIcons();
      return;
    }

    grid.innerHTML = scopedProjects
      .map((project) => {
        const projectTasks = state.tasks.filter((t) => t.projectId === project.id);
        const total = projectTasks.length;
        const completed = projectTasks.filter((t) => t.status === 'completed').length;
        const progress = total === 0 ? 0 : Math.round((completed / total) * 100);

        return `
          <article class="project-card" data-project-id="${escapeHTML(project.id)}">
            <div class="project-card-head">
              <div class="project-title-group">
                <span class="project-color-marker" style="background-color: ${escapeHTML(project.color)};"></span>
                <div>
                  <h3 class="project-name">${escapeHTML(project.name)}</h3>
                  <div class="project-category-text">${escapeHTML(project.category || 'General')}</div>
                </div>
              </div>
              <div class="table-actions">
                <button
                  type="button"
                  class="icon-btn"
                  data-action="edit-project"
                  data-project-id="${escapeHTML(project.id)}"
                  aria-label="Edit ${escapeHTML(project.name)}"
                  title="Edit project"
                >
                  <i data-lucide="pencil"></i>
                </button>
                <button
                  type="button"
                  class="icon-btn icon-btn-danger"
                  data-action="delete-project"
                  data-project-id="${escapeHTML(project.id)}"
                  aria-label="Delete ${escapeHTML(project.name)}"
                  title="Delete project"
                >
                  <i data-lucide="trash-2"></i>
                </button>
              </div>
            </div>

            <p class="project-desc">
              ${escapeHTML(project.description || 'No project description added yet.')}
            </p>

            <div class="project-progress-block">
              <div class="project-progress-row">
                <span class="project-progress-label">Completion</span>
                <span class="project-progress-pct tabular-nums">${progress}%</span>
              </div>
              <div class="progress-track" role="progressbar" aria-valuenow="${progress}" aria-valuemin="0" aria-valuemax="100">
                <div
                  class="progress-fill"
                  style="width: ${progress}%; background-color: ${escapeHTML(project.color)};"
                ></div>
              </div>
            </div>

            <div class="project-card-footer">
              <div class="project-meta-stats tabular-nums">
                <span>${total} ${total === 1 ? 'task' : 'tasks'}</span>
                <span aria-hidden="true">·</span>
                <span>Due ${escapeHTML(formatDateDisplay(project.dueDate))}</span>
              </div>
              <button
                type="button"
                class="text-link-btn"
                data-action="view-project-tasks"
                data-project-id="${escapeHTML(project.id)}"
              >
                View tasks
              </button>
            </div>
          </article>
        `;
      })
      .join('');

    refreshIcons();
  }

  function openProjectModal(state, projectId = null) {
    const modal = document.getElementById('projectModal');
    const titleEl = document.getElementById('projectModalTitle');
    const idInput = document.getElementById('projectIdInput');
    const nameInput = document.getElementById('projectNameInput');
    const descInput = document.getElementById('projectDescInput');
    const catSelect = document.getElementById('projectCategoryInput');
    const wsSelect = document.getElementById('projectWorkspaceInput');
    const dueInput = document.getElementById('projectDueDateInput');
    const colorInput = document.getElementById('projectColorInput');

    document.getElementById('projectNameError').textContent = '';
    document.getElementById('projectDueDateError').textContent = '';

    const existing = projectId ? state.projects.find((p) => p.id === projectId) : null;

    if (existing) {
      titleEl.textContent = 'Edit Project';
      idInput.value = existing.id;
      nameInput.value = existing.name;
      descInput.value = existing.description || '';
      catSelect.value = existing.category || 'Design';
      wsSelect.value = existing.workspace || 'personal';
      dueInput.value = existing.dueDate || getTodayISO();
      colorInput.value = existing.color || '#6366F1';
    } else {
      titleEl.textContent = 'Create Project';
      idInput.value = '';
      nameInput.value = '';
      descInput.value = '';
      catSelect.value = 'Design';
      wsSelect.value = state.activeWorkspace !== 'all' ? state.activeWorkspace : 'personal';
      dueInput.value = getTodayISO();
      colorInput.value = '#6366F1';
    }

    syncColorSwatches(colorInput.value);
    modal.hidden = false;
    setTimeout(() => nameInput.focus(), 20);
  }

  function syncColorSwatches(selectedColor) {
    document.querySelectorAll('#projectColorSwatches .color-swatch').forEach((btn) => {
      btn.classList.toggle('is-selected', btn.dataset.color === selectedColor);
    });
  }

  function handleProjectFormSubmit(state, onMutate) {
    const idInput = document.getElementById('projectIdInput');
    const nameInput = document.getElementById('projectNameInput');
    const descInput = document.getElementById('projectDescInput');
    const catSelect = document.getElementById('projectCategoryInput');
    const wsSelect = document.getElementById('projectWorkspaceInput');
    const dueInput = document.getElementById('projectDueDateInput');
    const colorInput = document.getElementById('projectColorInput');

    const nameErr = document.getElementById('projectNameError');
    const dateErr = document.getElementById('projectDueDateError');
    nameErr.textContent = '';
    dateErr.textContent = '';

    const name = nameInput.value.trim();
    const dueDate = dueInput.value;

    let valid = true;
    if (!name) {
      nameErr.textContent = 'Project name is required.';
      valid = false;
    }
    if (!dueDate) {
      dateErr.textContent = 'Target due date is required.';
      valid = false;
    }
    if (!valid) return false;

    const existingId = idInput.value;
    if (existingId) {
      const idx = state.projects.findIndex((p) => p.id === existingId);
      if (idx !== -1) {
        state.projects[idx] = {
          ...state.projects[idx],
          name,
          description: descInput.value.trim(),
          category: catSelect.value,
          workspace: wsSelect.value,
          dueDate,
          color: colorInput.value || '#6366F1',
        };
        recordActivity(state, {
          type: 'project_updated',
          summary: `Updated project "${name}"`,
          meta: catSelect.value,
        });
        saveState(state);
        showToast('Project updated.', 'success');
      }
    } else {
      state.projects.push({
        id: generateId('project'),
        name,
        description: descInput.value.trim(),
        category: catSelect.value,
        workspace: wsSelect.value,
        dueDate,
        color: colorInput.value || '#6366F1',
      });
      recordActivity(state, {
        type: 'project_created',
        summary: `Created project "${name}"`,
        meta: catSelect.value,
      });
      saveState(state);
      showToast('Project created.', 'success');
    }

    document.getElementById('projectModal').hidden = true;
    onMutate();
    return true;
  }

  global.TaskFlow = global.TaskFlow || {};
  global.TaskFlow.Projects = {
    renderProjectsPage,
    openProjectModal,
    syncColorSwatches,
    handleProjectFormSubmit,
  };
})(window);
