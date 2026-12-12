import { displayNameSchema } from '@qui-offre-quoi/shared';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';

import { Button } from '@/components/ui/button';
import { useAuth } from './AuthContext';
import { AuthLayout, authInputClassName } from './AuthLayout';
import { getPostAuthPath } from './navigation';

export function VerifyMagicLinkPage() {
  const { user, families, needsProfileSetup, isLoading, verifyToken, saveDisplayName } = useAuth();
  const navigate = useNavigate();
  const [token] = useState(() => new URLSearchParams(window.location.search).get('token'));
  const verificationStarted = useRef(false);
  const [isVerifying, setIsVerifying] = useState(Boolean(token));
  const [error, setError] = useState<string | null>(null);
  const [displayName, setDisplayName] = useState('');
  const [profileError, setProfileError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (isLoading || user || !token || verificationStarted.current) {
      return;
    }

    verificationStarted.current = true;
    verifyToken(token)
      .catch(() => setError('Ce lien de connexion est invalide ou expiré.'))
      .finally(() => setIsVerifying(false));
  }, [isLoading, user, token, verifyToken]);

  useEffect(() => {
    if (!isLoading && user && !needsProfileSetup) {
      navigate(getPostAuthPath(families), { replace: true });
    }
  }, [isLoading, user, needsProfileSetup, families, navigate]);

  async function handleProfileSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setProfileError(null);

    const parsed = displayNameSchema.safeParse(displayName);

    if (!parsed.success) {
      setProfileError('Le prénom doit contenir entre 2 et 50 caractères.');
      return;
    }

    setIsSaving(true);

    try {
      await saveDisplayName(parsed.data);
    } catch {
      setProfileError("Impossible d'enregistrer votre profil. Réessayez.");
    } finally {
      setIsSaving(false);
    }
  }

  if (error) {
    return (
      <AuthLayout title="Connexion impossible">
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
        <Button asChild variant="outline">
          <Link to="/connexion">Demander un nouveau lien</Link>
        </Button>
      </AuthLayout>
    );
  }

  if (user && needsProfileSetup) {
    return (
      <AuthLayout title="Connexion">
        <div className="flex flex-col gap-2">
          <h2 className="text-lg font-medium">Bienvenue !</h2>
          <p className="text-sm text-muted-foreground">
            Comment souhaitez-vous être appelé·e dans votre famille ?
          </p>
        </div>

        <form onSubmit={handleProfileSubmit} noValidate className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <label htmlFor="display-name" className="text-sm font-medium">
              Prénom / Pseudo
            </label>
            <input
              id="display-name"
              name="displayName"
              type="text"
              autoComplete="given-name"
              required
              value={displayName}
              onChange={(event) => setDisplayName(event.target.value)}
              className={authInputClassName}
            />
          </div>

          {profileError ? (
            <p role="alert" className="text-sm text-destructive">
              {profileError}
            </p>
          ) : null}

          <Button type="submit" disabled={isSaving}>
            {isSaving ? 'Enregistrement…' : 'Enregistrer'}
          </Button>
        </form>
      </AuthLayout>
    );
  }

  if (!user && !token) {
    return (
      <AuthLayout title="Connexion impossible">
        <p role="alert" className="text-sm text-destructive">
          Lien de connexion manquant.
        </p>
        <Button asChild variant="outline">
          <Link to="/connexion">Demander un nouveau lien</Link>
        </Button>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title="Connexion">
      <p role="status" className="text-sm text-muted-foreground">
        {isVerifying || isLoading ? 'Connexion en cours...' : 'Redirection en cours...'}
      </p>
    </AuthLayout>
  );
}
