export type ThemeMode = 'green' | 'gray' | 'white';

export type UserRole = 'user' | 'candidate' | 'leader' | 'founder';

export type HolySourceType = 'Quran' | 'Hadeeth' | 'Bible' | 'Optional';

export type ScopeFilter = 'global' | 'country' | 'city';

export type AppView =
  | 'constitution'
  | 'law-detail'
  | 'book-texts'
  | 'news'
  | 'leaders'
  | 'leader-page'
  | 'tests'
  | 'graduates'
  | 'advisory-chat'
  | 'dashboard'
  | 'admin'
  | 'profile'
  | 'draft-view'
  | 'certificate-view';

export interface SocialLinks {
  twitter?: string;
  youtube?: string;
  website?: string;
}

export interface UserPublic {
  uid: string;
  displayName: string;
  bio?: string;
  photoURL?: string;
  country?: string;
  city?: string;
  socialLinks?: SocialLinks;
  contactInfo?: string;
  role: UserRole;
  akrmnaUin?: string;
  aliradaUid?: string;
  isVideoBlocked?: boolean;
  showDraftPublicly?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface UserPrivate {
  uid: string;
  email: string;
  phone?: string;
  updatedAt: string;
}

export interface ElectedLeader {
  uid: string;
  displayName: string;
  title?: string;
  akrmnaUin?: string;
  aliradaUid?: string;
  isFounder?: boolean;
  electedAt: string;
}

export interface HolySourceReference {
  id: string;
  type: HolySourceType;
  order: number;
  referenceTitle: string;
  exactText: string;
  description: string;
  link?: string;
}

export interface LawTextStyle {
  fontWeight?: 'normal' | 'medium' | 'semibold' | 'bold';
  fontSize?: 'sm' | 'base' | 'lg' | 'xl';
  lineHeight?: 'normal' | 'relaxed' | 'loose';
  letterSpacing?: 'tight' | 'normal' | 'wide';
  paragraphSpacing?: 'compact' | 'normal' | 'spacious';
  textAlign?: 'left' | 'center' | 'justify';
}

export interface Law {
  id: string;
  authorId: string;
  authorName: string;
  section: string;
  subject: string;
  title: string;
  explanation: string;
  sources: HolySourceReference[];
  textStyle?: LawTextStyle;
  referencedFromLeaderId?: string;
  referencedFromLeaderName?: string;
  referencedFromLawId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface LawVote {
  lawId: string;
  userId: string;
  choice: 'agree' | 'disagree';
  country: string;
  city: string;
  updatedAt: string;
}

export interface LeaderVote {
  voterId: string;
  targetUserId: string;
  voterCountry?: string;
  voterCity?: string;
  updatedAt: string;
}

export interface Candidate {
  uid: string;
  displayName: string;
  photoURL?: string;
  country?: string;
  city?: string;
  certificateId: string;
  certificateTitle?: string;
  presentationVideoUrl: string;
  manifesto: string;
  includeDraftConstitution?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface BookText {
  id: string;
  leaderId: string;
  leaderName: string;
  bookName: string;
  bookSection: string;
  subsection?: string;
  order: number;
  holyText: string;
  commentary?: string;
  sourceLink?: string;
  attachedLawIds: string[];
  createdAt: string;
  updatedAt: string;
}

export interface VideoEntry {
  id: string;
  lawId: string;
  lawTitle?: string;
  section?: string;
  subject?: string;
  uploaderId: string;
  uploaderName?: string;
  uploaderPhoto?: string;
  uploaderRole?: string;
  country?: string;
  city?: string;
  title: string;
  videoUrl: string;
  thumbnailUrl?: string;
  description?: string;
  isLeaderVideo: boolean;
  isCheckedByLeader: boolean;
  isHidden: boolean;
  hiddenReasonWord?: string;
  hiddenByLeaderId?: string;
  leaderReply?: string;
  createdAt: string;
  updatedAt: string;
}

export interface VideoReport {
  id: string;
  videoId: string;
  reporterId: string;
  reason: string;
  createdAt: string;
}

export interface CommentItem {
  id: string;
  targetType: 'law' | 'video';
  targetId: string;
  parentCommentId: string;
  authorId: string;
  authorName?: string;
  authorPhoto?: string;
  authorRole?: string;
  content: string;
  mentionedUserIds?: string[];
  isHidden: boolean;
  hiddenBy?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CommentReaction {
  commentId: string;
  userId: string;
  type: 'like' | 'dislike';
  updatedAt: string;
}

export interface NotificationItem {
  id: string;
  recipientId: string;
  senderId: string;
  senderName?: string;
  type: 'mention' | 'reply' | 'election' | 'certificate';
  message: string;
  linkView?: string;
  linkId?: string;
  isRead: boolean;
  createdAt: string;
}

export interface TestQuestion {
  id: string;
  prompt: string;
  options: string[];
  correctIndex: number;
  timeSeconds: number;
  points: number;
}

export interface TestSection {
  id: string;
  title: string;
  questions: TestQuestion[];
}

export interface LeaderTest {
  id: string;
  leaderId: string;
  leaderName: string;
  akrmnaUin?: string;
  aliradaUid?: string;
  title: string;
  description?: string;
  levelOrSection?: string;
  price: number;
  currency?: string;
  passingPercentage: number;
  sections: TestSection[];
  createdAt: string;
  updatedAt: string;
}

export interface TestPayment {
  testId: string;
  userId: string;
  leaderId: string;
  senderUin?: string;
  receiverUin?: string;
  confirmationId?: string;
  amountKaram?: number;
  reference?: string;
  paymentMethod?: string;
  aliradaUid?: string;
  aliradaTransactionId?: string;
  clientUid?: string;
  serviceType?: string;
  points?: number;
  triggerMode?: string;
  amount: number;
  status: 'paid';
  paidAt: string;
}

export interface Certificate {
  id: string;
  userId: string;
  userFullName: string;
  userCountry?: string;
  userCity?: string;
  leaderId: string;
  leaderName: string;
  testId: string;
  certificateTitle: string;
  scorePercentage: number;
  graduationDate: string;
  createdAt: string;
}

export interface DraftLaw {
  id: string;
  authorId: string;
  authorName?: string;
  section: string;
  subject: string;
  title: string;
  explanation: string;
  sources?: HolySourceReference[];
  isShareable: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AdvisoryMessage {
  id: string;
  senderId: string;
  senderName: string;
  senderPhoto?: string;
  senderRole?: string;
  message: string;
  createdAt: string;
}

export interface AdminUser {
  id: string;
  email: string;
  displayName?: string;
  addedByUid: string;
  addedByEmail?: string;
  canConfigurePayments?: boolean;
  canConfigureAlirada?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AkrmnaPayConfig {
  id: 'akrmna_pay';
  sdkScriptUrl: string;
  restApiBaseUrl?: string;
  restVerifyEndpoint?: string;
  defaultSenderUin: string;
  defaultReceiverUin: string;
  buttonLabel?: string;
  currencyLabel?: string;
  updatedByUid?: string;
  updatedByEmail?: string;
  updatedAt: string;
}

export interface AkrmnaPayConfirmation {
  confirmationId: string;
  senderUin: string;
  receiverUin: string;
  amountKaram: number;
  reference: string;
  paymentMethod: 'akrmna_bank_widget' | 'akrmna_rest_api' | 'manual_confirmation';
}
