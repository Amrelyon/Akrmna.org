# Akrmna Security Specification (Phase 0)

## 1. Data Invariants
1. **PII Isolation**: Private user fields (`email`, `phone`) live exclusively in `users_private/{userId}` and are readable/writable only by `request.auth.uid == userId` or the verified Founder Admin (`amrelyon@gmail.com` with `email_verified == true`).
2. **Identity Integrity**: Every user-authored record (`law_votes`, `leader_votes`, `comments`, `comment_reactions`, `draft_laws`, `videos`, `candidates`, `certificates`, `test_payments`) binds `userId` / `authorId` / `uploaderId` / `voterId` strictly to `request.auth.uid`.
3. **Elected Leader & Founder Privilege Gate**: Only verified Elected Leaders (present in `elected_leaders/{uid}`) or the Founder Admin (`amrelyon@gmail.com`, `email_verified == true`) can create/edit `laws`, `book_texts`, `tests`, read/write `advisory_messages`, hide `comments` or `videos`, delete nudity/sex `videos`, or block users from video participation.
4. **Candidate Certification Gate**: A user cannot create a `candidates/{uid}` record unless they own a verified certificate or are an existing Elected Leader/Founder.
5. **Immutable Audit Fields**: `createdAt`, `authorId`, `userId`, `leaderId` cannot be reassigned after creation. Server timestamp `request.time` is enforced on `createdAt`/`updatedAt` or strict timestamp bounds.
6. **Vote Integrity**: `law_votes/{lawId}_{userId}` and `leader_votes/{voterId}` enforce deterministic document IDs or `uid` ownership so one user holds exactly one changeable vote.

## 2. Dirty Dozen Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Unverified Admin Email Spoof**: Write to `elected_leaders/hacker` with `email: "amrelyon@gmail.com"` and `email_verified: false`.
2. **PII Blanket Read**: Signed-in non-owner reads `users_private/otherUserUid`.
3. **Role Self-Escalation**: User updates `users_public/{uid}` setting `role: "founder"` or `role: "leader"`.
4. **Shadow Field Injection**: Create `laws/{id}` with an unpermitted ghost field `isVerified: true` or `bypassVote: true`.
5. **ID Poisoning**: Create `laws/aaaaa...` (1500-char ID) or ID containing spaces/slashes.
6. **Unauthorized Law Creation**: Regular non-leader user attempts to create a document in `laws/{lawId}`.
7. **Unauthorized Advisory Chat Snooping**: Non-leader user attempts `list` or `create` on `advisory_messages`.
8. **Uncertified Candidacy**: Regular user without any certificate attempts to create `candidates/{uid}` without valid certificate proof.
9. **Other User Vote Hijack**: User A attempts to write `leader_votes/userB`.
10. **Comment Author Spoofing**: User A creates `comments/{id}` with `authorId: "userB"`.
11. **Video Moderation Bypass**: Non-leader user updates `videos/{id}` changing `isHidden` or `isCheckedByLeader`.
12. **Payment Receipt Forgery**: User A writes `test_payments/{testId}_{userA}` with `userId: "userB"` or missing `aliradaTransactionId`.
