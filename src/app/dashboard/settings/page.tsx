"use client";

import { useEffect, useState } from "react";
import { Save } from "lucide-react";
import styles from "./settings.module.css";
import PageHeader from "@/components/ui/PageHeader";
import Button from "@/components/ui/Button";
import PhotoField from "@/components/PhotoField";
import { useToast } from "@/components/Toast";

interface SchoolSettings {
  name?: string;
  address?: string;
  email?: string;
  phone?: string;
  logoUrl?: string;
}

export default function SettingsPage() {
  const toast = useToast();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [settings, setSettings] = useState<SchoolSettings>({ name: "" });
  const [logo, setLogo] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/settings")
      .then((res) => res.json())
      .then((data) => {
        if (data?.name) setSettings(data);
      })
      .catch((err) => {
        console.error(err);
        setError("Could not load your school settings.");
      })
      .finally(() => setLoading(false));
  }, []);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSaving(true);
    setError(null);

    const data = Object.fromEntries(new FormData(e.currentTarget).entries());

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

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setError(body.error || "The settings could not be saved.");
        return;
      }

      let logoUrl = settings.logoUrl;

      if (logo) {
        const logoData = new FormData();
        logoData.append("logo", logo);
        const logoRes = await fetch("/api/settings/logo", { method: "POST", body: logoData });
        const logoJson = await logoRes.json().catch(() => ({}));
        if (logoRes.ok && logoJson.logoUrl) {
          logoUrl = logoJson.logoUrl;
          setLogo(null);
        } else {
          // The text fields did save — say precisely what did not.
          toast.warning("Settings saved", "The logo could not be uploaded.");
        }
      }

      setSettings({ ...settings, ...(data as SchoolSettings), logoUrl });
      toast.success("Settings saved", "Receipts will use these details.");
    } catch (err) {
      console.error(err);
      setError("The settings could not be saved. Check your connection and try again.");
    } finally {
      setSaving(false);
    }
  };

  const handleRemoveLogo = async () => {
    setError(null);

    try {
      const res = await fetch("/api/settings/logo", { method: "DELETE" });

      if (!res.ok) {
        setError("The logo could not be removed. Please try again.");
        return;
      }

      setLogo(null);
      setSettings((current) => ({ ...current, logoUrl: undefined }));
      toast.success("Logo removed", "Receipts will print without a logo.");
    } catch (err) {
      console.error(err);
      setError("The logo could not be removed. Check your connection and try again.");
    }
  };

  if (loading) {
    return (
      <div className={styles.container} aria-busy="true" aria-label="Loading settings">
        <div className={`${styles.skeleton} ${styles.skeletonHeader}`} />
        <div className={`${styles.skeleton} ${styles.skeletonSection}`} />
        <div className={`${styles.skeleton} ${styles.skeletonSectionShort}`} />
      </div>
    );
  }

  return (
    <div className={styles.container}>
      <PageHeader
        title="School Settings"
        subtitle="These details appear on every fee receipt you print."
      />

      <form onSubmit={handleSubmit} className={styles.form}>
        <section className={styles.section}>
          <h3>Basic Details</h3>
          <p className={styles.description}>Shown in the header of each receipt.</p>

          <div className={styles.grid}>
            <div className={styles.field}>
              <label htmlFor="name">
                School Name<span className={styles.required}> *</span>
              </label>
              <input id="name" type="text" name="name" required defaultValue={settings.name} />
            </div>

            <div className={styles.field}>
              <label htmlFor="email">Email</label>
              <input id="email" type="email" name="email" defaultValue={settings.email} />
            </div>

            <div className={styles.field}>
              <label htmlFor="phone">Phone</label>
              <input
                id="phone"
                type="tel"
                inputMode="tel"
                name="phone"
                defaultValue={settings.phone}
              />
            </div>

            <div className={`${styles.field} ${styles.fieldWide}`}>
              <label htmlFor="address">Address</label>
              <textarea id="address" name="address" rows={3} defaultValue={settings.address} />
            </div>
          </div>
        </section>

        <section className={styles.section}>
          <h3>School Logo</h3>
          <p className={styles.description}>Printed at the top left of every receipt.</p>
          <PhotoField
            onChange={setLogo}
            currentUrl={settings.logoUrl}
            onRemove={handleRemoveLogo}
          />
        </section>

        {error && (
          <div className={styles.errorMessage} role="alert">
            {error}
          </div>
        )}

        <div className={styles.actions}>
          <Button
            type="submit"
            variant="primary"
            icon={<Save size={16} />}
            loading={saving}
            loadingText="Saving…"
          >
            Save Settings
          </Button>
        </div>
      </form>
    </div>
  );
}
