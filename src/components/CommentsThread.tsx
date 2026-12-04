import React, { useMemo, useState } from 'react';
import {
  AtSign,
  CornerDownRight,
  Edit3,
  Eye,
  EyeOff,
  MessageSquare,
  Send,
  ThumbsDown,
  ThumbsUp,
} from 'lucide-react';
import { doc, setDoc, updateDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { makeId } from '../data/foundingSeed';
import { useApp } from '../contexts/AppContext';
import { CommentItem } from '../types/akrmna';

interface CommentsThreadProps {
  targetType: 'law' | 'video';
  targetId: string;
  linkView: string;
  linkId: string;
}

export const CommentsThread: React.FC<CommentsThreadProps> = ({
  targetType,
  targetId,
  linkView,
  linkId,
}) => {
  const {
    firebaseUser,
    currentUserPublic,
    isElectedLeader,
    usersPublic,
    comments,
    commentReactions,
    navigate,
    showToast,
  } = useApp();

  const [showHidden, setShowHidden] = useState(false);
  const [content, setContent] = useState('');
  const [editingMyComment, setEditingMyComment] = useState(false);
  const [replyingToId, setReplyingToId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');
  const [mentionPickerOpen, setMentionPickerOpen] = useState<'main' | 'reply' | null>(null);
  const [mentionedIds, setMentionedIds] = useState<string[]>([]);
  const [replyMentionedIds, setReplyMentionedIds] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const targetComments = useMemo(
    () => comments.filter((c) => c.targetType === targetType && c.targetId === targetId),
    [comments, targetType, targetId]
  );

  const myTopLevelComment = useMemo(
    () =>
      firebaseUser
        ? targetComments.find((c) => c.parentCommentId === '' && c.authorId === firebaseUser.uid)
        : undefined,
    [targetComments, firebaseUser]
  );

  const getReactionCounts = (commentId: string) => {
    const reactions = commentReactions.filter((r) => r.commentId === commentId);
    const likes = reactions.filter((r) => r.type === 'like').length;
    const dislikes = reactions.filter((r) => r.type === 'dislike').length;
    const myReaction = firebaseUser
      ? reactions.find((r) => r.userId === firebaseUser.uid)?.type ?? null
      : null;
    return { likes, dislikes, myReaction };
  };

  // Top-level comments sorted by most liked first
  const topLevelComments = useMemo(() => {
    return targetComments
      .filter((c) => c.parentCommentId === '' && (showHidden || !c.isHidden))
      .sort((a, b) => {
        const ra = getReactionCounts(a.id);
        const rb = getReactionCounts(b.id);
        const scoreDiff = rb.likes - rb.dislikes - (ra.likes - ra.dislikes);
        if (scoreDiff !== 0) return scoreDiff;
        if (rb.likes !== ra.likes) return rb.likes - ra.likes;
        return b.createdAt.localeCompare(a.createdAt);
      });
  }, [targetComments, showHidden, commentReactions]);

  const hiddenCount = useMemo(
    () => targetComments.filter((c) => c.isHidden).length,
    [targetComments]
  );

  const sendNotifications = async (
    recipientIds: string[],
    type: 'mention' | 'reply',
    summary: string
  ) => {
    if (!firebaseUser) return;
    const unique = Array.from(new Set(recipientIds)).filter((id) => id !== firebaseUser.uid);
    const now = new Date().toISOString();
    for (const rid of unique) {
      const nid = makeId('notif');
      try {
        await setDoc(doc(db, 'notifications', nid), {
          id: nid,
          recipientId: rid,
          senderId: firebaseUser.uid,
          senderName: currentUserPublic?.displayName || firebaseUser.displayName || 'Citizen',
          type,
          message: summary.slice(0, 280),
          linkView,
          linkId,
          isRead: false,
          createdAt: now,
        });
      } catch (err) {
        console.error('Notification send error:', err);
      }
    }
  };

  const handleSaveTopLevelComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) {
      showToast('Please sign in to post a comment.');
      return;
    }
    const text = content.trim();
    if (!text) return;

    setSubmitting(true);
    const now = new Date().toISOString();
    const docId = `${targetType}_${targetId}_${firebaseUser.uid}`;

    try {
      if (myTopLevelComment) {
        await updateDoc(doc(db, 'comments', myTopLevelComment.id), {
          content: text,
          mentionedUserIds: mentionedIds,
          updatedAt: now,
        });
        setEditingMyComment(false);
        showToast('Your comment was updated.');
      } else {
        await setDoc(doc(db, 'comments', docId), {
          id: docId,
          targetType,
          targetId,
          parentCommentId: '',
          authorId: firebaseUser.uid,
          authorName: currentUserPublic?.displayName || firebaseUser.displayName || 'Citizen',
          authorPhoto: currentUserPublic?.photoURL || firebaseUser.photoURL || '',
          authorRole: currentUserPublic?.role || 'user',
          content: text,
          mentionedUserIds: mentionedIds,
          isHidden: false,
          createdAt: now,
          updatedAt: now,
        });
        showToast('Comment published.');
      }

      if (mentionedIds.length > 0) {
        await sendNotifications(
          mentionedIds,
          'mention',
          `${currentUserPublic?.displayName || 'A member'} tagged you in a ${targetType} comment.`
        );
      }

      setContent('');
      setMentionedIds([]);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `comments/${docId}`);
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitReply = async (parentComment: CommentItem) => {
    if (!firebaseUser) {
      showToast('Please sign in to reply.');
      return;
    }
    const text = replyText.trim();
    if (!text) return;

    setSubmitting(true);
    const now = new Date().toISOString();
    const replyId = makeId('reply');

    try {
      await setDoc(doc(db, 'comments', replyId), {
        id: replyId,
        targetType,
        targetId,
        parentCommentId: parentComment.id,
        authorId: firebaseUser.uid,
        authorName: currentUserPublic?.displayName || firebaseUser.displayName || 'Citizen',
        authorPhoto: currentUserPublic?.photoURL || firebaseUser.photoURL || '',
        authorRole: currentUserPublic?.role || 'user',
        content: text,
        mentionedUserIds: replyMentionedIds,
        isHidden: false,
        createdAt: now,
        updatedAt: now,
      });

      const notifySet = [parentComment.authorId, ...replyMentionedIds];
      await sendNotifications(
        notifySet,
        'reply',
        `${currentUserPublic?.displayName || 'A member'} replied or tagged you in a discussion.`
      );

      setReplyText('');
      setReplyMentionedIds([]);
      setReplyingToId(null);
      showToast('Reply added.');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `comments/${replyId}`);
    } finally {
      setSubmitting(false);
    }
  };

  const handleReaction = async (commentId: string, type: 'like' | 'dislike') => {
    if (!firebaseUser) {
      showToast('Please sign in to react to comments.');
      return;
    }
    const reactionId = `${commentId}_${firebaseUser.uid}`;
    try {
      await setDoc(doc(db, 'comment_reactions', reactionId), {
        commentId,
        userId: firebaseUser.uid,
        type,
        updatedAt: new Date().toISOString(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `comment_reactions/${reactionId}`);
    }
  };

  const handleToggleHide = async (comment: CommentItem) => {
    if (!firebaseUser || !isElectedLeader) return;
    try {
      await updateDoc(doc(db, 'comments', comment.id), {
        isHidden: !comment.isHidden,
        hiddenBy: firebaseUser.uid,
        updatedAt: new Date().toISOString(),
      });
      showToast(comment.isHidden ? 'Comment restored.' : 'Comment hidden by leader.');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `comments/${comment.id}`);
    }
  };

  const addMention = (userUid: string, displayName: string, mode: 'main' | 'reply') => {
    const tag = `@${displayName} `;
    if (mode === 'main') {
      setContent((prev) => `${prev}${prev && !prev.endsWith(' ') ? ' ' : ''}${tag}`);
      setMentionedIds((prev) => (prev.includes(userUid) ? prev : [...prev, userUid]));
    } else {
      setReplyText((prev) => `${prev}${prev && !prev.endsWith(' ') ? ' ' : ''}${tag}`);
      setReplyMentionedIds((prev) => (prev.includes(userUid) ? prev : [...prev, userUid]));
    }
    setMentionPickerOpen(null);
  };

  return (
    <section className="space-y-4 pt-4 border-t border-[var(--border-subtle)]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="font-cinzel text-lg font-semibold flex items-center gap-2">
          <MessageSquare className="w-4 h-4 text-[var(--gold-text)]" />
          Discourse &amp; Commentary
          <span className="text-xs font-sans font-normal text-[var(--text-muted)] tabular-nums">
            ({topLevelComments.length})
          </span>
        </h3>

        {hiddenCount > 0 && (
          <button
            type="button"
            onClick={() => setShowHidden((prev) => !prev)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--gold-text)] hover:underline cursor-pointer"
          >
            {showHidden ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            {showHidden ? 'Hide Hidden Comments' : `Show Hidden Comments (${hiddenCount})`}
          </button>
        )}
      </div>

      {/* Single Top-Level Comment Composer / Editor */}
      {firebaseUser ? (
        !myTopLevelComment || editingMyComment ? (
          <form
            onSubmit={handleSaveTopLevelComment}
            className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-4 space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[var(--text-secondary)]">
                {editingMyComment
                  ? 'Update your comment (1 comment per user)'
                  : 'Add your comment (1 comment per user, updatable)'}
              </span>
              <div className="relative">
                <button
                  type="button"
                  onClick={() =>
                    setMentionPickerOpen(mentionPickerOpen === 'main' ? null : 'main')
                  }
                  className="inline-flex items-center gap-1 text-xs text-[var(--gold-text)] hover:underline cursor-pointer"
                >
                  <AtSign className="w-3.5 h-3.5" />
                  Tag Member / Leader
                </button>
                {mentionPickerOpen === 'main' && (
                  <div className="absolute right-0 mt-1 w-60 max-h-48 overflow-y-auto akrmna-scroll rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] shadow-xl z-20 p-1">
                    {usersPublic.map((u) => (
                      <button
                        key={u.uid}
                        type="button"
                        onClick={() => addMention(u.uid, u.displayName, 'main')}
                        className="w-full text-left px-2.5 py-1.5 text-xs rounded hover:bg-[var(--bg-elevated)] flex items-center justify-between gap-2 cursor-pointer"
                      >
                        <span className="truncate">{u.displayName}</span>
                        <span className="text-[10px] text-[var(--gold-text)] capitalize shrink-0">
                          {u.role}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              rows={3}
              maxLength={2000}
              placeholder="Share your legal reflection, source note, or @tag a leader..."
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--gold-primary)]"
            />

            <div className="flex items-center justify-end gap-2">
              {editingMyComment && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingMyComment(false);
                    setContent('');
                  }}
                  className="px-3 py-1.5 text-xs rounded-lg border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] cursor-pointer"
                >
                  Cancel
                </button>
              )}
              <button
                type="submit"
                disabled={submitting || !content.trim()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[var(--gold-primary)] text-[var(--gold-ink)] text-xs font-semibold hover:bg-[var(--gold-hover)] disabled:opacity-50 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                {editingMyComment ? 'Save Update' : 'Post Comment'}
              </button>
            </div>
          </form>
        ) : (
          <div className="flex items-center justify-between gap-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-4 py-2.5 text-xs text-[var(--text-secondary)]">
            <span>You have already published your comment on this {targetType}.</span>
            <button
              type="button"
              onClick={() => {
                setContent(myTopLevelComment.content);
                setMentionedIds(myTopLevelComment.mentionedUserIds || []);
                setEditingMyComment(true);
              }}
              className="inline-flex items-center gap-1 text-[var(--gold-text)] font-medium hover:underline cursor-pointer"
            >
              <Edit3 className="w-3.5 h-3.5" />
              Edit Your Comment
            </button>
          </div>
        )
      ) : (
        <p className="text-xs text-[var(--text-muted)]">
          Sign in with Google to comment, reply, tag leaders, or vote on discussions.
        </p>
      )}

      {/* Comments List (Sorted by Most Liked) */}
      <div className="space-y-3">
        {topLevelComments.length === 0 && (
          <p className="text-sm text-[var(--text-muted)] py-4">
            No comments yet. Be the first to contribute a perspective.
          </p>
        )}

        {topLevelComments.map((comment) => {
          const { likes, dislikes, myReaction } = getReactionCounts(comment.id);
          const replies = targetComments
            .filter((r) => r.parentCommentId === comment.id && (showHidden || !r.isHidden))
            .sort((a, b) => a.createdAt.localeCompare(b.createdAt));

          return (
            <div
              key={comment.id}
              className={`rounded-lg border p-4 space-y-3 ${
                comment.isHidden
                  ? 'border-amber-500/30 bg-amber-950/10 opacity-75'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-surface)]'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => navigate('profile', { profileUid: comment.authorId })}
                  className="inline-flex items-center gap-2 text-left hover:underline cursor-pointer"
                >
                  {comment.authorPhoto ? (
                    <img
                      src={comment.authorPhoto}
                      alt={comment.authorName || 'Member'}
                      referrerPolicy="no-referrer"
                      className="w-6 h-6 rounded-full object-cover"
                    />
                  ) : (
                    <div className="w-6 h-6 rounded-full bg-[var(--gold-soft)] text-[var(--gold-text)] flex items-center justify-center text-xs font-semibold">
                      {(comment.authorName || 'M')[0]}
                    </div>
                  )}
                  <span className="text-sm font-semibold text-[var(--text-primary)]">
                    {comment.authorName || 'Citizen'}
                  </span>
                </button>

                <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
                  <span className="capitalize">{comment.authorRole || 'user'}</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">
                    {new Date(comment.createdAt).toLocaleDateString()}
                  </span>
                  {comment.isHidden && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-amber-400 font-medium">Hidden by Leader</span>
                    </>
                  )}
                </div>
              </div>

              <p className="text-sm text-[var(--text-secondary)] whitespace-pre-wrap leading-relaxed">
                {comment.content}
              </p>

              <div className="flex flex-wrap items-center gap-4 text-xs">
                <button
                  type="button"
                  onClick={() => handleReaction(comment.id, 'like')}
                  className={`inline-flex items-center gap-1 cursor-pointer transition-colors ${
                    myReaction === 'like'
                      ? 'text-[var(--gold-text)] font-semibold'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <ThumbsUp className="w-3.5 h-3.5" />
                  <span className="tabular-nums">{likes}</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleReaction(comment.id, 'dislike')}
                  className={`inline-flex items-center gap-1 cursor-pointer transition-colors ${
                    myReaction === 'dislike'
                      ? 'text-red-400 font-semibold'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <ThumbsDown className="w-3.5 h-3.5" />
                  <span className="tabular-nums">{dislikes}</span>
                </button>

                {firebaseUser && (
                  <button
                    type="button"
                    onClick={() =>
                      setReplyingToId(replyingToId === comment.id ? null : comment.id)
                    }
                    className="inline-flex items-center gap-1 text-[var(--text-muted)] hover:text-[var(--gold-text)] cursor-pointer"
                  >
                    <CornerDownRight className="w-3.5 h-3.5" />
                    Reply
                  </button>
                )}

                {isElectedLeader && (
                  <button
                    type="button"
                    onClick={() => handleToggleHide(comment)}
                    className="inline-flex items-center gap-1 text-[var(--text-muted)] hover:text-amber-400 cursor-pointer ml-auto"
                  >
                    {comment.isHidden ? (
                      <>
                        <Eye className="w-3.5 h-3.5" /> Unhide
                      </>
                    ) : (
                      <>
                        <EyeOff className="w-3.5 h-3.5" /> Hide Comment
                      </>
                    )}
                  </button>
                )}
              </div>

              {/* Reply composer */}
              {replyingToId === comment.id && (
                <div className="pl-4 pt-2 border-t border-[var(--border-subtle)] space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-[var(--text-muted)]">
                      Replying to {comment.authorName}
                    </span>
                    <div className="relative">
                      <button
                        type="button"
                        onClick={() =>
                          setMentionPickerOpen(mentionPickerOpen === 'reply' ? null : 'reply')
                        }
                        className="inline-flex items-center gap-1 text-xs text-[var(--gold-text)] hover:underline cursor-pointer"
                      >
                        <AtSign className="w-3 h-3" />
                        Tag User
                      </button>
                      {mentionPickerOpen === 'reply' && (
                        <div className="absolute right-0 mt-1 w-56 max-h-40 overflow-y-auto akrmna-scroll rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] shadow-xl z-20 p-1">
                          {usersPublic.map((u) => (
                            <button
                              key={u.uid}
                              type="button"
                              onClick={() => addMention(u.uid, u.displayName, 'reply')}
                              className="w-full text-left px-2 py-1 text-xs rounded hover:bg-[var(--bg-elevated)] truncate cursor-pointer"
                            >
                              {u.displayName}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      placeholder="Write a reply..."
                      className="flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-1.5 text-sm focus:outline-none focus:border-[var(--gold-primary)]"
                    />
                    <button
                      type="button"
                      disabled={submitting || !replyText.trim()}
                      onClick={() => handleSubmitReply(comment)}
                      className="px-3 py-1.5 rounded-lg bg-[var(--gold-primary)] text-[var(--gold-ink)] text-xs font-semibold hover:bg-[var(--gold-hover)] disabled:opacity-50 cursor-pointer"
                    >
                      Reply
                    </button>
                  </div>
                </div>
              )}

              {/* Replies */}
              {replies.length > 0 && (
                <div className="pl-4 space-y-2.5 pt-2 border-t border-[var(--border-subtle)]">
                  {replies.map((rep) => {
                    const repStats = getReactionCounts(rep.id);
                    return (
                      <div key={rep.id} className="space-y-1 text-sm">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => navigate('profile', { profileUid: rep.authorId })}
                            className="font-semibold text-xs text-[var(--text-primary)] hover:underline cursor-pointer"
                          >
                            {rep.authorName || 'Citizen'}
                          </button>
                          <div className="flex items-center gap-3 text-[11px] text-[var(--text-muted)]">
                            <button
                              type="button"
                              onClick={() => handleReaction(rep.id, 'like')}
                              className={`inline-flex items-center gap-1 cursor-pointer ${
                                repStats.myReaction === 'like' ? 'text-[var(--gold-text)]' : ''
                              }`}
                            >
                              <ThumbsUp className="w-3 h-3" /> {repStats.likes}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleReaction(rep.id, 'dislike')}
                              className={`inline-flex items-center gap-1 cursor-pointer ${
                                repStats.myReaction === 'dislike' ? 'text-red-400' : ''
                              }`}
                            >
                              <ThumbsDown className="w-3 h-3" /> {repStats.dislikes}
                            </button>
                            {isElectedLeader && (
                              <button
                                type="button"
                                onClick={() => handleToggleHide(rep)}
                                className="hover:text-amber-400 cursor-pointer"
                              >
                                {rep.isHidden ? 'Unhide' : 'Hide'}
                              </button>
                            )}
                          </div>
                        </div>
                        <p className="text-xs text-[var(--text-secondary)]">{rep.content}</p>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
};
