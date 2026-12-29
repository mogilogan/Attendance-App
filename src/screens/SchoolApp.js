import React, { useCallback, useEffect, useState } from 'react';
import { AppState, StyleSheet, View } from 'react-native';
import { colors } from '../components/theme';
import { Button, Empty, Screen, Spinner, TabBar } from '../components/ui';
import { deleteAccount, deleteSchool, getMemberships, getSchool, signOut } from '../lib/api';
import {
  clearCache,
  discardQueued,
  flushSoon,
  forgetAccount,
  getQueue,
  getRememberedUser,
  loadWithCache,
  overwriteWithQueued,
  queueSession,
  readCache,
  rememberUser,
} from '../lib/offline';
import { isConfigured, supabase } from '../lib/supabase';
import AccountScreen from './AccountScreen';
import AttendanceScreen from './AttendanceScreen';
import AuthScreen from './AuthScreen';
import DashboardScreen from './DashboardScreen';
import ManageScreen from './ManageScreen';
import ReportsScreen from './ReportsScreen';
import SchoolSetupScreen from './SchoolSetupScreen';

const RETRY_MS = 30000;
const NOTICE_MS = 5000;
const TABS = [
  { value: 'dashboard', label: 'Home', icon: 'home' },
  { value: 'attendance', label: 'Attendance', icon: 'checkbox' },
  { value: 'reports', label: 'Reports', icon: 'bar-chart' },
];
const ADMIN_TABS = [...TABS, { value: 'manage', label: 'Manage', icon: 'settings' }];

const Loading = () => (
  <Screen centered>
    <Spinner />
  </Screen>
);

const SchoolApp = () => {
  const [user, setUser] = useState(undefined);

  useEffect(() => {
    if (!isConfigured) return undefined;
    // Open straight away for someone who was signed in, even without a connection.
    // Supabase reports SIGNED_OUT if their session turns out to have ended.
    getRememberedUser().then((remembered) =>
      setUser((current) => (current === undefined ? remembered || undefined : current))
    );
    const update = (next) => {
      rememberUser(next);
      setUser((current) => (current && next && current.id === next.id ? current : next));
    };
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (session) update(session.user);
      else if (event === 'SIGNED_OUT') update(null);
      else if (event === 'INITIAL_SESSION') {
        // No session also means "could not refresh while offline", so ask which it was.
        setTimeout(async () => {
          const { data: latest, error } = await supabase.auth.getSession();
          if (latest.session) update(latest.session.user);
          else if (!error) update(null);
          else setUser((current) => (current === undefined ? null : current));
        }, 0);
      }
    });
    return () => data.subscription.unsubscribe();
  }, []);

  if (!isConfigured) {
    return (
      <Screen centered>
        <Empty icon="cloud-offline-outline" title="Not connected">
          This build has no database set up. See the README.
        </Empty>
      </Screen>
    );
  }
  if (user === undefined) return <Loading />;
  if (!user) return <AuthScreen />;
  return <SignedIn key={user.id} user={user} />;
};

const SignedIn = ({ user }) => {
  const [memberships, setMemberships] = useState(null);
  const [schoolId, setSchoolId] = useState(null);
  const [loaded, setLoaded] = useState(null);
  const [queue, setQueue] = useState([]);
  const [page, setPage] = useState('dashboard');
  const [section, setSection] = useState('students');
  const [revision, setRevision] = useState(0);
  // Once opened, the attendance tab stays alive so unsaved marks survive a tab change.
  const [marking, setMarking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const member = memberships?.find((item) => item.schoolId === schoolId) || memberships?.[0];

  // Both loaders show the copy on this phone first, then replace it.
  const loadMemberships = useCallback(async () => {
    const cached = await readCache(user.id, 'memberships');
    if (cached) setMemberships((current) => current || cached);
    const { data } = await loadWithCache(user.id, 'memberships', () => getMemberships(user.id));
    setMemberships(data);
  }, [user.id]);

  const loadSchool = useCallback(async () => {
    if (!member) return;
    const name = `school:${member.schoolId}`;
    const cached = await readCache(user.id, name);
    if (cached) {
      setLoaded((current) =>
        current?.schoolId === member.schoolId
          ? current
          : { schoolId: member.schoolId, data: cached, stale: false }
      );
    }
    const { data, stale } = await loadWithCache(user.id, name, () => getSchool(member));
    setLoaded({ schoolId: member.schoolId, data, stale });
  }, [user.id, member?.schoolId, member?.role]);

  const sync = useCallback(async () => {
    const before = await getQueue(user.id);
    // An unchanged queue keeps its identity, so open screens do not reload.
    const after = before.some((item) => !item.error) ? await flushSoon(user.id) : before;
    setQueue((current) => (JSON.stringify(current) === JSON.stringify(after) ? current : after));
    return after;
  }, [user.id]);

  const attempt = async (operation) => {
    setError('');
    setNotice('');
    setBusy(true);
    try {
      await operation();
      return true;
    } catch (operationError) {
      setError(operationError.message);
      return false;
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    attempt(loadMemberships);
    sync();
  }, [loadMemberships, sync]);

  useEffect(() => {
    loadSchool().catch((loadError) => setError(loadError.message));
  }, [loadSchool]);

  useEffect(() => {
    const refresh = () => {
      sync();
      loadMemberships()
        .then(loadSchool)
        .catch(() => {});
    };
    const timer = setInterval(sync, RETRY_MS);
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        supabase.auth.startAutoRefresh();
        refresh();
      } else {
        supabase.auth.stopAutoRefresh();
      }
    });
    return () => {
      clearInterval(timer);
      subscription.remove();
    };
  }, [sync, loadMemberships, loadSchool]);

  useEffect(() => {
    if (!notice) return undefined;
    const timer = setTimeout(() => setNotice(''), NOTICE_MS);
    return () => clearTimeout(timer);
  }, [notice]);

  const clearMessages = () => {
    setError('');
    setNotice('');
  };

  const open = (next, nextSection) => {
    clearMessages();
    setPage(next);
    if (nextSection) setSection(nextSection);
    if (next === 'attendance') setMarking(true);
    setRevision((current) => current + 1);
    // Pick up what others changed, such as someone who just joined.
    loadSchool().catch(() => {});
  };

  // Attendance that is still waiting stays on the phone for the next sign-in.
  const leave = () =>
    attempt(async () => {
      await signOut();
      await clearCache(user.id);
    });

  if (!memberships) {
    return error ? (
      <Screen centered>
        <Empty icon="cloud-offline-outline" title="Could not load">
          {error}
        </Empty>
        <Button title="Try again" disabled={busy} onPress={() => attempt(loadMemberships)} />
        <Button title="Sign out" kind="secondary" onPress={leave} />
      </Screen>
    ) : (
      <Loading />
    );
  }

  if (page === 'account') {
    return (
      <AccountScreen
        user={user}
        busy={busy}
        error={error}
        onBack={() => open('dashboard')}
        onSignOut={leave}
        onDelete={() =>
          attempt(async () => {
            await deleteAccount();
            await signOut();
            await forgetAccount(user.id);
          })
        }
      />
    );
  }

  if (!member || page === 'setup') {
    return (
      <SchoolSetupScreen
        onJoined={async (joinedId) => {
          await loadMemberships();
          setSchoolId(joinedId);
          open('dashboard');
        }}
        onBack={member ? () => open('dashboard') : undefined}
        onAccount={() => open('account')}
        onSignOut={leave}
      />
    );
  }

  if (loaded?.schoolId !== member.schoolId) {
    return error ? (
      <Screen centered>
        <Empty icon="cloud-offline-outline" title="Could not load">
          {error}
        </Empty>
        <Button title="Try again" disabled={busy} onPress={() => attempt(loadSchool)} />
        <Button title="Sign out" kind="secondary" onPress={leave} />
      </Screen>
    ) : (
      <Loading />
    );
  }

  const shared = {
    user,
    member,
    school: loaded.data,
    queue,
    revision,
    stale: loaded.stale,
    busy,
    error,
    notice,
  };
  const admin = member.role === 'admin';
  const tab = page === 'manage' && !admin ? 'dashboard' : page;

  const saveAttendance = (item) =>
    attempt(async () => {
      await queueSession(user.id, item);
      const left = (await sync()).find(
        (other) =>
          other.classId === item.classId &&
          other.termId === item.termId &&
          other.subjectId === item.subjectId &&
          other.date === item.date
      );
      setRevision((current) => current + 1);
      if (!left) setNotice('Attendance saved.');
      else if (!left.error) {
        setNotice('Saved on this phone. It will upload when you are online.');
      } else open('dashboard');
    });

  return (
    <View key={member.schoolId} style={styles.shell}>
      <View style={styles.page}>
        {marking ? (
          <View style={tab === 'attendance' ? styles.page : styles.hidden}>
            <AttendanceScreen {...shared} onSave={saveAttendance} />
          </View>
        ) : null}
        {tab === 'reports' ? <ReportsScreen {...shared} /> : null}
        {tab === 'manage' ? (
          <ManageScreen
            {...shared}
            section={section}
            onSection={setSection}
            onClearMessages={clearMessages}
            onDeleteSchool={() =>
              attempt(async () => {
                await deleteSchool(member.schoolId);
                await loadMemberships();
                setSchoolId(null);
                setPage('dashboard');
              })
            }
            onChange={(operation, success) =>
              attempt(async () => {
                await operation();
                await loadSchool();
                setNotice(success);
              })
            }
          />
        ) : null}
        {tab === 'dashboard' ? (
          <DashboardScreen
            {...shared}
            memberships={memberships}
            onSwitchSchool={setSchoolId}
            onOpen={open}
            onSync={() =>
              attempt(async () => {
                await sync();
                await loadSchool();
              })
            }
            onKeepMine={(item) =>
              attempt(async () => {
                await overwriteWithQueued(user.id, item);
                await sync();
              })
            }
            onDiscard={(item) =>
              attempt(async () => {
                await discardQueued(user.id, item.key);
                await sync();
              })
            }
            onSignOut={leave}
          />
        ) : null}
      </View>
      <TabBar items={admin ? ADMIN_TABS : TABS} value={tab} onChange={open} />
    </View>
  );
};

const styles = StyleSheet.create({
  shell: { backgroundColor: colors.surface, flex: 1 },
  page: { flex: 1 },
  hidden: { display: 'none' },
});

export default SchoolApp;
