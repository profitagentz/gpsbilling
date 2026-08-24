"use client";

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useParams } from 'next/navigation';
import { ArrowLeft, Save } from 'lucide-react';
import styles from '../../new/new-student.module.css'; // Reuse same styles
import PageHeader from '@/components/ui/PageHeader';
import Button from '@/components/ui/Button';
import SiblingPicker, { SiblingOption } from '@/components/SiblingPicker';
import PhotoField from '@/components/PhotoField';
import { useToast } from '@/components/Toast';

export default function EditStudentPage() {
  const router = useRouter();
  const { id } = useParams<{ id: string }>();
  const toast = useToast();

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [student, setStudent] = useState<any>(null);
  const [photo, setPhoto] = useState<File | null>(null);
  const [selectedSiblings, setSelectedSiblings] = useState<SiblingOption[]>([]);

  useEffect(() => {
    if (!id) return;
    const controller = new AbortController();

    const run = async () => {
      try {
        const res = await fetch(`/api/students/${id}`, { signal: controller.signal });
        if (!res.ok) throw new Error('Request failed');
        const data = await res.json();
        setStudent(data);
        if (Array.isArray(data.siblings)) setSelectedSiblings(data.siblings);
      } catch (err) {
        if (controller.signal.aborted) return;
        console.error(err);
        setError('Could not load this student.');
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };

    run();
    return () => controller.abort();
  }, [id]);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    const data = Object.fromEntries(new FormData(e.currentTarget).entries());
    const payload = { ...data, siblingIds: selectedSiblings.map((s) => s.id) };

    try {
      const res = await fetch(`/api/students/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setError(body.error || 'The changes could not be saved.');
        setSubmitting(false);
        return;
      }

      if (photo) {
        const photoData = new FormData();
        photoData.append('photo', photo);
        const photoRes = await fetch(`/api/students/${id}/photo`, {
          method: 'POST',
          body: photoData,
        });
        if (!photoRes.ok) {
          toast.warning('Changes saved', 'The new photo could not be uploaded.');
        }
      }

      toast.success('Changes saved', String(data.name || ''));
      router.push(`/dashboard/students/${id}`);
      router.refresh();
    } catch (err) {
      console.error(err);
      setError('The changes could not be saved. Check your connection and try again.');
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className={styles.container} aria-busy="true" aria-label="Loading student">
        <div className={`${styles.skeleton} ${styles.skeletonHeader}`} />
        <div className={`${styles.skeleton} ${styles.skeletonSection}`} />
        <div className={`${styles.skeleton} ${styles.skeletonSection}`} />
      </div>
    );
  }

  if (!student) {
    return (
      <div className={styles.container}>
        <div className={styles.errorBanner} role="alert">
          {error || 'Student not found.'}
        </div>
        <div className={styles.actions}>
          <Button variant="primary" onClick={() => router.push('/dashboard/students')}>
            Back to students
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      <PageHeader
        title="Edit Student"
        subtitle={student.name}
        above={
          <Link href={`/dashboard/students/${id}`} className={styles.backLink}>
            <ArrowLeft size={15} /> Back to student
          </Link>
        }
      />

      <form onSubmit={handleSubmit} className={styles.form}>
        <section className={styles.section}>
          <h3>Basic Details</h3>
          <div className={styles.grid}>
            <Field label="Full Name" name="name" required defaultValue={student.name} />
            <Field
              label="Admission No"
              name="admissionNo"
              required
              defaultValue={student.admissionNo}
            />
            <Field label="Roll No" name="rollNo" defaultValue={student.rollNo || ''} />
            <Field label="PEN No" name="penNo" defaultValue={student.penNo || ''} />
            <Field label="Email" name="email" type="email" defaultValue={student.email || ''} />
            <Field label="Class" name="studentClass" defaultValue={student.studentClass || ''} />
            <Field label="Section" name="section" defaultValue={student.section || ''} />
          </div>
        </section>

        <section className={styles.section}>
          <h3>Guardian Details</h3>
          <div className={styles.grid}>
            <Field
              label="Guardian Name"
              name="guardianName"
              defaultValue={student.guardianName || ''}
            />
            <Field
              label="Guardian Phone"
              name="guardianPhone"
              type="tel"
              inputMode="tel"
              defaultValue={student.guardianPhone || ''}
            />
            <Field
              label="Guardian Email"
              name="guardianEmail"
              type="email"
              defaultValue={student.guardianEmail || ''}
            />
          </div>
        </section>

        <section className={styles.section}>
          <h3>Fee Details</h3>
          <div className={styles.grid}>
            <Field
              label="Total Fee"
              name="totalFee"
              type="number"
              step="0.01"
              min="0"
              inputMode="decimal"
              defaultValue={student.totalFee}
            />
            <div className={styles.field}>
              <label htmlFor="feePeriod">Fee Period</label>
              <select id="feePeriod" name="feePeriod" defaultValue={student.feePeriod || 'annual'}>
                <option value="annual">Annual</option>
                <option value="monthly">Monthly</option>
                <option value="quarterly">Quarterly</option>
                <option value="term">Term</option>
              </select>
            </div>
            <div className={`${styles.field} ${styles.fieldWide}`}>
              <label htmlFor="feeNote">Fee Note</label>
              <textarea id="feeNote" name="feeNote" rows={3} defaultValue={student.feeNote || ''} />
            </div>
          </div>
        </section>

        <section className={styles.section}>
          <h3>Siblings</h3>
          <p className={styles.sectionNote}>
            Linked siblings share one pooled fee account. Charges stay recorded
            against each child, but any payment settles the family total.
          </p>
          <SiblingPicker
            selected={selectedSiblings}
            onChange={setSelectedSiblings}
            excludeId={id}
          />
        </section>

        <section className={styles.section}>
          <h3>Photo</h3>
          <PhotoField onChange={setPhoto} currentUrl={student.photoUrl} />
        </section>

        {error && (
          <div className={styles.errorBanner} role="alert">
            {error}
          </div>
        )}

        <div className={styles.actions}>
          <Button variant="secondary" onClick={() => router.back()} disabled={submitting}>
            Cancel
          </Button>
          <Button
            type="submit"
            variant="primary"
            icon={<Save size={16} />}
            loading={submitting}
            loadingText="Saving…"
          >
            Update Student
          </Button>
        </div>
      </form>
    </div>
  );
}

function Field({
  label,
  name,
  required,
  ...rest
}: {
  label: string;
  name: string;
  required?: boolean;
} & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div className={styles.field}>
      <label htmlFor={name}>
        {label}
        {required && <span className={styles.required}> *</span>}
      </label>
      <input id={name} name={name} required={required} {...rest} />
    </div>
  );
}
