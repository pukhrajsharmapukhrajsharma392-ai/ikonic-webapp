import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';
import { encryptField } from '../src/lib/crypto';
import { buildCanonicalWatchUrl } from '../src/lib/youtube';

const prisma = new PrismaClient();

const COURSES_SEED = [
  {
    slug: '11th-12th-commerce',
    title: '11th & 12th Commerce',
    category: '11th & 12th School',
    tag: 'Offline & Online',
    description:
      'Complete Class 11 & 12 Commerce coaching covering Accounts, Business Studies, and Economics with interactive concept clarity and online classes.',
    imageUrl:
      'https://images.unsplash.com/photo-1554224155-6726b3ff858f?w=800&auto=format&fit=crop&q=80',
    sortOrder: 1,
    modules: [
      {
        title: 'Class 11th & 12th Commerce Core',
        description: 'Structured classroom and online modules for Accountancy, Business Studies, and Economics.',
        lessons: [
          {
            title: 'Accounting Principles & Class 11 Foundations',
            summary: 'Building rock-solid clarity in basic accounting rules and financial records.',
            durationLabel: 'Video Lesson 1',
            videoId: 'aqz-KE-bpKQ',
          },
          {
            title: 'Company Accounts & Board Exam Strategy',
            summary: 'Step-by-step Class 12 problem-solving and presentation techniques.',
            durationLabel: 'Video Lesson 2',
            videoId: 'M7lc1UVf-VE',
          },
        ],
      },
    ],
  },
  {
    slug: '11th-12th-arts',
    title: '11th & 12th Arts',
    category: '11th & 12th School',
    tag: 'Offline & Online',
    description:
      'Dedicated Class 11 & 12 Arts coaching focused on strong subject fundamentals, regular guidance, and board preparation in offline and online classes.',
    imageUrl:
      'https://images.unsplash.com/photo-1456513080510-7bf3a84b82f8?w=800&auto=format&fit=crop&q=80',
    sortOrder: 2,
    modules: [
      {
        title: 'Class 11th & 12th Humanities & Arts Foundations',
        description: 'Interactive concept clarity, structured notes, and regular answer-writing guidance.',
        lessons: [
          {
            title: 'Subject Concept Clarity & Analytical Reading',
            summary: 'Effective frameworks for organizing humanities topics clearly.',
            durationLabel: 'Video Lesson 1',
            videoId: 'M7lc1UVf-VE',
          },
          {
            title: 'Structured Answer Writing for Board Exams',
            summary: 'Improving clarity, structure, and confidence in written answers.',
            durationLabel: 'Video Lesson 2',
            videoId: 'aqz-KE-bpKQ',
          },
        ],
      },
    ],
  },
  {
    slug: 'bba',
    title: 'BBA Coaching & Support',
    category: 'Higher Education',
    tag: 'Higher Education',
    description:
      'Structured academic guidance for Bachelor of Business Administration students, focusing on core business concepts and exam clarity.',
    imageUrl:
      'https://images.unsplash.com/photo-1523240795612-9a054b0db644?w=800&auto=format&fit=crop&q=80',
    sortOrder: 1,
    modules: [
      {
        title: 'Principles of Management & Business',
        description: 'Foundational concepts and interactive case analysis for BBA learners.',
        lessons: [
          {
            title: 'Introduction to Management Foundations',
            summary: 'Core functions of management, planning, organizing, and leadership clarity.',
            durationLabel: 'Video Lesson 1',
            videoId: 'aqz-KE-bpKQ',
          },
          {
            title: 'Business Environment & Decision Frameworks',
            summary: 'Understanding external factors and business strategy models.',
            durationLabel: 'Video Lesson 2',
            videoId: 'M7lc1UVf-VE',
          },
        ],
      },
    ],
  },
  {
    slug: 'be',
    title: 'BE Academic Coaching',
    category: 'Higher Education',
    tag: 'Higher Education',
    description:
      'Supportive coaching for Bachelor of Engineering coursework with emphasis on conceptual understanding and regular guidance.',
    imageUrl:
      'https://images.unsplash.com/photo-1517245386807-bb43f82c33c4?w=800&auto=format&fit=crop&q=80',
    sortOrder: 2,
    modules: [
      {
        title: 'Engineering Concept Clarity',
        description: 'Step-by-step problem solving and conceptual breakdowns.',
        lessons: [
          {
            title: 'Analytical Thinking & Core Engineering Methods',
            summary: 'Approach engineering problems systematically for stronger semester performance.',
            durationLabel: 'Video Lesson 1',
            videoId: 'M7lc1UVf-VE',
          },
        ],
      },
    ],
  },
  {
    slug: 'ca',
    title: 'CA Preparation Support',
    category: 'Higher Education',
    tag: 'Professional Track',
    description:
      'Dedicated academic mentoring for Chartered Accountancy students covering commerce principles, accounts, and disciplined study habits.',
    imageUrl:
      'https://images.unsplash.com/photo-1454165804606-c3d57bc86b40?w=800&auto=format&fit=crop&q=80',
    sortOrder: 3,
    modules: [
      {
        title: 'CA Foundation Accounting Principles',
        description: 'Strong conceptual grounding in financial accounting standards.',
        lessons: [
          {
            title: 'Accounting Concepts & Double Entry Clarity',
            summary: 'Mastering core ledger principles and trial balance accuracy.',
            durationLabel: 'Video Lesson 1',
            videoId: 'aqz-KE-bpKQ',
          },
        ],
      },
    ],
  },
  {
    slug: 'commerce',
    title: 'Commerce',
    category: 'Core Subjects',
    tag: 'Core Subject',
    description:
      'Interactive classroom lessons that make commerce concepts clear, practical, and easy to apply in examinations.',
    imageUrl:
      'https://images.unsplash.com/photo-1434030216411-0b793f4b4173?w=800&auto=format&fit=crop&q=80',
    sortOrder: 4,
    modules: [
      {
        title: 'Business Studies & Commerce Core',
        description: 'Clear conceptual lessons on trade, organizations, and business operations.',
        lessons: [
          {
            title: 'Forms of Business Organization',
            summary: 'Comparing sole proprietorship, partnership, and corporate structures.',
            durationLabel: 'Video Lesson 1',
            videoId: 'M7lc1UVf-VE',
          },
        ],
      },
    ],
  },
  {
    slug: 'accounts',
    title: 'Accounts',
    category: 'Core Subjects',
    tag: 'Core Subject',
    description:
      'Step-by-step practice and personal attention to help students master accounting fundamentals with confidence and accuracy.',
    imageUrl:
      'https://images.unsplash.com/photo-1554224155-6726b3ff858f?w=800&auto=format&fit=crop&q=80',
    sortOrder: 5,
    modules: [
      {
        title: 'Financial Statements & Journal Accuracy',
        description: 'Practical exercises and clear worked examples for Accounts.',
        lessons: [
          {
            title: 'Journal Entries, Ledgers & Final Accounts',
            summary: 'Complete walkthrough of preparing trading, P&L, and balance sheets.',
            durationLabel: 'Video Lesson 1',
            videoId: 'aqz-KE-bpKQ',
          },
        ],
      },
    ],
  },
  {
    slug: 'english',
    title: 'English',
    category: 'Language',
    tag: 'Subject Coaching',
    description:
      'Supportive English coaching led by Neha Ma’am, focused on clarity in grammar, reading comprehension, and written expression.',
    imageUrl:
      'https://images.unsplash.com/photo-1456513080510-7bf3a84b82f8?w=800&auto=format&fit=crop&q=80',
    sortOrder: 6,
    modules: [
      {
        title: 'Grammar, Writing & Communication Clarity',
        description: 'Guided lessons led by Neha Ma’am for reading and written expression.',
        lessons: [
          {
            title: 'Sentence Structure & Effective Writing',
            summary: 'Building clear, accurate English grammar and academic writing style.',
            durationLabel: 'Video Lesson 1',
            videoId: 'M7lc1UVf-VE',
          },
        ],
      },
    ],
  },
  {
    slug: 'ip-cs',
    title: 'IP & CS (Informatics Practices & Computer Science)',
    category: 'Core Subjects',
    tag: 'Offline & Online',
    description:
      'Dedicated IP & CS coaching led by Praveen Sir, focused on practical problem-solving, programming concepts, and exam clarity.',
    imageUrl:
      'https://images.unsplash.com/photo-1517245386807-bb43f82c33c4?w=800&auto=format&fit=crop&q=80',
    sortOrder: 7,
    modules: [
      {
        title: 'Informatics Practices & Computer Science Core',
        description: 'Practical lessons led by Praveen Sir covering IP & CS fundamentals.',
        lessons: [
          {
            title: 'Core Concepts & Practical Problem Solving (IP & CS)',
            summary: 'Interactive lesson on foundational IP & CS logic and structure.',
            durationLabel: 'Video Lesson 1',
            videoId: 'aqz-KE-bpKQ',
          },
        ],
      },
    ],
  },
];

function getRequiredAdminSeedPassword(): string {
  const isProd = process.env.NODE_ENV === 'production' || process.env.VERCEL === '1';
  const password = process.env.SEED_ADMIN_PASSWORD?.trim();

  if (!password) {
    throw new Error(
      isProd
        ? 'FATAL: SEED_ADMIN_PASSWORD is missing in production environment. Aborting seed.'
        : 'FATAL: SEED_ADMIN_PASSWORD must be set in your environment. Hardcoded fallback passwords are disabled.'
    );
  }

  if (password.length < 12) {
    throw new Error('FATAL: SEED_ADMIN_PASSWORD must be at least 12 characters long.');
  }

  return password;
}

async function main() {
  const isProd = process.env.NODE_ENV === 'production' || process.env.VERCEL === '1';
  console.log('Seeding Ikonic Education database...');

  const adminPassword = getRequiredAdminSeedPassword();
  const adminPasswordHash = await bcrypt.hash(adminPassword, 12);
  const adminUser = await prisma.user.upsert({
    where: { email: 'rohit@ikoniceducation.in' },
    update: {
      name: 'Rohit Sir',
      role: 'ADMIN',
      registrationCompleted: true,
      isActive: true,
    },
    create: {
      email: 'rohit@ikoniceducation.in',
      name: 'Rohit Sir',
      role: 'ADMIN',
      registrationCompleted: true,
      isActive: true,
      tokenVersion: 1,
      passwordHash: adminPasswordHash,
    },
  });

  let demoStudentId: string | null = null;
  const studentPassword = process.env.SEED_STUDENT_PASSWORD?.trim();
  if (!isProd && studentPassword) {
    if (studentPassword.length < 10) {
      throw new Error('SEED_STUDENT_PASSWORD must be at least 10 characters long.');
    }
    const studentPasswordHash = await bcrypt.hash(studentPassword, 12);
    const demoStudent = await prisma.user.upsert({
      where: { email: 'student@ikoniceducation.in' },
      update: {},
      create: {
        email: 'student@ikoniceducation.in',
        name: 'Aarav Sharma',
        role: 'STUDENT',
        registrationCompleted: true,
        isActive: true,
        tokenVersion: 1,
        passwordHash: studentPasswordHash,
        studentProfile: {
          create: {
            studentCode: 'IKE-STU-DEMO01',
            phoneEncrypted: encryptField('+91 98290 00000'),
            phoneLast4: '0000',
            addressEncrypted: encryptField('JNV Colony, Bikaner - 334001, Rajasthan'),
            guardianNameEncrypted: encryptField('Rajesh Sharma'),
            targetProgram: 'BBA',
            preferredMode: 'BOTH',
          },
        },
      },
    });
    demoStudentId = demoStudent.id;
  }

  for (const courseData of COURSES_SEED) {
    const existingCourse = await prisma.course.findUnique({
      where: { slug: courseData.slug },
    });

    const course = existingCourse
      ? existingCourse
      : await prisma.course.create({
          data: {
            slug: courseData.slug,
            title: courseData.title,
            category: courseData.category,
            tag: courseData.tag,
            description: courseData.description,
            imageUrl: courseData.imageUrl,
            sortOrder: courseData.sortOrder,
            published: true,
          },
        });

    if (!existingCourse) {
      for (let mIdx = 0; mIdx < courseData.modules.length; mIdx++) {
        const mod = courseData.modules[mIdx];
        const createdModule = await prisma.module.create({
          data: {
            courseId: course.id,
            title: mod.title,
            description: mod.description,
            sortOrder: mIdx + 1,
          },
        });

        for (let lIdx = 0; lIdx < mod.lessons.length; lIdx++) {
          const les = mod.lessons[lIdx];
          await prisma.lesson.create({
            data: {
              moduleId: createdModule.id,
              title: les.title,
              summary: les.summary,
              durationLabel: les.durationLabel,
              sortOrder: lIdx + 1,
              isPublished: true,
              videoLink: {
                create: {
                  unlistedUrlEncrypted: encryptField(buildCanonicalWatchUrl(les.videoId)),
                  visibility: 'UNLISTED',
                  updatedById: adminUser.id,
                },
              },
            },
          });
        }
      }
    }
  }

  // Enroll demo student in BBA & Accounts when seeded in non-production
  if (demoStudentId) {
    const starterCourses = await prisma.course.findMany({
      where: { slug: { in: ['bba', 'accounts'] } },
    });
    for (const c of starterCourses) {
      await prisma.enrollment.upsert({
        where: {
          userId_courseId: {
            userId: demoStudentId,
            courseId: c.id,
          },
        },
        update: {},
        create: {
          userId: demoStudentId,
          courseId: c.id,
          status: 'ACTIVE',
        },
      });
    }
  }

  console.log('Seed completed cleanly.');
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
