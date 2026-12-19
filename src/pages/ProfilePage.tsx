import { renderNewsletterIssue } from '../lib/newsletterIssue';
import { useAuth, useClerk, useUser } from '@clerk/react';
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent, type MouseEvent } from 'react';
import { Footer } from '../components/Footer';
import { InquiriesAdminPanel } from '../components/InquiriesAdminPanel';
import { SiteHeader } from '../components/SiteHeader';
import { VolunteersAdminPanel } from '../components/VolunteersAdminPanel';
import { type CategorySlug } from '../data/articles';
import {
  mapD1RowToArticle,
  readCachedD1Articles,
  type CachedArticleItem,
  type D1ApiArticle,
} from '../data/articlesCache';
import type { Lang } from '../data/i18n';
import type { InfoPageSlug } from '../data/infoPages';
import { optimizeImageToWebp } from '../lib/imageToWebp';

const ACCENT = '#0A44BD';
const HAS_CLERK = Boolean(import.meta.env.VITE_CLERK_PUBLISHABLE_KEY);

export type ProfileSection = 'api' | 'roles' | 'volunteers' | 'inquiries' | 'newsletter';

interface ProfilePageProps {
  section?: ProfileSection;
  lang: Lang;
  onLangChange: (lang: Lang) => void;
  onBackHome: () => void;
  onOpenCivicTools: () => void;
  onOpenSubmit: (hash?: string) => void;
  onOpenCategory: (slug: CategorySlug) => void;
  onOpenInfo: (slug: InfoPageSlug) => void;
  onOpenLogin: () => void;
  onOpenWrite?: () => void;
  onOpenSection?: (section?: ProfileSection) => void;
}

function ClerkProfileContent({
  section,
  lang,
  onBackHome,
  onOpenLogin,
  onOpenWrite,
  onOpenSection,
}: Pick<
  ProfilePageProps,
  'section' | 'lang' | 'onBackHome' | 'onOpenLogin' | 'onOpenWrite' | 'onOpenSection'
>) {
  const { isLoaded, isSignedIn, user } = useUser();
  const { getToken } = useAuth();
  const { signOut, openUserProfile } = useClerk();
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [authorBio, setAuthorBio] = useState('');
  const [saving, setSaving] = useState(false);
  const [editingName, setEditingName] = useState(false);
  const [notice, setNotice] = useState<{ text: string; isError: boolean } | null>(null);
  const [nlActive, setNlActive] = useState<boolean | null>(null);
  const [nlBusy, setNlBusy] = useState(false);
  const [teamQuery, setTeamQuery] = useState('');
  const [teamRoleFilter, setTeamRoleFilter] = useState<
    'staff' | 'admin' | 'editor' | 'reviewer' | 'writer' | 'reader'
  >('staff');
  const [teamUsers, setTeamUsers] = useState<
    Array<{ id: string; name: string; email: string; imageUrl: string; role: string }>
  >([]);
  const [teamLoading, setTeamLoading] = useState(false);
  const [teamNotice, setTeamNotice] = useState<string | null>(null);
  const [updatingUserId, setUpdatingUserId] = useState<string | null>(null);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [avatarNotice, setAvatarNotice] = useState<{ text: string; isError: boolean } | null>(null);
  const avatarInputRef = useRef<HTMLInputElement>(null);

  const isEn = lang === 'en';
  const role = String(
    (user?.publicMetadata as { role?: string } | undefined)?.role || ''
  ).toLowerCase();
  const canWrite = role === 'admin' || role === 'editor' || role === 'writer';
  const isReviewer = role === 'reviewer';
  const canUploadAvatar = canWrite || isReviewer;
  const canPublish = role === 'admin' || role === 'editor';
  const isAdmin = role === 'admin';

  useEffect(() => {
    if (user) {
      setFirstName(user.firstName ?? '');
      setLastName(user.lastName ?? '');
      setAuthorBio(String((user.unsafeMetadata as { bio?: string } | undefined)?.bio || ''));
      const email =
        user.primaryEmailAddress?.emailAddress ?? user.emailAddresses[0]?.emailAddress;
      if (email) {
        getToken()
          .then((token) =>
            fetch(`/api/newsletter?email=${encodeURIComponent(email)}`, {
              headers: token ? { Authorization: `Bearer ${token}` } : undefined,
            })
          )
          .then((r) => (r.ok ? r.json() : null))
          .then((data: { ok?: boolean; subscribed?: boolean } | null) => {
            if (data?.ok) setNlActive(Boolean(data.subscribed));
          })
          .catch(() => {
            // D1 endpoint unavailable in plain Vite dev
          });
      }
    }
  }, [user]);

  useEffect(() => {
    if (!isSignedIn) return;
    if (section === 'roles' && isAdmin) {
      if (teamUsers.length === 0 && !teamLoading) loadTeamUsers();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [section, isSignedIn, isAdmin]);



  if (!isLoaded) {
    return (
      <p style={{ textAlign: 'center', fontSize: 15, color: '#555', padding: '40px 0' }}>
        {isEn ? 'Loading account…' : 'Nilo-load ang account…'}
      </p>
    );
  }

  if (!isSignedIn || !user) {
    return (
      <div style={{ maxWidth: 460, margin: '0 auto', textAlign: 'center', padding: '24px 0' }}>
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
          {isEn ? 'Account · BetterGov.ph' : 'Account · BetterGov.ph'}
        </p>
        <h1
          style={{
            margin: '0 0 14px',
            fontFamily: 'var(--font-sans)',
            fontSize: 33,
            fontWeight: 600,
            lineHeight: 1.15,
          }}
        >
          {isEn ? 'Sign in to view your profile' : 'Mag-sign in upang makita ang iyong profile'}
        </h1>
        <p style={{ margin: '0 0 28px', fontSize: 16, lineHeight: 1.55, color: '#444' }}>
          {isEn
            ? 'Manage your reader details, connected accounts, and newsletter preferences.'
            : 'Pamahalaan ang iyong mga detalye, nakakonektang account, at newsletter.'}
        </p>
        <a
          href="/login"
          onClick={(e: MouseEvent<HTMLAnchorElement>) => {
            e.preventDefault();
            onOpenLogin();
          }}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            minHeight: 46,
            padding: '0 24px',
            background: ACCENT,
            color: '#fff',
            fontSize: 14,
            fontWeight: 600,
          }}
        >
          {isEn ? 'Login / Sign up' : 'Mag-login / Mag-sign up'}
        </a>
      </div>
    );
  }

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setNotice(null);
    setSaving(true);
    try {
      const trimmedBio = authorBio.trim();
      await user.update({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        ...(canWrite
          ? {
              unsafeMetadata: {
                ...(user.unsafeMetadata as Record<string, unknown> | undefined),
                bio: trimmedBio,
              },
            }
          : {}),
      });
      if (canWrite) {
        const token = await getToken();
        fetch('/api/articles', {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({ syncAuthorBio: trimmedBio }),
        }).catch(() => {
          // ignore if D1 unavailable
        });
      }
      setNotice({
        text: isEn ? 'Profile updated.' : 'Na-update ang profile.',
        isError: false,
      });
      setEditingName(false);
    } catch (err) {
      setNotice({
        text:
          err instanceof Error && err.message
            ? err.message
            : isEn
              ? 'Could not update profile.'
              : 'Hindi ma-update ang profile.',
        isError: true,
      });
    } finally {
      setSaving(false);
    }
  };

  const handleSignOut = async () => {
    await signOut();
    onBackHome();
  };

  const handleAvatarUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !user || !canUploadAvatar) return;
    setAvatarNotice(null);
    setUploadingAvatar(true);
    try {
      const optimized = await optimizeImageToWebp(file);
      const uploadFile = new File([optimized.blob], `avatar.${optimized.ext}`, {
        type: optimized.mimeType,
      });
      await user.setProfileImage({ file: uploadFile });
      await user.reload();
      setAvatarNotice({
        text: isEn ? 'Profile photo updated.' : 'Na-update ang larawan sa profile.',
        isError: false,
      });
    } catch (err) {
      setAvatarNotice({
        text:
          err instanceof Error
            ? err.message
            : isEn
              ? 'Could not update profile photo.'
              : 'Hindi ma-update ang larawan sa profile.',
        isError: true,
      });
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleToggleNewsletter = async () => {
    if (!primaryEmail) return;
    setNlBusy(true);
    const nextAction = nlActive ? 'unsubscribe' : 'subscribe';
    try {
      const token = await getToken();
      const res = await fetch('/api/newsletter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          email: primaryEmail,
          lang,
          action: nextAction,
          firstName: user.firstName || undefined,
        }),
      });
      if (res.ok) {
        setNlActive(nextAction === 'subscribe');
      }
    } catch {
      // ignore if D1 not bound yet
    } finally {
      setNlBusy(false);
    }
  };

  const primaryEmail =
    user.primaryEmailAddress?.emailAddress ?? user.emailAddresses[0]?.emailAddress ?? '';

  const loadTeamUsers = async (queryText = '') => {
    if (!isAdmin) return;
    setTeamLoading(true);
    setTeamNotice(null);
    try {
      const token = await getToken();
      const url = queryText.trim()
        ? `/api/users?query=${encodeURIComponent(queryText.trim())}`
        : '/api/users';
      const res = await fetch(url, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        users?: Array<{ id: string; name: string; email: string; imageUrl: string; role: string }>;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setTeamNotice(data.error || (isEn ? 'Could not load users.' : 'Hindi ma-load ang mga user.'));
        return;
      }
      setTeamUsers(data.users ?? []);
    } catch {
      setTeamNotice(isEn ? 'Could not reach users API.' : 'Hindi maabot ang users API.');
    } finally {
      setTeamLoading(false);
    }
  };

  const handleRoleChange = async (targetUserId: string, nextRole: string) => {
    setUpdatingUserId(targetUserId);
    setTeamNotice(null);
    try {
      const token = await getToken();
      const res = await fetch('/api/users', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ userId: targetUserId, role: nextRole }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setTeamNotice(data.error || (isEn ? 'Could not update role.' : 'Hindi ma-update ang role.'));
        return;
      }
      setTeamUsers((prev) =>
        prev.map((u) => (u.id === targetUserId ? { ...u, role: nextRole } : u))
      );
      setTeamNotice(isEn ? 'Role updated.' : 'Na-update ang role.');
    } catch {
      setTeamNotice(isEn ? 'Network error updating role.' : 'May error sa pag-update ng role.');
    } finally {
      setUpdatingUserId(null);
    }
  };
  const displayName =
    [user.firstName, user.lastName].filter(Boolean).join(' ') || primaryEmail || 'Reader';
  const connectedProviders = user.externalAccounts
    .map((ext) => ext.provider.charAt(0).toUpperCase() + ext.provider.slice(1))
    .join(', ');
  const joinedDate = user.createdAt
    ? new Date(user.createdAt).toLocaleDateString(isEn ? 'en-PH' : 'tl-PH', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      })
    : null;

  const navigateSection = (target?: ProfileSection) => (e: MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    if (onOpenSection) {
      onOpenSection(target);
    } else {
      const path = target === 'inquiries' ? '/inquiries' : target ? `/profile/${target}` : '/profile';
      window.history.pushState(null, '', path);
      window.dispatchEvent(new PopStateEvent('popstate'));
      window.scrollTo({ top: 0 });
    }
  };

  if (section) {
    const meta: Record<ProfileSection, { title: string; desc: string; allowed: boolean }> = {
      api: {
        title: isEn ? 'API Keys & MCP' : 'Mga API Key at MCP',
        desc: isEn
          ? 'Generate an API key to publish or edit articles from AI clients via MCP.'
          : 'Gumawa ng API key upang makapag-publish o makapag-edit mula sa mga AI client gamit ang MCP.',
        allowed: canWrite,
      },
      roles: {
        title: isEn ? 'Team roles' : 'Mga role ng team',
        desc: isEn
          ? 'Promote writers, editors, or admins.'
          : 'Mag-promote ng mga writer, editor, o admin.',
        allowed: isAdmin,
      },
      volunteers: {
        title: isEn ? 'Volunteer signups' : 'Mga nagboluntaryo',
        desc: isEn
          ? 'Track prospective volunteer writers and reporters, update statuses, and export contacts.'
          : 'Subaybayan ang mga nag-apply na boluntaryong manunulat at reporter.',
        allowed: isAdmin,
      },
      inquiries: {
        title: isEn ? 'Contact inquiries' : 'Mga mensahe sa contact',
        desc: isEn
          ? 'Review messages submitted through the contact form, update statuses, and export contacts.'
          : 'Suriin ang mga mensaheng ipinadala sa contact form.',
        allowed: isAdmin,
      },
      newsletter: {
        title: isEn ? 'Newsletter Studio' : 'Studio ng Newsletter',
        desc: isEn
          ? 'Compose & send issues or export subscribers.'
          : 'Gumawa at magpadala ng isyu o mag-export ng subscribers.',
        allowed: canPublish,
      },
    };
    const currentMeta = meta[section];

    return (
      <>
        <div
          style={{
            paddingBottom: 24,
            borderBottom: '1px solid #E5E5E5',
            marginBottom: 28,
          }}
        >
          <a
            href="/profile"
            onClick={navigateSection(undefined)}
            style={{
              display: 'inline-block',
              marginBottom: 12,
              fontSize: 13,
              fontWeight: 600,
              color: ACCENT,
            }}
          >
            ← {isEn ? 'Back to Profile' : 'Bumalik sa Profile'}
          </a>
          <h1
            className="directory-title"
            style={{
              margin: 0,
              fontFamily: 'var(--font-sans)',
              fontSize: 35,
              fontWeight: 600,
              lineHeight: 1.1,
            }}
          >
            {currentMeta.title}
          </h1>
          <p style={{ margin: '10px 0 0', fontSize: 15, lineHeight: 1.5, color: '#555' }}>
            {currentMeta.desc}
          </p>
        </div>

        {!currentMeta.allowed ? (
          <div
            style={{
              padding: 24,
              border: '1px solid #E5E5E5',
              background: '#FAFAFA',
              fontSize: 14,
              color: '#444',
            }}
          >
            {isEn
              ? 'You do not have permission to access this workspace.'
              : 'Wala kang pahintulot upang buksan ang pahinang ito.'}
          </div>
        ) : section === 'api' ? (
          <ApiKeysCard
            standalone
            isEn={isEn}
            getToken={getToken}
            userName={[user?.firstName, user?.lastName].filter(Boolean).join(' ')}
          />
        ) : section === 'newsletter' ? (
          <NewsletterStudioCard
            standalone
            isEn={isEn}
            getToken={getToken}
            defaultOpen
          />
        ) : section === 'roles' ? (
          (() => {
            const queryLower = teamQuery.trim().toLowerCase();
            const roleCounts = {
              staff: teamUsers.filter((u) => Boolean(u.role)).length,
              admin: teamUsers.filter((u) => u.role === 'admin').length,
              editor: teamUsers.filter((u) => u.role === 'editor').length,
              reviewer: teamUsers.filter((u) => u.role === 'reviewer').length,
              writer: teamUsers.filter((u) => u.role === 'writer').length,
              reader: teamUsers.filter((u) => !u.role).length,
            };
            const roleTabs: Array<{
              id: 'staff' | 'admin' | 'editor' | 'reviewer' | 'writer' | 'reader';
              label: string;
              count: number;
            }> = [
              { id: 'staff', label: isEn ? 'With roles' : 'May role', count: roleCounts.staff },
              { id: 'admin', label: 'Admin', count: roleCounts.admin },
              { id: 'editor', label: 'Editor', count: roleCounts.editor },
              { id: 'reviewer', label: 'Reviewer', count: roleCounts.reviewer },
              { id: 'writer', label: 'Writer', count: roleCounts.writer },
              { id: 'reader', label: 'Reader', count: roleCounts.reader },
            ];
            const filteredTeamUsers = teamUsers.filter((u) => {
              if (teamRoleFilter === 'staff' && !u.role) return false;
              if (teamRoleFilter === 'reader' && u.role) return false;
              if (
                teamRoleFilter !== 'staff' &&
                teamRoleFilter !== 'reader' &&
                u.role !== teamRoleFilter
              ) {
                return false;
              }
              if (queryLower) {
                return (
                  u.name.toLowerCase().includes(queryLower) ||
                  u.email.toLowerCase().includes(queryLower)
                );
              }
              return true;
            });

            return (
              <section
                className="profile-section"
                style={{
                  padding: '20px 22px',
                  border: '1px solid #E5E5E5',
                  borderTop: `2px solid ${ACCENT}`,
                  background: '#fff',
                }}
              >
                <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      loadTeamUsers(teamQuery);
                    }}
                    style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}
                  >
                    <input
                      type="search"
                      value={teamQuery}
                      onChange={(e) => setTeamQuery(e.target.value)}
                      placeholder={isEn ? 'Filter by name or email…' : 'Hanapin sa pangalan o email…'}
                      style={{
                        flex: '1 1 200px',
                        minHeight: 38,
                        padding: '0 12px',
                        border: '1px solid #D4D4D4',
                        fontFamily: 'inherit',
                        fontSize: 13,
                        background: '#fff',
                        boxSizing: 'border-box',
                      }}
                    />
                    <button
                      type="submit"
                      style={{
                        minHeight: 38,
                        padding: '0 16px',
                        border: 'none',
                        background: ACCENT,
                        color: '#fff',
                        fontFamily: 'inherit',
                        fontSize: 13,
                        fontWeight: 600,
                        cursor: 'pointer',
                      }}
                    >
                      {isEn ? 'Search' : 'Hanapin'}
                    </button>
                  </form>

                  <div
                    role="group"
                    className="volunteers-filter-pills"
                    aria-label={isEn ? 'Filter by role' : 'I-filter ayon sa role'}
                    style={{ gap: 6, borderBottom: 'none', alignItems: 'center' }}
                  >
                    {roleTabs.map((tab) => {
                      const active = teamRoleFilter === tab.id;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setTeamRoleFilter(tab.id)}
                          style={{
                            minHeight: 30,
                            padding: '0 10px',
                            border: `1px solid ${active ? ACCENT : '#D4D4D4'}`,
                            background: active ? ACCENT : '#FAFAFA',
                            color: active ? '#fff' : '#333',
                            fontFamily: 'inherit',
                            fontSize: 12,
                            fontWeight: 600,
                            cursor: 'pointer',
                          }}
                        >
                          {tab.label} ({tab.count})
                        </button>
                      );
                    })}
                  </div>

                  {teamNotice && (
                    <p style={{ margin: 0, fontSize: 13, fontWeight: 600, color: ACCENT }}>
                      {teamNotice}
                    </p>
                  )}

                  {teamLoading ? (
                    <p style={{ margin: 0, fontSize: 13, color: '#666' }}>
                      {isEn ? 'Loading accounts…' : 'Nilo-load ang mga account…'}
                    </p>
                  ) : filteredTeamUsers.length === 0 ? (
                    <p style={{ margin: 0, fontSize: 13, color: '#666' }}>
                      {isEn ? 'No matching accounts found.' : 'Walang nahanap na account.'}
                    </p>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                      {filteredTeamUsers.map((u) => (
                        <div
                          key={u.id}
                          style={{
                            display: 'flex',
                            flexWrap: 'wrap',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            gap: 12,
                            padding: '10px 12px',
                            background: '#FAFAFA',
                            border: '1px solid #E5E5E5',
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                            {u.imageUrl && (
                              <img
                                src={u.imageUrl}
                                alt=""
                                style={{ width: 32, height: 32, borderRadius: '50%', objectFit: 'cover' }}
                              />
                            )}
                            <div style={{ minWidth: 0 }}>
                              <p style={{ margin: 0, fontSize: 13, fontWeight: 600, color: '#111' }}>
                                {u.name}
                              </p>
                              <p style={{ margin: 0, fontSize: 12, color: '#555' }}>{u.email}</p>
                            </div>
                          </div>

                          <select
                            aria-label={`Role for ${u.email || u.name}`}
                            value={u.role || ''}
                            disabled={updatingUserId === u.id || u.id === user.id}
                            onChange={(e) => handleRoleChange(u.id, e.target.value)}
                            style={{
                              minHeight: 34,
                              padding: '0 10px',
                              border: '1px solid #D4D4D4',
                              background: '#fff',
                              fontFamily: 'inherit',
                              fontSize: 13,
                              fontWeight: 600,
                              color: u.role ? ACCENT : '#444',
                              cursor: u.id === user.id ? 'not-allowed' : 'pointer',
                            }}
                          >
                            <option value="">reader</option>
                            <option value="writer">writer</option>
                            <option value="reviewer">reviewer</option>
                            <option value="editor">editor</option>
                            <option value="admin">admin</option>
                          </select>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </section>
            );
          })()
        ) : section === 'inquiries' ? (
          <InquiriesAdminPanel lang={lang} getToken={getToken} />
        ) : (
          <VolunteersAdminPanel lang={lang} getToken={getToken} />
        )}
      </>
    );
  }

  return (
    <>
      {/* Top profile header */}
      <div
        className="profile-header"
        style={{
          paddingBottom: 24,
          borderBottom: '1px solid #E5E5E5',
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 20,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, minWidth: 0 }}>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, flex: 'none' }}>
            <img
              src={user.imageUrl}
              alt={displayName}
              className="profile-avatar"
              style={{
                width: 60,
                height: 60,
                borderRadius: '50%',
                objectFit: 'cover',
                border: '1px solid #E5E5E5',
                flex: 'none',
              }}
            />
            {canUploadAvatar && (
              <>
                <input
                  ref={avatarInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleAvatarUpload}
                  style={{ display: 'none' }}
                />
                <button
                  type="button"
                  disabled={uploadingAvatar}
                  onClick={() => avatarInputRef.current?.click()}
                  style={{
                    padding: '2px 8px',
                    border: '1px solid #D4D4D4',
                    background: '#fff',
                    color: '#111',
                    fontFamily: 'inherit',
                    fontSize: 11,
                    fontWeight: 600,
                    cursor: uploadingAvatar ? 'wait' : 'pointer',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {uploadingAvatar
                    ? isEn
                      ? 'Uploading…'
                      : 'Ina-upload…'
                    : isEn
                      ? 'Change photo'
                      : 'Palitan'}
                </button>
              </>
            )}
          </div>
          <div style={{ minWidth: 0 }}>
            <p
              style={{
                margin: '0 0 4px',
                fontSize: 11,
                fontWeight: 600,
                letterSpacing: '0.12em',
                textTransform: 'uppercase',
                color: ACCENT,
              }}
            >
              {isEn ? 'Account · BetterGov.ph' : 'Account · BetterGov.ph'}
            </p>
            <h1
              className="profile-title"
              style={{
                margin: 0,
                fontFamily: 'var(--font-sans)',
                fontSize: 30,
                fontWeight: 600,
                lineHeight: 1.12,
                letterSpacing: '-0.02em',
              }}
            >
              {displayName}
            </h1>
            <p
              className="profile-meta"
              style={{
                margin: '4px 0 0',
                fontSize: 14,
                color: '#555',
                overflowWrap: 'anywhere',
              }}
            >
              {primaryEmail}
              {joinedDate && (
                <span className="profile-joined">
                  {` · ${isEn ? 'Joined' : 'Sumali noong'} ${joinedDate}`}
                </span>
              )}
            </p>
            {avatarNotice && (
              <p
                role="status"
                style={{
                  margin: '6px 0 0',
                  fontSize: 12,
                  fontWeight: 600,
                  color: avatarNotice.isError ? '#C62828' : ACCENT,
                }}
              >
                {avatarNotice.text}
              </p>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={handleSignOut}
          style={{
            padding: 0,
            border: 'none',
            background: 'transparent',
            color: '#555',
            fontFamily: 'inherit',
            fontSize: 13,
            fontWeight: 600,
            textDecoration: 'underline',
            textUnderlineOffset: 3,
            cursor: 'pointer',
          }}
        >
          {isEn ? 'Sign out' : 'Mag-sign out'}
        </button>
      </div>

      <div className={canWrite || isReviewer || isAdmin ? 'profile-desktop-grid' : 'profile-reader-stack'} style={{ marginTop: 28 }}>
        <div className="profile-col-account" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>

      {/* Newsletter (Cloudflare D1) */}
      <section
        className="profile-section"
        style={{
          padding: '20px 22px',
          border: '1px solid #E5E5E5',
          borderTop: `2px solid ${ACCENT}`,
          background: '#fff',
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 16,
        }}
      >
        <div style={{ flex: '1 1 180px', minWidth: 0 }}>
          <h2
            style={{
              margin: '0 0 4px',
              fontFamily: 'var(--font-sans)',
              fontSize: 18,
              fontWeight: 600,
            }}
          >
            {isEn ? 'The CivicTech Journal Weekly' : 'Ang CivicTech Journal Weekly'}
          </h2>
          <p style={{ margin: 0, fontSize: 14, lineHeight: 1.5, color: '#555' }}>
            {nlActive
              ? isEn
                ? `Subscribed with ${primaryEmail}.`
                : `Naka-subscribe gamit ang ${primaryEmail}.`
              : isEn
                ? "Friday editors' picks on digital government & open data."
                : 'Mga piling ulat tuwing Biyernes tungkol sa digital na gobyerno.'}
          </p>
        </div>
        <button
          type="button"
          className="profile-cta"
          disabled={nlBusy}
          onClick={handleToggleNewsletter}
          style={{
            flex: 'none',
            minHeight: 40,
            padding: '0 18px',
            border: nlActive ? '1px solid #D4D4D4' : canPublish ? `1px solid ${ACCENT}` : 'none',
            background: nlActive ? '#fff' : canPublish ? '#fff' : ACCENT,
            color: nlActive ? '#111' : canPublish ? ACCENT : '#fff',
            fontFamily: 'inherit',
            fontSize: 13,
            fontWeight: 600,
            cursor: nlBusy ? 'wait' : 'pointer',
            whiteSpace: 'nowrap',
          }}
        >
          {nlBusy
            ? isEn
              ? 'Updating…'
              : 'Ina-update…'
            : nlActive
              ? isEn
                ? 'Unsubscribe'
                : 'Mag-unsubscribe'
              : isEn
                ? 'Subscribe'
                : 'Mag-subscribe'}
        </button>
      </section>

      {/* Profile & security (compact) */}
      <section
        className="profile-section"
        style={{
          padding: '20px 22px',
          border: '1px solid #E5E5E5',
          borderTop: `2px solid ${ACCENT}`,
          background: '#fff',
        }}
      >
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 14,
          }}
        >
          <div>
            <h2
              style={{
                margin: '0 0 4px',
                fontFamily: 'var(--font-sans)',
                fontSize: 18,
                fontWeight: 600,
              }}
            >
              {isEn ? 'Profile & security' : 'Profile at seguridad'}
            </h2>
            <p style={{ margin: 0, fontSize: 14, lineHeight: 1.5, color: '#555' }}>
              {connectedProviders
                ? isEn
                  ? `Connected via ${connectedProviders}.`
                  : `Nakakonekta gamit ang ${connectedProviders}.`
                : isEn
                  ? 'Name, password, and active sessions.'
                  : 'Pangalan, password, at mga aktibong session.'}
            </p>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 18 }}>
            <button
              type="button"
              onClick={() => {
                setEditingName((prev) => !prev);
                setNotice(null);
              }}
              style={{
                padding: 0,
                border: 'none',
                background: 'transparent',
                color: '#111',
                fontFamily: 'inherit',
                fontSize: 13,
                fontWeight: 600,
                textDecoration: 'underline',
                textUnderlineOffset: 3,
                cursor: 'pointer',
              }}
            >
              {editingName
                ? isEn
                  ? 'Cancel'
                  : 'Kanselahin'
                : canPublish
                  ? isEn
                    ? 'Edit profile'
                    : 'I-edit ang profile'
                  : isEn
                    ? 'Edit name'
                    : 'I-edit ang pangalan'}
            </button>
            <button
              type="button"
              onClick={() => openUserProfile()}
              style={{
                padding: 0,
                border: 'none',
                background: 'transparent',
                color: ACCENT,
                fontFamily: 'inherit',
                fontSize: 13,
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              {isEn ? 'Security settings →' : 'Seguridad →'}
            </button>
          </div>
        </div>

        {notice && !editingName && (
          <p
            role="status"
            style={{
              margin: '12px 0 0',
              fontSize: 13,
              fontWeight: 600,
              color: notice.isError ? '#C62828' : ACCENT,
            }}
          >
            {notice.text}
          </p>
        )}

        {editingName && (
          <form
            onSubmit={handleSave}
            style={{
              marginTop: 20,
              padding: 20,
              border: '1px solid #E5E5E5',
              background: '#FAFAFA',
              display: 'flex',
              flexDirection: 'column',
              gap: 14,
            }}
          >
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 200px), 1fr))',
                gap: 14,
              }}
            >
              <div>
                <label
                  htmlFor="profile-first-name"
                  style={{
                    display: 'block',
                    marginBottom: 6,
                    fontSize: 12,
                    fontWeight: 600,
                    color: '#222',
                  }}
                >
                  {isEn ? 'First name' : 'Unang pangalan'}
                </label>
                <input
                  id="profile-first-name"
                  type="text"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  style={{
                    width: '100%',
                    minHeight: 40,
                    padding: '0 12px',
                    border: '1px solid #D4D4D4',
                    background: '#fff',
                    fontFamily: 'inherit',
                    fontSize: 14,
                    color: '#111',
                    boxSizing: 'border-box',
                  }}
                />
              </div>

              <div>
                <label
                  htmlFor="profile-last-name"
                  style={{
                    display: 'block',
                    marginBottom: 6,
                    fontSize: 12,
                    fontWeight: 600,
                    color: '#222',
                  }}
                >
                  {isEn ? 'Last name' : 'Apelyido'}
                </label>
                <input
                  id="profile-last-name"
                  type="text"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  style={{
                    width: '100%',
                    minHeight: 40,
                    padding: '0 12px',
                    border: '1px solid #D4D4D4',
                    background: '#fff',
                    fontFamily: 'inherit',
                    fontSize: 14,
                    color: '#111',
                    boxSizing: 'border-box',
                  }}
                />
              </div>
            </div>

            {canWrite && (
              <div>
                <label
                  htmlFor="profile-author-bio"
                  style={{
                    display: 'block',
                    marginBottom: 6,
                    fontSize: 12,
                    fontWeight: 600,
                    color: '#222',
                  }}
                >
                  {isEn ? 'Writer bio (shown under your articles)' : 'Bio ng manunulat (makikita sa iyong mga artikulo)'}
                </label>
                <textarea
                  id="profile-author-bio"
                  rows={2}
                  maxLength={240}
                  value={authorBio}
                  onChange={(e) => setAuthorBio(e.target.value)}
                  placeholder={
                    isEn
                      ? 'Short bio — your beat, background, or organization…'
                      : 'Maikling bio — iyong paksa o organisasyon…'
                  }
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    border: '1px solid #D4D4D4',
                    background: '#fff',
                    fontFamily: 'inherit',
                    fontSize: 14,
                    color: '#111',
                    boxSizing: 'border-box',
                    resize: 'vertical',
                  }}
                />
              </div>
            )}

            <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
              <button
                type="submit"
                disabled={saving}
                style={{
                  minHeight: 40,
                  padding: '0 18px',
                  border: 'none',
                  background: ACCENT,
                  color: '#fff',
                  fontFamily: 'inherit',
                  fontSize: 13,
                  fontWeight: 600,
                  cursor: saving ? 'wait' : 'pointer',
                  opacity: saving ? 0.7 : 1,
                }}
              >
                {saving
                  ? isEn
                    ? 'Saving…'
                    : 'Sine-save…'
                  : isEn
                    ? 'Save changes'
                    : 'I-save ang pagbabago'}
              </button>
              {notice && (
                <span
                  role="status"
                  style={{
                    fontSize: 13,
                    fontWeight: 600,
                    color: notice.isError ? '#C62828' : ACCENT,
                  }}
                >
                  {notice.text}
                </span>
              )}
            </div>
          </form>
        )}
      </section>
        </div>

        {(canWrite || isReviewer || isAdmin) && (
          <div className="profile-col-workspace" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            {isReviewer && (
              <section
                className="profile-section"
                style={{
                  padding: '20px 22px',
                  border: '1px solid #E5E5E5',
                  borderTop: `2px solid ${ACCENT}`,
                  background: '#fff',
                  display: 'flex',
                  flexWrap: 'wrap',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 16,
                }}
              >
                <div style={{ maxWidth: 420 }}>
                  <h2
                    style={{
                      margin: '0 0 4px',
                      fontFamily: 'var(--font-sans)',
                      fontSize: 21,
                      fontWeight: 500,
                    }}
                  >
                    {isEn ? 'Editorial Review Queue' : 'Pila ng Pagre-review'}
                  </h2>
                  <p style={{ margin: 0, fontSize: 13, lineHeight: 1.5, color: '#555' }}>
                    {isEn
                      ? 'Inspect submitted stories, request changes, or tag articles as ready to publish.'
                      : 'Suriin ang mga isinumiteng artikulo, humiling ng pagbabago, o i-tag bilang handa nang i-publish.'}
                  </p>
                </div>
                <a
                  href="/archive/pending"
                  onClick={(e) => {
                    e.preventDefault();
                    window.history.pushState(null, '', '/archive/pending');
                    window.dispatchEvent(new PopStateEvent('popstate'));
                    window.scrollTo({ top: 0 });
                  }}
                  className="profile-cta"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    minHeight: 40,
                    padding: '0 18px',
                    background: ACCENT,
                    color: '#fff',
                    fontFamily: 'inherit',
                    fontSize: 13,
                    fontWeight: 600,
                    whiteSpace: 'nowrap',
                  }}
                >
                  {isEn ? 'Open review queue' : 'Buksan ang queue'}
                </a>
              </section>
            )}
            {/* Newsroom Studio (admin / editor / writer) */}
            {canWrite && onOpenWrite && (
              <section
                className="profile-section"
                style={{
                  padding: '20px 22px',
                  border: '1px solid #E5E5E5',
                  borderTop: `2px solid ${ACCENT}`,
                  background: '#fff',
                  display: 'flex',
                  flexWrap: 'wrap',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 16,
                }}
              >
                <div style={{ maxWidth: 420 }}>
                  <h2
                    style={{
                      margin: '0 0 4px',
                      fontFamily: 'var(--font-sans)',
                      fontSize: 18,
                      fontWeight: 600,
                    }}
                  >
                    Newsroom Studio
                  </h2>
                  <p style={{ margin: 0, fontSize: 14, lineHeight: 1.5, color: '#555' }}>
                    {isEn
                      ? `Signed in as ${role}. Write and publish articles.`
                      : `Naka-sign in bilang ${role}. Sumulat at mag-publish ng artikulo.`}
                  </p>
                </div>
                <a
                  href="/write"
                  className="profile-cta"
                  onClick={(e: MouseEvent<HTMLAnchorElement>) => {
                    e.preventDefault();
                    onOpenWrite();
                  }}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    minHeight: 40,
                    padding: '0 18px',
                    background: ACCENT,
                    color: '#fff',
                    fontSize: 13,
                    fontWeight: 600,
                    whiteSpace: 'nowrap',
                  }}
                >
                  <span className="profile-desktop-only">
                    {isEn ? 'Manage articles →' : 'Pamahalaan ang artikulo →'}
                  </span>
                  <span className="profile-mobile-only">
                    {isEn ? 'Write & manage articles →' : 'Sumulat at pamahalaan ang artikulo →'}
                  </span>
                </a>
              </section>
            )}

      {canWrite && (
        <ApiKeysCard
          isEn={isEn}
          getToken={getToken}
          userName={[user?.firstName, user?.lastName].filter(Boolean).join(" ")}
          onOpenPage={navigateSection("api")}
        />
      )}

      {/* Team roles (admin only) */}
      {isAdmin && (
        <section
          className="profile-section"
          style={{
            padding: "20px 22px",
            border: "1px solid #E5E5E5",
            borderTop: `2px solid ${ACCENT}`,
            background: "#fff",
          }}
        >
          <div
            className="profile-nl-header"
            style={{
              display: "flex",
              flexWrap: "wrap",
              justifyContent: "space-between",
              alignItems: "center",
              gap: 14,
            }}
          >
            <div style={{ flex: "1 1 200px", minWidth: 0 }}>
              <h2
                style={{
                  margin: "0 0 4px",
                  fontFamily: 'var(--font-sans)',
                  fontSize: 18,
                  fontWeight: 600,
                }}
              >
                {isEn ? "Team roles" : "Mga role ng team"}
              </h2>
              <p style={{ margin: 0, fontSize: 14, lineHeight: 1.5, color: "#555" }}>
                {isEn
                  ? "Promote writers, editors, or admins."
                  : "Mag-promote ng mga writer, editor, o admin."}
              </p>
            </div>

            <a
              href="/profile/roles"
              className="btn-press"
              onClick={navigateSection("roles")}
              style={{
                flex: "none",
                width: 170,
                minHeight: 36,
                padding: "0 14px",
                border: "1px solid #D4D4D4",
                background: "#fff",
                color: "#111",
                fontFamily: "inherit",
                fontSize: 13,
                fontWeight: 600,
                whiteSpace: "nowrap",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                boxSizing: "border-box",
              }}
            >
              {isEn ? "Manage team roles" : "Pamahalaan ang team roles"}
            </a>
          </div>
        </section>
      )}

      {/* Homepage Banners (admin only) */}
      {isAdmin && (
        <section
          className="profile-section"
          style={{
            padding: "20px 22px",
            border: "1px solid #E5E5E5",
            borderTop: `2px solid ${ACCENT}`,
            background: "#fff",
          }}
        >
          <div
            className="profile-nl-header"
            style={{
              display: "flex",
              flexWrap: "wrap",
              justifyContent: "space-between",
              alignItems: "center",
              gap: 14,
            }}
          >
            <div style={{ flex: "1 1 200px", minWidth: 0 }}>
              <h2
                style={{
                  margin: "0 0 4px",
                  fontFamily: 'var(--font-sans)',
                  fontSize: 18,
                  fontWeight: 600,
                }}
              >
                {isEn ? "Volunteer signups" : "Mga nagboluntaryo"}
              </h2>
              <p style={{ margin: 0, fontSize: 14, lineHeight: 1.5, color: "#555" }}>
                {isEn
                  ? "Track prospective volunteer writers and reporters who signed up at /volunteer."
                  : "Subaybayan ang mga nag-apply na boluntaryong manunulat at reporter."}
              </p>
            </div>

            <a
              href="/profile/volunteers"
              className="btn-press"
              onClick={navigateSection("volunteers")}
              style={{
                flex: "none",
                width: 170,
                minHeight: 36,
                padding: "0 14px",
                border: "1px solid #D4D4D4",
                background: "#fff",
                color: "#111",
                fontFamily: "inherit",
                fontSize: 13,
                fontWeight: 600,
                whiteSpace: "nowrap",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                boxSizing: "border-box",
              }}
            >
              {isEn ? "Manage volunteers" : "Pamahalaan"}
            </a>
          </div>
        </section>
      )}

      {isAdmin && (
        <section
          className="profile-section"
          style={{
            marginTop: 20,
            padding: "20px 22px",
            border: "1px solid #E5E5E5",
            borderTop: `2px solid ${ACCENT}`,
            background: "#fff",
          }}
        >
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              justifyContent: "space-between",
              alignItems: "center",
              gap: 14,
            }}
          >
            <div style={{ flex: "1 1 200px", minWidth: 0 }}>
              <h2
                style={{
                  margin: "0 0 4px",
                  fontFamily: 'var(--font-sans)',
                  fontSize: 18,
                  fontWeight: 600,
                }}
              >
                {isEn ? "Contact inquiries" : "Mga mensahe sa contact"}
              </h2>
              <p style={{ margin: 0, fontSize: 14, lineHeight: 1.5, color: "#555" }}>
                {isEn
                  ? "Review messages submitted through the /contact form."
                  : "Suriin ang mga mensaheng ipinadala sa /contact."}
              </p>
            </div>

            <a
              href="/inquiries"
              className="btn-press"
              onClick={navigateSection("inquiries")}
              style={{
                flex: "none",
                width: 170,
                minHeight: 36,
                padding: "0 14px",
                border: "1px solid #D4D4D4",
                background: "#fff",
                color: "#111",
                fontFamily: "inherit",
                fontSize: 13,
                fontWeight: 600,
                whiteSpace: "nowrap",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                boxSizing: "border-box",
              }}
            >
              {isEn ? "Manage inquiries" : "Pamahalaan"}
            </a>
          </div>
        </section>
      )}

      {/* Newsletter Studio (admin / editor) */}
      {canPublish && (
        <NewsletterStudioCard
          isEn={isEn}
          getToken={getToken}
          defaultOpen={false}
          onOpenPage={navigateSection("newsletter")}
        />
      )}
          </div>
        )}
      </div>
    </>
  );
}

function NewsletterStudioCard({
  isEn,
  getToken,
  defaultOpen,
  standalone,
  onOpenPage,
}: {
  isEn: boolean;
  getToken: () => Promise<string | null>;
  defaultOpen: boolean;
  standalone?: boolean;
  onOpenPage?: (e: MouseEvent<HTMLAnchorElement>) => void;
}) {
  const open = Boolean(standalone || defaultOpen);
  const [loading, setLoading] = useState(false);
  const [activeCount, setActiveCount] = useState<number | null>(null);
  const [configured, setConfigured] = useState(false);
  const [stories, setStories] = useState<CachedArticleItem[]>(() => readCachedD1Articles() ?? []);
  const [selectedSlugs, setSelectedSlugs] = useState<string[]>(() =>
    (readCachedD1Articles() ?? []).slice(0, 3).map((a) => a.slug)
  );
  const [subject, setSubject] = useState('CivicTech Journal Weekly Briefing');
  const [intro, setIntro] = useState(
    'Here are the latest stories on Philippine open data, public budgets, and digital government.'
  );
  const [testEmail, setTestEmail] = useState('');
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const loadStudio = async () => {
    setLoading(true);
    try {
      const token = await getToken();
      const [statsRes, artRes] = await Promise.all([
        fetch('/api/newsletter/send', {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        }),
        fetch('/api/articles'),
      ]);
      if (statsRes.ok) {
        const stats = (await statsRes.json()) as {
          activeCount?: number;
          configured?: boolean;
        };
        setActiveCount(stats.activeCount ?? 0);
        setConfigured(Boolean(stats.configured));
      }
      if (artRes.ok) {
        const artData = (await artRes.json()) as { ok?: boolean; articles?: D1ApiArticle[] };
        if (artData.ok && artData.articles) {
          const d1 = artData.articles.map(mapD1RowToArticle);
          setStories(d1);
          setSelectedSlugs(d1.slice(0, 3).map((a) => a.slug));
        }
      }
    } catch {
      // ignore on plain Vite dev
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (defaultOpen) {
      loadStudio();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [defaultOpen]);

  const toggleSlug = (slug: string) => {
    setSelectedSlugs((prev) =>
      prev.includes(slug) ? prev.filter((s) => s !== slug) : prev.length < 5 ? [...prev, slug] : prev
    );
  };

  const buildIssuePayload = () => {
    const origin = window.location.origin;
    const picked = stories.filter((s) => selectedSlugs.includes(s.slug));
    return renderNewsletterIssue(origin, subject, intro, picked);
  };

  const handleSend = async (isTest: boolean) => {
    setNotice(null);
    if (isTest && !testEmail.trim()) {
      setNotice(isEn ? 'Enter a test email address first.' : 'Maglagay muna ng test email.');
      return;
    }
    setSending(true);
    try {
      const token = await getToken();
      const payload = buildIssuePayload();
      const res = await fetch('/api/newsletter/send', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          ...payload,
          ...(isTest ? { testEmail: testEmail.trim() } : {}),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        sent?: number;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setNotice(data.error || (isEn ? 'Could not send newsletter.' : 'Hindi maipadala ang newsletter.'));
        return;
      }
      setNotice(
        isTest
          ? isEn
            ? `Test email sent to ${testEmail.trim()}.`
            : `Naipadala ang test email sa ${testEmail.trim()}.`
          : isEn
            ? `Broadcast sent to ${data.sent ?? 0} subscriber(s).`
            : `Naipadala sa ${data.sent ?? 0} subscriber.`
      );
    } catch {
      setNotice(isEn ? 'Network error sending newsletter.' : 'May error sa pagpapadala.');
    } finally {
      setSending(false);
    }
  };

  const handleDownloadCsv = async () => {
    setNotice(null);
    try {
      const token = await getToken();
      const res = await fetch('/api/newsletter/send?format=csv', {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) {
        setNotice(isEn ? 'Could not export CSV.' : 'Hindi ma-export ang CSV.');
        return;
      }
      const csv = await res.text();
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'civictech-subscribers.csv';
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      setNotice(isEn ? 'Network error exporting CSV.' : 'May error sa pag-export.');
    }
  };

  return (
    <section
      className="profile-section"
      style={{
        border: '1px solid #E5E5E5',
        borderTop: `2px solid ${ACCENT}`,
        background: '#fff',
        padding: '20px 22px',
      }}
    >
      <div
        className="profile-nl-header"
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
        }}
      >
        <div style={{ flex: '1 1 160px', minWidth: 0 }}>
          <h2
            style={{
              margin: '0 0 4px',
              fontFamily: 'var(--font-sans)',
              fontSize: 18,
              fontWeight: 600,
            }}
          >
            {isEn ? 'Newsletter Studio' : 'Studio ng Newsletter'}
          </h2>
          <p style={{ margin: 0, fontSize: 14, lineHeight: 1.5, color: '#555' }}>
            {activeCount !== null
              ? `${activeCount} ${isEn ? 'active subscribers' : 'aktibong subscriber'}`
              : isEn
                ? 'Compose & send issues or export subscribers.'
                : 'Gumawa at magpadala ng isyu o mag-export ng subscribers.'}
          </p>
        </div>
        <div className="profile-nl-actions" style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={handleDownloadCsv}
            style={{
              width: 170,
              minHeight: 36,
              padding: '0 14px',
              border: '1px solid #D4D4D4',
              background: '#fff',
              color: '#111',
              fontFamily: 'inherit',
              fontSize: 13,
              fontWeight: 600,
              whiteSpace: 'nowrap',
              textAlign: 'center',
              cursor: 'pointer',
            }}
          >
            {isEn ? 'Export CSV' : 'I-export ang CSV'}
          </button>
          {!standalone && (
            <a
              href="/profile/newsletter"
              className="btn-press"
              onClick={onOpenPage}
              style={{
                width: 170,
                minHeight: 36,
                padding: '0 14px',
                border: '1px solid #D4D4D4',
                background: '#fff',
                color: '#111',
                fontFamily: 'inherit',
                fontSize: 13,
                fontWeight: 600,
                whiteSpace: 'nowrap',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxSizing: 'border-box',
              }}
            >
              {isEn ? 'Compose issue' : 'Gumawa ng isyu'}
            </a>
          )}
        </div>
      </div>

      {open && (
        <div style={{ marginTop: 14, paddingTop: 14, borderTop: '1px solid #EFEFEF', display: 'flex', flexDirection: 'column', gap: 12 }}>
          {loading ? (
            <p style={{ margin: 0, fontSize: 13, color: '#666' }}>
              {isEn ? 'Loading subscribers & stories…' : 'Nilo-load…'}
            </p>
          ) : (
            <>
              {!configured && (
                <p style={{ margin: 0, fontSize: 12, color: '#991B1B' }}>
                  {isEn
                    ? 'RESEND_API_KEY is not configured yet on this environment.'
                    : 'Hindi pa naka-configure ang RESEND_API_KEY.'}
                </p>
              )}
              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 600, marginBottom: 4 }}>
                  {isEn ? 'Email Subject' : 'Pamagat ng Email'}
                </label>
                <input
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  style={{ width: '100%', padding: '8px 10px', border: '1px solid #D4D4D4', fontFamily: 'inherit', fontSize: 13, boxSizing: 'border-box' }}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 600, marginBottom: 4 }}>
                  {isEn ? 'Intro Note' : 'Pambungad'}
                </label>
                <textarea
                  rows={2}
                  value={intro}
                  onChange={(e) => setIntro(e.target.value)}
                  style={{ width: '100%', padding: '8px 10px', border: '1px solid #D4D4D4', fontFamily: 'inherit', fontSize: 13, boxSizing: 'border-box' }}
                />
              </div>
              <div>
                <p style={{ margin: '0 0 6px', fontSize: 12, fontWeight: 600 }}>
                  {isEn ? 'Select up to 5 stories to include:' : 'Pumili ng hanggang 5 artikulo:'}
                </p>
                <div style={{ maxHeight: 160, overflowY: 'auto', border: '1px solid #E5E5E5', padding: 8, display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {stories.slice(0, 20).map((s) => (
                    <label key={s.slug} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, cursor: 'pointer' }}>
                      <input
                        type="checkbox"
                        checked={selectedSlugs.includes(s.slug)}
                        onChange={() => toggleSlug(s.slug)}
                      />
                      <span>{s.title.en}</span>
                    </label>
                  ))}
                </div>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
                <input
                  type="email"
                  value={testEmail}
                  onChange={(e) => setTestEmail(e.target.value)}
                  placeholder="test@example.com"
                  style={{ flex: '1 1 200px', padding: '8px 10px', border: '1px solid #D4D4D4', fontFamily: 'inherit', fontSize: 13 }}
                />
                <button
                  type="button"
                  disabled={sending}
                  onClick={() => handleSend(true)}
                  style={{
                    minHeight: 36,
                    padding: '0 14px',
                    border: '1px solid #111',
                    background: '#fff',
                    color: '#111',
                    fontFamily: 'inherit',
                    fontSize: 12,
                    fontWeight: 600,
                    cursor: sending ? 'wait' : 'pointer',
                  }}
                >
                  {isEn ? 'Send test' : 'Magpadala ng test'}
                </button>
                <button
                  type="button"
                  disabled={sending}
                  onClick={() => handleSend(false)}
                  style={{
                    minHeight: 36,
                    padding: '0 16px',
                    border: 'none',
                    background: ACCENT,
                    color: '#fff',
                    fontFamily: 'inherit',
                    fontSize: 12,
                    fontWeight: 600,
                    cursor: sending ? 'wait' : 'pointer',
                  }}
                >
                  {sending
                    ? isEn
                      ? 'Sending…'
                      : 'Ipinapadala…'
                    : isEn
                      ? `Send to ${activeCount ?? 0} subscribers`
                      : `Ipadala sa ${activeCount ?? 0} subscriber`}
                </button>
              </div>
              {notice && (
                <p style={{ margin: 0, fontSize: 12, fontWeight: 600, color: ACCENT }}>
                  {notice}
                </p>
              )}
            </>
          )}
        </div>
      )}
    </section>
  );
}

interface ApiKeyItem {
  id: number;
  label: string;
  key_prefix: string;
  role: string;
  last_used_at: string | null;
  created_at: string;
}

function ApiKeysCard({
  isEn,
  getToken,
  userName,
  standalone,
  onOpenPage,
}: {
  isEn: boolean;
  getToken: () => Promise<string | null>;
  userName: string;
  standalone?: boolean;
  onOpenPage?: (e: MouseEvent<HTMLAnchorElement>) => void;
}) {
  const [open, setOpen] = useState(Boolean(standalone));
  const [loading, setLoading] = useState(false);
  const [keys, setKeys] = useState<ApiKeyItem[]>([]);
  const [label, setLabel] = useState('');
  const [creating, setCreating] = useState(false);
  const [newPlaintext, setNewPlaintext] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState(false);
  const [copiedMcp, setCopiedMcp] = useState(false);
  const [showDocs, setShowDocs] = useState(false);
  const [notice, setNotice] = useState<{ text: string; isError: boolean } | null>(null);

  useEffect(() => {
    if (standalone) {
      setOpen(true);
      loadKeys();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [standalone]);

  useEffect(() => {
    if (!showDocs) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowDocs(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showDocs]);

  const mcpEndpoint =
    typeof window !== 'undefined' ? `${window.location.origin}/api/mcp` : 'https://civictech.ph/api/mcp';

  const mcpConfigSnippet = JSON.stringify(
    {
      mcpServers: {
        'civictech-ph': {
          url: mcpEndpoint,
          headers: {
            Authorization: `Bearer ${newPlaintext || '<YOUR_API_KEY>'}`,
          },
        },
      },
    },
    null,
    2
  );

  const loadKeys = async () => {
    setLoading(true);
    setNotice(null);
    try {
      const token = await getToken();
      const res = await fetch('/api/keys', {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        keys?: ApiKeyItem[];
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setNotice({
          text: data.error || (isEn ? 'Could not load API keys.' : 'Hindi ma-load ang mga API key.'),
          isError: true,
        });
        return;
      }
      setKeys(data.keys ?? []);
    } catch {
      setNotice({
        text: isEn ? 'Network error loading API keys.' : 'May error sa pag-load ng API keys.',
        isError: true,
      });
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    setCreating(true);
    setNotice(null);
    setNewPlaintext(null);
    setCopiedKey(false);
    try {
      const token = await getToken();
      const res = await fetch('/api/keys', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          label: label.trim() || 'AI Client',
          userName,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        key?: ApiKeyItem;
        plaintextKey?: string;
        error?: string;
      };
      if (!res.ok || !data.ok || !data.plaintextKey) {
        setNotice({
          text: data.error || (isEn ? 'Could not generate API key.' : 'Hindi makagawa ng API key.'),
          isError: true,
        });
        return;
      }
      setNewPlaintext(data.plaintextKey);
      setLabel('');
      if (data.key) {
        setKeys((prev) => [data.key!, ...prev]);
      } else {
        await loadKeys();
      }
    } catch {
      setNotice({
        text: isEn ? 'Network error creating API key.' : 'May error sa paggawa ng API key.',
        isError: true,
      });
    } finally {
      setCreating(false);
    }
  };

  const handleRevoke = async (id: number) => {
    setNotice(null);
    try {
      const token = await getToken();
      const res = await fetch(`/api/keys?id=${id}`, {
        method: 'DELETE',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setNotice({
          text: data.error || (isEn ? 'Could not revoke API key.' : 'Hindi ma-revoke ang API key.'),
          isError: true,
        });
        return;
      }
      setKeys((prev) => prev.filter((k) => k.id !== id));
    } catch {
      setNotice({
        text: isEn ? 'Network error revoking API key.' : 'May error sa pag-revoke ng API key.',
        isError: true,
      });
    }
  };

  const copyText = (text: string, which: 'key' | 'mcp') => {
    navigator.clipboard?.writeText(text).then(() => {
      if (which === 'key') {
        setCopiedKey(true);
        setTimeout(() => setCopiedKey(false), 2000);
      } else {
        setCopiedMcp(true);
        setTimeout(() => setCopiedMcp(false), 2000);
      }
    });
  };

  return (
    <section
      className="profile-section"
      style={{
        padding: '20px 22px',
        border: '1px solid #E5E5E5',
        borderTop: `2px solid ${ACCENT}`,
        background: '#fff',
        minWidth: 0,
        maxWidth: '100%',
        boxSizing: 'border-box',
      }}
    >
      <div
        className="profile-nl-header"
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 14,
        }}
      >
        <div style={{ flex: '1 1 200px', minWidth: 0 }}>
          <h2
            style={{
              margin: '0 0 4px',
              fontFamily: 'var(--font-sans)',
              fontSize: 18,
              fontWeight: 600,
            }}
          >
            {isEn ? 'API Keys & MCP' : 'Mga API Key at MCP'}
          </h2>
          <p style={{ margin: 0, fontSize: 14, lineHeight: 1.5, color: '#555' }}>
            {isEn
              ? 'Generate an API key to publish or edit articles from AI clients via MCP.'
              : 'Gumawa ng API key upang makapag-publish o makapag-edit mula sa mga AI client gamit ang MCP.'}
          </p>
        </div>
        {!standalone && (
          <a
            href="/profile/api"
            className="btn-press"
            onClick={onOpenPage}
            style={{
              flex: 'none',
              width: 170,
              minHeight: 36,
              padding: '0 14px',
              border: '1px solid #D4D4D4',
              background: '#fff',
              color: '#111',
              fontFamily: 'inherit',
              fontSize: 13,
              fontWeight: 600,
              whiteSpace: 'nowrap',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxSizing: 'border-box',
            }}
          >
            {isEn ? 'Manage API keys' : 'Pamahalaan ang API keys'}
          </a>
        )}
      </div>

      {open && (
        <div
          style={{
            marginTop: 18,
            paddingTop: 16,
            borderTop: '1px solid #EFEFEF',
            display: 'flex',
            flexDirection: 'column',
            gap: 16,
            minWidth: 0,
          }}
        >
          <form
            onSubmit={handleCreate}
            style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}
          >
            <input
              type="text"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder={isEn ? 'Key label (e.g. Claude Desktop, Cursor)' : 'Pangalan ng key (hal. Claude)'}
              maxLength={60}
              style={{
                flex: '1 1 220px',
                minWidth: 0,
                minHeight: 40,
                padding: '0 12px',
                border: '1px solid #D4D4D4',
                fontFamily: 'inherit',
                fontSize: 13,
                boxSizing: 'border-box',
              }}
            />
            <button
              type="submit"
              disabled={creating}
              style={{
                minHeight: 40,
                padding: '0 18px',
                border: 'none',
                background: ACCENT,
                color: '#fff',
                fontFamily: 'inherit',
                fontSize: 13,
                fontWeight: 600,
                cursor: creating ? 'wait' : 'pointer',
                opacity: creating ? 0.7 : 1,
                whiteSpace: 'nowrap',
              }}
            >
              {creating
                ? isEn
                  ? 'Generating…'
                  : 'Ginagawa…'
                : isEn
                  ? 'Generate API key'
                  : 'Gumawa ng API key'}
            </button>
          </form>

          {newPlaintext && (
            <div
              role="status"
              style={{
                padding: 14,
                background: '#F4F6FA',
                border: `1px solid ${ACCENT}`,
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
              }}
            >
              <p style={{ margin: 0, fontSize: 12, fontWeight: 700, color: ACCENT }}>
                {isEn
                  ? 'Copy your API key now — it will not be shown again:'
                  : 'Kopyahin ang iyong API key ngayon — hindi na ito ipapakita muli:'}
              </p>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                <code
                  style={{
                    flex: '1 1 220px',
                    minWidth: 0,
                    padding: '8px 10px',
                    background: '#fff',
                    border: '1px solid #D9E2F2',
                    fontSize: 12.5,
                    wordBreak: 'break-all',
                  }}
                >
                  {newPlaintext}
                </code>
                <button
                  type="button"
                  onClick={() => copyText(newPlaintext, 'key')}
                  style={{
                    minHeight: 36,
                    padding: '0 14px',
                    border: 'none',
                    background: ACCENT,
                    color: '#fff',
                    fontFamily: 'inherit',
                    fontSize: 12,
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  {copiedKey ? (isEn ? 'Copied!' : 'Nakopya!') : isEn ? 'Copy key' : 'Kopyahin'}
                </button>
              </div>
            </div>
          )}

          {notice && (
            <p
              role="alert"
              style={{
                margin: 0,
                fontSize: 12,
                fontWeight: 600,
                color: notice.isError ? '#C62828' : ACCENT,
              }}
            >
              {notice.text}
            </p>
          )}

          {loading ? (
            <p style={{ margin: 0, fontSize: 13, color: '#666' }}>
              {isEn ? 'Loading keys…' : 'Nilo-load ang mga key…'}
            </p>
          ) : keys.length === 0 ? (
            <p style={{ margin: 0, fontSize: 13, color: '#666' }}>
              {isEn
                ? 'No active API keys yet. Generate one above to connect an AI client.'
                : 'Wala pang aktibong API key.'}
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {keys.map((k) => (
                <div
                  key={k.id}
                  style={{
                    padding: '10px 12px',
                    border: '1px solid #E5E5E5',
                    background: '#FAFAFA',
                    display: 'flex',
                    flexWrap: 'wrap',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 10,
                  }}
                >
                  <div style={{ minWidth: 0, flex: '1 1 200px' }}>
                    <p style={{ margin: 0, fontSize: 13, fontWeight: 600, color: '#111' }}>
                      {k.label}{' '}
                      <code style={{ fontWeight: 400, fontSize: 12, color: '#555' }}>
                        {k.key_prefix}…
                      </code>
                    </p>
                    <p style={{ margin: '2px 0 0', fontSize: 11.5, color: '#666' }}>
                      {isEn ? 'Created:' : 'Ginawa:'} {k.created_at.slice(0, 10)}
                      {k.last_used_at
                        ? ` · ${isEn ? 'Last used:' : 'Huling ginamit:'} ${k.last_used_at.slice(0, 10)}`
                        : ` · ${isEn ? 'Never used' : 'Hindi pa nagagamit'}`}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRevoke(k.id)}
                    style={{
                      minHeight: 32,
                      padding: '0 12px',
                      border: '1px solid #D4D4D4',
                      background: '#fff',
                      color: '#C62828',
                      fontFamily: 'inherit',
                      fontSize: 12,
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    {isEn ? 'Revoke' : 'I-revoke'}
                  </button>
                </div>
              ))}
            </div>
          )}

          <div
            style={{
              padding: 14,
              background: '#FAFAFA',
              border: '1px solid #E5E5E5',
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
              minWidth: 0,
              maxWidth: '100%',
              boxSizing: 'border-box',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <span style={{ fontSize: 12, fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase', color: '#333' }}>
                {isEn ? 'Remote MCP Endpoint Config' : 'Config ng Remote MCP Endpoint'}
              </span>
              <button
                type="button"
                onClick={() => copyText(mcpConfigSnippet, 'mcp')}
                style={{
                  minHeight: 30,
                  padding: '0 10px',
                  border: '1px solid #D4D4D4',
                  background: '#fff',
                  color: '#111',
                  fontFamily: 'inherit',
                  fontSize: 12,
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                {copiedMcp ? (isEn ? 'Copied!' : 'Nakopya!') : isEn ? 'Copy config' : 'Kopyahin ang config'}
              </button>
            </div>
            <pre
              style={{
                margin: 0,
                padding: 10,
                background: '#fff',
                border: '1px solid #E5E5E5',
                fontSize: 12,
                lineHeight: 1.45,
                maxWidth: '100%',
                whiteSpace: 'pre-wrap',
                wordBreak: 'break-all',
                boxSizing: 'border-box',
              }}
            >
              {mcpConfigSnippet}
            </pre>
          </div>

          <div
            style={{
              padding: 14,
              background: '#FAFAFA',
              border: '1px solid #E5E5E5',
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <span style={{ fontSize: 12, fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase', color: '#333' }}>
                {isEn ? 'Private API & MCP Documentation' : 'Pribadong Dokumentasyon ng API at MCP'}
              </span>
              <button
                type="button"
                onClick={() => setShowDocs(true)}
                style={{
                  minHeight: 30,
                  padding: '0 10px',
                  border: '1px solid #D4D4D4',
                  background: '#fff',
                  color: '#111',
                  fontFamily: 'inherit',
                  fontSize: 12,
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                {isEn ? 'View docs' : 'Tingnan'}
              </button>
            </div>
          </div>
        </div>
      )}

      {showDocs && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="api-mcp-docs-title"
          onClick={() => setShowDocs(false)}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 1000,
            background: 'rgba(17, 17, 17, 0.55)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16,
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: 720,
              maxHeight: '85vh',
              background: '#fff',
              border: '2px solid #111',
              boxShadow: '0 20px 48px rgba(0, 0, 0, 0.22)',
              display: 'flex',
              flexDirection: 'column',
              boxSizing: 'border-box',
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                padding: '16px 20px',
                borderBottom: '1px solid #E5E5E5',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 12,
                background: '#FAFAFA',
                flex: 'none',
              }}
            >
              <div style={{ minWidth: 0 }}>
                <p
                  style={{
                    margin: '0 0 2px',
                    fontSize: 11,
                    fontWeight: 700,
                    letterSpacing: '0.12em',
                    textTransform: 'uppercase',
                    color: ACCENT,
                  }}
                >
                  {isEn ? 'Internal Reference' : 'Panloob na Gabay'}
                </p>
                <h3
                  id="api-mcp-docs-title"
                  style={{
                    margin: 0,
                    fontFamily: 'var(--font-sans)',
                    fontSize: 19,
                    fontWeight: 600,
                    color: '#111',
                  }}
                >
                  {isEn ? 'Private API & MCP Documentation' : 'Pribadong Dokumentasyon ng API at MCP'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowDocs(false)}
                style={{
                  minHeight: 34,
                  padding: '0 14px',
                  border: '1px solid #D4D4D4',
                  background: '#fff',
                  color: '#111',
                  fontFamily: 'inherit',
                  fontSize: 12,
                  fontWeight: 600,
                  cursor: 'pointer',
                  flex: 'none',
                }}
              >
                {isEn ? 'Close' : 'Isara'}
              </button>
            </div>

            <div
              style={{
                padding: '18px 20px',
                overflowY: 'auto',
                fontSize: 13,
                lineHeight: 1.6,
                color: '#222',
                display: 'flex',
                flexDirection: 'column',
                gap: 14,
                minWidth: 0,
                overflowWrap: 'anywhere',
                wordBreak: 'break-word',
              }}
            >
              <div>
                <strong style={{ color: '#111' }}>
                  {isEn ? '1. Authentication, Expiration & Rate Limits' : '1. Pagpapatunay, Expiration at Limitasyon'}
                </strong>
                <p style={{ margin: '4px 0 0', color: '#444' }}>
                  {isEn
                    ? 'Send Authorization: Bearer ctph_... on every MCP or REST request. Keys inherit your Clerk role (writer: read/draft/publish/update own articles/upload_image; editor: also update any article; admin: also delete_article). Keys do not auto-expire (max 10 active keys), revoking a key blocks access immediately, and there is no custom rate limit beyond Cloudflare Workers storage and request limits.'
                    : 'Ilagay ang Authorization: Bearer ctph_... sa bawat MCP o REST request. Sumusunod ang key sa iyong Clerk role (writer: magbasa/mag-draft/mag-publish/mag-update ng sariling artikulo/upload_image; editor: mag-update ng kahit anong artikulo; admin: may delete_article din). Hindi nag-e-expire nang kusa ang mga key (max 10 aktibo), at agad napuputol ang access kapag ni-revoke.'}
                </p>
              </div>

              <div>
                <strong style={{ color: '#111' }}>
                  {isEn ? '2. MCP Protocol (/api/mcp · JSON-RPC 2.0)' : '2. MCP Protocol (/api/mcp · JSON-RPC 2.0)'}
                </strong>
                <p style={{ margin: '4px 0 0', color: '#444' }}>
                  {isEn
                    ? 'Streamable HTTP MCP server implementing initialize (2024-11-05), ping, tools/list (auto-discovers JSON Schemas), and tools/call.'
                    : 'Streamable HTTP MCP server na sumusuporta sa initialize, ping, tools/list, at tools/call.'}
                </p>
              </div>

              <div>
                <strong style={{ color: '#111' }}>
                  {isEn ? '3. MCP Tool Reference' : '3. Mga MCP Tool'}
                </strong>
                <ul style={{ margin: '4px 0 0', paddingLeft: 18, color: '#333', display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <li>
                    <code>list_articles</code> — {isEn ? 'Optional: category, status ("published" | "draft"), limit (default 20, max 100; no cursor pagination).' : 'Opsyonal: category, status, limit (max 100).'}
                  </li>
                  <li>
                    <code>get_article</code> — {isEn ? 'Required: slug. Returns full published or draft article.' : 'Kailangan: slug. Kinukuha ang published o draft na artikulo.'}
                  </li>
                  <li>
                    <code>create_article</code> — {isEn ? 'Required: title, deck, content (Markdown). Optional: slug (custom URL slug; auto-generated if omitted), category (default "open-data"), kicker, authorName, authorBio, photoUrl, status, isFeatured, isLongRead, eventDate/Location/Url. API default status is "published"; AI agents should always explicitly set status: "draft" unless asked to publish live.' : 'Kailangan: title, deck, content (Markdown). Opsyonal: slug (sariling URL slug), category, kicker, authorName, photoUrl, status, isFeatured, isLongRead. API default ay "published"; dapat laging magtakda ng status: "draft" ang AI maliban kung pinapa-publish nang live.'}
                  </li>
                  <li>
                    <code>update_article</code> — {isEn ? 'Required: slug, title, deck, content. Full field replacement: omitted optional fields (category, kicker, photoUrl, status, isFeatured, isLongRead, event fields) reset to defaults/empty, while author_name/email/bio are retained unless updateAuthor: true. Always call get_article first.' : 'Kailangan: slug, title, deck, content (buong pagpalit ng mga field; ang mga hindi isinamang opsyonal na field ay nare-reset maliban sa author na nananatili kung updateAuthor ay false). Laging tawagin muna ang get_article.'}
                  </li>
                  <li>
                    <code>delete_article</code> — {isEn ? 'Required: slug. Permanently deletes article (admin only).' : 'Kailangan: slug. Permanenteng nagbubura (admin lang).'}
                  </li>
                  <li>
                    <code>upload_image</code> — {isEn ? 'Provide base64 (data URI prefix stripped by MCP) or external imageUrl (downloaded & rehosted on our CDN) + optional mimeType (webp/jpeg/png), filename. Max 5 MB; returned url can be passed directly as photoUrl.' : 'Magbigay ng base64 o imageUrl (ida-download at ilalagay sa CDN, max 5 MB); ang ibinalik na url ay maaaring gamitin direkta bilang photoUrl.'}
                  </li>
                </ul>
              </div>

              <div>
                <strong style={{ color: '#111' }}>
                  {isEn ? '4. REST Endpoints & Schemas' : '4. Mga REST Endpoint at Schema'}
                </strong>
                <ul style={{ margin: '4px 0 0', paddingLeft: 18, color: '#333', display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <li><code>GET /api/articles</code> / <code>?all=1</code> (auth) / <code>?slug=...</code> → <code>{'{ ok: true, articles | article }'}</code></li>
                  <li><code>POST /api/articles</code> (<code>{'{ title, deck, content, ... }'}</code>) → <code>201 {'{ ok: true, slug, status }'}</code></li>
                  <li><code>PATCH /api/articles</code> (<code>{'{ slug, title, deck, content, updateAuthor?, ... }'}</code>) → <code>200 {'{ ok: true, slug, status }'}</code></li>
                  <li><code>DELETE /api/articles?slug=...</code> (admin) → <code>200 {'{ ok: true, deleted }'}</code></li>
                  <li><code>POST /api/upload-image</code> (<code>{'{ base64, mimeType, filename }'}</code>, raw base64) → <code>201 {'{ ok: true, url, path }'}</code></li>
                </ul>
                <p style={{ margin: '6px 0 0', color: '#444' }}>
                  <strong>{isEn ? 'Categories:' : 'Mga Kategorya:'}</strong>{' '}
                  <code>open-data</code>, <code>budget</code>, <code>elections</code>, <code>policy</code>, <code>digital-services</code>, <code>tools</code>, <code>opinion</code>, <code>community</code>, <code>videos</code>, <code>events</code>
                </p>
              </div>

              <div>
                <strong style={{ color: '#111' }}>
                  {isEn ? '5. Errors' : '5. Mga Error'}
                </strong>
                <p style={{ margin: '4px 0 0', color: '#444' }}>
                  {isEn
                    ? 'MCP returns -32001 (401 invalid/revoked key), -32003 (403 insufficient role), -32601 (unknown tool/method), or tool isError: true on validation errors. REST returns { ok: false, error } with HTTP 400/401/403/500/503.'
                    : 'Nagbabalik ang MCP ng -32001 (401), -32003 (403), -32601, o isError: true. Nagbabalik ang REST ng { ok: false, error }.'}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

export function ProfilePage({
  section,
  lang,
  onLangChange,
  onBackHome,
  onOpenCivicTools,
  onOpenSubmit,
  onOpenCategory,
  onOpenInfo,
  onOpenLogin,
  onOpenWrite,
  onOpenSection,
}: ProfilePageProps) {
  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
        fontFamily: 'var(--font-sans)',
        color: '#111',
        background: '#fff',
      }}
    >
      <SiteHeader
        lang={lang}
        onLangChange={onLangChange}
        onBackHome={onBackHome}
        onOpenCategory={onOpenCategory}
        onOpenCivicTools={onOpenCivicTools}
      />

      <main id="main-content"
        className="info-main"
        style={{
          width: '100%',
          maxWidth: 1380,
          margin: '0 auto',
          padding: '44px 24px 88px',
          flex: '1 0 auto',
          boxSizing: 'border-box',
        }}
      >
        {HAS_CLERK ? (
          <ClerkProfileContent
            section={section}
            lang={lang}
            onBackHome={onBackHome}
            onOpenLogin={onOpenLogin}
            onOpenWrite={onOpenWrite}
            onOpenSection={onOpenSection}
          />
        ) : (
          <p style={{ textAlign: 'center', fontSize: 14, color: '#555' }}>
            {lang === 'en'
              ? 'Authentication is not configured in this environment.'
              : 'Hindi pa naka-configure ang authentication sa environment na ito.'}
          </p>
        )}
      </main>

      <Footer
        lang={lang}
        onBackHome={onBackHome}
        onOpenCivicTools={onOpenCivicTools}
        onOpenSubmit={onOpenSubmit}
        onOpenInfo={onOpenInfo}
      />
    </div>
  );
}
