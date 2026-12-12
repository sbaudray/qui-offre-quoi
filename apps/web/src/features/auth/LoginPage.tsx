import { magicLinkRequestSchema } from '@qui-offre-quoi/shared';
import { useState, type FormEvent } from 'react';
import { Navigate } from 'react-router-dom';

import { Button } from '@/components/ui/button';
import { useAuth } from './AuthContext';
import { AuthLayout, authInputClassName } from './AuthLayout';
import { getPostAuthPath } from './navigation';

export function LoginPage() {
  const { user, families, needsProfileSetup, isLoading, requestMagicLink } = useAuth();
  const [email, setEmail] = useState('');
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isLoading && user) {
    return (
      <Navigate to={needsProfileSetup ? '/auth/verify' : getPostAuthPath(families)} replace />
    );
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const parsed = magicLinkRequestSchema.safeParse({ email });

    if (!parsed.success) {
      setError('Saisissez une adresse e-mail valide.');
      return;
    }

    setIsSubmitting(true);

    try {
      await requestMagicLink(parsed.data.email);
      setSentTo(parsed.data.email);
    } catch {
      setError("Impossible d'envoyer le lien de connexion. Réessayez.");
    } finally {
      setIsSubmitting(false);
    }
  }

  if (sentTo) {
    return (
      <AuthLayout title="Connexion">
        <div role="status" className="flex flex-col gap-2 rounded-md border p-4">
          <p className="font-medium">Vérifiez votre boîte mail...</p>
          <p className="text-sm text-muted-foreground">
            Nous avons envoyé un lien de connexion à <strong>{sentTo}</strong>. Il expire dans
            quelques minutes.
          </p>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title="Connexion">
      <p className="text-sm text-muted-foreground">
        Pas de mot de passe : recevez un lien de connexion sécurisé par e-mail.
      </p>

      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <label htmlFor="email" className="text-sm font-medium">
            Adresse e-mail
          </label>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className={authInputClassName}
          />
        </div>

        {error ? (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        ) : null}

        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Envoi…' : 'Envoyer mon lien de connexion'}
        </Button>
      </form>
    </AuthLayout>
  );
}
