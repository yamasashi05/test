import React, { createContext, useContext, useState } from 'react';

const TasksContext = createContext();

export const TasksProvider = ({ children }) => {
  const [tasks, setTasks] = useState([]);

  const fetchTasks = async () => {
    const token = localStorage.getItem('token');
    const headers = { Authorization: `Bearer ${token}` };
    const res = await fetch(`${process.env.REACT_APP_API_URL}/api/tasksme/all`, { headers });
    const data = await res.json();
    setTasks(data);
  };

  return (
    <TasksContext.Provider value={{ tasks, setTasks, fetchTasks }}>
      {children}
    </TasksContext.Provider>
  );
};

export const useTasks = () => useContext(TasksContext);
