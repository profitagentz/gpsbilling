"use client";

import { useState, useEffect } from "react";
import styles from "./settings.module.css";
import { Save } from "lucide-react";

export default function SettingsPage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [settings, setSettings] = useState<any>({ name: "" });
  const [logo, setLogo] = useState<File | null>(null);
  const [message, setMessage] = useState("");

  useEffect(() => {
    fetch("/api/settings")
      .then(res => res.json())
      .then(data => {
        if (data.name) setSettings(data);
        setLoading(false);
      })
      .catch(err => {
        console.error(err);
        setLoading(false);
      });
  }, []);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSaving(true);
    setMessage("");
    
    const formData = new FormData(e.currentTarget);
    const data = Object.fromEntries(formData.entries());
    
    try {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: data.name,
          address: data.address,
          email: data.email,
          phone: data.phone,
        }),
      });

      if (res.ok) {
        if (logo) {
          const logoData = new FormData();
          logoData.append("logo", logo);
          const logoRes = await fetch("/api/settings/logo", {
            method: "POST",
            body: logoData
          });
          const logoJson = await logoRes.json();
          if (logoJson.logoUrl) {
            setSettings({ ...settings, ...data, logoUrl: logoJson.logoUrl });
          }
        } else {
          setSettings({ ...settings, ...data });
        }
        setMessage("Settings saved successfully!");
      } else {
        setMessage("Failed to save settings.");
      }
    } catch (error) {
      console.error(error);
      setMessage("An error occurred.");
    } finally {
      setSaving(false);
      setTimeout(() => setMessage(""), 3000);
    }
  };

  if (loading) return <div className={styles.container}>Loading...</div>;

  return (
    <div className={styles.container}>
      <h1 className={styles.title}>School Settings</h1>
      
      <form onSubmit={handleSubmit} className={styles.form}>
        <div className={styles.section}>
          <h3>Basic Details</h3>
          <p className={styles.description}>These details will appear on the fee receipts.</p>
          
          <div className={styles.grid}>
            <div className={styles.field}>
              <label>School Name *</label>
              <input type="text" name="name" required defaultValue={settings.name} />
            </div>
            
            <div className={styles.field}>
              <label>Email</label>
              <input type="email" name="email" defaultValue={settings.email} />
            </div>
            
            <div className={styles.field}>
              <label>Phone</label>
              <input type="text" name="phone" defaultValue={settings.phone} />
            </div>
            
            <div className={styles.field} style={{ gridColumn: '1 / -1' }}>
              <label>Address</label>
              <textarea name="address" rows={3} defaultValue={settings.address}></textarea>
            </div>
          </div>
        </div>

        <div className={styles.section}>
          <h3>School Logo</h3>
          <div className={styles.logoSection}>
            {settings.logoUrl && (
              <img src={settings.logoUrl} alt="Logo" className={styles.logoPreview} />
            )}
            <div className={styles.field}>
              <input 
                type="file" 
                accept="image/*" 
                onChange={(e) => setLogo(e.target.files?.[0] || null)}
                className={styles.fileInput}
              />
            </div>
          </div>
        </div>

        {message && (
          <div className={message.includes("success") ? styles.successMessage : styles.errorMessage}>
            {message}
          </div>
        )}

        <div className={styles.actions}>
          <button type="submit" disabled={saving} className={styles.submitBtn}>
            {saving ? "Saving..." : <><Save size={18} /> Save Settings</>}
          </button>
        </div>
      </form>
    </div>
  );
}
