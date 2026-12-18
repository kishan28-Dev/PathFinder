import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useAuth } from '@clerk/clerk-react';
import { getProfile, updateProfile } from '../services/profileApi';
import { getErrorMessage } from '../services/api';

const ProfileContext = createContext(null);

function browserTimezone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || '';
  } catch {
    return '';
  }
}

// Loads the CareerPath AI profile (separate from Clerk's own user object) once per
// signed-in session and shares it across onboarding, dashboard, and profile pages so
// they don't each re-fetch it independently.
export function ProfileProvider({ children }) {
  const { isSignedIn, isLoaded } = useAuth();
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // { silent: true } refreshes in the background without showing the full-page loader
  // (the loader unmounts the current page, which would wipe its state).
  const refresh = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    setError('');
    try {
      let data = await getProfile();

      // Tell the server the learner's timezone so streak days and the weekly report are
      // counted in their local time (e.g. India), not the server's UTC time.
      const tz = browserTimezone();
      if (tz && data && data.timezone !== tz) {
        try {
          data = await updateProfile({ timezone: tz });
        } catch {
          // Not critical — keep the profile we already have.
        }
      }

      setProfile(data);
    } catch (err) {
      if (!silent) setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isLoaded) return;
    if (isSignedIn) {
      refresh();
    } else {
      setProfile(null);
      setLoading(false);
    }
  }, [isLoaded, isSignedIn, refresh]);

  return (
    <ProfileContext.Provider value={{ profile, setProfile, loading, error, refresh }}>
      {children}
    </ProfileContext.Provider>
  );
}

export function useProfile() {
  const ctx = useContext(ProfileContext);
  if (!ctx) throw new Error('useProfile must be used within a ProfileProvider');
  return ctx;
}
