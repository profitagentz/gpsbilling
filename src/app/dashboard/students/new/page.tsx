"use client";

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import styles from './new-student.module.css';

export default function NewStudentPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [photo, setPhoto] = useState<File | null>(null);
  
  const [allStudents, setAllStudents] = useState<any[]>([]);
  const [siblingSearch, setSiblingSearch] = useState('');
  const [selectedSiblings, setSelectedSiblings] = useState<any[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);

  useEffect(() => {
    fetch('/api/students')
      .then(res => res.json())
      .then(data => {
        if (Array.isArray(data)) setAllStudents(data);
      });
  }, []);
  
  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    
    const formData = new FormData(e.currentTarget);
    const data = Object.fromEntries(formData.entries());
    
    // Add selected siblings
    const payload = {
      ...data,
      siblingIds: selectedSiblings.map(s => s.id)
    };
    
    try {
      const res = await fetch('/api/students', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      
      if (res.ok) {
        const student = await res.json();
        
        if (photo) {
          const photoData = new FormData();
          photoData.append('photo', photo);
          await fetch(`/api/students/${student.id}/photo`, {
            method: 'POST',
            body: photoData
          });
        }
        
        router.push(`/dashboard/students/${student.id}`);
      }
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const filteredSiblings = allStudents.filter(s => {
    const query = siblingSearch.toLowerCase();
    const matches =
      s.name?.toLowerCase().includes(query) ||
      s.admissionNo?.toLowerCase().includes(query);
    return matches && !selectedSiblings.find(selected => selected.id === s.id);
  });

  const addSibling = (student: any) => {
    setSelectedSiblings([...selectedSiblings, student]);
    setSiblingSearch('');
    setShowSuggestions(false);
  };

  const removeSibling = (id: string) => {
    setSelectedSiblings(selectedSiblings.filter(s => s.id !== id));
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
