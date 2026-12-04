import { useState, useEffect, useRef } from 'react';
import { authFetch, authJson } from '../lib/api';

interface Conversation {
  id: number;
  otherUsername: string;
  otherDisplayName: string;
  otherRole: string;
  lastMessageAt: string;
  unreadCount: number;
}

interface Message {
  id: number;
  conversationId: number;
  senderId: number;
  body: string;
  readAt: string | null;
  createdAt: string;
}

const ROLE_LABELS: Record<string, string> = {
  chair: 'Chair', patron: 'Patron', mum: 'VC / Mom', dad: 'Dad',
  os: 'OS', secretary: 'Secretary', treasurer: 'Treasurer',
  'prayer-sec': 'Prayer Secretary', facilitator: 'Facilitator',
};

export function Messages() {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConvId, setActiveConvId] = useState<number | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [activeOther, setActiveOther] = useState<any>(null);
  const [contacts, setContacts] = useState<any[]>([]);
  const [showNewDialog, setShowNewDialog] = useState(false);
  const [newMsg, setNewMsg] = useState('');
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(true);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const loadConversations = () => {
    authJson<{ conversations: Conversation[] }>('/api/messages/conversations')
      .then(d => setConversations(d.conversations || []))
      .catch(() => setConversations([]))
      .finally(() => setLoading(false));
  };

  const loadThread = (id: number) => {
    authJson<{ messages: Message[]; other: any }>(`/api/messages/conversations/${id}`)
      .then(d => {
        setMessages(d.messages || []);
        setActiveOther(d.other);
      })
      .catch(() => {});
  };

  useEffect(() => {
    loadConversations();
    authJson<{ contacts: any[] }>('/api/messages/contacts')
      .then(d => setContacts(d.contacts || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (activeConvId) loadThread(activeConvId);
    const interval = setInterval(() => {
      loadConversations();
      if (activeConvId) loadThread(activeConvId);
    }, 10000);
    return () => clearInterval(interval);
  }, [activeConvId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const openConversation = (id: number) => {
    setActiveConvId(id);
    loadThread(id);
  };

  const startConversation = async (username: string) => {
    const res = await authFetch('/api/messages/conversations/start', {
      method: 'POST',
      body: JSON.stringify({ username }),
    });
    if (!res.ok) {
      const err = await res.json();
      alert('Failed: ' + (err.error || 'Unknown'));
      return;
    }
    const data = await res.json();
    setShowNewDialog(false);
    loadConversations();
    openConversation(data.conversationId);
  };

  const sendMessage = async () => {
    if (!newMsg.trim() || !activeConvId) return;
    setSending(true);
    const res = await authFetch(`/api/messages/conversations/${activeConvId}/send`, {
      method: 'POST',
      body: JSON.stringify({ body: newMsg.trim() }),
    });
    if (res.ok) {
      setNewMsg('');
      loadThread(activeConvId);
      loadConversations();
    } else {
      const err = await res.json();
      alert('Failed: ' + (err.error || 'Unknown'));
    }
    setSending(false);
  };

  if (loading) {
    return <div className="p-8 text-center text-gray-500">Loading messages...</div>;
  }

  return (
    <div className="bg-white rounded-lg shadow overflow-hidden" style={{ height: 'calc(100vh - 140px)' }}>
      <div className="grid grid-cols-1 md:grid-cols-3 h-full">
        {/* Sidebar */}
        <div className={`border-r overflow-y-auto ${activeConvId ? 'hidden md:block' : 'block'}`}>
          <div className="p-3 border-b bg-gray-50">
            <button
              onClick={() => setShowNewDialog(true)}
              className="w-full bg-blue-600 text-white p-2 rounded text-sm font-medium"
            >
              + New Conversation
            </button>
          </div>
          <div>
            {conversations.length === 0 ? (
              <p className="p-4 text-sm text-gray-500 text-center">No conversations yet. Click + New Conversation to start.</p>
            ) : (
              conversations.map(c => (
                <button
                  key={c.id}
                  onClick={() => openConversation(c.id)}
                  className={`w-full text-left p-3 border-b hover:bg-gray-50 ${activeConvId === c.id ? 'bg-blue-50' : ''}`}
                >
                  <div className="flex justify-between items-start">
                    <div className="flex-1 min-w-0">
                      <p className="font-medium truncate">{c.otherDisplayName || c.otherUsername}</p>
                      <p className="text-xs text-gray-500">{ROLE_LABELS[c.otherRole] || c.otherRole}</p>
                    </div>
                    {c.unreadCount > 0 && (
                      <span className="bg-red-500 text-white text-xs rounded-full px-2 py-0.5 ml-2">
                        {c.unreadCount}
                      </span>
                    )}
                  </div>
                </button>
              ))
            )}
          </div>
        </div>

        {/* Thread pane */}
        <div className={`md:col-span-2 flex flex-col ${activeConvId ? 'block' : 'hidden md:flex'}`}>
          {!activeConvId ? (
            <div className="flex-1 flex items-center justify-center text-gray-500 text-sm p-4">
              Select a conversation or start a new one
            </div>
          ) : (
            <>
              <div className="p-3 border-b bg-gray-50 flex items-center gap-2">
                <button
                  onClick={() => setActiveConvId(null)}
                  className="md:hidden text-blue-600 text-sm"
                >
                  ← Back
                </button>
                <div className="flex-1">
                  <p className="font-medium">{activeOther?.displayName || activeOther?.username}</p>
                  <p className="text-xs text-gray-500">{ROLE_LABELS[activeOther?.role] || activeOther?.role}</p>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-3 space-y-2 bg-gray-50">
                {messages.map(m => {
                  const isMine = m.senderId === activeOther?.id ? false : true;
                  return (
                    <div key={m.id} className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}>
                      <div className={`max-w-xs md:max-w-md p-2 rounded-lg ${
                        isMine ? 'bg-blue-600 text-white' : 'bg-white border text-gray-800'
                      }`}>
                        <p className="text-sm whitespace-pre-wrap">{m.body}</p>
                        <p className={`text-xs mt-1 ${isMine ? 'text-blue-100' : 'text-gray-400'}`}>
                          {new Date(m.createdAt).toLocaleString()}
                        </p>
                      </div>
                    </div>
                  );
                })}
                <div ref={messagesEndRef} />
              </div>

              <div className="p-3 border-t flex gap-2 bg-white">
                <input
                  value={newMsg}
                  onChange={(e) => setNewMsg(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      sendMessage();
                    }
                  }}
                  placeholder="Type a message..."
                  className="flex-1 p-2 border rounded text-sm"
                  disabled={sending}
                />
                <button
                  onClick={sendMessage}
                  disabled={!newMsg.trim() || sending}
                  className="bg-blue-600 text-white px-4 rounded text-sm disabled:bg-gray-300"
                >
                  Send
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      {/* New conversation dialog */}
      {showNewDialog && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full max-h-[80vh] overflow-hidden flex flex-col">
            <div className="p-4 border-b flex justify-between items-center">
              <h2 className="font-bold">Start New Conversation</h2>
              <button onClick={() => setShowNewDialog(false)} className="text-gray-500 text-2xl">×</button>
            </div>
            <div className="flex-1 overflow-y-auto p-2">
              {contacts.length === 0 ? (
                <p className="p-4 text-sm text-gray-500 text-center">No contacts available for you.</p>
              ) : (
                contacts.map((c: any) => (
                  <button
                    key={c.id}
                    onClick={() => startConversation(c.username)}
                    className="w-full text-left p-3 border-b hover:bg-gray-50"
                  >
                    <p className="font-medium">{c.displayName || c.username}</p>
                    <p className="text-xs text-gray-500">{ROLE_LABELS[c.role] || c.role}</p>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
