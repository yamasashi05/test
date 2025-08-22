import React, { createContext, useContext, useState } from 'react';
import axios from 'axios'; // Import axios

const TasksContext = createContext();

export const TasksProvider = ({ children }) => {
  const [tasks, setTasks] = useState([]);

  const fetchTasks = async () => {
    const token = localStorage.getItem('token');
    const headers = { Authorization: `Bearer ${token}` };
    try {
      const res = await axios.get(`${process.env.REACT_APP_API_URL}/api/tasksme/all`, { headers });
      // Ensure that the data is an array before setting the state
      if (Array.isArray(res.data)) {
        setTasks(res.data);
      } else {
        setTasks([]); // Set to empty array if the response is not an array
      }
    } catch (error) {
      console.error("Failed to fetch tasks:", error);
      setTasks([]); // Set to empty array on error
    }
  };

  return (
    <TasksContext.Provider value={{ tasks, setTasks, fetchTasks }}>
      {children}
    </TasksContext.Provider>
  );
};

export const useTasks = () => useContext(TasksContext);