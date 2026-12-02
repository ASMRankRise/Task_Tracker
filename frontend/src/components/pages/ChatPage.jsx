import { useEffect, useMemo, useState } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import api from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { useChat } from "../../hooks/useChat";
import { useCall } from "../../hooks/useCall";
import useProjects from "../../hooks/useProjects";
import useTasks from "../../hooks/useTasks";
import ConversationList from "../chat/ConversationList";
import MessageThread from "../chat/MessageThread";
import MessageComposer from "../chat/MessageComposer";
import NewChatModal from "../chat/NewChatModal";
import TaskDetailModal from "../tasks/TaskDetailModal";
import { getConversationDisplay, getEntityId } from "../chat/chatHelpers";

export function ChatPage({ user }) {
  const { conversationId: routeConvId } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user: authUser } = useAuth();
  const effectiveUser = user || authUser;
  const currentUserId = getEntityId(effectiveUser);
  const { error: toastError, success: toastSuccess } = useToast();

  const {
    conversations,
    loadingConversations,
    activeConversationId,
    setActiveConversationId,
    messagesByConv,
    hasMoreByConv,
    loadingMessages,
    chatUsers,
    loadingChatUsers,
    onlineIds,
    wsConnected,
    typingByConv,
    customStickers,
    loadConversations,
    loadChatUsers,
    loadCustomStickers,
    uploadCustomSticker,
    deleteCustomSticker,
    loadMessages,
    openDirectChat,
    openProjectChat,
    createGroupChat,
    sendMessage,
    editMessage,
    deleteMessage,
    markConversationRead,
    sendTyping,
  } = useChat();

  const { projects, fetchProjects } = useProjects();
  const taskState = useTasks(effectiveUser, { limit: 100 });
  const { fetchTasks } = taskState;
  const { startCall, joinHuddle, callState, callMode, huddleConvId, huddlesByConv } = useCall();

  const [newChatOpen, setNewChatOpen] = useState(false);
  const [replyTo, setReplyTo] = useState(null);
  const [mobileShowThread, setMobileShowThread] = useState(Boolean(routeConvId));
  const [selectedTask, setSelectedTask] = useState(null);

  useEffect(() => {
    void loadConversations();
    void loadChatUsers();
    void loadCustomStickers();
    void fetchProjects();
    void fetchTasks();
  }, [loadConversations, loadChatUsers, loadCustomStickers, fetchProjects, fetchTasks]);

  // Support deep link /chat?project=<projectId> or /chat/:conversationId
  const projectParam = searchParams.get("project");
  useEffect(() => {
    if (projectParam) {
      let active = true;
      openProjectChat(projectParam)
        .then((conv) => {
          if (!active) return;
          if (conv?._id) {
            setActiveConversationId(conv._id);
            setMobileShowThread(true);
          }
          setSearchParams({}, { replace: true });
        })
        .catch((err) => {
          if (active) {
            toastError(err.response?.data?.message || "Unable to open project chat");
            setSearchParams({}, { replace: true });
          }
        });
      return () => {
        active = false;
      };
    }

    if (routeConvId) {
      setActiveConversationId(routeConvId);
      setMobileShowThread(true);
    }
    return undefined;
  }, [
    projectParam,
    routeConvId,
    openProjectChat,
    setActiveConversationId,
    setSearchParams,
    toastError,
  ]);

  // On tablet/desktop (md+), auto-select the most recent conversation if none selected
  useEffect(() => {
    if (
      !activeConversationId &&
      !projectParam &&
      !routeConvId &&
      conversations.length > 0 &&
      typeof window !== "undefined" &&
      window.innerWidth >= 768
    ) {
      setActiveConversationId(conversations[0]._id);
    }
  }, [
    activeConversationId,
    projectParam,
    routeConvId,
    conversations,
    setActiveConversationId,
  ]);

  // Clear active conversation ID when leaving ChatPage so background messages increment unread badge
  useEffect(() => {
    return () => {
      setActiveConversationId(null);
    };
  }, [setActiveConversationId]);

  // Fetch messages and mark read whenever active conversation changes
  useEffect(() => {
    if (!activeConversationId) return;
    setReplyTo(null);
    void loadMessages(activeConversationId);
    void markConversationRead(activeConversationId);
  }, [activeConversationId, loadMessages, markConversationRead]);

  const activeConversation = useMemo(
    () => conversations.find((c) => c._id === activeConversationId) || null,
    [conversations, activeConversationId],
  );

  const activeMessages = useMemo(
    () => (activeConversationId ? messagesByConv[activeConversationId] || [] : []),
    [messagesByConv, activeConversationId],
  );

  const activeHasMore = Boolean(
    activeConversationId && hasMoreByConv[activeConversationId],
  );

  const activeTypingUsers = useMemo(
    () => (activeConversationId ? typingByConv[activeConversationId] || [] : []),
    [typingByConv, activeConversationId],
  );

  const handleStartDirectCall = (video = false) => {
    if (!activeConversation || activeConversation.type !== "direct") return;
    const { otherParticipant, title } = getConversationDisplay(
      activeConversation,
      currentUserId,
      onlineIds,
    );
    const targetId = getEntityId(otherParticipant);
    if (!targetId) return;
    void startCall(targetId, otherParticipant?.name || title, { video });
  };

  const handleJoinGroupHuddle = (video = false) => {
    if (
      !activeConversation ||
      (activeConversation.type !== "group" && activeConversation.type !== "project")
    ) {
      return;
    }
    const { title } = getConversationDisplay(
      activeConversation,
      currentUserId,
      onlineIds,
    );
    const recipientIds = (activeConversation.participants || [])
      .map((p) => getEntityId(p))
      .filter(Boolean);
    void joinHuddle(activeConversation._id, title, recipientIds, { video });
  };

  const handleSelectConversation = (convId) => {
    setActiveConversationId(convId);
    setMobileShowThread(true);
  };

  const handleLoadOlder = async () => {
    if (!activeConversationId || activeMessages.length === 0) return;
    const oldest = activeMessages[0];
    if (!oldest?.createdAt) return;
    await loadMessages(activeConversationId, { before: oldest.createdAt });
  };

  const handleStartDirect = async (targetId) => {
    const conv = await openDirectChat(targetId);
    if (conv?._id) {
      setActiveConversationId(conv._id);
      setMobileShowThread(true);
    }
  };

  const handleCreateGroup = async ({ name, participantIds }) => {
    const conv = await createGroupChat({ name, participantIds });
    if (conv?._id) {
      setActiveConversationId(conv._id);
      setMobileShowThread(true);
      toastSuccess(`Group "${conv.name || name}" created`);
    }
  };

  const handleDeleteMessage = async (msgId) => {
    if (!window.confirm("Delete this message?")) return;
    try {
      await deleteMessage(msgId);
    } catch (err) {
      toastError(err.response?.data?.message || "Failed to delete message");
    }
  };

  const handleEditMessage = async (msgId, content) => {
    try {
      await editMessage(msgId, content);
    } catch (err) {
      toastError(err.response?.data?.message || "Failed to edit message");
    }
  };

  const handleOpenLinkedTask = async (linkedTask) => {
    const tid = getEntityId(linkedTask);
    if (!tid) return;

    const existing = taskState.allTasks.find((t) => getEntityId(t) === tid);
    if (existing) {
      setSelectedTask(existing);
      return;
    }

    try {
      const res = await api.get(`/tasks/${tid}`);
      if (res.data?.task) {
        setSelectedTask(res.data.task);
      }
    } catch (err) {
      toastError(
        err.response?.data?.message ||
          "You do not have permission to open details for this task.",
      );
    }
  };

  return (
    <div className="-m-4 h-[calc(100dvh-3.5rem)] sm:m-0 sm:h-[calc(100dvh-6.5rem)] lg:h-[calc(100dvh-7rem)] sm:min-h-[460px] rounded-none sm:rounded-lg border-0 sm:border sm:border-border bg-surface shadow-none sm:shadow-subtle overflow-hidden flex flex-col md:flex-row">
      {/* Left Sidebar: Conversations */}
      <div
        className={`h-full min-h-0 w-full md:w-72 lg:w-80 xl:w-[330px] md:shrink-0 ${
          mobileShowThread ? "hidden md:block" : "flex-1 md:flex-none block"
        }`}
      >
        <ConversationList
          conversations={conversations}
          activeConversationId={activeConversationId}
          onSelectConversation={handleSelectConversation}
          onOpenNewChat={() => {
            void loadChatUsers();
            setNewChatOpen(true);
          }}
          currentUserId={currentUserId}
          onlineIds={onlineIds}
          huddlesByConv={huddlesByConv}
          wsConnected={wsConnected}
          loading={loadingConversations}
        />
      </div>

      {/* Right Pane: Thread & Composer */}
      <div
        className={`h-full min-h-0 min-w-0 flex-1 flex-col ${
          mobileShowThread ? "flex" : "hidden md:flex"
        }`}
      >
        <div className="flex-1 min-h-0">
          <MessageThread
            conversation={activeConversation}
            messages={activeMessages}
            hasMore={activeHasMore}
            loading={loadingMessages}
            currentUser={effectiveUser}
            onlineIds={onlineIds}
            typingUsers={activeTypingUsers}
            customStickers={customStickers}
            onLoadOlder={handleLoadOlder}
            onReply={(msg) => setReplyTo(msg)}
            onEditMessage={handleEditMessage}
            onDeleteMessage={handleDeleteMessage}
            onOpenTask={handleOpenLinkedTask}
            onBackMobile={() => setMobileShowThread(false)}
            onStartCall={() => handleStartDirectCall(false)}
            onStartVideoCall={() => handleStartDirectCall(true)}
            onJoinHuddle={() => handleJoinGroupHuddle(false)}
            onJoinVideoHuddle={() => handleJoinGroupHuddle(true)}
            activeHuddleParticipants={
              activeConversation ? huddlesByConv[activeConversation._id] || [] : []
            }
            inThisHuddle={
              callMode === "huddle" &&
              Boolean(activeConversation && huddleConvId === activeConversation._id)
            }
            callBusy={callState !== "idle"}
          />
        </div>

        {activeConversation && (
          <MessageComposer
            replyTo={replyTo}
            onCancelReply={() => setReplyTo(null)}
            tasks={taskState.allTasks}
            customStickers={customStickers}
            currentUser={effectiveUser}
            onUploadSticker={uploadCustomSticker}
            onDeleteSticker={deleteCustomSticker}
            onSendMessage={(payload) =>
              sendMessage(activeConversation._id, payload)
            }
            onTyping={(isTyping) =>
              sendTyping(activeConversation._id, isTyping)
            }
          />
        )}
      </div>

      <NewChatModal
        isOpen={newChatOpen}
        onClose={() => setNewChatOpen(false)}
        users={chatUsers}
        loadingUsers={loadingChatUsers}
        onReloadUsers={loadChatUsers}
        onlineIds={onlineIds}
        currentUserId={currentUserId}
        onStartDirect={handleStartDirect}
        onCreateGroup={handleCreateGroup}
      />

      {selectedTask && (
        <TaskDetailModal
          isOpen={Boolean(selectedTask)}
          onClose={() => setSelectedTask(null)}
          task={selectedTask}
          projects={projects}
          user={effectiveUser}
          onUpdate={taskState.updateTask}
          onDelete={taskState.deleteTask}
        />
      )}
    </div>
  );
}

export default ChatPage;
