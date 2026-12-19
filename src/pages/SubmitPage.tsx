import { useAuth, useUser } from '@clerk/react';
import { useCallback, useEffect, useMemo, useState, type FormEvent, type MouseEvent } from 'react';
import { DirectoryAdminPanel } from '../components/DirectoryAdminPanel';
import { Footer } from '../components/Footer';
import { SiteHeader } from '../components/SiteHeader';
import { Turnstile } from '../components/Turnstile';
import { type CategorySlug } from '../data/articles';
import { DIRECTORY_ENTRIES } from '../data/directory';
import { SECTOR_LABELS, TRANSLATIONS, type Lang } from '../data/i18n';
import type { InfoPageSlug } from '../data/infoPages';
import type { DirectoryEntry } from '../data/schema';
import { SECTORS, type Sector } from '../data/sectors';

const ACCENT = '#0A44BD';
const HAS_CLERK = Boolean(import.meta.env.VITE_CLERK_PUBLISHABLE_KEY);

interface SubmitPageProps {
  lang: Lang;
  onLangChange: (lang: Lang) => void;
  onBackHome: () => void;
  onBackDirectory: () => void;
  onOpenSubmit: (hash?: string) => void;
  onOpenCategory: (slug: CategorySlug) => void;
  onOpenInfo: (slug: InfoPageSlug) => void;
}

function ClerkAuthBridge({
  onAuthChange,
}: {
  onAuthChange: (info: { isSignedIn: boolean; role: string; getToken: () => Promise<string | null> }) => void;
}) {
  const { isSignedIn, getToken } = useAuth();
  const { user } = useUser();
  const role = String((user?.publicMetadata as { role?: string } | undefined)?.role || '').toLowerCase();
  useEffect(() => {
    onAuthChange({ isSignedIn: Boolean(isSignedIn), role, getToken });
  }, [isSignedIn, role, getToken, onAuthChange]);
  return null;
}

export function SubmitPage({
  lang,
  onLangChange,
  onBackHome,
  onBackDirectory,
  onOpenSubmit,
  onOpenCategory,
  onOpenInfo,
}: SubmitPageProps) {
  const t = TRANSLATIONS[lang];
  const isEn = lang !== 'fil';
  const [authInfo, setAuthInfo] = useState<{
    isSignedIn: boolean;
    role: string;
    getToken: () => Promise<string | null>;
  }>({ isSignedIn: false, role: '', getToken: async () => null });
  const isPrivileged = authInfo.role === 'admin' || authInfo.role === 'editor';

  const [entries, setEntries] = useState<DirectoryEntry[]>(DIRECTORY_ENTRIES);
  const [kind, setKind] = useState<'Civic Tech Project' | 'Civil Society Organization (CSO)'>(
    'Civic Tech Project'
  );
  const [name, setName] = useState('');
  const [summary, setSummary] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<'Planning' | 'Alpha' | 'Beta' | 'Stable'>('Beta');
  const [sector, setSector] = useState<Sector>(SECTORS[0]);
  const [website, setWebsite] = useState('');
  const [repository, setRepository] = useState('');
  const [license, setLicense] = useState('');
  const [tags, setTags] = useState('');
  const [maintainers, setMaintainers] = useState('');

  const [turnstileToken, setTurnstileToken] = useState('');
  const [turnstileResetKey, setTurnstileResetKey] = useState(0);
  const [updateTurnstileToken, setUpdateTurnstileToken] = useState('');
  const [updateTurnstileResetKey, setUpdateTurnstileResetKey] = useState(0);
  const [submittingCreate, setSubmittingCreate] = useState(false);
  const [createResult, setCreateResult] = useState<{ text: string; isError?: boolean } | null>(null);

  const sortedEntries = useMemo(
    () => [...entries].sort((a, b) => a.title.localeCompare(b.title)),
    [entries]
  );
  const [updateProject, setUpdateProject] = useState(sortedEntries[0]?.slug ?? '');
  const [updateStatus, setUpdateStatus] = useState<
    'No change' | 'Planning' | 'Alpha' | 'Beta' | 'Stable' | 'Archived'
  >('No change');
  const [updateWebsite, setUpdateWebsite] = useState('');
  const [updateRepository, setUpdateRepository] = useState('');
  const [updateTitle, setUpdateTitle] = useState('');
  const [updateBody, setUpdateBody] = useState('');
  const [submittingUpdate, setSubmittingUpdate] = useState(false);
  const [updateResult, setUpdateResult] = useState<{ text: string; isError?: boolean } | null>(null);

  const reloadDirectory = useCallback(async () => {
    try {
      const res = await fetch('/api/directory');
      if (!res.ok) return;
      const data = (await res.json()) as { ok?: boolean; entries?: DirectoryEntry[] };
      if (data?.ok && Array.isArray(data.entries)) {
        setEntries(data.entries);
      }
    } catch {
      // keep fallback
    }
  }, []);

  useEffect(() => {
    void reloadDirectory();
  }, [reloadDirectory]);

  const handleBackDirectory = (e: MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    onBackDirectory();
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmittingCreate(true);
    setCreateResult(null);
    try {
      const token = authInfo.isSignedIn ? await authInfo.getToken() : null;
      const res = await fetch('/api/directory', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          action: 'create',
          kind: kind.includes('CSO') ? 'cso' : 'project',
          title: name.trim(),
          summary: summary.trim(),
          body: description.trim(),
          status: status.toLowerCase(),
          sectors: [sector],
          website: website.trim(),
          repoUrl: repository.trim(),
          license: license.trim(),
          tags: tags.trim(),
          maintainers: maintainers.trim(),
          turnstileToken,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string; mode?: string };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || `HTTP ${res.status}`);
      }
      setName('');
      setSummary('');
      setDescription('');
      setWebsite('');
      setRepository('');
      setLicense('');
      setTags('');
      setMaintainers('');
      setTurnstileToken('');
      setTurnstileResetKey((k) => k + 1);
      setCreateResult({
        text:
          data.mode === 'direct'
            ? isEn
              ? 'Published directly to the Civic Tools & CSO directory.'
              : 'Direktang nai-publish sa direktoryo ng Civic Tools & CSO.'
            : isEn
              ? 'Submitted! Your entry is now queued for admin approval.'
              : 'Naipadala na! Nakapila ito para sa pag-apruba ng admin.',
      });
    } catch (err) {
      setCreateResult({
        text: err instanceof Error ? err.message : 'Submission failed.',
        isError: true,
      });
    } finally {
      setSubmittingCreate(false);
    }
  };

  const handleUpdateSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmittingUpdate(true);
    setUpdateResult(null);
    try {
      const token = authInfo.isSignedIn ? await authInfo.getToken() : null;
      const res = await fetch('/api/directory', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          action: 'update',
          targetSlug: updateProject,
          status: updateStatus === 'No change' ? undefined : updateStatus.toLowerCase(),
          website: updateWebsite.trim() || undefined,
          repoUrl: updateRepository.trim() || undefined,
          changeNote: `${updateTitle.trim() ? `${updateTitle.trim()}: ` : ''}${updateBody.trim()}`,
          turnstileToken: updateTurnstileToken,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string; mode?: string };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || `HTTP ${res.status}`);
      }
      setUpdateWebsite('');
      setUpdateRepository('');
      setUpdateTitle('');
      setUpdateBody('');
      setUpdateTurnstileToken('');
      setUpdateTurnstileResetKey((k) => k + 1);
      setUpdateResult({
        text:
          data.mode === 'direct'
            ? isEn
              ? 'Updated directly in the Civic Tools & CSO directory.'
              : 'Direktang na-update sa direktoryo ng Civic Tools & CSO.'
            : isEn
              ? 'Change request submitted! It is now queued for admin approval.'
              : 'Naipadala na ang kahilingan sa pagbabago para sa pag-apruba ng admin.',
      });
    } catch (err) {
      setUpdateResult({
        text: err instanceof Error ? err.message : 'Update request failed.',
        isError: true,
      });
    } finally {
      setSubmittingUpdate(false);
    }
  };

  const inputStyle = {
    width: '100%',
    minHeight: 44,
    padding: '10px 12px',
    border: '1px solid #DADADA',
    font: '400 14px var(--font-sans)',
    boxSizing: 'border-box' as const,
    background: '#fff',
    color: '#111',
  };

  const labelStyle = {
    display: 'block',
    marginBottom: 6,
    fontSize: 12,
    fontWeight: 600,
    letterSpacing: '0.08em',
    textTransform: 'uppercase' as const,
    color: '#222',
  };

  return (
    <div style={{ fontFamily: 'var(--font-sans)', color: '#111', background: '#fff' }}>
      {HAS_CLERK && <ClerkAuthBridge onAuthChange={setAuthInfo} />}
      <SiteHeader
        lang={lang}
        onLangChange={onLangChange}
        onBackHome={onBackHome}
        onOpenCategory={onOpenCategory}
        onOpenCivicTools={onBackDirectory}
      />

      <main id="main-content" className="directory-main" style={{ maxWidth: 1100, margin: '0 auto', padding: '40px 24px 72px' }}>
        <p style={{ margin: '0 0 20px', fontSize: 13 }}>
          <a href="/civictools" onClick={handleBackDirectory} style={{ color: ACCENT, fontWeight: 600 }}>
            {t.submit.backToDirectory}
          </a>
        </p>

        <div className="category-desk-band" style={{ marginBottom: 28 }}>
          <p
            style={{
              margin: '0 0 10px',
              fontSize: 12,
              fontWeight: 600,
              letterSpacing: '0.12em',
              textTransform: 'uppercase',
              color: ACCENT,
            }}
          >
            {t.submit.kicker}
          </p>
          <h1
            className="directory-title"
            style={{
              margin: 0,
              fontFamily: 'var(--font-sans)',
              fontWeight: 600,
              fontSize: 35,
              lineHeight: 1.1,
            }}
          >
            {t.submit.title}
          </h1>
          <p style={{ margin: '12px 0 0', fontSize: 16, lineHeight: 1.5, color: '#444' }}>
            {t.submit.lead}
          </p>
        </div>

        {isPrivileged && (
          <DirectoryAdminPanel
            lang={lang}
            role={authInfo.role}
            getToken={authInfo.getToken}
            editingEntry={null}
            showCreateForm={false}
            onCloseForm={() => {}}
            onReloadDirectory={reloadDirectory}
          />
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 240px), 1fr))',
              gap: 16,
            }}
          >
            <div>
              <label htmlFor="submit-kind" style={labelStyle}>
                {t.submit.entryType} *
              </label>
              <select
                id="submit-kind"
                value={kind}
                onChange={(e) =>
                  setKind(
                    e.target.value as 'Civic Tech Project' | 'Civil Society Organization (CSO)'
                  )
                }
                style={inputStyle}
              >
                <option value="Civic Tech Project">{t.submit.projectOption}</option>
                <option value="Civil Society Organization (CSO)">{t.submit.csoOption}</option>
              </select>
            </div>

            <div>
              <label htmlFor="submit-status" style={labelStyle}>
                {t.submit.stage} *
              </label>
              <select
                id="submit-status"
                value={status}
                onChange={(e) =>
                  setStatus(e.target.value as 'Planning' | 'Alpha' | 'Beta' | 'Stable')
                }
                style={inputStyle}
              >
                <option value="Planning">Planning</option>
                <option value="Alpha">Alpha</option>
                <option value="Beta">Beta</option>
                <option value="Stable">Stable</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="submit-name" style={labelStyle}>
              {t.submit.name} *
            </label>
            <input
              id="submit-name"
              required
              maxLength={80}
              placeholder={t.submit.namePlaceholder}
              value={name}
              onChange={(e) => setName(e.target.value)}
              style={inputStyle}
            />
          </div>

          <div>
            <label htmlFor="submit-sector" style={labelStyle}>
              {t.submit.sector} *
            </label>
            <select
              id="submit-sector"
              value={sector}
              onChange={(e) => setSector(e.target.value as Sector)}
              style={inputStyle}
            >
              {SECTORS.map((s) => (
                <option key={s} value={s}>
                  {SECTOR_LABELS[s][lang]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="submit-summary" style={labelStyle}>
              {t.submit.summary} *
            </label>
            <p style={{ margin: '0 0 6px', fontSize: 12, color: '#666' }}>{t.submit.summaryHint}</p>
            <input
              id="submit-summary"
              required
              maxLength={240}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              style={inputStyle}
            />
          </div>

          <div>
            <label htmlFor="submit-description" style={labelStyle}>
              {t.submit.description}
            </label>
            <p style={{ margin: '0 0 6px', fontSize: 12, color: '#666' }}>
              {t.submit.descriptionHint}
            </p>
            <textarea
              id="submit-description"
              rows={4}
              maxLength={1200}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              style={{ ...inputStyle, minHeight: 110, resize: 'vertical' }}
            />
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 240px), 1fr))',
              gap: 16,
            }}
          >
            <div>
              <label htmlFor="submit-website" style={labelStyle}>
                {t.submit.website}
              </label>
              <p style={{ margin: '0 0 6px', fontSize: 12, color: '#666' }}>
                {t.submit.websiteHint}
              </p>
              <input
                id="submit-website"
                type="url"
                placeholder="https://"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
                style={inputStyle}
              />
            </div>

            <div>
              <label htmlFor="submit-repo" style={labelStyle}>
                {t.submit.repository}
              </label>
              <p style={{ margin: '0 0 6px', fontSize: 12, color: '#666' }}>
                {t.submit.repositoryHint}
              </p>
              <input
                id="submit-repo"
                type="url"
                placeholder="https://github.com/"
                value={repository}
                onChange={(e) => setRepository(e.target.value)}
                style={inputStyle}
              />
            </div>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 240px), 1fr))',
              gap: 16,
            }}
          >
            <div>
              <label htmlFor="submit-license" style={labelStyle}>
                {t.submit.license}
              </label>
              <input
                id="submit-license"
                maxLength={40}
                placeholder="MIT"
                value={license}
                onChange={(e) => setLicense(e.target.value)}
                style={inputStyle}
              />
            </div>

            <div>
              <label htmlFor="submit-tags" style={labelStyle}>
                {t.submit.tags}
              </label>
              <input
                id="submit-tags"
                placeholder="open-data, mapping"
                value={tags}
                onChange={(e) => setTags(e.target.value)}
                style={inputStyle}
              />
            </div>
          </div>

          <div>
            <label htmlFor="submit-maintainers" style={labelStyle}>
              {t.submit.maintainers}
            </label>
            <p style={{ margin: '0 0 6px', fontSize: 12, color: '#666' }}>
              {t.submit.maintainersHint}
            </p>
            <input
              id="submit-maintainers"
              value={maintainers}
              onChange={(e) => setMaintainers(e.target.value)}
              style={inputStyle}
            />
          </div>

          {!authInfo.isSignedIn && (
            <div style={{ marginTop: 4 }}>
              <Turnstile action="directory_submit" onToken={setTurnstileToken} resetKey={turnstileResetKey} />
            </div>
          )}

          {createResult && (
            <div
              role="status"
              style={{
                padding: 12,
                border: `1px solid ${createResult.isError ? '#991B1B' : ACCENT}`,
                background: createResult.isError ? '#FEF2F2' : '#F0F5FF',
                color: createResult.isError ? '#991B1B' : '#111',
                fontSize: 13,
              }}
            >
              {createResult.text}
            </div>
          )}

          <div style={{ paddingTop: 8 }}>
            <button
              type="submit"
              disabled={submittingCreate}
              style={{
                background: ACCENT,
                color: '#fff',
                border: 0,
                padding: '0 22px',
                minHeight: 46,
                font: '600 14px var(--font-sans)',
                cursor: submittingCreate ? 'wait' : 'pointer',
              }}
            >
              {submittingCreate
                ? isEn
                  ? 'Submitting...'
                  : 'Ipinapadala...'
                : isPrivileged
                  ? isEn
                    ? 'Publish directly'
                    : 'Direktang i-publish'
                  : isEn
                    ? 'Submit for admin approval'
                    : 'Isumite para sa pag-apruba'}
            </button>
          </div>
        </form>

        {/* Post an update */}
        <section
          id="update"
          style={{
            marginTop: 56,
            paddingTop: 40,
            borderTop: '1px solid #111',
          }}
        >
          <h2
            style={{
              margin: 0,
              fontFamily: 'var(--font-sans)',
              fontWeight: 600,
              fontSize: 30,
              lineHeight: 1.15,
            }}
          >
            {t.submit.updateHeading}
          </h2>
          <p style={{ margin: '10px 0 24px', fontSize: 15, lineHeight: 1.5, color: '#444' }}>
            {t.submit.updateLead}
          </p>

          <form
            onSubmit={handleUpdateSubmit}
            style={{ display: 'flex', flexDirection: 'column', gap: 20 }}
          >
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 240px), 1fr))',
                gap: 16,
              }}
            >
              <div>
                <label htmlFor="update-project" style={labelStyle}>
                  {t.submit.updateEntry} *
                </label>
                <select
                  id="update-project"
                  required
                  value={updateProject}
                  onChange={(e) => setUpdateProject(e.target.value)}
                  style={inputStyle}
                >
                  {sortedEntries.map((entry) => (
                    <option key={entry.slug} value={entry.slug}>
                      {entry.title}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="update-status" style={labelStyle}>
                  {t.submit.updateStage}
                </label>
                <select
                  id="update-status"
                  value={updateStatus}
                  onChange={(e) =>
                    setUpdateStatus(
                      e.target.value as
                        | 'No change'
                        | 'Planning'
                        | 'Alpha'
                        | 'Beta'
                        | 'Stable'
                        | 'Archived'
                    )
                  }
                  style={inputStyle}
                >
                  <option value="No change">{t.submit.updateStageNoChange}</option>
                  <option value="Planning">Planning</option>
                  <option value="Alpha">Alpha</option>
                  <option value="Beta">Beta</option>
                  <option value="Stable">Stable</option>
                  <option value="Archived">Archived</option>
                </select>
              </div>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 240px), 1fr))',
                gap: 16,
              }}
            >
              <div>
                <label htmlFor="update-website" style={labelStyle}>
                  {t.submit.updateWebsite}
                </label>
                <p style={{ margin: '0 0 6px', fontSize: 12, color: '#666' }}>
                  {t.submit.updateUrlHint}
                </p>
                <input
                  id="update-website"
                  type="url"
                  placeholder="https://"
                  value={updateWebsite}
                  onChange={(e) => setUpdateWebsite(e.target.value)}
                  style={inputStyle}
                />
              </div>

              <div>
                <label htmlFor="update-repository" style={labelStyle}>
                  {t.submit.updateRepository}
                </label>
                <p style={{ margin: '0 0 6px', fontSize: 12, color: '#666' }}>
                  {t.submit.updateUrlHint}
                </p>
                <input
                  id="update-repository"
                  type="url"
                  placeholder="https://github.com/"
                  value={updateRepository}
                  onChange={(e) => setUpdateRepository(e.target.value)}
                  style={inputStyle}
                />
              </div>
            </div>

            <div>
              <label htmlFor="update-title" style={labelStyle}>
                {t.submit.updateTitle} *
              </label>
              <p style={{ margin: '0 0 6px', fontSize: 12, color: '#666' }}>
                {t.submit.updateTitleHint}
              </p>
              <input
                id="update-title"
                required
                maxLength={100}
                value={updateTitle}
                onChange={(e) => setUpdateTitle(e.target.value)}
                style={inputStyle}
              />
            </div>

            <div>
              <label htmlFor="update-body" style={labelStyle}>
                {t.submit.updateBody} *
              </label>
              <p style={{ margin: '0 0 6px', fontSize: 12, color: '#666' }}>
                {t.submit.updateBodyHint}
              </p>
              <textarea
                id="update-body"
                rows={4}
                required
                maxLength={1200}
                value={updateBody}
                onChange={(e) => setUpdateBody(e.target.value)}
                style={{ ...inputStyle, minHeight: 110, resize: 'vertical' }}
              />
            </div>

            {!authInfo.isSignedIn && (
              <div style={{ marginTop: 4 }}>
                <Turnstile action="directory_submit" onToken={setUpdateTurnstileToken} resetKey={updateTurnstileResetKey} />
              </div>
            )}

            {updateResult && (
              <div
                role="status"
                style={{
                  padding: 12,
                  border: `1px solid ${updateResult.isError ? '#991B1B' : ACCENT}`,
                  background: updateResult.isError ? '#FEF2F2' : '#F0F5FF',
                  color: updateResult.isError ? '#991B1B' : '#111',
                  fontSize: 13,
                }}
              >
                {updateResult.text}
              </div>
            )}

            <div style={{ paddingTop: 4 }}>
              <button
                type="submit"
                disabled={submittingUpdate}
                style={{
                  background: '#111',
                  color: '#fff',
                  border: 0,
                  padding: '0 22px',
                  minHeight: 46,
                  font: '600 14px var(--font-sans)',
                  cursor: submittingUpdate ? 'wait' : 'pointer',
                }}
              >
                {submittingUpdate
                  ? isEn
                    ? 'Submitting...'
                    : 'Ipinapadala...'
                  : isPrivileged
                    ? isEn
                      ? 'Apply update directly'
                      : 'Direktang i-update'
                    : isEn
                      ? 'Request change (admin approval)'
                      : 'Humiling ng pagbabago'}
              </button>
            </div>
          </form>
        </section>
      </main>

      <Footer
        lang={lang}
        onBackHome={onBackHome}
        onOpenCivicTools={onBackDirectory}
        onOpenSubmit={onOpenSubmit}
        onOpenInfo={onOpenInfo}
      />
    </div>
  );
}
