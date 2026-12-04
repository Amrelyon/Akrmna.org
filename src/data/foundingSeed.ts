import { doc, getDocs, collection, limit, query, setDoc } from 'firebase/firestore';
import { db, FOUNDER_EMAIL, FOUNDER_NAME, FOUNDER_UID_SEED } from '../firebase';
import { BookText, ElectedLeader, Law, LeaderTest, UserPublic, VideoEntry } from '../types/akrmna';

const BASE_PREFIX = (import.meta.env.BASE_URL || '/').replace(/\/$/, '');
export const ASSET_HERO_BANNER = `${BASE_PREFIX}/src/assets/images/hero_sanctuary_hall_1796371306887.jpg`;
export const ASSET_THUMB_SCRIPTURE = `${BASE_PREFIX}/src/assets/images/video_thumb_scripture_1796371307227.jpg`;
export const ASSET_THUMB_ASSEMBLY = `${BASE_PREFIX}/src/assets/images/video_thumb_assembly_1796371307998.jpg`;
export const ASSET_EMBLEM_SEAL = `${BASE_PREFIX}/src/assets/images/emblem_seal_ornament_1796371307295.jpg`;

export function makeId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export async function seedFoundingConstitutionIfEmpty(founderUid: string): Promise<boolean> {
  const existingLaws = await getDocs(query(collection(db, 'laws'), limit(1)));
  if (!existingLaws.empty) {
    return false;
  }

  const now = new Date().toISOString();
  const leaderId = founderUid || FOUNDER_UID_SEED;

  const founderPublic: UserPublic = {
    uid: leaderId,
    displayName: FOUNDER_NAME,
    bio: 'Founder of Akrmna.org — Holy Constitution Platform. Dedicated to unifying constitutional justice through the Quran, Hadeeth, the Bible, and verified ethical jurisprudence.',
    photoURL: ASSET_EMBLEM_SEAL,
    country: 'Saudi Arabia',
    city: 'Jeddah',
    socialLinks: {
      website: 'https://akrmna.org',
    },
    contactInfo: 'amrelyon@gmail.com',
    role: 'founder',
    aliradaUid: 'ALIRADA-FOUNDER-001',
    isVideoBlocked: false,
    showDraftPublicly: false,
    createdAt: now,
    updatedAt: now,
  };

  const founderLeader: ElectedLeader = {
    uid: leaderId,
    displayName: FOUNDER_NAME,
    title: 'Founder & Senior Constitutional Leader',
    aliradaUid: 'ALIRADA-FOUNDER-001',
    isFounder: true,
    electedAt: now,
  };

  const initialLaws: Law[] = [
    {
      id: 'law_justice_mercy_01',
      authorId: leaderId,
      authorName: FOUNDER_NAME,
      section: 'Foundational Governance',
      subject: 'Equity & Witness Integrity',
      title: 'Article I: Impartial Justice Above Kinship and Status',
      explanation:
        'All constitutional courts, civic councils, and elected leaders must render judgment strictly upon verified testimony and equitable truth, regardless of wealth, lineage, or personal allegiance. Any leader who conceals evidence or favors kin forfeits civic trust.',
      sources: [
        {
          id: 'src_q_4_135',
          type: 'Quran',
          order: 1,
          referenceTitle: 'Surah An-Nisa 4:135',
          exactText:
            'O you who believe! Stand out firmly for justice, as witnesses to Allah, even though it be against yourselves, or your parents, or your kin, be he rich or poor, Allah is a Better Protector to both.',
          description: 'Primary Quranic mandate establishing absolute impartiality in testimony and adjudication.',
          link: 'https://quran.com/4/135',
        },
        {
          id: 'src_b_lev_19_15',
          type: 'Bible',
          order: 2,
          referenceTitle: 'Leviticus 19:15',
          exactText:
            'You shall do no injustice in court. You shall not be partial to the poor or defer to the great, but in righteousness shall you judge your neighbor.',
          description: 'Biblical affirmation prohibiting partiality toward either status or poverty in legal judgment.',
          link: 'https://www.biblegateway.com/passage/?search=Leviticus+19%3A15',
        },
        {
          id: 'src_h_muslim_1827',
          type: 'Hadeeth',
          order: 3,
          referenceTitle: 'Sahih Muslim 1827',
          exactText:
            'Verily, the just will be seated upon pulpits of light before Allah, those who are fair in their judgment, their families, and all that is placed under their authority.',
          description: 'Prophetic tradition elevating equitable governance as a sacred public trust.',
          link: 'https://sunnah.com/muslim:1827',
        },
      ],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'law_trust_stewardship_02',
      authorId: leaderId,
      authorName: FOUNDER_NAME,
      section: 'Public Stewardship',
      subject: 'Trusts & Civic Accountability',
      title: 'Article II: Restoration of Trusts and Consultation',
      explanation:
        'Public office, communal treasury, and delegated authority are sacred trusts (Amanah). Elected leaders must render transparent accounts of stewardship and deliberate in open consultation with certified scholars and citizens.',
      sources: [
        {
          id: 'src_q_4_58',
          type: 'Quran',
          order: 1,
          referenceTitle: 'Surah An-Nisa 4:58',
          exactText:
            'Indeed, Allah commands you to render trusts to whom they are due and when you judge between people to judge with justice.',
          description: 'Foundational verse binding governance directly to fidelity in trusts.',
          link: 'https://quran.com/4/58',
        },
        {
          id: 'src_b_luke_16_10',
          type: 'Bible',
          order: 2,
          referenceTitle: 'Luke 16:10',
          exactText:
            'One who is faithful in a very little is also faithful in much, and one who is dishonest in a very little is also dishonest in much.',
          description: 'Scriptural standard for uncompromised integrity in small and great public duties.',
        },
      ],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'law_dignity_covenant_03',
      authorId: leaderId,
      authorName: FOUNDER_NAME,
      section: 'Human Dignity',
      subject: 'Sanctity of Life & Peace',
      title: 'Article III: Preservation of Life, Honor, and Peaceful Covenant',
      explanation:
        'Every peaceful human life is inviolable. Coercion in conscience is prohibited, and civic disputes must prioritize reconciliation, restitution, and preservation of family and community honor.',
      sources: [
        {
          id: 'src_q_5_32',
          type: 'Quran',
          order: 1,
          referenceTitle: 'Surah Al-Ma’idah 5:32',
          exactText:
            'Whoever saves a life, it is as though he had saved all mankind.',
          description: 'Universal Quranic principle enshrining the sanctity of every innocent life.',
          link: 'https://quran.com/5/32',
        },
        {
          id: 'src_h_bukhari_10',
          type: 'Hadeeth',
          order: 2,
          referenceTitle: 'Sahih al-Bukhari 10',
          exactText:
            'The true believer is one from whose tongue and hand people are safe.',
          description: 'Prophetic definition of civic peace and non-harm in speech and action.',
        },
        {
          id: 'src_b_matthew_5_9',
          type: 'Bible',
          order: 3,
          referenceTitle: 'Matthew 5:9',
          exactText: 'Blessed are the peacemakers, for they shall be called sons of God.',
          description: 'Gospel mandate prioritizing active peacemaking in society.',
        },
        {
          id: 'src_opt_medina_charter',
          type: 'Optional',
          order: 4,
          referenceTitle: 'Charter of Medina (Historical Open Source)',
          exactText:
            'The distinct communities constitute one civic body in mutual defense, religious freedom, and shared justice.',
          description: 'Historical pluralistic constitutional precedent.',
        },
      ],
      createdAt: now,
      updatedAt: now,
    },
  ];

  const initialBookTexts: BookText[] = [
    {
      id: 'book_quran_4_135',
      leaderId,
      leaderName: FOUNDER_NAME,
      bookName: 'Quran',
      bookSection: 'Surah An-Nisa (The Women)',
      subsection: 'Verses 135 — Witnessing with Equity',
      order: 1,
      holyText:
        'O you who believe! Stand out firmly for justice, as witnesses to Allah, even though it be against yourselves, or your parents, or your kin, be he rich or poor, Allah is a Better Protector to both.',
      commentary: 'Anchored to Article I of the Foundational Governance section.',
      sourceLink: 'https://quran.com/4/135',
      attachedLawIds: ['law_justice_mercy_01'],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'book_hadeeth_muslim_1827',
      leaderId,
      leaderName: FOUNDER_NAME,
      bookName: 'Hadeeth',
      bookSection: 'Book of Leadership (Kitab al-Imarah)',
      subsection: 'Pulpits of Light for Just Rulers',
      order: 2,
      holyText:
        'Verily, the just will be seated upon pulpits of light before Allah, those who are fair in their judgment, their families, and all that is placed under their authority.',
      commentary: 'Defines accountability of elected constitutional leaders.',
      sourceLink: 'https://sunnah.com/muslim:1827',
      attachedLawIds: ['law_justice_mercy_01', 'law_trust_stewardship_02'],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'book_bible_lev_19_15',
      leaderId,
      leaderName: FOUNDER_NAME,
      bookName: 'Bible',
      bookSection: 'Leviticus Chapter 19',
      subsection: 'Verse 15 — Impartial Courts',
      order: 3,
      holyText:
        'You shall do no injustice in court. You shall not be partial to the poor or defer to the great, but in righteousness shall you judge your neighbor.',
      commentary: 'Corroborating scriptural foundation for Article I.',
      sourceLink: 'https://www.biblegateway.com/passage/?search=Leviticus+19%3A15',
      attachedLawIds: ['law_justice_mercy_01'],
      createdAt: now,
      updatedAt: now,
    },
  ];

  const initialVideo: VideoEntry = {
    id: 'video_founder_inaugural_01',
    lawId: 'law_justice_mercy_01',
    lawTitle: 'Article I: Impartial Justice Above Kinship and Status',
    section: 'Foundational Governance',
    subject: 'Equity & Witness Integrity',
    uploaderId: leaderId,
    uploaderName: FOUNDER_NAME,
    uploaderPhoto: ASSET_EMBLEM_SEAL,
    uploaderRole: 'founder',
    country: 'Saudi Arabia',
    city: 'Jeddah',
    title: 'Founding Address: Why Impartial Justice Anchor Every Law on Akrmna',
    videoUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    thumbnailUrl: ASSET_THUMB_SCRIPTURE,
    description:
      'Introductory constitutional commentary by the Founder explaining how Quran 4:135, Leviticus 19:15, and Sahih Muslim 1827 converge into Article I.',
    isLeaderVideo: true,
    isCheckedByLeader: true,
    isHidden: false,
    createdAt: now,
    updatedAt: now,
  };

  const initialTest: LeaderTest = {
    id: 'test_founder_level_1',
    leaderId,
    leaderName: FOUNDER_NAME,
    aliradaUid: 'ALIRADA-FOUNDER-001',
    title: 'Higher Law Certification — Level I: Foundations of Constitutional Justice',
    description:
      'Qualifying examination covering foundational scriptural jurisprudence (Quran, Hadeeth, Bible) and civic stewardship. Passing grants an official Akrmna Graduate Certificate required for leadership candidacy.',
    levelOrSection: 'Foundational Governance',
    price: 0,
    currency: 'USD',
    passingPercentage: 70,
    sections: [
      {
        id: 'sec_1',
        title: 'Section 1: Impartial Justice & Testimony',
        questions: [
          {
            id: 'q1',
            prompt: 'Under Article I, whose favor may legitimately influence a constitutional judge?',
            options: [
              'Wealthy donors to the community treasury',
              'Close family members and parents',
              'None — judgment must stand strictly on verified equity and truth',
              'Only elected officials',
            ],
            correctIndex: 2,
            timeSeconds: 45,
            points: 10,
          },
          {
            id: 'q2',
            prompt: 'Which three primary sacred sources form the core of Akrmna constitutional law?',
            options: [
              'Quran, Hadeeth, and Bible (with optional open sources)',
              'Only local municipal statutes',
              'Private party charters',
              'Unverified oral rumors',
            ],
            correctIndex: 0,
            timeSeconds: 45,
            points: 10,
          },
        ],
      },
      {
        id: 'sec_2',
        title: 'Section 2: Stewardship & Human Dignity',
        questions: [
          {
            id: 'q3',
            prompt: 'How does Article II define public office and civic treasury?',
            options: [
              'As personal property of the officeholder',
              'As a sacred trust (Amanah) requiring transparent consultation',
              'As an unmonitored privilege',
              'As exempt from citizen review',
            ],
            correctIndex: 1,
            timeSeconds: 45,
            points: 10,
          },
        ],
      },
    ],
    createdAt: now,
    updatedAt: now,
  };

  await setDoc(doc(db, 'users_public', leaderId), founderPublic, { merge: true });
  await setDoc(doc(db, 'elected_leaders', leaderId), founderLeader, { merge: true });

  for (const law of initialLaws) {
    await setDoc(doc(db, 'laws', law.id), law);
  }
  for (const bt of initialBookTexts) {
    await setDoc(doc(db, 'book_texts', bt.id), bt);
  }
  await setDoc(doc(db, 'videos', initialVideo.id), initialVideo);
  await setDoc(doc(db, 'tests', initialTest.id), initialTest);

  // Initial vote by founder so Article I immediately demonstrates Higher Law status
  await setDoc(doc(db, 'law_votes', `law_justice_mercy_01_${leaderId}`), {
    lawId: 'law_justice_mercy_01',
    userId: leaderId,
    choice: 'agree',
    country: 'Saudi Arabia',
    city: 'Jeddah',
    updatedAt: now,
  });

  // Also ensure Founder private email record is stored privately
  await setDoc(
    doc(db, 'users_private', leaderId),
    {
      uid: leaderId,
      email: FOUNDER_EMAIL,
      phone: '',
      updatedAt: now,
    },
    { merge: true }
  );

  return true;
}
