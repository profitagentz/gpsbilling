"use client";

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Save } from 'lucide-react';
import styles from './new-student.module.css';
import PageHeader from '@/components/ui/PageHeader';
import Button from '@/components/ui/Button';
import SiblingPicker, { SiblingOption } from '@/components/SiblingPicker';
import PhotoField from '@/components/PhotoField';
import { useToast } from '@/components/Toast';

export default function NewStudentPage() {
  const router = useRouter();
  const toast = useToast();

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [photo, setPhoto] = useState<File | null>(null);
  const [selectedSiblings, setSelectedSiblings] = useState<SiblingOption[]>([]);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    const data = Object.fromEntries(new FormData(e.currentTarget).entries());
    const payload = { ...data, siblingIds: selectedSiblings.map((s) => s.id) };

    try {
      const res = await fetch('/api/students', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setError(body.error || 'The student could not be saved.');
        setSubmitting(false);
        return;
      }

      const student = await res.json();

      if (photo) {
        const photoData = new FormData();
        photoData.append('photo', photo);
        const photoRes = await fetch(`/api/students/${student.id}/photo`, {
          method: 'POST',
          body: photoData,
        });
        // The student exists either way — a failed photo is worth a warning,
        // not losing the record the user just typed in.
        if (!photoRes.ok) {
          toast.warning('Student saved', 'The photo could not be uploaded — try again from Edit.');
        }
      }

      toast.success('Student added', student.name);
      // The spinner stays up while the detail page loads.
      router.push(`/dashboard/students/${student.id}`);
      router.refresh();
    } catch (err) {
      console.error(err);
      setError('The student could not be saved. Check your connection and try again.');
      setSubmitting(false);
    }
  };

  return (
    <div className={styles.container}>
      <PageHeader
        title="Add New Student"
        above={
          <Link href="/dashboard/students" className={styles.backLink}>
            <ArrowLeft size={15} /> All students
          </Link>
        }
      />

      <form onSubmit={handleSubmit} className={styles.form}>
        <section className={styles.section}>
          <h3>Basic Details</h3>
          <div className={styles.grid}>
            <Field label="Full Name" name="name" required />
            <Field label="Admission No" name="admissionNo" required />
            <Field label="Roll No" name="rollNo" />
            <Field label="PEN No" name="penNo" />
            <Field label="Email" name="email" type="email" />
            <Field label="Class" name="studentClass" />
            <Field label="Section" name="section" />
          </div>
        </section>

        <section className={styles.section}>
          <h3>Guardian Details</h3>
          <div className={styles.grid}>
            <Field label="Guardian Name" name="guardianName" />
            <Field label="Guardian Phone" name="guardianPhone" type="tel" inputMode="tel" />
            <Field label="Guardian Email" name="guardianEmail" type="email" />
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
              defaultValue="0"
            />
            <div className={styles.field}>
              <label htmlFor="feePeriod">Fee Period</label>
              <select id="feePeriod" name="feePeriod" defaultValue="annual">
                <option value="annual">Annual</option>
                <option value="monthly">Monthly</option>
                <option value="quarterly">Quarterly</option>
                <option value="term">Term</option>
              </select>
            </div>
            <div className={`${styles.field} ${styles.fieldWide}`}>
              <label htmlFor="feeNote">Fee Note</label>
              <textarea id="feeNote" name="feeNote" rows={3} />
            </div>
          </div>
        </section>

        <section className={styles.section}>
          <h3>Siblings</h3>
          <p className={styles.sectionNote}>
            Linked siblings share one pooled fee account. Charges stay recorded
            against each child, but any payment settles the family total.
          </p>
          <SiblingPicker selected={selectedSiblings} onChange={setSelectedSiblings} />
        </section>

        <section className={styles.section}>
          <h3>Photo</h3>
          <PhotoField onChange={setPhoto} />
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
            Save Student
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
