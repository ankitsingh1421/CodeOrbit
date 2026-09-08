const todos = [];

function addTodo(title) {
	const text = String(title).trim();
	if (!text) return;

	todos.push({
		id: Date.now(),
		title: text,
		completed: false,
	});
	renderTodos();
}

function toggleTodo(id) {
	const todo = todos.find((item) => item.id === id);
	if (todo) todo.completed = !todo.completed;
	renderTodos();
}

function deleteTodo(id) {
	const index = todos.findIndex((item) => item.id === id);
	if (index !== -1) todos.splice(index, 1);
	renderTodos();
}

function renderTodos() {
	const list = document.querySelector("#todo-list");
	if (!list) return;

	list.innerHTML = "";
	todos.forEach((todo) => {
		const item = document.createElement("li");
		item.innerHTML = `
			<label>
				<input type="checkbox" ${todo.completed ? "checked" : ""}>
				<span>${todo.title}</span>
			</label>
			<button type="button">Delete</button>
		`;

		item.querySelector("input").addEventListener("change", () => toggleTodo(todo.id));
		item.querySelector("button").addEventListener("click", () => deleteTodo(todo.id));
		list.appendChild(item);
	});
}

document.body.innerHTML = `
	<main>
		<h1>Todo List</h1>
		<form id="todo-form">
			<input id="todo-input" type="text" placeholder="Add a todo" required>
			<button type="submit">Add</button>
		</form>
		<ul id="todo-list"></ul>
	</main>
`;

document.querySelector("#todo-form").addEventListener("submit", (event) => {
	event.preventDefault();
	const input = document.querySelector("#todo-input");
	addTodo(input.value);
	input.value = "";
	input.focus();
});

renderTodos();

