/* ============================================================
   storage.js
   Single source of truth for reading/writing Local Storage.
   Data model:
   eas_users            -> [{id,name,email,passHash,createdAt}]
   eas_session          -> userId of logged in user
   eas_data_<userId>    -> {
       settings:{theme,currency,name,email},
       months:{ "YYYY-MM": {income,budget,setAt,expenses:[...]} }
     }
   ============================================================ */

const DB = (() => {
  const USERS_KEY = 'eas_users';
  const SESSION_KEY = 'eas_session';

  function dataKey(userId){ return `eas_data_${userId}`; }

  function getUsers(){
    return JSON.parse(localStorage.getItem(USERS_KEY) || '[]');
  }
  function saveUsers(users){
    localStorage.setItem(USERS_KEY, JSON.stringify(users));
  }
  function findUserByEmail(email){
    return getUsers().find(u => u.email.toLowerCase() === String(email).toLowerCase());
  }
  function createUser({name,email,password}){
    const users = getUsers();
    const user = {
      id: 'u_' + Date.now().toString(36) + Math.random().toString(36).slice(2,6),
      name, email, passHash: simpleHash(password),
      createdAt: new Date().toISOString()
    };
    users.push(user);
    saveUsers(users);
    initUserData(user.id, name, email);
    return user;
  }
  function simpleHash(str){
    let hash = 0;
    for(let i=0;i<str.length;i++){
      hash = (Math.imul(31,hash) + str.charCodeAt(i)) | 0;
    }
    return 'h' + Math.abs(hash).toString(36);
  }
  function verifyPassword(user, password){
    return user.passHash === simpleHash(password);
  }

  function initUserData(userId, name, email){
    const initial = {
      settings:{ theme:'light', currency:'INR', name, email },
      months:{}
    };
    localStorage.setItem(dataKey(userId), JSON.stringify(initial));
  }
  function getUserData(userId){
    const raw = localStorage.getItem(dataKey(userId));
    if(!raw) return null;
    return JSON.parse(raw);
  }
  function saveUserData(userId, data){
    localStorage.setItem(dataKey(userId), JSON.stringify(data));
  }

  function setSession(userId){ localStorage.setItem(SESSION_KEY, userId); }
  function getSession(){ return localStorage.getItem(SESSION_KEY); }
  function clearSession(){ localStorage.removeItem(SESSION_KEY); }

  function getCurrentUserRecord(){
    const id = getSession();
    if(!id) return null;
    return getUsers().find(u => u.id === id) || null;
  }

  /* ---------- month helpers ---------- */
  function ensureMonth(userId, monthKey){
    const data = getUserData(userId);
    if(!data.months[monthKey]){
      data.months[monthKey] = { income:0, budget:0, setAt:null, expenses:[] };
      saveUserData(userId, data);
    }
    return data;
  }
  function getMonth(userId, monthKey){
    const data = getUserData(userId);
    return data.months[monthKey] || null;
  }
  function setIncomeBudget(userId, monthKey, income, budget){
    const data = getUserData(userId);
    if(!data.months[monthKey]) data.months[monthKey] = {income:0,budget:0,setAt:null,expenses:[]};
    data.months[monthKey].income = Number(income);
    data.months[monthKey].budget = Number(budget);
    data.months[monthKey].setAt = new Date().toISOString();
    saveUserData(userId, data);
  }
  function addExpense(userId, monthKey, expense){
    const data = getUserData(userId);
    if(!data.months[monthKey]) data.months[monthKey] = {income:0,budget:0,setAt:null,expenses:[]};
    data.months[monthKey].expenses.push(expense);
    saveUserData(userId, data);
  }
  function updateExpense(userId, monthKey, expenseId, updated){
    const data = getUserData(userId);
    const list = data.months[monthKey]?.expenses || [];
    const idx = list.findIndex(e => e.id === expenseId);
    if(idx > -1){ list[idx] = {...list[idx], ...updated}; saveUserData(userId, data); return true; }
    return false;
  }
  function deleteExpense(userId, monthKey, expenseId){
    const data = getUserData(userId);
    if(!data.months[monthKey]) return;
    data.months[monthKey].expenses = data.months[monthKey].expenses.filter(e => e.id !== expenseId);
    saveUserData(userId, data);
  }
  function deleteExpenses(userId, monthKey, ids){
    const data = getUserData(userId);
    if(!data.months[monthKey]) return;
    const set = new Set(ids);
    data.months[monthKey].expenses = data.months[monthKey].expenses.filter(e => !set.has(e.id));
    saveUserData(userId, data);
  }
  /* find which month key an expense id lives in (edit modal reuse across pages) */
  function findExpenseMonth(userId, expenseId){
    const data = getUserData(userId);
    for(const key in data.months){
      if(data.months[key].expenses.some(e => e.id === expenseId)) return key;
    }
    return null;
  }
  function getAllMonthKeys(userId){
    const data = getUserData(userId);
    return Object.keys(data.months).sort();
  }
  function updateSettings(userId, patch){
    const data = getUserData(userId);
    data.settings = {...data.settings, ...patch};
    saveUserData(userId, data);
  }
  function getSettings(userId){
    const data = getUserData(userId);
    return data ? data.settings : null;
  }
  function wipeAllData(){
    const users = getUsers();
    users.forEach(u => localStorage.removeItem(dataKey(u.id)));
    localStorage.removeItem(USERS_KEY);
    localStorage.removeItem(SESSION_KEY);
  }

  return {
    getUsers, saveUsers, findUserByEmail, createUser, verifyPassword,
    getUserData, saveUserData, setSession, getSession, clearSession, getCurrentUserRecord,
    ensureMonth, getMonth, setIncomeBudget, addExpense, updateExpense, deleteExpense,
    deleteExpenses, findExpenseMonth, getAllMonthKeys, updateSettings, getSettings, wipeAllData
  };
})();
