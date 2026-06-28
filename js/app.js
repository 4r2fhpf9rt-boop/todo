const state = {
  todos: [],
  filter: 'all',
  search: '',
  selectedPriority: 'medium',
  editingId: null,
  dragSrcId: null,
};

const $ = id => document.getElementById(id);
const todoInput      = $('todoInput');
const addBtn         = $('addBtn');
const todoList       = $('todoList');
const emptyState     = $('emptyState');
const searchInput    = $('searchInput');
const themeToggle    = $('themeToggle');
const totalCount     = $('totalCount');
const activeCount    = $('activeCount');
const completedCount = $('completedCount');
const dueDateInput   = $('dueDateInput');
const bulkActions    = $('bulkActions');

function init() {
  loadFromStorage();
  loadTheme();
  renderDate();
  render();

  addBtn.addEventListener('click', addTodo);
  todoInput.addEventListener('keydown', e => { if (e.key === 'Enter') addTodo(); });
  searchInput.addEventListener('input', () => { state.search = searchInput.value; render(); });
  themeToggle.addEventListener('click', toggleTheme);
  $('clearCompleted').addEventListener('click', clearCompleted);
  $('clearAll').addEventListener('click', clearAll);

  document.querySelectorAll('.filter-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      state.filter = btn.dataset.filter;
      document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      render();
    });
  });

  document.querySelectorAll('.priority-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      state.selectedPriority = btn.dataset.priority;
      document.querySelectorAll('.priority-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
    });
  });
}

function renderDate() {
  $('currentDate').textContent = new Date().toLocaleDateString('ko-KR', {
    year: 'numeric', month: 'long', day: 'numeric', weekday: 'long',
  });
}

function loadFromStorage() {
  const stored = localStorage.getItem('todos-app');
  if (stored) state.todos = JSON.parse(stored);
}

function save() {
  localStorage.setItem('todos-app', JSON.stringify(state.todos));
}

function loadTheme() {
  const theme = localStorage.getItem('todo-theme') || 'light';
  document.documentElement.setAttribute('data-theme', theme);
  themeToggle.textContent = theme === 'dark' ? '☀️' : '🌙';
}

function toggleTheme() {
  const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', next);
  localStorage.setItem('todo-theme', next);
  themeToggle.textContent = next === 'dark' ? '☀️' : '🌙';
}

function addTodo() {
  const text = todoInput.value.trim();
  if (!text) {
    todoInput.classList.add('shake');
    todoInput.addEventListener('animationend', () => todoInput.classList.remove('shake'), { once: true });
    todoInput.focus();
    return;
  }
  state.todos.unshift({
    id: Date.now().toString(),
    text,
    completed: false,
    priority: state.selectedPriority,
    dueDate: dueDateInput.value || null,
    createdAt: new Date().toISOString(),
  });
  save();
  todoInput.value = '';
  dueDateInput.value = '';
  todoInput.focus();
  render();
}

function toggleTodo(id) {
  const todo = state.todos.find(t => t.id === id);
  if (!todo) return;
  todo.completed = !todo.completed;
  save();
  render();
}

function deleteTodo(id) {
  state.todos = state.todos.filter(t => t.id !== id);
  save();
  render();
}

function startEdit(id) {
  state.editingId = id;
  render();
  const input = todoList.querySelector('.todo-edit-input');
  if (input) { input.focus(); input.select(); }
}

function saveEdit(id) {
  const input = todoList.querySelector('.todo-edit-input');
  const text = input?.value.trim();
  if (!text) return;
  const todo = state.todos.find(t => t.id === id);
  if (todo) { todo.text = text; save(); }
  state.editingId = null;
  render();
}

function cancelEdit() {
  state.editingId = null;
  render();
}

function clearCompleted() {
  if (!state.todos.some(t => t.completed)) return;
  if (!confirm('완료된 항목을 모두 삭제할까요?')) return;
  state.todos = state.todos.filter(t => !t.completed);
  save();
  render();
}

function clearAll() {
  if (!state.todos.length) return;
  if (!confirm('모든 항목을 삭제할까요?')) return;
  state.todos = [];
  save();
  render();
}

function getFiltered() {
  return state.todos.filter(todo => {
    const matchFilter =
      state.filter === 'all' ||
      (state.filter === 'active' && !todo.completed) ||
      (state.filter === 'completed' && todo.completed);
    const matchSearch = !state.search ||
      todo.text.toLowerCase().includes(state.search.toLowerCase());
    return matchFilter && matchSearch;
  });
}

function render() {
  const filtered = getFiltered();
  const total = state.todos.length;
  const done  = state.todos.filter(t => t.completed).length;

  totalCount.textContent     = total;
  activeCount.textContent    = total - done;
  completedCount.textContent = done;
  bulkActions.style.display  = total > 0 ? 'flex' : 'none';

  if (filtered.length === 0) {
    todoList.innerHTML = '';
    emptyState.querySelector('.empty-text').textContent =
      state.search               ? '검색 결과가 없습니다.' :
      state.filter === 'completed' ? '완료된 항목이 없습니다.' :
      state.filter === 'active'    ? '진행 중인 항목이 없습니다.' :
                                     '할 일이 없습니다. 새 할 일을 추가해보세요!';
    todoList.appendChild(emptyState);
    return;
  }

  todoList.innerHTML = filtered.map(renderItem).join('');
  bindItemEvents();
  bindDragDrop();
}

function esc(text) {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderItem(todo) {
  const today   = new Date().toISOString().slice(0, 10);
  const overdue = todo.dueDate && todo.dueDate < today && !todo.completed;
  const dueFmt  = todo.dueDate
    ? new Date(todo.dueDate + 'T00:00:00').toLocaleDateString('ko-KR', { month: 'short', day: 'numeric' })
    : '';
  const createdFmt   = new Date(todo.createdAt).toLocaleDateString('ko-KR');
  const priorityLabel = { high: '높음', medium: '보통', low: '낮음' }[todo.priority];
  const isEditing    = state.editingId === todo.id;

  return `
    <div class="todo-item priority-${todo.priority} ${todo.completed ? 'completed' : ''}" data-id="${todo.id}" draggable="true">
      <div class="todo-checkbox" data-action="toggle" data-id="${todo.id}"></div>
      <div class="todo-content">
        ${isEditing
          ? `<input class="todo-edit-input" value="${esc(todo.text)}" data-id="${todo.id}">`
          : `<div class="todo-text">${esc(todo.text)}</div>`}
        <div class="todo-meta">
          <span class="priority-badge ${todo.priority}">${priorityLabel}</span>
          ${todo.dueDate ? `<span class="due-date ${overdue ? 'overdue' : ''}">📅 ${dueFmt}${overdue ? ' (지남)' : ''}</span>` : ''}
          <span class="created-at">${createdFmt}</span>
        </div>
      </div>
      <div class="todo-actions">
        ${isEditing ? `
          <button class="action-btn save" data-action="save" data-id="${todo.id}" title="저장">✓</button>
          <button class="action-btn" data-action="cancel" title="취소">✕</button>
        ` : `
          <button class="action-btn edit" data-action="edit" data-id="${todo.id}" title="수정">✏️</button>
          <button class="action-btn delete" data-action="delete" data-id="${todo.id}" title="삭제">🗑️</button>
        `}
      </div>
    </div>`;
}

function bindItemEvents() {
  todoList.querySelectorAll('[data-action]').forEach(el => {
    el.addEventListener('click', e => {
      e.stopPropagation();
      const { action, id } = el.dataset;
      if (action === 'toggle') toggleTodo(id);
      else if (action === 'delete') deleteTodo(id);
      else if (action === 'edit') startEdit(id);
      else if (action === 'save') saveEdit(id);
      else if (action === 'cancel') cancelEdit();
    });
  });

  const editInput = todoList.querySelector('.todo-edit-input');
  if (editInput) {
    editInput.addEventListener('keydown', e => {
      if (e.key === 'Enter') saveEdit(state.editingId);
      if (e.key === 'Escape') cancelEdit();
    });
  }
}

function bindDragDrop() {
  todoList.querySelectorAll('.todo-item').forEach(item => {
    item.addEventListener('dragstart', e => {
      state.dragSrcId = item.dataset.id;
      item.classList.add('dragging');
      e.dataTransfer.effectAllowed = 'move';
    });
    item.addEventListener('dragend', () => {
      item.classList.remove('dragging');
      todoList.querySelectorAll('.drag-over').forEach(el => el.classList.remove('drag-over'));
    });
    item.addEventListener('dragover', e => {
      e.preventDefault();
      todoList.querySelectorAll('.drag-over').forEach(el => el.classList.remove('drag-over'));
      item.classList.add('drag-over');
    });
    item.addEventListener('drop', e => {
      e.preventDefault();
      if (state.dragSrcId === item.dataset.id) return;
      const from = state.todos.findIndex(t => t.id === state.dragSrcId);
      const to   = state.todos.findIndex(t => t.id === item.dataset.id);
      if (from === -1 || to === -1) return;
      const [moved] = state.todos.splice(from, 1);
      state.todos.splice(to, 0, moved);
      save();
      render();
    });
  });
}

init();
