import bcrypt from 'bcryptjs';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { attachCorsHeaders, enforceCors } from '@/lib/cors';
import { encryptField } from '@/lib/crypto';
import { getAdminEmailSet } from '@/lib/env';
import { prisma } from '@/lib/prisma';
import { applyRateLimitHeaders, checkRateLimit, rateLimitErrorResponse } from '@/lib/rate-limit';

const registerSchema = z.object({
  name: z.string().min(2, 'Full name is required').max(100),
  email: z.string().email('Enter a valid email address'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(100),
  phone: z.string().min(8, 'Valid phone or WhatsApp number is required').max(20),
  address: z.string().min(5, 'Address is required').max(250),
  guardianName: z.string().max(100).optional(),
  targetProgram: z.enum([
    '11th-12th-Commerce',
    '11th-12th-Arts',
    'BBA',
    'BE',
    'CA',
    'Commerce',
    'Accounts',
    'IP-CS',
    'English',
  ]),
  preferredMode: z.enum(['OFFLINE', 'ONLINE', 'BOTH']),
});

export async function POST(req: NextRequest) {
  const corsBlock = enforceCors(req);
  if (corsBlock) return corsBlock;

  const limit = checkRateLimit(req, {
    bucket: 'register',
    maxRequests: 10,
    windowMs: 60_000,
  });
  if (!limit.allowed) return rateLimitErrorResponse(limit);

  try {
    const body = await req.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return applyRateLimitHeaders(
        attachCorsHeaders(
          req,
          NextResponse.json(
            {
              error: parsed.error.issues[0]?.message ?? 'Invalid registration data',
            },
            { status: 400 }
          )
        ),
        limit
      );
    }

    const data = parsed.data;
    const normalizedEmail = data.email.trim().toLowerCase();
    const adminEmails = getAdminEmailSet();
    const isAdminEmail = adminEmails.has(normalizedEmail);

    if (isAdminEmail) {
      return applyRateLimitHeaders(
        attachCorsHeaders(
          req,
          NextResponse.json(
            {
              error:
                'Admin accounts cannot be created via public registration. Please use OAuth.',
            },
            { status: 403 }
          )
        ),
        limit
      );
    }

    const existing = await prisma.user.findUnique({
      where: { email: normalizedEmail },
    });
    if (existing) {
      return applyRateLimitHeaders(
        attachCorsHeaders(
          req,
          NextResponse.json(
            { error: 'An account with this email already exists. Please sign in.' },
            { status: 409 }
          )
        ),
        limit
      );
    }

    const passwordHash = await bcrypt.hash(data.password, 12);
    // Proceed strictly with default STUDENT role on public registration
    const role = 'STUDENT';

    const createdUser = await prisma.user.create({
      data: {
        name: data.name.trim(),
        email: normalizedEmail,
        passwordHash,
        role,
        registrationCompleted: true,
        studentProfile: {
          create: {
            phoneEncrypted: encryptField(data.phone),
            addressEncrypted: encryptField(data.address),
            guardianNameEncrypted: data.guardianName?.trim()
              ? encryptField(data.guardianName)
              : null,
            targetProgram: data.targetProgram,
            preferredMode: data.preferredMode,
          },
        },
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
      },
    });

    // Create a PENDING enrollment request for their target course (requires admin approval)
    const matchingCourse = await prisma.course.findFirst({
      where: {
        published: true,
        OR: [
          { slug: data.targetProgram.toLowerCase() },
          { title: { contains: data.targetProgram } },
        ],
      },
    });

    if (matchingCourse) {
      await prisma.enrollment.create({
        data: {
          userId: createdUser.id,
          courseId: matchingCourse.id,
          status: 'PENDING',
        },
      });
    }

    return applyRateLimitHeaders(
      attachCorsHeaders(
        req,
        NextResponse.json(
          {
            message: 'Student account and encrypted profile created successfully.',
            user: createdUser,
          },
          { status: 201 }
        )
      ),
      limit
    );
  } catch (err) {
    console.error('Registration error:', err);
    return applyRateLimitHeaders(
      attachCorsHeaders(
        req,
        NextResponse.json(
          { error: 'Unable to complete registration right now.' },
          { status: 500 }
        )
      ),
      limit
    );
  }
}
