// Firebase 구성 객체 (본인 프로젝트 값으로 교체해서 사용하세요)
const firebaseConfig = {
  apiKey: 'YOUR_API_KEY',
  authDomain: 'YOUR_AUTH_DOMAIN',
  projectId: 'yun-todo-backend-7f508', // 사용자 프로젝트 ID
  storageBucket: 'YOUR_STORAGE_BUCKET',
  messagingSenderId: 'YOUR_MESSAGING_SENDER_ID',
  appId: 'YOUR_APP_ID',
  measurementId: 'YOUR_MEASUREMENT_ID', // Google Analytics를 사용하는 경우
  // Realtime Database를 사용할 경우 databaseURL도 설정해 주세요.
  // 예: 'https://yun-todo-backend-7f508-default-rtdb.firebaseio.com'
  // databaseURL: 'YOUR_DATABASE_URL',
};

// Firebase 초기화
firebase.initializeApp(firebaseConfig);
const db = firebase.database();
const todosRef = db.ref('todos');

const todoInput = document.getElementById('todo-input');
const addBtn = document.getElementById('add-btn');
const calendarGrid = document.getElementById('calendar-grid');
const monthLabel = document.getElementById('month-label');
const prevMonthBtn = document.getElementById('prev-month');
const nextMonthBtn = document.getElementById('next-month');
const selectedDateLabel = document.getElementById('selected-date-label');
const timeBlocksEl = document.getElementById('time-blocks');
const dayTodoListEl = document.getElementById('day-todo-list');
const emptyState = document.getElementById('empty-state');

let todos = [];

// Date -> 'YYYY-MM-DD'
function toDateKey(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatDateForLabel(date) {
  const dayNames = ['일', '월', '화', '수', '목', '금', '토'];
  return `${date.getFullYear()}년 ${date.getMonth() + 1}월 ${date.getDate()}일 (${
    dayNames[date.getDay()]
  })`;
}

let currentMonthDate = new Date();
currentMonthDate.setDate(1);
let selectedDateKey = toDateKey(new Date());

const TIME_BLOCK_START_HOUR = 6;
const TIME_BLOCK_END_HOUR = 24; // 24:00까지 표현
const TIME_BLOCK_COUNT = TIME_BLOCK_END_HOUR - TIME_BLOCK_START_HOUR; // 18개

let selectedStartIndex = null;
let selectedEndIndex = null;

function buildTimeBlocks() {
  timeBlocksEl.innerHTML = '';

  for (let i = 0; i < TIME_BLOCK_COUNT; i++) {
    const hour = TIME_BLOCK_START_HOUR + i;
    const block = document.createElement('button');
    block.type = 'button';
    block.className = 'time-block';
    block.dataset.index = String(i);
    const labelHour = String(hour).padStart(2, '0');
    block.textContent = `${labelHour}:00`;
    block.addEventListener('click', () => handleTimeBlockClick(i));
    timeBlocksEl.appendChild(block);
  }
}

function handleTimeBlockClick(index) {
  if (selectedStartIndex === null || (selectedStartIndex !== null && selectedEndIndex !== null)) {
    selectedStartIndex = index;
    selectedEndIndex = null;
  } else {
    selectedEndIndex = index;
    if (selectedEndIndex < selectedStartIndex) {
      const tmp = selectedStartIndex;
      selectedStartIndex = selectedEndIndex;
      selectedEndIndex = tmp;
    }
  }
  updateTimeBlockUI();
}

function updateTimeBlockUI() {
  const blocks = timeBlocksEl.querySelectorAll('.time-block');
  blocks.forEach((block) => {
    const idx = Number(block.dataset.index);
    if (
      selectedStartIndex !== null &&
      selectedEndIndex !== null &&
      idx >= selectedStartIndex &&
      idx <= selectedEndIndex
    ) {
      block.classList.add('selected');
    } else if (selectedStartIndex !== null && selectedEndIndex === null && idx === selectedStartIndex) {
      block.classList.add('selected');
    } else {
      block.classList.remove('selected');
    }
  });
}

function clearTimeSelection() {
  selectedStartIndex = null;
  selectedEndIndex = null;
  updateTimeBlockUI();
}

function render() {
  // 월 라벨
  monthLabel.textContent = `${currentMonthDate.getFullYear()}년 ${
    currentMonthDate.getMonth() + 1
  }월`;

  // 선택된 날짜 라벨
  const [y, m, d] = selectedDateKey.split('-').map(Number);
  const selectedDate = new Date(y, m - 1, d);
  selectedDateLabel.textContent = formatDateForLabel(selectedDate);

  // 월 달력 렌더링
  calendarGrid.innerHTML = '';

  const year = currentMonthDate.getFullYear();
  const month = currentMonthDate.getMonth();
  const firstDayOfMonth = new Date(year, month, 1);
  const startDay = firstDayOfMonth.getDay(); // 0(일) ~ 6(토)

  const calendarStart = new Date(year, month, 1 - startDay);

  for (let i = 0; i < 42; i++) {
    const cellDate = new Date(calendarStart);
    cellDate.setDate(calendarStart.getDate() + i);
    const cellKey = toDateKey(cellDate);

    const cell = document.createElement('div');
    cell.className = 'month-day';
    if (cellDate.getMonth() !== month) {
      cell.classList.add('other-month');
    }
    if (cellKey === selectedDateKey) {
      cell.classList.add('selected');
    }

    const numberEl = document.createElement('div');
    numberEl.className = 'month-day-number';
    numberEl.textContent = String(cellDate.getDate());
    cell.appendChild(numberEl);

    const todosForDay = todos.filter((t) => t.date === cellKey);
    if (todosForDay.length > 0) {
      const pillsWrap = document.createElement('div');
      pillsWrap.className = 'month-day-todos';

      todosForDay.slice(0, 2).forEach((t) => {
        const pill = document.createElement('div');
        pill.className = 'month-day-pill';
        pill.textContent = t.text;
        pillsWrap.appendChild(pill);
      });

      if (todosForDay.length > 2) {
        const more = document.createElement('div');
        more.className = 'month-day-more';
        more.textContent = `+${todosForDay.length - 2}`;
        pillsWrap.appendChild(more);
      }

      cell.appendChild(pillsWrap);
    }

    cell.addEventListener('click', () => {
      selectedDateKey = cellKey;
      clearTimeSelection();
      render();
    });

    calendarGrid.appendChild(cell);
  }

  // 선택된 날짜의 할 일 목록
  const dayTodos = todos
    .filter((todo) => todo.date === selectedDateKey)
    .sort((a, b) => (a.startTime || '').localeCompare(b.startTime || ''));

  dayTodoListEl.innerHTML = '';

  if (dayTodos.length === 0) {
    emptyState.style.display = 'block';
  } else {
    emptyState.style.display = 'none';
  }

  dayTodos.forEach((todo) => {
    const item = document.createElement('div');
    item.className = 'todo-item';
    if (todo.completed) {
      item.classList.add('completed');
    }
    item.dataset.id = String(todo.id);

    const checkbox = document.createElement('button');
    checkbox.className = 'checkbox';
    const checkmark = document.createElement('span');
    checkmark.className = 'checkmark';
    checkbox.appendChild(checkmark);
    checkbox.addEventListener('click', () => toggleComplete(todo.id));

    const main = document.createElement('div');
    main.className = 'todo-main';

    const timeSpan = document.createElement('span');
    timeSpan.className = 'todo-time';
    if (todo.startTime && todo.endTime) {
      timeSpan.textContent = `${todo.startTime} ~ ${todo.endTime}`;
    } else if (todo.startTime) {
      timeSpan.textContent = todo.startTime;
    }
    if (timeSpan.textContent) {
      main.appendChild(timeSpan);
    }

    const textSpan = document.createElement('span');
    textSpan.className = 'todo-text';
    textSpan.textContent = todo.text;

    main.appendChild(textSpan);

    const actions = document.createElement('div');
    actions.className = 'todo-actions';

    const editBtn = document.createElement('button');
    editBtn.className = 'icon-btn edit';
    editBtn.title = '수정';
    editBtn.textContent = '✎';
    editBtn.addEventListener('click', () => startEdit(todo.id, textSpan));

    const deleteBtn = document.createElement('button');
    deleteBtn.className = 'icon-btn delete';
    deleteBtn.title = '삭제';
    deleteBtn.textContent = '×';
    deleteBtn.addEventListener('click', () => deleteTodo(todo.id));

    actions.appendChild(editBtn);
    actions.appendChild(deleteBtn);

    item.appendChild(checkbox);
    item.appendChild(main);
    item.appendChild(actions);

    dayTodoListEl.appendChild(item);
  });
}

async function addTodo() {
  const text = todoInput.value.trim();
  if (!text) return;

  if (!selectedDateKey) {
    alert('먼저 날짜를 선택해 주세요.');
    return;
  }

  if (selectedStartIndex === null || selectedEndIndex === null) {
    alert('소요 시간 블럭을 선택해 주세요.');
    return;
  }

  const startHour = TIME_BLOCK_START_HOUR + selectedStartIndex;
  const endHour = TIME_BLOCK_START_HOUR + selectedEndIndex + 1;

  const startTime = `${String(startHour).padStart(2, '0')}:00`;
  const endTime = `${String(endHour).padStart(2, '0')}:00`;

  addBtn.disabled = true;
  try {
    const newRef = todosRef.push();
    await newRef.set({
      text,
      date: selectedDateKey,
      startTime,
      endTime,
      completed: false,
      createdAt: Date.now(),
    });
    todoInput.value = '';
    clearTimeSelection();
  } catch (error) {
    console.error('할 일 추가 중 오류 발생:', error);
    alert('할 일을 추가하지 못했습니다. 잠시 후 다시 시도해주세요.');
  } finally {
    addBtn.disabled = false;
  }
}

async function toggleComplete(id) {
  const target = todos.find((todo) => todo.id === id);
  if (!target) return;

  try {
    await todosRef.child(id).update({
      completed: !target.completed,
    });
  } catch (error) {
    console.error('완료 상태 변경 중 오류 발생:', error);
    alert('완료 상태를 변경하지 못했습니다. 잠시 후 다시 시도해주세요.');
  }
}

function startEdit(id, textElement) {
  const todo = todos.find((t) => t.id === id);
  if (!todo) return;

  const input = document.createElement('input');
  input.type = 'text';
  input.value = todo.text;
  input.className = 'todo-text-input';

  const finishEdit = () => {
    const newText = input.value.trim();
    if (!newText) {
      // 빈 값이면 원래 텍스트 유지
      textElement.textContent = todo.text;
      return;
    }
    todosRef
      .child(id)
      .update({ text: newText })
      .catch((error) => {
        console.error('할 일 수정 중 오류 발생:', error);
        alert('할 일을 수정하지 못했습니다. 잠시 후 다시 시도해주세요.');
        textElement.textContent = todo.text;
      });
  };

  input.addEventListener('blur', finishEdit);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      input.blur();
    } else if (e.key === 'Escape') {
      textElement.textContent = todo.text;
      input.removeEventListener('blur', finishEdit);
      render();
    }
  });

  textElement.replaceWith(input);
  input.focus();
  input.select();
}

async function deleteTodo(id) {
  try {
    await todosRef.child(id).remove();
  } catch (error) {
    console.error('할 일 삭제 중 오류 발생:', error);
    alert('할 일을 삭제하지 못했습니다. 잠시 후 다시 시도해주세요.');
  }
}

addBtn.addEventListener('click', addTodo);

todoInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    addTodo();
  }
});

prevMonthBtn.addEventListener('click', () => {
  currentMonthDate.setMonth(currentMonthDate.getMonth() - 1);
  render();
});

nextMonthBtn.addEventListener('click', () => {
  currentMonthDate.setMonth(currentMonthDate.getMonth() + 1);
  render();
});

// 초기 렌더링 (빈 상태 표시)
buildTimeBlocks();
render();

// Realtime Database에서 할 일 목록 실시간 구독
todosRef.orderByChild('createdAt').on('value', (snapshot) => {
  const value = snapshot.val() || {};
  const entries = Object.entries(value);

  todos = entries.map(([id, data]) => ({
    id,
    text: data.text,
    completed: !!data.completed,
    date: data.date || '',
    startTime: data.startTime || '',
    endTime: data.endTime || '',
  }));

  // 날짜 + 시작 시간 기준 오름차순 정렬
  todos.sort((a, b) => {
    const aDate = a.date || '';
    const bDate = b.date || '';
    if (aDate === bDate) {
      return (a.startTime || '').localeCompare(b.startTime || '');
    }
    return aDate.localeCompare(bDate);
  });

  render();
});

