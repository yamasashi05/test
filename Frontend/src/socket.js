import { io } from 'socket.io-client';

const socket = io(process.env.REACT_APP_API_URL, {
  transports: ['websocket'],
  auth: {
    token: localStorage.getItem('token'), // หาก backend ใช้ auth
  },
  withCredentials: true,
  autoConnect: true,
 

});

export default socket;
