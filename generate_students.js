const fs = require('fs');
const path = require('path');

const write = (file, content) => {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, content);
};

const route1 = `import { NextResponse } from 'next/server';
import { db } from "@/db";
import { students, payments, extraCharges } from "@/db/schema";
import { eq, like, or } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { generateId } from "@/lib/utils";

export async function GET(request: Request) {
  try {
    const session = await auth();
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { searchParams } = new URL(request.url);
    const search = searchParams.get('search');

    let allStudents = await db.select().from(students);

    if (search) {
      const lowerSearch = search.toLowerCase();
      allStudents = allStudents.filter(s => 
        (s.name && s.name.toLowerCase().includes(lowerSearch)) || 
        (s.admissionNo && s.admissionNo.toLowerCase().includes(lowerSearch))
      );
    }

    allStudents.sort((a, b) => (a.name || '').localeCompare(b.name || ''));

    const allPayments = await db.select().from(payments);
    const allCharges = await db.select().from(extraCharges);

    const result = allStudents.map(student => {
      const studentPayments = allPayments.filter(p => p.studentId === student.id);
      const studentCharges = allCharges.filter(c => c.studentId === student.id);
      
      const totalPaid = studentPayments.reduce((sum, p) => sum + (p.amount || 0), 0);
      const totalCharges = studentCharges.reduce((sum, c) => sum + (c.amount || 0), 0);
      const balance = (student.totalFee || 0) + totalCharges - totalPaid;
      
      return {
        ...student,
        totalPaid,
        totalCharges,
        balance
      };
    });

    return NextResponse.json(result);
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const session = await auth();
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const body = await request.json();
    const { name, admissionNo, totalFee } = body;

    if (!name || !admissionNo) {
      return NextResponse.json({ error: "Name and admission number are required" }, { status: 400 });
    }

    const id = generateId();
    const now = new Date();

    const [newStudent] = await db.insert(students).values({
      ...body,
      id,
      totalFee: totalFee ? parseFloat(totalFee) : 0,
      createdAt: now,
      updatedAt: now,
    }).returning();

    return NextResponse.json(newStudent);
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
`;

const route2 = `import { NextResponse } from 'next/server';
import { db } from "@/db";
import { students, payments, extraCharges, siblings } from "@/db/schema";
import { eq, or, desc } from "drizzle-orm";
import { auth } from "@/lib/auth";

export async function GET(request: Request, ctx: any) {
  try {
    const session = await auth();
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { id } = await ctx.params;

    const [student] = await db.select().from(students).where(eq(students.id, id));
    if (!student) return NextResponse.json({ error: "Not found" }, { status: 404 });

    const studentPayments = await db.select().from(payments).where(eq(payments.studentId, id)).orderBy(desc(payments.paymentDate));
    const studentCharges = await db.select().from(extraCharges).where(eq(extraCharges.studentId, id));

    const totalPaid = studentPayments.reduce((sum, p) => sum + (p.amount || 0), 0);
    const totalCharges = studentCharges.reduce((sum, c) => sum + (c.amount || 0), 0);
    const balance = (student.totalFee || 0) + totalCharges - totalPaid;

    const siblingLinks = await db.select().from(siblings).where(or(eq(siblings.studentId1, id), eq(siblings.studentId2, id)));
    const siblingIds = siblingLinks.map(s => s.studentId1 === id ? s.studentId2 : s.studentId1);
    
    let siblingDetails = [];
    if (siblingIds.length > 0) {
      const allStudents = await db.select().from(students);
      siblingDetails = allStudents.filter(s => siblingIds.includes(s.id));
    }

    return NextResponse.json({
      ...student,
      payments: studentPayments,
      extraCharges: studentCharges,
      balance,
      siblings: siblingDetails
    });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}

export async function PUT(request: Request, ctx: any) {
  try {
    const session = await auth();
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { id } = await ctx.params;
    const body = await request.json();

    const [updated] = await db.update(students).set({
      ...body,
      updatedAt: new Date()
    }).where(eq(students.id, id)).returning();

    return NextResponse.json(updated);
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}

export async function DELETE(request: Request, ctx: any) {
  try {
    const session = await auth();
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { id } = await ctx.params;

    // Delete related records first
    await db.delete(payments).where(eq(payments.studentId, id));
    await db.delete(extraCharges).where(eq(extraCharges.studentId, id));
    await db.delete(siblings).where(or(eq(siblings.studentId1, id), eq(siblings.studentId2, id)));
    
    await db.delete(students).where(eq(students.id, id));

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
`;

const route3 = `import { NextResponse } from 'next/server';
import { db } from "@/db";
import { students } from "@/db/schema";
import { eq } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { writeFile, mkdir } from 'fs/promises';
import path from 'path';

export async function POST(request: Request, ctx: any) {
  try {
    const session = await auth();
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { id } = await ctx.params;
    const formData = await request.formData();
    const file = formData.get('photo') as File;

    if (!file) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    const uploadDir = path.join(process.cwd(), 'public/uploads/students');
    await mkdir(uploadDir, { recursive: true });

    const ext = file.name.split('.').pop();
    const filename = \`\${id}-\${Date.now()}.\${ext}\`;
    const filepath = path.join(uploadDir, filename);

    await writeFile(filepath, buffer);
    const photoUrl = \`/uploads/students/\${filename}\`;

    await db.update(students).set({ photoUrl }).where(eq(students.id, id));

    return NextResponse.json({ url: photoUrl });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
`;

const route4 = `import { NextResponse } from 'next/server';
import { db } from "@/db";
import { students, siblings } from "@/db/schema";
import { eq, or, and } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { generateId } from "@/lib/utils";

export async function GET(request: Request, ctx: any) {
  try {
    const session = await auth();
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { id } = await ctx.params;

    const siblingLinks = await db.select().from(siblings).where(or(eq(siblings.studentId1, id), eq(siblings.studentId2, id)));
    const siblingIds = siblingLinks.map(s => s.studentId1 === id ? s.studentId2 : s.studentId1);
    
    if (siblingIds.length === 0) return NextResponse.json([]);

    const allStudents = await db.select().from(students);
    const siblingDetails = allStudents.filter(s => siblingIds.includes(s.id));

    return NextResponse.json(siblingDetails);
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}

export async function POST(request: Request, ctx: any) {
  try {
    const session = await auth();
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { id } = await ctx.params;
    const body = await request.json();
    const { siblingId } = body;

    if (!siblingId) return NextResponse.json({ error: "Missing siblingId" }, { status: 400 });

    const id1 = id < siblingId ? id : siblingId;
    const id2 = id < siblingId ? siblingId : id;

    const existing = await db.select().from(siblings).where(and(eq(siblings.studentId1, id1), eq(siblings.studentId2, id2)));
    if (existing.length > 0) return NextResponse.json({ error: "Sibling link already exists" }, { status: 400 });

    await db.insert(siblings).values({
      id: generateId(),
      studentId1: id1,
      studentId2: id2,
      createdAt: new Date()
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}

export async function DELETE(request: Request, ctx: any) {
  try {
    const session = await auth();
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { id } = await ctx.params;
    const body = await request.json();
    const { siblingId } = body;

    const id1 = id < siblingId ? id : siblingId;
    const id2 = id < siblingId ? siblingId : id;

    await db.delete(siblings).where(and(eq(siblings.studentId1, id1), eq(siblings.studentId2, id2)));

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
`;

const route5 = `import { NextResponse } from 'next/server';
import { db } from "@/db";
import { payments } from "@/db/schema";
import { auth } from "@/lib/auth";
import { generateId, generateReceiptNo } from "@/lib/utils";

export async function POST(request: Request, ctx: any) {
  try {
    const session = await auth();
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { id } = await ctx.params;
    const body = await request.json();
    const { amount, paymentMode, notes } = body;

    const [payment] = await db.insert(payments).values({
      id: generateId(),
      studentId: id,
      amount: parseFloat(amount),
      paymentMode,
      notes,
      receiptNo: generateReceiptNo(),
      paymentDate: new Date(),
      createdAt: new Date()
    }).returning();

    return NextResponse.json(payment);
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
`;

const route6 = `import { NextResponse } from 'next/server';
import { db } from "@/db";
import { extraCharges } from "@/db/schema";
import { eq } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { generateId } from "@/lib/utils";

export async function GET(request: Request, ctx: any) {
  try {
    const session = await auth();
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { id } = await ctx.params;
    const charges = await db.select().from(extraCharges).where(eq(extraCharges.studentId, id));

    return NextResponse.json(charges);
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}

export async function POST(request: Request, ctx: any) {
  try {
    const session = await auth();
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { id } = await ctx.params;
    const body = await request.json();
    const { description, amount } = body;

    const [charge] = await db.insert(extraCharges).values({
      id: generateId(),
      studentId: id,
      description,
      amount: parseFloat(amount),
      dateAdded: new Date(),
      createdAt: new Date()
    }).returning();

    return NextResponse.json(charge);
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}

export async function DELETE(request: Request, ctx: any) {
  try {
    const session = await auth();
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const body = await request.json();
    const { chargeId } = body;

    await db.delete(extraCharges).where(eq(extraCharges.id, chargeId));

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
`;

const page1 = `"use client";

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import styles from './students.module.css';
import { formatCurrency } from '@/lib/utils';

export default function StudentsPage() {
  const [students, setStudents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const router = useRouter();

  useEffect(() => {
    const fetchStudents = async () => {
      setLoading(true);
      try {
        const res = await fetch(\`/api/students\${search ? \`?search=\${encodeURIComponent(search)}\` : ''}\`);
        if (res.ok) {
          const data = await res.json();
          setStudents(data);
        }
      } catch (error) {
        console.error(error);
      } finally {
        setLoading(false);
      }
    };

    const delay = setTimeout(() => {
      fetchStudents();
    }, 300);

    return () => clearTimeout(delay);
  }, [search]);

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <h1>Students</h1>
        <Link href="/dashboard/students/new" className={styles.addButton}>
          Add Student
        </Link>
      </div>

      <div className={styles.searchBar}>
        <input 
          type="text" 
          placeholder="Search by name or admission no..." 
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className={styles.searchInput}
        />
      </div>

      {loading ? (
        <div className={styles.grid}>
          {[1, 2, 3, 4, 5, 6].map(i => (
            <div key={i} className={styles.skeletonCard}></div>
          ))}
        </div>
      ) : students.length === 0 ? (
        <div className={styles.emptyState}>
          <p>No students found.</p>
        </div>
      ) : (
        <div className={styles.grid}>
          {students.map(student => (
            <div 
              key={student.id} 
              className={styles.card}
              onClick={() => router.push(\`/dashboard/students/\${student.id}\`)}
            >
              <div className={styles.cardHeader}>
                {student.photoUrl ? (
                  <img src={student.photoUrl} alt={student.name} className={styles.photo} />
                ) : (
                  <div className={styles.avatarInitial}>{(student.name || '?')[0].toUpperCase()}</div>
                )}
                <div>
                  <h3>{student.name}</h3>
                  <p className={styles.meta}>Class: {student.studentClass} {student.section}</p>
                </div>
              </div>
              <div className={styles.cardBody}>
                <p><strong>Adm No:</strong> {student.admissionNo}</p>
                <div className={styles.balanceRow}>
                  <span>Balance:</span>
                  <span className={\`\${styles.balance} \${student.balance > 0 ? styles.balanceOverdue : student.balance === 0 ? styles.balancePaid : styles.balancePartial}\`}>
                    {formatCurrency(student.balance)}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
`;

const css1 = `.container {
  padding: 24px;
}

.header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 24px;
}

.header h1 {
  font-size: 24px;
  font-weight: 600;
  color: var(--text-primary);
  margin: 0;
}

.addButton {
  background-color: var(--accent-primary);
  color: white;
  padding: 10px 20px;
  border-radius: var(--radius-sm);
  text-decoration: none;
  font-weight: 500;
  transition: var(--transition);
}

.addButton:hover {
  background-color: var(--accent-secondary);
}

.searchBar {
  margin-bottom: 24px;
}

.searchInput {
  width: 100%;
  max-width: 400px;
  padding: 12px 16px;
  background-color: var(--bg-input);
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  color: var(--text-primary);
  outline: none;
  transition: var(--transition);
}

.searchInput:focus {
  border-color: var(--border-focus);
}

.grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: 24px;
}

.card {
  background-color: var(--bg-card);
  backdrop-filter: blur(10px);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 20px;
  cursor: pointer;
  transition: var(--transition);
}

.card:hover {
  background-color: var(--bg-card-hover);
  transform: translateY(-2px);
  box-shadow: var(--shadow);
}

.cardHeader {
  display: flex;
  align-items: center;
  gap: 16px;
  margin-bottom: 16px;
}

.photo {
  width: 48px;
  height: 48px;
  border-radius: 50%;
  object-fit: cover;
}

.avatarInitial {
  width: 48px;
  height: 48px;
  border-radius: 50%;
  background-color: var(--accent-primary);
  color: white;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 20px;
  font-weight: 600;
}

.cardHeader h3 {
  margin: 0 0 4px 0;
  font-size: 16px;
  color: var(--text-primary);
}

.meta {
  margin: 0;
  font-size: 14px;
  color: var(--text-secondary);
}

.cardBody {
  font-size: 14px;
  color: var(--text-secondary);
}

.cardBody p {
  margin: 0 0 8px 0;
}

.balanceRow {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1px solid var(--border);
}

.balance {
  font-weight: 600;
}

.balancePaid { color: var(--accent-success); }
.balancePartial { color: var(--accent-warning); }
.balanceOverdue { color: var(--accent-danger); }

.emptyState {
  text-align: center;
  padding: 48px;
  background-color: var(--bg-card);
  border-radius: var(--radius);
  color: var(--text-secondary);
}

.skeletonCard {
  height: 140px;
  background: linear-gradient(90deg, var(--bg-card) 0%, var(--bg-card-hover) 50%, var(--bg-card) 100%);
  background-size: 200% 100%;
  animation: shimmer 1.5s infinite;
  border-radius: var(--radius);
  border: 1px solid var(--border);
}

@keyframes shimmer {
  0% { background-position: -200% 0; }
  100% { background-position: 200% 0; }
}
`;

const page2 = `"use client";

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import styles from './new-student.module.css';

export default function NewStudentPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [photo, setPhoto] = useState<File | null>(null);
  
  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    
    const formData = new FormData(e.currentTarget);
    const data = Object.fromEntries(formData.entries());
    
    try {
      const res = await fetch('/api/students', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      });
      
      if (res.ok) {
        const student = await res.json();
        
        if (photo) {
          const photoData = new FormData();
          photoData.append('photo', photo);
          await fetch(\`/api/students/\${student.id}/photo\`, {
            method: 'POST',
            body: photoData
          });
        }
        
        router.push(\`/dashboard/students/\${student.id}\`);
      }
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={styles.container}>
      <h1 className={styles.title}>Add New Student</h1>
      
      <form onSubmit={handleSubmit} className={styles.form}>
        <div className={styles.section}>
          <h3>Basic Details</h3>
          <div className={styles.grid}>
            <div className={styles.field}>
              <label>Full Name *</label>
              <input type="text" name="name" required />
            </div>
            <div className={styles.field}>
              <label>Admission No *</label>
              <input type="text" name="admissionNo" required />
            </div>
            <div className={styles.field}>
              <label>Roll No</label>
              <input type="text" name="rollNo" />
            </div>
            <div className={styles.field}>
              <label>PEN No</label>
              <input type="text" name="penNo" />
            </div>
            <div className={styles.field}>
              <label>Email</label>
              <input type="email" name="email" />
            </div>
            <div className={styles.field}>
              <label>Class</label>
              <input type="text" name="studentClass" />
            </div>
            <div className={styles.field}>
              <label>Section</label>
              <input type="text" name="section" />
            </div>
          </div>
        </div>

        <div className={styles.section}>
          <h3>Guardian Details</h3>
          <div className={styles.grid}>
            <div className={styles.field}>
              <label>Guardian Name</label>
              <input type="text" name="guardianName" />
            </div>
            <div className={styles.field}>
              <label>Guardian Phone</label>
              <input type="text" name="guardianPhone" />
            </div>
            <div className={styles.field}>
              <label>Guardian Email</label>
              <input type="email" name="guardianEmail" />
            </div>
          </div>
        </div>

        <div className={styles.section}>
          <h3>Fee Details</h3>
          <div className={styles.grid}>
            <div className={styles.field}>
              <label>Total Fee</label>
              <input type="number" step="0.01" name="totalFee" defaultValue="0" />
            </div>
            <div className={styles.field}>
              <label>Fee Period</label>
              <select name="feePeriod">
                <option value="annual">Annual</option>
                <option value="monthly">Monthly</option>
                <option value="quarterly">Quarterly</option>
                <option value="term">Term</option>
              </select>
            </div>
            <div className={styles.field} style={{ gridColumn: '1 / -1' }}>
              <label>Fee Note</label>
              <textarea name="feeNote" rows={3}></textarea>
            </div>
          </div>
        </div>

        <div className={styles.section}>
          <h3>Photo</h3>
          <div className={styles.field}>
            <input 
              type="file" 
              accept="image/*" 
              onChange={(e) => setPhoto(e.target.files?.[0] || null)}
              className={styles.fileInput}
            />
          </div>
        </div>

        <div className={styles.actions}>
          <button type="button" onClick={() => router.back()} className={styles.cancelBtn}>Cancel</button>
          <button type="submit" disabled={loading} className={styles.submitBtn}>
            {loading ? 'Saving...' : 'Save Student'}
          </button>
        </div>
      </form>
    </div>
  );
}
`;

const css2 = `.container {
  padding: 24px;
  max-width: 800px;
  margin: 0 auto;
}

.title {
  font-size: 24px;
  font-weight: 600;
  color: var(--text-primary);
  margin: 0 0 24px 0;
}

.form {
  background: var(--bg-card);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 32px;
  display: flex;
  flex-direction: column;
  gap: 32px;
}

.section h3 {
  font-size: 16px;
  font-weight: 600;
  color: var(--text-primary);
  margin: 0 0 16px 0;
  padding-bottom: 8px;
  border-bottom: 1px solid var(--border);
}

.grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 16px;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.field label {
  font-size: 13px;
  font-weight: 500;
  color: var(--text-secondary);
}

.field input, .field select, .field textarea {
  background: var(--bg-input);
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  padding: 10px 12px;
  color: var(--text-primary);
  outline: none;
  transition: var(--transition);
}

.field input:focus, .field select:focus, .field textarea:focus {
  border-color: var(--border-focus);
}

.fileInput {
  padding: 10px 0 !important;
  background: transparent !important;
  border: none !important;
}

.actions {
  display: flex;
  justify-content: flex-end;
  gap: 16px;
  margin-top: 16px;
}

.cancelBtn, .submitBtn {
  padding: 10px 20px;
  border-radius: var(--radius-sm);
  font-weight: 500;
  cursor: pointer;
  transition: var(--transition);
}

.cancelBtn {
  background: transparent;
  border: 1px solid var(--border);
  color: var(--text-primary);
}

.cancelBtn:hover {
  background: var(--bg-input);
}

.submitBtn {
  background: var(--accent-primary);
  border: none;
  color: white;
}

.submitBtn:hover:not(:disabled) {
  background: var(--accent-secondary);
}

.submitBtn:disabled {
  opacity: 0.7;
  cursor: not-allowed;
}

@media (max-width: 600px) {
  .grid {
    grid-template-columns: 1fr;
  }
}
`;

const page3 = `"use client";

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import styles from './student-detail.module.css';
import { formatCurrency, formatDateTime } from '@/lib/utils';
import Link from 'next/link';

export default function StudentDetailPage() {
  const { id } = useParams();
  const router = useRouter();
  const [student, setStudent] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [showChargeModal, setShowChargeModal] = useState(false);
  
  const fetchStudent = async () => {
    try {
      const res = await fetch(\`/api/students/\${id}\`);
      if (res.ok) {
        setStudent(await res.json());
      }
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (id) fetchStudent();
  }, [id]);

  const handlePayment = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const data = Object.fromEntries(formData.entries());
    
    await fetch(\`/api/students/\${id}/payments\`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    
    setShowPaymentModal(false);
    fetchStudent();
  };

  const handleCharge = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const data = Object.fromEntries(formData.entries());
    
    await fetch(\`/api/students/\${id}/charges\`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    
    setShowChargeModal(false);
    fetchStudent();
  };

  if (loading) return <div className={styles.loading}>Loading...</div>;
  if (!student) return <div className={styles.loading}>Student not found</div>;

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <button onClick={() => router.push('/dashboard/students')} className={styles.backBtn}>
          &larr; Back
        </button>
      </div>

      <div className={styles.content}>
        <div className={styles.leftCol}>
          <div className={styles.card}>
            <div className={styles.profileHeader}>
              {student.photoUrl ? (
                <img src={student.photoUrl} alt={student.name} className={styles.photoLarge} />
              ) : (
                <div className={styles.avatarLarge}>{(student.name || '?')[0].toUpperCase()}</div>
              )}
              <h2>{student.name}</h2>
              <p>Class {student.studentClass} {student.section}</p>
            </div>
            
            <div className={styles.detailsList}>
              <div className={styles.detailItem}><span>Admission No</span><span>{student.admissionNo}</span></div>
              <div className={styles.detailItem}><span>Roll No</span><span>{student.rollNo || '-'}</span></div>
              <div className={styles.detailItem}><span>PEN No</span><span>{student.penNo || '-'}</span></div>
              <div className={styles.detailItem}><span>Email</span><span>{student.email || '-'}</span></div>
              <div className={styles.detailItem}><span>Guardian</span><span>{student.guardianName || '-'}</span></div>
              <div className={styles.detailItem}><span>Phone</span><span>{student.guardianPhone || '-'}</span></div>
            </div>
          </div>

          <div className={styles.card}>
            <div className={styles.cardHeader}>
              <h3>Siblings</h3>
            </div>
            {student.siblings?.length > 0 ? (
              <div className={styles.siblingList}>
                {student.siblings.map((sib: any) => (
                  <Link key={sib.id} href={\`/dashboard/students/\${sib.id}\`} className={styles.siblingItem}>
                    {sib.name} - Class {sib.studentClass}
                  </Link>
                ))}
              </div>
            ) : (
              <p className={styles.emptyText}>No siblings linked.</p>
            )}
          </div>
        </div>

        <div className={styles.rightCol}>
          <div className={\`\${styles.card} \${styles.feeCard}\`}>
            <h3>Fee Overview</h3>
            <div className={styles.feeGrid}>
              <div className={styles.feeBox}>
                <span>Total Fee</span>
                <strong>{formatCurrency(student.totalFee)}</strong>
              </div>
              <div className={styles.feeBox}>
                <span>Extra Charges</span>
                <strong>{formatCurrency(student.extraCharges?.reduce((a:number,b:any)=>a+b.amount,0) || 0)}</strong>
              </div>
              <div className={styles.feeBox}>
                <span>Total Paid</span>
                <strong className={styles.textSuccess}>{formatCurrency(student.payments?.reduce((a:number,b:any)=>a+b.amount,0) || 0)}</strong>
              </div>
              <div className={styles.feeBox}>
                <span>Balance</span>
                <strong className={student.balance > 0 ? styles.textDanger : styles.textSuccess}>
                  {formatCurrency(student.balance)}
                </strong>
              </div>
            </div>
          </div>

          <div className={styles.card}>
            <div className={styles.cardHeaderFlex}>
              <h3>Payment History</h3>
              <button onClick={() => setShowPaymentModal(true)} className={styles.actionBtn}>Record Payment</button>
            </div>
            
            {student.payments?.length > 0 ? (
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Receipt No</th>
                    <th>Mode</th>
                    <th>Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {student.payments.map((p: any) => (
                    <tr key={p.id}>
                      <td>{formatDateTime(p.paymentDate)}</td>
                      <td>{p.receiptNo}</td>
                      <td>{p.paymentMode}</td>
                      <td>{formatCurrency(p.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p className={styles.emptyText}>No payments recorded.</p>
            )}
          </div>

          <div className={styles.card}>
            <div className={styles.cardHeaderFlex}>
              <h3>Extra Charges</h3>
              <button onClick={() => setShowChargeModal(true)} className={styles.actionBtn}>Add Charge</button>
            </div>
            
            {student.extraCharges?.length > 0 ? (
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Description</th>
                    <th>Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {student.extraCharges.map((c: any) => (
                    <tr key={c.id}>
                      <td>{formatDateTime(c.dateAdded)}</td>
                      <td>{c.description}</td>
                      <td>{formatCurrency(c.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p className={styles.emptyText}>No extra charges.</p>
            )}
          </div>
        </div>
      </div>

      {showPaymentModal && (
        <div className={styles.modalOverlay}>
          <div className={styles.modal}>
            <h3>Record Payment</h3>
            <form onSubmit={handlePayment}>
              <div className={styles.field}>
                <label>Amount</label>
                <input type="number" name="amount" step="0.01" required />
              </div>
              <div className={styles.field}>
                <label>Payment Mode</label>
                <select name="paymentMode" required>
                  <option value="cash">Cash</option>
                  <option value="bank_transfer">Bank Transfer</option>
                  <option value="upi">UPI</option>
                  <option value="card">Card</option>
                </select>
              </div>
              <div className={styles.field}>
                <label>Notes</label>
                <input type="text" name="notes" />
              </div>
              <div className={styles.modalActions}>
                <button type="button" onClick={() => setShowPaymentModal(false)}>Cancel</button>
                <button type="submit" className={styles.submitBtn}>Submit</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showChargeModal && (
        <div className={styles.modalOverlay}>
          <div className={styles.modal}>
            <h3>Add Extra Charge</h3>
            <form onSubmit={handleCharge}>
              <div className={styles.field}>
                <label>Description</label>
                <input type="text" name="description" required />
              </div>
              <div className={styles.field}>
                <label>Amount</label>
                <input type="number" name="amount" step="0.01" required />
              </div>
              <div className={styles.modalActions}>
                <button type="button" onClick={() => setShowChargeModal(false)}>Cancel</button>
                <button type="submit" className={styles.submitBtn}>Submit</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
`;

const css3 = `.container {
  padding: 24px;
}

.header {
  margin-bottom: 24px;
}

.backBtn {
  background: transparent;
  border: none;
  color: var(--text-secondary);
  cursor: pointer;
  font-size: 14px;
  display: flex;
  align-items: center;
  gap: 8px;
}

.backBtn:hover {
  color: var(--text-primary);
}

.content {
  display: grid;
  grid-template-columns: 350px 1fr;
  gap: 24px;
}

.card {
  background: var(--bg-card);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 24px;
  margin-bottom: 24px;
}

.profileHeader {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  margin-bottom: 24px;
  padding-bottom: 24px;
  border-bottom: 1px solid var(--border);
}

.photoLarge {
  width: 120px;
  height: 120px;
  border-radius: 50%;
  object-fit: cover;
  margin-bottom: 16px;
  border: 4px solid var(--bg-input);
}

.avatarLarge {
  width: 120px;
  height: 120px;
  border-radius: 50%;
  background: var(--accent-primary);
  color: white;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 48px;
  font-weight: 600;
  margin-bottom: 16px;
  border: 4px solid var(--bg-input);
}

.profileHeader h2 {
  margin: 0 0 8px 0;
  font-size: 20px;
  color: var(--text-primary);
}

.profileHeader p {
  margin: 0;
  color: var(--text-secondary);
  font-size: 14px;
}

.detailsList {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.detailItem {
  display: flex;
  justify-content: space-between;
  font-size: 14px;
}

.detailItem span:first-child {
  color: var(--text-secondary);
}

.detailItem span:last-child {
  color: var(--text-primary);
  font-weight: 500;
}

.cardHeaderFlex {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
}

.cardHeaderFlex h3 {
  margin: 0;
  font-size: 18px;
  color: var(--text-primary);
}

.actionBtn {
  background: var(--bg-input);
  border: 1px solid var(--border);
  color: var(--text-primary);
  padding: 8px 16px;
  border-radius: var(--radius-sm);
  cursor: pointer;
  font-size: 13px;
  transition: var(--transition);
}

.actionBtn:hover {
  background: var(--bg-card-hover);
  border-color: var(--border-focus);
}

.feeGrid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 16px;
}

.feeBox {
  background: var(--bg-input);
  padding: 16px;
  border-radius: var(--radius-sm);
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.feeBox span {
  font-size: 13px;
  color: var(--text-secondary);
}

.feeBox strong {
  font-size: 20px;
  color: var(--text-primary);
}

.textSuccess { color: var(--accent-success) !important; }
.textDanger { color: var(--accent-danger) !important; }

.table {
  width: 100%;
  border-collapse: collapse;
}

.table th, .table td {
  padding: 12px;
  text-align: left;
  border-bottom: 1px solid var(--border);
  font-size: 14px;
}

.table th {
  color: var(--text-secondary);
  font-weight: 500;
}

.table td {
  color: var(--text-primary);
}

.emptyText {
  color: var(--text-muted);
  font-size: 14px;
  text-align: center;
  padding: 24px 0;
  margin: 0;
}

.modalOverlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.7);
  backdrop-filter: blur(4px);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
}

.modal {
  background: var(--bg-secondary);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 32px;
  width: 100%;
  max-width: 400px;
  box-shadow: var(--shadow-lg);
}

.modal h3 {
  margin: 0 0 24px 0;
  color: var(--text-primary);
}

.field {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-bottom: 16px;
}

.field label {
  font-size: 13px;
  color: var(--text-secondary);
}

.field input, .field select {
  background: var(--bg-input);
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  padding: 10px;
  color: var(--text-primary);
  outline: none;
}

.field input:focus, .field select:focus {
  border-color: var(--border-focus);
}

.modalActions {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  margin-top: 24px;
}

.modalActions button {
  padding: 10px 16px;
  border-radius: var(--radius-sm);
  cursor: pointer;
  font-weight: 500;
}

.modalActions button[type="button"] {
  background: transparent;
  border: 1px solid var(--border);
  color: var(--text-primary);
}

.submitBtn {
  background: var(--accent-primary);
  border: none;
  color: white;
}

.submitBtn:hover {
  background: var(--accent-secondary);
}

.loading {
  display: flex;
  justify-content: center;
  align-items: center;
  height: 50vh;
  color: var(--text-secondary);
}

.siblingList {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.siblingItem {
  display: block;
  padding: 12px;
  background: var(--bg-input);
  border-radius: var(--radius-sm);
  color: var(--text-primary);
  text-decoration: none;
  font-size: 14px;
  border: 1px solid transparent;
  transition: var(--transition);
}

.siblingItem:hover {
  border-color: var(--border-focus);
  background: var(--bg-card-hover);
}

@media (max-width: 900px) {
  .content {
    grid-template-columns: 1fr;
  }
}
`;

write('/Users/adityadagr/Desktop/gps-billing/src/app/api/students/route.ts', route1);
write('/Users/adityadagr/Desktop/gps-billing/src/app/api/students/[id]/route.ts', route2);
write('/Users/adityadagr/Desktop/gps-billing/src/app/api/students/[id]/photo/route.ts', route3);
write('/Users/adityadagr/Desktop/gps-billing/src/app/api/students/[id]/siblings/route.ts', route4);
write('/Users/adityadagr/Desktop/gps-billing/src/app/api/students/[id]/payments/route.ts', route5);
write('/Users/adityadagr/Desktop/gps-billing/src/app/api/students/[id]/charges/route.ts', route6);

write('/Users/adityadagr/Desktop/gps-billing/src/app/dashboard/students/page.tsx', page1);
write('/Users/adityadagr/Desktop/gps-billing/src/app/dashboard/students/students.module.css', css1);
write('/Users/adityadagr/Desktop/gps-billing/src/app/dashboard/students/new/page.tsx', page2);
write('/Users/adityadagr/Desktop/gps-billing/src/app/dashboard/students/new/new-student.module.css', css2);
write('/Users/adityadagr/Desktop/gps-billing/src/app/dashboard/students/[id]/page.tsx', page3);
write('/Users/adityadagr/Desktop/gps-billing/src/app/dashboard/students/[id]/student-detail.module.css', css3);

console.log('All files created successfully.');
