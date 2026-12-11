// AUEB-WEB-2026
class User {
  constructor(id, { firstName, lastName, email, role, date, password }) {
    Object.assign(this, { id, firstName, lastName, email, role, date, password });
  }
}

class UserStore {
  constructor() {
    this.users = JSON.parse(localStorage.getItem('users') ?? '[]')
      .map(record => new User(record.id, record));
  }

  save(users) {
    localStorage.setItem('users', JSON.stringify(users));
    this.users = users;
  }

  add(details) {
    this.save([...this.users, new User(crypto.randomUUID(), details)]);
  }

  update(id, details) {
    this.save(this.users.map(user => user.id === id ? new User(id, details) : user));
  }

  remove(id) {
    this.save(this.users.filter(user => user.id !== id));
  }

  find(id) {
    return this.users.find(user => user.id === id);
  }

  hasEmail(email, exceptId) {
    return this.users.some(user =>
      user.id !== exceptId && user.email.toLowerCase() === email.toLowerCase());
  }

  search(query, role) {
    const term = query.trim().toLocaleLowerCase('el');
    return this.users.filter(user =>
      (!role || user.role === role) &&
      [user.firstName, user.lastName, user.email].some(value =>
        value.toLocaleLowerCase('el').includes(term)));
  }
}

const byId = id => document.getElementById(id);
const form = byId('member-form');
const names = ['firstName', 'lastName', 'email', 'role', 'date', 'password', 'confirmation'];
const fields = Object.fromEntries(names.map(name => [name, byId(name)]));
const ruleIndicators = [...document.querySelectorAll('#password-rules span')];
const sortButtons = [...document.querySelectorAll('[data-sort]')];
const members = byId('members');
const notice = byId('notice');
const collator = new Intl.Collator('el', { sensitivity: 'base' });
let editingId = null;
let sortKey = null;
let sortDirection = 1;

function today() {
  const now = new Date();
  const pad = number => String(number).padStart(2, '0');
  return [now.getFullYear(), pad(now.getMonth() + 1), pad(now.getDate())].join('-');
}

function checkPassword(password) {
  return [password.length >= 8, /\p{L}/u.test(password), /[0-9]/.test(password), /[!@#$%^&*]/.test(password)];
}

function showPasswordRules() {
  checkPassword(fields.password.value).forEach((passed, index) => {
    const indicator = ruleIndicators[index];
    indicator.textContent = passed ? '✔' : '✘';
    indicator.className = passed ? 'valid' : 'invalid';
    indicator.setAttribute('aria-label', passed ? 'Ικανοποιείται' : 'Δεν ικανοποιείται');
  });
}

function validate(name, store) {
  const field = fields[name];
  field.setCustomValidity('');
  const value = field.value;
  let error = '';
  if (field.validity.badInput) {
    error = 'Συμπληρώστε έγκυρη ημερομηνία.';
  } else if (field.validity.valueMissing) {
    error = 'Υποχρεωτικό πεδίο.';
  } else if (field.validity.patternMismatch) {
    error = 'Χρησιμοποιήστε κεφαλαία ελληνικά χωρίς τόνους.';
  } else if (field.validity.typeMismatch) {
    error = 'Συμπληρώστε έγκυρο email.';
  } else if (name === 'email' && store.hasEmail(value, editingId)) {
    error = 'Το email χρησιμοποιείται ήδη.';
  } else if (name === 'password' && !checkPassword(value).every(Boolean)) {
    error = 'Ο κωδικός πρέπει να πληροί όλους τους κανόνες.';
  } else if (name === 'confirmation' && value !== fields.password.value) {
    error = 'Οι κωδικοί δεν ταιριάζουν.';
  }

  field.setCustomValidity(error);
  const valid = field.checkValidity();
  const status = byId(name + '-status');
  status.textContent = valid ? 'Έγκυρο' : field.validationMessage;
  status.className = valid ? 'valid' : 'invalid';
  field.setAttribute('aria-invalid', String(!valid));
  return valid;
}

function resetForm() {
  editingId = null;
  form.reset();
  fields.date.value = today();
  for (const name of names) {
    fields[name].setCustomValidity('');
    fields[name].removeAttribute('aria-invalid');
    const status = byId(name + '-status');
    status.textContent = '';
    status.className = '';
  }
  showPasswordRules();
  byId('form-title').textContent = 'Προσθήκη μέλους';
  byId('save').textContent = 'Προσθήκη μέλους';
  byId('cancel').hidden = true;
}

function startEdit(user, store) {
  editingId = user.id;
  for (const name of names) {
    fields[name].value = name === 'confirmation' ? user.password : user[name];
    validate(name, store);
  }
  showPasswordRules();
  byId('form-title').textContent = 'Επεξεργασία μέλους';
  byId('save').textContent = 'Αποθήκευση αλλαγών';
  byId('cancel').hidden = false;
  fields.firstName.focus();
}

function actionButton(label, action, user) {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = label;
  button.dataset.action = action;
  button.dataset.id = user.id;
  button.className = action;
  button.setAttribute('aria-label', label + ' για ' + user.firstName + ' ' + user.lastName);
  return button;
}

function render(store) {
  const users = store.search(byId('search').value, byId('role-filter').value);
  if (sortKey) {
    users.sort((a, b) => sortDirection * collator.compare(a[sortKey], b[sortKey]));
  }

  for (const button of sortButtons) {
    const active = sortKey === button.dataset.sort;
    button.querySelector('span').textContent = active ? (sortDirection === 1 ? '↑' : '↓') : '↕';
    if (active) {
      button.closest('th').setAttribute('aria-sort', sortDirection === 1 ? 'ascending' : 'descending');
    } else {
      button.closest('th').removeAttribute('aria-sort');
    }
  }

  members.replaceChildren();
  if (users.length === 0) {
    const cell = members.insertRow().insertCell();
    cell.colSpan = 6;
    cell.className = 'empty';
    cell.textContent = 'Δεν βρέθηκαν χρήστες';
    return;
  }
  for (const user of users) {
    const row = members.insertRow();
    const date = user.date.split('-').reverse().join('/');
    for (const value of [user.firstName, user.lastName, user.email, user.role, date]) {
      row.insertCell().textContent = value;
    }
    row.insertCell().append(actionButton('Επεξεργασία', 'edit', user), actionButton('Διαγραφή', 'delete', user));
  }
}

function initialize() {
  resetForm();
  let store;
  try {
    store = new UserStore();
  } catch {
    notice.textContent = 'Δεν ήταν δυνατή η ανάγνωση των αποθηκευμένων δεδομένων.';
    byId('save').disabled = true;
    return;
  }

  form.addEventListener('input', event => {
    const name = event.target.id;
    if (!names.includes(name)) return;
    validate(name, store);
    if (name === 'password') {
      showPasswordRules();
      if (fields.confirmation.value) validate('confirmation', store);
    }
  });

  form.addEventListener('submit', event => {
    event.preventDefault();
    const allValid = names.map(name => validate(name, store)).every(Boolean);
    showPasswordRules();
    if (!allValid || !form.checkValidity()) {
      form.querySelector(':invalid').focus();
      return;
    }
    const details = Object.fromEntries(names.map(name => [name, fields[name].value]));
    const isEditing = editingId !== null;
    try {
      if (isEditing) store.update(editingId, details);
      else store.add(details);
    } catch {
      notice.textContent = 'Η αποθήκευση απέτυχε. Δοκιμάστε ξανά.';
      return;
    }
    resetForm();
    render(store);
    notice.textContent = isEditing ? 'Οι αλλαγές αποθηκεύτηκαν.' : 'Το μέλος προστέθηκε.';
    fields.firstName.focus();
  });

  byId('cancel').addEventListener('click', () => {
    resetForm();
    notice.textContent = 'Η επεξεργασία ακυρώθηκε.';
    fields.firstName.focus();
  });

  members.addEventListener('click', event => {
    const button = event.target.closest('[data-action]');
    if (!button) return;
    const user = store.find(button.dataset.id);
    if (button.dataset.action === 'edit') {
      notice.textContent = '';
      startEdit(user, store);
      return;
    }
    if (!window.confirm('Να διαγραφεί το μέλος ' + user.firstName + ' ' + user.lastName + ';')) return;
    try {
      store.remove(user.id);
    } catch {
      notice.textContent = 'Η διαγραφή απέτυχε. Δοκιμάστε ξανά.';
      return;
    }
    if (editingId === user.id) resetForm();
    render(store);
    notice.textContent = 'Το μέλος διαγράφηκε.';
    byId('search').focus();
  });

  byId('search').addEventListener('input', () => render(store));
  byId('role-filter').addEventListener('change', () => render(store));
  for (const button of sortButtons) {
    button.addEventListener('click', () => {
      const key = button.dataset.sort;
      sortDirection = key === sortKey ? -sortDirection : 1;
      sortKey = key;
      render(store);
    });
  }

  render(store);
}

initialize();