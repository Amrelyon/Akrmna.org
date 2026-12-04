import React, { useMemo, useState } from 'react';
import { Crown, Lock, MessageSquare, Send, Trash2 } from 'lucide-react';
import { deleteDoc, doc, setDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { makeId } from '../data/foundingSeed';
import { useApp } from '../contexts/AppContext';

export const AdvisoryChatPage: React.FC = () => {
  const {
    firebaseUser,
    currentUserPublic,
    isElectedLeader,
    isFounderAdmin,
    advisoryMessages,
    navigate,
    showToast,
  } = useApp();

  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);

  const sortedMessages = useMemo(
    () => advisoryMessages.slice().sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
    [advisoryMessages]
  );

  if (!isElectedLeader) {
    return (
      <div className="max-w-lg mx-auto rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-8 text-center space-y-3">
        <Lock className="w-8 h-8 text-[var(--gold-text)] mx-auto" />
        <h2 className="font-cinzel text-xl font-bold">Elected Leaders Advisory Chamber</h2>
        <p className="text-sm text-[var(--text-secondary)]">
          This private advisory channel is reserved exclusively for Elected Holy Constitution
          Leaders and the Platform Founder.
        </p>
      </div>
    );
  }

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !message.trim()) return;
    setSending(true);
    const id = makeId('adv');
    try {
      await setDoc(doc(db, 'advisory_messages', id), {
        id,
        senderId: firebaseUser.uid,
        senderName: currentUserPublic?.displayName || firebaseUser.displayName || 'Leader',
        senderPhoto: currentUserPublic?.photoURL || firebaseUser.photoURL || '',
        senderRole: currentUserPublic?.role || 'leader',
        message: message.trim(),
        createdAt: new Date().toISOString(),
      });
      setMessage('');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `advisory_messages/${id}`);
    } finally {
      setSending(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'advisory_messages', id));
      showToast('Advisory message removed.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `advisory_messages/${id}`);
    }
  };

  return (
    <div className="max-w-4xl mx-auto flex flex-col h-[calc(100vh-11rem)] min-h-[480px] rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] overflow-hidden">
      <div className="px-5 py-4 border-b border-[var(--border-subtle)] flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Crown className="w-5 h-5 text-[var(--gold-text)]" />
          <div>
            <h2 className="font-cinzel text-lg font-bold">Leaders Advisory Chat</h2>
            <p className="text-xs text-[var(--text-muted)]">
              Private constitutional coordination between Elected Leaders &amp; the Founder
            </p>
          </div>
        </div>
        <span className="text-xs text-[var(--gold-text)] font-mono-tabular">
          {sortedMessages.length} messages
        </span>
      </div>

      {/* Scrollable Messages */}
      <div className="flex-1 overflow-y-auto akrmna-scroll p-5 space-y-3">
        {sortedMessages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center text-sm text-[var(--text-muted)] gap-2">
            <MessageSquare className="w-8 h-8 text-[var(--gold-text)] opacity-60" />
            <p>No advisory counsel messages yet. Start a constitutional deliberation below.</p>
          </div>
        ) : (
          sortedMessages.map((msg) => {
            const isMine = firebaseUser?.uid === msg.senderId;
            return (
              <div
                key={msg.id}
                className={`rounded-xl border p-3.5 max-w-[85%] space-y-1.5 ${
                  isMine
                    ? 'ml-auto border-[var(--gold-primary)] bg-[var(--gold-soft)]'
                    : 'mr-auto border-[var(--border-subtle)] bg-[var(--bg-subtle)]'
                }`}
              >
                <div className="flex items-center justify-between gap-3 text-xs">
                  <button
                    type="button"
                    onClick={() => navigate('leader-page', { leaderUid: msg.senderId })}
                    className="font-semibold text-[var(--gold-text)] hover:underline cursor-pointer"
                  >
                    {msg.senderName}
                  </button>
                  <div className="flex items-center gap-2 text-[10px] text-[var(--text-muted)] tabular-nums">
                    <span>{new Date(msg.createdAt).toLocaleString()}</span>
                    {(isMine || isFounderAdmin) && (
                      <button
                        type="button"
                        onClick={() => handleDelete(msg.id)}
                        className="hover:text-red-400 cursor-pointer"
                        title="Delete message"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </div>
                <p className="text-sm text-[var(--text-primary)] whitespace-pre-wrap leading-relaxed">
                  {msg.message}
                </p>
              </div>
            );
          })
        )}
      </div>

      {/* Message Input */}
      <form
        onSubmit={handleSend}
        className="p-4 border-t border-[var(--border-subtle)] bg-[var(--bg-subtle)] flex gap-2"
      >
        <input
          type="text"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          maxLength={2000}
          placeholder="Send advisory message to fellow Elected Leaders..."
          className="flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-sm focus:outline-none focus:border-[var(--gold-primary)]"
        />
        <button
          type="submit"
          disabled={sending || !message.trim()}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[var(--gold-primary)] text-[var(--gold-ink)] text-xs font-semibold hover:bg-[var(--gold-hover)] disabled:opacity-50 cursor-pointer"
        >
          <Send className="w-4 h-4" />
          Send
        </button>
      </form>
    </div>
  );
};
