
import "../App.css";
import { useEffect, useRef, useState } from "react";
import api from "../services/api";

function CustomerChat() {
  const [input, setInput] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [messages, setMessages] = useState([]);

  const [suggestedQuestions, setSuggestedQuestions] = useState([]);

  const [messagesByConversation, setMessagesByConversation] = useState({});

  const [conversations, setConversations] = useState([]);
  const [selectedConversationId, setSelectedConversationId] = useState(null);
  const [typingConversationIds, setTypingConversationIds] = useState([]);

  const [isLoadingMessages, setIsLoadingMessages] = useState(false);
  const [showWelcomeScreen, setShowWelcomeScreen] = useState(true);

  const messagesEndRef = useRef(null);
  const selectedConversationIdRef = useRef(null);
  const conversationLoadRequestRef = useRef(0);

  const isTyping = typingConversationIds.includes(
    selectedConversationId
  );

  const selectedConversation = conversations.find(
    (conversation) =>
      conversation.conversationId === selectedConversationId
  );

  const currentMessages = selectedConversationId
    ? messagesByConversation[selectedConversationId] || []
    : messages;

  // Auto scroll when messages change
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({
      behavior: "smooth"
    });
  }, [currentMessages, isTyping]);

  // Fetch conversations
  const fetchConversations = async () => {
    try {
      const response = await api.get("/conversations");

      setConversations(response.data);
      setErrorMessage("");

      console.log("Conversations:", response.data);

    } catch (error) {
      console.error("Error fetching conversations:", error);

      setErrorMessage(
        "Unable to connect to server. Please try again."
      );
    }
  };

  // Fetch suggested FAQ questions
  const fetchSuggestedQuestions = async () => {
    try {
      const response = await api.get("/faqs/getFAQ");

      const questions = response.data
        .map((faq) => {
          const match = faq.content.match(/Question:\s*(.+)/);
          return match ? match[1].trim() : null;
        })
        .filter(Boolean);

      setSuggestedQuestions(questions);

    } catch (error) {
      console.error("Failed to fetch suggested questions:", error);
    }
  };

  // Fetch data on page load and automatically refresh
useEffect(() => {
  fetchConversations();
  fetchSuggestedQuestions();

  // Refresh conversations when user returns to the tab
  const handleWindowFocus = () => {
    fetchConversations();
    fetchSuggestedQuestions();
  };

  window.addEventListener("focus", handleWindowFocus);

  // Automatically refresh conversation status every 10 seconds
  const conversationInterval = setInterval(() => {
    fetchConversations();
  }, 10000);

  return () => {
    window.removeEventListener("focus", handleWindowFocus);
    clearInterval(conversationInterval);
  };
}, []);

  // New Chat - No backend API call
  const handleNewChat = () => {

    // Invalidate previous conversation loading request
    conversationLoadRequestRef.current++;

    // Clear selected conversation
    setSelectedConversationId(null);
    selectedConversationIdRef.current = null;

    // Reset chat screen
    setMessages([]);
    setInput("");
    setErrorMessage("");

    setIsLoadingMessages(false);
    setShowWelcomeScreen(true);

    console.log("New empty chat opened");
  };

  // Select existing conversation
  const handleSelectConversation = async (conversationId) => {
    const requestId = ++conversationLoadRequestRef.current;

    try {
      setSelectedConversationId(conversationId);
      selectedConversationIdRef.current = conversationId;

      // Hide welcome screen while loading
      setShowWelcomeScreen(false);

      setIsLoadingMessages(true);
      setInput("");
      setErrorMessage("");

      const response = await api.get(
        `/conversations/${conversationId}/messages?page=0&size=100`
      );

      // Prevent old API response from updating current conversation
      if (
        selectedConversationIdRef.current !== conversationId ||
        conversationLoadRequestRef.current !== requestId
      ) {
        return;
      }

      const loadedMessages = response.data.content.map((message) => ({
        id: message.id,
        sender: message.sender.toLowerCase(),
        content: message.content,
        createdAt: message.createdAt
      }));

      setMessagesByConversation((prev) => ({
        ...prev,
        [conversationId]: loadedMessages
      }));

      const conversation = conversations.find(
        (item) => item.conversationId === conversationId
      );

      // Show welcome screen only for empty, non-closed conversations
      setShowWelcomeScreen(
        loadedMessages.length === 0 &&
        conversation?.status !== "CLOSED"
      );

      console.log("Conversation Messages:", loadedMessages);

    } catch (error) {
      console.error("Error loading conversation:", error);

    } finally {
      if (conversationLoadRequestRef.current === requestId) {
        setIsLoadingMessages(false);
      }
    }
  };

  // Send message
  const handleSend = async () => {
    const messageText = input.trim();

    if (errorMessage) return;
    if (!messageText) return;
    if (isLoadingMessages) return;

    let conversationId = selectedConversationId;

    try {

      // Create conversation only when first message is sent
      if (!conversationId) {
        const createResponse = await api.post("/conversations");

        const newConversation = createResponse.data;

        conversationId = newConversation.conversationId;

        setSelectedConversationId(conversationId);
        selectedConversationIdRef.current = conversationId;

        setMessagesByConversation((prev) => ({
          ...prev,
          [conversationId]: []
        }));

        setConversations((previousConversations) => [
          newConversation,
          ...previousConversations
        ]);
      }

      // Hide welcome screen after sending message
      setShowWelcomeScreen(false);

      // Add conversation ID to typing list
      setTypingConversationIds((previousIds) =>
        previousIds.includes(conversationId)
          ? previousIds
          : [...previousIds, conversationId]
      );

      const newMessage = {
        id: Date.now(),
        sender: "user",
        content: messageText,
        createdAt: new Date()
      };

      // Optimistically display user message
      setMessagesByConversation((prev) => ({
        ...prev,
        [conversationId]: [
          ...(prev[conversationId] || []),
          newMessage
        ]
      }));

      setInput("");

      // Optimistically update conversation status
      setConversations((previousConversations) =>
        previousConversations.map((conversation) =>
          conversation.conversationId === conversationId
            ? { ...conversation, status: "ACTIVE" }
            : conversation
        )
      );

      await new Promise((resolve) =>
        requestAnimationFrame(resolve)
      );

      // Send message to backend
      const response = await api.post(
        `/conversations/${conversationId}/messages`,
        {
          message: messageText
        }
      );

      const assistantMessage = {
        id: Date.now() + 1,
        sender: "assistant",
        content: response.data.response,
        createdAt: new Date()
      };

      setMessagesByConversation((prev) => ({
        ...prev,
        [conversationId]: [
          ...(prev[conversationId] || []),
          assistantMessage
        ]
      }));

      await fetchConversations();

    } catch (error) {

      if (error.response?.status === 410) {
        await fetchConversations();

      } else {
        setErrorMessage(
          error.response?.data?.message ||
          "Unable to connect to server. Please try again."
        );
      }

      console.error("Error sending message:", error);

    } finally {
      setTypingConversationIds((previousIds) =>
        previousIds.filter((id) => id !== conversationId)
      );
    }
  };

  return (
    <div className="app">

      <aside className="sidebar">

        <h2>AI Support</h2>

        <button
          className="new-chat-btn"
          onClick={handleNewChat}
        >
          + New Chat
        </button>

        <div className="sidebar-chats">

          <h4>Recent Chats</h4>

          {conversations.length > 0 ? (
            conversations.map((conversation) => (
              <div
                className={
                  selectedConversationId === conversation.conversationId
                    ? "chat-item active"
                    : "chat-item"
                }
                key={conversation.conversationId}
                onClick={() =>
                  handleSelectConversation(conversation.conversationId)
                }
              >
                {conversation.title}
              </div>
            ))
          ) : (
            <p className="no-chats">No conversations yet</p>
          )}

        </div>

      </aside>

      <main className="chat-area">

        {!errorMessage ? (
          <>

            <header className="chat-header">
              AI Customer Support
            </header>

            {selectedConversation?.status === "CLOSED" && (
              <div className="conversation-closed">

                <div className="closed-icon">🔒</div>

                <h2>Conversation Closed</h2>

                <p>
                  This conversation has been closed due to inactivity.
                </p>

                <p>
                  Please start a new conversation to continue.
                </p>

              </div>
            )}

            {selectedConversation?.status === "WARNING" && (
              <div className="inactivity-warning">

                <strong>⚠️ Conversation Inactive</strong>

                <p>
                  You have been inactive for 1 minutes.
                  Please send a message within 1 minutes
                  to keep this conversation active.
                </p>

              </div>
            )}

            <section className="messages">

              {isLoadingMessages && (
                <div className="loading-messages">
                  Loading conversation...
                </div>
              )}

              {showWelcomeScreen && !isLoadingMessages && (
                <div className="welcome-screen">

                  <h1>How can we help you today?</h1>

                  <p>
                    Welcome to AI Customer Support.
                    Ask us anything about your orders, returns,
                    payments or delivery.
                  </p>

                  <div className="suggested-questions">

                    {suggestedQuestions.slice(0, 4).map((question, index) => (
                      <button
                        key={index}
                        onClick={() => setInput(question)}
                      >
                        {question}
                      </button>
                    ))}

                  </div>

                </div>
              )}

              {currentMessages.map((message) => (
                <div
                  key={message.id}
                  className={
                    message.sender === "user"
                      ? "user-message"
                      : "bot-message"
                  }
                >

                  {message.content}

                  {message.createdAt && (
                    <span className="message-time">
                      {new Date(message.createdAt).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit"
                      })}
                    </span>
                  )}

                </div>
              ))}

              {isTyping && !isLoadingMessages && (
                <div className="bot-message typing-indicator">
                  AI is typing...
                </div>
              )}

              <div ref={messagesEndRef}></div>

            </section>

            <div className="chat-input-area">

              <input
                type="text"
                placeholder="Type your message..."
                value={input}
                disabled={
                  isLoadingMessages ||
                  isTyping ||
                  selectedConversation?.status === "CLOSED"
                }
                onChange={(event) => setInput(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    handleSend();
                  }
                }}
              />

              <button
                onClick={handleSend}
                disabled={
                  isLoadingMessages ||
                  isTyping ||
                  selectedConversation?.status === "CLOSED"
                }
              >
                {isTyping ? "Sending..." : "Send"}
              </button>

            </div>

          </>
        ) : (

          <div className="server-error-screen">

            <div className="server-error-content">

              <div className="server-error-icon">
                <span>!</span>
              </div>

              <h2>Unable to connect to server</h2>

              <p>Please check your server and try again.</p>

              <button
                className="retry-button"
                onClick={fetchConversations}
              >
                Retry Connection
              </button>

            </div>

          </div>

        )}

      </main>

    </div>
  );
}

export default CustomerChat;
