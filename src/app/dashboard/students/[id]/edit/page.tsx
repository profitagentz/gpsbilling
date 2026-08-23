"use client";

import { useState, useEffect } from 'react';
import { useRouter, useParams } from 'next/navigation';
import styles from '../../new/new-student.module.css'; // Reuse same styles

export default function EditStudentPage() {
  const router = useRouter();
  const { id } = useParams();
  
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [student, setStudent] = useState<any>(null);
  
  const [allStudents, setAllStudents] = useState<any[]>([]);
  const [siblingSearch, setSiblingSearch] = useState('');
  const [selectedSiblings, setSelectedSiblings] = useState<any[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);

  useEffect(() => {
    // Fetch all students for sibling dropdown
    fetch('/api/students')
      .then(res => res.json())
      .then(data => {
        if (Array.isArray(data)) setAllStudents(data);
      });
      
    // Fetch this student's data
    fetch(`/api/students/${id}`)
      .then(res => res.json())
      .then(data => {
        setStudent(data);
        if (data.siblings && Array.isArray(data.siblings)) {
          setSelectedSiblings(data.siblings);
        }
        setLoading(false);
      })
      .catch(err => {
        console.error(err);
        setLoading(false);
      });
  }, [id]);
  
  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSubmitting(true);
    
    const formData = new FormData(e.currentTarget);
    const data = Object.fromEntries(formData.entries());
    
    // Add selected siblings
    const payload = {
      ...data,
      siblingIds: selectedSiblings.map(s => s.id)
    };
    
    try {
      const res = await fetch(`/api/students/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      
      if (res.ok) {
        // If a new photo is selected, upload it
        const photoInput = e.currentTarget.querySelector('input[type="file"]') as HTMLInputElement;
        if (photoInput && photoInput.files && photoInput.files[0]) {
          const photoData = new FormData();
          photoData.append('photo', photoInput.files[0]);
          await fetch(`/api/students/${id}/photo`, {
            method: 'POST',
            body: photoData
          });
        }
        
        router.push(`/dashboard/students/${id}`);
        router.refresh();
      }
    } catch (error) {
      console.error(error);
    } finally {
      setSubmitting(false);
    }
  };

  const filteredSiblings = allStudents.filter(s => {
    const query = siblingSearch.toLowerCase();
    const matches =
      s.name?.toLowerCase().includes(query) ||
      s.admissionNo?.toLowerCase().includes(query);
    return (
      s.id !== id && // Exclude self
      matches &&
      !selectedSiblings.find(selected => selected.id === s.id)
    );
  });

  const addSibling = (s: any) => {
    setSelectedSiblings([...selectedSiblings, s]);
    setSiblingSearch('');
    setShowSuggestions(false);
  };

  const removeSibling = (siblingId: string) => {
    setSelectedSiblings(selectedSiblings.filter(s => s.id !== siblingId));
  };

  if (loading) return <div className={styles.container}>Loading...</div>;
  if (!student) return <div className={styles.container}>Student not found</div>;

  return (
    <div className={styles.container}>
      <h1 className={styles.title}>Edit Student</h1>
      
      <form onSubmit={handleSubmit} className={styles.form}>
        <div className={styles.section}>
          <h3>Basic Details</h3>
          <div className={styles.grid}>
            <div className={styles.field}>
              <label>Full Name *</label>
              <input type="text" name="name" required defaultValue={student.name} />
            </div>
            <div className={styles.field}>
              <label>Admission No *</label>
              <input type="text" name="admissionNo" required defaultValue={student.admissionNo} />
            </div>
            <div className={styles.field}>
              <label>Roll No</label>
              <input type="text" name="rollNo" defaultValue={student.rollNo || ''} />
            </div>
            <div className={styles.field}>
              <label>PEN No</label>
              <input type="text" name="penNo" defaultValue={student.penNo || ''} />
            </div>
            <div className={styles.field}>
              <label>Email</label>
              <input type="email" name="email" defaultValue={student.email || ''} />
            </div>
            <div className={styles.field}>
              <label>Class</label>
              <input type="text" name="studentClass" defaultValue={student.studentClass || ''} />
            </div>
            <div className={styles.field}>
              <label>Section</label>
              <input type="text" name="section" defaultValue={student.section || ''} />
            </div>
          </div>
        </div>

        <div className={styles.section}>
          <h3>Guardian Details</h3>
          <div className={styles.grid}>
            <div className={styles.field}>
              <label>Guardian Name</label>
              <input type="text" name="guardianName" defaultValue={student.guardianName || ''} />
            </div>
            <div className={styles.field}>
              <label>Guardian Phone</label>
              <input type="text" name="guardianPhone" defaultValue={student.guardianPhone || ''} />
            </div>
            <div className={styles.field}>
              <label>Guardian Email</label>
              <input type="email" name="guardianEmail" defaultValue={student.guardianEmail || ''} />
            </div>
          </div>
        </div>

        <div className={styles.section}>
          <h3>Fee Details</h3>
          <div className={styles.grid}>
            <div className={styles.field}>
              <label>Total Fee</label>
              <input type="number" step="0.01" name="totalFee" defaultValue={student.totalFee} />
            </div>
            <div className={styles.field}>
              <label>Fee Period</label>
              <select name="feePeriod" defaultValue={student.feePeriod}>
                <option value="annual">Annual</option>
                <option value="monthly">Monthly</option>
                <option value="quarterly">Quarterly</option>
                <option value="term">Term</option>
              </select>
            </div>
            <div className={styles.field} style={{ gridColumn: '1 / -1' }}>
              <label>Fee Note</label>
              <textarea name="feeNote" rows={3} defaultValue={student.feeNote || ''}></textarea>
            </div>
          </div>
        </div>

        <div className={styles.section}>
          <h3>Siblings</h3>
          <p className={styles.sectionNote}>
            Linked siblings share one pooled fee account. Charges stay recorded
            against each child, but any payment settles the family total.
          </p>
          <div className={styles.field} style={{ position: 'relative' }}>
            <label>Search and Select Siblings</label>
            <input
              type="text"
              placeholder="Type student name or admission no..."
              value={siblingSearch}
              onChange={(e) => {
                setSiblingSearch(e.target.value);
                setShowSuggestions(true);
              }}
              onFocus={() => setShowSuggestions(true)}
              onBlur={() => setTimeout(() => setShowSuggestions(false), 200)}
            />
            {showSuggestions && siblingSearch.length > 0 && (
              <div className={styles.suggestionsDropdown}>
                {filteredSiblings.length > 0 ? (
                  filteredSiblings.map(s => (
                    <div 
                      key={s.id} 
                      className={styles.suggestionItem}
                      onClick={() => addSibling(s)}
                    >
                      {s.name} · Adm {s.admissionNo} (Class {s.studentClass || '-'})
                    </div>
                  ))
                ) : (
                  <div className={styles.suggestionItem}>No matching students found</div>
                )}
              </div>
            )}
            
            {selectedSiblings.length > 0 && (
              <div className={styles.chipsContainer}>
                {selectedSiblings.map(s => (
                  <div key={s.id} className={styles.chip}>
                    {s.name}
                    <button type="button" onClick={() => removeSibling(s.id)}>&times;</button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className={styles.section}>
          <h3>Update Photo</h3>
          <div className={styles.field}>
            <input 
              type="file" 
              accept="image/*" 
              className={styles.fileInput}
            />
          </div>
        </div>

        <div className={styles.actions}>
          <button type="button" onClick={() => router.back()} className={styles.cancelBtn}>Cancel</button>
          <button type="submit" disabled={submitting} className={styles.submitBtn}>
            {submitting ? 'Saving...' : 'Update Student'}
          </button>
        </div>
      </form>
    </div>
  );
}
