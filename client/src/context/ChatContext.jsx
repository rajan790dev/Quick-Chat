import { createContext, useContext, useEffect, useState } from "react";
import { AuthContext } from "./AuthContext";
import toast from "react-hot-toast";

export const ChatContext = createContext();

export const ChatProvider = ({ children }) => {

  const { socket, axios, authUser } = useContext(AuthContext);

  const [messages, setMessages] = useState({}); // { userId: [message1, message2] }
  const [users, setUsers] = useState([]);
  const [selectedUser, setSelectedUser] = useState(null);
  const [unseenMessages, setUnseenMessages] = useState({});

  // Get all users with unseen message counts
  const getUsers = async () => {
    try {
      const { data } = await axios.get('/api/messages/users');
      if (data.success) {
        setUsers(data.users);
        setUnseenMessages(data.unseenMessages);
      }
    } catch (error) {
      toast.error(error.message);
    }
  };

  // Get messages for a specific user
  const getMessages = async (userId) => {
    try {
      const { data } = await axios.get(`/api/messages/${userId}`);
      if (data.success) {
        setMessages(prev => ({ ...prev, [userId]: data.messages }));
      }
    } catch (error) {
      toast.error(error.message);
    }
  };

  // Send a message (text or image)
  const sendMessage = async (messageData) => {
    if (!selectedUser) return;
    try {
      const { data } = await axios.post(`/api/messages/send/${selectedUser._id}`, messageData);
      if (data.success) {
        setMessages(prev => ({
          ...prev,
          [selectedUser._id]: [...(prev[selectedUser._id] || []), data.newMessage]
        }));
      } else {
        toast.error(data.message);
      }
    } catch (error) {
      toast.error(error.message);
    }
  };

  // Subscribe to new socket messages
  useEffect(() => {
  if (!socket || !authUser) return; // <-- guard

  const handleNewMessage = (newMessage) => {
    if (!authUser) return; // extra safety
    const userId = newMessage.senderId === authUser._id ? newMessage.receiverId : newMessage.senderId;

    setMessages(prev => ({
      ...prev,
      [userId]: [...(prev[userId] || []), newMessage]
    }));

    if (selectedUser?._id !== newMessage.senderId) {
      setUnseenMessages(prev => ({
        ...prev,
        [newMessage.senderId]: prev[newMessage.senderId] ? prev[newMessage.senderId] + 1 : 1
      }));
    } else {
      axios.put(`/api/messages/mark/${newMessage._id}`);
    }
  };

  socket.on("newMessage", handleNewMessage);

  return () => {
    socket.off("newMessage", handleNewMessage);
  };
}, [socket, selectedUser, authUser]); // <-- use authUser, not authUser._id


  const value = {
    messages,
    users,
    selectedUser,
    getUsers,
    getMessages,
    sendMessage,
    setSelectedUser,
    unseenMessages,
    setUnseenMessages
  };

  return <ChatContext.Provider value={value}>{children}</ChatContext.Provider>;
};
